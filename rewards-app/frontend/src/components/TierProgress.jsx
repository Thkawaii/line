import { ProgressBar } from './ui';
import { num } from '../lib/format';
import { useT } from '../lib/i18n';

/**
 * แถบความคืบหน้าสู่ระดับถัดไป
 *
 * ระดับสูงสุดไม่มีเกณฑ์ถัดไป จึงแสดงเป็น "ไม่จำกัด" และเติมแถบเต็ม
 * ระดับอื่นเติมแถบตามสัดส่วนคะแนนต่อเกณฑ์ของระดับถัดไป
 */
export default function TierProgress({ points, target, nextTier, theme, compact = false }) {
  const t = useT();
  const isTop = !target;
  const remaining = isTop ? 0 : Math.max(target - points, 0);

  const total = `${num(points)} / ${isTop ? t('common.unlimited') : `${num(target)} P`}`;
  const note = isTop
    ? t('profile.highestTier')
    : t('home.toNextTier', { points: num(remaining), tier: nextTier });

  /*
    โหมดกระชับ ย้ายยอด "x / y P" จากเหนือแถบมาต่อท้ายข้อความบอกส่วนที่ขาด
    ได้ความสูงคืนมาหนึ่งแถวเต็ม โดยยังเห็นข้อมูลเท่าเดิม

    ใช้ที่หน้าแรกซึ่งการ์ดนี้แย่งพื้นที่กับแบนเนอร์อยู่ ส่วนหน้าโปรไฟล์
    แถบถูกบีบอยู่ในคอลัมน์แคบ ๆ ข้าง ๆ ไอคอนอยู่แล้ว สองข้อความจะชนกัน จึงคงของเดิมไว้
  */
  if (compact) {
    return (
      <div>
        <ProgressBar value={isTop ? 1 : points} max={isTop ? 1 : target} track={theme.track} />
        <div className={`mt-1.5 flex items-center justify-between gap-3 text-2xs ${theme.muted}`}>
          <span className="min-w-0 truncate">{note}</span>
          <span className="shrink-0">{total}</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className={`mb-1 text-right text-2xs ${theme.muted}`}>
        {num(points)} / {isTop ? t('common.unlimited') : `${num(target)} P`}
      </p>

      <ProgressBar value={isTop ? 1 : points} max={isTop ? 1 : target} track={theme.track} />

      <p className={`mt-1.5 text-2xs ${theme.muted}`}>
        {isTop
          ? t('profile.highestTier')
          : t('home.toNextTier', { points: num(remaining), tier: nextTier })}
      </p>
    </div>
  );
}
