// เลขรุ่นของไฟล์ชุดนี้ ทุกครั้งที่แก้เกมให้เพิ่มเลขทั้งที่นี่และใน version.json
const VERSION = '15';
document.getElementById('ver').textContent = 'รุ่น ' + VERSION;
// ถ้าบนเว็บมีรุ่นใหม่กว่า โหลดหน้าใหม่เองตอนอยู่หน้าเมนู ไม่ขัดจังหวะคนที่กำลังเล่น
let newer = '';
const checkUpdate = async () => {
  try { const v = String((await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json()).v); newer = v !== VERSION ? v : ''; } catch {}
  applyUpdate();
};
const applyUpdate = () => {
  if (!newer || document.body.className !== 'menu' || document.activeElement?.tagName === 'INPUT' || document.getElementById('go').disabled) return;
  try { if (sessionStorage.getItem('ng-tried') === newer) return; sessionStorage.setItem('ng-tried', newer); } catch { return; } // ลองรุ่นละครั้ง กันโหลดวน
  location.reload();
};
checkUpdate(); setInterval(checkUpdate, 300000); setInterval(applyUpdate, 3000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
