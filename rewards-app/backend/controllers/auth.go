package controllers

import (
	"net/http"
	"strings"
	"time"

	"rewards/middleware"
	"rewards/org"
	"rewards/security"
	"rewards/store"
	"rewards/web"
)

// PublicUser คือคอลัมน์ของผู้ใช้ที่ส่งออกไปให้หน้าเว็บได้ (ไม่รวม password_hash)
const PublicUser = `id, employee_code, username, email, display_name, department, position, branch,
  phone, birth_date, avatar_url, role, tier, status, points, points_expire_at, terms_accepted_at, created_at`

const tokenTTL = 7 * 24 * time.Hour

type loginRequest struct {
	Identifier string `json:"identifier"`
	Password   string `json:"password"`
	Role       string `json:"role"`
}

// Login รองรับทั้งช่อง "รหัสพนักงาน" ของพนักงานและ "ชื่อผู้ใช้/อีเมล" ของแอดมิน
func Login(w http.ResponseWriter, r *http.Request) {
	var body loginRequest
	if err := web.Decode(r, &body); err != nil {
		web.ErrorCode(w, http.StatusBadRequest, "err.badRequest", "ข้อมูลที่ส่งมาไม่ถูกต้อง")
		return
	}

	identifier := strings.TrimSpace(body.Identifier)
	if identifier == "" || body.Password == "" {
		web.ErrorCode(w, http.StatusBadRequest, "err.auth.missingFields", "กรอกข้อมูลให้ครบก่อนเข้าสู่ระบบ")
		return
	}

	user, err := store.QueryOne(`
		SELECT `+PublicUser+`, password_hash FROM users
		WHERE lower(employee_code) = lower($1) OR lower(username) = lower($1) OR lower(email) = lower($1)`,
		identifier)
	if err != nil {
		web.Fail(w, err)
		return
	}

	if user == nil {
		web.ErrorCode(w, http.StatusUnauthorized, "err.auth.badCredentials", "รหัสผู้ใช้หรือรหัสผ่านไม่ถูกต้อง")
		return
	}

	hash, _ := user["password_hash"].(string)
	if !security.CheckPassword(body.Password, hash) {
		web.ErrorCode(w, http.StatusUnauthorized, "err.auth.badCredentials", "รหัสผู้ใช้หรือรหัสผ่านไม่ถูกต้อง")
		return
	}

	if status, _ := user["status"].(string); status != "Active" {
		web.ErrorCode(w, http.StatusForbidden, "err.auth.suspended", "บัญชีนี้ถูกระงับการใช้งาน")
		return
	}

	/*
		ใครเข้าช่อง "ผู้ดูแลระบบ" ได้บ้าง

		  role admin  ผู้ดูแลระบบตัวจริง
		  role ga     บัญชีฝ่ายธุรการที่สร้างไว้แต่เดิม
		  role user   ที่สังกัดแผนกหลังบ้าน (GA, ER, HR, HRM, HRD)

		กลุ่มสุดท้ายคือพนักงานทั่วไปที่ใช้ "รหัสพนักงานกับรหัสผ่านเดิม" เข้าได้ทั้งสองฝั่ง
		ไม่ต้องสร้างบัญชีผู้ดูแลระบบแยกอีกใบ และไม่ต้องจำรหัสผ่านสองชุด

		สิ่งที่พวกเขาทำไม่ได้คือกลุ่มเมนู "ตั้งค่าระบบ" ซึ่งกันไว้ที่ middleware.RequireAdmin
	*/
	role, _ := user["role"].(string)
	department, _ := user["department"].(string)

	if body.Role == "admin" && role != "admin" && role != "ga" &&
		!org.IsBackOfficeSection(department) {
		web.ErrorCode(w, http.StatusForbidden, "err.auth.notAdmin", "บัญชีนี้ไม่มีสิทธิ์เข้าหน้าผู้ดูแลระบบ")
		return
	}

	delete(user, "password_hash")

	id, _ := user["id"].(int64)

	// กันกรณีคะแนนถูกแก้จากทางอื่นจนระดับไม่ตรง ตรวจให้ตั้งแต่เข้าสู่ระบบ
	if role == "user" {
		SyncTier(id)
		if fresh, err := store.QueryOne(`SELECT tier, points FROM users WHERE id = $1`, id); err == nil && fresh != nil {
			user["tier"] = fresh["tier"]
			user["points"] = fresh["points"]
		}
	}
	token, err := security.SignToken(id, role, tokenTTL)
	if err != nil {
		web.Fail(w, err)
		return
	}

	web.JSON(w, http.StatusOK, web.Map{"user": user, "token": token})
}

