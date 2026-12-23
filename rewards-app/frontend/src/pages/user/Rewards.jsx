import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api';
import MobileShell from '../../components/MobileShell';
import { RewardCard, TierTag } from '../../components/cards';
import {
  ChipBar,
  EmptyState,
  HeroImage,
  Modal,
  SearchInput,
  Spinner,
  useToast,
} from '../../components/ui';
import { Icon } from '../../components/icons';
import { num } from '../../lib/format';
import { copyText } from '../../lib/clipboard';
import { pointsBadge } from '../../lib/tier';
import { SpecialPointIcon } from '../../components/SpecialPoints';
import { useLanguage } from '../../lib/i18n';
import { CheerModal } from '../../components/Cheer';

/**
 * หน้าต่างยืนยันว่าแลกของรางวัลสำเร็จ
 *
 * ใช้หัวหน้าต่างชุดเดียวกับตอนลงทะเบียนกิจกรรมสำเร็จ (components/Cheer.jsx)
 * ผู้ใช้จะได้รู้ทันทีว่าเป็นข่าวดีแบบเดียวกัน โดยไม่ต้องอ่านตัวหนังสือก่อน
 *
 * สามอย่างที่หน้าต่างนี้ต้องตอบให้ครบ เรียงตามที่ผู้ใช้อยากรู้
 * 1. แลกอะไรไป ใช้ไปเท่าไหร่     อยู่ในบรรทัดรองของหัวหน้าต่าง
 * 2. รหัสอ้างอิงคืออะไร           กล่องใหญ่กลางหน้าต่าง พร้อมปุ่มคัดลอก
 * 3. ไปรับของที่ไหน              ป้ายสีเหลืองใต้รหัส
 *
 * ของเดิมบอกแค่ข้อ 3 เป็นตัวหนังสือสีส้มลอย ๆ ส่วนรหัสอ้างอิงที่เซิร์ฟเวอร์
 * สร้างมาให้ถูกทิ้งไปเฉย ๆ ทั้งที่เป็นสิ่งที่ต้องใช้ตอนไปรับของจริง
 *
 * export ไว้เพื่อให้หยิบไปเปิดดูเดี่ยว ๆ ได้ (ดู preview-success-dialog.html)
 * โดยไม่ต้องแลกของรางวัลจริงทุกครั้งที่อยากเช็กหน้าตา
 */
export function RedeemSuccess({ result, onClose, t }) {
  const toast = useToast();

  async function copyRef() {
    const copied = await copyText(result.refCode);
    // บอกผลตามจริงเสมอ ของเดิมพลาดแล้วเงียบ ผู้ใช้กดซ้ำหลายครั้งโดยไม่รู้ว่าเกิดอะไรขึ้น
    toast(t(copied ? 'myRewards.copied' : 'common.copyFailed'), copied ? 'primary' : 'dark');
  }

  const unit = result.special ? t('points.special') : t('common.points');

  return (
    <CheerModal
      onClose={onClose}
      title={t('rewards.successTitle')}
      note={result.name}
      badge={t('rewards.successUsed', { points: num(result.points), unit })}
    >
      {/*
        รหัสอ้างอิงเป็นพระเอกของหน้าต่างนี้ จึงตัวใหญ่และเว้นระยะตัวอักษรให้อ่านทีละตัวได้
        tabular-nums บังคับให้ตัวเลขกว้างเท่ากัน รหัสจะได้ไม่ดูเบี้ยว
        หน้าตาเหมือนกล่องรหัสในหน้าของรางวัลของฉัน (MyStuff) ผู้ใช้จะได้จำได้ว่าคืออันเดียวกัน
      */}
      <div className="flex items-center gap-3 rounded-[14px] border border-line bg-page/60 px-4 py-3">
        <div className="min-w-0 flex-1 text-left">
          <p className="text-2xs text-muted">{t('myRewards.refCode')}</p>
          <p className="select-all truncate text-[17px] font-bold tracking-wide tabular-nums text-ink">
            {result.refCode}
          </p>
        </div>
        <button
          onClick={copyRef}
          aria-label={t('myRewards.copy')}
          className="flex shrink-0 items-center gap-1 rounded-pill bg-white px-3 py-2 text-2xs font-semibold text-primary shadow-card hover:bg-primary-wash"
        >
          <Icon.Copy size={16} />
          {t('myRewards.copyShort')}
        </button>
      </div>

      {/*
        ที่รับของรางวัลเป็นสิ่งที่ต้องทำต่อ ไม่ใช่คำเตือน จึงใช้ป้ายสีเหลืองอ่อนมีไอคอนกำกับ
        ของเดิมเป็นตัวหนังสือสีส้มลอย ๆ กลางหน้าต่าง ซึ่งอ่านเหมือนข้อความแจ้งเตือนว่ามีอะไรผิด
      */}
      <div className="mt-3 flex items-start gap-2.5 rounded-[14px] bg-gold-wash px-4 py-3 text-left">
        <span className="mt-0.5 shrink-0 text-gold">
          <Icon.Pin size={17} />
        </span>
        <p className="text-[13px] leading-relaxed text-gold-ink">{t('rewards.successHint')}</p>
      </div>

      <Link to="/my-rewards" className="btn-primary mt-4 w-full">
        {t('rewards.goMyRewards')}
      </Link>
    </CheerModal>
  );
}

