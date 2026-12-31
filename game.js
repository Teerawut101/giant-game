{
const T = THREE, $ = id => document.getElementById(id), V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
const turn = (a, b) => ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI, near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ROBOTS = GIANTS.filter(g => g.side === 'robot'), BEASTS = GIANTS.filter(g => g.side === 'monster');
// ท่าไม้ตาย: cone พุ่งเป็นกรวย, line เป็นเส้น, ring รอบตัว
const SKILL = {
  prateep: { kind: 'cone', reach: 26, dmg: 70, cd: 9 }, 'khuean-phet': { kind: 'ring', reach: 15, dmg: 45, cd: 11, guard: 6 }, 'rang-lek': { kind: 'line', reach: 24, dmg: 85, cd: 9, dash: 20 },
  panchan: { kind: 'ring', reach: 18, dmg: 65, cd: 9 }, 'sai-chon': { kind: 'line', reach: 36, dmg: 95, cd: 10, wait: 0.8 }, thawarabal: { kind: 'ring', reach: 14, dmg: 95, cd: 11 },
  dindin: { kind: 'missile', reach: 36, dmg: 80, cd: 9, blast: 8 }, weha: { kind: 'cone', arc: 1, reach: 30, dmg: 80, cd: 8 }, 'si-kon': { kind: 'missile', plasma: 1, reach: 40, dmg: 95, cd: 9, blast: 9 },
};
const BEAST = { // hp, ความเร็ว, แรงตี, ระยะตี, เวลาง้าง, รัศมีตัว
  'hin-ngok': [260, 4.2, 26, 11, 1.1, 5.2], 'kab-phrai': [170, 4.8, 18, 13, 0.9, 4], 'mot-mek': [110, 8.5, 12, 11, 0.7, 4], 'roi-plong': [190, 6.8, 21, 11, 0.8, 4.6],
};
const STAGES = ['city', 'sea', 'hill'], STAGE_TH = { city: 'ในเมือง', sea: 'กลางทะเล', hill: 'ภูเขา' };
const store = { get: (k, d) => { try { return localStorage.getItem('ng-' + k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('ng-' + k, v); } catch {} } };

// ---------- ภาพ ----------
let R; try { R = new T.WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' }); } catch { $('boot').textContent = 'เบราว์เซอร์นี้เปิดภาพ 3D ไม่ได้ ลองเปิดด้วย Chrome'; throw Error('no webgl'); }
R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.4; R.shadowMap.type = T.PCFSoftShadowMap; $('view').append(R.domElement);
const W = makeWorld(R), S = W.S, C = new T.PerspectiveCamera(52, 1, 0.5, 420), touch = matchMedia('(pointer:coarse)').matches;
let quality = +store.get('q', touch ? 1 : 2);
const setQuality = q => { quality = q; R.shadowMap.enabled = q > 1; W.sun.castShadow = q > 1; W.rain.visible = q > 0; S.traverse(o => { if (o.material) o.material.needsUpdate = true; }); size(); };
const size = () => { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio, [0.8, 1.3, 1.8][quality])); R.setSize(w, h); C.aspect = w / h; C.fov = w < h ? 64 : 50; C.updateProjectionMatrix(); };
addEventListener('resize', size);

// ---------- เสียงสังเคราะห์ ----------
let AC, muted = store.get('mute', '0') === '1';
const sound = (f0, f1, len, vol, noise, type = 'sawtooth') => { if (!AC || muted) return; const t = AC.currentTime, g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); g.connect(AC.destination); let s; if (noise) { s = AC.createBufferSource(); const b = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; s.buffer = b; const q = AC.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(f1, t + len); s.connect(q); q.connect(g); } else { s = AC.createOscillator(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + len); s.connect(g); } s.start(t); s.stop(t + len); };
const SFX = { shoot: () => { sound(1500, 120, 0.16, 0.22, 1); sound(300, 70, 0.12, 0.08); }, morph: () => { sound(300, 2600, 0.6, 0.25, 1); sound(60, 190, 0.6, 0.08); }, step: v => sound(160, 40, 0.25, 0.35 * v, 1), swing: () => sound(900, 200, 0.22, 0.16, 1), hit: () => sound(1600, 90, 0.3, 0.5, 1), roar: () => { sound(130, 45, 0.9, 0.12); sound(500, 120, 0.8, 0.2, 1); }, skill: () => { sound(70, 420, 0.5, 0.12); sound(2400, 200, 0.9, 0.35, 1); }, fall: () => sound(700, 30, 1.1, 0.6, 1) };

// ---------- เอฟเฟกต์ ----------
const add = { blending: T.AdditiveBlending, transparent: true, depthWrite: false }, DOTS = 420, dp = new Float32Array(DOTS * 3), dc = new Float32Array(DOTS * 3), dots = [...Array(DOTS)].map(() => ({ l: 0, x: 0, y: -99, z: 0, a: 0, b: 0, c: 0, k: new T.Color() })), dg = new T.BufferGeometry(); let di = 0;
dg.setAttribute('position', new T.BufferAttribute(dp, 3)); dg.setAttribute('color', new T.BufferAttribute(dc, 3)); const pts = new T.Points(dg, new T.PointsMaterial({ size: 0.9, vertexColors: true, ...add })); pts.frustumCulled = false; S.add(pts);
const burst = (x, y, z, col, n, v) => { for (let i = 0; i < n; i++) { const p = dots[di = (di + 1) % DOTS], a = Math.random() * TAU, e = Math.random(); p.l = 0.5 + Math.random() * 0.6; p.x = x; p.y = y; p.z = z; p.a = Math.cos(a) * v * e; p.c = Math.sin(a) * v * e; p.b = v * (0.3 + Math.random() * 0.8); p.k.set(col); } };
const fx = [], show = (geo, col, life, step, end) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: col, side: T.DoubleSide, opacity: 0.8, ...add })); S.add(m); fx.push({ m, life, t: 0, step, end }); return m; };
const G1 = { orb: new T.SphereGeometry(0.75, 18, 12), ring: new T.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), cone: new T.CylinderGeometry(1, 0.12, 1, 24, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), line: new T.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), arc: new T.RingGeometry(0.62, 1, 24, 1, -0.9, 1.8).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2) };
const wave = (x, z, r, col, life = 0.6) => { const y = W.stage === 'sea' ? 2.2 : 0.5; show(G1.ring, col, life, (m, k) => { m.scale.set(r * k, 1, r * k); }).position.set(x, y, z); };
let shake = 0; const Show = makeShow(S, W, () => (muted ? null : AC));

// ป้ายชื่อและหลอดเลือดเหนือหัว
const tag = (text, col) => { const c = document.createElement('canvas'); c.width = 384; c.height = 72; const q = c.getContext('2d'); q.font = '600 40px "Chakra Petch","Noto Sans Thai",sans-serif'; q.textAlign = 'center'; q.lineWidth = 8; q.strokeStyle = '#12131aee'; q.strokeText(text, 192, 48, 370); q.fillStyle = col; q.fillText(text, 192, 48, 370); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true, fog: false })); s.scale.set(8, 1.5, 1); s.renderOrder = 5; return s; };
const gauge = col => { const g = new T.Group(), mk = (c, o) => { const s = new T.Sprite(new T.SpriteMaterial({ color: c, depthTest: false, transparent: true, fog: false })); s.renderOrder = o; s.scale.set(6, 0.5, 1); g.add(s); return s; }; mk('#15161d', 6); const f = mk(col, 7); g.set = k => { f.scale.x = 5.8 * clamp(k, 0.001, 1); f.center.x = 0.5 / clamp(k, 0.02, 1); g.visible = k > 0; }; return g; };
const free = o => { o.parent?.remove(o); o.traverse(q => { q.material?.map?.dispose(); q.material?.dispose(); }); };

