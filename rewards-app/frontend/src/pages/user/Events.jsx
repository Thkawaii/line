import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import MobileShell from '../../components/MobileShell';
import { EventCard } from '../../components/cards';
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
import { dateRange, num, timeRange } from '../../lib/format';
import { useLanguage } from '../../lib/i18n';
import { formatDistance, getPosition } from '../../lib/geolocation';
import { SpecialPointIcon } from '../../components/SpecialPoints';
import { CheerModal } from '../../components/Cheer';

/**
 * หน้าต่างแจ้งปัญหาเรื่องตำแหน่ง
 *
 * ใช้หน้าต่างกลางจอแทนแถบแจ้งเตือนมุมจอ เพราะแถบแจ้งเตือนหายไปเองในไม่กี่วินาที
 * ผู้ใช้ที่กดลงทะเบียนแล้วมองไปทางอื่นจะไม่เห็นเลยว่าทำไมไม่สำเร็จ
 *
 * แต่ละสาเหตุมีหัวข้อ คำอธิบาย และสีของตัวเอง เพราะทางแก้ต่างกันสิ้นเชิง
 * สาเหตุที่ผู้ใช้แก้เองได้จะมีปุ่มลองอีกครั้งให้ ส่วนที่ต้องให้ผู้ดูแลแก้จะไม่มี
 */
/*
  ตารางของทั้งสี่กรณีที่ลงทะเบียนด้วยตำแหน่งไม่ผ่าน

  เขียนเป็นตารางเดียวแทนเงื่อนไขซ้อนกันหลายชั้นในตัว JSX
  เพิ่มกรณีใหม่ก็เติมแถวเดียว ไม่ต้องไปไล่แก้ ternary ที่กระจายอยู่หลายที่

  tone แบ่งตามว่าผู้ใช้แก้เองได้ไหม ไม่ได้แบ่งตามความรุนแรง
    gold   แก้เองได้ เช่น เดินเข้ามาในบริเวณงาน หรือกดอนุญาตให้ใช้ตำแหน่ง
    danger แก้เองไม่ได้ ต้องให้ผู้ดูแลระบบจัดการ จึงไม่มีปุ่มลองอีกครั้งให้กดวนเปล่า ๆ
*/
const LOCATION_ISSUES = {
  outside: { tone: 'gold', icon: Icon.Pin, retry: true },
  denied: { tone: 'gold', icon: Icon.Lock, retry: true },
  unavailable: { tone: 'gold', icon: Icon.Pin, retry: true },
  insecure: { tone: 'danger', icon: Icon.Alert, retry: false },
};

const ISSUE_TONE = {
  gold: { ring: 'bg-gold-wash text-gold-ink', halo: 'bg-gold/15', hint: 'bg-gold-wash text-gold-ink' },
  danger: { ring: 'bg-danger-wash text-danger', halo: 'bg-danger/10', hint: 'bg-danger-wash text-danger' },
};

/**
 * หน้าต่างบอกว่าทำไมลงทะเบียนด้วยตำแหน่งไม่ผ่าน
 *
 * export ไว้เพื่อให้หยิบไปเปิดดูเดี่ยว ๆ ได้ (ดู preview-success-dialog.html)
 * โดยไม่ต้องเดินออกนอกพื้นที่งานจริงเพื่อดูว่าหน้าตาเป็นยังไง
 */