export default function Rewards() {
  const toast = useToast();
  const { t, lang } = useLanguage();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  // ค่าว่างคือ "ทุกหมวด" — ไม่ผูกกับคำในภาษาใดภาษาหนึ่ง ฝั่งเซิร์ฟเวอร์จึงแค่เช็กว่าว่างไหม
  const [category, setCategory] = useState('');
  const [data, setData] = useState(null);
  const [active, setActive] = useState(null);
  const [success, setSuccess] = useState(null);

  const load = useCallback(() => {
    api.rewards({ q, category }).then(setData);
  }, [q, category, lang]);

  useEffect(() => {
    const timer = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, q]);

  // เปิดรายละเอียดอัตโนมัติเมื่อมาจากการ์ดในหน้าแรก
  useEffect(() => {
    const focus = params.get('focus');
    if (!focus || !data) return;
    const reward = data.rewards.find((r) => String(r.id) === focus);
    if (reward) setActive(reward);
    setParams({}, { replace: true });
  }, [params, data, setParams]);

  async function redeem(reward) {
    try {
      const res = await api.redeem(reward.id);
      setActive(null);

      /*
        เซิร์ฟเวอร์ส่งกลับมาแค่รหัสอ้างอิง แต่ฝั่งนี้ถือข้อมูลของรางวัลที่เพิ่งกดอยู่แล้ว
        จึงเก็บชื่อกับคะแนนที่ใช้ไปติดไปด้วย หน้าต่างยืนยันจะได้บอกได้ว่า
        "แลกอะไรไป ใช้ไปเท่าไหร่" ไม่ใช่แค่บอกว่าสำเร็จแล้วลอย ๆ
      */
      setSuccess({
        refCode: res.refCode,
        name: reward.name,
        points: reward.points,
        special: reward.point_kind === 'special',
      });
      load();
    } catch (err) {
      toast(err.message);
    }
  }

  async function toggleFavorite(reward) {
    const { favorite } = await api.toggleFavorite('reward', reward.id);
    toast(t(favorite ? 'favorite.added' : 'favorite.removed'));
    setData((prev) => ({
      ...prev,
      rewards: prev.rewards.map((r) => (r.id === reward.id ? { ...r, favorite } : r)),
    }));
    setActive((prev) => (prev && prev.id === reward.id ? { ...prev, favorite } : prev));
  }

  // ชื่อหมวดหมู่เป็นข้อมูลที่ผู้ดูแลกรอก ถูกแปลมาจากเซิร์ฟเวอร์แล้วตามภาษาที่เลือก
  const categories = [
    { value: '', label: t('common.all') },
    ...(data?.categories || []).map((name) => ({ value: name, label: name })),
  ];
  // ของรางวัลแต่ละชิ้นแลกด้วยกระเป๋าเดียว จึงเทียบกับยอดของกระเป๋านั้น
  const activeSpecial = active?.point_kind === 'special';
  const activeBalance = activeSpecial ? data?.specialPoints : data?.points;
  const notEnough = active && data && !active.locked && activeBalance < active.points;

  return (
    <MobileShell title={t('rewards.title')} back="/">
      <div className="space-y-3 px-4 py-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-pill border border-line bg-white px-3 py-2.5 shadow-card">
          <span className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#4A5555] text-white">
              <Icon.Star size={16} />
            </span>
            <span className="text-sm text-slate">
              {t('rewards.yourPoints')} : <b className="text-ink">{num(data?.points)}</b>{' '}
              {t('common.points')}
            </span>
          </span>

          {/* แสดงเสมอ คู่กับคะแนนปกติ พนักงานจะได้เทียบได้ทันทีว่าแลกอะไรไหว */}
          <span className="flex items-center gap-1.5">
            <SpecialPointIcon size={26} />
            <span className="text-sm text-slate">
              <b className="text-ink">{num(data?.specialPoints || 0)}</b> {t('points.special')}
            </span>
          </span>
        </div>

        <SearchInput value={q} onChange={setQ} placeholder={t('rewards.searchPlaceholder')} />
        <ChipBar
          options={categories}
          value={category}
          onChange={setCategory}
        />
      </div>

      {!data ? (
        <Spinner />
      ) : data.rewards.length === 0 ? (
        <EmptyState icon={Icon.Gift} title={t('rewards.empty')} hint={t('rewards.emptyHint')} />
      ) : (
        /*
          จำนวนคอลัมน์เดินตามความกว้างที่เหลือจริง ไม่ได้ล็อกไว้ที่สองเสมอ

          บนจอ 320px การ์ดในกริดสองคอลัมน์กว้างแค่ราว 145px หักระยะขอบแล้วเหลือ 121px
          ซึ่งไม่พอให้บรรทัดคะแนนอยู่บรรทัดเดียว คำว่า "คะแนนพิเศษ" ตกบรรทัด
          และจำนวนสิทธิ์คงเหลือถูกตัดหายไปครึ่งคำ

          minmax(150px,1fr) แปลว่าคอลัมน์ต้องกว้างอย่างน้อย 150px ถึงจะยอมแบ่ง
          จอแคบจึงเหลือคอลัมน์เดียวโดยอัตโนมัติ การ์ดได้ความกว้างเต็มและอ่านครบ
          จอปกติยังได้สองคอลัมน์เหมือนเดิม ไม่ต้องตั้งจุดตัดเป็นตัวเลขตายตัว
        */
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 px-4 pb-6">
          {data.rewards.map((reward) => (
            <RewardCard
              key={reward.id}
              reward={reward}
              myPoints={data.points}
              mySpecialPoints={data.specialPoints}
              onOpen={() => setActive(reward)}
              onFavorite={() => toggleFavorite(reward)}
              onRedeem={() => setActive(reward)}
            />
          ))}
        </div>
      )}

      {/* รายละเอียดของรางวัล */}
      {/*
        size="sm" เท่ากับหน้าต่างอื่นทั้งแอป (แลกสำเร็จ, QR รับของ, ลงทะเบียนสำเร็จ)

        ของเดิมเป็น md ซึ่งกว้าง 448px ขณะที่ตัวแอปครอบไว้ที่ 480px หน้าต่างจึงเกือบเต็ม
        คอลัมน์ของแอป ดูเป็นแผ่นกว้างมากกว่าเป็นหน้าต่างที่ลอยขึ้นมา
      */}
      <Modal open={!!active} onClose={() => setActive(null)} size="sm">
        {active && (
          <>
            <div className="relative bg-[#F2F5F6]">
              <HeroImage src={active.image_url} maxH="max-h-[38vh]" />
              {active.min_tier && active.min_tier !== 'Member' && (
                <span className="absolute left-3 top-3">
                  <TierTag tier={active.min_tier} />
                </span>
              )}
            </div>
            <div className="p-4">
              <div className="flex items-start gap-2">
                <h2 className="flex-1 text-lg font-bold leading-snug text-ink">{active.name}</h2>
                <button onClick={() => toggleFavorite(active)} className="tap text-primary" aria-label={t('favorite.label')}>
                  <Icon.Heart size={22} filled={active.favorite} />
                </button>
              </div>

              <div className="mt-2 flex items-center justify-between">
                <p className="flex items-center gap-2">
                  {/* ไอคอนหน้าแต้มคะแนนผูกกับระดับของรางวัล ให้ตรงกับป้าย Elite/Silver ด้านบนรูปเสมอ */}
                  {activeSpecial ? (
                    <SpecialPointIcon size={26} />
                  ) : (
                    (() => {
                      const { circleClass, Icon: PointsIcon } = pointsBadge(active.min_tier);
                      return (
                        <span className={`grid h-6 w-6 place-items-center rounded-full ${circleClass}`}>
                          <PointsIcon size={14} />
                        </span>
                      );
                    })()
                  )}
                  <span className="text-lg font-bold text-primary">{num(active.points)}</span>
                  <span className="text-sm text-muted">
                    {activeSpecial ? t('points.special') : t('common.points')}
                  </span>
                </p>
                <span className="text-sm text-muted">{t('rewards.stock', { count: active.stock })}</span>
              </div>
              {/*
                ของเดิมได้ออกมาเป็น "(คะแนนของคุณ : 5 คะแนน) (คะแนนพิเศษ)"
                เพราะคำแปลมีวงเล็บติดมาอยู่แล้ว แล้วโค้ดยังต่อวงเล็บชนิดคะแนนเข้าไปอีกชุด
                ถอดวงเล็บออกจากคำแปล เหลือต่อท้ายด้วยชนิดคะแนนชุดเดียว
              */}
              <p className="mt-1 text-2xs text-muted">
                {t('rewards.yourPointsIs', { points: num(activeBalance) })}{' '}
                {activeSpecial ? t('points.special') : t('common.points')}
              </p>

              {active.days_left !== null && active.days_left !== undefined && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-pill bg-danger-wash px-3 py-1 text-sm font-medium text-danger">
                  <Icon.Clock size={15} />
                  {active.days_left > 0
                    ? t('rewards.daysLeft', { days: active.days_left })
                    : t('rewards.lastDay')}
                </p>
              )}

              {active.description && (
                <section className="mt-3.5">
                  <h3 className="text-sm font-semibold text-ink">{t('rewards.details')}</h3>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate">
                    {active.description}
                  </p>
                </section>
              )}
              {active.how_to && (
                <section className="mt-3.5">
                  <h3 className="text-sm font-semibold text-ink">{t('rewards.howTo')}</h3>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate">{active.how_to}</p>
                </section>
              )}
              {active.conditions && (
                <section className="mt-3.5">
                  <h3 className="text-sm font-semibold text-ink">{t('rewards.conditions')}</h3>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate">
                    {active.conditions}
                  </p>
                </section>
              )}

            </div>

            {/*
              ปุ่มแลกยึดติดขอบล่างของหน้าต่าง ไม่ได้ไหลไปอยู่ท้ายเนื้อหา

              ของรางวัลที่มีทั้งรายละเอียด วิธีรับ และเงื่อนไข ทำให้เนื้อหายาวเกินจอเตี้ย
              ของเดิมต้องเลื่อนลงไปจนสุดก่อนถึงจะเจอปุ่ม ทั้งที่เป็นสิ่งเดียวที่เปิดหน้าต่างนี้มาทำ
              ตอนนี้ปุ่มอยู่ให้เห็นตลอด ส่วนที่เลื่อนคือเนื้อหาอ่านประกอบเท่านั้น

              sticky ทำงานได้เพราะกรอบของ Modal ตั้ง overflow-y เป็น auto อยู่แล้ว
              เนื้อหาที่สั้นพอจนไม่ต้องเลื่อน ปุ่มก็วางต่อท้ายตามปกติ ไม่ลอยทับอะไร
            */}
            <div className="sticky bottom-0 border-t border-line bg-white px-4 pb-4 pt-3">
              <button
                onClick={() => redeem(active)}
                disabled={active.locked || notEnough || active.stock <= 0}
                className="btn-primary w-full"
              >
                {active.locked ? (
                  <>
                    <Icon.Lock size={16} /> {t('rewards.lockedButton', { tier: active.min_tier })}
                  </>
                ) : active.stock <= 0 ? (
                  t('rewards.soldOut')
                ) : notEnough ? (
                  t('rewards.notEnough')
                ) : (
                  t('rewards.redeem')
                )}
              </button>
            </div>
          </>
        )}
      </Modal>

      {success && <RedeemSuccess result={success} onClose={() => setSuccess(null)} t={t} />}
    </MobileShell>
  );
}