// ---------- สถานะเกม ----------
let mode = 'menu', pick = Math.max(0, ROBOTS.findIndex(r => r.id === store.get('bot', 'prateep'))), others = new Map(), beasts = new Map(), wv = 1, kills = 0, stage = 'city', spawnIn = 1, nextId = 1, hostId = '', heard = 0, tP = 0, tM = 0, yaw = 0.4, tilt = 0.42, solo = false;
const me = { x: 0, z: 0, r: 0, hp: 100, max: 100, score: 0, act: 0, seq: 0, view: null, cd: 0, atk: 0, dash: 0, dashCd: 0, guard: 0, dead: 0, sp: 0, side: 1, foot: 0, form: 0 };
const net = makeNet({ state: s => { hud.net(); if (s === 'on' && mode === 'joining') lookRoom(); }, player: onPlayer, monsters: onMonsters, event: onEvent, caster: onCaster });
// ---------- ผู้บรรยาย: ห้องละ 1 คน มองจากข้างบน ไม่ลงสนาม ไม่ถูกนับเป็นผู้เล่น ----------
let cast = false, castSeen = false, casterId = '', casterAt = -1e9, tC = 0; const cam = { mode: 'auto', id: '', x: 0, z: 0, d: 80 };
const watched = () => !solo && performance.now() - casterAt < 4000;
function onCaster(id, m) { if (mode === 'joining') { castSeen = true; return; } if (mode !== 'play') return; if (cast) { if (id < net.id) { leave(); failed('ห้องนี้มีผู้บรรยายแล้ว ลองห้องอื่นหรือเข้าเล่นแทน'); } return; } if (casterId !== id) { casterId = id; hud.say('ผู้บรรยาย ' + (word(m.n, 14) || '') + ' เข้ามาแล้ว'); } casterAt = performance.now(); }
const news = t => { if (!cast) return; const p = document.createElement('p'); p.textContent = t; $('feed').prepend(p); while ($('feed').children.length > 5) $('feed').lastChild.remove(); };
// กล้องอัตโนมัติจัดภาพให้เห็นหุ่นทุกตัวและสัตว์ประหลาดที่อยู่ใกล้
function castStep(dt) {
  me.view.root.visible = false; const l = [...others.values()]; let x = cam.x, z = cam.z, d = cam.d;
  if (cam.mode === 'follow') { const o = others.get(cam.id); if (o) { x = o.x; z = o.z; d = 46; } else cam.mode = 'auto'; }
  if (cam.mode === 'auto') { const p = [...l, ...[...beasts.values()].filter(b => l.some(o => near(o, b) < 32))]; if (p.length) { const a = p.map(q => q.x), c = p.map(q => q.z); x = (Math.min(...a) + Math.max(...a)) / 2; z = (Math.min(...c) + Math.max(...c)) / 2; const r = Math.max(...p.map(q => Math.hypot(q.x - x, q.z - z))); d = clamp((r + 9) / Math.tan(C.fov * Math.PI / 360) / Math.min(1, C.aspect), 48, 170); } else { x = z = 0; d = 110; } }
  const k = cam.mode === 'free' ? 1 : 1 - Math.exp(-dt * 2.2); cam.x += (x - cam.x) * k; cam.z += (z - cam.z) * k; cam.d += (d - cam.d) * k; me.x = cam.x; me.z = cam.z;
  $('join').classList.toggle('big', !l.length && phase === 'fight'); // ยังไม่มีผู้เล่น: ขยาย QR กลางจอ
  if ((tC -= dt) <= 0) { tC = 1; net.caster({ n: names() }); } $('cam').textContent = cam.mode === 'auto' ? 'กล้องอัตโนมัติ' : 'กลับกล้องอัตโนมัติ';
}
const failed = t => { $('fail').textContent = t; $('fail').hidden = false; };
const amHost = () => solo || hostId === net.id;
const names = () => word($('name').value.trim(), 14) || 'นักบิน';

const hud = {
  net() { const s = net.state, t = solo ? 'เล่นคนเดียว' : cast && s === 'on' ? `ผู้บรรยาย · ห้อง ${net.room} · ผู้เล่น ${others.size} คน` : s === 'on' ? `ห้อง ${net.room} · ${others.size + 1} คน` : s === 'connecting' ? 'กำลังเชื่อมต่อ' : s === 'lost' ? 'หลุด กำลังต่อใหม่' : 'ออฟไลน์'; $('net').textContent = t; $('net').dataset.s = solo ? 'solo' : s; },
  say(t) { const e = $('toast'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); },
  tick() { $('hp').style.width = me.hp / me.max * 100 + '%'; $('hpn').textContent = Math.ceil(me.hp); $('wave').textContent = `ระลอก ${wv}`; $('stage').textContent = STAGE_TH[stage]; { const t = Math.ceil(left()), e = $('clock'); e.textContent = phase === 'fight' ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : ''; e.classList.toggle('low', t <= 30); if (phase === 'rank') { hud.board(); $('wait').textContent = long ? `พัก 20 นาที เหลือ ${mmss(t)}` : `ชมระบำ ภารกิจที่ ${ms + 1} เริ่มใน ${mmss(t)}`; $('why').textContent = long ? 'สู้ติดกันครบ 3 ภารกิจแล้ว ชมระบำพักสายตาก่อน ครบเวลาแล้วเกมเริ่มให้เอง' : 'เกมเริ่มให้เองเมื่อการแสดงจบ'; } } $('score').textContent = me.score; const s = SKILL[ROBOTS[pick].id]; $('skill').style.setProperty('--k', 1 - me.cd / (me.cdMax || s.cd)); if (flies(ROBOTS[pick].id)) { $('morph').textContent = dindin() ? (me.form ? 'เป็นหุ่น' : 'เป็นจรวด') : me.form ? 'ลงพื้น' : 'บิน'; $('skname').textContent = me.form && dindin() ? 'ทิ้งระเบิด' : ROBOTS[pick].move; $('hide').textContent = me.ghost > 0 ? `ล่องหน ${Math.ceil(me.ghost)}` : me.ghostCd > 0 ? Math.ceil(me.ghostCd) : 'ล่องหน'; $('hide').classList.toggle('ok', me.ghost > 0 || me.ghostCd <= 0); } $('skill').classList.toggle('ok', me.cd <= 0); $('dash').classList.toggle('ok', me.dashCd <= 0);
    const l = [...(cast ? [] : [[names(), me.score, 1, '']]), ...[...others.values()].map(o => [o.name, o.score, cast && cam.mode === 'follow' && cam.id === o.id, o.id])].sort((a, b) => b[1] - a[1]).slice(0, cast ? 12 : 5); $('top').replaceChildren(...l.map(([n, s, m, id]) => { const li = document.createElement('li'), b = document.createElement('b'); li.textContent = n; b.textContent = s; li.append(b); li.dataset.id = id; if (m) li.className = 'me'; return li; })); },
  board() { const l = [...(cast ? [] : [{ n: names(), b: ROBOTS[pick], s: me.score, m: 1 }]), ...[...others.values()].map(o => ({ n: o.name, b: ROBOTS[o.c], s: o.score }))].sort((a, b) => b.s - a.s); let rk = 0; $('rank').replaceChildren(...l.map((o, i) => { if (!i || o.s !== l[i - 1].s) rk = i + 1; const li = document.createElement('li'), e = (t, x) => { const q = document.createElement(t); q.textContent = x; li.append(q); return q; }; e('i', rk); e('span', o.n).append(Object.assign(document.createElement('small'), { textContent: o.b.name })); e('b', o.s); li.className = (rk === 1 && o.s > 0 ? 'win ' : '') + (o.m ? 'me' : ''); return li; })); },
  map() { const c = $('radar'), q = c.getContext('2d'), w = c.width, k = w / 2 / (ARENA + 4), f = (x, z) => { const a = Math.cos(yaw), b = Math.sin(yaw); return [w / 2 + (x * a - z * b) * k, w / 2 + (x * b + z * a) * k]; }; q.clearRect(0, 0, w, w); q.fillStyle = '#0d0f16aa'; q.beginPath(); q.arc(w / 2, w / 2, w / 2, 0, TAU); q.fill(); const dot = (o, c, r) => { const [x, y] = f(o.x, o.z); q.fillStyle = c; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); }; beasts.forEach(b => dot(b, '#ff5a45', b.sc > 1.3 ? 8 : 5)); others.forEach(o => { if (!o.ghost) dot(o, '#7fd0ff', 5); }); dot(me, '#ffd36b', 6); },
};

// ---------- เข้าห้อง ----------
// ---------- ภารกิจ: สู้ 5 นาที จัดอันดับ ชมระบำ 1 นาที ครบ 3 ภารกิจติดกันพัก 20 นาที กดข้ามไม่ได้ ----------
const FIGHT = 300, SHOW = 60, REST = 1200, TIRED = 750; let phase = 'fight', ms = 1, endAt = 0, long = false;
// เวลาที่เครื่องนี้สู้สะสมและเวลาที่พักครบ จำไว้ในเครื่อง ออกแล้วเข้าใหม่ก็ยังต้องพักให้ครบ
let fought = Date.now() - +store.get('foughtAt', 0) < REST * 1000 ? +store.get('fought', 0) || 0 : 0, restTo = +store.get('restTo', 0) || 0, saveT = 0, fightT = 0;
const keep = () => { store.set('fought', Math.round(fought)); store.set('foughtAt', Date.now()); }, resting = () => clamp((restTo - Date.now()) / 1000, 0, REST), tired = () => fought >= TIRED;
const mustRest = () => { restTo = Date.now() + REST * 1000; store.set('restTo', restTo); fought = 0; keep(); };
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function restUI() { const r = Math.ceil(resting()); $('go').disabled = $('alone').disabled = r > 0; if (r > 0) $('go').textContent = `พักก่อน เล่นได้อีกใน ${mmss(r)}`; else if ($('go').textContent.startsWith('พัก')) idle(); }
const left = () => Math.max(0, (endAt - performance.now()) / 1000);
function mission(n) { Show.end(); document.body.classList.remove('show'); W.far(cast); others.forEach(o => { o.view.root.visible = o.view.seen < 2; }); me.view.root.visible = !cast; long = false; ms = n; phase = 'fight'; endAt = performance.now() + FIGHT * 1000; clearBeasts(); wv = Math.min(n, 12); kills = 0; spawnIn = 1.5; stage = STAGES[(n - 1) % 3]; W.set(stage); W.mend(); Object.assign(me, { score: 0, cd: 0, dead: 0, guard: 0, ghost: 0, ghostCd: 0, hp: me.max }); others.forEach(o => { o.score = 0; }); tP = tM = 0; $('board').hidden = true; hud.say(`ภารกิจที่ ${n}: ${STAGE_TH[stage]} มีเวลา 5 นาที`); }
function finish(rest) { long = rest; phase = 'rank'; endAt = performance.now() + (long ? REST : SHOW) * 1000; if (long) { if (tired() && !cast) mustRest(); fought = 0; keep(); } clearBeasts(); hold = false; tP = tM = 0; const best = +store.get('best', 0), rec = me.score > best; if (rec) store.set('best', me.score); $('btitle').textContent = `จบภารกิจที่ ${ms}`; $('best').textContent = cast ? '' : rec ? 'สถิติใหม่ของคุณ!' : `สถิติดีที่สุดของคุณ ${best}`; hud.board(); $('board').hidden = false; $('invite').hidden = true; document.body.classList.add('show'); SFX.skill(); { const l = [...(cast ? [] : [[me.score, ROBOTS[pick].id, net.id]]), ...[...others.values()].map(o => [o.score, ROBOTS[o.c].id, o.id])].sort((a, b) => b[0] - a[0] || (a[2] < b[2] ? -1 : 1)); Show.song = ms - 1; Show.begin(l[0]?.[1], quality < 1); } }

