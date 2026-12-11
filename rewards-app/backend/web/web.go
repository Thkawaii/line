package web

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strconv"

	"github.com/lib/pq"
)

type Map map[string]any

func JSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if body == nil {
		return
	}
	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Printf("เขียน JSON ไม่สำเร็จ: %v", err)
	}
}

func Error(w http.ResponseWriter, status int, message string) {
	JSON(w, status, Map{"error": message})
}

/*
ErrorCode เหมือน Error แต่แนบรหัสข้อความไปด้วย

หน้าเว็บเอารหัสไปเปิดคำแปลตามภาษาที่พนักงานเลือกไว้ ข้อความไทยที่ส่งไปด้วย
ยังคงอยู่เป็นตัวสำรอง รหัสไหนที่หน้าเว็บยังไม่มีคำแปลก็จะเห็นข้อความไทยเหมือนเดิม
จึงทยอยแปลทีละจุดได้โดยไม่ต้องแก้พร้อมกันทั้งระบบ

vars ใส่เมื่อข้อความมีค่าที่เปลี่ยนไปตามสถานการณ์ เช่นระดับสมาชิกหรือจำนวนวินาที
ฝั่งหน้าเว็บจะแทนที่ {{ชื่อ}} ในคำแปลด้วยค่าที่ส่งมา
*/
func ErrorCode(w http.ResponseWriter, status int, code, message string, vars ...Map) {
	out := Map{"error": message, "code": code}
	if len(vars) > 0 && len(vars[0]) > 0 {
		out["vars"] = vars[0]
	}
	JSON(w, status, out)
}

// Fail ใช้กับ error ที่ไม่ได้คาดไว้ บันทึกลง log แล้วตอบข้อความกลาง ๆ
// เพื่อไม่ให้รายละเอียดภายในระบบหลุดออกไปหาผู้ใช้
func Fail(w http.ResponseWriter, err error) {
	log.Printf("ผิดพลาด: %v", err)

	/*
		ข้อผิดพลาดบางอย่างบอกสาเหตุที่แก้ได้ ไม่ควรกลบด้วยคำว่า "เซิร์ฟเวอร์มีปัญหา"

		กรณีที่เจอบ่อยคือโครงตารางของฐานข้อมูลยังไม่ตรงกับรุ่นปัจจุบัน
		เช่นคอลัมน์ที่ควรเว้นว่างได้ถูกตั้งเป็นห้ามว่าง ผู้ดูแลจะเห็นแต่ข้อความกลาง ๆ
		แล้วไล่หาสาเหตุไม่เจอ ทั้งที่ทางแก้คือเปิดเซิร์ฟเวอร์ใหม่ให้ migration ทำงาน
	*/
	if code, message, vars := explain(err); message != "" {
		ErrorCode(w, http.StatusBadRequest, code, message, vars)
		return
	}

	ErrorCode(w, http.StatusInternalServerError, "err.server",
		"เซิร์ฟเวอร์มีปัญหา กรุณาลองใหม่อีกครั้ง")
}

// explain แปลงข้อผิดพลาดของฐานข้อมูลที่รู้สาเหตุแล้วเป็นข้อความที่อ่านรู้เรื่อง
// คืน (รหัสข้อความ, ข้อความไทย, ค่าที่ต้องเติมในคำแปล) ข้อความว่างแปลว่าไม่รู้จักสาเหตุ
func explain(err error) (string, string, Map) {
	var pgErr *pq.Error
	if !errors.As(err, &pgErr) {
		return "", "", nil
	}

	switch pgErr.Code {
	case "23502": // not_null_violation
		return "err.db.notNull", fmt.Sprintf(
				"บันทึกไม่สำเร็จ เพราะช่อง %q ในฐานข้อมูลยังถูกตั้งเป็นห้ามเว้นว่าง "+
					"โครงตารางยังไม่ตรงกับรุ่นปัจจุบัน ให้ปิดแล้วเปิดเซิร์ฟเวอร์ใหม่ "+
					"เพื่อให้ตัวต่อเติมโครงตารางทำงาน", pgErr.Column),
			Map{"column": pgErr.Column}
	case "23514": // check_violation
		return "err.db.checkViolation",
			"บันทึกไม่สำเร็จ เพราะค่าที่กรอกไม่อยู่ในรายการที่ฐานข้อมูลยอมรับ", nil
	}
	return "", "", nil
}

func Decode(r *http.Request, target any) error {
	defer r.Body.Close()
	return json.NewDecoder(r.Body).Decode(target)
}

// Param อ่านค่าจาก query string
func Param(r *http.Request, key, fallback string) string {
	if value := r.URL.Query().Get(key); value != "" {
		return value
	}
	return fallback
}

func IntParam(r *http.Request, key string, fallback, min, max int) int {
	value, err := strconv.Atoi(r.URL.Query().Get(key))
	if err != nil {
		return fallback
	}
	if value < min {
		return min
	}
	if value > max {
		return max
	}
	return value
}

// PathID อ่าน path parameter ที่เป็นตัวเลข
func PathID(r *http.Request, key string) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue(key), 10, 64)
	if err != nil || id <= 0 {
		return 0, false
	}
	return id, true
}
