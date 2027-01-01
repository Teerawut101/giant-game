// โมเดลต้นฉบับทั้ง 10 ตัว สร้างจากรูปทรงพื้นฐานของ three.js ล้วน ๆ
// แต่ละตัวหันหน้าไปทาง +z เท้าอยู่ที่ y = 0 และขยับเองด้วย group.userData.tick(t)
// ใช้ซ้ำในตัวเกมได้: const g = GIANTS[0].build(); scene.add(g)
const GIANTS = (() => {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);

  // ---------- เครื่องมือสร้างชิ้นส่วน ----------
  // ผิววัสดุคำนวณในเชดเดอร์: โลหะมีรอยต่อแผ่น คราบ และสนิม ส่วนผิวสัตว์เป็นปุ่มขรุขระ
  const NOISE = `varying vec3 vQ;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float gH;`;
  const METAL = `{float a=n3(vQ*1.7+3.)*.6+n3(vQ*6.)*.4,st=n3(vec3(vQ.x*7.,vQ.y*.8,vQ.z*7.));
vec3 c=abs(fract(vQ*.85+.21)-.5);float ln=1.-smoothstep(.0,.022,min(c.x,min(c.y,c.z)));
diffuseColor.rgb*=.62+.55*a;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.065,.03),smoothstep(.56,.74,a*.6+st*.4)*.8);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42),smoothstep(.8,.86,n3(vQ*vec3(14.,3.,14.)))*.45);diffuseColor.rgb*=1.-ln*.6;gH=a*.02-ln*.03;}`;
  const SKIN = `{float a=n3(vQ*2.2),r=1.-abs(n3(vQ*5.)*2.-1.),f=n3(vQ*13.);gH=r*.09+f*.035;diffuseColor.rgb*=.4+.7*a+.45*r*f;}`;
  const BUMP = `{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;
normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(gH)*r1+dFdy(gH)*r2));}`;
  const mat = (color, o = {}) => {
    const m = new T.MeshStandardMaterial({
      color, roughness: o.r ?? (o.skin ? 0.55 : 0.55), metalness: o.m ?? 0.05, flatShading: !!o.flat,
      emissive: o.glow ? color : 0, emissiveIntensity: o.glow || 0,
      transparent: o.a !== undefined, opacity: o.a ?? 1, depthWrite: o.a === undefined,
      side: o.two ? T.DoubleSide : T.FrontSide,
    });
    if (o.glow || o.a !== undefined) return m;
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.skin ? SKIN : METAL)).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP);
    };
    m.customProgramCacheKey = () => (o.skin ? 'skin' : 'metal');
    return m;
  };
  const put = (p, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o;
  };
  const grp = (p, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const o = new T.Group();
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o;
  };
  const cyl = (p, m, rt, rb, h, x, y, z, rx, ry, rz, s = 24) =>
    put(p, new T.CylinderGeometry(rt, rb, h, s), m, x, y, z, rx, ry, rz);
  const box = (p, m, w, h, d, ...a) => put(p, new T.BoxGeometry(w, h, d), m, ...a);
  const ball = (p, m, r, x, y, z, sx = 1, sy = 1, sz = 1, s = 20) => {
    const o = put(p, new T.SphereGeometry(r, s, Math.ceil(s * 0.7)), m, x, y, z);
    o.scale.set(sx, sy, sz); return o;
  };
  const ring = (p, m, r, t, ...a) => put(p, new T.TorusGeometry(r, t, 8, 28), m, ...a);
  // กล่องลบมุม ให้ผิวรับแสงเหมือนแผ่นเหล็กหล่อ
  const slab = (p, m, w, h, d, x, y, z, rx, ry, rz, b = 0.14) => {
    const a = w / 2 - b, c = h / 2 - b, k = Math.min(a, c) * 0.28, s = new T.Shape();
    s.moveTo(-a + k, -c); s.lineTo(a - k, -c); s.lineTo(a, -c + k); s.lineTo(a, c - k);
    s.lineTo(a - k, c); s.lineTo(-a + k, c); s.lineTo(-a, c - k); s.lineTo(-a, -c + k);
    const g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 1 });
    g.translate(0, 0, -d / 2 + b);
    return put(p, g, m, x, y, z, rx, ry, rz);
  };
  const beam = (p, m, a, b, r, r2 = r, s = 10) => {
    const d = b.clone().sub(a), o = put(p, new T.CylinderGeometry(r2, r, d.length(), s), m);
    o.position.copy(a).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o;
  };
  // ท่อเรียวปลาย สำหรับราก หนวด และหาง
  const taper = (p, m, pts, r0, r1, n = 26, s = 9) => {
    const c = new T.CatmullRomCurve3(pts), g = new T.TubeGeometry(c, n, 1, s), a = g.attributes.position, v = V();
    for (let i = 0; i <= n; i++) {
      const q = c.getPointAt(i / n), r = r0 + (r1 - r0) * (i / n);
      for (let j = 0; j <= s; j++) {
        const k = i * (s + 1) + j;
        v.fromBufferAttribute(a, k).sub(q).multiplyScalar(r).add(q);
        a.setXYZ(k, v.x, v.y, v.z);
      }
    }
    return put(p, g, m);
  };
  // โครงถักแบบเสาปั้นจั่น จาก a ไป b
  const lattice = (p, m, a, b, w, n, r = 0.07) => {
    const L = a.distanceTo(b), g = grp(p);
    g.position.copy(a);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [x * w / 2, z * w / 2]);
    c.forEach(([x, z], i) => {
      const [x2, z2] = c[(i + 1) % 4];
      beam(g, m, V(x, 0, z), V(x, L, z), r * 1.5, r * 1.5, 6);
      for (let k = 0; k < n; k++) {
        const y = L * k / n, y2 = L * (k + 1) / n;
        beam(g, m, k % 2 ? V(x, y, z) : V(x2, y, z2), k % 2 ? V(x2, y2, z2) : V(x, y2, z), r, r, 5);
      }
    });
    return g;
  };
  const both = f => { f(-1); f(1); };
  // ขาที่แกว่งได้ จุดหมุนอยู่ที่สะโพก
  const limb = (g, hip) => { const L = grp(g, 0, hip, 0); L.userData.dyn = true; (g.userData.legs ??= []).push(L); return grp(L, 0, -hip, 0); };
  const done = (g, tick) => {
    g.traverse(o => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = !o.material.transparent; } });
    g.userData.tick = tick; tick(0); return g;
  };

  // ---------- หุ่นยักษ์ ----------
  const STEEL = () => mat('#59616a', { m: 0.75, r: 0.42 }), DARK = () => mat('#20242a', { m: 0.6, r: 0.5 });
  // กล่องเกราะที่ปลายบนกว้างหรือแคบกว่าปลายล่าง (tx, tz = สัดส่วนด้านบน)
  const plate = (p, m, w, h, d, tx, tz, ...a) => {
    const o = slab(p, m, w, h, d, ...a), q = o.geometry.attributes.position;
    for (let i = 0; i < q.count; i++) { const k = q.getY(i) / h + 0.5; q.setX(i, q.getX(i) * (1 + (tx - 1) * k)); q.setZ(i, q.getZ(i) * (1 + (tz - 1) * k)); }
    o.geometry.computeVertexNormals(); return o;
  };
  const vents = (p, m, w, n, x, y, z, gap = 0.2, rx = 0) => { const g = grp(p, x, y, z, rx); for (let i = 0; i < n; i++) box(g, m, w, gap * 0.45, 0.14, 0, (i - (n - 1) / 2) * gap, 0, 0.4); return g; };
  const bolts = (p, m, w, h, z, r = 0.06) => both(x => both(y => cyl(p, m, r, r, 0.08, x * w / 2, y * h / 2, z, Math.PI / 2, 0, 0, 6)));
  const piston = (p, a, b, S, D, r = 0.1) => { const c = a.clone().lerp(b, 0.55); beam(p, D, a, c, r * 1.5, r * 1.5, 8); beam(p, S, c, b, r, r, 8); };
  const fist = (p, D, S, k, s, x, y, z) => { // มือห้านิ้วกำหลวม
    const h = grp(p, x, y, z); h.scale.setScalar(k);
    slab(h, D, 0.9, 0.75, 0.95, 0, 0, 0);
    for (let i = 0; i < 4; i++) { const q = -0.36 + i * 0.24; slab(h, S, 0.2, 0.5, 0.26, s * 0.12, -0.52, q, 0, 0, 0, 0.04); slab(h, D, 0.42, 0.2, 0.22, -s * 0.12, -0.78, q, 0, 0, 0, 0.04); }
    beam(h, S, V(-s * 0.3, -0.1, 0.5), V(-s * 0.35, -0.6, 0.62), 0.13, 0.1, 6); return h;
  };
  const leg = (g0, s, c) => { const g = limb(g0, c.hip); // c: x กว้างสะโพก, hip, knee สูง, w ความหนา, A สีเกราะ, B สีรอง
    const { x, hip, knee, w, A, B, S, D } = c, fx = s * (x + (c.out || 0.25)), kz = 0.35;
    plate(g, D, w * 1.5, 0.45, w * 2.3, 0.9, 0.85, fx, 0.23, 0.3); plate(g, A, w * 1.35, 0.55, w * 1.1, 0.7, 0.5, fx, 0.65, 0.85); both(k => slab(g, D, w * 0.55, 0.35, 0.6, fx + k * w * 0.38, 0.2, 0.3 + w * 1.25, 0, 0, 0, 0.06));
    ball(g, S, w * 0.42, fx, 0.95, 0);
    const sh = grp(g, fx, (knee + 0.9) / 2, 0.05), L = knee - 0.9;
    cyl(sh, D, w * 0.32, w * 0.36, L, 0, 0, 0); plate(sh, A, w * 1.05, L * 0.86, w * 1.15, 1.28, 1.2, 0, -0.05, 0.08); plate(sh, B, w * 0.6, L * 0.62, 0.3, 1.25, 1, 0, 0.02, w * 0.66, -0.05); vents(sh, D, w * 0.55, 4, 0, -L * 0.05, -w * 0.66, 0.24); both(k => piston(sh, V(k * w * 0.68, L * 0.35, -0.2), V(k * w * 0.5, -L * 0.5, -0.1), S, D, 0.08));
    cyl(g, D, w * 0.5, w * 0.5, w * 1.3, s * (x + 0.12), knee, 0.1, 0, 0, Math.PI / 2, 12); plate(g, B, w * 0.85, w * 0.95, 0.4, 0.7, 0.7, s * (x + 0.12), knee + 0.08, w * 0.62, -0.15);
    const T2 = hip - knee, th = grp(g, s * (x + 0.03), (hip + knee) / 2, 0.02);
    cyl(th, S, w * 0.4, w * 0.36, T2, 0, 0, 0); plate(th, A, w * 0.98, T2 * 0.78, w * 1.05, 1.18, 1.1, s * 0.06, 0.08, 0.02); plate(th, D, 0.2, T2 * 0.5, w * 0.6, 1, 1, s * w * 0.62, 0.05, 0);
    ball(g, D, w * 0.55, s * x, hip, 0); return g;
  };

  function prateep() { // ยามประภาคาร: สูงโปร่ง หัวเป็นตะเกียงในกรงเหล็ก
    const g = new T.Group(), A = mat('#b9b4a6', { m: 0.35 }), R = mat('#8e2219', { m: 0.35 }), S = STEEL(), D = DARK(), L = mat('#ffb347', { glow: 2.6 }), Be = mat('#ffcf87', { a: 0.07, glow: 0.8, two: true });
    both(s => leg(g, s, { x: 0.95, hip: 5.7, knee: 3.2, w: 0.95, A, B: R, S, D }));
    plate(g, D, 2.3, 0.9, 1.4, 1.1, 1, 0, 5.8, 0);
    const b = grp(g, 0, 6.1, 0);
    [-0.85, 0, 0.85].forEach(x => plate(b, x ? A : R, 0.78, 1.9, 0.3, 0.8, 0.7, x, -0.75, 0.85 - Math.abs(x) * 0.15, -0.1, x * 0.2)); // ชายเกราะยาว
    cyl(b, D, 0.8, 0.95, 1.0, 0, 0.5, 0, 0, 0, 0, 12); [0.25, 0.55, 0.85].forEach(y => ring(b, S, 0.88, 0.07, 0, y, 0, Math.PI / 2));
    plate(b, A, 2.3, 2.3, 1.7, 1.45, 1.2, 0, 2.05, 0); both(s => plate(b, R, 1.25, 1.35, 0.45, 1.2, 0.7, s * 0.78, 2.45, 0.95, -0.12, s * 0.22));
    plate(b, D, 0.42, 1.9, 0.3, 1.3, 1, 0, 1.95, 1.02); [1.5, 1.95, 2.4].forEach(y => box(b, L, 0.2, 0.18, 0.1, 0, y, 1.2)); both(s => vents(b, D, 0.7, 4, s * 0.7, 1.35, 0.95, 0.18));
    slab(b, D, 2.2, 1.9, 0.8, 0, 2.2, -1.1); both(s => cyl(b, S, 0.26, 0.34, 2.4, s * 0.7, 2.9, -1.35, -0.12, 0, 0, 10));
    // หัวตะเกียง
    const hd = grp(b, 0, 3.35, 0.1); cyl(hd, D, 0.55, 0.75, 0.4, 0, 0.1, 0, 0, 0, 0, 10); cyl(hd, L, 0.34, 0.34, 0.8, 0, 0.7, 0, 0, 0, 0, 10);
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; const k = grp(hd, 0, 0.7, 0, 0, a); slab(k, S, 0.17, 0.95, 0.2, 0, 0, 0.52, 0.04, 0, 0, 0.03); }
    cyl(hd, R, 0.5, 0.82, 0.38, 0, 1.3, 0, 0, 0, 0, 8); plate(hd, R, 0.8, 0.4, 0.65, 0.7, 0.4, 0, 1.2, 0.55, 0.3); plate(hd, A, 0.95, 0.4, 0.5, 1.15, 1, 0, 0.2, 0.5); cyl(hd, S, 0.03, 0.06, 1.3, 0.2, 2.0, -0.2, 0, 0, 0, 6);
    const lamp = grp(hd, 0, 0.7, 0); put(lamp, new T.CylinderGeometry(0.2, 1.5, 6.5, 20, 1, true), Be, 0, 0, 3.4, -Math.PI / 2);
    // ไหล่เป็นระเบียงหอ
    const arms = []; both(s => {
      const a = grp(b, s * 2.25, 2.75, 0, 0, 0, s * 0.13); arms.push(a);
      ball(a, D, 0.72, 0, 0, 0); cyl(a, R, 0.78, 1.12, 0.75, s * 0.15, 0.4, 0, 0, 0, -s * 0.2, 8); cyl(a, A, 1.18, 1.18, 0.2, s * 0.15, 0.05, 0, 0, 0, -s * 0.2, 8);
      cyl(a, S, 0.36, 0.33, 1.6, 0, -1.0, 0, 0, 0, 0, 10); plate(a, A, 0.9, 1.05, 0.95, 1.15, 1.1, s * 0.05, -0.95, 0); cyl(a, D, 0.46, 0.46, 1.05, 0, -1.9, 0, 0, 0, Math.PI / 2, 12);
      const f = grp(a, 0, -1.95, 0, -0.45); a.userData.f = f;
      plate(f, A, 1.15, 1.7, 1.2, 0.85, 0.85, 0, -1.05, 0); plate(f, R, 0.4, 1.4, 0.8, 0.9, 0.9, s * 0.62, -1.0, 0); piston(f, V(0, 0.1, -0.55), V(0, -1.7, -0.5), S, D);
      if (s < 0) { // ปืนแตรหมอก
        cyl(f, D, 0.5, 0.55, 0.8, 0, -2.1, 0, 0, 0, 0, 12); cyl(f, mat('#8a6a35', { m: 0.8, r: 0.35, two: true }), 0.42, 0.95, 1.0, 0, -2.8, 0, 0, 0, 0, 16).geometry = new T.CylinderGeometry(0.42, 0.98, 1.0, 18, 1, true); ring(f, S, 0.97, 0.08, 0, -3.3, 0, Math.PI / 2); cyl(f, L, 0.38, 0.38, 0.1, 0, -2.45, 0);
      } else { // สมอด้ามยาว
        fist(f, D, S, 0.9, s, 0, -2.2, 0); const an = grp(f, 0, -2.6, 0.1, 1.2);
        cyl(an, S, 0.13, 0.13, 6.4, 0, 0.9, 0, 0, 0, 0, 8); ring(an, S, 0.34, 0.1, 0, 4.4, 0); slab(an, D, 1.5, 0.28, 0.3, 0, 3.7, 0);
        put(an, new T.TorusGeometry(1.35, 0.2, 7, 18, Math.PI), S, 0, -0.95, 0, 0, 0, Math.PI); both(k => plate(an, D, 0.75, 1.0, 0.25, 0.1, 0.5, k * 1.35, -0.6, 0)); plate(an, S, 0.5, 0.9, 0.35, 1, 1, 0, -2.3, 0, 0, 0, Math.PI / 4);
      }
    });
    Object.assign(g.userData, { body: b, arms });
    return done(g, t => { b.position.y = 6.1 + Math.sin(t * 0.8) * 0.05; hd.rotation.y = Math.sin(t * 0.35) * 0.5; arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 0.8 + i) * 0.04; }); });
  }

  function khuean() { // กำแพงเขื่อน: ไหล่คอนกรีตกว้าง หัวจมในอก แขนใหญ่ถึงพื้น
    const g = new T.Group(), C = mat('#77756e', { r: 0.95, m: 0, flat: true }), C2 = mat('#55544f', { r: 1, m: 0, flat: true }), O = mat('#a34d14', { m: 0.4 }), S = STEEL(), D = DARK(), L = mat('#ff6a1f', { glow: 2.2 }), A = mat('#9fd4e6', { a: 0.4, r: 0.1 });
    both(s => leg(g, s, { x: 1.35, hip: 4.0, knee: 2.2, w: 1.35, A: C, B: O, S, D, out: 0.4 }));
    plate(g, D, 3.3, 1.1, 2.1, 1.1, 1, 0, 4.1, 0);
    const b = grp(g, 0, 4.5, 0);
    plate(b, C2, 3.4, 2.0, 2.4, 1.5, 1.25, 0, 0.9, 0.05); 
    for (let i = -3; i <= 3; i++) plate(b, i % 2 ? C2 : C, 0.92, 3.1, 1.1, 1.25, 0.7, i * 0.98, 2.6, 1.15 - Math.abs(i) * 0.2, -0.16, i * 0.09); // สันเขื่อนหน้าอก
    both(s => { slab(b, D, 0.95, 0.8, 0.4, s * 1.45, 2.75, 1.72, -0.16, s * 0.1); both(k => box(b, L, 0.7, 0.09, 0.12, s * 1.45, 2.75 + k * 0.17, 1.93, -0.16)); });
    [-0.98, 0, 0.98].forEach(x => { slab(b, D, 0.6, 0.5, 0.5, x, 1.1, 1.55); box(b, A, 0.45, 2.2, 0.1, x, 0.05, 1.75, -0.06); });
    plate(b, C, 6.6, 0.75, 2.9, 1.08, 0.9, 0, 4.2, -0.2); plate(b, C2, 4.8, 2.6, 1.6, 1.2, 0.8, 0, 2.9, -1.3);
    both(s => { cyl(b, O, 0.8, 0.8, 0.5, s * 1.4, 2.9, -2.3, Math.PI / 2, 0, 0, 10); vents(b, D, 1.2, 5, s * 1.4, 2.9, -2.6, 0.24); for (let i = 0; i < 3; i++) cyl(b, S, 0.14, 0.14, 1.1, s * (0.6 + i * 0.5), 4.9, -1.2, -0.2, 0, 0, 8); });
    const hd = grp(b, 0, 4.35, 0.95); plate(hd, C2, 1.5, 0.95, 1.3, 0.75, 0.7, 0, 0.35, 0); plate(hd, D, 1.15, 0.42, 0.4, 1, 1, 0, 0.35, 0.6); box(hd, L, 0.95, 0.1, 0.12, 0, 0.4, 0.8); plate(hd, O, 1.6, 0.25, 0.9, 0.8, 0.6, 0, 0.72, 0.4, 0.2);
    const arms = []; both(s => {
      const a = grp(b, s * 3.85, 3.3, 0, 0, 0, s * 0.16); arms.push(a);
      ball(a, D, 1.0, 0, 0, 0); plate(a, C, 2.0, 1.7, 2.3, 0.75, 0.8, s * 0.3, 0.55, 0, 0, 0, -s * 0.22); plate(a, O, 2.15, 0.3, 2.4, 0.98, 0.98, s * 0.2, -0.25, 0, 0, 0, -s * 0.22);
      cyl(a, S, 0.55, 0.5, 1.8, 0, -1.2, 0, 0, 0, 0, 10); plate(a, C2, 1.25, 1.1, 1.35, 1.1, 1.1, 0, -1.25, 0); cyl(a, D, 0.68, 0.68, 1.5, 0, -2.3, 0, 0, 0, Math.PI / 2, 12);
      const f = grp(a, 0, -2.3, 0, -0.35); plate(f, C, 1.75, 2.4, 1.8, 0.8, 0.8, 0, -1.4, 0); piston(f, V(-s * 0.7, 0.2, -0.8), V(-s * 0.7, -2.2, -0.8), S, D, 0.14);
      plate(f, S, 0.4, 3.6, 2.9, 0.85, 0.85, s * 1.15, -1.2, 0.1); [-1.1, -0.35, 0.4, 1.15].forEach(y => slab(f, D, 0.3, 0.24, 2.7, s * 1.42, -1.2 + y, 0.1, 0, 0, 0, 0.05)); both(k => box(f, O, 0.12, 3.2, 0.2, s * 1.42, -1.2, 0.1 + k * 0.85)); // บานประตูน้ำเป็นโล่
      fist(f, D, S, 1.65, s, 0, -3.0, 0.1);
    });
    Object.assign(g.userData, { body: b, arms });
    return done(g, t => { b.position.y = 4.5 + Math.sin(t * 0.7) * 0.06; b.rotation.y = Math.sin(t * 0.35) * 0.04; arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 0.7 + i * 2) * 0.05; }); });
  }

  function rang() { // หัวรถจักรศึก: อกเป็นลิ่มกวาดราง เตาไฟในท้อง
    const g = new T.Group(), A = mat('#1f3a30', { m: 0.5 }), K = mat('#2b2c2e', { m: 0.7, r: 0.4 }), R = mat('#7c1f18', { m: 0.4 }), B = mat('#8d6b33', { m: 0.85, r: 0.35 }), S = STEEL(), D = DARK(), F = mat('#ff5a12', { glow: 2.6 }), Y = mat('#ffe2a6', { glow: 2.6 }), P = mat('#8b8f96', { a: 0.22 });
    both(s => { const g0 = leg(g, s, { x: 1.1, hip: 5.0, knee: 2.8, w: 1.15, A, B: K, S, D, out: 0.35 }); both(k => { ring(g0, R, 0.42, 0.09, s * 2.2, 1.0, k * 0.62, 0, Math.PI / 2); cyl(g0, B, 0.13, 0.13, 0.2, s * 2.2, 1.0, k * 0.62, 0, 0, Math.PI / 2, 8); }); beam(g0, S, V(s * 2.3, 1.0, -0.62), V(s * 2.3, 1.0, 0.62), 0.07); });
    plate(g, K, 2.7, 1.0, 1.7, 1.1, 1, 0, 5.1, 0);
    const b = grp(g, 0, 5.5, 0);
    plate(b, K, 2.3, 1.6, 1.8, 1.2, 1.1, 0, 0.7, 0); slab(b, D, 1.5, 0.95, 0.3, 0, 0.75, 1.0); const fire = box(b, F, 1.25, 0.72, 0.1, 0, 0.75, 1.1); for (let i = -3; i <= 3; i++) box(b, D, 0.09, 0.85, 0.12, i * 0.19, 0.75, 1.2);
    plate(b, A, 3.0, 2.2, 2.3, 1.35, 1.15, 0, 2.5, 0);
    // ลิ่มหน้าอก
    both(s => { for (let i = 0; i < 6; i++) beam(b, i % 2 ? K : R, V(s * 0.08, 3.3 - i * 0.12, 2.25 - i * 0.04), V(s * (1.85 - i * 0.12), 2.95 - i * 0.33, 1.25), 0.13, 0.11, 5); });
    slab(b, B, 0.3, 1.5, 0.3, 0, 2.95, 2.25); plate(b, K, 4.0, 0.4, 2.5, 0.9, 0.8, 0, 3.75, 0);
    slab(b, K, 2.6, 2.4, 1.1, 0, 2.5, -1.6); both(s => { cyl(b, K, 0.42, 0.5, 2.8, s * 0.85, 4.4, -1.7, -0.14, 0, 0, 12); cyl(b, B, 0.6, 0.44, 0.35, s * 0.85, 5.75, -1.9, -0.14, 0, 0, 12); cyl(b, B, 0.3, 0.3, 2.0, s * 1.35, 2.5, -2.1, 0, 0, 0, 10); });
    const puff = [...Array(6)].map((_, i) => [ball(b, P, 0.6, 0, 6, -2, 1, 1, 1, 10), i]);
    const hd = grp(b, 0, 4.05, 0.45); plate(hd, A, 1.15, 0.95, 1.2, 0.8, 0.75, 0, 0.35, 0); plate(hd, K, 1.35, 0.3, 1.3, 0.8, 0.7, 0, 0.85, 0.1, 0.12); cyl(hd, D, 0.36, 0.36, 0.3, 0, 0.42, 0.6, Math.PI / 2, 0, 0, 14); cyl(hd, Y, 0.26, 0.26, 0.34, 0, 0.42, 0.63, Math.PI / 2, 0, 0, 14); plate(hd, K, 0.9, 0.4, 0.5, 1.2, 1, 0, -0.05, 0.5); vents(hd, D, 0.5, 3, 0, -0.05, 0.78, 0.13);
    const arms = [], wh = []; both(s => {
      const a = grp(b, s * 2.55, 3.0, 0, 0, 0, s * 0.12); arms.push(a); ball(a, D, 0.85, 0, 0, 0); plate(a, A, 1.5, 1.15, 1.8, 0.75, 0.8, s * 0.2, 0.6, 0, 0, 0, -s * 0.2);
      const w = grp(a, s * 0.95, -0.05, 0); wh.push(w); ring(w, R, 0.85, 0.13, 0, 0, 0, 0, Math.PI / 2); ring(w, S, 0.95, 0.07, 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) { const k = grp(w, 0, 0, 0, i * 0.785); box(k, R, 0.12, 1.7, 0.13); } cyl(w, B, 0.22, 0.22, 0.35, 0, 0, 0, 0, 0, Math.PI / 2, 10);
      cyl(a, S, 0.42, 0.4, 1.7, 0, -1.1, 0, 0, 0, 0, 10); plate(a, K, 0.95, 1.1, 1.05, 1.1, 1.1, 0, -1.15, 0); cyl(a, D, 0.55, 0.55, 1.2, 0, -2.05, 0, 0, 0, Math.PI / 2, 12);
      const f = grp(a, 0, -2.05, 0, -0.85); plate(f, A, 1.35, 1.8, 1.4, 0.9, 0.9, 0, -1.1, 0); [0.4, 1.7].forEach(y => ring(f, B, 0.72, 0.09, 0, -y, 0, Math.PI / 2)); both(k => cyl(f, B, 0.16, 0.16, 1.7, k * 0.72, -1.1, 0.35, 0, 0, 0, 8));
      const q = grp(f); cyl(q, S, 0.4, 0.4, 1.2, 0, -2.3, 0, 0, 0, 0, 12); cyl(q, K, 0.72, 1.05, 0.55, 0, -2.95, 0, 0, 0, 0, 12); cyl(q, R, 1.05, 1.05, 0.25, 0, -3.3, 0, 0, 0, 0, 12); cyl(q, S, 0.85, 0.8, 0.15, 0, -3.48, 0, 0, 0, 0, 12); a.userData.q = q;
    });
    Object.assign(g.userData, { body: b, arms });
    return done(g, t => {
      b.position.y = 5.5 + Math.sin(t * 1.1) * 0.06; wh.forEach(w => { w.rotation.x = t * 0.5; }); arms.forEach((a, i) => { a.userData.q.position.y = Math.max(0, Math.sin(t * 1.1 + i * Math.PI)) * 0.5; });
      fire.material.emissiveIntensity = 2.3 + Math.sin(t * 9) * 0.3 + Math.sin(t * 23) * 0.2;
      puff.forEach(([p, i]) => { const k = (t * 0.22 + i / 6) % 1; p.position.set((i % 2 ? 0.85 : -0.85) + Math.sin(i + t * 0.5) * 0.2 * k, 6.0 + k * 3, -1.95 - k * 1.6); p.scale.setScalar(0.4 + k * 1.7); });
    });
  }

  function panchan() { // นักล่าปั้นจั่น: ผอมสูง แขนบูมยาวถึงพื้น
    const g = new T.Group(), A = mat('#a87a12', { m: 0.45 }), K = mat('#24262a', { m: 0.6 }), S = STEEL(), D = DARK(), E = mat('#e9f6ff', { glow: 2.2 }), R = mat('#ff3018', { glow: 2 }), C = mat('#5f5d58', { r: 1, m: 0, flat: true });
    const root = g; both(s => { const g = limb(root, 6.0);
      const x = s * 1.7; [-0.8, 0, 0.8].forEach(a => { const k = grp(g, x, 0.25, 0, 0, a * 0.8); plate(k, K, 0.42, 0.4, 1.7, 0.8, 0.9, 0, 0, 0.95); }); plate(g, K, 0.45, 0.4, 1.3, 0.8, 0.9, x, 0.25, -0.8);
      lattice(g, A, V(x, 0.5, 0), V(s * 1.55, 3.1, -1.0), 0.6, 4, 0.06); beam(g, S, V(x, 0.4, 0), V(s * 1.55, 3.1, -1.0), 0.17); ball(g, D, 0.5, s * 1.55, 3.1, -1.0);
      const th = grp(g, s * 1.3, 4.6, -0.25, 0.46); plate(th, A, 0.95, 2.9, 1.1, 1.3, 1.25, 0, 0, 0); plate(th, K, 0.5, 2.0, 0.3, 1.2, 1, 0, 0, 0.65); piston(g, V(s * 1.55, 1.4, -0.75), V(s * 1.2, 4.9, -1.1), S, D, 0.13); ball(g, D, 0.68, s * 1.05, 6.0, 0.35);
    });
    plate(g, K, 2.0, 0.9, 1.4, 1.1, 1, 0, 6.1, 0.3); cyl(g, S, 0.95, 0.95, 0.3, 0, 6.65, 0.2, 0, 0, 0, 16);
    const b = grp(g, 0, 6.8, 0.2);
    plate(b, K, 1.5, 1.2, 1.2, 1.3, 1.1, 0, 0.5, 0); plate(b, A, 2.2, 2.0, 1.8, 1.35, 1.1, 0, 1.95, 0.1, 0.12); for (let i = 0; i < 5; i++) box(b, K, 0.22, 0.95, 0.1, -1.0 + i * 0.5, 1.75, 1.12, 0.12, 0, 0.6); both(s => vents(b, D, 0.7, 4, s * 0.75, 2.6, 1.15, 0.17, 0.12));
    lattice(b, A, V(0, 1.6, -1.0), V(0, 5.6, -1.7), 0.75, 5, 0.07); ball(b, R, 0.15, 0, 5.8, -1.72); plate(b, C, 2.3, 1.3, 1.0, 0.9, 0.9, 0, 1.4, -1.8);
    const hd = grp(b, 0, 3.15, 0.75); plate(hd, K, 0.95, 0.9, 1.2, 0.75, 0.8, 0, 0.2, 0); plate(hd, A, 1.1, 0.25, 1.3, 0.8, 0.7, 0, 0.7, 0.1, 0.1); both(s => { cyl(hd, D, 0.2, 0.2, 0.2, s * 0.25, 0.28, 0.6, Math.PI / 2, 0, 0, 10); cyl(hd, E, 0.13, 0.13, 0.24, s * 0.25, 0.28, 0.62, Math.PI / 2, 0, 0, 10); }); [-0.3, 0, 0.3].forEach(x => box(hd, S, 0.06, 0.4, 0.1, x, -0.1, 0.62));
    // แขนขวา: บูมกับกรงเล็บเก็บเศษเหล็ก
    const bm = grp(b, -2.0, 2.6, 0, 0, 0, -0.12); ball(bm, D, 0.75, 0, 0, 0); plate(bm, A, 1.35, 0.9, 1.5, 0.8, 0.8, -0.15, 0.5, 0, 0, 0, 0.2);
    lattice(bm, A, V(0, -0.4, 0), V(-0.9, -3.3, -0.7), 0.75, 5, 0.065); beam(bm, S, V(0, 0, 0), V(-0.9, -3.3, -0.7), 0.16); ball(bm, D, 0.5, -0.9, -3.3, -0.7); lattice(bm, A, V(-0.9, -3.5, -0.6), V(-0.9, -5.6, 1.6), 0.65, 4, 0.065); piston(bm, V(-0.2, -1.2, 0.5), V(-0.9, -4.3, 0.6), S, D, 0.12);
    const cl = [], cw = grp(bm, -0.9, -5.8, 1.8, -0.75); cyl(cw, D, 0.5, 0.6, 0.6, 0, 0, 0, 0, 0, 0, 10); for (let i = 0; i < 4; i++) { const h = grp(cw, 0, 0, 0, 0, i * 1.571), j = grp(h, 0, -0.2, 0.4); taper(j, S, [V(0, 0, 0), V(0, -0.5, 0.65), V(0, -1.3, 0.6), V(0, -1.9, -0.1)], 0.27, 0.05, 12, 5); cl.push(j); }
    // แขนซ้าย: ลูกตุ้มเหล็กหนาม
    const la = grp(b, 2.0, 2.6, 0, 0, 0, 0.16); ball(la, D, 0.7, 0, 0, 0); plate(la, A, 1.3, 0.9, 1.45, 0.8, 0.8, 0.15, 0.5, 0, 0, 0, -0.2); cyl(la, S, 0.3, 0.28, 2.2, 0, -1.3, 0, 0, 0, 0, 10); plate(la, A, 0.75, 1.3, 0.8, 1.15, 1.1, 0, -1.3, 0); ball(la, D, 0.45, 0, -2.5, 0);
    const lf = grp(la, 0, -2.5, 0, -0.9); plate(lf, K, 0.95, 1.9, 1.0, 0.8, 0.8, 0, -1.1, 0); fist(lf, D, S, 1, 1, 0, -2.3, 0);
    const sw = grp(la, 0, -4.0, 1.85); for (let i = 0; i < 6; i++) ring(sw, S, 0.17, 0.055, 0, -0.25 - i * 0.27, 0, 0, i % 2 ? 1.57 : 0); ball(sw, K, 0.95, 0, -2.6, 0, 1, 1, 1, 14); [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0.3], [-0.7, 0.6, -0.4]].forEach(d => { const v = V(...d).normalize(), c = put(sw, new T.ConeGeometry(0.2, 0.55, 6), S); c.position.set(0, -2.6, 0).addScaledVector(v, 1.1); c.quaternion.setFromUnitVectors(V(0, 1, 0), v); });
    Object.assign(g.userData, { body: b, arms: [bm, la] });
    return done(g, t => { b.rotation.y = Math.sin(t * 0.4) * 0.1; hd.rotation.y = Math.sin(t * 0.6) * 0.35; bm.rotation.x = Math.sin(t * 0.7) * 0.05; sw.rotation.z = Math.sin(t * 1.3) * 0.16; cl.forEach(j => { j.rotation.x = -0.12 + Math.sin(t * 0.9) * 0.14; }); });
  }

  function saichon() { // เรือหางยาว: ตัวเพรียวโน้มหน้า หัวเรือพาดหลัง หางเป็นเพลาใบพัด
    const g = new T.Group(), A = mat('#17645f', { m: 0.45 }), Wd = mat('#5b3a22', { r: 0.75, m: 0.05 }), B = mat('#a67c36', { m: 0.85, r: 0.33 }), S = STEEL(), D = DARK(), L = mat('#6ff0d0', { glow: 2.2 }), Cl = ['#c9a23a', '#b8b2a2', '#2e7d6b'].map(c => mat(c, { r: 0.95, m: 0 }));
    both(s => leg(g, s, { x: 0.85, hip: 5.3, knee: 3.0, w: 0.82, A, B, S, D, out: 0.5 }));
    plate(g, D, 1.9, 0.8, 1.3, 1.1, 1, 0, 5.4, 0);
    const b = grp(g, 0, 5.7, 0, 0.2);
    cyl(b, D, 0.6, 0.72, 1.0, 0, 0.4, 0, 0, 0, 0, 12); [0.2, 0.5, 0.8].forEach(y => ring(b, B, 0.68, 0.06, 0, y, 0, Math.PI / 2));
    // อกเป็นท้องเรือไม้ซ้อนแผ่น
    plate(b, A, 1.7, 2.1, 1.5, 1.7, 1.15, 0, 1.9, 0); 
    // กาบเรือสองข้างเปิดออกเหมือนบานประตู เผยตะเกียงทรงกระดูกงูที่ยิงลำแสงเป็นแผ่นตั้ง
    const doors = []; both(s => { const q = grp(b, s * 1.3, 0, 0.62); doors.push([q, s]); for (let i = 0; i < 5; i++) beam(q, i % 2 ? Wd : B, V(-s * 1.3, 0.95 + i * 0.38, 0.5 + i * 0.05), V(s * (0.85 + i * 0.14 - 1.3), 1.25 + i * 0.4, 0), 0.15, 0.11, 6); });
    const slit = box(b, L, 0.14, 1.3, 0.1, 0, 1.8, 1.4), ray = grp(b, 0, 1.8, 1.45, -0.2);
    const r1 = box(ray, mat('#eafff8', { a: 0.95, glow: 3 }), 0.16, 1.15, 34, 0, 0, 17), r2 = box(ray, mat('#4fe8c4', { a: 0.3, glow: 2 }), 0.55, 1.6, 34, 0, 0, 17); ray.scale.set(1, 1, 0.001); ray.visible = false;
    let now = 0, shot = -9; g.userData.fire = () => { if (now - shot > 3.2) shot = now; };
    // หัวเรือโค้งสูงพาดหลัง ผูกผ้าสามสี
    taper(b, Wd, [V(0, 0.6, -1.0), V(0, 2.4, -1.35), V(0, 4.6, -1.0), V(0, 6.4, 0.2)], 0.62, 0.16, 26, 6); Cl.forEach((m, i) => { ring(b, m, 0.42 - i * 0.03, 0.12, 0, 4.35 + i * 0.27, -1.03 + i * 0.12, Math.PI / 2 + 0.3); both(k => taper(b, m, [V(k * 0.2, 4.4 + i * 0.25, -0.75), V(k * (0.45 + i * 0.1), 3.7, -0.75), V(k * (0.4 + i * 0.2), 2.9 - i * 0.2, -1.1)], 0.13, 0.05, 10, 4)); });
    // หัวแบน กว้าง มีหลังคาเรือและช่องตาแนวตั้งสามช่อง
    const hd = grp(b, 0, 3.15, 0.55, -0.15); plate(hd, D, 1.0, 0.75, 1.0, 0.85, 0.8, 0, 0.25, 0); [-0.27, 0, 0.27].forEach(x => box(hd, L, 0.09, 0.42, 0.1, x, 0.25, 0.5)); for (let i = -2; i <= 2; i++) slab(hd, i % 2 ? B : A, 0.4, 0.13, 1.7, i * 0.36, 0.86 - i * i * 0.07, 0.1, 0, 0, -i * 0.2, 0.04);
    // เครื่องยนต์กับหางใบพัด
    const en = grp(b, 0, 1.2, -1.5); slab(en, D, 1.4, 1.1, 1.0, 0, 0, 0); both(s => { [0, 1, 2].forEach(i => cyl(en, S, 0.12, 0.12, 0.7, s * 0.78, 0.25 - i * 0.28, -0.1, 0, 0, Math.PI / 2, 8)); cyl(en, B, 0.13, 0.17, 1.3, s * 0.45, 0.9, -0.2, -0.3, 0, 0, 8); });
    const tl = grp(en, 0, -0.1, -0.5), j2 = grp(tl, 0, -0.9, -2.6), j3 = grp(j2, 0, -0.1, -2.7); ball(tl, D, 0.45, 0, 0, 0); beam(tl, S, V(0, 0, 0), V(0, -0.9, -2.6), 0.2); beam(tl, B, V(0, -0.3, -0.8), V(0, -0.75, -2.1), 0.3, 0.27, 8); ball(j2, D, 0.36, 0, 0, 0); beam(j2, S, V(0, 0, 0), V(0, -0.1, -2.7), 0.16); beam(j2, A, V(0, 0, -0.6), V(0, -0.05, -2.0), 0.26, 0.22, 8); ball(j3, D, 0.3, 0, 0, 0); beam(j3, S, V(0, 0, 0), V(0, 0.5, -2.2), 0.13);
    const pr = grp(j3, 0, 0.5, -2.25, 0.22); cyl(pr, B, 0.2, 0.28, 0.5, 0, 0, 0, Math.PI / 2, 0, 0, 10); for (let i = 0; i < 3; i++) { const k = grp(pr, 0, 0, 0, 0, 0, i * 2.094); plate(k, B, 0.5, 1.35, 0.12, 1.5, 0.6, 0, 0.8, 0, 0, 0.55, 0, 0.04); }
    // แขนเพรียว ถือใบพายคมคู่
    const arms = []; both(s => {
      const a = grp(b, s * 1.75, 2.6, 0, -0.1, 0, s * 0.2); arms.push(a); ball(a, D, 0.55, 0, 0, 0); for (let i = 0; i < 3; i++) plate(a, i % 2 ? B : A, 1.15 - i * 0.12, 0.3, 1.35 - i * 0.12, 0.8, 0.85, s * (0.12 + i * 0.05), 0.5 - i * 0.3, 0, 0, 0, -s * 0.3);
      cyl(a, S, 0.27, 0.25, 1.7, 0, -1.0, 0, 0, 0, 0, 10); plate(a, A, 0.62, 1.0, 0.7, 1.2, 1.1, 0, -1.05, 0); cyl(a, D, 0.36, 0.36, 0.85, 0, -1.9, 0, 0, 0, Math.PI / 2, 12);
      const f = grp(a, 0, -1.9, 0, -0.95); plate(f, A, 0.75, 1.5, 0.85, 0.85, 0.85, 0, -0.95, 0); plate(f, B, 0.3, 1.2, 0.5, 0.8, 0.8, s * 0.42, -0.95, 0); fist(f, D, S, 0.72, s, 0, -1.95, 0);
      const p = grp(f, 0, -2.25, 0.05, 1.35); cyl(p, Wd, 0.1, 0.1, 3.6, 0, 0.5, 0, 0, 0, 0, 8); plate(p, S, 0.75, 2.3, 0.14, 0.45, 1, 0, -2.2, 0, Math.PI, 0, 0, 0.05); plate(p, B, 0.3, 1.5, 0.2, 0.6, 1, 0, -1.9, 0, 0, 0, 0, 0.04);
    });
    Object.assign(g.userData, { body: b, arms });
    return done(g, t => {
      now = t; const k = t - shot, sm = T.MathUtils.smoothstep, open = sm(k, 0, 0.6) * (1 - sm(k, 2.5, 3.1)), on = sm(k, 0.75, 0.9) * (1 - sm(k, 2.2, 2.45));
      doors.forEach(([q, s]) => { q.rotation.y = s * open * 1.5; }); slit.scale.set(1 + open * 2.2, 1, 1); ray.visible = on > 0.01; ray.scale.set(Math.max(on, 0.001) * (1 + Math.sin(t * 40) * 0.12), Math.max(on, 0.001), Math.max(sm(k, 0.75, 1.0) * (ray.visible ? 1 : 0), 0.001));
      b.rotation.x = 0.2 - open * 0.14; ray.rotation.x = -b.rotation.x;
      b.position.y = 5.7 + Math.sin(t * 1.5) * 0.07; hd.rotation.y = Math.sin(t * 0.7) * 0.3; pr.rotation.z = t * 7;
      tl.rotation.y = Math.sin(t * 1.2) * 0.28; j2.rotation.y = Math.sin(t * 1.2 - 0.8) * 0.4; j3.rotation.y = Math.sin(t * 1.2 - 1.6) * 0.5; arms.forEach((a, i) => { a.rotation.x = -0.1 + Math.sin(t * 1.5 + i * Math.PI) * 0.1; });
    });
  }

  function thawan() { // ประตูเมืองโบราณลุกขึ้นยืน: อกเป็นบานประตู ไหล่เป็นใบเสมา หัวเป็นซุ้มยอด
    const g = new T.Group(), C = mat('#4a4c50', { r: 0.95, m: 0, flat: true }), C2 = mat('#303236', { r: 1, m: 0, flat: true }), B = mat('#b08a35', { m: 0.85, r: 0.32 }), W = mat('#4a1f1a', { r: 0.7, m: 0.1 }), S = STEEL(), D = DARK(), L = mat('#ffdf8c', { glow: 2.4 }), Fl = mat('#6b2438', { r: 0.95, m: 0, two: true });
    const root = g; both(s => { const g = limb(root, 5.4); // ขาเป็นเสาหินบนฐานบัวซ้อนชั้น
      const x = s * 1.5; [[2.1, 0.35, 0.18], [1.75, 0.3, 0.5], [1.45, 0.3, 0.8]].forEach(([w, q, y], i) => slab(g, i === 1 ? B : C2, w, q, w * 1.25, x, y, 0.2, 0, 0, 0, 0.07));
      cyl(g, D, 0.5, 0.5, 2.4, x, 2.0, 0); plate(g, C, 1.3, 2.0, 1.4, 1.2, 1.15, x, 2.0, 0.05); [-0.36, 0, 0.36].forEach(k => slab(g, C2, 0.2, 1.7, 0.2, x + k, 2.0, 0.85, -0.06, 0, 0, 0.04)); slab(g, B, 1.65, 0.22, 1.75, x, 3.08, 0.05, 0, 0, 0, 0.05);
      cyl(g, D, 0.6, 0.6, 1.6, s * 1.42, 3.4, 0.05, 0, 0, Math.PI / 2, 12); plate(g, B, 0.95, 0.95, 0.4, 0.35, 0.7, s * 1.42, 3.6, 0.75, -0.12);
      cyl(g, S, 0.5, 0.45, 1.9, s * 1.3, 4.4, 0); plate(g, C, 1.35, 1.6, 1.45, 1.15, 1.1, s * 1.35, 4.5, 0.02); ball(g, D, 0.7, s * 1.2, 5.4, 0);
    });
    plate(g, D, 2.9, 1.0, 1.7, 1.1, 1, 0, 5.5, 0);
    const b = grp(g, 0, 5.9, 0);
    // ชายเกราะซ้อนสามชั้นเหมือนหลังคาซุ้ม
    [0, 1, 2].forEach(i => { plate(b, i % 2 ? B : C2, 1.0 - i * 0.12, 0.85, 0.22, 1.25, 1, 0, -0.25 - i * 0.55, 1.1 - i * 0.05, -0.16); both(s => plate(b, i % 2 ? B : C, 1.15, 0.8, 0.25, 0.8, 1, s * 1.45, -0.2 - i * 0.5, 0.75 + i * 0.05, -0.2, s * 0.55)); });
    cyl(b, D, 1.0, 1.15, 0.9, 0, 0.45, 0, 0, 0, 0, 12); [0.2, 0.5, 0.8].forEach(y => slab(b, B, 2.4, 0.14, 1.9, 0, y, 0, 0, 0, 0, 0.04));
    plate(b, C, 3.0, 2.9, 2.0, 1.45, 1.15, 0, 2.35, -0.1);
    // บานประตูไม้หุ้มทอง แง้มเห็นแสงข้างใน
    slab(b, C2, 3.3, 2.7, 0.4, 0, 2.35, 1.0, 0, 0, 0, 0.08); box(b, L, 0.9, 2.1, 0.1, 0, 2.3, 1.2); slab(b, B, 3.1, 0.3, 0.55, 0, 3.6, 1.15, 0, 0, 0, 0.06);
    const doors = []; both(s => { const q = grp(b, s * 1.4, 2.3, 1.32); doors.push([q, s]); slab(q, W, 1.36, 2.3, 0.2, -s * 0.69, 0, 0, 0, 0, 0, 0.05); [-0.85, 0, 0.85].forEach(y => { slab(q, B, 1.36, 0.16, 0.26, -s * 0.69, y, 0, 0, 0, 0, 0.03); }); [-0.42, 0.42].forEach(y => [0.3, 0.7, 1.1].forEach(x => put(q, new T.ConeGeometry(0.11, 0.2, 6), B, -s * x, y, 0.17, Math.PI / 2))); });
    // หลังมีหอรบคู่กับธง
    slab(b, C2, 3.0, 2.8, 0.9, 0, 2.4, -1.4); both(s => { plate(b, C, 1.0, 3.4, 1.0, 0.85, 0.85, s * 1.25, 3.5, -1.75); slab(b, B, 1.15, 0.18, 1.15, s * 1.25, 5.2, -1.75, 0, 0, 0, 0.04); [-1, 1].forEach(k => slab(b, C2, 0.32, 0.45, 0.95, s * 1.25 + k * 0.33, 5.5, -1.75, 0, 0, 0, 0.05)); cyl(b, S, 0.04, 0.05, 2.2, s * 1.25, 6.4, -1.75, 0, 0, 0, 6); });
    const flags = [-1, 1].map(s => { const f = grp(b, s * 1.25, 7.0, -1.75); const q = put(f, new T.PlaneGeometry(1.5, 0.75, 8, 1), Fl, 0.75, 0, 0); return [f, q]; });
    // หัวเป็นซุ้มประตูยอดซ้อน ช่องหน้าคือประตูโค้ง
    const hd = grp(b, 0, 4.15, 0.35); slab(hd, C2, 1.35, 0.3, 1.2, 0, 0, 0, 0, 0, 0, 0.05); both(s => slab(hd, C, 0.34, 1.05, 1.05, s * 0.45, 0.6, 0, 0, 0, 0, 0.06)); slab(hd, C2, 0.7, 1.0, 0.7, 0, 0.6, -0.15, 0, 0, 0, 0.05);
    box(hd, L, 0.4, 0.5, 0.06, 0, 0.45, 0.24); cyl(hd, L, 0.2, 0.2, 0.06, 0, 0.7, 0.24, Math.PI / 2, 0, 0, 14); slab(hd, B, 0.09, 0.95, 0.12, 0, 0.55, 0.34, 0, 0, 0, 0.02);
    [[1.55, 0.2, 1.2], [1.2, 0.22, 1.5], [0.86, 0.22, 1.8], [0.54, 0.22, 2.08]].forEach(([w, q, y], i) => { plate(hd, i % 2 ? B : C, w, q, w * 0.9, 0.72, 0.72, 0, y, 0, 0, 0, 0, 0.05); if (i < 3) both(x => both(z => put(hd, new T.ConeGeometry(0.07, 0.3, 4), B, x * w * 0.45, y + 0.12, z * w * 0.4))); }); put(hd, new T.ConeGeometry(0.17, 1.1, 8), B, 0, 2.7, 0);
    // ไหล่ใบเสมา แขนหิน
    const arms = []; both(s => {
      const a = grp(b, s * 2.95, 3.1, 0, 0, 0, s * 0.14); arms.push(a); ball(a, D, 0.95, 0, 0, 0);
      const q = grp(a, s * 0.3, 0.45, 0, 0, 0, -s * 0.16); plate(q, C, 1.9, 1.2, 2.2, 1.1, 1.08, 0, 0, 0); slab(q, B, 2.2, 0.2, 2.5, 0, 0.62, 0, 0, 0, 0, 0.05); [-0.85, 0, 0.85].forEach(z => both(k => { const m = plate(q, C2, 0.5, 0.75, 0.5, 0.45, 0.6, k * 0.72, 1.05, z); m.castShadow = true; })); slab(q, B, 0.14, 0.8, 1.4, s * 1.05, 0, 0, 0, 0, 0, 0.04);
      cyl(a, S, 0.48, 0.44, 1.8, 0, -1.2, 0, 0, 0, 0, 10); plate(a, C, 1.15, 1.2, 1.25, 1.15, 1.1, 0, -1.25, 0); cyl(a, D, 0.6, 0.6, 1.35, 0, -2.25, 0, 0, 0, Math.PI / 2, 12);
      const f = grp(a, 0, -2.25, 0, s < 0 ? -0.9 : -0.3); a.userData.f = f; plate(f, C, 1.35, 1.9, 1.4, 0.85, 0.85, 0, -1.2, 0); [0, 1, 2].forEach(i => plate(f, i % 2 ? C2 : B, 0.25, 0.75, 1.3 - i * 0.12, 1.1, 1.1, s * 0.78, -0.55 - i * 0.55, 0, 0, 0, -s * 0.12)); fist(f, D, S, 1.25, s, 0, -2.45, 0);
      if (s < 0) { // กระบองยักษ์แปดเหลี่ยม
        const p = grp(f, 0, -3.0, 0.1, 1.5); cyl(p, W, 0.17, 0.2, 3.4, 0, -0.2, 0, 0, 0, 0, 8); ball(p, B, 0.32, 0, -2.0, 0, 1, 1, 1, 8); cyl(p, C2, 0.75, 0.4, 3.6, 0, 3.1, 0, 0, 0, 0, 8); [1.5, 2.6, 3.7, 4.8].forEach((y, i) => cyl(p, B, 0.55 + i * 0.1, 0.52 + i * 0.1, 0.24, 0, y, 0, 0, 0, 0, 8)); [2.05, 3.15, 4.25].forEach((y, k) => { for (let i = 0; i < 6; i++) { const e = grp(p, 0, y, 0, 0, i * 1.047 + k * 0.5); put(e, new T.ConeGeometry(0.15, 0.4, 5), B, 0, 0, 0.62 + k * 0.1, Math.PI / 2); } }); put(p, new T.ConeGeometry(0.55, 0.9, 8), B, 0, 5.35, 0);
      }
    });
    Object.assign(g.userData, { body: b, arms });
    return done(g, t => {
      b.position.y = 5.9 + Math.sin(t * 0.7) * 0.06; hd.rotation.y = Math.sin(t * 0.4) * 0.22; const o = 0.12 + Math.max(0, Math.sin(t * 0.5)) * 0.5; doors.forEach(([q, s]) => { q.rotation.y = s * o; });
      arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 0.7 + i * 2) * 0.05; });
      flags.forEach(([f, q], n) => { const p = q.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.75; p.setZ(i, Math.sin(x * 3 - t * 5 + n) * 0.13 * x); } p.needsUpdate = true; f.rotation.y = -0.5 + Math.sin(t * 0.6) * 0.15; });
    });
  }

  // ---------- สัตว์ประหลาด ----------
  const claws = (p, m, x, y, z, k, n = 3) => { for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.5; taper(p, m, [V(x + Math.sin(a) * 0.5 * k, y + 0.25 * k, z + Math.cos(a) * 0.5 * k), V(x + Math.sin(a) * 1.0 * k, y + 0.35 * k, z + Math.cos(a) * 1.0 * k), V(x + Math.sin(a) * 1.4 * k, y - 0.05, z + Math.cos(a) * 1.45 * k)], 0.24 * k, 0.03, 8, 6); } };
  const fangs = (p, m, n, w, d, y, z, h, dir) => { for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.5, l = h * (0.65 + 0.5 * ((i * 7) % 5) / 5); put(p, new T.ConeGeometry(0.11 + h * 0.07, l, 5), m, Math.sin(a) * w, y + dir * l * 0.4, z + Math.cos(a) * d, dir < 0 ? Math.PI : 0); } };

  function hinngok() { // อสูรถ้ำ: ขาหน้าใหญ่ หลังเป็นผลึกอำพันแตกคม
    const g = new T.Group(), H = mat('#3c3732', { skin: 1 }), H2 = mat('#23201e', { skin: 1 }), Un = mat('#6b5a4c', { skin: 1 }), X = mat('#c26a12', { flat: true, r: 0.12, glow: 0.55 }), N = mat('#b9ab8e', { r: 0.5 }), I = mat('#2a0c08', { r: 0.25 }), E = mat('#ffc23a', { glow: 3 });
    const root = g; both(s => { const g = limb(root, 5.0);
      taper(g, H, [V(s * 1.7, 5.6, 1.6), V(s * 3.2, 5.0, 2.0), V(s * 3.6, 2.9, 1.6), V(s * 3.2, 0.7, 2.4)], 1.45, 0.85, 20, 12); ball(g, H2, 1.05, s * 3.2, 0.55, 2.6, 1.1, 0.6, 1.2); claws(g, N, s * 3.2, 0.2, 2.8, 1.15, 4);
      taper(g, H, [V(s * 1.3, 3.8, -3.0), V(s * 2.5, 3.4, -2.8), V(s * 2.5, 1.7, -3.5), V(s * 2.3, 0.5, -2.8)], 1.15, 0.6, 18, 10); ball(g, H2, 0.75, s * 2.3, 0.4, -2.6, 1.1, 0.6, 1.2); claws(g, N, s * 2.3, 0.15, -2.5, 0.8);
      for (let i = 0; i < 3; i++) put(g, new T.ConeGeometry(0.3, 1.2 - i * 0.2, 5), X, s * (3.9 - i * 0.05), 4.6 - i * 0.9, 1.7, 0, 0, -s * 1.2);
    });
    const b = grp(g, 0, 0, 0); ball(b, H, 2.5, 0, 5.2, 1.0, 1.05, 0.92, 1.1, 26); ball(b, H, 2.1, 0, 4.4, -1.8, 1, 0.9, 1.2, 24); ball(b, Un, 2.0, 0, 3.7, 0.2, 0.95, 0.75, 1.6, 22);
    let q = 3; const rn = () => (q = q * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) { const z = 2.2 - i * 0.2, x = (rn() - 0.5) * 2.9, h = (1.2 + rn() * 2.3) * (1 - Math.abs(x) * 0.22) * (i > 19 ? 0.6 : 1), y = 7.3 - Math.abs(x) * 0.42 - Math.max(0, 0.6 - z) * 0.35, c = grp(b, x, y, z, -0.35 - rn() * 0.4, 0, -x * 0.38); put(c, new T.ConeGeometry(0.28 + h * 0.09, h, 5), i % 4 ? X : H2, 0, h * 0.35, 0, 0, i); }
    const hd = grp(b, 0, 4.9, 3.4); taper(hd, H, [V(0, 0.2, -1.2), V(0, 0.2, 0), V(0, 0.1, 1.0)], 1.7, 1.25, 10, 12);
    ball(hd, H, 1.35, 0, 0.45, 1.2, 1.1, 0.72, 1.35, 22); plate(hd, H2, 2.3, 0.5, 1.7, 0.7, 0.6, 0, 1.2, 1.2, 0.15); ball(hd, I, 1.0, 0, -0.1, 1.5, 1.05, 0.5, 1.2);
    fangs(hd, N, 13, 1.25, 1.45, 0.1, 1.35, 0.75, -1); const jaw = grp(hd, 0, -0.35, 0.4); ball(jaw, H2, 1.25, 0, -0.45, 1.0, 1.1, 0.42, 1.4, 20); fangs(jaw, N, 11, 1.15, 1.35, -0.2, 1.0, 0.85, 1); taper(jaw, mat('#6d1f1a', { r: 0.3 }), [V(0, -0.1, 0.2), V(0, 0, 1.2), V(0.2, -0.05, 2.0)], 0.4, 0.15, 10, 8);
    both(s => { [[0.95, 0.95, 2.35, 0.25], [1.32, 0.72, 1.8, 0.17], [1.48, 0.5, 1.25, 0.12]].forEach(([x, y, z, r]) => ball(hd, E, r, s * x, y, z, 1, 0.7, 1, 8)); taper(hd, N, [V(s * 1.1, 0.9, 0.4), V(s * 2.0, 1.5, 0.3), V(s * 2.3, 2.0, 1.5), V(s * 1.9, 1.9, 2.7)], 0.42, 0.05, 16, 7); });
    const tl = grp(b, 0, 4.2, -3.6); taper(tl, H, [V(0, 0, 0.6), V(0.3, -0.9, -1.4), V(1.2, -1.9, -3.0), V(2.6, -1.6, -3.9)], 1.35, 0.3, 24, 10); for (let i = 0; i < 5; i++) put(tl, new T.ConeGeometry(0.3, 1.3, 5), X, 2.4 + (i - 2) * 0.22, -1.4 + (i % 2) * 0.3, -3.8, -1 + i * 0.4, 0, i - 2.6);
    g.userData.body = b;
    return done(g, t => { b.position.y = Math.sin(t * 0.9) * 0.1; jaw.rotation.x = 0.2 + Math.sin(t * 0.9) * 0.14; hd.rotation.y = Math.sin(t * 0.45) * 0.16; tl.rotation.y = Math.sin(t * 0.7) * 0.2; });
  }

  function kabphrai() { // ซากไม้ผีสิง: ซี่โครงกลวง มีสปอร์เรืองข้างใน หัวเป็นหมวกเห็ด
    const g = new T.Group(), W = mat('#3b2f25', { skin: 1 }), W2 = mat('#1f1914', { skin: 1 }), M = mat('#5c6b34', { skin: 1 }), Cp = mat('#6e2430', { skin: 1 }), Gi = mat('#a79377', { r: 0.9, two: true }), Sp = mat('#b8ff5a', { glow: 2.2 }), N = mat('#c8b893');
    const root = g; both(s => { const g = limb(root, 5.0); taper(g, W, [V(s * 0.8, 5.2, 0), V(s * 1.9, 4.2, 0.7), V(s * 1.7, 2.2, -0.2), V(s * 1.9, 0.3, 0.3)], 1.0, 0.7, 20, 9); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, x = Math.cos(a), z = Math.sin(a); taper(g, W2, [V(s * 1.9, 1.2, 0.2), V(s * 1.9 + x * 0.9, 0.6, 0.3 + z * 0.9), V(s * 1.9 + x * 1.7, 0.12, 0.3 + z * 1.7), V(s * 1.9 + x * 2.2 + z * 0.4, 0.05, 0.3 + z * 2.2)], 0.42, 0.04, 12, 6); } });
    const b = grp(g, 0, 5.2, 0, 0.16); ball(b, W, 1.25, 0, 0, 0, 1.15, 0.75, 0.95); taper(b, W2, [V(0, 0, -0.5), V(0, 1.6, -1.0), V(0, 3.2, -0.8), V(0, 4.2, 0.2)], 0.75, 0.6, 16, 9);
    const heart = ball(b, Sp, 0.6, 0, 2.0, 0.05, 1, 1.35, 0.9, 12); for (let i = 0; i < 9; i++) ball(b, Sp, 0.09 + (i % 3) * 0.05, Math.sin(i * 2.4) * 0.9, 1.0 + i * 0.25, Math.cos(i * 1.9) * 0.6, 1, 1, 1, 6);
    both(s => { for (let i = 0; i < 6; i++) { const y = 0.9 + i * 0.48, w = 1.35 + Math.sin(i / 5 * 3.1) * 0.55; taper(b, i % 2 ? W : W2, [V(0, y + 0.3, -1.0), V(s * w, y + 0.2, -0.5), V(s * w * 0.95, y - 0.05, 0.8), V(s * 0.22, y - 0.35, 1.35)], 0.3, 0.1, 16, 6); } ball(b, W, 1.15, s * 1.9, 3.7, -0.3, 1.1, 0.85, 1); for (let i = 0; i < 4; i++) { const f = cyl(b, Cp, 0.12, 0.75 - i * 0.1, 0.22, s * (2.1 + i * 0.15), 4.55 - i * 0.55, -0.6 + i * 0.35, 0.1, 0, -s * (0.3 + i * 0.25), 12); f.scale.z = 0.8; } });
    // หมวกเห็ดบังตา ปากอยู่ใต้ครีบ
    const hd = grp(b, 0, 4.5, 0.75, 0.12); ball(hd, W2, 0.9, 0, 0, 0, 0.95, 1.15, 0.95); const cap = put(hd, new T.SphereGeometry(2.0, 24, 10, 0, 6.283, 0, 1.5), Cp, 0, 0.45, -0.1, -0.12); cap.scale.set(1.1, 0.75, 1.1); cyl(hd, Gi, 2.12, 0.6, 0.45, 0, 0.42, -0.1, -0.12, 0, 0, 24); for (let i = 0; i < 24; i++) { const k = grp(hd, 0, 0.36, -0.1, 0, i * 0.2618); box(k, W2, 0.03, 0.3, 1.3, 0, 0, 1.35, -0.28); } [[0.7, 1.7, 0.7], [-0.9, 1.6, 0.3], [0.1, 1.95, -0.4], [-0.2, 1.5, 1.4], [1.3, 1.3, -0.5]].forEach(([x, y, z], i) => ball(hd, M, 0.28 + (i % 3) * 0.1, x, y - 0.05, z, 1, 0.45, 1, 8));
    both(s => { ball(hd, Sp, 0.13, s * 0.36, 0.1, 0.8, 1, 0.6, 1, 8); ball(hd, Sp, 0.08, s * 0.62, -0.05, 0.62, 1, 0.6, 1, 8); }); const jaw = grp(hd, 0, -0.5, 0.2); ball(hd, mat('#120805'), 0.6, 0, -0.45, 0.5, 1, 0.8, 0.8); plate(jaw, W, 1.3, 0.4, 1.2, 1.1, 1, 0, -0.75, 0.4); fangs(jaw, N, 9, 0.6, 0.65, -0.55, 0.45, 0.6, 1); fangs(hd, N, 9, 0.6, 0.6, -0.25, 0.4, 0.55, -1); for (let i = 0; i < 7; i++) taper(hd, M, [V(-1.5 + i * 0.5, 0.3, 0.9 - Math.abs(i - 3) * 0.2), V(-1.5 + i * 0.5, -0.6, 1.0 - Math.abs(i - 3) * 0.2), V(-1.45 + i * 0.5, -1.1 - (i % 3) * 0.5, 0.9 - Math.abs(i - 3) * 0.2)], 0.07, 0.02, 6, 4);
    const arms = []; both(s => { const a = grp(b, s * 2.2, 3.6, -0.1); arms.push(a); taper(a, W, [V(0, 0, 0), V(s * 1.2, -1.0, -0.4), V(s * 1.5, -2.9, 0.3), V(s * 1.0, -4.6, 1.8)], 0.75, 0.5, 22, 8); taper(a, M, [V(s * 0.3, 0.3, 0.3), V(s * 1.7, -1.2, 0), V(s * 1.0, -2.6, 0.7), V(s * 1.5, -4.2, 1.2)], 0.14, 0.08, 18, 5); for (let i = 0; i < 5; i++) { const k = (i - 2) * 0.35; taper(a, i % 2 ? W2 : W, [V(s * 1.0 + k * 0.6, -4.4, 1.8), V(s * 1.0 + k * 1.9, -5.0, 2.5), V(s * 1.0 + k * 2.2, -6.0, 2.8), V(s * 1.0 + k * 1.7, -6.9 + Math.abs(k), 2.3)], 0.26, 0.03, 14, 6); } });
    Object.assign(g.userData, { body: b, arms });
    return done(g, t => { b.rotation.z = Math.sin(t * 0.6) * 0.04; jaw.rotation.x = 0.15 + Math.sin(t * 1.0) * 0.13; heart.scale.setScalar(1 + Math.sin(t * 2.2) * 0.12); arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 0.7 + i * 1.7) * 0.09; }); hd.rotation.y = Math.sin(t * 0.5) * 0.18; });
  }

  function motmek() { // ผีเสื้อกลางคืนบินในเมฆ
    const g = new T.Group(), Fu = mat('#4b4650', { skin: 1 }), Fu2 = mat('#2a2530', { skin: 1 }), W1 = mat('#1d1822', { two: true, skin: 1 }), W2 = mat('#5a4658', { two: true, skin: 1 }),
      Dk = mat('#15111a', { r: 0.3 }), Nn = mat('#b7a98f'), Y = mat('#e0408a', { glow: 1.1 }), E = mat('#ff2f6d', { r: 0.15, glow: 1.6 }), Tn = mat('#3a2f3c', { skin: 1 });
    const b = grp(g, 0, 6.6, 0);
    // ลำตัวมีขนฟูเป็นชั้น
    [[1.25, 0.9, Fu], [1.35, 0.1, Fu2], [1.15, -0.8, Fu], [1.0, -1.6, Fu2], [0.8, -2.35, Fu], [0.55, -3.0, Fu2]].forEach(([r, y, m], i) => { const o = put(b, new T.IcosahedronGeometry(r, 1), m, 0, y, -i * 0.08, 0, i); o.scale.y = 0.72; });
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; const k = grp(b, 0, 1.45, 0, 0, a); put(k, new T.ConeGeometry(0.28, 1.1, 5), i % 2 ? Fu : Fu2, 0, 0, 1.0, 2.2); }
    const hd = grp(b, 0, 2.15, 0.25); ball(hd, Fu, 0.85, 0, 0, 0, 1.1, 0.95, 1);
    both(s => {
      ball(hd, E, 0.46, s * 0.58, 0.1, 0.5, 0.9, 1.1, 0.9); ball(hd, Fu, 0.1, s * 0.7, 0.32, 0.9, 1, 1, 1, 8);
      // หนวดขนนก
      const p = [V(s * 0.35, 0.7, 0.2), V(s * 0.9, 1.6, 0.5), V(s * 1.9, 2.3, 0.6), V(s * 2.9, 2.3, 0.4)], c = new T.CatmullRomCurve3(p); taper(hd, Dk, p, 0.1, 0.04, 16, 6);
      for (let i = 2; i < 13; i++) { const q = c.getPointAt(i / 13), l = 0.75 * Math.sin(i / 13 * Math.PI) + 0.1; both(k => beam(hd, Fu2, q, q.clone().add(V(-k * s * l * 0.5, k * l, 0)), 0.05, 0.02, 4)); }
    });
    both(s => { taper(hd, Nn, [V(s * 0.3, -0.4, 0.7), V(s * 0.75, -0.8, 1.2), V(s * 0.45, -1.5, 1.4), V(-s * 0.1, -1.9, 1.1)], 0.2, 0.03, 14, 6); taper(hd, Dk, [V(s * 0.5, 0.6, 0.1), V(s * 0.8, 1.2, -0.3), V(s * 0.5, 1.9, -0.9)], 0.24, 0.03, 10, 6); }); fangs(hd, Nn, 7, 0.4, 0.35, -0.5, 0.6, 0.45, -1);
    // ปีกสองคู่ ขอบขาดวิ่น
    const shape = f => { const s = new T.Shape(); f(s); return new T.ExtrudeGeometry(s, { depth: 0.06, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 1, curveSegments: 14 }); };
    const up = (s, k) => { s.moveTo(0, 0); s.bezierCurveTo(1 * k, 2.6 * k, 4.2 * k, 4.4 * k, 6.6 * k, 3.6 * k); [[5.2, 2.9], [6.3, 2.2], [4.9, 1.9], [6.1, 1.1], [4.6, 0.9], [5.2, 0.1]].forEach(([x, y]) => s.lineTo(x * k, y * k)); s.bezierCurveTo(3.6 * k, -0.9 * k, 1.4 * k, -0.9 * k, 0, 0); };
    const lo = (s, k) => { s.moveTo(0, 0); s.bezierCurveTo(1.6 * k, 0.5 * k, 3.8 * k, 0.2 * k, 4.3 * k, -1.2 * k); [[3.4, -1.6], [4.2, -2.5], [2.9, -2.6], [3.6, -3.8], [2.4, -3.4], [2.7, -5.2]].forEach(([x, y]) => s.lineTo(x * k, y * k)); s.bezierCurveTo(1.8 * k, -4.0 * k, 0.6 * k, -2.4 * k, 0, 0); };
    const wings = []; both(s => {
      const w = grp(b, s * 0.7, 0.5, -0.35); w.scale.x = s; wings.push([w, s]);
      put(w, shape(q => up(q, 1)), W1); put(w, shape(q => up(q, 0.8)), W2, 0.35, 0.15, 0.06); put(w, shape(q => up(q, 0.8)), W2, 0.35, 0.15, -0.06);
      put(w, shape(q => lo(q, 1)), W1, 0, -0.5, -0.16); put(w, shape(q => lo(q, 0.74)), W2, 0.35, -0.75, -0.1); put(w, shape(q => lo(q, 0.74)), W2, 0.35, -0.75, -0.22);
      [[3.7, 1.75, 0.03, 0.78], [2.5, -1.9, -0.13, 0.58]].forEach(([x, y, z, r]) => { cyl(w, Dk, r, r, 0.34, x, y, z, Math.PI / 2); cyl(w, Y, r * 0.78, r * 0.78, 0.38, x, y, z, Math.PI / 2); cyl(w, Dk, r * 0.62, r * 0.62, 0.42, x + r * 0.2, y + r * 0.1, z, Math.PI / 2); });
      for (let i = 1; i < 5; i++) beam(w, W1, V(0.4, 0.2, 0.14), V(2.2 + i * 0.8, 3.1 - i * 0.65, 0.14), 0.06, 0.03, 5);
    });
    // ขาหน้าและสายละออง
    both(s => [0, 1].forEach(i => taper(b, Dk, [V(s * 0.7, 0.2 - i * 0.7, 0.8), V(s * 1.5, 0.3 - i * 0.8, 1.6), V(s * 1.3, -0.9 - i * 0.8, 2.1), V(s * 1.0, -2.3 - i * 0.8, 2.6)], 0.24, 0.03, 14, 6)));
    const tails = [-0.5, 0, 0.5].map((x, i) => { const q = grp(b, x * 0.7, -3.1, -0.3); taper(q, Tn, [V(0, 0, 0), V(x, -1, 0.2), V(x * 0.6, -1.9, -0.2), V(x * 1.8, -2.7 + Math.abs(x), 0.2)], 0.2, 0.04, 18, 6); return [q, i]; });
    g.userData.body = b;
    return done(g, t => { b.position.y = 6.6 + Math.sin(t * 1.4) * 0.28; wings.forEach(([w, s]) => { w.rotation.y = s * (-0.12 + Math.sin(t * 2.8) * 0.3); }); tails.forEach(([q, i]) => { q.rotation.z = Math.sin(t * 1.4 + i) * 0.16; }); hd.rotation.z = Math.sin(t * 0.8) * 0.06; });
  }

  function roiplong() { // ตะขาบโคมไฟชูหัว
    const g = new T.Group(), Sh = mat('#1b1517', { r: 0.28, skin: 1 }), Sh2 = mat('#32191a', { r: 0.28, skin: 1 }), Un = mat('#5b4236', { skin: 1 }), Lg = mat('#5e1d12', { r: 0.35, skin: 1 }), Nn = mat('#b39d78'), Tp = mat('#120c0c'), Ln = mat('#ff3a1c', { glow: 2.2 }), I = mat('#120f1f', { r: 0.2 });
    const c = new T.CatmullRomCurve3([V(2.2, 0.75, 3.4), V(4.0, 0.85, 1.2), V(3.2, 0.95, -2.0), V(0.2, 1.0, -3.4), V(-2.9, 1.1, -2.0), V(-2.9, 1.5, 0.6), V(-0.9, 2.9, 1.3), V(0.1, 5.0, 0.5), V(0, 7.2, -0.1), V(0, 8.9, 0.9)]);
    const N = 25, m4 = new T.Matrix4(), O = V(0, 0, 0), legs = [];
    const frame = u => { const q = grp(g), k = T.MathUtils.smoothstep(u, 0.52, 0.74), up = V(0, 1 - k, -k).normalize(); q.position.copy(c.getPointAt(u)); m4.lookAt(c.getTangentAt(u), O, up); q.quaternion.setFromRotationMatrix(m4); return q; };
    for (let i = 0; i < N; i++) {
      const u = i / N, q = frame(u), r = 0.55 + 0.5 * Math.min(1, u * 2.2);
      ball(q, Un, r * 0.86, 0, -0.08, 0, 1, 0.72, 0.85, 12);
      const p = put(q, new T.SphereGeometry(r, 16, 8, 0, 6.283, 0, 1.6), i % 2 ? Sh : Sh2, 0, -0.05, 0, 0.16); p.scale.set(1.22, 0.86, 0.86);
      put(q, new T.ConeGeometry(0.22 * r + 0.05, 1.3 * r, 5), Sh, 0, r * 1.15, -0.3, -0.8);
      if (u > 0.55 && i % 2) ball(q, Ln, 0.26, 0, -r * 0.72, 0, 1.2, 0.6, 1, 10);
      both(s => {
        const l = grp(q, s * r * 0.95, -0.1, 0), L = 1 + r * 0.55, dn = u < 0.55 ? -c.getPointAt(u).y + 0.12 : -0.75;
        beam(l, Lg, V(0, 0, 0), V(s * L * 0.62, 0.42, 0.1), 0.17, 0.12, 6); beam(l, Lg, V(s * L * 0.62, 0.42, 0.1), V(s * L, dn, 0.22), 0.12, 0.05, 6); ball(l, Tp, 0.09, s * L, dn, 0.22, 1, 1, 1, 6);
        legs.push([l, i, s]);
      });
    }
    const tl = frame(0); both(s => taper(tl, Lg, [V(s * 0.25, 0, 0), V(s * 0.6, 0.5, -0.8), V(s * 1.1, 0.5, -1.7), V(s * 1.0, 0.1, -2.4)], 0.16, 0.04, 12, 6));
    // หัว เขี้ยวคีม และตาเรียงแถว
    const hd = grp(g, 0, 9.15, 1.35, 0.2); const cp = ball(hd, Sh, 1.25, 0, 0.1, 0, 1.2, 0.68, 1.05, 24); cp.castShadow = true; ball(hd, Lg, 1.0, 0, -0.32, 0.2, 1.15, 0.5, 1.05); ball(hd, I, 0.5, 0, -0.38, 1.0, 1.1, 0.6, 0.6);
    fangs(hd, Nn, 9, 0.65, 0.5, -0.4, 0.9, 0.6, -1); const jaws = []; both(s => {
      [[0.5, 0.42, 0.98, 0.24], [0.92, 0.32, 0.72, 0.19], [1.22, 0.2, 0.36, 0.14]].forEach(([x, y, z, r]) => ball(hd, Ln, r, s * x, y, z, 1, 1, 1, 10));
      const j = grp(hd, s * 0.95, -0.4, 0.7); taper(j, Sh2, [V(0, 0, 0), V(s * 1.1, -0.1, 0.9), V(s * 0.9, -0.3, 2.3), V(-s * 0.6, -0.4, 3.0)], 0.5, 0.05, 20, 8); [[0.95, 1.6], [0.75, 2.2], [0.35, 2.65]].forEach(([x, z]) => put(j, new T.ConeGeometry(0.12, 0.6, 5), Nn, s * (x - 0.3), -0.28, z, 0, 0, s * 1.4)); jaws.push([j, s]);
      taper(hd, Sh2, [V(s * 0.5, 0.6, 0.6), V(s * 1.4, 1.7, 1.3), V(s * 2.5, 2.2, 1.0), V(s * 3.4, 1.5, 0.4)], 0.13, 0.03, 20, 6); ball(hd, Ln, 0.16, s * 3.4, 1.5, 0.4, 1, 1, 1, 8);
    });
    return done(g, t => { legs.forEach(([l, i, s]) => { l.rotation.y = Math.sin(t * 2.4 - i * 0.6) * 0.16 * s; }); jaws.forEach(([j, s]) => { j.rotation.y = s * (0.08 + Math.sin(t * 1.9) * 0.16); }); hd.rotation.z = Math.sin(t * 0.8) * 0.07; });
  }

  function dindin() { // ดินดิน: หุ่นแปลงร่างเป็นจรวด สีและชิ้นส่วนมาจากโมเดลที่เจ้าของเกมต่อเอง
    const g = new T.Group(), A = mat('#56672f', { m: 0.4 }), R = mat('#b0241a', { m: 0.35, r: 0.4 }), F = mat('#cbb981', { m: 0.15 }), Y = mat('#dba51c', { m: 0.3 }), W = mat('#a9afb3', { m: 0.6, r: 0.4 }), K = mat('#15171a', { m: 0.1, r: 0.9 }), S = STEEL(), D = DARK(), O = mat('#ff8a2a', { glow: 2.4 }), Gn = mat('#2fe07a', { glow: 1.6 }), U = g.userData, sm = T.MathUtils.smoothstep, mix = T.MathUtils.lerp;
    const joint = (p, ...a) => { const q = grp(p, ...a); q.userData.dyn = true; return q; };
    // ขา มีล้อที่ข้อเท้าและครีบสีทรายหลังน่อง กลายเป็นท้ายจรวด
    both(s => {
      const q = leg(g, s, { x: 0.9, hip: 5.4, knee: 3.1, w: 0.9, A, B: R, S, D, out: 0.3 });
      cyl(q, K, 0.95, 0.95, 0.6, s * 2.15, 1.25, -0.45, 0, 0, Math.PI / 2, 20); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; box(q, K, 0.66, 0.2, 0.22, s * 2.15, 1.25 + Math.cos(a) * 0.96, -0.45 + Math.sin(a) * 0.96, a); }
      cyl(q, W, 0.56, 0.56, 0.66, s * 2.15, 1.25, -0.45, 0, 0, Math.PI / 2, 14); cyl(q, D, 0.2, 0.2, 0.74, s * 2.15, 1.25, -0.45, 0, 0, Math.PI / 2, 8); for (let i = 0; i < 3; i++) box(q, D, 0.7, 0.1, 1.0, s * 2.15, 1.25, -0.45, i * 1.047);
      plate(q, F, 0.16, 2.3, 1.7, 1, 0.35, s * 1.25, 2.1, -1.35, 0.35, 0, 0, 0.05); cyl(q, S, 0.34, 0.5, 0.7, s * 1.2, 0.9, -1.0, 0.2, 0, 0, 12);
    });
    plate(g, D, 2.1, 0.9, 1.4, 1.1, 1, 0, 5.5, 0); both(s => { for (let i = 0; i < 3; i++) put(g, new T.ConeGeometry(0.15, 0.9, 5), Gn, s * (1.2 + i * 0.12), 5.75, 0.55 - i * 0.35, 0.3 - i * 0.3, 0, -s * 0.5); });
    const b = grp(g, 0, 5.8, 0);
    cyl(b, D, 0.72, 0.8, 0.9, 0, 0.4, 0, 0, 0, 0, 12); [0.15, 0.4, 0.65].forEach(y => ring(b, S, 0.78, 0.06, 0, y, 0, Math.PI / 2));
    plate(b, D, 2.5, 2.4, 1.7, 1.25, 1.1, 0, 2.0, 0); plate(b, A, 1.3, 1.0, 0.5, 1.3, 1, 0, 1.35, 0.85, -0.1); vents(b, W, 0.8, 4, 0, 1.35, 1.12, 0.2, -0.1);
    // หน้าต่างห้องขับสองบาน กรอบเทาเหมือนในโมเดลจริง
    both(s => { const q = grp(b, s * 0.78, 2.6, 0.98, -0.08, s * 0.18); slab(q, W, 1.15, 1.05, 0.3, 0, 0, 0); slab(q, D, 0.8, 0.68, 0.16, 0, 0, 0.13, 0, 0, 0, 0.05); box(q, O, 0.66, 0.1, 0.06, 0, -0.16, 0.24); both(k => cyl(q, W, 0.14, 0.14, 0.14, k * 0.3, 0.58, 0, 0, 0, 0, 10)); plate(b, R, 1.15, 0.3, 1.5, 0.85, 0.8, s * 1.0, 3.32, 0, 0, 0, -s * 0.12, 0.08); });
    cyl(b, Y, 0.82, 0.9, 0.24, 0, 3.4, 0, 0, 0, 0, 8); for (let i = 0; i < 8; i++) { const a = i * 0.785; box(b, Y, 0.26, 0.24, 0.26, Math.cos(a) * 0.92, 3.4, Math.sin(a) * 0.92, 0, -a); }
    const hd = grp(b, 0, 3.6, 0); cyl(hd, D, 0.35, 0.42, 0.3, 0, 0.08, 0, 0, 0, 0, 10); plate(hd, A, 1.0, 0.85, 1.05, 0.72, 0.72, 0, 0.58, 0); slab(hd, D, 0.86, 0.3, 0.2, 0, 0.6, 0.47, -0.12, 0, 0, 0.05); box(hd, O, 0.7, 0.11, 0.08, 0, 0.62, 0.58, -0.12); plate(hd, W, 0.5, 0.28, 0.3, 1.2, 1, 0, 0.3, 0.5); cyl(hd, R, 0.16, 0.24, 0.32, 0, 1.12, 0, 0, 0, 0, 8);
    // หัวจรวดสองซีก ร่างหุ่นกางเป็นกลีบ ร่างจรวดหุบครอบหัว
    const shell = mat('#56672f', { m: 0.4, two: true }), band = mat('#b0241a', { m: 0.35, two: true }), petals = []; both(s => { const q = joint(b, s * 1.32, 3.45, -0.1), a = s > 0 ? 0 : Math.PI, half = (m, r1, r2, h, y) => { const c = new T.CylinderGeometry(r1, r2, h, 10, 1, true, a, Math.PI); return put(q, c, m, -s * 1.32, y, 0.1); }; half(band, 1.28, 1.36, 0.5, 0.25); half(shell, 0.92, 1.28, 1.3, 1.15); half(shell, 0.4, 0.92, 1.1, 2.35); half(band, 0.03, 0.4, 0.75, 3.27); petals.push([q, s]); });
    // ป้อมปืนหมุนได้รอบตัว ตามโมเดลจริง: แท่นเทา ฐานแดง ลำกล้องบน (ลำแสง) และลำกล้องล่าง (ปืนรัว)
    const tur = joint(b, 0, 4.7, -1.5), post = joint(b, 0, 3.3, -1.35); cyl(post, S, 0.3, 0.42, 2.6, 0, 0, 0, 0, 0, 0, 10); slab(post, D, 1.1, 0.5, 0.5, 0, -0.9, 0.1);
    cyl(tur, W, 1.15, 1.25, 0.28, 0, 0, 0, 0, 0, 0, 24); for (let n = 0; n < 8; n++) { const a = n * 0.785; cyl(tur, W, 0.16, 0.16, 0.14, Math.cos(a) * 0.95, 0.2, Math.sin(a) * 0.95, 0, 0, 0, 8); }
    const top = joint(tur, 0, 0.2, 0); slab(top, R, 1.5, 0.24, 1.6, 0, 0.1, 0); plate(top, D, 1.15, 1.0, 1.3, 0.9, 0.9, 0, 0.7, 0); both(s => { plate(top, A, 0.2, 1.1, 1.2, 1, 0.55, s * 0.78, 0.95, 0.05, 0, 0, s * 0.18, 0.04); slab(top, K, 0.3, 0.3, 1.1, s * 1.0, 0.35, -0.5, 0.35, 0, 0, 0.05); });
    slab(top, W, 1.0, 0.18, 1.2, 0, 1.3, -0.1); slab(top, R, 0.95, 0.24, 1.3, 0, 1.95, -0.1); cyl(top, K, 0.36, 0.36, 0.3, 0, 2.2, -0.15, 0, 0, 0, 12); cyl(top, A, 0.26, 0.3, 0.26, 0, 2.45, -0.15, 0, 0, 0, 12); plate(top, A, 0.9, 1.1, 0.22, 0.8, 1, 0, 1.75, -0.85, -0.15, 0, 0, 0.04); cyl(top, O, 0.2, 0.2, 0.1, 0, 0.8, -0.72, Math.PI / 2, 0, 0, 10);
    const H = Math.PI / 2, g1 = joint(top, 0, 1.6, 0.4), g2 = joint(top, 0, 0.72, 0.4);
    cyl(g1, K, 0.24, 0.24, 1.2, 0, 0, 0.1, H, 0, 0, 10); cyl(g1, A, 0.42, 0.42, 1.7, 0, 0, 1.2, H, 0, 0, 16); cyl(g1, Y, 0.48, 0.48, 0.2, 0, 0, 2.1, H, 0, 0, 14); cyl(g1, A, 0.28, 0.34, 0.8, 0, 0, 2.55, H, 0, 0, 14); cyl(g1, A, 0.18, 0.2, 0.7, 0, 0, 3.2, H, 0, 0, 10); cyl(g1, A, 0.29, 0.29, 0.22, 0, 0, 3.6, H, 0, 0, 14); cyl(g1, O, 0.14, 0.14, 0.05, 0, 0, 3.73, H, 0, 0, 10);
    both(s => { cyl(g2, W, 0.17, 0.17, 1.9, s * 0.25, 0, 0.9, H, 0, 0, 12); cyl(g2, K, 0.22, 0.22, 0.3, s * 0.25, 0, 1.9, H, 0, 0, 12); }); slab(g2, D, 0.85, 0.42, 0.5, 0, 0, 0.35);
    U.tips = [grp(g1, 0, 0, 3.8), grp(g2, 0, 0, 2.1)]; U.tips.forEach(q => { q.userData.dyn = true; });
    // แขน: จรวดแดงที่ต้นแขน ปืนกลที่ปลายแขน
    const arms = [], fores = []; both(s => {
      const a = grp(b, s * 2.1, 2.7, 0, 0, 0, s * 0.14); arms.push(a); ball(a, D, 0.62, 0, 0, 0); plate(a, A, 1.25, 1.0, 1.35, 0.8, 0.8, s * 0.2, 0.2, 0, 0, 0, -s * 0.15); cyl(a, O, 0.2, 0.2, 0.12, s * 0.3, 0.2, 0.68, Math.PI / 2, 0, 0, 10);
      cyl(a, S, 0.3, 0.28, 1.5, 0, -0.95, 0, 0, 0, 0, 10); plate(a, R, 0.72, 0.8, 0.8, 1.15, 1.1, 0, -0.95, 0);
      const m = grp(a, s * 1.12, 0.1, -0.1); slab(m, D, 0.5, 0.6, 0.6, -s * 0.25, 0, 0); cyl(m, R, 0.27, 0.27, 2.4, 0, 0, 0, 0, 0, 0, 12); cyl(m, R, 0.2, 0.27, 0.3, 0, 1.35, 0, 0, 0, 0, 12); put(m, new T.ConeGeometry(0.2, 0.6, 12), R, 0, 1.8, 0); cyl(m, D, 0.29, 0.29, 0.1, 0, 0.8, 0, 0, 0, 0, 12); for (let i = 0; i < 4; i++) { const k = grp(m, 0, -1.0, 0, 0, i * 1.571 + 0.785); plate(k, R, 0.42, 0.85, 0.09, 0.35, 1, 0.38, 0, 0, 0, 0, 0, 0.03); }
      const f = joint(a, 0, -1.75, 0, -0.75); fores.push(f); cyl(f, D, 0.36, 0.36, 0.85, 0, 0, 0, 0, 0, Math.PI / 2, 12); plate(f, A, 0.85, 1.5, 0.95, 0.85, 0.85, 0, -0.95, 0); plate(f, F, 0.14, 1.3, 0.8, 1, 0.5, s * 0.5, -0.85, -0.2, 0, 0, 0, 0.04); fist(f, D, S, 0.7, s, 0, -1.95, 0); both(k => { cyl(f, W, 0.13, 0.13, 1.7, k * 0.2, -1.5, 0.62, 0, 0, 0, 10); cyl(f, D, 0.17, 0.17, 0.3, k * 0.2, -2.35, 0.62, 0, 0, 0, 10); }); slab(f, D, 0.75, 0.7, 0.4, 0, -0.9, 0.55);
    });
    // แขนล่างคู่ที่เอว ปลายเป็นก้ามคีบ ร่างจรวดพับแนบลำตัว
    const low = [], lowf = []; both(s => { const a = joint(b, s * 1.25, 1.15, 0.2); low.push(a); ball(a, D, 0.46, 0, 0, 0); cyl(a, S, 0.24, 0.22, 1.4, 0, -0.75, 0, 0, 0, 0, 10); plate(a, F, 0.68, 0.9, 0.74, 0.85, 0.85, 0, -0.7, 0); const f = joint(a, 0, -1.5, 0); lowf.push(f); cyl(f, D, 0.3, 0.3, 0.72, 0, 0, 0, 0, 0, Math.PI / 2, 12); plate(f, A, 0.68, 1.2, 0.76, 0.85, 0.85, 0, -0.75, 0); plate(f, R, 0.74, 0.22, 0.82, 1, 1, 0, -1.3, 0); both(k => { slab(f, W, 0.2, 0.75, 0.42, k * 0.32, -1.65, 0, 0, 0, k * 0.4, 0.05); slab(f, Y, 0.2, 0.7, 0.42, k * 0.32, -2.2, 0, 0, 0, -k * 0.35, 0.05); }); });
    const flame = grp(g, 0, 0.1, -0.2); both(s => { const q = grp(flame, s * 1.2, 0, 0); [['#ff7a24', 0.55, 0.75, 4.2], ['#fff0b8', 0.9, 0.4, 2.6]].forEach(([c, o, r, h]) => put(q, new T.ConeGeometry(r, h, 12, 1, true), mat(c, { a: o, glow: 3, two: true }), 0, -h / 2, 0, Math.PI)); });
    low.forEach(a => { a.userData.k = 0.8; }); U.m = 0; U.morph = U.four = true; Object.assign(U, { body: b, arms: [...arms, ...low] });
    return done(g, t => {
      const m = U.m, open = 1 - sm(m, 0.45, 1), k = sm(m, 0, 0.6), L = U.legs;
      petals.forEach(([q, s]) => { q.rotation.z = -s * open * (0.95 + Math.sin(t * 1.3) * 0.02); }); tur.rotation.x = mix(0, -H, k); tur.position.set(0, mix(4.7, 1.7, k), mix(-1.5, -1.75, k)); post.position.y = mix(3.3, 1.5, k); post.scale.y = mix(1, 0.4, k); top.rotation.y = U.aim ?? Math.sin(t * 0.7) * 0.9; { const q = U.gun ?? 0; g1.position.z = mix(0.4, -0.7, q); g2.position.z = mix(-0.1, 0.9, q); }
      arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.x = Math.sin(t * 1.4 + i * Math.PI) * 0.06 * (1 - m); a.rotation.z = s * mix(1.02, 0.03, k); }); fores.forEach((f, i) => { f.rotation.x = mix(-0.95, 0, k); f.rotation.z = (i ? 1 : -1) * mix(0.1, 0, k); }); low.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = s * mix(0.8 + Math.sin(t * 1.2 + i * 2) * 0.05, 0.06, k); a.rotation.x = Math.sin(t * 1.4 + i * 2) * 0.08 * (1 - m); a.position.x = s * mix(1.25, 1.1, k); }); lowf.forEach((f, i) => { f.rotation.x = mix(-0.4, 0, k); f.rotation.z = (i ? -1 : 1) * mix(0.6, 0, k); }); L.forEach((l, i) => { l.position.x = (i ? -1 : 1) * 0.22 * k; });
      b.position.y = 5.8 + Math.sin(t * 1.5) * 0.06 * (1 - m); hd.rotation.y = Math.sin(t * 0.6) * 0.3 * (1 - m); flame.visible = m > 0.6; flame.scale.set(1, 0.8 + Math.sin(t * 47) * 0.15 + Math.sin(t * 31) * 0.1, 1);
    });
  }

  // แผ่นตัวต่อปลายบาก: ends 1 = บากปลายบน, 2 = บากปลายล่าง, 3 = ทั้งสอง
  const fork = (p, m, w, h, d, ends, ...a) => {
    const x = w / 2, y = h / 2, n = w * 0.16, k = Math.min(h * 0.24, w * 0.55), s = new T.Shape();
    s.moveTo(-x, -y); if (ends & 2) { s.lineTo(-n, -y); s.lineTo(-n, -y + k); s.lineTo(n, -y + k); s.lineTo(n, -y); } s.lineTo(x, -y); s.lineTo(x, y);
    if (ends & 1) { s.lineTo(n, y); s.lineTo(n, y - k); s.lineTo(-n, y - k); s.lineTo(-n, y); } s.lineTo(-x, y); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: d - 0.12, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 1 }); g.translate(0, 0, -d / 2 + 0.06); return put(p, g, m, ...a);
  };
  // ข้อต่อหักมุม: ท่อนแบนต่อกันตามจุด
  const link = (p, m, pts, w, d) => { for (let i = 1; i < pts.length; i++) { const v = pts[i].clone().sub(pts[i - 1]), o = slab(p, m, w, v.length() + w * 0.55, d, 0, 0, 0, 0, 0, 0, 0.07); o.position.copy(pts[i - 1]).addScaledVector(v, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize()); } };

  const along = (p, at, d) => { const q = grp(p, at.x, at.y, at.z); q.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return q; };
  const brickLegs = (g, { G, R, Y, K, S, D }) => {
    both(s => {
      const q = limb(g, 5.5), a = s < 0; ball(q, D, 0.6, s * 0.75, 5.5, 0);
      link(q, a ? R : G, [V(s * 0.75, 5.5, 0), V(s * 1.45, 5.0, 0), V(s * 1.6, 4.1, 0)], 0.85, 0.9);
      fork(q, a ? Y : R, 1.25, 1.9, 0.95, 3, s * 1.6, 3.65, 0); cyl(q, D, 0.46, 0.46, 1.45, s * 1.6, 2.75, 0, 0, 0, Math.PI / 2, 12);
      fork(q, a ? Y : K, 1.4, 2.1, 0.5, 3, s * 1.6, 1.75, 0.42); fork(q, a ? K : R, 1.3, 2.1, 0.45, 3, s * 1.6, 1.7, -0.45); slab(q, D, 0.75, 1.7, 0.6, s * 1.6, 1.7, 0);
      link(q, a ? R : Y, [V(s * 1.6, 3.5, 0.68), V(s * 1.6, 2.1, 0.86)], 0.42, 0.34); ball(q, S, 0.42, s * 1.6, 0.75, 0);
      fork(q, a ? R : Y, 1.4, 2.5, 0.55, 1, s * 1.65, 0.32, 0.55, Math.PI / 2);
    });
  };
  // แขนตัวต่อปลายเป็นก้ามหักมุมสองนิ้ว
  const clawArm = (b, s, c, x, y, z) => {
    const { G, R, Y, K, W, D } = c, a = grp(b, x, y, z), l = s < 0; ball(a, D, 0.46, 0, 0, 0); link(a, l ? G : R, [V(0, 0, 0), V(s * 1.15, 0.15, 0.1), V(s * 1.9, -0.75, 0.3)], 0.62, 0.7);
      const f = along(a, V(s * 1.9, -0.75, 0.35), V(s * 0.35, -0.75, 0.6)); ball(f, D, 0.42, 0, 0, 0); fork(f, l ? K : W, 1.05, 2.0, 0.6, 3, 0, 0.75, 0); link(f, l ? K : G, [V(0, -0.5, -0.45), V(0, 0.9, -0.45)], 0.42, 0.34);
      link(f, l ? W : G, [V(s * 0.45, 1.0, 0), V(s * 1.15, 1.75, 0), V(s * 0.55, 2.6, 0)], 0.32, 0.5); link(f, l ? Y : G, [V(-s * 0.4, 1.4, 0), V(-s * 0.95, 2.0, 0), V(-s * 0.3, 2.8, 0)], 0.32, 0.5); return a;
  };

  function weha() { // เวหา: หุ่นตัวต่อมีปีก หัวแดงยื่นหน้า สีและชิ้นส่วนมาจากโมเดลที่เจ้าของเกมต่อเอง
    const g = new T.Group(), c = (x, o = {}) => mat(x, { m: 0.2, r: 0.42, ...o }), G = c('#0c8f3a'), R = c('#c21a20'), Y = c('#f2b81a'), K = c('#1a202b'), W = c('#c4cac6'), P = mat('#b05cff', { glow: 1.5 }), E = mat('#ffe27a', { glow: 2.6 }), S = STEEL(), D = DARK(), C0 = { G, R, Y, K, W, S, D }, U = g.userData, mix = T.MathUtils.lerp;
    brickLegs(g, C0);
    const b = grp(g, 0, 5.7, 0);
    fork(b, W, 1.55, 2.1, 0.8, 2, 0, 0.35, 0.1); slab(b, R, 1.75, 0.9, 0.8, 0, 1.45, -0.15); cyl(b, D, 0.6, 0.6, 0.9, 0, 1.2, -0.05, 0, 0, 0, 12);
    plate(b, K, 1.9, 2.0, 1.1, 1.15, 1.1, 0, 2.6, -0.3); fork(b, W, 1.7, 2.7, 0.7, 3, 0, 2.75, 0.4); slab(b, R, 2.0, 1.9, 0.6, 0, 2.8, -0.95);
    link(b, Y, [V(0, 0.4, 0.72), V(0, 2.5, 0.95)], 0.5, 0.4); both(s => { cyl(b, P, 0.24, 0.24, 0.14, s * 0.55, 3.2, 0.78, Math.PI / 2, 0, 0, 12); ring(b, S, 0.3, 0.06, s * 0.55, 3.2, 0.82); });
    // หัว: แผ่นเหลืองด้านใน ครอบด้วยแผ่นแดงหักมุมยื่นไปข้างหน้าเหมือนจะงอย
    const hd = grp(b, 0, 4.2, 0.1); cyl(hd, D, 0.42, 0.5, 0.6, 0, 0, 0, 0, 0, 0, 10); fork(hd, Y, 0.9, 1.9, 1.7, 1, 0, 0.95, -0.15);
    fork(hd, R, 1.5, 1.5, 0.42, 1, 0, 1.75, 0.62, 0.5); fork(hd, R, 1.5, 1.5, 0.42, 2, 0, 0.62, 0.62, -0.62); both(s => { slab(hd, K, 0.2, 0.42, 0.6, s * 0.52, 1.15, 0.3, 0, 0, 0, 0.05); box(hd, E, 0.12, 0.18, 0.44, s * 0.62, 1.2, 0.34); });
    const arms = []; both(s => { const a = clawArm(b, s, C0, s * 1.15, 3.0, 0.2); a.scale.setScalar(1.2); arms.push(a); });
    // ปีกหลังสองข้าง: ยืนพื้นหุบลง ตอนบินกางออกแล้วกระพือ ปลายขนเป็นพลังงาน
    const wings = []; both(s => {
      const w = grp(b, s * 0.7, 3.5, -1.1), l = s < 0, A = l ? R : G, B = l ? R : Y, C = l ? K : R; w.userData.dyn = true; ball(w, D, 0.5, 0, 0, 0);
      link(w, A, [V(0, 0, 0), V(s * 1.2, 0.55, -0.1), V(s * 2.2, 0.25, -0.1)], 0.75, 0.6); fork(w, B, 1.1, 2.4, 0.42, 3, s * 3.3, 0.2, -0.1, 0, 0, Math.PI / 2);
      const o = grp(w, s * 4.3, 0.2, -0.1); o.userData.dyn = true; ball(o, D, 0.36, 0, 0, 0); fork(o, C, 1.0, 2.6, 0.38, 3, s * 1.2, 0, 0, 0, 0, Math.PI / 2);
      for (let i = 0; i < 3; i++) { const h = 3.0 - i * 0.25; fork(w, [B, W, A][i], 0.85, h, 0.24, 2, s * (1.5 + i * 1.0), 0.1 - h / 2, -0.35, 0, 0, s * 0.1 * i); box(w, P, 0.2, h * 0.6, 0.1, s * (1.5 + i * 1.0) + s * 0.05 * i, 0.1 - h * 0.45, -0.2, 0, 0, s * 0.1 * i); }
      for (let i = 0; i < 3; i++) { const h = 2.5 - i * 0.45; fork(o, [C, W, B][i], 0.8, h, 0.22, 2, s * (0.35 + i * 0.85), -h / 2, -0.25, 0, 0, s * (0.25 + 0.14 * i)); box(o, P, 0.18, h * 0.6, 0.1, s * (0.35 + i * 0.85) + s * (0.25 + 0.14 * i) * 0.4 * h * 0.5, -h * 0.45, -0.12, 0, 0, s * (0.25 + 0.14 * i)); }
      wings.push([w, o, s]);
    });
    const jet = grp(g, 0, 0.2, 0); jet.userData.dyn = true; both(s => [['#8a3cff', 0.4, 0.5, 2.6], ['#e6ccff', 0.8, 0.26, 1.5]].forEach(([k, o, r, h]) => put(jet, new T.ConeGeometry(r, h, 10, 1, true), mat(k, { a: o, glow: 2.4, two: true }), s * 1.6, -h / 2, 0, Math.PI)));
    U.m = 0; U.morph = U.fly = true; Object.assign(U, { body: b, arms });
    return done(g, t => {
      const m = U.m, f = Math.sin(t * (2 + m * 5)); b.position.y = 5.7 + Math.sin(t * 1.4) * 0.06; hd.rotation.y = Math.sin(t * 0.6) * 0.35 * (1 - m); hd.rotation.x = -0.35 * m;
      wings.forEach(([w, o, s]) => { w.rotation.z = s * mix(-0.72 + f * 0.04, 0.22 + f * 0.42, m); w.rotation.y = s * mix(0.5, 0.1, m); o.rotation.z = s * mix(-0.45, 0.05 + Math.sin(t * 7 - 0.9) * 0.3, m); });
      jet.visible = m > 0.3; jet.scale.set(1, 0.8 + Math.sin(t * 43) * 0.2, 1);
    });
  }

  // มกร: สัตว์ยักษ์ของเกมนี้เอง แปลงร่างได้ 3 ร่าง ร่างแรกปั้นตามตัวต่อที่เจ้าของเกมต่อเอง
  const toy = () => { const c = x => mat(x, { m: 0.2, r: 0.42 }); return { G: c('#0c8f3a'), R: c('#c21a20'), Y: c('#f2b81a'), K: c('#1a202b'), W: c('#c4cac6'), O: mat('#ff4a10', { glow: 0.35 }), E: mat('#ffe27a', { glow: 2.6 }), F: mat('#ff9a2a', { glow: 1.8 }), S: STEEL(), D: DARK() }; };
  // หัวแดงปากแฉก หงอนหักมุมพาดไปด้านหลัง
  const redHead = (p, { R, K, Y, E, F, D }) => {
    slab(p, R, 1.5, 1.7, 1.5, 0, 0.1, 0); slab(p, R, 1.35, 0.62, 2.6, 0, 0.62, 1.6); const jaw = grp(p, 0, -0.35, 0.5); jaw.userData.dyn = true; slab(jaw, R, 1.25, 0.5, 2.5, 0, -0.1, 1.1); box(jaw, K, 0.9, 0.1, 2.0, 0, 0.18, 1.1); box(p, F, 0.8, 0.5, 0.3, 0, 0.1, 0.85);
    both(s => { for (let i = 0; i < 3; i++) box(p, Y, 0.16, 0.26, 0.2, s * 0.5, 0.25, 1.3 + i * 0.6); box(p, K, 0.1, 0.5, 0.8, s * 0.72, 0.75, 0.7); box(p, E, 0.12, 0.24, 0.5, s * 0.77, 0.78, 0.75); });
    link(p, R, [V(0, 1.05, 0.9), V(0, 1.15, -0.9)], 1.15, 0.42); const q = along(p, V(0, 1.1, -0.8), V(0, 1.5, -0.95)); fork(q, R, 1.15, 2.7, 0.42, 1, 0, 1.2, 0); return jaw;
  };
  function makorn() {
    const g = new T.Group(), c = toy(), { G, R, Y, K, W, O, D, S } = c;
    both(s => { const q = limb(g, 6.2), l = s < 0; ball(q, D, 0.62, s * 0.8, 6.2, -0.8); link(q, l ? R : G, [V(s * 0.8, 6.2, -0.8), V(s * 1.8, 6.0, -1.1), V(s * 2.1, 5.0, -1.4)], 0.95, 0.9);
      fork(q, l ? Y : R, 1.25, 2.1, 0.75, 3, s * 2.1, 4.5, -1.4); fork(q, l ? G : Y, 1.3, 2.1, 0.7, 3, s * 2.1, 3.1, -1.35); fork(q, l ? K : R, 1.2, 2.0, 0.75, 3, s * 2.1, 1.75, -1.4); slab(q, l ? R : G, 0.9, 1.8, 0.5, s * 2.1, 1.0, -1.75); ball(q, S, 0.45, s * 2.1, 0.95, -1.2);
      link(q, l ? R : Y, [V(s * 2.1, 0.55, -1.5), V(s * 2.1, 0.75, 0.1), V(s * 2.1, 0.3, 1.5)], 1.25, 0.42); link(q, l ? Y : K, [V(s * 2.1, 1.0, -0.9), V(s * 2.1, 1.05, 0.2)], 0.8, 0.36); both(k => box(q, l ? R : Y, 0.42, 0.34, 1.0, s * 2.1 + k * 0.38, 0.22, 2.0)); });
    const b = grp(g, 0, 6.2, -0.8), t = along(b, V(0, -0.3, -0.3), V(0, 3, 2.7)); // ลำตัวโน้มไปข้างหน้า
    fork(t, W, 1.75, 2.2, 1.0, 2, 0, 0.5, 0); slab(t, R, 2.1, 2.9, 0.7, 0, 2.3, -0.55); slab(t, D, 1.5, 2.6, 0.7, 0, 2.3, 0); fork(t, W, 1.75, 2.2, 0.9, 3, 0, 3.4, 0.1); link(t, Y, [V(0, 0.4, 0.66), V(0, 3.0, 0.7)], 0.55, 0.4); both(s => slab(t, Y, 0.34, 1.6, 0.9, s * 1.05, 2.9, -0.1));
    link(t, W, [V(0, 4.0, -0.1), V(0, 5.7, 0.05)], 0.85, 0.7); ball(t, D, 0.6, 0, 5.6, 0);
    const hd = grp(b, 0, 4.5, 3.7), jaw = redHead(hd, c);
    const arms = []; both(s => { const a = grp(b, s * 0.95, 2.5, 2.1), l = s < 0; arms.push(a); ball(a, D, 0.55, 0, 0, 0); link(a, l ? G : R, [V(0, 0, 0), V(s * 1.5, 0.25, 0), V(s * 2.2, -0.7, 0.15)], 0.9, 0.8);
      const f = along(a, V(s * 2.2, -0.7, 0.2), V(0, -1, 0.5)); fork(f, l ? K : G, 1.1, 2.1, 0.6, 3, 0, 0.7, 0); fork(f, l ? K : W, 0.95, 2.1, 0.5, 3, 0, 2.1, 0.1); // มือก้ามสี่เหลี่ยม แผ่นหักมุมสองแผ่นประกบกัน
      link(f, l ? Y : G, [V(0, 2.9, 0.35), V(0, 3.9, 1.25), V(0, 4.9, 0.3)], 0.95, 0.34); link(f, l ? W : G, [V(0, 2.9, -0.35), V(0, 3.9, -1.0), V(0, 4.9, -0.1)], 0.95, 0.34); });
    const tail = grp(b, 0, -0.2, -0.5); tail.userData.dyn = true; const t1 = along(tail, V(0, 0, 0), V(0, -0.42, -1)); fork(t1, O, 1.0, 6.2, 0.55, 2, 0, 2.9, 0); for (let i = 0; i < 7; i++) cyl(t1, D, 0.13, 0.13, 0.6, 0, 1.4 + i * 0.55, 0, Math.PI / 2, 0, 0, 8);
    const tip = grp(t1, 0, 5.9, 0); tip.userData.dyn = true; slab(tip, K, 0.5, 1.4, 0.7, 0, 0.4, 0); fork(tip, K, 1.2, 2.0, 0.5, 1, 0, 1.6, 0);
    Object.assign(g.userData, { body: b, arms });
    return done(g, t => { b.position.y = 6.2 + Math.sin(t * 1.5) * 0.08; hd.rotation.y = Math.sin(t * 0.6) * 0.3; jaw.rotation.x = 0.16 + Math.sin(t * 1.3) * 0.1; tail.rotation.y = Math.sin(t * 1.1) * 0.3; tip.rotation.z = Math.sin(t * 1.1 - 0.9) * 0.35; });
  }
  function makornIron() { // ร่างหุ่นเหล็ก: ยืนตรง เกราะเหล็กหนา หัวมังกรแดงย้ายมาอยู่กลางอก หางพับขึ้นหลัง
    const g = new T.Group(), c = toy(), { G, R, Y, K, O, E, S, D } = c, M = mat('#8b949c', { m: 0.8, r: 0.34 }), N = mat('#4b545d', { m: 0.8, r: 0.4 });
    brickLegs(g, { G: N, R: M, Y: M, K: N, S, D }); both((s, i = s < 0 ? 0 : 1) => { const q = g.userData.legs[i].children[0]; slab(q, s < 0 ? Y : G, 1.5, 0.8, 0.5, s * 1.6, 2.9, 0.75); plate(q, M, 1.9, 1.5, 1.7, 0.75, 0.75, s * 1.62, 1.1, 0.05); });
    const b = grp(g, 0, 5.7, 0); slab(b, N, 2.2, 1.3, 1.5, 0, 0.3, 0); slab(b, Y, 0.8, 0.9, 0.3, 0, 0.3, 0.8); plate(b, M, 2.6, 3.0, 1.9, 1.5, 1.15, 0, 2.3, 0); plate(b, N, 2.2, 2.2, 0.8, 1.3, 1.1, 0, 2.5, -1.1);
    both(s => { slab(b, N, 1.0, 1.2, 0.3, s * 1.35, 3.2, 1.05, 0, s * 0.2); box(b, E, 0.5, 0.14, 0.1, s * 1.35, 3.35, 1.24, 0, s * 0.2); });
    const face = grp(b, 0, 2.1, 0.9); face.scale.setScalar(0.72); const jaw = redHead(face, c);
    const hd = grp(b, 0, 4.1, 0); cyl(hd, D, 0.45, 0.55, 0.5, 0, 0, 0, 0, 0, 0, 10); plate(hd, M, 1.5, 1.4, 1.5, 0.8, 0.85, 0, 0.9, 0); slab(hd, K, 1.2, 0.4, 0.2, 0, 1.0, 0.72, 0, 0, 0, 0.05); box(hd, E, 0.9, 0.14, 0.1, 0, 1.0, 0.84); both(s => link(hd, s < 0 ? R : G, [V(s * 0.75, 0.9, 0), V(s * 1.05, 1.7, -0.3), V(s * 0.9, 2.6, -0.8)], 0.3, 0.5));
    const arms = []; both(s => { const a = grp(b, s * 2.15, 3.3, 0), l = s < 0, A = l ? Y : G; arms.push(a); ball(a, D, 0.65, 0, 0, 0); plate(a, M, 1.9, 1.5, 1.9, 0.7, 0.8, s * 0.5, 0.35, 0); slab(a, A, 1.3, 0.34, 1.95, s * 0.55, -0.35, 0); cyl(a, N, 0.45, 0.45, 1.5, s * 0.65, -1.1, 0, 0, 0, 0, 12); ball(a, D, 0.5, s * 0.65, -1.85, 0);
      plate(a, M, 1.3, 1.9, 1.4, 1.25, 1.2, s * 0.65, -2.8, 0.15, -0.15); slab(a, A, 1.5, 0.5, 1.6, s * 0.65, -2.5, 0.12, -0.15); slab(a, N, 1.35, 1.1, 1.35, s * 0.65, -4.1, 0.35); for (let i = 0; i < 4; i++) slab(a, M, 0.3, 0.75, 0.4, s * 0.65 + (i - 1.5) * 0.33, -4.5, 0.95, 0, 0, 0, 0.05); });
    const tl = along(b, V(-0.3, 1.2, -1.6), V(0.32, 1, -0.25)); fork(tl, O, 0.8, 5.4, 0.45, 1, 0, 1.9, 0); slab(tl, K, 1.2, 1.5, 0.7, 0, -0.5, 0);
    Object.assign(g.userData, { body: b, arms });
    return done(g, t => { b.position.y = 5.7 + Math.sin(t * 1.2) * 0.05; hd.rotation.y = Math.sin(t * 0.5) * 0.35; jaw.rotation.x = 0.14 + Math.sin(t * 1.3) * 0.08; });
  }
  function makornIce() { // ร่างมังกรน้ำแข็ง: สี่ขา คอยาว ปีกเป็นแท่งผลึก
    const g = new T.Group(), I = mat('#8fcdf0', { m: 0.35, r: 0.14, glow: 0.08 }), J = mat('#3f8fc4', { m: 0.35, r: 0.2, glow: 0.08 }), W = mat('#e6f7ff', { m: 0.1, r: 0.18, glow: 0.12 }), P = mat('#6fe0ff', { glow: 1.5 }), E = mat('#eafcff', { glow: 2.6 });
    const ice = (p, m, r, h, at, d) => { const q = along(p, at, d), o = put(q, new T.ConeGeometry(r, h, 5), m, 0, h / 2, 0); o.material = m; return q; };
    const paw = (q, x, y, z, f) => { ball(q, J, 0.75, x, y, z, 1, 1.25, 1, 8); beam(q, I, V(x, y, z), V(x * 1.15, y * 0.5, z + f), 0.6, 0.42, 6); beam(q, I, V(x * 1.15, y * 0.5, z + f), V(x * 1.15, 0.5, z), 0.45, 0.36, 6); slab(q, J, 1.1, 0.55, 1.4, x * 1.15, 0.32, z + 0.4); [-1, 0, 1].forEach(k => ice(q, W, 0.15, 0.7, V(x * 1.15 + k * 0.34, 0.25, z + 1.0), V(0, -0.12, 1))); };
    both(s => paw(limb(g, 4.8), s * 1.5, 4.6, -3.0, -0.8));
    const b = grp(g, 0, 5.4, 0); ball(b, I, 2.0, 0, 0.2, 1.4, 0.95, 0.95, 1.25, 9); ball(b, J, 1.75, 0, 0, -1.2, 0.95, 0.9, 1.4, 9); ball(b, I, 1.6, 0, -0.1, -3.1, 1, 0.9, 1, 9); for (let i = 0; i < 5; i++) slab(b, W, 1.7 - Math.abs(i - 1) * 0.15, 0.3, 0.85, 0, -1.45 + Math.abs(i - 1) * 0.1, 2.2 - i * 0.95);
    const arms = []; both(s => { const a = grp(b, s * 1.5, -0.6, 1.9); arms.push(a); paw(grp(a, -s * 1.5, -4.8, -1.9), s * 1.5, 4.8, 1.9, 0.5); a.userData.k = 0.9; });
    const nk = grp(b, 0, 0.8, 2.6); taper(nk, I, [V(0, -0.4, -0.8), V(0, 1.4, 1.1), V(0, 3.2, 1.3), V(0, 4.6, 2.0)], 1.25, 0.7, 14, 7); for (let i = 0; i < 4; i++) both(s => ice(nk, i % 2 ? W : J, 0.24, 1.1 - i * 0.12, V(s * 0.75, 0.7 + i * 1.05, 0.5 + i * 0.22), V(s, 0.35, -0.5)));
    const hd = grp(nk, 0, 4.7, 2.2); slab(hd, I, 1.5, 1.3, 1.5, 0, 0.2, 0); plate(hd, I, 1.15, 0.6, 2.0, 0.8, 0.9, 0, 0.3, 1.5); const jaw = grp(hd, 0, -0.35, 0.4); jaw.userData.dyn = true; slab(jaw, J, 0.95, 0.35, 1.9, 0, -0.1, 0.9); box(hd, P, 0.7, 0.3, 0.3, 0, -0.1, 0.7);
    both(s => { box(hd, E, 0.12, 0.24, 0.5, s * 0.74, 0.45, 0.45); [[1.0, 0.24, V(s * 0.8, 1, -0.9), 2.6], [0.3, 0.2, V(s, 0.35, -0.7), 1.7], [-0.2, 0.16, V(s, -0.1, -0.6), 1.2]].forEach(([y, r, d, h]) => ice(hd, W, r, h, V(s * 0.55, y * 0.6 + 0.2, -0.4), d)); ice(hd, W, 0.1, 0.5, V(s * 0.4, 0.05, 2.3), V(0, -1, 0)); });
    const wings = []; both(s => { const w = grp(b, s * 1.1, 1.5, 0.6); w.userData.dyn = true; wings.push([w, s]); ball(w, J, 0.6, 0, 0, 0, 1, 1, 1, 8); beam(w, J, V(0, 0, 0), V(s * 2.6, 2.6, -0.5), 0.42, 0.28, 6); beam(w, J, V(s * 2.6, 2.6, -0.5), V(s * 5.6, 2.9, -1.4), 0.3, 0.14, 6);
      for (let i = 0; i < 6; i++) ice(w, [I, W, P][i % 3], 0.42 - i * 0.02, 4.6 - Math.abs(i - 2) * 0.45, V(s * (1.0 + i * 0.85), 1.2 + Math.min(1.5, i * 0.6), -0.3 - i * 0.18), V(s * (0.12 + i * 0.15), -0.75 + i * 0.1, -0.75)); });
    const tail = grp(b, 0, 0, -4.2); tail.userData.dyn = true; taper(tail, J, [V(0, 0, 0.6), V(0, -0.8, -1.6), V(0, -1.9, -3.4), V(0, -2.0, -5.4)], 1.15, 0.3, 14, 7); const end = grp(tail, 0, -2.0, -5.3); end.userData.dyn = true; [[0, 0, -1], [0.7, 0.2, -1], [-0.7, 0.2, -1], [0, 0.8, -1]].forEach(d => ice(end, W, 0.3, 1.9, V(0, 0, 0), V(...d)));
    Object.assign(g.userData, { body: b, arms });
    return done(g, t => { b.position.y = 5.4 + Math.sin(t * 1.3) * 0.1; nk.rotation.y = Math.sin(t * 0.6) * 0.22; jaw.rotation.x = 0.18 + Math.sin(t * 1.5) * 0.1; wings.forEach(([w, s]) => { w.rotation.z = s * (0.12 + Math.sin(t * 1.9) * 0.2); w.rotation.y = s * 0.15; }); tail.rotation.y = Math.sin(t * 1.0) * 0.28; end.rotation.y = Math.sin(t - 0.8) * 0.4; });
  }

  function atsani() { // อัสนี: หุ่นตัวต่อ 3 มือ แขนยาวถือดาบส้ม สีและชิ้นส่วนมาจากโมเดลที่เจ้าของเกมต่อเอง
    const g = new T.Group(), c = (x, o = {}) => mat(x, { m: 0.2, r: 0.42, ...o }), G = c('#0c8f3a'), R = c('#c21a20'), Y = c('#f2b81a'), K = c('#1a202b'), W = c('#c4cac6'), O = mat('#ff4a10', { glow: 0.6 }), P = mat('#5ee6ff', { glow: 1.8 }), E = mat('#ffe27a', { glow: 2.6 }), S = STEEL(), D = DARK(), C0 = { G, R, Y, K, W, S, D };
    brickLegs(g, C0);
    const b = grp(g, 0, 5.7, 0); // ลำตัวขาวสองท่อน คั่นแดง มีสันเหลืองกลาง
    fork(b, W, 1.55, 2.1, 0.8, 2, 0, 0.35, 0.1); slab(b, R, 1.7, 0.5, 0.8, 0, 1.5, 0); cyl(b, D, 0.6, 0.6, 0.9, 0, 1.2, -0.1, 0, 0, 0, 12);
    fork(b, W, 1.75, 2.8, 0.85, 3, 0, 2.8, 0.3); slab(b, D, 1.7, 1.9, 0.7, 0, 2.7, -0.45); link(b, Y, [V(0, 0.4, 0.72), V(0, 2.5, 0.95)], 0.5, 0.4);
    both(s => box(b, P, 0.14, 0.9, 0.08, s * 0.58, 2.9, 0.76)); link(b, R, [V(-0.35, 2.9, -0.8), V(-0.35, 3.9, -1.35), V(-0.35, 5.2, -1.1)], 1.1, 0.4); // แผ่นแดงหักมุมหลังคอ
    // หัว: แผ่นแดงสูงปลายแฉก มีสันขาวพาดหน้า
    const hd = grp(b, 0, 4.25, 0.15); cyl(hd, D, 0.42, 0.5, 0.6, 0, -0.05, 0, 0, 0, 0, 10); fork(hd, R, 1.45, 3.0, 0.75, 1, 0, 1.6, 0); link(hd, W, [V(0, -0.5, 0.62), V(0, 1.75, 0.62)], 0.4, 0.4);
    both(s => { slab(hd, K, 0.46, 0.4, 0.2, s * 0.42, 1.2, 0.4, 0, 0, 0, 0.05); box(hd, E, 0.32, 0.16, 0.1, s * 0.42, 1.2, 0.52); });
    // มือที่ 1: แขนยาวถือดาบ เขียว ขาว เหลือง ส้ม
    const arm = grp(b, -0.95, 3.55, -0.35); ball(arm, D, 0.5, 0, 0, 0); link(arm, G, [V(0, 0, 0), V(-1.3, 0.2, 0), V(-2.3, -0.75, 0.15)], 0.75, 0.8);
    const sw = along(arm, V(-2.3, -0.75, 0.2), V(-0.55, -0.6, 0.55)); ball(sw, D, 0.42, 0, 0, 0); fork(sw, G, 1.15, 1.9, 0.6, 3, 0, 0.8, 0); link(sw, W, [V(0, 1.1, 0.42), V(0, 2.5, 0.42)], 0.4, 0.34); fork(sw, Y, 1.2, 1.9, 0.6, 3, 0, 2.6, 0);
    slab(sw, S, 1.5, 0.26, 0.8, 0, 3.5, 0); fork(sw, O, 0.72, 4.4, 0.32, 1, 0, 5.6, 0); for (let i = 0; i < 6; i++) cyl(sw, P, 0.1, 0.1, 0.38, 0, 4.0 + i * 0.5, 0, Math.PI / 2, 0, 0, 8);
    // มือที่ 2 และ 3: ก้ามปล่อยไฟฟ้า ลูกไฟฟ้าลอยอยู่กลางก้าม
    const orbs = [], claws = []; both(s => { const a = clawArm(b, s, C0, s * 0.95, 2.6, 0.35); claws.push(a); const f = along(a, V(s * 1.9, -0.75, 0.35), V(s * 0.35, -0.75, 0.6)), o = grp(f, 0, 2.15, 0); o.userData.dyn = true; orbs.push(o); ball(o, P, 0.3, 0, 0, 0); ball(o, mat('#7feaff', { a: 0.28, glow: 2 }), 0.58, 0, 0, 0); });
    arm.userData.k = 2.3; Object.assign(g.userData, { body: b, arms: [arm, ...claws], twist: -1 });
    return done(g, t => { b.position.y = 5.7 + Math.sin(t * 1.4) * 0.06; hd.rotation.y = Math.sin(t * 0.6) * 0.35; arm.rotation.x = Math.sin(t * 1.1) * 0.08; orbs.forEach((o, i) => o.scale.setScalar(1 + Math.sin(t * 21 + i * 2) * 0.2 + Math.sin(t * 8 + i) * 0.15)); });
  }

  function sikon() { // สี่กร: หุ่นตัวต่อ 4 แขน สีและชิ้นส่วนมาจากโมเดลที่เจ้าของเกมต่อเอง
    const g = new T.Group(), c = (x, o = {}) => mat(x, { m: 0.2, r: 0.42, ...o }), G = c('#0c8f3a'), R = c('#c21a20'), Y = c('#f2b81a'), K = c('#1a202b'), W = c('#c4cac6'), O = mat('#ff3d08', { glow: 0.75 }), P = mat('#18a4ff', { glow: 1.3 }), E = mat('#ffe27a', { glow: 2.6 }), S = STEEL(), D = DARK();
    const C0 = { G, R, Y, K, W, S, D }; brickLegs(g, C0);
    const b = grp(g, 0, 5.7, 0); // ลำตัวผอมสูง แผ่นขาวซ้อนเขียว มีสันเหลืองกลางอก
    fork(b, W, 1.55, 2.1, 0.8, 2, 0, 0.35, 0.1); slab(b, G, 1.75, 1.0, 0.8, 0, 1.35, -0.25); cyl(b, D, 0.6, 0.6, 0.9, 0, 1.2, -0.05, 0, 0, 0, 12);
    plate(b, K, 1.9, 2.0, 1.2, 1.2, 1.1, 0, 2.55, -0.3); fork(b, W, 1.7, 2.6, 0.7, 3, 0, 2.65, 0.45); slab(b, G, 2.0, 2.4, 0.5, 0, 2.6, -1.0); vents(b, D, 1.2, 5, 0, 2.6, -1.28, 0.3);
    link(b, Y, [V(0, 0.5, 0.72), V(0, 2.4, 1.0)], 0.5, 0.4); both(s => { cyl(b, S, 0.13, 0.13, 0.12, s * 0.55, 3.0, 0.84, Math.PI / 2, 0, 0, 6); box(b, P, 0.12, 0.7, 0.08, s * 0.55, 2.2, 0.83); });
    const hd = grp(b, 0, 4.05, 0); cyl(hd, D, 0.42, 0.5, 0.5, 0, 0, 0, 0, 0, 0, 10); fork(hd, Y, 1.35, 1.9, 0.95, 1, 0, 1.05, 0); link(hd, mat('#ff9d12', { m: 0.2, r: 0.4 }), [V(0, 1.35, 0.6), V(0, 0.1, 0.72)], 0.36, 0.34); both(s => { slab(hd, K, 0.42, 0.34, 0.2, s * 0.4, 0.95, 0.5, 0, 0, 0, 0.05); box(hd, E, 0.3, 0.14, 0.1, s * 0.4, 0.95, 0.62); });
    const arms = [];
    both(s => { const a = grp(b, s * 1.35, 3.3, 0); arms.push(a); ball(a, D, 0.62, 0, 0, 0); link(a, G, [V(0, 0, 0), V(s * 1.0, 0.65, 0), V(s * 2.0, 0.5, 0.15)], 0.9, 0.95); ball(a, D, 0.55, s * 2.1, 0.5, 0.2); });
    // แขนบนขวา: ดาบไฟ
    const sw = along(arms[0], V(-2.15, 0.5, 0.25), V(-0.62, 0.62, 0.45)); fork(sw, K, 1.1, 1.9, 0.75, 3, 0, 0.6, 0); slab(sw, S, 1.7, 0.3, 0.9, 0, 1.55, 0); fork(sw, O, 0.8, 5.2, 0.34, 1, 0, 4.1, 0);
    for (let i = 0; i < 8; i++) cyl(sw, E, 0.12, 0.12, 0.42, 0, 2.0 + i * 0.5, 0, Math.PI / 2, 0, 0, 10);
    const fire = []; for (let i = 0; i < 7; i++) { const q = grp(sw, 0, 1.9 + i * 0.7, 0); fire.push(q); [['#ff4a08', 0.2, 0.72, 1.7]].forEach(([k, o, r, h]) => put(q, new T.ConeGeometry(r, h, 9, 1, true), mat(k, { a: o, glow: 1.3, two: true }), 0, h * 0.35, 0)); }
    // แขนบนซ้าย: ปืนใหญ่พลาสม่า แฉกแดงบนล่าง ปลายเป็นกลีบแดงเขียว
    const gun = along(arms[1], V(2.15, 0.45, 0.3), V(0.12, -0.32, 0.95)); fork(gun, Y, 1.5, 1.7, 0.8, 3, 0, 0.5, 0); cyl(gun, K, 0.5, 0.58, 1.9, 0, 1.9, 0, 0, 0, 0, 14); [1.3, 1.9, 2.5].forEach(y => ring(gun, P, 0.56, 0.06, 0, y, 0, Math.PI / 2));
    both(k => { link(gun, R, [V(k * 0.5, 0.9, 0), V(k * 1.25, 1.9, 0), V(k * 1.1, 3.1, 0)], 0.42, 0.7); link(gun, k > 0 ? G : R, [V(0, 2.5, k * 0.45), V(0, 3.3, k * 0.95), V(0, 4.3, k * 0.75)], 0.34, 0.3); });
    [[0, 1], [0, -1]].forEach(([, k]) => { slab(gun, k > 0 ? G : R, 1.15, 1.0, 0.24, 0, 3.3, k * 0.9, 0, 0, 0, 0.06); slab(gun, k > 0 ? G : R, 1.0, 0.9, 0.22, 0, 4.0, k * 0.78, -k * 0.2, 0, 0, 0.06); });
    const orb = grp(gun, 0, 3.7, 0); orb.userData.dyn = true; ball(orb, P, 0.48, 0, 0, 0); ball(orb, mat('#7feaff', { a: 0.28, glow: 2 }), 0.82, 0, 0, 0);
    // แขนล่างคู่: ก้ามหักมุมสองนิ้ว
    const low = []; both(s => { const a = clawArm(b, s, C0, s * 0.95, 1.75, 0.15); low.push(a); arms.push(a); });
    arms[0].userData.k = -1.5; arms[1].userData.k = 0.35; Object.assign(g.userData, { body: b, arms, four: true, twist: -1 });
    return done(g, t => {
      b.position.y = 5.7 + Math.sin(t * 1.3) * 0.06; hd.rotation.y = Math.sin(t * 0.55) * 0.35; low.forEach((a, i) => { a.rotation.x = Math.sin(t * 1.3 + i * 2) * 0.1; a.rotation.z = Math.sin(t * 0.9 + i) * 0.05; });
      fire.forEach((q, i) => { q.scale.set(1 + Math.sin(t * 17 + i * 2) * 0.16, 1 + Math.sin(t * 23 + i * 1.7) * 0.3, 1 + Math.cos(t * 19 + i) * 0.16); q.rotation.y = t * 3 + i; }); orb.scale.setScalar(1 + Math.sin(t * 6) * 0.12);
    });
  }

  // sky = สีท้องฟ้าและหมอก, glow = สีแสงประจำตัว, stat = [พลัง, ความเร็ว, เกราะ] เต็ม 10
  return [
    { id: 'prateep', side: 'robot', name: 'ประทีป', from: 'หุ่นยามประภาคาร', h: 84, stat: [6, 6, 6], sky: '#1d2a38', glow: '#ffb457', move: 'แตรหมอกคำราม', text: 'หุ่นเฝ้าชายฝั่ง หัวเป็นตะเกียงในกรงเหล็ก ยิงคลื่นเสียงจากแขนขวา แล้วเหวี่ยงสมอด้ามยาวซ้ำ', build: prateep },
    { id: 'khuean-phet', side: 'robot', name: 'เขื่อนเพชร', from: 'หุ่นกำแพงเขื่อน', h: 70, stat: [7, 2, 10], sky: '#2b2a2c', glow: '#ff8a4a', move: 'เปิดประตูน้ำ', text: 'ร่างคอนกรีตหนาที่สุดในทีม ใช้บานประตูน้ำเหล็กเป็นโล่คู่ และทุบด้วยหมัดขนาดเท่าตึกแถว', build: khuean },
    { id: 'rang-lek', side: 'robot', name: 'รางเหล็ก', from: 'หุ่นหัวรถจักรศึก', h: 80, stat: [9, 7, 6], sky: '#2a211f', glow: '#ff7a3c', move: 'หมัดกันชนไอน้ำ', text: 'เผาเตาไฟในท้องจนแดงแล้วพุ่งชนด้วยลิ่มหน้าอก ตามด้วยหมัดลูกสูบที่ยืดได้', build: rang },
    { id: 'panchan', side: 'robot', name: 'ปั้นจั่น', from: 'หุ่นเครนนักล่า', h: 96, stat: [8, 5, 4], sky: '#252a24', glow: '#f2c037', move: 'ลูกตุ้มถล่ม', text: 'สูงที่สุดในทีม แขนบูมคว้าศัตรูจากระยะไกล แล้วฟาดด้วยลูกตุ้มหนาม แต่ขาโครงถักเปราะ', build: panchan },
    { id: 'sai-chon', side: 'robot', name: 'สายชล', from: 'หุ่นเรือหางยาว', h: 82, stat: [6, 9, 4], sky: '#152c2c', glow: '#5fe0c4', move: 'ลำแสงกระดูกงู', text: 'เร็วที่สุดในทีมหุ่น ฟันด้วยใบพายคมสองมือติดกัน ฟาดซ้ำด้วยหางใบพัด แล้วเปิดกาบเรือที่อกยิงลำแสงปิดท้าย', build: saichon },
    { id: 'thawarabal', side: 'robot', name: 'ทวารบาล', from: 'หุ่นประตูเมืองโบราณ', h: 92, stat: [9, 3, 9], sky: '#26262b', glow: '#e8bd55', move: 'กระบองทลายกำแพง', text: 'ประตูเมืองเก่าที่ลุกขึ้นยืนเฝ้าเมือง เกราะหินซ้อนหลายชั้น ฟาดกระบองแปดเหลี่ยมหนักจนพื้นยุบ', build: thawan },
    { id: 'dindin', side: 'robot', name: 'ดินดิน', from: 'หุ่นแปลงร่างจรวด', h: 86, stat: [6, 7, 5], sky: '#23291d', glow: '#ff8a3a', move: 'จรวดแดงคู่', text: 'ป้อมปืนหมุนได้ 2 ลำกล้อง ลำแสงโดนครั้งเดียวล้ม ตอนบินไม่มีใครทำร้ายได้ ปลอมเป็นสัตว์ประหลาดได้', build: dindin },
    { id: 'si-kon', side: 'robot', name: 'สี่กร', from: 'หุ่นตัวต่อ 4 แขน', h: 88, stat: [8, 6, 5], sky: '#1c2630', glow: '#58dcff', move: 'ปืนใหญ่พลาสม่า', text: 'แขนหนึ่งยิงปืนใหญ่พลาสม่า อีกแขนฟันด้วยดาบไฟ และมีก้ามคู่ล่างไว้คีบศัตรู', build: sikon },
    { id: 'weha', side: 'robot', name: 'เวหา', from: 'หุ่นตัวต่อมีปีก', h: 86, stat: [7, 8, 4], sky: '#241f36', glow: '#c184ff', move: 'คลื่นพลังงาน', text: 'กางปีกบินขึ้นฟ้า ล่องหน ปล่อยคลื่นพลังงาน และใช้ก้ามตีได้ทั้งบนพื้นและกลางอากาศ', build: weha },
    { id: 'atsani', side: 'robot', name: 'อัสนี', from: 'หุ่นตัวต่อ 3 มือ', h: 87, stat: [8, 7, 4], sky: '#16283a', glow: '#6fe9ff', move: 'คลื่นไฟฟ้า', text: 'สองมือปล่อยคลื่นไฟฟ้า มือที่สามเป็นดาบไว้ฟัน และกระโดดข้ามศัตรูได้', build: atsani },
    { id: 'makorn', side: 'robot', name: 'มกร', from: 'สัตว์ยักษ์ 3 ร่าง', h: 90, stat: [9, 5, 7], sky: '#2e2016', glow: '#ffa53a', move: 'ลำแสงพิฆาต', text: 'พ่นลำแสงจากปาก โดนครั้งเดียวล้ม แปลงร่างเป็นหุ่นเหล็กหรือมังกรน้ำแข็งที่แช่แข็งสัตว์ประหลาดได้', build: makorn },
    { id: 'makorn-iron', side: 'form', name: 'มกร', glow: '#ffa53a', build: makornIron }, { id: 'makorn-ice', side: 'form', name: 'มกร', glow: '#8fe4ff', build: makornIce },
    { id: 'hin-ngok', side: 'monster', name: 'หินงอก', from: 'อสูรถ้ำหลังผลึก', h: 72, stat: [8, 3, 10], sky: '#2c241b', glow: '#f0a03c', move: 'ผลึกแทงดิน', text: 'หลับอยู่ใต้ภูเขามานับพันปี ผลึกบนหลังแตกคมและงอกใหม่ได้ทุกครั้งที่ถูกทุบ', build: hinngok },
    { id: 'kab-phrai', side: 'monster', name: 'กาบพราย', from: 'ซากไม้ผีสิง', h: 84, stat: [6, 4, 6], sky: '#1c261c', glow: '#b4ee62', move: 'สปอร์กลืนเมือง', text: 'ซากต้นไม้ที่เชื้อราเข้าครอง ปล่อยสปอร์จากซี่โครงกลวง และฉีกเหล็กด้วยเล็บราก', build: kabphrai },
    { id: 'mot-mek', side: 'monster', name: 'มอดเมฆ', from: 'ผีเสื้อกลางคืนปีกขาด', h: 88, stat: [6, 10, 3], sky: '#271e30', glow: '#ff5c9c', move: 'พายุเถ้าปีก', text: 'ซ่อนตัวในเมฆฝนแล้วโฉบลงมา เร็วที่สุดในบรรดาทั้งหมด เถ้าจากปีกทำให้หุ่นมองไม่เห็น', build: motmek },
    { id: 'roi-plong', side: 'monster', name: 'ร้อยปล้อง', from: 'ตะขาบใต้ถนน', h: 90, stat: [9, 8, 5], sky: '#2a1a1c', glow: '#ff5a3c', move: 'คีมงับรัดตัว', text: 'มุดดินขึ้นกลางถนน ชูหัวสูงเท่าตึก รัดเหยื่อทั้งตัวแล้วตัดเกราะด้วยเขี้ยวคีม', build: roiplong },
  ];
})();
