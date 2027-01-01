// รวมชิ้นส่วนนิ่งของโมเดลให้เหลือไม่กี่ชิ้น มือถือจะได้วาดหุ่นหลายตัวพร้อมกันไหว
// หาว่าข้อต่อไหนขยับจาก tick() แล้วรวมชิ้นที่เหลือเข้ากับข้อต่อที่ใกล้ที่สุด สี ความเงา และแสงเก็บไว้ในจุดยอด
const Baker = (() => {
  const T = THREE, cache = {}, pool = {};
  const HEAD = `varying vec3 vQ; varying vec4 vA;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
  const DIRT = `if (vA.z < .01) {
  if (vA.w > .5) { float a=n3(vQ*2.2),r=1.-abs(n3(vQ*5.)*2.-1.); diffuseColor.rgb*=.35+.7*a+.5*r*r; }
  else { float a=n3(vQ*1.7+3.); vec3 c=abs(fract(vQ*.85+.21)-.5); float ln=1.-smoothstep(0.,.025,min(c.x,min(c.y,c.z)));
    diffuseColor.rgb*=.62+.55*a; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.065,.03),smoothstep(.6,.78,a)*.75); diffuseColor.rgb*=1.-ln*.6; } }`;
  const shared = side => {
    const m = new T.MeshStandardMaterial({ vertexColors: true, side });
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aA; varying vec3 vQ; varying vec4 vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position; vA = aA;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + DIRT)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vA.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vA.y;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor * vA.z;');
    };
    m.customProgramCacheKey = () => 'baked';
    return m;
  };
  const ONE = shared(T.FrontSide), TWO = shared(T.DoubleSide), GHOST = new T.MeshBasicMaterial({ color: '#8fd8ff', transparent: true, opacity: 0.09, blending: T.AdditiveBlending, depthWrite: false });

  const merge = list => { // list: [geometry, matrix, material]
    const P = [], N = [], C = [], A = [], v = new T.Vector3(), nm = new T.Matrix3();
    for (const [g0, mx, m] of list) {
      const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (m.flatShading) g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal; nm.getNormalMatrix(mx); const flip = mx.determinant() < 0;
      for (let i = 0; i < p.count; i++) {
        const k = flip ? i - i % 3 + (2 - i % 3) : i;
        v.fromBufferAttribute(p, k).applyMatrix4(mx); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, k).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
        C.push(m.color.r, m.color.g, m.color.b); A.push(m.roughness, m.metalness, m.emissiveIntensity > 0 && m.emissive.getHex() ? m.emissiveIntensity : 0, m.customProgramCacheKey() === 'skin' ? 1 : 0);
      }
      g.dispose();
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('aA', new T.Float32BufferAttribute(A, 4));
    return g;
  };
  const nodes = g => { const a = []; g.traverse(o => a.push(o)); return a; };

  function plan(id) {
    const g = GIANTS.find(x => x.id === id).build(), all = nodes(g), snap = () => all.map(o => { o.updateMatrix(); return [...o.matrix.elements, o.visible ? 1 : 0]; });
    g.userData.tick(0); const base = snap(), dyn = new Set([g]);
    all.forEach(o => { if (o.userData.dyn || o === g.userData.body || g.userData.arms?.includes(o)) dyn.add(o); });
    const look = t => { g.userData.tick(t); snap().forEach((m, i) => { if (m.some((q, j) => Math.abs(q - base[i][j]) > 1e-5)) dyn.add(all[i]); }); };
    [0.7, 1.9, 3.3, 5.1, 7.7].forEach(look); if (g.userData.fire) { g.userData.fire(); [8.0, 8.6, 9.2].forEach(look); }
    g.userData.tick(20); g.updateMatrixWorld(true);
    const jobs = new Map(), drop = [], inv = new T.Matrix4();
    all.forEach((o, i) => {
      if (!o.isMesh || o.material.transparent || o.geometry.attributes.position.version > 0) return;
      let d = o; while (!dyn.has(d)) d = d.parent;
      const two = o.material.side === T.DoubleSide, key = all.indexOf(d) + (two ? 'b' : 'a');
      if (!jobs.has(key)) jobs.set(key, { at: all.indexOf(d), two, list: [] });
      jobs.get(key).list.push([o.geometry, inv.copy(d.matrixWorld).invert().multiply(o.matrixWorld).clone(), o.material]); drop.push(i);
    });
    g.updateMatrixWorld(true); const box = new T.Box3().setFromObject(g);
    return { drop, parts: [...jobs.values()].map(j => ({ at: j.at, two: j.two, geo: merge(j.list) })), h: Math.min(16, box.max.y) };
  }

  // ยืมโมเดลหนึ่งตัวจากคลัง ถ้าไม่มีว่างก็สร้างใหม่
  function get(id) {
    const free = (pool[id] ??= []).pop(); if (free) { free.root.visible = true; free.reset(); return free; }
    const p = cache[id] ??= plan(id), g = GIANTS.find(x => x.id === id).build(), all = nodes(g), U = g.userData, keep = new Set(p.parts.map(q => q.at));
    p.parts.forEach(q => { const at = all[q.at], m = q.two ? TWO : ONE; if (at.isMesh) { at.geometry.dispose(); at.geometry = q.geo; at.material = m; } else { const o = new T.Mesh(q.geo, m); o.castShadow = o.receiveShadow = true; at.add(o); } });
    p.drop.forEach(i => { if (!keep.has(i) || !all[i].isMesh) { all[i].parent.remove(all[i]); } });
    const root = new T.Group(); root.add(g); g.rotation.order = 'YXZ';
    const joints = [U.body, ...(U.arms || [])].filter(Boolean), rest = joints.map(o => o.rotation.clone());
    const v = { id, root, g, h: p.h, phase: 0, walk: 0, hit: 0, t: Math.random() * 50, 
      // 0 เห็นปกติ, 1 โปร่งแสง (ตัวเราเองตอนล่องหน), 2 มองไม่เห็น (คนอื่นล่องหน)
      seen: 0, see(k) { if (k === v.seen) return; v.seen = k; root.visible = k < 2; g.traverse(o => { if (!o.isMesh || (o.material.transparent && o.material !== GHOST)) return; o.userData.mat ??= o.material; o.material = k ? GHOST : o.userData.mat; o.castShadow = !k; }); },
      reset() { v.see(0); v.phase = v.walk = v.hit = 0; v.atk = -1; v.form = 0; U.aim = U.gun = undefined; if (U.morph) U.m = 0; g.rotation.set(0, 0, 0); g.position.set(0, 0, 0); root.scale.setScalar(1); }, atk: -1, fire: U.fire,
      // speed = ความเร็วเดินจริง, wind = 0..1 กำลังง้างท่า
      step(dt, speed, wind = 0) {
        v.t += dt; if (U.morph) { U.m += Math.max(-dt / 0.7, Math.min(dt / 0.7, v.form - U.m)); speed *= 1 - U.m; }
        v.walk += (Math.min(1, speed / 6) - v.walk) * Math.min(1, dt * 8); v.phase += dt * (1.6 + speed * 0.42) * (v.walk > 0.02 ? 1 : 0);
        joints.forEach((o, i) => o.rotation.copy(rest[i])); U.tick(v.t);
        const s = Math.sin(v.phase), amp = id === 'hin-ngok' ? 0.2 : 0.46; U.legs?.forEach((L, i) => { L.rotation.x = (i % 2 ? -s : s) * amp * v.walk; });
        let k = 0; if (v.atk >= 0) { v.atk += dt / 0.42; k = v.atk < 0.35 ? -v.atk / 0.35 * 0.5 : Math.sin((v.atk - 0.35) / 0.65 * Math.PI); if (v.atk >= 1) v.atk = -1; }
        const side = v.side || 1, b = U.body; if (b) { b.rotation.y += -s * 0.1 * v.walk + k * 0.7 * side * (U.twist || 1) * (v.punch === false ? 0.15 : 1); b.rotation.x += k * (v.punch === false ? -0.08 : 0.22) - wind * 0.25; }
        U.arms?.forEach((a, i) => { const rt = U.four ? i % 2 : i, up = U.fly ? 1 : 1 - (U.m || 0), mine = ((rt ? 1 : -1) === side ? 1 : 0.15) * up; a.rotation.x += (rt ? s : -s) * 0.3 * v.walk - k * (a.userData.k ?? 1.35) * mine - wind * 0.9; });
        v.hit = Math.max(0, v.hit - dt * 5); g.position.y = Math.abs(Math.cos(v.phase)) * 0.28 * v.walk; g.position.z = (b ? 0.8 : 2.4) * k - wind * 0.8 - v.hit * 0.5;
        g.rotation.z = s * 0.025 * v.walk; g.rotation.x = (b ? 0 : k * 0.3 - wind * 0.2) - v.hit * 0.09;
        // ร่างจรวด: เอนทั้งตัวไปข้างหน้าแล้วลอยขึ้น
        if (U.morph && U.m > 0) { const e = U.m * U.m * (3 - 2 * U.m); if (U.fly) { g.rotation.x += e * 0.42; g.position.y += e * (8 + Math.sin(v.t * 2) * 0.4); g.position.z -= e * 3; } else { g.rotation.x += e * 1.52; g.position.y += e * (15 + Math.sin(v.t * 2) * 0.3); g.position.z -= e * 6; } }
      } };
    v.reset(); return v;
  }
  const put = v => { v.root.parent?.remove(v.root); pool[v.id].push(v); };
  return { get, put, plan: id => cache[id] ??= plan(id), cache };
})();
