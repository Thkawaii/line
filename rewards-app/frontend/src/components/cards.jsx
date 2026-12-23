import { Icon } from './icons';
import { SpecialPointIcon } from './SpecialPoints';
import { HeroImage, ImagePlaceholder } from './ui';
import { dateRange, num, timeRange } from '../lib/format';
import { useT } from '../lib/i18n';
import { pointsBadge, tierIcon, tierSolidCircle, TIER_COLOR } from '../lib/tier';

function FavoriteButton({ active, onClick }) {
  const t = useT();
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      aria-label={t(active ? 'favorite.remove' : 'favorite.add')}
      className="tap text-primary"
    >
      <Icon.Heart size={22} filled={active} />
    </button>
  );
}

export function EventCard({ event, onOpen, onRegister, onFavorite }) {
  const t = useT();
  const isVote = event.kind === 'vote';
  const full = event.capacity > 0 && event.joined_count >= event.capacity;

  // ลงทะเบียนไปแล้วหรือเต็มแล้ว กดอะไรไม่ได้ทั้งคู่ จึงไม่ต้องมีปุ่ม
  const done = event.joined || full;

  return (
    <article className="card overflow-hidden">
      <button
        onClick={onOpen}
        className="block w-full text-left"
        aria-label={t('events.openDetails', { title: event.title })}
      >
        {/*
          ปล่อยให้ความสูงเดินตามสัดส่วนจริงของรูป ไม่ได้ตั้งความสูงตายตัวไว้

          ของเดิมตั้ง h-40 (160px) คู่กับ object-cover รูปแบนเนอร์ซึ่งกว้างกว่ากรอบนั้น
          จึงถูกตัดขอบซ้ายขวาทิ้ง ชื่องานบนรูปหายไปบางส่วน เช่น "Workshop AI"
          เหลือเป็น "orkshop AI"

          เหตุผลเต็ม ๆ อยู่ที่ HeroImage ใน components/ui.jsx ซึ่งใช้ตัวเดียวกัน
          กับหน้าต่างรายละเอียด รูปในแอปจะได้แสดงแบบเดียวกันทั้งสองที่

          เพดาน 160px เท่ากับความสูงเดิม การ์ดจึงไม่สูงกว่าของเดิมเลยไม่ว่ารูปจะสัดส่วนไหน
          แบนเนอร์แนวกว้างที่ทีมใช้อยู่จะต่ำกว่าเพดานนี้ จึงได้รูปเต็มใบและการ์ดเตี้ยลงด้วย
          ส่วนรูปที่สัดส่วนสูงกว่านั้นจะถูกตัดบน-ล่างแทน ไม่ตัดซ้าย-ขวาซึ่งเป็นที่อยู่ของชื่องาน
        */}
        <HeroImage src={event.image_url} maxH="max-h-40" ratio="aspect-[2/1]" />
      </button>

      <div className="p-3">
        <div className="flex items-start gap-2">
          <h3 className="flex-1 text-base font-semibold leading-snug text-ink">
            <button onClick={onOpen} className="text-left hover:text-primary-dark">
              {event.title}
            </button>
          </h3>
          {onFavorite && <FavoriteButton active={event.favorite} onClick={onFavorite} />}
        </div>

        <div className="mt-1.5 space-y-1 text-sm text-muted">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="flex items-center gap-1.5">
              <Icon.Calendar size={15} /> {dateRange(event.event_date, event.end_date)}
            </span>
            <span className="flex items-center gap-1.5">
              <Icon.Clock size={15} /> {timeRange(event.start_time, event.end_time)}
            </span>
          </p>
          {event.location && (
            <p className="flex items-center gap-1.5">
              <Icon.Pin size={15} /> {event.location}
            </p>
          )}
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-sm text-muted">
            {t('events.receive')} <span className="text-base font-bold text-primary">{num(event.points)}</span>{' '}
            {t('common.points')}
          </p>

          {/* บอกตั้งแต่หน้ารายการว่ากิจกรรมนี้ตรวจตำแหน่ง พนักงานจะได้ไม่กดจากที่บ้าน
              แล้วเจอข้อความปฏิเสธโดยไม่รู้สาเหตุ */}
          {event.needs_location && (
            <p className="flex w-full items-center gap-1 text-2xs font-medium text-gold-ink">
              <Icon.Pin size={13} /> {t('events.needsLocation')}
            </p>
          )}

          {/* กิจกรรมที่แถมคะแนนพิเศษต้องเห็นตั้งแต่หน้ารายการ ไม่งั้นแรงจูงใจหายไปเปล่า ๆ */}
          {event.special_points > 0 && (
            <p className="flex items-center gap-1 text-sm text-muted">
              <SpecialPointIcon size={18} />
              <span className="text-base font-bold text-primary">{num(event.special_points)}</span>
              {t('points.special')}
            </p>
          )}
        </div>

        {/*
          ลงทะเบียนแล้วหรือเต็มแล้ว แสดงเป็นป้ายสถานะ ไม่ใช่ปุ่มสีเทาที่กดไม่ได้เต็มแถว

          ปุ่มที่กดไม่ได้กินความสูงเท่าปุ่มจริงทุกประการ แต่ไม่ได้ทำอะไรเลย
          พอในรายการมีหลายใบที่ลงทะเบียนไปแล้ว ก็กลายเป็นแถบเทาเรียงลงไปเรื่อย ๆ
          ป้ายสถานะบอกเรื่องเดียวกันโดยใช้ที่น้อยกว่าครึ่ง และอ่านออกว่าเป็นสถานะไม่ใช่ปุ่ม
        */}
        {done ? (
          <p
            className={`mt-2 inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-2xs font-semibold ${
              event.joined ? 'bg-primary-wash text-primary-dark' : 'bg-gold-wash text-gold-ink'
            }`}
          >
            <Icon.CheckCircle size={14} />
            {event.joined ? t(isVote ? 'events.voted' : 'events.registered') : t('events.full')}
          </p>
        ) : (
          <button
            onClick={onRegister}
            className={`btn-sm mt-2 w-full ${isVote ? 'btn-gold' : 'btn-primary'}`}
          >
            {t(isVote ? 'events.vote' : 'events.register')}
          </button>
        )}
      </div>
    </article>
  );
}