export function LocationIssueDialog({ issue, onClose, onRetry, t }) {
  if (!issue) return null;

  const kind = LOCATION_ISSUES[issue.code] || LOCATION_ISSUES.unavailable;
  const tone = ISSUE_TONE[kind.tone];
  const IssueIcon = kind.icon;
  const outside = issue.code === 'outside';

  const text = {
    outside: {
      title: t('events.outsideVenueTitle'),
      detail: t('events.outsideVenueDetail'),
      hint: t('events.outsideVenueHint'),
    },
    denied: {
      title: t('events.locationDeniedTitle'),
      detail: t('events.locationDenied'),
      hint: t('events.locationDeniedHint'),
    },
    insecure: {
      title: t('events.locationInsecureTitle'),
      detail: t('events.locationInsecure'),
      hint: '',
    },
  }[issue.code] || {
    title: t('events.locationUnavailableTitle'),
    detail: t('events.locationUnavailable'),
    hint: t('events.locationUnavailableHint'),
  };

  return (
    <Modal open onClose={onClose} size="sm">
      <div className="px-5 pb-5 pt-7 text-center">
        {/*
          ไอคอนกลางมีวงจางซ้อนอยู่ข้างหลังอีกชั้น ให้ดูเป็นของที่ตั้งใจวาง
          ไม่ใช่วงกลมสีพื้นวงเดียวแบบที่ดูเหมือนยังทำไม่เสร็จ

          ไอคอนต่างกันตามกรณี เรื่องตำแหน่งใช้หมุด เรื่องสิทธิ์ใช้แม่กุญแจ
          ส่วนที่เป็นปัญหาของระบบใช้เครื่องหมายเตือน ผู้ใช้จะได้แยกออกตั้งแต่ยังไม่อ่าน
        */}
        <span className={`relative mx-auto grid h-16 w-16 place-items-center rounded-full ${tone.ring}`}>
          <span className={`absolute -inset-2 -z-10 rounded-full ${tone.halo}`} />
          <IssueIcon size={28} />
        </span>

        <h2 className="mt-4 text-lg font-bold leading-snug text-ink">{text.title}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate">{text.detail}</p>

        {/*
          ระยะทางคือตัวเลขที่ผู้ใช้อยากรู้ที่สุดในกรณีนี้ จึงแยกออกมาตัวใหญ่
          ของเดิมฝังอยู่กลางประโยค ต้องอ่านทั้งบรรทัดก่อนถึงจะเจอ
        */}
        {outside && issue.distance != null && (
          <p className="mt-2 text-2xl font-extrabold leading-none text-gold-ink">
            {formatDistance(issue.distance)}
          </p>
        )}

        {text.hint && (
          <p
            className={`mt-4 flex items-start gap-2 rounded-card px-3.5 py-2.5 text-left text-2xs leading-relaxed ${tone.hint}`}
          >
            <span className="mt-px shrink-0">
              <Icon.Alert size={15} />
            </span>
            <span>{text.hint}</span>
          </p>
        )}

        {/*
          กรณีที่กดลองใหม่ไม่ได้ เหลือปุ่มเดียวก็ให้เป็นปุ่มหลักเต็มความกว้าง
          ไม่ใช่ปุ่มขอบจางเดี่ยว ๆ ซึ่งดูเหมือนหน้าต่างยังขาดปุ่มอีกข้างไป
        */}
        <div className="mt-5 flex gap-2.5">
          <button onClick={onClose} className={kind.retry ? 'btn-ghost flex-1' : 'btn-primary w-full'}>
            {t('common.close')}
          </button>
          {kind.retry && (
            <button onClick={onRetry} className="btn-primary flex-1">
              {t('events.tryAgain')}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

/*
  เครื่องมือเล็ก ๆ ของหน้าต่างนี้
*/

// ผู้ใช้ที่ตั้งเครื่องให้ลดการเคลื่อนไหว จะได้เลขเต็มทันทีแทนการนับขึ้น
const wantsCalm = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * นับเลขจาก 0 ขึ้นไปหาค่าจริง
 *
 * คะแนนที่ไต่ขึ้นทำให้สายตาหยุดอยู่ที่ตัวเลขพอดีกับที่หน้าต่างเปิด
 * ถ้าโผล่มาเป็นเลขนิ่ง ๆ ผู้ใช้มักกวาดตาผ่านไปที่ปุ่มปิดเลย
 *
 * ใช้ requestAnimationFrame ไม่ใช่ setInterval เพราะเฟรมจะตรงกับจังหวะวาดจอจริง
 * และหยุดเองเมื่อแท็บถูกพับไว้เบื้องหลัง
 */
function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(() => (wantsCalm() ? target : 0));

  useEffect(() => {
    if (wantsCalm()) {
      setValue(target);
      return undefined;
    }

    let frame = 0;
    const start = performance.now();

    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      // ease-out: พุ่งแรงตอนต้นแล้วค่อย ๆ ชะลอเข้าเลขจริง อ่านเลขท้ายทันพอดี
      setValue(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

/**
 * หนึ่งแถวของคะแนนที่ได้รับ
 *
 * ไอคอนกับคำกำกับชิดซ้าย ตัวเลขชิดขวาเสมอ ทุกแถวจึงมีขอบขวาตรงกัน
 * ต่างจากของเดิมที่ทั้งบรรทัดจัดกึ่งกลาง เลขของสองแถวเลยเยื้องกันตามความยาวคำ
 * และตาต้องไล่หาว่าเลขไหนคู่กับคำไหน
 *
 * tabular-nums บังคับให้เลขทุกตัวกว้างเท่ากัน ระหว่างนับขึ้นตัวเลขจะได้ไม่ขยับซ้ายขวา
 */
function RewardRow({ icon, label, value, delay }) {
  const shown = useCountUp(value);

  return (
    <div
      className="flex items-center gap-3 px-4 py-3"
      style={{ animation: `cheer-row .42s ${delay}s cubic-bezier(.22,1,.36,1) backwards` }}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center">{icon}</span>

      <span className="min-w-0 flex-1 text-left text-sm font-medium text-slate">{label}</span>

      <span className="shrink-0 text-[26px] font-extrabold leading-none tabular-nums text-primary">
        <span className="mr-0.5 align-[3px] text-[17px] font-bold">+</span>
        {num(shown)}
      </span>
    </div>
  );
}

/**
 * หน้าต่างยืนยันว่าลงทะเบียนหรือโหวตสำเร็จ
 *
 * ค้างอยู่จนกว่าผู้ใช้จะกดปิดเอง ไม่มีตัวจับเวลาปิดให้
 * คะแนนที่ได้รับเป็นผลลัพธ์หลักของการกดปุ่ม ควรอยู่ให้อ่านจนพอใจ
 * ไม่ใช่หายไปเองตอนที่ยังอ่านไม่จบ จึงใช้หน้าต่างกลางจอแทนแถบแจ้งเตือนมุมจอ
 * ปิดได้ที่ปุ่มกากบาทมุมบนขวา กดพื้นหลัง หรือกดปุ่ม Esc
 *
 * หัวหน้าต่างไล่สีเขียวน้ำทะเลพร้อมเครื่องหมายถูกที่วาดตัวเอง ใช้ภาษาภาพชุดเดียว
 * กับป็อปอัปเลื่อนระดับสมาชิก (TierLevelUp) ผู้ใช้จะได้รู้ว่าทั้งคู่คือข่าวดี
 *
 * export ไว้เพื่อให้หยิบไปเปิดดูเดี่ยว ๆ ได้ (ดู preview-success-dialog.html)
 * โดยไม่ต้องลงทะเบียนกิจกรรมจริงทุกครั้งที่อยากเช็กหน้าตาหรือจังหวะอนิเมชัน
 */
export function SuccessDialog({ result, onClose, t }) {
  if (!result) return null;

  // ให้ส่วนเนื้อในเกิดใหม่ทุกครั้งที่หน้าต่างเปิด เลขที่นับขึ้นจะได้เริ่มจากศูนย์เสมอ
  return <SuccessCard result={result} onClose={onClose} t={t} />;
}

function SuccessCard({ result, onClose, t }) {
  const voted = result.kind === 'vote';
  const points = Number(result.points || 0);
  const special = Number(result.specialPoints || 0);
  const gotPoints = points > 0 || special > 0;

  return (
    <CheerModal
      onClose={onClose}
      title={t(voted ? 'events.voteSuccess' : 'events.registerSuccess')}
      note={gotPoints ? t('events.successNote') : null}
    >
      {/* ไม่มีคะแนนก็ไม่ส่งเนื้อหาด้านล่างมาเลย หน้าต่างจะเหลือแค่หัวสีเขียว */}
      {gotPoints && (
        <div className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-page/60">
          {points > 0 && (
            <RewardRow
              delay={0.18}
              label={t('common.points')}
              value={points}
              icon={
                <span className="grid h-9 w-9 place-items-center rounded-full bg-primary-wash text-primary">
                  <Icon.StarSparkle size={18} />
                </span>
              }
            />
          )}

          {special > 0 && (
            <RewardRow
              delay={points > 0 ? 0.3 : 0.18}
              label={t('points.special')}
              value={special}
              icon={<SpecialPointIcon size={36} />}
            />
          )}
        </div>
      )}
    </CheerModal>
  );
}

const FILTERS = [
  { value: 'all', key: 'common.all' },
  { value: 'soon', key: 'events.filterSoon' },
  { value: 'not-joined', key: 'events.filterNotJoined' },
  { value: 'joined', key: 'events.filterJoined' },
];

export default function Events() {
  const toast = useToast();
  const { t, lang } = useLanguage();
  const [filter, setFilter] = useState('all');
  const [registering, setRegistering] = useState(false);
  const [locating, setLocating] = useState(false);

  // ปัญหาเรื่องตำแหน่ง เก็บกิจกรรมกับตัวเลือกไว้ด้วย ผู้ใช้จะได้กดลองใหม่จากหน้าต่างเดิม
  const [locationIssue, setLocationIssue] = useState(null);

  // ผลลัพธ์ของการลงทะเบียน/โหวต แสดงเป็นหน้าต่างกลางจอที่ปิดเองใน 3 วินาที
  const [success, setSuccess] = useState(null);
  const [q, setQ] = useState('');
  const [events, setEvents] = useState(null);
  const [active, setActive] = useState(null);
  const [choice, setChoice] = useState(null);

  const load = useCallback(() => {
    api.events({ filter, q }).then(({ events }) => setEvents(events));
  }, [filter, q, lang]);

  useEffect(() => {
    const timer = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, q]);

  /*
    ลงทะเบียน

    กิจกรรมที่ผู้ดูแลตั้งพื้นที่จัดงานไว้ (needs_location) ต้องขอตำแหน่งจากเบราว์เซอร์ก่อน
    แล้วส่งไปให้เซิร์ฟเวอร์ตรวจว่าอยู่ในรัศมีงานไหม ผ่านแล้วได้คะแนนทันที

    ปัญหาเรื่องตำแหน่งแสดงเป็นหน้าต่างกลางจอ ไม่ใช่แถบแจ้งเตือนมุมจอ
    เพราะแถบแจ้งเตือนหายไปเองในไม่กี่วินาที ผู้ใช้ที่กดแล้วมองไปทางอื่น
    จะไม่เห็นเลยว่าทำไมลงทะเบียนไม่สำเร็จ แล้วกดซ้ำไปเรื่อย ๆ

    แยกสาเหตุเป็นสี่แบบ เพราะทางแก้ของผู้ใช้ต่างกันสิ้นเชิง
      อยู่นอกพื้นที่          ต้องเดินเข้าไปใกล้จุดจัดงาน
      ไม่อนุญาตให้ใช้ตำแหน่ง  ต้องไปเปิดสิทธิ์ในตั้งค่าของเบราว์เซอร์
      หาตำแหน่งไม่ได้         ต้องเปิด GPS หรือเดินออกไปที่โล่ง
      เว็บไม่ได้เปิดผ่าน https ต้องให้ผู้ดูแลระบบแก้ที่เครื่องเซิร์ฟเวอร์
  */
  async function register(event, optionId) {
    setRegistering(true);
    try {
      let position = null;

      if (event.needs_location) {
        setLocating(true);
        try {
          const spot = await getPosition();
          position = { lat: spot.lat, lng: spot.lng };
        } catch (err) {
          setLocationIssue({ code: err.code, event, optionId });
          return;
        } finally {
          setLocating(false);
        }
      }

      const res = await api.registerEvent(event.id, optionId, position);

      // เลือกข้อความจากชนิดของกิจกรรม ไม่ใช่จากจำนวนคะแนน
      // เดิมดูจากคะแนน พอกิจกรรมลงทะเบียนเริ่มจ่ายคะแนนทันที
      // ข้อความเลยกลายเป็น "โหวตเรียบร้อย" ทั้งที่ผู้ใช้กดลงทะเบียน
      setSuccess({
        kind: res.kind,
        points: res.points || 0,
        specialPoints: res.specialPoints || 0,
      });

      setActive(null);
      setChoice(null);
      load();
    } catch (err) {
      // เซิร์ฟเวอร์ส่งระยะห่างกลับมาด้วย บอกผู้ใช้ไปเลยว่าห่างแค่ไหน
      // เขาจะได้รู้ว่าควรเดินเข้าไปอีกหน่อย หรือมาผิดที่ไปเลย
      if (err.data?.code === 'outside_venue') {
        setLocationIssue({
          code: 'outside',
          distance: err.data.distance,
          event,
          optionId,
        });
      } else {
        toast(err.message);
      }
    } finally {
      setRegistering(false);
      setLocating(false);
    }
  }

  async function toggleFavorite(event) {
    const { favorite } = await api.toggleFavorite('event', event.id);
    toast(t(favorite ? 'favorite.added' : 'favorite.removed'));
    setEvents((list) => list.map((e) => (e.id === event.id ? { ...e, favorite } : e)));
    setActive((prev) => (prev && prev.id === event.id ? { ...prev, favorite } : prev));
  }

  return (
    <MobileShell title={t('events.title')} back="/">
      <div className="space-y-3 px-4 py-4">
        <SearchInput value={q} onChange={setQ} placeholder={t('events.searchPlaceholder')} />
        <ChipBar
          options={FILTERS.map((f) => ({ value: f.value, label: t(f.key) }))}
          value={filter}
          onChange={setFilter}
        />
      </div>

      {!events ? (
        <Spinner />
      ) : events.length === 0 ? (
        <EmptyState icon={Icon.Calendar} title={t('events.empty')} hint={t('events.emptyHint')} />
      ) : (
        <ul className="space-y-4 px-4 pb-6">
          {events.map((event) => (
            <li key={event.id}>
              <EventCard
                event={event}
                onOpen={() => {
                  setChoice(null);
                  setActive(event);
                }}
                onRegister={() => {
                  // กิจกรรมโหวตที่มีตัวเลือก ต้องเปิดรายละเอียดไปเลือกก่อน กดจากการ์ดตรง ๆ ไม่ได้
                  if (event.kind === 'vote' && event.options?.length > 0) {
                    setChoice(null);
                    setActive(event);
                    return;
                  }
                  register(event);
                }}
                onFavorite={() => toggleFavorite(event)}
              />
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={!!active}
        onClose={() => {
          setActive(null);
          setChoice(null);
        }}
      >
        {active && (
          <>
            <HeroImage src={active.image_url} maxH="max-h-[38vh]" />
            <div className="p-4">
              <div className="flex items-start gap-2">
                <h2 className="flex-1 text-lg font-bold leading-snug text-ink">{active.title}</h2>
                <button
                  onClick={() => toggleFavorite(active)}
                  className="text-primary"
                  aria-label={t('favorite.label')}
                >
                  <Icon.Heart size={22} filled={active.favorite} />
                </button>
              </div>

              <p className="mt-1 text-[17px] font-semibold text-slate">
                {t('events.receive')} <span className="text-primary">{num(active.points)}</span>{' '}
                {t('common.points')}
              </p>

              <div className="mt-3 space-y-1.5 text-sm text-muted">
                <p className="flex flex-wrap gap-x-4 gap-y-1">
                  <span className="flex items-center gap-1.5">
                    <Icon.Calendar size={15} /> {dateRange(active.event_date, active.end_date)}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Icon.Clock size={15} /> {timeRange(active.start_time, active.end_time)}
                  </span>
                </p>
                {active.location && (
                  <p className="flex items-center gap-1.5">
                    <Icon.Pin size={15} /> {active.location}
                  </p>
                )}
              </div>

              {active.description && (
                <section className="mt-4">
                  <h3 className="font-semibold text-ink">{t('events.details')}</h3>
                  <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-slate">
                    {active.description}
                  </p>
                </section>
              )}

              {active.agenda && (
                <section className="mt-4">
                  <h3 className="font-semibold text-ink">{t('events.schedule')}</h3>
                  <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-slate">{active.agenda}</p>
                </section>
              )}

              {active.kind === 'vote' && active.options?.length > 0 && (
                <section className="mt-4">
                  <h3 className="font-semibold text-ink">{t('events.chooseOption')}</h3>

                  <ul className="mt-2 space-y-2">
                    {active.options.map((option) => {
                      const picked = active.joined
                        ? String(active.chosen_option_id) === String(option.id)
                        : choice === option.id;

                      return (
                        <li key={option.id}>
                          <button
                            type="button"
                            onClick={() => !active.joined && setChoice(option.id)}
                            disabled={active.joined}
                            aria-pressed={picked}
                            className={`flex w-full items-center gap-3 rounded-card border p-3 text-left transition-colors ${
                              picked ? 'border-primary bg-primary-wash' : 'border-line bg-white'
                            } ${active.joined ? 'cursor-default' : 'hover:border-primary'}`}
                          >
                            {/* วงกลมเลือก วาดเองเพื่อให้คุมขนาดและสีได้ตรงกับดีไซน์ */}
                            <span
                              className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                                picked ? 'border-primary' : 'border-[#C9D2D2]'
                              }`}
                            >
                              {picked && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
                            </span>

                            <span className="min-w-0 flex-1">
                              <span className="block font-medium text-ink">{option.label}</span>
                              {option.detail && (
                                <span className="mt-0.5 block text-2xs text-muted">{option.detail}</span>
                              )}
                            </span>

                            {active.joined && (
                              <span className="shrink-0 text-2xs text-muted">{num(option.votes)}</span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                </section>
              )}

            </div>

            {/*
              ปุ่มลงทะเบียนยึดติดขอบล่างของหน้าต่าง เหมือนหน้าต่างรายละเอียดของรางวัล

              กิจกรรมที่มีทั้งรายละเอียด กำหนดการ และตัวเลือกโหวต ทำให้เนื้อหายาวเกินจอเตี้ย
              ถ้าปุ่มไหลไปอยู่ท้ายเนื้อหา ต้องเลื่อนลงจนสุดก่อนถึงจะกดได้
              ทั้งที่เป็นสิ่งเดียวที่เปิดหน้าต่างนี้มาทำ
            */}
            <div className="sticky bottom-0 border-t border-line bg-white px-4 pb-4 pt-3">
              <button
                onClick={() => {
                  if (active.kind === 'vote' && active.options?.length > 0 && !choice) {
                    toast(t('events.pickOne'));
                    return;
                  }
                  register(active, choice);
                }}
                disabled={active.joined}
                className={`w-full ${active.kind === 'vote' ? 'btn-gold' : 'btn-primary'}`}
              >
                {active.joined
                  ? t(active.kind === 'vote' ? 'events.voted' : 'events.registered')
                  : t(active.kind === 'vote' && active.options?.length > 0
                      ? 'events.confirmVote'
                      : active.kind === 'vote'
                        ? 'events.vote'
                        : 'events.register')}
              </button>
            </div>
          </>
        )}
      </Modal>

      <SuccessDialog result={success} t={t} onClose={() => setSuccess(null)} />

      <LocationIssueDialog
        issue={locationIssue}
        t={t}
        onClose={() => setLocationIssue(null)}
        onRetry={() => {
          const retry = locationIssue;
          setLocationIssue(null);
          register(retry.event, retry.optionId);
        }}
      />
    </MobileShell>
  );
}
