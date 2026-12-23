/**
 * คัดลอกข้อความลงคลิปบอร์ด
 *
 * ทำไมต้องมีไฟล์นี้แทนที่จะเรียก navigator.clipboard ตรง ๆ
 *
 * navigator.clipboard มีให้ใช้เฉพาะหน้าที่เปิดผ่าน https หรือ localhost เท่านั้น
 * (เบราว์เซอร์เรียกว่า secure context) แอปนี้มีโหมดเสิร์ฟแบบ http ล้วนอยู่ด้วย
 * (frontend/nginx.conf ที่ใช้ตอนทดสอบ) พอเปิดผ่าน http ด้วยเลขไอพี
 * ตัว navigator.clipboard จะเป็น undefined ไปเลย ไม่ใช่แค่คัดลอกไม่สำเร็จ
 * โค้ดเดิมจับ error ทิ้งเงียบ ๆ ผู้ใช้จึงกดปุ่มแล้วไม่มีอะไรเกิดขึ้น และไม่มีทางรู้ว่าทำไม
 *
 * ถึงจะเปิดผ่าน https แล้ว WebView ในแอปบางตัว (เช่นที่เปิดจากแอปแชต)
 * ก็ยังปฏิเสธสิทธิ์คลิปบอร์ดได้อีก จึงต้องมีวิธีสำรองไว้เสมอ
 *
 * ที่นี่ลองสองชั้น ชั้นแรกเป็นวิธีมาตรฐาน ชั้นสองเป็นวิธีเก่าที่ใช้ได้บนหน้า http ด้วย
 * แล้วคืนค่าว่าสำเร็จจริงไหม ผู้เรียกจะได้บอกผู้ใช้ได้ตรงความจริง
 */

// iOS ไม่ยอมให้เลือกข้อความใน textarea ที่เป็น readOnly
// เครื่องอื่นตั้ง readOnly ไว้ จะได้ไม่มีแป้นพิมพ์บนจอเด้งขึ้นมาตอนโฟกัสช่องชั่วคราว
// iPad รุ่นใหม่รายงานตัวเองเป็น MacIntel จึงต้องดูจำนวนจุดสัมผัสประกอบ
function isIOS() {
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

/*
  วิธีเก่า document.execCommand('copy')

  ต้องมีช่องข้อความจริงอยู่ในหน้าและถูก "เลือก" อยู่ ตอนสั่งคัดลอก
  จึงสร้างช่องชั่วคราวขึ้นมาแล้วลบทิ้งทันทีที่เสร็จ

  ซ่อนด้วย display:none หรือ visibility:hidden ไม่ได้ เพราะเบราว์เซอร์
  จะเลือกข้อความในนั้นไม่ได้ ต้องใช้ opacity กับขนาด 1px แทน
  และต้องเป็น position:fixed ไม่งั้นหน้าจะกระโดดเลื่อนตามตอนโฟกัส

  สองเรื่องที่เคยเขียนผิดมาแล้ว และเป็นเหตุผลที่โค้ดตรงนี้หน้าตาเป็นแบบนี้

  1. ต้องเลือกด้วย field.select() เท่านั้น
     เคยใช้ Range.selectNodeContents(field) ตามสูตรที่เห็นกันทั่วไป ซึ่งใช้ไม่ได้
     เพราะค่าใน textarea ไม่ได้อยู่เป็นโหนดลูกใน DOM ให้ Range ไปเลือก
     ผลคือไม่มีอะไรถูกเลือก คลิปบอร์ดไม่เปลี่ยน แต่ไม่มี error ให้เห็น

  2. ค่าที่ execCommand คืนมาเชื่อไม่ได้
     กรณีข้อ 1 มันคืน true ทั้งที่ไม่ได้คัดลอกอะไรเลย
     จึงดักเหตุการณ์ copy เองแล้วเขียนข้อความลงไปตรง ๆ ด้วย
     ได้ทั้งความมั่นใจว่าข้อความถูกต้อง และได้สัญญาณจริงว่าการคัดลอกเกิดขึ้นแล้ว
*/
function copyWithSelection(text) {
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = !isIOS();
  field.contentEditable = 'true';
  field.setAttribute('aria-hidden', 'true');
  field.tabIndex = -1;
  field.style.cssText =
    'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:none;outline:none;box-shadow:none;background:transparent;opacity:0;';

  const previouslyFocused = document.activeElement;
  document.body.appendChild(field);

  // เขียนข้อความลงคลิปบอร์ดเองตอนเหตุการณ์ copy เกิดขึ้น
  // ถ้าตัวดักนี้ไม่เคยถูกเรียก แปลว่าการคัดลอกไม่ได้เกิดขึ้นจริง
  let copied = false;
  const onCopy = (event) => {
    event.clipboardData?.setData('text/plain', text);
    event.preventDefault();
    copied = true;
  };

  document.addEventListener('copy', onCopy);
  try {
    field.focus();
    field.select();
    field.setSelectionRange(0, text.length);
    document.execCommand('copy');
    return copied;
  } catch {
    return false;
  } finally {
    document.removeEventListener('copy', onCopy);
    field.remove();
    if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
  }
}

/**
 * คัดลอกข้อความ คืนค่า true เมื่อคัดลอกได้จริง
 *
 * ต้องเรียกจากตัวจัดการเหตุการณ์ที่ผู้ใช้กดเองเท่านั้น (เช่น onClick)
 * ทั้งสองวิธีต้องการให้การคัดลอกเกิดจากการกระทำของผู้ใช้ ไม่งั้นเบราว์เซอร์จะปฏิเสธ
 */
export async function copyText(value) {
  const text = String(value ?? '');
  if (!text) return false;

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // ไม่ได้สิทธิ์ หรือ WebView ปฏิเสธ ลองวิธีสำรองต่อ
    }
  }

  return copyWithSelection(text);
}