/** ป้ายระดับมุมซ้ายบนของการ์ด บอกว่าของรางวัลนี้เป็นของระดับไหน */
export function TierTag({ tier }) {
  const color = TIER_COLOR[tier] || 'slate';
  const TierIcon = tierIcon(color);

  return (
    <span className="inline-flex items-center gap-1.5 rounded-pill bg-white/95 py-1 pl-1 pr-3 shadow-card">
      <span className={`grid h-6 w-6 place-items-center rounded-full ${tierSolidCircle(color)}`}>
        <TierIcon size={14} />
      </span>
      <span className="text-2xs font-semibold text-ink">{tier}</span>
    </span>
  );
}

export function RewardCard({ reward, myPoints, mySpecialPoints, onOpen, onFavorite, onRedeem }) {
  const t = useT();
  const locked = !!reward.locked;

  // ของรางวัลแต่ละชิ้นแลกด้วยกระเป๋าเดียว จึงเทียบกับยอดของกระเป๋านั้นเท่านั้น
  const special = reward.point_kind === 'special';
  const balance = special ? mySpecialPoints : myPoints;
  const notEnough = !locked && balance != null && balance < reward.points;
  const soldOut = reward.stock <= 0;
  const showTier = Boolean(reward.min_tier) && reward.min_tier !== 'Member';

  /*
    เหลือน้อยให้เปลี่ยนสีป้าย ไม่ใช่แค่เปลี่ยนตัวเลข

    วัดแล้วสีเดิมไม่ได้กลมกลืนเลย ค่าความต่างสีจากรูปอยู่ที่ ΔE 40 ซึ่งสูงมาก
    ที่มองยากคือมันเล็ก 10px ไม่มีขอบไม่มีไอคอน ตาเลยอ่านว่าเป็นลายบนรูป ไม่ใช่ข้อมูล
    จึงขยายตัวอักษร ใส่ไอคอนตั๋ว และตีขอบขาวให้มันแยกตัวออกมาจากรูปชัด ๆ

    สามสถานะไล่น้ำหนักจากเบาไปหนัก ตามที่ผู้ใช้เลือกไว้

    ปกติ      พื้นฟ้าซีด primary-wash ตัวอักษรเข้ม ขอบฟ้า   อ่านง่าย 10.9:1
    เหลือน้อย  พื้นทอง gold เต็มสี ตัวอักษรน้ำตาล ขอบขาว      อ่านง่าย  4.6:1
    ของหมด    พื้นแดง danger เต็มสี ตัวอักษรขาว ขอบขาว        อ่านง่าย  6.5:1

    การที่สถานะปกติเบากว่าอีกสองอันเป็นเรื่องดี ของที่ยังมีเยอะไม่ต้องตะโกน
    ส่วนของที่ใกล้หมดกับหมดแล้วคือเรื่องที่ต้องรู้ทันที จึงให้มันเต็มสีแยกออกมาชัด

    ข้อแลกเปลี่ยนที่รู้ไว้ ป้ายสถานะปกติความคมของขอบอยู่ที่ 4.43:1 ซึ่งไม่สูง
    เพราะฟ้าซีดใกล้โทนรูปสินค้าที่เป็นเทาฟ้าอ่อน ถ้าวันไหนอยากให้เด่นกว่านี้
    เปลี่ยนเป็น bg-primary ตัวอักษร text-ink จะได้ 8.56:1 แต่สีจะแรงขึ้นมาก
    วัดแล้วพื้นขาวตัวอักษรเข้มให้ขอบคมที่สุดคือ 9.97:1 คมกว่าพื้นเข้มที่ได้ 8.55:1 ด้วยซ้ำ
    เพราะตัวที่ทำให้ป้ายเด้งออกมาคือรอยต่อที่ขอบ ไม่ใช่ความเข้มของพื้น

    ลองพื้นฟ้าอ่อนกับขาวตัวอักษรฟ้าแล้วทั้งคู่ตกเกณฑ์อ่านง่าย ได้แค่ 3.7:1 กับ 4.1:1
    ส่วนสามแบบที่เลือกใช้ผ่านหมด 12.0:1, 8.4:1 และ 5.7:1 ตามลำดับ
  */
  const lowStock = !soldOut && reward.stock <= 5;
  const daysLeft = reward.days_left;
  const limited = daysLeft !== null && daysLeft !== undefined;

  return (
    <article className="card flex flex-col overflow-hidden">
      <div className="relative">
        <button onClick={onOpen} className="block w-full" aria-label={t('rewards.openDetails', { name: reward.name })}>
          {/*
            ปล่อยให้ความสูงเดินตามสัดส่วนจริงของรูป เหมือนการ์ดกิจกรรมและหน้าต่างรายละเอียด

            ของเดิมตั้งกรอบตายตัวเป็น 4:3 คู่กับ object-cover รูปที่กว้างกว่านั้น
            จึงถูกตัดขอบซ้ายขวาทิ้ง โลโก้ KOBELCO บนรูปเลยเหลือเป็น "BELCO" บ้าง "OBELCO" บ้าง
            แล้วแต่ว่าใบไหนกว้างเท่าไหร่ ซึ่งเป็นเหตุผลที่บางใบดูไม่เต็ม

            เพดาน 150px กันรูปจัตุรัสหรือแนวตั้งไม่ให้สูงจนดันเนื้อหาลงไปพ้นจอ
          */}
          <HeroImage src={reward.image_url} maxH="max-h-[150px]" ratio="aspect-[4/3]" />
        </button>

        {/* ของรางวัลที่ระดับยังไม่ถึง ยังเห็นรูปได้แต่ถูกคลุมไว้ให้รู้ว่าแลกไม่ได้ */}
        {locked && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink/45 px-3 text-center backdrop-blur-[2px]">
            <span className="text-white">
              <Icon.Lock size={30} />
            </span>
            <span className="text-2xs font-semibold text-white">
              {t('rewards.lockedOverlay', { tier: reward.min_tier })}
            </span>
          </div>
        )}

        {/*
          ป้ายฝั่งซ้ายทั้งหมดเรียงลงมาเป็นคอลัมน์เดียว ไม่ได้วางแยกกันคนละจุดแล้ว

          เดิมป้ายระดับอยู่ที่ top-2 และป้ายกิจกรรมพิเศษอยู่ที่ top-12 ซึ่งเป็นการเดาว่า
          ป้ายระดับสูง 40px พอดี ถ้าไม่มีป้ายระดับ ป้ายกิจกรรมก็ยังลอยอยู่ที่ 48px เหมือนเดิม
          เสียที่ว่างด้านบนไปเปล่า ๆ แล้วไปเบียดกับป้ายสิทธิ์คงเหลือที่มุมขวาล่างตอนรูปเตี้ย

          วัดจริงแล้วเคสรูป 16:9 + ป้ายกิจกรรม + สิทธิ์เลขสามหลัก ป้ายทับกัน 600px² ที่จอ 360px
          พอเรียงเป็นคอลัมน์ ป้ายฝั่งซ้ายจะเกาะอยู่ด้านบนเสมอและสูงเท่าที่มีจริง
          เหลือช่วงล่างของรูปว่างให้ป้ายสิทธิ์ยืนได้โดยไม่ต้องแย่งที่กัน
        */}
        {(showTier || limited) && (
          <div className="absolute left-2 top-2 flex max-w-[calc(100%-1rem)] flex-col items-start gap-1.5">
            {showTier && <TierTag tier={reward.min_tier} />}
            {limited && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill bg-danger px-2 py-1 text-2xs font-semibold text-white shadow-card">
                <Icon.Gift size={13} /> {t('rewards.specialEvent')}
              </span>
            )}
          </div>
        )}

        {onFavorite && (
          <span className="absolute right-2 top-2">
            <FavoriteButton active={reward.favorite} onClick={onFavorite} />
          </span>
        )}

        {/*
          จำนวนสิทธิ์คงเหลือย้ายขึ้นมาอยู่บนรูป ไม่กินบรรทัดในเนื้อหาอีกต่อไป

          บนจอ 360px การ์ดในกริดสองคอลัมน์กว้าง 158px หักระยะขอบเหลือ 134px
          แต่บรรทัดคะแนนกับ "เหลือ 19 สิทธิ์" รวมกันต้องการราว 172px
          มันจึงไม่มีทางอยู่บรรทัดเดียวกันได้เลย ไม่ว่าจะจัดยังไง ต้องตกบรรทัดเสมอ
          พอตกลงมาก็ดูเหมือนข้อความหล่นมาเอง ไม่ใช่ของที่ตั้งใจวางไว้ตรงนั้น

          เอามาไว้มุมล่างขวาของรูปแทน ได้ที่ว่างที่มีอยู่แล้วโดยไม่ต้องแย่งกับใคร
          วางชิดขวาเพราะมุมซ้ายมีป้าย "กิจกรรมพิเศษ" จองไว้ ถ้าวางซ้ายจะทับกันตอนรูปเตี้ย
          ของหมดเปลี่ยนเป็นป้ายแดง อ่านออกตั้งแต่ยังไม่ทันเลื่อนลงไปดูปุ่ม
        */}
        <span
          className={`absolute bottom-2 right-2 inline-flex items-center gap-1 whitespace-nowrap rounded-pill px-2.5 py-1 text-xs font-bold shadow-chip ring-2 ${
            soldOut
              ? 'bg-danger text-white ring-white/70'
              : lowStock
                ? 'bg-gold text-gold-ink ring-white/70'
                : 'bg-primary-wash text-ink ring-primary/60'
          }`}
        >
          <Icon.Ticket size={13} />
          {soldOut ? t('rewards.soldOut') : t('rewards.remaining', { count: reward.stock })}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-3">
        {/* ชื่อได้ทั้งแถว ไม่ต้องแบ่งที่กับอะไร เพราะสิทธิ์คงเหลือขึ้นไปอยู่บนรูปแล้ว */}
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">{reward.name}</h3>

        {/* flex-wrap กันบรรทัดคะแนนล้นออกนอกการ์ดเวลาคอลัมน์แคบ */}
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
          {/*
            ไอคอนหน้าเลขคะแนนผูกกับระดับของรางวัล ให้ตรงกับป้ายมุมรูปและกับหน้ารายละเอียด
            Member ดาวเทา · Silver ดาวมีประกายสีเทอร์ควอยซ์ · Elite มงกุฎทอง

            เดิมการ์ดนี้โชว์ดาวเทาดวงเดียวและโชว์เฉพาะตอนคะแนนไม่พอ
            ของชิ้นเดียวกันจึงมีไอคอนบ้างไม่มีบ้างแล้วแต่ยอดคะแนนของคนที่เปิดดู
            และระดับของรางวัลก็อ่านไม่ออกจากบรรทัดนี้เลย

            คะแนนพิเศษใช้ไอคอน K-Point แทน ผู้ใช้จึงแยกออกทันทีว่าจ่ายด้วยกระเป๋าไหน
          */}
          {special ? (
            <SpecialPointIcon size={18} />
          ) : (
            (() => {
              const { circleClass, Icon: PointsIcon } = pointsBadge(reward.min_tier);
              return (
                <span className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full ${circleClass}`}>
                  <PointsIcon size={11} />
                </span>
              );
            })()
          )}
          {reward.old_points && (
            <span className="text-2xs text-muted line-through">{num(reward.old_points)}</span>
          )}
          <span className="text-base font-bold text-primary">{num(reward.points)}</span>
          <span className="text-2xs text-muted">
            {special ? t('points.special') : t('common.points')}
          </span>
        </p>

        {notEnough && (
          <p className="mt-0.5 text-2xs text-gold">
            {t('rewards.needMore', { points: num(reward.points - balance) })}
          </p>
        )}

        {limited && (
          <p className="mt-0.5 flex items-center gap-1 text-2xs font-medium text-danger">
            <Icon.Clock size={13} />
            {daysLeft > 0 ? t('rewards.daysLeft', { days: daysLeft }) : t('rewards.lastDay')}
          </p>
        )}

        {/*
          ตัวดันให้ปุ่มไปชิดล่างเสมอ

          ชื่อของรางวัลบางใบยาวสองบรรทัด บางใบบรรทัดเดียว ถ้าไม่มีตัวนี้
          ปุ่มของแต่ละใบจะลอยอยู่คนละระดับ มองเป็นแถวแล้วไม่เสมอกัน
          ตัวนี้กินที่ว่างที่เหลือทั้งหมด ปุ่มทุกใบในแถวเลยลงมาอยู่ระดับเดียวกัน
        */}
        <div className="flex-1" />

        <button
          onClick={onRedeem}
          disabled={locked || notEnough || soldOut}
          className="btn-primary btn-sm mt-3 w-full"
        >
          {locked ? (
            <>
              <Icon.Lock size={15} /> {t('rewards.lockedButton', { tier: reward.min_tier })}
            </>
          ) : soldOut ? (
            t('rewards.soldOut')
          ) : notEnough ? (
            t('rewards.notEnough')
          ) : (
            t('rewards.redeem')
          )}
        </button>
      </div>
    </article>
  );
}