let lookT = 0, seen = new Set(), back = false;
function lookRoom() { seen.clear(); castSeen = false; clearTimeout(lookT); lookT = setTimeout(() => { if (mode !== 'joining') return; const m = net.room.match(/^(\d+)$/); if (cast && castSeen) { net.close(); mode = 'menu'; idle(); wide(false); return failed('ห้องนี้มีผู้บรรยายแล้ว ลองห้องอื่นหรือเข้าเล่นแทน'); } if (!cast && m && seen.size >= ROOM_MAX && +m[1] < 99) { net.join(String(+m[1] + 1)); lookRoom(); } else { net.after(seen); begin(back); back = false; } }, 1700); }
// มือถือ: เต็มจอและล็อกแนวนอน ถ้าเบราว์เซอร์ไม่ยอมก็เล่นต่อได้ตามปกติ
const wide = async on => { try { if (on && touch) { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } else if (!on) { screen.orientation.unlock?.(); if (document.fullscreenElement) await document.exitFullscreen(); } } catch {} };
function start(alone, asCast = false) { if (!asCast && tired()) mustRest(); if (!asCast && resting() > 0) return restUI(); wide(true); awake(); cast = asCast; cam.mode = 'auto'; casterAt = -1e9; casterId = '';
  AC ??= new (window.AudioContext || window.webkitAudioContext)(); AC.resume?.(); store.set('name', $('name').value); store.set('bot', ROBOTS[pick].id); store.set('broker', $('broker').value); solo = alone; others.forEach(drop); others.clear();
  $('fail').hidden = true; if (alone) { net.close(); net.newId(); return begin(); }
  if (!window.mqtt) { failed('โหลดส่วนเชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); return; }
  mode = 'joining'; back = false; $('go').disabled = true; $('go').textContent = 'กำลังเข้าห้อง…'; net.join(word($('room').value.toLowerCase().replace(/[^a-z0-9-]/g, ''), 16) || '1'); net.connect(+$('broker').value);
  setTimeout(() => { if (mode === 'joining' && net.state !== 'on') { net.close(); mode = 'menu'; idle(); wide(false); failed('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองเปลี่ยนเซิร์ฟเวอร์ด้านล่าง หรือเล่นคนเดียวก่อน'); } }, 12000);
}
let lockS = null; const awake = async () => { try { lockS = await navigator.wakeLock?.request('screen'); } catch {} }; // จอไม่ดับระหว่างเล่นและชมระบำ
const idle = () => { $('go').disabled = false; $('go').textContent = 'เข้าเล่นกับเพื่อน'; };
function begin(resume) {
  if (resume) { mode = 'play'; heard = performance.now(); spawnIn = 2; elect(); hud.net(); return; }
  mode = 'play'; idle(); document.body.className = cast ? 'play cast' : 'play'; $('feed').replaceChildren(); W.far(cast); if (cast) { drawQR($('joinqr'), roomLink()); $('joinroom').textContent = 'ห้อง ' + net.room; } heard = performance.now(); const a = Math.random() * TAU; Object.assign(me, { x: Math.cos(a) * 7, z: Math.sin(a) * 7, r: a, score: 0, cd: 0, dead: 0, guard: 0 }); robot(); elect(); yaw = me.r + Math.PI; mission(1); hud.net();  
}
function robot() { if (me.view) Baker.put(me.view); const g = ROBOTS[pick]; me.view = Baker.get(g.id); S.add(me.view.root); me.max = 90 + g.stat[2] * 9; me.hp = me.max; me.sp = 6.5 + g.stat[1] * 0.75; me.pow = 9 + g.stat[0] * 2.1; me.col = g.glow; $('skname').textContent = g.move; me.form = me.ghost = me.ghostCd = 0; $('morph').hidden = $('hide').hidden = !flies(g.id); }
function leave() { if (!cast && tired()) mustRest(); keep(); Show.end(); W.mend(); lockS?.release?.().catch(() => {}); cast = false; W.far(false); wide(false); $('board').hidden = $('invite').hidden = true; net.close(); clearBeasts(); others.forEach(drop); others.clear(); mode = 'menu'; document.body.className = 'menu'; robot(); W.set('city'); }
const elect = () => { hostId = cast ? '~' : net.id; for (const id of others.keys()) if (id < hostId) hostId = id; };

// ---------- ผู้เล่นคนอื่น ----------
function drop(o) { Baker.put(o.view); free(o.tag); free(o.bar); }
function onPlayer(id, m) {
  if (mode === 'joining') { if (!m.bye) seen.add(id); return; } if (mode !== 'play') return;
  let o = others.get(id); if (m.bye) { if (o) { drop(o); others.delete(id); elect(); hud.net(); } return; }
  const c = Math.floor(num(m.c, 0, ROBOTS.length - 1)), name = word(m.n, 14) || 'นักบิน';
  if (!o) { if (others.size >= 24) return; o = { id, x: num(m.x, -ARENA, ARENA, 0), z: num(m.z, -ARENA, ARENA, 0), r: 0, seq: num(m.q, 0, 1e9), c: -1, foot: 0 }; others.set(id, o); elect(); hud.net(); hud.say(name + ' เข้ามาร่วมสู้'); if (amHost()) tM = 0; }
  if (o.c !== c || o.name !== name) { if (o.view) drop(o); o.c = c; o.name = name; o.view = Baker.get(ROBOTS[c].id); S.add(o.view.root); o.tag = tag(name, ROBOTS[c].glow); o.bar = gauge('#6fdc8c'); S.add(o.tag, o.bar); }
  o.tx = num(m.x, -ARENA, ARENA, 0); o.tz = num(m.z, -ARENA, ARENA, 0); o.tr = num(m.r, -10, 10, 0); o.k = num(m.h, 0, 1, 1); o.score = Math.floor(num(m.s, 0, 1e7)); o.seen = performance.now(); o.tired = m.l === 1; if (o.k <= 0 && !o.dead) news(`${name} หุ่นล้ม! กำลังซ่อม`); o.dead = o.k <= 0; const was = o.form; o.form = m.f === 1 && flies(ROBOTS[c].id) ? 1 : 0; if (was !== undefined && was !== o.form) news(ROBOTS[c].id === 'weha' ? (o.form ? `${name} กางปีกบินขึ้น` : `${name} ลงพื้น`) : o.form ? `${name} แปลงร่างเป็นจรวด` : `${name} กลับร่างหุ่น`); const hid0 = o.ghost; o.ghost = m.g === 1 && flies(ROBOTS[c].id) ? 1 : 0;
  if (o.ghost && !hid0) news(`${name} ล่องหน`);
  const q = num(m.q, 0, 1e9); if (q !== o.seq) { o.seq = q; const a = num(m.a, 0, 2); o.r = o.tr; if (a === 2) o.form && ROBOTS[c].id === 'dindin' ? bombs(o, false) : skillFx(o, ROBOTS[c]); else if (a === 1) swingFx(o, ROBOTS[c].glow, q); }
}

// ---------- สัตว์ประหลาด ----------
function clearBeasts() { beasts.forEach(kill0); beasts.clear(); }
function kill0(b) { Baker.put(b.view); free(b.bar); }
function newBeast(id, ty, x, z, max, sc) { const g = BEASTS[ty], b = { id, ty, x, z, r: 0, hp: max, max, sc, st: 0, seq: 0, wait: 0, wind: 0, foot: 0, sp: 0, k: BEAST[g.id], g, view: Baker.get(g.id), bar: gauge('#ff5a45') }; b.tx = x; b.tz = z; b.tr = 0; b.view.root.scale.setScalar(sc); S.add(b.view.root, b.bar); beasts.set(id, b); burst(x, 3, z, g.glow, 30, 14); return b; }
function onMonsters(m) {
  if (mode !== 'play' || solo) return; const h = word(m.h, 14); if (h > net.id && amHost()) return; if (!others.has(h)) return; if (h !== hostId) { if (h < hostId) hostId = h; else return; }
  heard = performance.now(); { const p = m.p === 1 ? 'rank' : 'fight', r = Math.floor(num(m.r, 1, 9999, 1)); if (r !== ms || p !== phase) { if (p === 'rank') { ms = r; finish(m.l === 1); } else mission(r); } endAt = performance.now() + num(m.t, 0, REST) * 1000; } const w2 = Math.floor(num(m.w, 1, 9999, 1)); if (w2 > wv) hud.say(w2 % 5 ? `ระลอก ${w2}` : `ระลอก ${w2} ตัวหัวหน้ามาแล้ว`); wv = w2; kills = num(m.k, 0, 999); 
  if (!Array.isArray(m.m)) return; const live = new Set();
  for (const a of m.m.slice(0, 12)) { if (!Array.isArray(a)) continue; const id = Math.floor(num(a[0], 0, 1e9)), ty = Math.floor(num(a[1], 0, BEASTS.length - 1)), x = num(a[2], -90, 90, 0), z = num(a[3], -90, 90, 0), max = num(a[6], 1, 1e5, 100), sc = num(a[9], 0.6, 2, 1); live.add(id); let b = beasts.get(id); if (b && b.ty !== ty) { kill0(b); beasts.delete(id); b = null; } b ??= newBeast(id, ty, x, z, max, sc); b.tx = x; b.tz = z; b.tr = num(a[4], -10, 10, 0); b.hp = num(a[5], 0, 1e5); b.max = max; b.st = num(a[7], 0, 2); const q = num(a[8], 0, 1e9); if (q > b.seq) { b.seq = q; b.r = b.tr; strike(b); } nextId = Math.max(nextId, id + 1); }
  beasts.forEach((b, id) => { if (!live.has(id)) { fallFx(b); kill0(b); beasts.delete(id); } });
}
function onEvent(m) {
  if (mode !== 'play') return;
  if (m.t === 'h' && amHost()) { const b = beasts.get(num(m.m, 0, 1e9)); if (b) hurt(b, num(m.d, 0, 130), word(m.i, 14)); }
  else if (m.t === 'k' && phase === 'fight' && word(m.i, 14) === hostId) { const who = word(m.b, 14), p = num(m.p, 0, 500), o = others.get(who), g = BEASTS[Math.floor(num(m.y, 0, BEASTS.length - 1))]; if (cast && o) news(`${o.name} ช่วยล้ม${g.name} +${Math.round(p)}`); reward(who, p); }
}
const reward = (by, p) => { if (by === net.id) { me.score += Math.round(p); me.hp = Math.min(me.max, me.hp + 12); hud.say(`ล้มได้! +${Math.round(p)}`); } };
// แต้มแบ่งตามความเสียหายที่แต่ละคนทำ ไม่ใช่ใครตีทีสุดท้าย
function hurt(b, d, by) { d = Math.min(d, b.hp); (b.share ??= new Map()).set(by, (b.share.get(by) || 0) + d); b.hp -= d; b.view.hit = 1; if (b.hp > 0) return; fallFx(b); kill0(b); beasts.delete(b.id); kills++; b.share.forEach((v, who) => { const p = Math.max(1, Math.round(v / 4)); if (who === net.id) reward(who, p); if (!solo) net.event({ t: 'k', b: who, p, y: b.ty }); });
  if (kills >= 3 + Math.min(12, wv * 2)) { kills = 0; wv++; spawnIn = 3; hud.say(wv % 5 ? `ระลอก ${wv}` : `ระลอก ${wv} ตัวหัวหน้ามาแล้ว`); if (wv % 5 === 0) spawn(1); } }
function spawn(boss) { const n = others.size + 1, a = Math.random() * TAU, ty = Math.floor(Math.random() * BEASTS.length), sc = boss ? 1.6 : 0.85 + Math.random() * 0.3, max = Math.round(BEAST[BEASTS[ty].id][0] * sc * (1 + wv * 0.09) * (boss ? 2.5 + n * 0.6 : 1)); newBeast(nextId++, ty, Math.cos(a) * 58, Math.sin(a) * 58, max, sc); }
function hostStep(dt) {
  const n = others.size + 1, cap = Math.min(8, 1 + n + Math.floor(wv / 4)); if ((spawnIn -= dt) <= 0) { if (beasts.size < cap) spawn(); spawnIn = Math.max(1.6, 5 - wv * 0.15) / Math.sqrt(n); }
  const goals = [...(me.dead || me.ghost > 0 ? [] : [me]), ...[...others.values()].filter(o => !o.dead && !o.ghost)];
  beasts.forEach(b => { const [, sp, , reach, wind] = b.k; let g = null, best = 1e9; goals.forEach(p => { const q = near(b, p); if (q < best) { best = q; g = p; } }); b.wait -= dt; b.sp = 0;
    if (b.st === 1) { if (b.wait <= 0) { b.st = 2; b.wait = 1.3; b.seq++; strike(b); } return; } if (b.st === 2) { if (b.wait <= 0) b.st = 0; return; }
    const to = g ? Math.atan2(g.x - b.x, g.z - b.z) : Math.atan2(-b.x, -b.z); b.r += clamp(turn(b.r, to), -2.4 * dt, 2.4 * dt); if (g && best < reach * b.sc * 0.8 && Math.abs(turn(b.r, to)) < 0.5) { b.st = 1; b.wait = wind; return; }
    if (g || Math.hypot(b.x, b.z) > 20) { b.sp = sp * (1 + Math.min(0.5, wv * 0.015)); b.x += Math.sin(b.r) * b.sp * dt; b.z += Math.cos(b.r) * b.sp * dt; }
    beasts.forEach(o => { if (o === b) return; const q = near(o, b), m = (o.k[5] + b.k[5]) * 0.8; if (q < m && q > 0.01) { b.x += (b.x - o.x) / q * (m - q) * dt * 3; b.z += (b.z - o.z) / q * (m - q) * dt * 3; } }); });
}
// จังหวะที่สัตว์ประหลาดฟาด แต่ละเครื่องตัดสินเองว่าตัวเองโดนหรือไม่ จึงหลบทันแม้เน็ตช้า
function strike(b) { const [, , dmg, reach] = b.k, L = reach * b.sc; b.view.atk = 0; b.view.side = -(b.view.side || 1); wave(b.x + Math.sin(b.r) * L * 0.5, b.z + Math.cos(b.r) * L * 0.5, L * 0.55, b.g.glow, 0.45); if (Math.random() < 0.5) SFX.roar(); const d = near(b, me); if (cast || me.dead || me.dash > 0 || me.ghost > 0 || d > L || Math.abs(turn(b.r, Math.atan2(me.x - b.x, me.z - b.z))) > 1.1) return; const h = dmg * b.sc * (1 + wv * 0.03) * (1 - ROBOTS[pick].stat[2] * 0.055) * (me.guard > 0 ? 0.2 : 1) * (me.form ? 0.5 : 1); me.hp -= h; me.view.hit = 1; shake = 1; SFX.hit(); $('hurt').classList.remove('go'); void $('hurt').offsetWidth; $('hurt').classList.add('go'); burst(me.x, 7, me.z, '#ffb36b', 14, 12); if (me.hp <= 0) { me.hp = 0; me.dead = 5; me.form = me.ghost = 0; SFX.fall(); hud.say('หุ่นล้ม! กำลังซ่อม…'); } }
function fallFx(b) { burst(b.x, 5, b.z, b.g.glow, 60, 22); wave(b.x, b.z, 16 * b.sc, b.g.glow, 0.9); SFX.fall(); if (near(b, me) < 30) shake = 0.8; }

// ---------- โจมตี ----------
const SHOOT = Object.fromEntries(ROBOTS.map(r => [r.id, { reach: 25, k: 0.65, fist: 1.1 }])); SHOOT.dindin = { reach: 32, k: 0.85, fist: 1.9, near: 10, fire: 1 }; SHOOT.weha = { reach: 28, k: 0.75, fist: 1.3, near: 10, v: 80, air: 1 }; SHOOT['si-kon'] = { reach: 30, k: 0.85, fist: 1.45, near: 11, v: 70, sword: 1 }; // ทุกหุ่นยิงได้ ศัตรูใกล้จะต่อยแทน (สี่กรฟันดาบไฟ)
// จุดที่กระสุนพุ่งไป: ศัตรูที่อยู่ในแนวเล็ง หรือสุดระยะถ้าไม่มี
const sight = (o, reach) => { let g = null, best = reach; beasts.forEach(b => { const d = near(b, o); if (d - b.k[5] * b.sc < best && Math.abs(turn(o.r, Math.atan2(b.x - o.x, b.z - o.z))) < 0.3) { best = d; g = b; } }); const d = g ? near(g, o) : reach; return { b: g, d, p: V(o.x + Math.sin(o.r) * d, g ? 5.5 * g.sc : o.form ? 1 : 8, o.z + Math.cos(o.r) * d) }; };
// ร่างหุ่นยืนพื้นและศัตรูอยู่ใกล้: ต่อยแทนยิง
const brawl = o => (!o.form || SHOOT[o.view.id].air) && !!sight(o, SHOOT[o.view.id].near || 8).b;
const muzzle = (o, side, big) => { if (o.view.id === 'weha') return V(o.x + Math.sin(o.r) * 4, o.form ? 14 : 8.5, o.z + Math.cos(o.r) * 4); if (o.view.id === 'si-kon') return V(o.x + Math.sin(o.r) * 4.6 + Math.cos(o.r) * 4, 8, o.z + Math.cos(o.r) * 4.6 - Math.sin(o.r) * 4); const f = o.form ? 7 : big ? 1.5 : 3.6, y = o.form ? 15 : big ? 9.5 : 9.6, w = o.form ? side * 2.4 : big ? side * 3 : -1.2; return V(o.x + Math.sin(o.r) * f + Math.cos(o.r) * w, y, o.z + Math.cos(o.r) * f - Math.sin(o.r) * w); };
// ลูกพลาสม่า: ทรงกลมสีฟ้า แกนสว่าง
function plasma(from, to, r, speed, end, c = ['#0a48c8', '#1c7fe0']) { bullet(from, to, c[0], r, r, speed, 0, end, G1.orb); bullet(from, to, c[1], r * 0.6, r * 0.6, speed, 0, null, G1.orb); }
function bullet(from, to, col, w, len, speed, arc, end, geo = G1.line) { const v = to.clone().sub(from), m = show(geo, col, Math.max(0.08, v.length() / speed), (m, _, k) => { m.position.copy(from).addScaledVector(v, k); m.position.y += Math.sin(k * Math.PI) * arc; if (arc) burst(m.position.x, m.position.y, m.position.z, '#ffb27a', 1, 3); }, end); m.position.copy(from); m.lookAt(to); m.scale.set(w, w, len); m.solid = 1; return v.length() / speed; }
// ช่วยเล็งเฉพาะศัตรูที่อยู่ข้างหน้า ยิ่งใกล้ยิ่งเล็งได้กว้าง
const aim = r => { let g = null, best = r; beasts.forEach(b => { const d = near(b, me) - b.k[5] * b.sc * 0.6; if (d < best && Math.abs(turn(me.r, Math.atan2(b.x - me.x, b.z - me.z))) < (d < 9 ? 1.6 : 0.75)) { best = d; g = b; } }); return g; };
const deal = (b, d) => { d *= 0.9 + Math.random() * 0.2; b.view.hit = 1; burst(b.x, 5 * b.sc, b.z, '#ffe2a0', 12, 13); pop(b, Math.round(d)); SFX.hit(); if (amHost()) hurt(b, d, net.id); else net.event({ t: 'h', m: b.id, d: Math.round(d) }); };
function swingFx(o, col, q) { o.view.atk = 0; o.view.side = q % 2 ? 1 : -1; const gun = SHOOT[o.view.id]; o.view.punch = brawl(o); if (gun.sword) o.view.side = o.view.punch ? -1 : 1; if (!o.view.punch) { SFX.shoot(); const t = sight(o, gun.reach), a = muzzle(o, 0); burst(a.x, a.y, a.z, '#ffe0a0', 5, 6); const end = () => burst(t.p.x, t.p.y, t.p.z, gun.v && !gun.air ? '#2f9dff' : col, 8, 9); if (gun.v) plasma(a, t.p, 1.3, gun.v, end, gun.air ? ['#5a1cc8', '#9a5cf0'] : undefined); else bullet(a, t.p, col, 0.5, 3, 95, 0, end); return; } SFX.swing(); if (gun.fire) { col = '#ff6a1e'; const x = o.x + Math.sin(o.r) * 8, z = o.z + Math.cos(o.r) * 8; plasma(V(o.x + Math.sin(o.r) * 3, 8, o.z + Math.cos(o.r) * 3), V(x, 6, z), 2.6, 24, () => { wave(x, z, 7, '#ff7a1e', 0.45); burst(x, 6, z, '#ff5a14', 26, 16); burst(x, 6, z, '#ffd060', 16, 11); }, ['#b81e02', '#e0560a']); for (let i = 0; i < 6; i++) setTimeout(() => { if (mode !== 'play') return; const d = 3 + i * 1.1; burst(o.x + Math.sin(o.r) * d, 7.5 - i * 0.2, o.z + Math.cos(o.r) * d, i % 2 ? '#ff3c08' : '#ff8a1c', 9, 7); }, i * 45); shake = Math.max(shake, o === me ? 0.45 : 0); sound(420, 50, 0.4, 0.4, 1); } if (gun.sword) { col = '#ff7a1e'; for (let i = -2; i < 3; i++) burst(o.x + Math.sin(o.r + i * 0.35) * 8, 5, o.z + Math.cos(o.r + i * 0.35) * 8, i % 2 ? '#ffd060' : '#ff5a14', 7, 7); } const m = show(G1.arc, col, 0.28, (m, k) => { m.scale.setScalar((gun.near || 6) + k * 4); }); m.position.set(o.x, 5.5, o.z); m.rotation.y = o.r; }
function skillFx(o, g) { const s = SKILL[g.id]; o.view.fire?.(); o.view.atk = 0; SFX.skill(); if (s.kind === 'missile') { const t = sight(o, s.reach), p = t.p.clone(); if (s.plasma) { o.view.side = 1; o.view.punch = false; p.y = 4; const a = muzzle(o); burst(a.x, a.y, a.z, '#bff6ff', 20, 9); plasma(a, p, 3, 48, () => { wave(p.x, p.z, s.blast, '#2f9dff', 0.8); wave(p.x, p.z, s.blast * 0.6, '#ffffff', 0.5); burst(p.x, 4, p.z, '#2f9dff', 60, 22); SFX.fall(); }); return; } p.y = 2; [-1, 1].forEach(k => bullet(muzzle(o, k, 1), p, '#ff4a34', 0.8, 2.6, 48, 4, k > 0 ? () => { wave(p.x, p.z, s.blast, g.glow, 0.7); burst(p.x, 3, p.z, '#ffb04a', 45, 20); SFX.fall(); } : null)); return; } const go = () => { if (s.kind === 'ring') { wave(o.x, o.z, s.reach, g.glow, 0.7); wave(o.x, o.z, s.reach * 0.7, '#ffffff', 0.5); burst(o.x, 1, o.z, g.glow, 40, 20); } else if (s.arc) { for (let i = 0; i < 4; i++) setTimeout(() => { if (mode !== 'play') return; const m = show(G1.arc, i % 2 ? '#e2c8ff' : '#8a3cff', 0.55, (m, k) => { m.scale.set(3 + s.reach * k, 1, 3 + s.reach * k); }); m.position.set(o.x, (o.form ? 9 : 6) - i * 1.6, o.z); m.rotation.y = o.r; burst(o.x + Math.sin(o.r) * 6, 7, o.z + Math.cos(o.r) * 6, '#b05cff', 10, 16); }, i * 80); } else if (s.kind === 'cone') { for (let i = 0; i < 3; i++) { const m = show(G1.cone, g.glow, 0.5 + i * 0.15, (m, k) => { m.scale.set(8 * k + 1, 8 * k + 1, s.reach * k); }); m.position.set(o.x, 6.5, o.z); m.rotation.y = o.r; } } else if (s.dash) { const m = show(G1.line, g.glow, 0.5, (m, k) => { m.scale.set(5 * (1 - k), 1, s.reach); }); m.position.set(o.x, 3, o.z); m.rotation.y = o.r; } }; go(); }
function attack() { if (mode !== 'play' || phase !== 'fight' || me.dead || me.atk > 0) return; const g = ROBOTS[pick], gun = SHOOT[g.id], b = aim(gun ? gun.reach : 11); if (b) me.r = Math.atan2(b.x - me.x, b.z - me.z); me.atk = 0.62 - g.stat[1] * 0.026; me.act = 1; me.seq++; tP = 0; if (gun && !brawl(me)) { const t = sight(me, gun.reach); swingFx(me, g.glow, me.seq); if (t.b) setTimeout(() => { if (mode === 'play' && beasts.get(t.b.id) === t.b) deal(t.b, me.pow * gun.k * (me.form ? 0.7 : 1)); }, t.d / (gun.v || 95) * 1000); return; }
  swingFx(me, g.glow, me.seq); setTimeout(() => { if (mode === 'play') beasts.forEach(b => { if (near(b, me) - b.k[5] * b.sc * 0.6 < (gun.near || 8) + 1 && Math.abs(turn(me.r, Math.atan2(b.x - me.x, b.z - me.z))) < 1) deal(b, me.pow * gun.fist); }); }, 170); }
function skill() { if (mode !== 'play' || phase !== 'fight' || me.dead || me.cd > 0) return; const g = ROBOTS[pick], s = SKILL[g.id], b = me.form && dindin() ? null : aim(s.reach); if (b) me.r = Math.atan2(b.x - me.x, b.z - me.z); if (me.form && dindin()) { me.cd = me.cdMax = BOMB.cd; me.act = 2; me.seq++; tP = 0; bombs(me, true); return; }
  me.cd = me.cdMax = s.cd; me.act = 2; me.seq++; tP = 0; me.lock = s.wait ? 1.9 : 0.3; if (s.guard) me.guard = s.guard; const hitAt = s.kind === 'missile' ? sight(me, s.reach) : null; skillFx(me, g); shake = 0.7;
  if (hitAt) { setTimeout(() => { if (mode === 'play') [...beasts.values()].forEach(b => { if (near(b, hitAt.p) - b.k[5] * b.sc < s.blast) deal(b, s.dmg); }); }, hitAt.d / 48 * 1000); return; }
  if (s.dash) { me.dash = 0.4; me.dv = s.dash / 0.4; } setTimeout(() => { if (mode !== 'play') return; beasts.forEach(b => { const d = near(b, me), a = turn(me.r, Math.atan2(b.x - me.x, b.z - me.z)), w = b.k[5] * b.sc; if (s.kind === 'ring' ? d - w < s.reach : s.kind === 'cone' ? d - w < s.reach && Math.abs(a) < 0.6 : d - w < s.reach && Math.cos(a) > 0 && Math.abs(Math.sin(a) * d) < 2.5 + w) deal(b, s.dmg); }); }, s.wait ? s.wait * 1000 : 180); }
// ล่องหน: สัตว์ประหลาดมองไม่เห็นและตีไม่โดน 6 วินาที
const GHOST = 6, GHOST_CD = 15, dindin = () => ROBOTS[pick].id === 'dindin', flies = id => id === 'dindin' || id === 'weha'; // หุ่นที่บินและล่องหนได้
function vanish() { if (mode !== 'play' || phase !== 'fight' || me.dead || !flies(ROBOTS[pick].id) || me.ghostCd > 0) return; me.ghost = GHOST; me.ghostCd = GHOST_CD; tP = 0; SFX.morph(); burst(me.x, me.form ? 15 : 6, me.z, '#8fd8ff', 40, 12); }
// ทิ้งระเบิด 3 ลูกจากร่างจรวด ตกตรงใต้ตัวขณะบินผ่าน
const BOMB = { n: 3, dmg: 45, blast: 9, cd: 5 };
function bombs(o, mine) { for (let i = 0; i < BOMB.n; i++) setTimeout(() => { if (mode !== 'play' || phase !== 'fight') return; const p = V(o.x, 1, o.z); SFX.swing(); bullet(V(o.x, 14, o.z), p, '#ff7a3a', 1.3, 2.2, 24, 0, () => { wave(p.x, p.z, BOMB.blast, '#ffb04a', 0.6); burst(p.x, 2, p.z, '#ffb04a', 40, 18); SFX.fall(); if (mine) { shake = Math.max(shake, 0.6); [...beasts.values()].forEach(b => { if (near(b, p) - b.k[5] * b.sc < BOMB.blast) deal(b, BOMB.dmg); }); } }); }, i * 220); }

// แปลงร่าง: ร่างจรวดบินเร็ว ข้ามตึกและสัตว์ประหลาดได้ โดนตีเบาลง แต่กระสุนเบากว่า
function morph() { if (mode !== 'play' || me.dead || !flies(ROBOTS[pick].id)) return; me.form = me.form ? 0 : 1; tP = 0; SFX.morph(); burst(me.x, 5, me.z, me.col, 26, 12); }
function dash() { if (mode !== 'play' || me.dead || me.dashCd > 0) return; me.dash = 0.32; me.dv = stick().go < -0.3 ? -34 : 34; me.dashCd = 2.2; SFX.swing(); }
function pop(b, n) { const p = V(b.x, 9 * b.sc, b.z).project(C); if (p.z > 1 || document.querySelectorAll('.pop').length > 14) return; const e = document.createElement('i'); e.className = 'pop'; e.textContent = n; e.style.left = (p.x * 0.5 + 0.5) * innerWidth + (Math.random() - 0.5) * 40 + 'px'; e.style.top = (0.5 - p.y * 0.5) * innerHeight + 'px'; $('pops').append(e); setTimeout(() => e.remove(), 800); }

// ---------- ควบคุม ----------
const key = {}, joy = { id: -1, x: 0, y: 0, dx: 0, dy: 0 }, look = { id: -1, x: 0, y: 0 }; let hold = false;
const stick = () => { let x = joy.dx + (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0), y = joy.dy + (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0); return { l: Math.min(1, Math.hypot(x, y)), go: clamp(-y, -1, 1), steer: clamp(x, -1, 1) }; }; // คันโยกแบบขับรถ: หน้า/หลัง = เดิน, ซ้าย/ขวา = เลี้ยว
addEventListener('keydown', e => { if (mode !== 'play' || cast || e.target.tagName === 'INPUT') return; key[e.code] = 1; if (e.repeat) return; if (e.code === 'KeyJ' || e.code === 'Space') { hold = true; attack(); e.preventDefault(); } if (e.code === 'KeyK') skill(); if (e.code === 'KeyE') morph(); if (e.code === 'KeyQ') vanish(); if (e.code === 'KeyL' || e.code === 'ShiftLeft') dash(); });
addEventListener('keyup', e => { key[e.code] = 0; if (e.code === 'KeyJ' || e.code === 'Space') hold = false; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; hold = false; });
const view = $('view'), knob = $('joy');
// ผู้บรรยาย: ลากเพื่อเลื่อน สองนิ้วหรือล้อเมาส์เพื่อซูม แตะชื่อเพื่อตามหุ่นตัวนั้น
const pan = new Map(), gap = () => { const [a, b] = [...pan.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }, zoom = k => { cam.d = clamp(cam.d * k, 30, 190); cam.mode = 'free'; };
view.addEventListener('pointerdown', e => { if (mode === 'play' && cast) { pan.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { view.setPointerCapture(e.pointerId); } catch {} } });
view.addEventListener('pointermove', e => { const p = pan.get(e.pointerId); if (!p) return; const g0 = gap(), dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (Math.abs(dx) + Math.abs(dy) < 1) return; if (pan.size > 1) { const g = gap(); if (g0 > 10 && g > 10) zoom(g0 / g); } const k = 2 * cam.d * Math.tan(C.fov * Math.PI / 360) / innerHeight / pan.size; cam.mode = 'free'; cam.x = clamp(cam.x - dx * k, -ARENA, ARENA); cam.z = clamp(cam.z - dy * k, -ARENA, ARENA); });
for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, e => pan.delete(e.pointerId));
view.addEventListener('wheel', e => { if (mode === 'play' && cast) { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); } }, { passive: false });
$('top').addEventListener('pointerdown', e => { const id = e.target.closest('li')?.dataset.id; if (cast && id) { cam.id = id; cam.mode = 'follow'; } });
view.addEventListener('pointerdown', e => { if (mode !== 'play' || cast) return; if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.5 && joy.id < 0) { Object.assign(joy, { id: e.pointerId, x: e.clientX, y: e.clientY }); knob.style.left = e.clientX + 'px'; knob.style.top = e.clientY + 'px'; knob.style.bottom = 'auto'; knob.classList.add('on'); } else if (look.id < 0) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY }); try { view.setPointerCapture(e.pointerId); } catch {} });
view.addEventListener('pointermove', e => { if (e.pointerId === joy.id) { let x = (e.clientX - joy.x) / 58, y = (e.clientY - joy.y) / 58; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.dx = l < 0.15 ? 0 : x; joy.dy = l < 0.15 ? 0 : y; knob.lastElementChild.style.transform = `translate(${x * 46}px,${y * 46}px)`; } else if (e.pointerId === look.id) { yaw -= (e.clientX - look.x) * 0.006; tilt = clamp(tilt + (e.clientY - look.y) * 0.004, 0.12, 1.1); look.x = e.clientX; look.y = e.clientY; } });
for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, e => { if (e.pointerId === joy.id) { joy.id = -1; joy.dx = joy.dy = 0; knob.classList.remove('on'); knob.removeAttribute('style'); knob.lastElementChild.style.transform = ''; } if (e.pointerId === look.id) look.id = -1; });
const btn = (id, f, g) => { $(id).addEventListener('pointerdown', e => { e.preventDefault(); f(); }); if (g) for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $(id).addEventListener(n, g); }; btn('hit', () => { hold = true; attack(); }, () => { hold = false; }); btn('skill', skill); btn('dash', dash); btn('morph', morph); btn('hide', vanish);
document.addEventListener('contextmenu', e => { if (mode === 'play') e.preventDefault(); });

