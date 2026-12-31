// เปิดจากเน็ตก่อนเสมอเพื่อให้ได้รุ่นล่าสุด ถ้าเน็ตหลุดค่อยใช้ของที่เก็บไว้
const BOX = 'nakhon-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('nakhon-') && x !== BOX).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET') return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(BOX).then(b => b.put(e.request, c))); } return r; }).catch(() => caches.match(e.request).then(r => r || Response.error()))); });
