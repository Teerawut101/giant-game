// สนามรบ 3 แบบ: เมืองกลางคืน กลางทะเล และภูเขา ตึกและต้นไม้พังได้เมื่อถูกเหยียบ
const ARENA = 62;
function makeWorld(R) {
  const T = THREE, S = new T.Scene(), sky = new T.Color('#1d2a38'), std = o => new T.MeshStandardMaterial(o), d = new T.Object3D(), clock = { value: 0 };
  S.background = sky; S.fog = new T.Fog(sky, 40, 150);
  { const e = new T.Scene(), g = new T.BoxGeometry(1, 1, 1), p = (c, k, x, y, z, w, h, q) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); m.scale.set(w, h, q); e.add(m); };
    e.background = new T.Color('#131a22'); p('#bcd4f0', 9, 0, 12, 4, 10, 0.5, 8); p('#8fb4e0', 7, -12, 3, 2, 0.5, 9, 5); p('#ffc890', 5, 12, 1, -3, 0.5, 6, 7);
    S.environment = new T.PMREMGenerator(R).fromScene(e, 0.03).texture; }
  S.add(new T.HemisphereLight('#a9bfda', '#2a2622', 1.4));
  const sun = new T.DirectionalLight('#dbe8ff', 4); sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.06; Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); S.add(sun, sun.target);
  const rim = new T.DirectionalLight('#ffb98a', 1.8); rim.position.set(20, 16, -24); S.add(rim);
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const cube = new T.BoxGeometry(1, 1, 1), sets = { city: new T.Group(), sea: new T.Group(), hill: new T.Group() }, solid = { city: [], sea: [], hill: [] };
  // วัตถุที่พังได้: เก็บตำแหน่งไว้ในตาราง เพื่อค้นหาใกล้ตัวเร็ว ๆ
  const breakable = (where, geo, m, items) => { const q = new T.InstancedMesh(geo, m, items.length); items.forEach((a, i) => { d.position.set(a.x, a.y, a.z); d.rotation.set(0, a.r, 0); d.scale.set(a.w, a.h, a.d); d.updateMatrix(); q.setMatrixAt(i, d.matrix); }); q.receiveShadow = true; q.frustumCulled = false; sets[where].add(q); solid[where].push({ q, items }); return q; };

  // เมือง
  const pane = (w, key) => { const m = std({ color: '#2f353e', roughness: 0.6, metalness: 0.2 }); m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN; varying float vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vW = position * sc; vN = normal; vS = instanceMatrix[3].x * 3.7 + instanceMatrix[3].z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN; varying float vS;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}').replace('#include <emissivemap_fragment>', `if (abs(vN.y) < .5) { vec2 u = vec2(abs(vN.x) > .5 ? vW.z : vW.x, vW.y) * vec2(3.2, 2.6) / ${w}, c = floor(u), f = fract(u); float on = step(.66, hh(c + floor(vS * 7.) + vN.xz * 9.)) * step(.22, f.x) * step(f.x, .78) * step(.3, f.y) * step(f.y, .75); totalEmissiveRadiance += on * mix(vec3(1., .62, .28), vec3(.6, .8, 1.), step(.8, hh(c.yx + vS))) * 1.4; }`); }; m.customProgramCacheKey = () => key; return m; };
  const flat = (c, r) => { const g = new T.Mesh(new T.CircleGeometry(230, 48), std({ color: c, roughness: r, metalness: 0.3 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; return g; };
  sets.city.add(flat('#171a20', 0.42)); const roads = new T.GridHelper(144, 12, '#3a4150', '#2a3039'); roads.position.y = 0.03; sets.city.add(roads);
  const blocks = []; for (let i = -6; i < 6; i++) for (let j = -6; j < 6; j++) for (let k = 0; k < 4; k++) { const x = i * 12 + (k % 2 ? 8.6 : 3.4), z = j * 12 + (k > 1 ? 8.6 : 3.4); if (Math.hypot(x, z) < 9 || Math.hypot(x, z) > 72 || rnd() < 0.18) continue; const h = 1 + rnd() * rnd() * 5; blocks.push({ x, y: h / 2, z, r: 0, w: 2.4 + rnd() * 1.6, h, d: 2.4 + rnd() * 1.6 }); }
  breakable('city', cube, pane('1.', 'near'), blocks);
  breakable('city', cube, pane('2.6', 'far'), [...Array(110)].map((_, i) => { const a = i / 110 * 6.283, r = 88 + rnd() * 42, h = 10 + rnd() * rnd() * 46; return { x: Math.cos(a) * r, y: h / 2, z: Math.sin(a) * r, r: -a, w: 6 + rnd() * 6, h, d: 6 + rnd() * 5, far: 1 }; }));

  // ทะเล
  const waves = [[0.13, 0.06, 0.45, 1.0], [-0.08, 0.17, 0.32, 1.35], [0.31, -0.24, 0.12, 2.1]], f1 = v => v.toFixed(3), sum = f => waves.map(f).join('+'), ph = ([a, b, , w]) => `position.x*${f1(a)}+position.z*${f1(b)}+uT*${f1(w)}`;
  const waveY = (x, z) => 1.4 + waves.reduce((s, [a, b, k, w]) => s + Math.sin(x * a + z * b + clock.value * w) * k, 0);
  const water = std({ color: '#0f303a', roughness: 0.22, metalness: 0.25 }); water.onBeforeCompile = s => { s.uniforms.uT = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; varying vec3 vP;').replace('#include <beginnormal_vertex>', `vec3 objectNormal = normalize(vec3(-(${sum(q => `cos(${ph(q)})*${f1(q[0] * q[2])}`)}), 1., -(${sum(q => `cos(${ph(q)})*${f1(q[1] * q[2])}`)})));`).replace('#include <begin_vertex>', `vec3 transformed = position; transformed.y += ${sum(q => `sin(${ph(q)})*${f1(q[2])}`)}; vP = transformed;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; varying vec3 vP;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\nfloat nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}').replace('#include <color_fragment>', '{float n=nn(vP.xz*.8+uT*.4)*.6+nn(vP.xz*2.-uT*.6)*.4;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.7,.74),smoothstep(.74,1.,n+vP.y*.4)*.6);}').replace('#include <normal_fragment_maps>', '{vec2 p=vP.xz*.9+uT*.3;float a=nn(p);normal=normalize(normal+(viewMatrix*vec4(a-nn(p+vec2(.15,0.)),0.,a-nn(p+vec2(0.,.15)),0.)).xyz*1.2);}'); };
  const wg = new T.PlaneGeometry(420, 420, 110, 110); wg.rotateX(-Math.PI / 2); const wm = new T.Mesh(wg, water); wm.position.y = 1.4; wm.receiveShadow = true; wm.frustumCulled = false; sets.sea.add(wm);
  const hull = std({ color: '#6b3226', roughness: 0.7 }), pale = std({ color: '#b3b7ba', roughness: 0.7 }), steel = std({ color: '#2a3138', roughness: 0.7, metalness: 0.3 }), lit = new T.MeshBasicMaterial({ color: '#ffc978' }), boats = [];
  const part = (p, m, x, y, z, w, h, q) => { const o = new T.Mesh(cube, m); o.position.set(x, y, z); o.scale.set(w, h, q); p.add(o); return o; };
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 14 + i * 3.6, b = new T.Group(); b.position.set(Math.cos(a) * r, 1.4, Math.sin(a) * r); b.rotation.order = 'YXZ'; b.rotation.y = i * 1.7; b.scale.setScalar(1.7); part(b, hull, 0, 0.08, 0, 0.5, 0.34, 1.6); part(b, pale, 0, 0.45, -0.3, 0.36, 0.42, 0.5); part(b, lit, 0, 0.5, -0.03, 0.26, 0.1, 0.03); part(b, lit, 0, 1, -0.3, 0.07, 0.07, 0.07); sets.sea.add(b); boats.push({ b, sunk: 0 }); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.4, p = new T.Group(); p.position.set(Math.cos(a) * 88, 0, Math.sin(a) * 88); [[-4, -4], [4, -4], [4, 4], [-4, 4]].forEach(([x, z]) => part(p, steel, x, 6, z, 1.2, 14, 1.2)); part(p, steel, 0, 13, 0, 12, 2, 12); part(p, steel, -3, 17, 1, 4.5, 6, 5); part(p, steel, 3, 21, -3, 0.9, 15, 0.9); for (let k = 0; k < 6; k++) part(p, lit, -5 + k * 2, 14.6, 6.1, 0.5, 0.5, 0.3); sets.sea.add(p); }

  // ภูเขา
  const hs = (x, z) => { const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); }, vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), s = q => q * q * (3 - 2 * q), u = s(x - i), v = s(z - j), a = hs(i, j), b = hs(i, j + 1); return (a + (hs(i + 1, j) - a) * u) * (1 - v) + (b + (hs(i + 1, j + 1) - b) * u) * v; };
  const ridge = (x, z) => { let s = 0, k = 1, q = 0.03; for (let i = 0; i < 4; i++) { s += (1 - Math.abs(vn(x * q + 9, z * q + 4) * 2 - 1)) * k; k *= 0.5; q *= 2.1; } return s / 1.875; };
  const land = (x, z) => { const a = T.MathUtils.smoothstep(Math.hypot(x, z), 72, 135); return a * (8 + ridge(x, z) ** 2 * 46) + (vn(x * 0.4, z * 0.4) - 0.5) * 0.3 * (1 - a); };
  const lg = new T.PlaneGeometry(400, 400, 130, 130); lg.rotateX(-Math.PI / 2); { const q = lg.attributes.position, col = [], c = new T.Color(), A = ['#33402f', '#505052', '#ccd6e2'].map(k => new T.Color(k)); for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), y = land(x, z), n = vn(x * 0.3, z * 0.3); q.setY(i, y); c.copy(A[0]).lerp(A[1], T.MathUtils.smoothstep(y + n * 4, 3, 11)).lerp(A[2], T.MathUtils.smoothstep(y + n * 9, 20, 29)).multiplyScalar(0.8 + n * 0.4); col.push(c.r, c.g, c.b); } lg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); lg.computeVertexNormals(); }
  const lm = new T.Mesh(lg, std({ vertexColors: true, roughness: 0.95, flatShading: true })); lm.receiveShadow = true; sets.hill.add(lm);
  const pine = new T.ConeGeometry(0.5, 1, 6); pine.translate(0, 0.5, 0); const trees = [...Array(420)].map(() => { const a = rnd() * 6.283, r = 9 + Math.sqrt(rnd()) * 66, x = Math.cos(a) * r, z = Math.sin(a) * r, k = 1.6 + rnd() * 2; return { x, y: land(x, z), z, r: a, w: k * 0.6, h: k, d: k * 0.6 }; }); breakable('hill', pine, std({ color: '#2b4234', roughness: 0.95, flatShading: true }), trees);
  breakable('hill', new T.DodecahedronGeometry(0.5), std({ color: '#5a5b60', roughness: 1, flatShading: true }), [...Array(60)].map(() => { const a = rnd() * 6.283, r = 10 + rnd() * 60, k = 1 + rnd() * 2.2; return { x: Math.cos(a) * r, y: k * 0.15, z: Math.sin(a) * r, r: a * 3, w: k * 1.2, h: k * 0.8, d: k, rock: 1 }; }));
  Object.values(sets).forEach(g => S.add(g));

  // ฝนและหิมะ ตามกล้องไป
  const N = 500, rp = new Float32Array(N * 6), rs = [...Array(N)].map(() => [(rnd() - 0.5) * 60, rnd() * 34, (rnd() - 0.5) * 60, 26 + rnd() * 14]), rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3)); const rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: '#b9cbe0', transparent: true, opacity: 0.3 })); rain.frustumCulled = false; S.add(rain);

  const AIR = { city: ['#1d2a38', 40, 150], sea: ['#1a3741', 34, 135], hill: ['#4a5b70', 50, 190] }, w = { S, sun, sky, stage: '', rain, waveY, clock };
  w.set = p => { if (w.stage === p) return; w.stage = p; for (const k in sets) sets[k].visible = k === p; const [c, a, b] = AIR[p]; sky.set(c); S.fog.color.set(c); S.fog.near = w.wide ? 170 : a; S.fog.far = w.wide ? 420 : b; rain.material.opacity = p === 'hill' ? 0.8 : 0.3; w.mend(); };
  // คืนสภาพของที่พังทั้งหมด
  w.mend = () => { for (const { q, items } of solid[w.stage] || []) { items.forEach((a, i) => { if (!a.gone) return; a.gone = 0; d.position.set(a.x, a.y, a.z); d.rotation.set(0, a.r, 0); d.scale.set(a.w, a.h, a.d); d.updateMatrix(); q.setMatrixAt(i, d.matrix); }); q.instanceMatrix.needsUpdate = true; } boats.forEach(o => { o.sunk = 0; }); };
  // เหยียบ: คืนรายการจุดที่เพิ่งพัง เพื่อให้เกมพ่นฝุ่น
  w.crush = (x, z, r) => { const out = []; for (const { q, items } of solid[w.stage] || []) { let ch = false; items.forEach((a, i) => { if (a.gone || a.far || a.rock || Math.abs(a.x - x) > r + a.w / 2 || Math.abs(a.z - z) > r + a.d / 2) return; a.gone = 1; ch = true; out.push([a.x, a.h * 0.5, a.z]); d.position.set(a.x, w.stage === 'city' ? 0.14 : a.y, a.z); d.rotation.set(w.stage === 'city' ? 0.05 : 1.45, a.r + 0.3, 0); d.scale.set(a.w * 1.1, w.stage === 'city' ? 0.28 : a.h, a.d * 1.1); d.updateMatrix(); q.setMatrixAt(i, d.matrix); }); if (ch) q.instanceMatrix.needsUpdate = true; }
    if (w.stage === 'sea') boats.forEach(o => { if (!o.sunk && Math.hypot(o.b.position.x - x, o.b.position.z - z) < r + 0.8) { o.sunk = 0.01; out.push([o.b.position.x, 1.8, o.b.position.z]); } }); return out; };
  w.step = (dt, cam, at) => {
    clock.value += dt; sun.position.set(at.x - 18, 40, at.z + 26); sun.target.position.set(at.x, 0, at.z);
    if (rain.visible) { const sn = w.stage === 'hill'; rs.forEach((r, i) => { r[1] -= r[3] * dt * (sn ? 0.13 : 1); if (r[1] < 0) r[1] += 34; const x = cam.x + r[0] + (sn ? Math.sin(clock.value * 0.6 + i) : 0), y = r[1], z = cam.z + r[2]; rp.set([x, y, z, x + (sn ? 0.09 : 0.12), y + (sn ? 0.1 : 1), z], i * 6); }); rg.attributes.position.needsUpdate = true; }
    if (w.stage === 'sea') boats.forEach((o, i) => { if (o.sunk) o.sunk = Math.min(4, o.sunk + dt); const p = o.b.position; p.y = waveY(p.x, p.z) - o.sunk * 1.2; o.b.rotation.x = Math.sin(clock.value * 1.3 + i) * 0.12 + o.sunk * 0.3; o.b.rotation.z = Math.sin(clock.value * 1.7 + i * 2) * 0.1; });
  };
  // มุมผู้บรรยายมองจากที่สูง ต้องดันหมอกออกไป
  w.far = on => { if (!!w.wide === on) return; w.wide = on; const s = w.stage; w.stage = ''; w.set(s); };
  w.set('city'); return w;
}
