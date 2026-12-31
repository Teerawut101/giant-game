// การแสดงระบำคั่นรอบ: ตัวละครทุกตัวเต้นตามจังหวะเดียวกัน ทุกเครื่องเห็นท่าเดียวกันเพราะนับจากเวลาที่เหลือ
const makeShow = (S, W, audio) => {
  const T = THREE, BEAT = 0.58, PHRASE = 8, sin = Math.sin, TAU = Math.PI * 2, ease = x => x * x * (3 - 2 * x), hold = x => Math.min(1, Math.max(0, x));
  let list = [], wait = [], gap = 0, lights = null, sun = 0;

  // ท่าระบำ 8 ท่า ท่าละ 8 จังหวะ: b = จังหวะ, i = ลำดับตัว
  function dance(v, tau, i, bow = 0) {
    const b = tau / BEAT, ph = Math.floor(b / PHRASE), q = b - ph * PHRASE, move = ph % 8, U = v.g.userData, body = U.body || v.g, side = Math.floor(b / 2) % 2 ? 1 : -1, sway = sin(b * Math.PI / 2);
    const fade = Math.min(1, q, PHRASE - q), hop = Math.abs(sin(b * Math.PI)); let y = hop * 0.35, x = 0, turn = 0;
    const arm = f => U.arms?.forEach((a, k) => { const s = k % 2 ? 1 : -1, low = k > 1 ? 0.45 : 1; f(a, s, low * fade, k); });
    v.form = 0; if (!U.body) v.g.rotation.y = 0; body.rotation.z += sway * 0.1; body.rotation.y += sin(b * Math.PI / 4) * 0.18;
    if (move === 0) arm((a, s, k) => { a.rotation.z += s * k * (0.75 + 0.65 * s * sway); a.rotation.x -= k * 0.35; });                       // รำวง: ยกแขนสลับข้าง
    else if (move === 1) { x = sway * 2.2; U.legs?.forEach((l, k) => { l.rotation.x -= fade * 0.5 * Math.max(0, (k ? 1 : -1) * side * hop); }); arm((a, s, k) => { a.rotation.z += s * k * 0.5; a.rotation.x -= k * (0.6 + 0.4 * s * sway); }); } // ก้าวข้าง
    else if (move === 2) { turn = ease(hold((q - 1) / 5)) * TAU; arm((a, s, k) => { a.rotation.z += s * k * 1.35; }); }                          // หมุนตัวกางแขน
    else if (move === 3) { y = hop * 0.9; arm((a, s, k) => { a.rotation.x -= k * (2.1 + 0.35 * sin(b * TAU)); a.rotation.z -= s * k * 0.15; }); }        // ชูแขนโยก
    else if (move === 4) { const w = Math.max(0, sin(b * Math.PI / 2 - i * 0.55)); y = w * 2.2 * fade; arm((a, s, k) => { a.rotation.z += s * k * w * 1.5; }); } // คลื่นต่อกัน
    else if (move === 5) { U.legs?.forEach((l, k) => { l.rotation.x -= fade * 0.85 * ((k ? 1 : -1) === side ? sin((b / 2 % 1) * Math.PI) : 0); }); body.rotation.x -= 0.1 * fade; arm((a, s, k) => { a.rotation.z += s * k * 0.9; }); } // เตะขา
    else if (move === 6) { x = sin(b * Math.PI / 4) * 1.5; body.rotation.y += sway * 0.45 * fade; arm((a, s, k) => { a.rotation.x -= k * (1.1 + 0.7 * s * sin(b * Math.PI)); a.rotation.z += s * k * 0.25; }); } // สลับมือหน้าหลัง
    else { turn = ease(hold((q - 4) / 3.5)) * -TAU; y = hop * 0.6; if (U.morph && q < 5.5) v.form = 1; arm((a, s, k) => { a.rotation.z += s * k * (1 + 0.4 * sin(b * Math.PI)); a.rotation.x -= k * 0.8; }); } // ท่าส่งท้าย ดินดินบินขึ้น
    body.rotation.x += bow * 0.55; v.g.position.y += y; return { x, turn };
  }

  // แปรแถว 4 แบบ คืนตำแหน่ง [x, z] ของตัวที่ i
  const FORM = [
    (i, n) => { const r = i < 1 ? 0 : i < 5 ? 1 : 2, k = r === 0 ? 0 : r === 1 ? i - 1 - 1.5 : i - 5 - (n - 6) / 2; return [k * (r === 1 ? 10 : 8.4), 12 - r * 11]; },
    (i, n, t) => { if (!i) return [0, 0]; const a = (i - 1) / (n - 1) * TAU + t * 0.12; return [sin(a) * 18, Math.cos(a) * 18]; },
    i => { const k = Math.ceil(i / 2) * (i % 2 ? -1 : 1); return [k * 5.6, 14 - Math.abs(k) * 5.6]; },
    (i, n) => { if (!i) return [0, 9]; const a = ((i - 1) / (n - 2) - 0.5) * 2.9; return [sin(a) * 19, 6 - Math.cos(a) * 15]; },
  ];

  const add = id => { const v = Baker.get(id), big = GIANTS.find(g => g.id === id).side === 'monster'; v.root.scale.setScalar(big ? 0.75 : 0.95); S.add(v.root); list.push({ v, x: 0, z: 0, set: false }); };
  const beams = () => { if (lights) return lights; lights = new T.Group(); ['#ff6a3a', '#ffd257', '#4fd2ff', '#ff5c9c', '#7be07a'].forEach((c, i) => { const m = new T.Mesh(new T.ConeGeometry(5, 46, 20, 1, true).translate(0, -23, 0), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.075, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); m.position.set((i - 2) * 13, 40, -14); lights.add(m); }); return lights; };
  const show = {
    on: false, dance, song: 0,
    begin(lead, few) {
      show.end(); show.on = true; sun = W.sun.intensity; W.sun.intensity = sun * 1.45; W.far(true); W.crush(0, 0, 30);
      const bots = GIANTS.filter(g => g.side === 'robot').map(g => g.id), k = Math.max(0, bots.indexOf(lead)), ids = [...bots.slice(k), ...bots.slice(0, k), ...GIANTS.filter(g => !few && g.side === 'monster').map(g => g.id)]; // เครื่องช้าแสดงเฉพาะหุ่น
      wait = ids; gap = 0; // สร้างทีละตัว เครื่องจะได้ไม่ค้าง และยังส่งข้อมูลให้เพื่อนทัน
      list = []; show.total = ids.length;
      S.add(beams());
    },
    end() { if (!show.on) return; show.on = false; Music.stop(); W.sun.intensity = sun; list.forEach(o => Baker.put(o.v)); list = []; wait = []; S.remove(lights); },
    // เตรียมเชดเดอร์ของตัวละครทุกตัวตั้งแต่หน้าเมนู การแสดงจะได้เริ่มโดยไม่ค้าง
    warm(R, C) { if (show.warmed || show.on) return; show.warmed = true; const v = GIANTS.map(g => Baker.get(g.id)); v.forEach(o => S.add(o.root)); S.add(beams()); R.compile(S, C); v.forEach(o => Baker.put(o)); S.remove(lights); },
    // tau = เวลาที่แสดงไปแล้ว, left = เวลาที่เหลือ
    step(dt, tau, left) {
      Music.step(audio(), tau, left, show.song); if (wait.length && (gap -= dt) <= 0) { gap = 0.15; add(wait.shift()); } const n = show.total, f = FORM[Math.floor(tau / BEAT / PHRASE / 2) % FORM.length], bow = hold(2.5 - left);
      list.forEach((o, i) => { const [x, z] = f(i, n, tau), k = o.set ? 1 - Math.exp(-dt * 1.8) : 1, ox = o.x, oz = o.z; o.x += (x - o.x) * k; o.z += (z - o.z) * k; const sp = o.set ? Math.hypot(o.x - ox, o.z - oz) / Math.max(dt, 0.001) : 0; o.set = true; o.v.step(dt, Math.min(9, sp)); const d = dance(o.v, tau, i, bow); o.v.root.position.set(o.x + d.x, 0, o.z); o.v.root.rotation.y = d.turn; });
      lights.children.forEach((m, i) => { m.rotation.z = sin(tau * 0.7 + i * 1.3) * 0.35; m.rotation.x = -0.25 + sin(tau * 0.5 + i) * 0.2; });
    },
    camera(C, tau) {
      const w = innerWidth, h = innerHeight, tall = w < h, a = sin(tau * 0.13) * 0.5, d = 21 / Math.tan(C.fov * Math.PI / 360) / Math.min(1, C.aspect * (tall ? 1.05 : 0.72)), tl = 0.46 + sin(tau * 0.09) * 0.1;
      C.position.set(sin(a) * Math.cos(tl) * d, 4 + sin(tl) * d, Math.cos(a) * Math.cos(tl) * d); C.lookAt(0, 5, 0); if (tall) C.setViewOffset(w, h, 0, h * 0.2, w, h); else C.setViewOffset(w, h, -w * 0.15, 0, w, h);
    },
  };
  return show;
};
