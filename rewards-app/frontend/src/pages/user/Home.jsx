import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import MobileShell from '../../components/MobileShell';
import { Icon } from '../../components/icons';
import { HeroImage, ImagePlaceholder, Spinner } from '../../components/ui';
import TierProgress from '../../components/TierProgress';
import { dateRange, num, timeRange } from '../../lib/format';
import { tierCard, tierCircle, tierIcon } from '../../lib/tier';
import { useLanguage, useT } from '../../lib/i18n';
import { SpecialExpiryNote, SpecialPointIcon } from '../../components/SpecialPoints';
import LanguagePicker from '../../components/LanguagePicker';

/**
 * แบนเนอร์หนึ่งใบ ถ้าตั้งลิงก์ไว้ให้กดไปตามลิงก์ได้
 * ลิงก์ภายในแอป (ขึ้นต้นด้วย /) ใช้ Link เพื่อไม่ให้โหลดหน้าใหม่ทั้งหน้า
 * ลิงก์ภายนอกเปิดแท็บใหม่ พร้อม rel กันหน้าปลายทางเข้าถึงหน้าเราได้
 */
function BannerSlide({ banner }) {
  const t = useT();
  // แบนเนอร์เป็นรูปที่ออกแบบมาทั้งใบ ถ้าครอบด้วยความสูงตายตัวแล้วครอป ข้อความบนรูปจะหายไป
  const image = (
    <HeroImage
      src={banner.image_url}
      alt={banner.title || ''}
      maxH="max-h-[200px]"
      ratio="aspect-[2/1]"
      className="rounded-card"
    />
  );
  const link = (banner.link_url || '').trim();

  if (!link) return image;

  if (link.startsWith('/')) {
    return (
      <Link to={link} aria-label={banner.title || t('home.banner')}>
        {image}
      </Link>
    );
  }

  return (
    <a href={link} target="_blank" rel="noopener noreferrer" aria-label={banner.title || t('home.banner')}>
      {image}
    </a>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const [data, setData] = useState(null);
  const [slide, setSlide] = useState(0);
  const trackRef = useRef(null);

  useEffect(() => {
    api.home().then(setData).catch(() => setData(null));
  }, [lang]);

  if (!data) {
    return (
      <MobileShell bell={false}>
        <Spinner />
      </MobileShell>
    );
  }

  const { user, banners, rewards, events, tierTarget, nextTier } = data;
  const TierIcon = tierIcon(user.tier_color);
  const theme = tierCard(user.tier_color);
  const slides = banners.length ? banners : [{ id: 'empty' }];

  const goSlide = (index) => {
    const next = (index + slides.length) % slides.length;
    setSlide(next);
    const track = trackRef.current;
    if (track) track.scrollTo({ left: track.clientWidth * next, behavior: 'smooth' });
  };

  return (
    <MobileShell bell={false}>
      <header
        className="flex items-center justify-between bg-white px-4 py-3"
        style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
      >
        <LanguagePicker align="left" />
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate">
            {t('home.greeting', { name: user.display_name.split(' ')[0] })}
          </span>
          <Link to="/notifications" className="tap text-slate" aria-label={t('common.notifications')}>
            <Icon.Bell size={22} />
          </Link>
        </div>
      </header>

      <div className="space-y-5 px-4 py-4">
        {/* การ์ดคะแนนสะสม */}
        <section className={`rounded-2xl p-3.5 shadow-card ${theme.surface}`}>
          <div className="flex items-center gap-2.5">
            <span className={`grid h-8 w-8 place-items-center rounded-full ${tierCircle(user.tier_color)}`}>
              <TierIcon size={18} />
            </span>
            <span className={`flex-1 text-base font-bold ${theme.title}`}>{user.tier}</span>
            <Link to="/points/history" className={`tap flex items-center text-sm ${theme.link}`}>
              {t('home.pointsHistory')} <Icon.Next size={14} />
            </Link>
          </div>

          {/* คะแนนพิเศษเป็นกระเป๋าคนละใบ แสดงคู่กันตั้งแต่หน้าแรก
              พนักงานจะได้ไม่งงว่าทำไมแลกของที่ติดไอคอนนี้ไม่ได้ทั้งที่คะแนนดูเยอะ

              วางต่อท้ายคะแนนหลักในแถวเดียวกัน ของเดิมแยกคนละแถวทำให้การ์ดสูงเกินจำเป็น
              flex-wrap กันไว้เผื่อยอดหลักแสน สองก้อนจะได้ตกบรรทัดแทนที่จะล้นขอบการ์ด */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className={`text-[22px] font-bold leading-none ${theme.value}`}>
              {num(user.points)} <span className="text-sm">{t('common.points')}</span>
            </p>
            <p className="flex items-center gap-1">
              <SpecialPointIcon size={18} />
              <span className={`text-sm font-bold leading-none ${theme.value}`}>
                {num(user.special_points || 0)}
              </span>
              <span className={`text-2xs ${theme.muted}`}>{t('points.special')}</span>
            </p>
          </div>

          {/* วันหมดอายุของคะแนนพิเศษ ขึ้นเป็นป้ายเตือนเองเมื่อใกล้ถึงกำหนด
              หน้าแรกคือหน้าที่พนักงานเปิดบ่อยที่สุด เตือนตรงนี้จึงถึงตัวคนที่ยังไม่ได้เข้าไปดูหน้าคะแนน */}
          <SpecialExpiryNote user={user} theme={theme} />

          <div className="mt-2.5">
            <TierProgress compact points={user.points} target={tierTarget} nextTier={nextTier} theme={theme} />
          </div>
        </section>

        {/* แบนเนอร์ */}
        <section className="relative">
          <div
            ref={trackRef}
            className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-card"
            onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          >
            {slides.map((banner) => (
              <div key={banner.id} className="w-full shrink-0 snap-center">
                <BannerSlide banner={banner} />
              </div>
            ))}
          </div>

          {slides.length > 1 && (
            <>
              <button
                onClick={() => goSlide(slide - 1)}
                aria-label={t('home.bannerPrev')}
                className="absolute left-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-slate shadow-card"
              >
                <Icon.Back size={18} />
              </button>
              <button
                onClick={() => goSlide(slide + 1)}
                aria-label={t('home.bannerNext')}
                className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-slate shadow-card"
              >
                <Icon.Next size={18} />
              </button>
              <div className="mt-2.5 flex justify-center gap-1.5">
                {slides.map((banner, index) => (
                  <button
                    key={banner.id}
                    onClick={() => goSlide(index)}
                    aria-label={t('home.bannerGoto', { index: index + 1 })}
                    className={`h-1.5 rounded-pill transition-all ${
                      index === slide ? 'w-4 bg-primary' : 'w-1.5 bg-[#CFD4D4]'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </section>

        {/* ประชาสัมพันธ์
            ปุ่มใน LINE พาเข้ามาที่ /pr ตรง ๆ อยู่แล้ว การ์ดนี้มีไว้ให้คนที่อยู่ในแอป
            หาเจอโดยไม่ต้องย้อนออกไปกดจาก LINE ใหม่ */}
        <Link to="/pr" className="card flex items-center gap-3 p-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary-wash text-primary">
            <Icon.Megaphone size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold text-ink">{t('pr.title')}</span>
            <span className="block text-2xs text-muted">{t('pr.homeSubtitle')}</span>
          </span>
          <span className="shrink-0 text-muted">
            <Icon.Next size={18} />
          </span>
        </Link>

        {/* ของรางวัล */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <span className="text-primary">
                <Icon.Gift size={20} />
              </span>
              {t('home.rewards')}
            </h2>
            <Link to="/rewards" className="tap flex items-center text-sm text-primary">
              {t('common.seeAll')} <Icon.Next size={14} />
            </Link>
          </div>

          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
            {rewards.map((reward) => (
              <button
                key={reward.id}
                onClick={() => navigate(`/rewards?focus=${reward.id}`)}
                /*
                  flex-col ไม่ได้ใส่เพื่อจัดวาง แต่เพื่อกันปุ่มจัดเนื้อหากลางแนวตั้งเอง

                  การ์ดในแถวนี้ถูกยืดให้สูงเท่าใบที่สูงที่สุด และเบราว์เซอร์จัดเนื้อหา
                  ข้างใน button ให้อยู่กลางแนวตั้งโดยปริยาย ใบที่รูปเตี้ยกว่าจึงมีช่องว่าง
                  โผล่เหนือรูป ดูเหมือนรูปไม่เต็มกรอบ
                  พอเป็น flex-col เนื้อหาจะเริ่มจากขอบบนเสมอ ที่ว่างไปกองอยู่ข้างล่างแทน
                */
                className="card flex w-40 shrink-0 flex-col overflow-hidden text-left"
              >
                {/*
                  กรอบจัตุรัสคู่กับ object-cover ตัดขอบซ้ายขวาของรูปที่กว้างกว่าจัตุรัสทิ้ง
                  โลโก้บนรูปเลยเหลือไม่ครบ เช่น KOBELCO กลายเป็น OBELCO
                  ใช้สัดส่วนจริงของรูปแทน เพดาน 160px เท่าด้านของจัตุรัสเดิม
                */}
                <HeroImage src={reward.image_url} maxH="max-h-40" ratio="aspect-square" />
                <div className="p-2.5">
                  <p className="line-clamp-2 text-sm font-semibold text-ink">{reward.name}</p>
                  <p className="mt-1 flex items-center gap-1 text-sm font-bold text-primary">
                    {reward.point_kind === 'special' && <SpecialPointIcon size={16} />}
                    {num(reward.points)}{' '}
                    <span className="text-2xs font-normal text-muted">
                      {reward.point_kind === 'special' ? t('points.special') : t('common.points')}
                    </span>
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* กิจกรรมที่กำลังเปิด */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <span className="text-primary">
                <Icon.Calendar size={20} />
              </span>
              {t('home.events')}
            </h2>
            <Link to="/events" className="tap flex items-center text-sm text-primary">
              {t('common.seeAll')} <Icon.Next size={14} />
            </Link>
          </div>

          <ul className="space-y-3">
            {events.map((event) => (
              <li key={event.id}>
                <Link to="/events" className="card flex gap-3 overflow-hidden p-3">
                  <ImagePlaceholder src={event.image_url} className="h-20 w-24 shrink-0 rounded-[8px]" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{event.title}</p>
                    <p className="mt-1 text-2xs text-muted">
                      {dateRange(event.event_date, event.end_date)}
                    </p>
                    <p className="text-2xs text-muted">{timeRange(event.start_time, event.end_time)}</p>
                    <p className="mt-1 text-sm text-muted">
                      {t('home.receive')} <span className="font-bold text-primary">{num(event.points)}</span>{' '}
                      {t('common.points')}
                      {event.special_points > 0 && (
                        <span className="ml-2 inline-flex items-center gap-1">
                          <SpecialPointIcon size={15} />
                          <span className="font-bold text-primary">{num(event.special_points)}</span>
                        </span>
                      )}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </MobileShell>
  );
}
