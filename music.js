// เพลงระบำ แต่งใหม่สำหรับเกมนี้ สร้างเสียงสดในเบราว์เซอร์ ไม่มีไฟล์เสียงและไม่ติดลิขสิทธิ์ใคร
// จังหวะตรงกับท่าเต้น (0.58 วินาทีต่อจังหวะ) เครื่องดนตรี: ระนาด ขลุ่ย เบส ฉิ่งฉับ กลอง
const Music = (() => {
  const STEP = 0.29, hz = n => 440 * 2 ** ((n - 69) / 12), PENTA = [0, 2, 4, 7, 9], CH = { C: [0, 4, 7], D: [2, 5, 9], E: [4, 7, 11], F: [5, 9, 12], G: [7, 11, 14], A: [9, 12, 16] };
  // ทำนอง: ตัวเลขคือลำดับเสียงในบันไดห้าเสียง - คือหยุด หนึ่งห้องมี 8 ช่อง
  const SONGS = [
    { key: 60, chords: 'CCAAFFGG CAFGCAGC', a: '5-545-32 3-23 5--- 5-567-65 6-54 3--- 7-765-67 8-76 5--- 6-545-32 1-23 5---', b: '8-878-76 7-65 5-67 7-656-54 5-43 2--- 8-878-76 7-65 5-67 6-543-23 5--- 5---' },
    { key: 62, chords: 'AAFFCCGG AFCGAFGA', a: '4--4 5-43 4--- 3-2- 5--5 6-54 5--- 3--- 5--5 7-65 5--4 3-2- 3-34 3-21 2--- ----', b: '7--7 8-76 5-6- 7--- 5--5 6-54 3-4- 5--- 7-78 9-87 6-7- 5--- 6-65 4-32 4--- 4---' },
    { key: 57, chords: 'CFCGCFGC FFCCDDGG', a: '5555 6-5- 3-5- 6--- 5555 7-6- 5-32 3--- 5555 6-5- 8-7- 6--- 7-65 6-53 5--- 5---', b: '6-68 7-6- 6--- 5-6- 5-57 6-5- 5--- 3-5- 3-35 4-3- 4--- 5-6- 7-76 5-32 2-3- 5---' },
  ].map(s => ({ key: s.key, ch: s.chords.replace(/ /g, ''), mel: [s.a, s.b].map(m => m.replace(/ /g, '')) }));
  let noise = null, out = null;

  function bus(ctx) {
    if (out && out.ctx === ctx) return out; const g = ctx.createGain(), c = ctx.createDynamicsCompressor(), d = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain(); d.delayTime.value = STEP * 1.5; fb.gain.value = 0.25; wet.gain.value = 0.22;
    g.connect(c); g.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(c); c.connect(ctx.destination); const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; noise = b; return out = { ctx, g };
  }
  const tone = (ctx, to, t, f, len, vol, type, att = 0.005, f1 = 0) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + 0.02); return o; };
  const hiss = (ctx, to, t, len, vol, freq, type) => { const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; q.type = type; q.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(q); q.connect(g); g.connect(to); s.start(t, Math.random() * 0.5, len + 0.02); };
  const ranat = (ctx, to, t, n, v) => { tone(ctx, to, t, hz(n), 0.5, v, 'triangle', 0.003); tone(ctx, to, t, hz(n) * 4, 0.09, v * 0.35, 'sine', 0.002); };
  const flute = (ctx, to, t, n, len, v) => { const o = tone(ctx, to, t, hz(n), len, v, 'sine', 0.05), l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = 5.5; g.gain.value = hz(n) * 0.008; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + len); tone(ctx, to, t, hz(n) * 2, len, v * 0.2, 'triangle', 0.05); };

  // เล่นช่องที่ n (ครึ่งจังหวะ) ที่เวลา t: 64 ช่องต่อท่อน เรียง A A B A แล้วเปลี่ยนเพลง
  function play(ctx, to, n, t, first) {
    const part = Math.floor(n / 64), s = SONGS[(first + Math.floor(part / 4)) % SONGS.length], p = part % 4, sec = p === 2 ? 1 : 0, k = n % 64, bar = k >> 3, i = k % 8, m = s.mel[sec], ch = CH[s.ch[sec * 8 + bar]], up = p === 3 ? 12 : 0;
    const deg = x => s.key + PENTA[x % 5] + 12 * Math.floor(x / 5), c = m[k];
    if (c !== '-') { const x = +c; let len = 1; while (k + len < 64 && m[k + len] === '-' && len < 4) len++; if (p === 0 || p === 3) { ranat(ctx, to, t, deg(x), 0.17); if (up) ranat(ctx, to, t, deg(x) + 12, 0.06); } else flute(ctx, to, t, deg(x), STEP * len * 1.05, 0.15); if (p === 1) ranat(ctx, to, t, deg(x), 0.07); }
    ranat(ctx, to, t + (i % 2 ? 0.01 : 0), s.key + ch[[0, 2, 1, 2][i % 4]], p === 0 ? 0.035 : 0.055);                                  // เดินมือ
    if (i === 0 || i === 3 || i === 6) tone(ctx, to, t, hz(s.key - 24 + ch[i === 6 ? 2 : 0] % 12), i === 0 ? 0.6 : 0.34, 0.24, 'triangle', 0.008);  // เบส
    if (i === 0 || i === 4 || (i === 7 && bar % 2)) tone(ctx, to, t, 120, 0.24, 0.42, 'sine', 0.002, 46);                                // กลองใหญ่
    if (i === 2 || i === 6 || (i === 5 && p > 1)) { tone(ctx, to, t, 250, 0.13, 0.14, 'sine', 0.002, 170); hiss(ctx, to, t, 0.1, 0.1, 1800, 'bandpass'); } // โทน
    if (i === 2) { tone(ctx, to, t, 3150, 0.75, 0.022, 'sine', 0.002); tone(ctx, to, t, 4720, 0.5, 0.012, 'sine', 0.002); } if (i === 6) tone(ctx, to, t, 3150, 0.07, 0.03, 'sine', 0.002); // ฉิ่ง ฉับ
    if (p !== 0) hiss(ctx, to, t, 0.045, i % 2 ? 0.05 : 0.025, 7500, 'highpass');
    if (k === 0 && part) hiss(ctx, to, t, 0.9, 0.09, 5000, 'highpass'); if (bar === 7 && i > 3) tone(ctx, to, t, 330 - i * 28, 0.16, 0.18, 'sine', 0.002, 110);
  }

  let last = -1;
  return {
    play, bus, STEP, songs: SONGS,
    // tau = เวลาที่แสดงไปแล้ว จัดคิวเสียงล่วงหน้าเล็กน้อยให้จังหวะนิ่งแม้ภาพกระตุก
    step(ctx, tau, left, first) {
      if (!ctx || ctx.state !== 'running') { last = -1; return; } const to = bus(ctx).g, at = ctx.currentTime, now = tau / STEP; to.gain.setTargetAtTime(left < 2 ? 0 : 1, at, 0.4);
      if (last < now - 2 || last > now + 4) last = Math.floor(now); while ((last + 1) * STEP < tau + 0.3) { last++; const d = last * STEP - tau; if (d > -0.05) play(ctx, to, last, at + Math.max(0, d), first); }
    },
    stop() { last = -1; if (out) { const t = out.ctx.currentTime; out.g.gain.cancelScheduledValues(t); out.g.gain.setTargetAtTime(0, t, 0.08); } },
  };
})();