func Me(w http.ResponseWriter, r *http.Request) {
	claims := middleware.CurrentUser(r)

	user, err := store.QueryOne(`SELECT `+PublicUser+` FROM users WHERE id = $1`, claims.ID)
	if err != nil {
		web.Fail(w, err)
		return
	}
	if user == nil {
		web.ErrorCode(w, http.StatusNotFound, "err.auth.notFound", "ไม่พบบัญชีนี้")
		return
	}

	web.JSON(w, http.StatusOK, web.Map{"user": user})
}

/*
ChangePassword ให้เจ้าของบัญชีเปลี่ยนรหัสผ่านของตัวเอง

ต้องกรอกรหัสผ่านเดิมมาด้วยเสมอ แม้จะล็อกอินอยู่แล้วก็ตาม
เพราะเครื่องที่เปิดทิ้งไว้แล้วลุกไปเข้าห้องน้ำ คือเครื่องที่ใครก็เดินมาเปลี่ยนรหัสได้
การถามรหัสเดิมทำให้คนที่ยึดหน้าจอไปเฉย ๆ เปลี่ยนรหัสล็อกเจ้าตัวออกไม่ได้

ไม่แตะ token ที่ออกไปแล้ว เครื่องอื่นที่ล็อกอินค้างอยู่จึงยังใช้ได้ต่อจนหมดอายุ
ถ้าต้องการเตะทุกเครื่องออก ต้องทำระบบเวอร์ชันของ token เพิ่ม ซึ่งเกินขอบเขตตรงนี้
*/
func ChangePassword(w http.ResponseWriter, r *http.Request) {
	claims := middleware.CurrentUser(r)

	var body struct {
		Current string `json:"currentPassword"`
		Next    string `json:"newPassword"`
	}
	if err := web.Decode(r, &body); err != nil {
		web.ErrorCode(w, http.StatusBadRequest, "err.badRequest", "ข้อมูลที่ส่งมาไม่ถูกต้อง")
		return
	}

	// ไม่กำหนดความยาวขั้นต่ำตามที่ตกลงกันไว้ แต่ยังกันค่าว่าง
	// รหัสผ่านว่างแปลว่าใครก็เข้าบัญชีนี้ได้โดยไม่ต้องรู้อะไรเลย
	if strings.TrimSpace(body.Next) == "" {
		web.ErrorCode(w, http.StatusBadRequest, "err.auth.newPasswordRequired", "กรอกรหัสผ่านใหม่")
		return
	}
	if body.Current == body.Next {
		web.ErrorCode(w, http.StatusBadRequest, "err.auth.samePassword", "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม")
		return
	}

	row, err := store.QueryOne(`SELECT password_hash FROM users WHERE id = $1`, claims.ID)
	if err != nil {
		web.Fail(w, err)
		return
	}
	if row == nil {
		web.ErrorCode(w, http.StatusNotFound, "err.auth.notFound", "ไม่พบบัญชีนี้")
		return
	}

	hash, _ := row["password_hash"].(string)
	if !security.CheckPassword(body.Current, hash) {
		web.ErrorCode(w, http.StatusForbidden, "err.auth.wrongCurrentPassword", "รหัสผ่านเดิมไม่ถูกต้อง")
		return
	}

	next, err := security.HashPassword(body.Next)
	if err != nil {
		web.Fail(w, err)
		return
	}
	if _, err := store.Exec(
		`UPDATE users SET password_hash = $2 WHERE id = $1`, claims.ID, next); err != nil {
		web.Fail(w, err)
		return
	}

	// บันทึกไว้ว่าเปลี่ยนเมื่อไหร่ แต่ไม่เก็บรหัสผ่านลง log ไม่ว่ารูปแบบไหน
	logAudit(claims.ID, "account.change-password", "ตัวเอง", "")
	web.JSON(w, http.StatusOK, web.Map{"ok": true})
}

// AcceptTerms บันทึกเวลาที่กดยอมรับ PDPA เพื่อไม่ต้องแสดงหน้าข้อตกลงซ้ำ
func AcceptTerms(w http.ResponseWriter, r *http.Request) {
	claims := middleware.CurrentUser(r)

	user, err := store.QueryOne(
		`UPDATE users SET terms_accepted_at = now() WHERE id = $1 RETURNING `+PublicUser, claims.ID)
	if err != nil {
		web.Fail(w, err)
		return
	}

	web.JSON(w, http.StatusOK, web.Map{"user": user})
}
