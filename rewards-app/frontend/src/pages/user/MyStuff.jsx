import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { api } from '../../lib/api';
import MobileShell from '../../components/MobileShell';
import { RewardCard, EventCard } from '../../components/cards';
import {
  Badge,
  EmptyState,
  ImagePlaceholder,
  Modal,
  Notice,
  SegmentedToggle,
  Spinner,
  useToast,
} from '../../components/ui';
import { Icon } from '../../components/icons';
import { countdown, dateTime, num } from '../../lib/format';
import { copyText } from '../../lib/clipboard';
import { useLanguage } from '../../lib/i18n';

export function FavoritesPage() {
  const toast = useToast();
  const { t, lang } = useLanguage();
  const [type, setType] = useState('reward');
  const [items, setItems] = useState(null);

  const load = useCallback(() => {
    setItems(null);
    api.favorites(type).then(({ items }) => setItems(items));
  }, [type, lang]);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(id) {
    await api.toggleFavorite(type, id);
    toast(t('favorite.removed'));
    load();
  }

  return (
    <MobileShell title={t('favorites.title')} back="/profile">
      <div className="flex justify-center px-4 py-4">
        <SegmentedToggle
          value={type}
          onChange={setType}
          options={[
            { value: 'event', label: t('favorites.tabEvents') },
            { value: 'reward', label: t('favorites.tabRewards') },
          ]}
        />
      </div>

      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Icon.Heart}
          title={t('favorites.empty')}
          hint={t('favorites.emptyHint')}
        />
      ) : type === 'reward' ? (
        /* คอลัมน์เดินตามความกว้างจริง เหมือนหน้าของรางวัล จอแคบจะเหลือคอลัมน์เดียวเอง */
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 px-4 pb-6">
          {items.map((reward) => (
            <RewardCard
              key={reward.id}
              reward={{ ...reward, favorite: true }}
              onOpen={() => {}}
              onFavorite={() => remove(reward.id)}
              onRedeem={() => {}}
            />
          ))}
        </div>
      ) : (
        <ul className="space-y-4 px-4 pb-6">
          {items.map((event) => (
            <li key={event.id}>
              <EventCard
                event={{ ...event, favorite: true, joined: false, joined_count: 0, capacity: 0 }}
                onOpen={() => {}}
                onRegister={() => {}}
                onFavorite={() => remove(event.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </MobileShell>
  );
}

/*
หน้าต่าง QR สำหรับรับของรางวัล

QR มีอายุสั้นและเซ็นกำกับจากเซิร์ฟเวอร์ ไม่ใช่การเอารหัสอ้างอิงมาแปลงเป็นรูปเฉย ๆ
รหัสอ้างอิงพิมพ์อยู่บนการ์ดอยู่แล้ว ใครถ่ายหน้าจอส่งต่อก็เอาไปรับของแทนได้
QR ที่หมดอายุในไม่กี่นาทีจึงบังคับให้เป็นเจ้าตัวเปิดแอปตอนนั้นจริง ๆ

หมดเวลาแล้วไม่ปิดหน้าต่างทิ้ง แต่ขอรหัสใหม่ให้เอง
คนที่ยืนต่อแถวอยู่ไม่ควรต้องย้อนกลับไปกดใหม่ตั้งแต่ต้น
*/
/*
  กันหน้าจอดับระหว่างถือ QR รอให้เจ้าหน้าที่สแกน

  Screen Wake Lock ใช้ได้เฉพาะหน้าที่เปิดผ่าน https และเบราว์เซอร์ที่รองรับเท่านั้น
  ไม่มีก็ข้ามไปเงียบ ๆ เพราะเป็นของเสริม ไม่ใช่สิ่งที่หน้าต่างนี้ต้องมีถึงจะทำงานได้

  ระบบจะปล่อยสิทธิ์คืนเองเมื่อผู้ใช้สลับไปแอปอื่น จึงต้องขอใหม่ตอนกลับมาที่หน้านี้
*/
function useScreenAwake(active) {
  useEffect(() => {
    if (!active || typeof navigator.wakeLock?.request !== 'function') return undefined;

    let lock = null;
    let closed = false;

    const hold = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
      } catch {
        // ผู้ใช้ปิดไว้ หรือเครื่องอยู่ในโหมดประหยัดแบต ปล่อยให้จอดับตามปกติ
      }
    };

    const onVisible = () => {
      if (!closed && document.visibilityState === 'visible') hold();
    };

    hold();
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release?.().catch(() => {});
    };
  }, [active]);
}

export function RewardQrModal({ item, onClose }) {
  const { t } = useLanguage();
  const toast = useToast();
  const [info, setInfo] = useState(null);
  const [image, setImage] = useState('');
  const [left, setLeft] = useState(0);
  const [error, setError] = useState('');

  useScreenAwake(!!item);

  const refresh = useCallback(async () => {
    if (!item) return;
    try {
      setError('');
      const data = await api.myRewardQr(item.id);
      setInfo(data);
      setLeft(data.expiresIn);

      /*
        width 720 เพราะ QR แสดงกว้าง 236px บนจอที่มีความละเอียด 3 เท่า
        ถ้าสร้างมาเล็กกว่านั้นแล้วมายืดด้วย CSS ขอบของช่องสี่เหลี่ยมจะเบลอ
        กล้องเครื่องสแกนอ่านยากขึ้น

        margin 2 คือขอบขาวรอบ QR นับเป็นจำนวนช่อง ของเดิมใช้ 1 ซึ่งบางกว่า
        ที่มาตรฐานแนะนำ ขอบขาวแคบไปทำให้เครื่องสแกนหาตำแหน่งมุมไม่เจอ
      */
      setImage(await QRCode.toDataURL(data.token, { width: 720, margin: 2 }));
    } catch (err) {
      setError(err.message);
    }
  }, [item]);

  useEffect(() => {
    setInfo(null);
    setImage('');
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (left <= 0) return;
    const timer = setInterval(() => setLeft((n) => (n <= 1 ? 0 : n - 1)), 1000);
    return () => clearInterval(timer);
  }, [left]);

  useEffect(() => {
    if (left === 0 && info) refresh();
  }, [left, info, refresh]);

  async function copyRef() {
    const copied = await copyText(item.ref_code);
    // บอกผลตามจริงเสมอ ของเดิมพลาดแล้วเงียบ ผู้ใช้กดซ้ำหลายครั้งโดยไม่รู้ว่าเกิดอะไรขึ้น
    toast(t(copied ? 'myRewards.copied' : 'common.copyFailed'), copied ? 'primary' : 'dark');
  }

  // เหลือไม่ถึงหนึ่งนาที เปลี่ยนเป็นสีเหลืองอำพัน ผู้ใช้จะได้เห็นเองว่าใกล้หมดแล้ว
  // โดยไม่ต้องจ้องตัวเลข ตอนที่กำลังยื่นจอให้เจ้าหน้าที่
  const urgent = left > 0 && left <= 60;

  return (
    <Modal open={!!item} onClose={onClose} size="sm">
      <div className="qr-sheet p-5">
        {/*
          หัวเรื่องเว้นที่ทางขวาไว้ให้ปุ่มปิดของ Modal ซึ่งลอยอยู่มุมขวาบนเสมอ

          เดิมแถบรหัสอ้างอิงเริ่มที่ขอบบนพอดี ปุ่มคัดลอกจึงไปซ้อนใต้ปุ่มปิด
          กดทีไรก็ลุ้นว่าจะได้คัดลอกหรือได้ปิดหน้าต่าง
        */}
        <div className="pr-10">
          <h2 className="text-base font-bold leading-snug text-ink">{t('myRewards.qrTitle')}</h2>
          <p className="mt-0.5 truncate text-2xs text-muted">{item?.name}</p>
        </div>

        {/*
          รหัสอ้างอิงอยู่เหนือ QR เพราะเป็นทางสำรองตอนกล้องเจ้าหน้าที่อ่านไม่ติด
          ให้เขาพิมพ์รหัสเข้าเครื่องสแกนได้เลยโดยไม่ต้องปิดหน้าต่างนี้

          แต่ทำให้เบากว่าเดิม เส้นบางพื้นขาว ไม่ใช่แถบสีทึบ
          เพราะพระเอกของหน้าต่างนี้คือ QR ด้านล่าง ไม่ใช่รหัส
        */}
        <div className="mt-4 flex items-center gap-3 rounded-card border border-line px-3.5 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-2xs text-muted">{t('myRewards.refCode')}</p>
            <p className="select-all truncate text-sm font-bold tracking-wide tabular-nums text-ink">
              {item?.ref_code}
            </p>
          </div>
          <button
            onClick={copyRef}
            aria-label={t('myRewards.copy')}
            className="flex shrink-0 items-center gap-1 rounded-pill px-2.5 py-1.5 text-2xs font-semibold text-primary hover:bg-primary-wash"
          >
            <Icon.Copy size={16} />
            {t('myRewards.copyShort')}
          </button>
        </div>

        <div className="mt-3 overflow-hidden rounded-card border border-line bg-white">
          {/*
            พื้นขาวล้วนรอบ QR ไม่ใช่สีพื้นหลังของแอป เพราะเครื่องสแกนอ่านจาก
            ความต่างระหว่างขาวกับดำ พื้นสีเทาอ่อนลดความต่างนั้นลงโดยไม่จำเป็น
          */}
          <div className="qr-plate p-4">
            {error ? (
              <div>
                <Notice>{error}</Notice>
                <button onClick={refresh} className="btn-ghost btn-sm mt-3 w-full">
                  <Icon.Refresh size={16} /> {t('myRewards.qrRenew')}
                </button>
              </div>
            ) : (
              /*
                กล่องสี่เหลี่ยมจัตุรัสกว้างเท่า QR จริง จองที่ไว้ล่วงหน้าพอดีกับของที่จะมา
                หน้าต่างจึงไม่กระโดดขยายตอนรูปโหลดเสร็จ ซึ่งเป็นจังหวะที่นิ้วผู้ใช้
                มักอยู่เหนือจอพอดี และไม่มีที่ว่างเหลือเกินจำเป็นบนจอเล็ก
              */
              <div className="qr-square mx-auto grid aspect-square w-[236px] max-w-full place-items-center">
                {image ? (
                  <img src={image} alt={t('myRewards.qrImageAlt')} className="w-full" />
                ) : (
                  <Spinner />
                )}
              </div>
            )}
          </div>

          {/*
            เวลาที่เหลือ

            ของเดิมเป็นปุ่มทรงแคปซูลที่มีไอคอนรีเฟรชกับตัวเลขอยู่ด้วยกัน
            อ่านไม่ออกว่าตัวเลขนั้นกำลังนับถอยหลังอยู่ หรือเป็นปุ่มที่ต้องกด
            ส่วนคำอธิบายไปอยู่เป็นตัวเล็กสีเทาข้างล่างอีกที

            ที่นี่แยกเป็นสองอย่างชัด ๆ ซ้ายคือสถานะ (อ่านอย่างเดียว) ขวาคือปุ่ม
            เหลือไม่ถึงหนึ่งนาทีทั้งแถวเปลี่ยนเป็นสีเหลืองอำพัน เห็นได้โดยไม่ต้องอ่านตัวเลข
          */}
          <div
            className={`flex items-center justify-between gap-3 border-t border-line px-4 py-3 ${
              urgent ? 'bg-gold-wash' : 'bg-page/50'
            }`}
          >
            <span
              className={`flex items-center gap-1.5 text-2xs ${urgent ? 'text-gold-ink' : 'text-muted'}`}
            >
              <Icon.Clock size={15} />
              {t('myRewards.qrExpiresLabel')}
              <b className={`text-sm tabular-nums ${urgent ? 'text-gold-ink' : 'text-ink'}`}>
                {countdown(left)}
              </b>
            </span>

            <button
              onClick={refresh}
              className="flex shrink-0 items-center gap-1 rounded-pill bg-white px-2.5 py-1.5 text-2xs font-semibold text-primary shadow-card hover:bg-primary-wash"
            >
              <Icon.Refresh size={15} />
              {t('myRewards.qrRenew')}
            </button>
          </div>
        </div>

        <p className="qr-hint mt-4 flex items-start justify-center gap-2 text-2xs leading-relaxed text-muted">
          <span className="mt-px shrink-0">
            <Icon.Scan size={15} />
          </span>
          <span>{t('myRewards.qrHint')}</span>
        </p>
      </div>
    </Modal>
  );
}

export function MyRewardsPage() {
  const { t, lang } = useLanguage();
  const [status, setStatus] = useState('pending');
  const [items, setItems] = useState(null);
  const [qrFor, setQrFor] = useState(null);
  useEffect(() => {
    setItems(null);
    api.myRewards(status).then(({ redemptions }) => setItems(redemptions));
  }, [status, lang]);

  return (
    <MobileShell title={t('myRewards.title')} back="/profile">
      <div className="flex justify-center px-4 py-4">
        <SegmentedToggle
          value={status}
          onChange={setStatus}
          options={[
            { value: 'pending', label: t('myRewards.pending') },
            { value: 'received', label: t('myRewards.received') },
          ]}
        />
      </div>

      {/*
        ที่รับของรางวัลเหมือนกันทุกชิ้น จึงบอกครั้งเดียวเหนือรายการ ไม่ใช่ซ้ำในทุกการ์ด

        ของเดิมข้อความนี้อยู่ในคอลัมน์ขวาของแต่ละการ์ด ซึ่งแคบเพราะมีรูปกว้าง 96px กินที่อยู่
        ข้อความยาวกว่าความกว้างที่เหลือ เลยตัดลงสองบรรทัดและดันการ์ดให้สูงขึ้นทุกใบ
        พอมีของรางวัลหลายชิ้นก็อ่านประโยคเดิมซ้ำ ๆ ลงไปเรื่อย ๆ โดยไม่ได้ข้อมูลเพิ่ม

        ตรงนี้ได้ความกว้างเต็มหน้า ข้อความจึงจบในบรรทัดเดียวหรือสองบรรทัดสั้น ๆ
        และขึ้นเฉพาะแท็บที่ยังรอรับของ เพราะของที่รับไปแล้วไม่ต้องรู้ว่าไปรับที่ไหน
      */}
      {status === 'pending' && items?.length > 0 && (
        <div className="px-4 pb-3">
          <p className="flex items-start gap-2 rounded-card bg-gold-wash px-3.5 py-2.5 text-2xs leading-relaxed text-gold-ink">
            <span className="mt-px shrink-0">
              <Icon.Pin size={15} />
            </span>
            <span>{t('myRewards.pickupHint')}</span>
          </p>
        </div>
      )}

      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Icon.Gift}
          title={t('myRewards.empty')}
          hint={t('myRewards.emptyHint')}
          action={
            <Link to="/rewards" className="btn-primary">
              {t('myRewards.goEarn')}
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3 px-4 pb-6">
          {items.map((item) => {
            const received = item.status === 'received';

            return (
              <li key={item.id} className="card overflow-hidden">
                <div className="p-3">
                  <div className="flex gap-3">
                    <ImagePlaceholder src={item.image_url} className="h-24 w-24 shrink-0 rounded-[8px]" />

                    <div className="min-w-0 flex-1">
                      {/*
                        ป้ายสถานะอยู่บรรทัดของตัวเอง ชิดซ้าย

                        เคยลองเอาไปไว้บรรทัดเดียวกับชื่อเพื่อประหยัดที่ แต่บนเครื่องจริง
                        ที่จอกว้าง 360px คอลัมน์นี้เหลือแค่ราว 196px พอหักป้ายกับช่องไฟแล้ว
                        ชื่อเหลือที่ไม่ถึงครึ่ง คำว่า "กระเป๋าผ้าแคนวาส" เลยถูกตัดกลางคำ
                        เป็น "กระเป๋าผ้าแค / นวาส" ซึ่งอ่านแล้วสะดุดกว่าการเสียไปหนึ่งบรรทัด
                      */}
                      <Badge className={received ? 'bg-primary text-white' : 'bg-gold text-white'}>
                        {t(received ? 'myRewards.statusReceived' : 'myRewards.statusPending')}
                      </Badge>

                      <p className="mt-1 font-semibold leading-snug text-ink">{item.name}</p>

                      <p className="mt-1 text-2xs text-muted">
                        {received
                          ? t('myRewards.receivedAt', { date: dateTime(item.received_at) })
                          : t('myRewards.redeemedAt', { date: dateTime(item.redeemed_at) })}
                      </p>

                      {/* รหัสอ้างอิงโชว์บนการ์ดเลย เจ้าหน้าที่ขอดูได้โดยไม่ต้องให้กดเปิด QR
                          และใช้เป็นทางสำรองเวลากล้องอ่าน QR ไม่ติด */}
                      {!received && (
                        <p className="mt-1 text-2xs font-semibold text-slate">
                          {t('myRewards.refCode')}{' '}
                          <span className="select-all font-normal tabular-nums">{item.ref_code}</span>
                        </p>
                      )}

                      <p className="mt-1 text-sm text-slate">
                        {t('myRewards.used')} <b className="text-gold">{num(item.points_used)}</b>{' '}
                        {t('common.points')}
                      </p>
                    </div>
                  </div>

                  {/*
                    ปุ่มเต็มความกว้างของการ์ด ไม่ใช่วางคู่กับบรรทัดคะแนน

                    วางคู่กันแล้วบนจอแคบ ปุ่มกินที่ไปราว 100px บรรทัด "ใช้ไป 800 คะแนน"
                    เลยเหลือที่ไม่พอและตกบรรทัดเป็น "ใช้ไป 800 / คะแนน"
                    ออกมาเต็มแถวแบบนี้กดง่ายกว่าด้วย เพราะเป็นสิ่งเดียวที่ต้องทำกับการ์ดนี้
                  */}
                  {!received && (
                    <button onClick={() => setQrFor(item)} className="btn-primary btn-sm mt-2.5 w-full">
                      {t('myRewards.showQr')}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <RewardQrModal item={qrFor} onClose={() => setQrFor(null)} />
    </MobileShell>
  );
}
