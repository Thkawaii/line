import { Modal } from './ui';

/**
 * ชิ้นส่วนกลางของหน้าต่าง "สำเร็จแล้ว" ทุกแบบในฝั่งพนักงาน
 *
 * ลงทะเบียนกิจกรรมสำเร็จกับแลกของรางวัลสำเร็จเป็นข่าวดีคนละเรื่อง
 * แต่ควรหน้าตาเป็นชุดเดียวกัน ผู้ใช้จะได้รู้ทันทีว่า "เรื่องนี้สำเร็จแล้ว"
 * โดยไม่ต้องอ่านตัวหนังสือก่อน
 *
 * แยกมาไว้ที่เดียวเพราะถ้าก๊อปโค้ดหัวหน้าต่างไปวางสองที่
 * พอวันหนึ่งแก้สีหรือจังหวะอนิเมชันที่หนึ่ง อีกที่จะถูกลืมแล้วค่อย ๆ เพี้ยนออกจากกัน
 */

/*
  ท่าเข้าของหน้าต่าง ส่งให้ Modal ผ่าน prop ชื่อ enter

  ต้องใส่ที่ "ตัวกรอบ" ของ Modal เท่านั้น ห้ามใส่ที่เนื้อหาข้างใน
  เพราะขนาดกรอบคิดจากกล่องจริงของลูก ซึ่ง transform ไม่ได้ทำให้เปลี่ยน
  ถ้าไปย่อเนื้อหาข้างใน กรอบจะยังเท่าเดิม พื้นขาวรอบ ๆ เลยโผล่เป็นขอบให้เห็น

  รายละเอียดข้อจำกัดของ keyframe cheer-card อยู่ใน index.css
*/
export const CHEER_ENTER = 'cheer-card .4s cubic-bezier(.22,1,.36,1)';

/*
  เศษกระดาษฉลองที่โปรยอยู่บนหัวหน้าต่าง

  กำหนดตำแหน่ง สี ระยะเอียง องศาหมุน และจังหวะออกตัวของแต่ละชิ้นไว้ตายตัว
  ไม่ได้สุ่มตอนเรนเดอร์ เพราะถ้าสุ่มแล้วคอมโพเนนต์เรนเดอร์ใหม่กลางทาง
  ชิ้นส่วนจะกระโดดสลับที่กันเองทั้งชุด และยังเทียบผลลัพธ์ตอนเทสต์ไม่ได้ด้วย

  left  ตำแหน่งแนวนอนเป็นเปอร์เซ็นต์ของหัวหน้าต่าง
  drift ระยะที่ลอยเฉียงไปด้านข้างระหว่างร่วง
  spin  องศาที่หมุนครบเมื่อถึงพื้น
  delay หน่วงก่อนออกตัว ให้ร่วงไม่พร้อมกันเป็นแถว
*/
const CONFETTI = [
  { left: '8%', color: '#FFA101', w: 6, h: 10, drift: -14, spin: 420, delay: 0.05 },
  { left: '19%', color: '#9B72CF', w: 7, h: 7, drift: 10, spin: -300, delay: 0.3, round: true },
  { left: '30%', color: '#A2C4CF', w: 5, h: 11, drift: 16, spin: 260, delay: 0.16 },
  { left: '43%', color: '#FFFFFF', w: 6, h: 6, drift: -8, spin: 340, delay: 0.42, round: true },
  { left: '57%', color: '#FFA101', w: 6, h: 9, drift: 12, spin: -380, delay: 0.1 },
  { left: '68%', color: '#B9E8E8', w: 7, h: 7, drift: -16, spin: 300, delay: 0.36, round: true },
  { left: '79%', color: '#9B72CF', w: 5, h: 12, drift: 8, spin: 400, delay: 0.22 },
  { left: '90%', color: '#FFFFFF', w: 6, h: 9, drift: -10, spin: -280, delay: 0.48 },
];

