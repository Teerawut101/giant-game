// ส่วนเชื่อมต่อ MQTT ฟรีผ่าน WebSocket
// หัวข้อ: <PREFIX>/<ห้อง>/p/<ไอดี> สถานะผู้เล่น, /m สัตว์ประหลาดจากเครื่องหลัก, /e เหตุการณ์
// เซิร์ฟเวอร์ฟรีเป็นของสาธารณะ ใครก็ส่งข้อความเข้ามาได้ จึงตรวจทุกค่าก่อนใช้
const BROKERS = [
  { name: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
  { name: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
];
const PREFIX = 'nakhon-giants-7c41/v2', ROOM_MAX = 12;
const num = (v, a, b, d = a) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
const word = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').slice(0, n) : '');

function makeNet(on) {
  const N = { state: 'off', id: '', room: '', client: null };
  // ไอดีขึ้นต้นด้วยเวลาเข้าห้อง คนที่อยู่นานที่สุดจึงเรียงเป็นคนแรกและเป็นเครื่องหลัก
  N.newId = () => (N.id = Date.now().toString(36).padStart(9, '0') + Math.random().toString(36).slice(2, 7).padEnd(5, '0'));
  // นาฬิกาแต่ละเครื่องไม่ตรงกัน จึงขยับไอดีให้มาทีหลังทุกคนที่อยู่ในห้องก่อนแล้ว
  N.after = ids => { const top = [...ids].sort().pop(); if (top && top >= N.id) N.id = (parseInt(top.slice(0, 9), 36) + 1).toString(36).padStart(9, '0').slice(-9) + N.id.slice(9); };
  const base = () => `${PREFIX}/${N.room}`, say = s => { N.state = s; on.state?.(s); };
  N.connect = broker => {
    N.close(); N.newId(); say('connecting');
    const c = N.client = mqtt.connect(BROKERS[broker].url, { clientId: 'ng_' + N.id, clean: true, keepalive: 20, connectTimeout: 9000, reconnectPeriod: 3000 });
    c.on('connect', () => { if (N.client !== c) return; say('on'); if (N.room) c.subscribe(base() + '/#'); });
    c.on('close', () => { if (N.client === c && N.state !== 'off') say('lost'); }); c.on('error', () => {});
    c.on('message', (topic, buf) => {
      if (N.client !== c || buf.length > 6000 || !topic.startsWith(base() + '/')) return;
      const [kind, id] = topic.slice(base().length + 1).split('/'); let m; try { m = JSON.parse(buf.toString()); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (kind === 'p' && /^[a-z0-9]{14}$/.test(id || '') && id !== N.id) on.player?.(id, m);
      else if (kind === 'c' && /^[a-z0-9]{14}$/.test(id || '') && id !== N.id) on.caster?.(id, m);
      else if (kind === 'm' && m.h !== N.id) on.monsters?.(m); else if (kind === 'e' && m.i !== N.id) on.event?.(m);
    });
  };
  N.join = room => { if (N.room && N.client?.connected) N.client.unsubscribe(base() + '/#'); N.room = room; if (N.client?.connected) N.client.subscribe(base() + '/#'); };
  const send = (t, m) => { if (N.client?.connected && N.room) N.client.publish(`${base()}/${t}`, JSON.stringify(m), { qos: 0 }); };
  N.player = m => send('p/' + N.id, m); N.caster = m => send('c/' + N.id, m); N.monsters = m => send('m', m); N.event = m => send('e', { ...m, i: N.id });
  N.close = () => { const c = N.client; N.client = null; if (c) { if (c.connected && N.room) c.publish(`${base()}/p/${N.id}`, '{"bye":1}'); c.end(); } say('off'); };
  return N;
}