// ---------- วงรอบเกม ----------
const foot = (o, x, z) => { const n = Math.floor(o.view.phase / Math.PI); if (n === o.foot || o.view.walk < 0.4) return; o.foot = n; const d = Math.hypot(x - me.x, z - me.z); if (d < 40) SFX.step(1 - d / 45); if (o === me) shake = Math.max(shake, 0.12); burst(x, W.stage === 'sea' ? 1.6 : 0.4, z, W.stage === 'sea' ? '#8fb6c4' : '#6d6a62', 5, 6); };
const crush = (x, z, r) => { const l = W.crush(x, z, r); if (l.length) { l.slice(0, 4).forEach(p => burst(p[0], p[1], p[2], W.stage === 'city' ? '#ffb46a' : '#7c9a78', 9, 9)); SFX.step(0.7); } };
function step(dt) {
  const now = performance.now();
  if (mode === 'play') {
    if (!solo) { let ch = 0; others.forEach((o, id) => { if (now - o.seen > 5000) { drop(o); others.delete(id); ch = 1; } }); if (ch || !(hostId === net.id || others.has(hostId) || (cast && !others.size && hostId === '~'))) { elect(); hud.net(); } }
    // ผู้เล่นเอง
    let s = { l: 0 }, sp = 0; if (cast) castStep(dt); else {
    for (const k of ['ghost', 'ghostCd', 'cd', 'atk', 'dash', 'dashCd', 'guard', 'lock']) me[k] = Math.max(0, (me[k] || 0) - dt); if (phase === 'fight') { s = stick(); fought += clamp((now - fightT) / 1000, 0, 1); if ((saveT -= dt) <= 0) { saveT = 5; keep(); } } else s = { l: 0, go: 0, steer: 0 }; fightT = now;
    if (me.dead > 0) { me.dead -= dt; if (me.dead <= 0) { me.dead = 0; me.hp = me.max; const a = Math.random() * TAU; me.x = Math.cos(a) * 6; me.z = Math.sin(a) * 6; hud.say('ซ่อมเสร็จ กลับมาสู้ต่อ'); } }
    else { if (me.dash > 0) sp = me.dv; else if (!me.lock && s.l > 0.05) { me.r -= s.steer * Math.abs(s.steer) * 2.5 * dt; sp = me.sp * (me.form ? 1.9 : 1) * (s.go < 0 ? s.go * 0.55 : s.go) * (me.atk > 0 ? 0.45 : 1); } me.x += Math.sin(me.r) * sp * dt; me.z += Math.cos(me.r) * sp * dt; if (hold) attack(); }
    if (me.dash <= 0 && !me.form) beasts.forEach(b => { const d = near(b, me), m = b.k[5] * b.sc + 1.6; if (d < m && d > 0.01) { me.x += (me.x - b.x) / d * (m - d) * Math.min(1, dt * 8); me.z += (me.z - b.z) / d * (m - d) * Math.min(1, dt * 8); } });
    if (!me.dead && !me.form && me.dash <= 0) others.forEach(o => { const d = near(o, me); if (!o.dead && !o.form && d < 5 && d > 0.01) { me.x += (me.x - o.x) / d * (5 - d) * Math.min(1, dt * 5); me.z += (me.z - o.z) / d * (5 - d) * Math.min(1, dt * 5); } });
    const l = Math.hypot(me.x, me.z); if (l > ARENA) { me.x *= ARENA / l; me.z *= ARENA / l; }
    }
    if (amHost() && now >= endAt) { if (phase === 'fight') finish(tired() || [...others.values()].some(o => o.tired)); else mission(ms + 1); }
    if (amHost()) { if (phase === 'fight') hostStep(dt); } else if (now - heard > 6000 && others.size && others.has(hostId)) { others.get(hostId).seen = 0; heard = now; }
    if (!cast) { pose(me, dt, Math.min(Math.max(Math.abs(sp), s.l > 0.3 && !me.dead ? 2.5 : 0), 14), me.dead > 0);
    // กล้องตามหลังหุ่น ถ้าลากหมุนกล้องเองจะรอสักครู่ก่อนกลับ
    if (look.id >= 0) me.look = 1.5; else if ((me.look = Math.max(0, (me.look || 0) - dt)) <= 0) yaw += turn(yaw, me.r + Math.PI) * (1 - Math.exp(-dt * 4.5)); if (sp && !me.form) crush(me.x, me.z, 2.4); foot(me, me.x, me.z); }
    others.forEach(o => { const k = 1 - Math.exp(-dt * 9), x = o.x, z = o.z; if (Math.hypot(o.tx - x, o.tz - z) > 25) { o.x = o.tx; o.z = o.tz; } o.x += (o.tx - o.x) * k; o.z += (o.tz - o.z) * k; o.r += turn(o.r, o.tr) * k; o.sp = (o.sp || 0) * 0.85 + Math.hypot(o.x - x, o.z - z) / dt * 0.15; pose(o, dt, Math.min(14, o.sp), o.dead); if (o.sp > 1 && !o.form) crush(o.x, o.z, 2.4); foot(o, o.x, o.z); const ty = o.view.h + (o.form ? 7 : 0); o.tag.position.set(o.x, ty + 3.2, o.z); o.bar.position.set(o.x, ty + 1.9, o.z); o.bar.set(o.k); const big = cast ? Math.max(1, cam.d / 30) : 1; o.tag.scale.set(8 * big, 1.5 * big, 1); o.bar.scale.setScalar(big); if (cast) o.tag.position.z -= 2.2 * big; o.tag.visible = cast || !o.ghost; if (!o.tag.visible) o.bar.visible = false; });
    beasts.forEach(b => { let v = b.sp; if (!amHost()) { const k = 1 - Math.exp(-dt * 7), x = b.x, z = b.z; b.x += (b.tx - b.x) * k; b.z += (b.tz - b.z) * k; b.r += turn(b.r, b.tr) * k; b.vs = (b.vs || 0) * 0.85 + Math.hypot(b.x - x, b.z - z) / dt * 0.15; v = b.vs; } b.wind += ((b.st === 1 ? 1 : 0) - b.wind) * Math.min(1, dt * 6); b.view.root.position.set(b.x, 0, b.z); b.view.root.rotation.y = b.r; b.view.step(dt, Math.min(12, v), b.wind); if (v > 1) crush(b.x, b.z, 3 * b.sc); foot(b, b.x, b.z); b.bar.position.set(b.x, (b.view.h + 1.5) * b.sc, b.z); b.bar.set(b.hp / b.max); });
    if (Show.on) { me.view.root.visible = false; others.forEach(o => { o.view.root.visible = o.tag.visible = o.bar.visible = false; }); Show.step(dt, (long ? REST : SHOW) - left(), left()); }
    if (!solo && !cast && (tP -= dt) <= 0) { tP = phase === 'rank' ? 1 : s.l > 0.05 || me.dash > 0 || others.size === 0 ? 0.12 : 0.2; if (!others.size && !watched()) tP = 0.8; net.player({ n: names(), c: pick, x: +me.x.toFixed(1), z: +me.z.toFixed(1), r: +turn(0, me.r).toFixed(2), h: +(me.hp / me.max).toFixed(2), s: me.score, a: me.act, q: me.seq, f: me.form, g: me.ghost > 0 ? 1 : 0, l: tired() ? 1 : 0 }); }
    if (!solo && amHost() && (others.size || watched()) && (tM -= dt) <= 0) { tM = phase === 'rank' ? 0.6 : 0.16; net.monsters({ h: net.id, l: long ? 1 : 0, w: wv, k: kills, r: ms, p: phase === 'rank' ? 1 : 0, t: +left().toFixed(1), m: [...beasts.values()].map(b => [b.id, b.ty, +b.x.toFixed(1), +b.z.toFixed(1), +turn(0, b.r).toFixed(2), Math.round(b.hp), b.max, b.st, b.seq, +b.sc.toFixed(2)]) }); }
  } else if (mode === 'menu' && me.view) { me.x = me.z = 0; me.r += dt * 0.35; pose(me, dt, 0, false); if (resting() > 0) { const d = Show.dance(me.view, performance.now() / 1000, 0); me.view.root.rotation.y += d.turn; } }
  dots.forEach((p, i) => { if (p.l > 0) { p.l -= dt; p.b -= 26 * dt; p.x += p.a * dt; p.y = Math.max(0.2, p.y + p.b * dt); p.z += p.c * dt; } const k = Math.max(0, p.l); dp.set([p.x, p.l > 0 ? p.y : -99, p.z], i * 3); dc.set([p.k.r * k, p.k.g * k, p.k.b * k], i * 3); }); dg.attributes.position.needsUpdate = dg.attributes.color.needsUpdate = true;
  for (let i = fx.length; i--;) { const f = fx[i]; f.t += dt; const k = f.t / f.life; if (k >= 1) { f.end?.(); S.remove(f.m); f.m.material.dispose(); fx.splice(i, 1); continue; } f.step(f.m, 1 - (1 - k) ** 2, k); f.m.material.opacity = f.m.solid ? 1 : 0.32 * (1 - k); }
  // กล้อง
  shake = cast ? 0 : Math.max(0, shake - dt * 2.2); const q = shake * shake * 1.3, j = () => (Math.random() - 0.5) * q, up = mode === 'play' ? 7.5 + (me.form ? 4 : 0) : 5.5 + (me.view?.form ? 6 : 0), tall = innerWidth < innerHeight, dist = cast && mode === 'play' ? cam.d : mode === 'play' ? (tall ? 34 : 27) + (me.form ? 8 : 0) : tall ? 25 : 21, tl = cast && mode === 'play' ? 1.2 : mode === 'play' ? tilt : 0.1, ya = cast && mode === 'play' ? 0 : mode === 'play' ? yaw : 0.5;
  const cx = me.x, cz = me.z; aimAt.lerp(V(cx, up, cz), mode === 'play' ? 1 - Math.exp(-dt * 10) : 1 - Math.exp(-dt * 4)); C.position.set(aimAt.x + Math.sin(ya) * Math.cos(tl) * dist + j(), Math.max(1.8, aimAt.y + Math.sin(tl) * dist) + j(), aimAt.z + Math.cos(ya) * Math.cos(tl) * dist + j()); C.lookAt(aimAt.x, aimAt.y, aimAt.z); if (mode !== 'play') { if (tall) C.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.2, innerWidth, innerHeight); else C.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.22, 0, innerWidth, innerHeight); /* เมนูอยู่ซ้าย หุ่นอยู่ขวา */ } else if (C.view?.enabled) C.clearViewOffset();
  if (Show.on && mode === 'play') Show.camera(C, (long ? REST : SHOW) - left());
  W.step(dt, C.position, Show.on ? V(0, 0, 0) : me);
}
const aimAt = V(0, 5, 0);
function pose(o, dt, sp, dead) { const v = o.view; v.see(mode === 'play' && (o === me ? me.ghost > 0 : o.ghost) ? (o === me || cast ? 1 : 2) : 0); v.form = mode === 'menu' ? (v.t % 9 > 5 ? 1 : 0) : o.form || 0; if (v.form && sp > 1 && v.seen < 2 && Math.random() < 0.5) burst(o.x - Math.sin(o.r) * (v.id === 'weha' ? 5 : 9), v.id === 'weha' ? 10 : 15, o.z - Math.cos(o.r) * (v.id === 'weha' ? 5 : 9), v.id === 'weha' ? '#b05cff' : '#ff9a4a', 1, 4); v.step(dt, dead ? 0 : sp); v.root.position.set(o.x, W.stage === 'sea' ? 0 : 0, o.z); v.root.rotation.y = o.r; o.lie = (o.lie || 0) + ((dead ? 1 : 0) - (o.lie || 0)) * Math.min(1, dt * 4); v.g.rotation.x -= o.lie * 1.35; if (o === me && me.guard > 0 && Math.random() < 0.3) burst(me.x, 2, me.z, me.col, 1, 8); }