/**
 * หัวหน้าต่างฉลอง พื้นไล่สีเขียวน้ำทะเลพร้อมเครื่องหมายถูกที่วาดตัวเอง
 *
 * title  หัวข้อหลัก เช่น "ลงทะเบียนเรียบร้อยแล้ว"
 * note   บรรทัดรองใต้หัวข้อ ไม่ใส่ก็ได้
 * badge  ป้ายทรงแคปซูลใต้บรรทัดรอง สำหรับข้อมูลสั้น ๆ ที่เป็นคนละเรื่องกับ note
 *
 * แยก note กับ badge ออกจากกันเพราะถ้ายัดสองเรื่องไว้ในบรรทัดเดียว
 * (เช่น "ชื่อของรางวัลยาว ๆ · ใช้ไป 320 คะแนนพิเศษ") พอข้อความตัดบรรทัด
 * คำท้ายของเรื่องหลังจะไปห้อยอยู่บรรทัดใหม่เดี่ยว ๆ อ่านแล้วสะดุด
 */
export function CheerHeader({ title, note, badge }) {
  return (
    <div className="cheer-head relative overflow-hidden bg-gradient-to-br from-primary to-primary-dark px-6 pb-7 pt-9 text-center">
      {/* วงกลมเส้นบางมุมบนและล่าง กันไม่ให้พื้นไล่สีดูแบนเป็นแผ่นเดียว */}
      <span className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full border border-white/15" />
      <span className="pointer-events-none absolute -bottom-24 -left-14 h-44 w-44 rounded-full border border-white/10" />

      {CONFETTI.map((bit, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="pointer-events-none absolute top-0"
          style={{
            left: bit.left,
            width: bit.w,
            height: bit.h,
            background: bit.color,
            borderRadius: bit.round ? '999px' : '1.5px',
            '--drift': `${bit.drift}px`,
            '--spin': `${bit.spin}deg`,
            animation: `cheer-confetti 1.5s ${bit.delay}s cubic-bezier(.3,.7,.5,1) forwards`,
          }}
        />
      ))}

      {/* เครื่องหมายถูก: คลื่นสองวงกระจายออก วงกลมขาวเด้งเข้ามา แล้วเส้นถูกวาดตัวเอง */}
      <div className="cheer-badge relative mx-auto h-[84px] w-[84px]">
        <span
          className="absolute inset-0 rounded-full bg-white/35"
          style={{ animation: 'cheer-ripple 1.5s .18s ease-out backwards' }}
        />
        <span
          className="absolute inset-0 rounded-full bg-white/25"
          style={{ animation: 'cheer-ripple 1.5s .44s ease-out backwards' }}
        />
        <span
          className="absolute inset-[9px] grid place-items-center rounded-full bg-white text-primary shadow-[0_10px_26px_-8px_rgba(0,0,0,.45)]"
          style={{ animation: 'cheer-badge .5s cubic-bezier(.34,1.56,.64,1) backwards' }}
        >
          <svg viewBox="0 0 36 36" className="h-[42px] w-[42px]" fill="none" aria-hidden="true">
            <path
              d="M10.4 18.6 15.6 23.8 25.8 13"
              stroke="currentColor"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                strokeDasharray: 26,
                animation: 'cheer-check .45s .26s cubic-bezier(.65,0,.35,1) backwards',
              }}
            />
          </svg>
        </span>
      </div>

      <h2 className="relative mt-5 text-[19px] font-bold leading-snug text-white">{title}</h2>

      {note && (
        <p className="relative mt-1.5 text-[13px] leading-relaxed text-white/80">{note}</p>
      )}

      {badge && (
        <span className="relative mt-3 inline-flex items-center rounded-pill bg-white/15 px-3.5 py-1 text-2xs font-semibold text-white">
          {badge}
        </span>
      )}
    </div>
  );
}

/**
 * หน้าต่างฉลองเต็มใบ หัวสีเขียวด้านบน เนื้อหาพื้นขาวด้านล่าง
 *
 * ไม่ส่ง children มาก็ได้ หน้าต่างจะเหลือแค่หัวสีเขียวที่มีมุมโค้งครบทั้งสี่มุมพอดี
 * ดีกว่าเว้นกล่องขาวเปล่า ๆ ไว้ใต้หัวหน้าต่าง
 */
export function CheerModal({ open = true, onClose, title, note, badge, children }) {
  return (
    <Modal open={open} onClose={onClose} size="sm" enter={CHEER_ENTER}>
      <>
        <CheerHeader title={title} note={note} badge={badge} />
        {children && <div className="p-5">{children}</div>}
      </>
    </Modal>
  );
}
