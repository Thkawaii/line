import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/icons';
import { Notice } from '../../components/ui';
import { useT } from '../../lib/i18n';
import LanguagePicker from '../../components/LanguagePicker';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  /*
    หน้าที่ผู้ใช้ตั้งใจจะไป ก่อนถูกส่งมาเข้าสู่ระบบ

    ใน LINE มีปุ่มประชาสัมพันธ์กับปุ่มสะสมคะแนนแยกกัน ทั้งสองปุ่มพามาที่หน้านี้
    ถ้าเข้าระบบแล้วส่งไปหน้าแรกเหมือนกันหมด คนที่กดปุ่มประชาสัมพันธ์
    จะต้องมาหาเมนูเองอีกทีว่าข่าวที่จะอ่านอยู่ตรงไหน

    รับเฉพาะเส้นทางภายในที่ขึ้นต้นด้วย / เดี่ยว ๆ
    กันไม่ให้ลิงก์ที่ส่งต่อกันมาพาผู้ใช้ออกไปเว็บอื่นหลังเข้าสู่ระบบ
  */
  const requested = location.state?.from;
  const backTo = typeof requested === 'string' && /^\/(?!\/)/.test(requested) ? requested : '';
  const t = useT();

  const [role, setRole] = useState('user');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await login({ identifier, password, role });
      // พนักงานแผนกหลังบ้านมี role เป็น user แต่เข้าหลังบ้านได้
      // จึงดูจากช่องที่เขาเลือก ไม่ใช่จาก role อย่างเดียว
      if (role === 'admin' || user.role === 'admin') navigate(backTo || '/admin', { replace: true });
      else if (!user.terms_accepted_at) navigate('/terms', { replace: true, state: { from: backTo } });
      else navigate(backTo || '/', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div
      className="auth-bg flex min-h-dvh items-center justify-center p-5"
    >
      {/* ไม่ใส่สีพื้นการ์ดเลย ปล่อยให้เห็นลายคลื่นด้านหลังตรง ๆ ตามดีไซน์
          ใช้ขอบขาวจาง ๆ กับเงาเป็นตัวบอกขอบเขตการ์ดแทน */}
      <div className="w-full max-w-sm rounded-2xl border border-white/50 p-6 shadow-pop">
        <div className="mb-2 flex justify-end">
          <LanguagePicker />
        </div>
        <div className="flex justify-center">
          {/* ตัวไฟล์เป็นวงกลมพร้อมพื้นหลังโปร่งใสอยู่แล้ว จึงไม่ต้องครอบวงกลมซ้ำ
              ใช้ drop-shadow แทน box-shadow ไม่งั้นเงาจะเป็นสี่เหลี่ยมรอบมุมที่โปร่งใส */}
          <img
            src="/k-point-logo.png"
            alt="K-POINT"
            width={144}
            height={144}
            className="h-36 w-36 object-contain drop-shadow-lg"
          />
        </div>

        {/* บรรทัดทักทายเบาและเล็กลง ปล่อยให้ชื่อระบบเป็นตัวเด่นของการ์ดแต่ผู้เดียว
            ของเดิมสองบรรทัดหนา 2xl เท่ากัน สายตาจึงไม่รู้ว่าควรอ่านอะไรก่อน

            คุมสองบรรทัดไว้ใน h1 เดียวกัน ตัวอ่านหน้าจอจะได้อ่านต่อกันเป็นประโยค
            ไม่ใช่เหลือหัวข้อว่า K-POINT ลอยมาคำเดียว */}
        <h1 className="mt-4 flex flex-col items-center gap-px text-center">
          <span className="text-sm font-bold tracking-[0.08em] text-ink">{t('login.welcome')}</span>
          {/* ไล่สีแทนสีทึบ ให้ชื่อระบบดูมีมิติขึ้นโดยไม่ต้องเพิ่มขนาดหรือน้ำหนัก
              bg-clip-text ต้องมาคู่กับ text-transparent เสมอ ไม่งั้นสีตัวอักษรจะทับพื้นไล่สีจนไม่เห็นผล */}
          <span className="bg-[linear-gradient(100deg,#0DB4BB,#0A8E97_62%,#0DB4BB)] bg-clip-text text-[34px] font-bold leading-[1.1] tracking-[-0.015em] text-transparent">
            K-POINT
          </span>
        </h1>
        <p className="mt-2.5 text-center text-[13.5px] font-bold text-ink">{t('login.pleaseLogin')}</p>

        <div className="mt-4 flex justify-center">
          <div className="inline-flex rounded-pill bg-line/80 p-1">
            {[
              { value: 'user', label: t('login.roleUser') },
              { value: 'admin', label: t('login.roleAdmin') },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRole(opt.value)}
                className={`rounded-pill px-5 py-1.5 text-sm font-semibold transition-colors ${
                  role === opt.value ? 'bg-primary text-white' : 'text-muted'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-4">
          {error && <Notice>{error}</Notice>}

          <div>
            <label className="label" htmlFor="identifier">
              {t(role === 'admin' ? 'login.identifier' : 'login.employeeCode')}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                <Icon.User size={18} />
              </span>
              <input
                id="identifier"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                autoComplete="username"
                className="field pl-10"
                placeholder={t(role === 'admin' ? 'login.identifierPlaceholder' : 'login.employeeCodePlaceholder')}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="password">
              {t('login.password')}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                <Icon.Lock size={18} />
              </span>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="field px-10"
                placeholder={t('login.passwordPlaceholder')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={t(showPassword ? 'login.hidePassword' : 'login.showPassword')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
              >
                <Icon.Eye size={18} off={!showPassword} />
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button type="submit" disabled={busy} className="btn-primary mx-auto block px-10">
              {busy ? t('login.submitting') : t('login.submit')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