// เครื่องหลักถูกพับหน้าจอไป: กลับมาแล้วเข้าใหม่เป็นคนล่าสุด ไม่แย่งคุมเกมด้วยข้อมูลเก่า
let hid = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = performance.now(); for (const k in key) key[k] = 0; hold = false; if (mode === 'play' && !solo && net.client?.connected) net.player({ bye: 1 }); } else { if (mode === 'play') { awake(); if (solo && long && phase === 'rank' && restTo) endAt = performance.now() + resting() * 1000; } if (mode === 'play' && !solo && performance.now() - hid > 1500) { clearBeasts(); others.forEach(drop); others.clear(); mode = 'joining'; back = true; net.connect(+$('broker').value); setTimeout(() => { if (mode === 'joining' && back) { back = false; begin(true); } }, 9000); } } });
addEventListener('pagehide', () => { if (!solo) net.close(); });

let last = 0, slow = 0, ui = 0;
const loop = ms => { const dt = Math.min(0.1, (ms - last) / 1000 || 0.016); last = ms; step(dt); R.render(S, C); if (mode === 'play' && (ui -= dt) <= 0) { ui = 0.12; hud.tick(); hud.map(); } if (mode === 'menu' && (ui -= dt) <= 0) { ui = 0.5; restUI(); if (ms > 3000) { const g = GIANTS.find(g => !Baker.cache[g.id]); if (g) Baker.plan(g.id); else Show.warm(R, C); } } // เตรียมโมเดลที่เหลือไว้ก่อนระหว่างอยู่หน้าเมนู 
  // เครื่องช้า: ลดความละเอียดเอง
  if (mode === 'play' && !document.hidden && quality > 0) { slow = dt > 0.036 ? slow + dt : Math.max(0, slow - dt * 0.7); if (slow > 3) { slow = 0; setQuality(quality - 1); } } };

// ---------- หน้าเลือกตัวละคร ----------
const choose = i => { pick = (i + ROBOTS.length) % ROBOTS.length; const g = ROBOTS[pick]; document.documentElement.style.setProperty('--c', g.glow); $('bname').textContent = g.name; $('bfrom').textContent = g.from; $('bmove').textContent = 'ท่าไม้ตาย: ' + g.move; $('bars').innerHTML = ['พลัง', 'เร็ว', 'เกราะ'].map((n, k) => `<span>${n}<i><b style="width:${g.stat[k] * 10}%"></b></i></span>`).join(''); [...$('bots').children].forEach((b, k) => b.setAttribute('aria-pressed', k === pick)); robot(); };
ROBOTS.forEach((g, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = g.name; b.onclick = () => choose(i); $('bots').append(b); });
$('name').value = store.get('name', ''); $('broker').innerHTML = BROKERS.map((b, i) => `<option value="${i}">เซิร์ฟเวอร์ ${i + 1} (${b.name})</option>`).join(''); $('broker').value = store.get('broker', '0'); const hash = /^#([a-z0-9-]{1,18})$/i.exec(location.hash); if (hash) { const m = /^(?:(\d)-)?(.+)$/.exec(hash[1].toLowerCase()); if (m[1] && BROKERS[+m[1] - 1]) { $('broker').value = +m[1] - 1; $('room').value = m[2]; } else $('room').value = hash[1].toLowerCase(); }
$('form').onsubmit = e => { e.preventDefault(); start(false); }; $('alone').onclick = () => start(true); $('caster').onclick = () => start(false, true); $('cam').onclick = () => { cam.mode = 'auto'; }; $('exit').onclick = leave;
// ชวนเพื่อน: QR ของลิงก์ห้อง สแกนแล้วได้ห้องและเซิร์ฟเวอร์ตรงกัน
const roomLink = () => location.href.split('#')[0] + (solo ? '' : '#' + (+$('broker').value + 1) + '-' + net.room);
function drawQR(q, u) { const x = q.getContext('2d'); q.hidden = !window.qrcode; if (!window.qrcode) return; const c = qrcode(0, 'M'); c.addData(u); c.make(); const n = c.getModuleCount(), k = Math.floor(720 / (n + 8)); q.width = q.height = k * (n + 8); x.fillStyle = '#fff'; x.fillRect(0, 0, q.width, q.height); x.fillStyle = '#000'; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (c.isDark(a, b)) x.fillRect((b + 4) * k, (a + 4) * k, k, k); }
$('share').onclick = () => {
  const u = roomLink(); $('invroom').textContent = solo ? 'ตอนนี้เล่นคนเดียว เพื่อนสแกนเพื่อเปิดเกมได้' : 'ห้อง ' + net.room; $('invlink').textContent = u; $('invsend').hidden = !navigator.share; $('invcopy').textContent = 'คัดลอกลิงก์';
  drawQR($('qr'), u);
  hold = false; $('invite').hidden = false;
};
$('invclose').onclick = () => { $('invite').hidden = true; };
$('invsend').onclick = () => navigator.share({ title: 'ศึกพิทักษ์นคร', text: 'มาสู้สัตว์ประหลาดด้วยกัน', url: roomLink() }).catch(() => {});
$('invcopy').onclick = async () => { try { await navigator.clipboard.writeText(roomLink()); $('invcopy').textContent = 'คัดลอกแล้ว'; } catch { $('invcopy').textContent = 'กดค้างที่ลิงก์เพื่อคัดลอก'; } };
addEventListener('hashchange', () => { if (mode === 'menu') location.reload(); });
const mute = () => { $('mute').textContent = muted ? 'เสียง: ปิด' : 'เสียง: เปิด'; }; $('mute').onclick = () => { muted = !muted; if (muted) Music.stop(); store.set('mute', muted ? '1' : '0'); mute(); }; mute();
// เตรียมโมเดลทีละตัว จะได้ไม่กระตุกตอนเล่น
(async () => { size(); for (let i = 0; i < GIANTS.length; i++) { $('boot').textContent = `กำลังประกอบหุ่น ${i + 1}/${GIANTS.length}`; await new Promise(r => setTimeout(r, 0)); const g = GIANTS[i], a = Baker.get(g.id); if (g.side === 'monster') { const b = Baker.get(g.id); Baker.put(b); } Baker.put(a); } setQuality(quality); choose(pick); document.body.className = 'menu'; R.setAnimationLoop(loop); })();
window.game = { step, me, others, beasts, net, start, leave, attack, skill, get host() { return amHost(); }, cam, get cast() { return cast; }, Show, get long() { return long; }, get fought() { return fought; }, set fought(s) { fought = s; }, set left(s) { endAt = performance.now() + s * 1000; }, get info() { return { mode, ms, phase, left: Math.round(left()), wv, kills, stage, quality, room: net.room, state: net.state, hostId, calls: R.info.render.calls, tris: R.info.render.triangles }; } };
}
