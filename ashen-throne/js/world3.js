// The frozen lake: the third arena.  Outdoors, at the end of a winter day - black ice swept half clear by the wind, a shore of
// drifted snow and dark conifers all round it, the hunter's camp on the far bank with its fire, and snow coming down the whole time.
// Nothing here is shared with the hall or the cathedral except the interface main.js expects of a world.
import * as THREE from 'three';
import { softTexture } from './fx.js';

const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V3 = THREE.Vector3;
const SUN = new V3(0.75, 0.23, -0.66).normalize(); // where the last of the light is in the sky photograph

// cheap value noise, enough to roll a shoreline
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v; }
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.17;
export function shoreH(x, z) { // height of the ground: flat on the lake, a bank at the edge, low hills behind
  const r = Math.hypot(x, z), e = clamp((r - 20.3) / 9, 0, 1), s = e * e * (3 - 2 * e), f = clamp((r - 30) / 70, 0, 1);
  return s * (0.9 + 1.6 * fbm(x * 0.06 + 7, z * 0.06 + 3)) + f * f * 16 * fbm(x * 0.018 + 1, z * 0.018 + 9) + s * 0.25 * noise(x * 0.5, z * 0.5);
}

function heightToNormal(src, strength) {
  const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data, out = document.createElement('canvas'); out.width = w; out.height = h;
  const o = out.getContext('2d'), img = o.createImageData(w, h), H = (x, y) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255; }
  o.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(out); t.anisotropy = 8; return t;
}

// The ice, painted once: deep blue-black where the wind has swept it, grey-white where snow has stuck, and across all of it
// the long pale fractures of a lake that has frozen, moved and frozen again.  One picture for the whole lake (no tiling).
function iceTextures(S) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, cc = mk(), cr = mk(), ch = mk();
  const x = cc.getContext('2d'), r = cr.getContext('2d'), h = ch.getContext('2d'), C = S / 2, M = S / 46; // 46 m across
  x.fillStyle = '#0d1a22'; x.fillRect(0, 0, S, S); r.fillStyle = '#262626'; r.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
  // depth: lighter, greener shallows towards the shore; darker over the deep middle
  { const g = x.createRadialGradient(C, C, 2 * M, C, C, 22 * M); g.addColorStop(0, 'rgba(4,10,16,0.55)'); g.addColorStop(0.6, 'rgba(14,34,44,0.0)'); g.addColorStop(1, 'rgba(60,92,100,0.5)'); x.fillStyle = g; x.fillRect(0, 0, S, S); }
  // trapped air: clouds of white bubbles under the surface
  for (let i = 0; i < 900; i++) { const px = Math.random() * S, py = Math.random() * S, n = 3 + Math.random() * 14, sp = rnd(4, 26); x.fillStyle = 'rgba(190,215,225,' + rnd(0.03, 0.12) + ')';
    for (let k = 0; k < n; k++) { x.beginPath(); x.arc(px + rnd(-sp, sp), py + rnd(-sp, sp), rnd(0.6, 2.6), 0, 6.3); x.fill(); } }
  // fractures: a few great ones right across, each with feathered side-cracks; then many small
  const crack = (x0, y0, a, len, w, depth) => { let px = x0, py = y0; const pts = [[px, py]]; for (let s = 0; s < len; s += 9) { a += rnd(-0.22, 0.22); px += Math.cos(a) * 9; py += Math.sin(a) * 9; pts.push([px, py]);
      if (depth > 0 && Math.random() < 0.05) crack(px, py, a + (Math.random() < 0.5 ? 1 : -1) * rnd(0.5, 1.2), len * rnd(0.15, 0.4), w * 0.55, depth - 1); }
    for (const [g, col, lw] of [[x, 'rgba(120,160,175,0.10)', w * 6], [x, 'rgba(200,225,235,0.42)', w * 0.8], [r, 'rgba(120,120,120,0.6)', w * 2.2], [h, 'rgba(40,40,40,0.9)', w * 1.2]]) { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); } };
  for (let i = 0; i < 5; i++) { const a = rnd(0, 6.283); crack(C + Math.cos(a + 2.6) * S * 0.5, C + Math.sin(a + 2.6) * S * 0.5, a + rnd(-0.3, 0.3), S * 1.1, rnd(1.6, 2.8), 2); }
  for (let i = 0; i < 26; i++) crack(Math.random() * S, Math.random() * S, rnd(0, 6.283), rnd(60, 260), rnd(0.5, 1.0), 1);
  // skate-scuffed frost: fine pale scratches all one way, as the wind lays them
  x.strokeStyle = 'rgba(200,220,230,0.05)'; x.lineWidth = 1; for (let i = 0; i < 2600; i++) { const px = Math.random() * S, py = Math.random() * S, l = rnd(10, 70); x.beginPath(); x.moveTo(px, py); x.lineTo(px + l, py + l * 0.22); x.stroke(); }
  // snow lying on it: long drifts stretched down-wind, thick towards the shore, and a hard rim of it all round
  const drift = (px, py, len, wd, a) => { for (const [g, c0, c1] of [[x, 'rgba(214,224,232,' + a + ')', 'rgba(214,224,232,0)'], [r, 'rgba(235,235,235,' + Math.min(1, a * 1.3) + ')', 'rgba(235,235,235,0)'], [h, 'rgba(235,235,235,' + a * 0.7 + ')', 'rgba(235,235,235,0)']]) {
      g.save(); g.translate(px, py); g.rotate(0.22); g.scale(len / wd, 1); const gr = g.createRadialGradient(0, 0, 0, 0, 0, wd); gr.addColorStop(0, c0); gr.addColorStop(0.55, c0.replace(/[\d.]+\)$/, (a * 0.5) + ')')); gr.addColorStop(1, c1); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, wd, 0, 6.3); g.fill(); g.restore(); } };
  for (let i = 0; i < 420; i++) { const a = rnd(0, 6.283), rr = Math.pow(Math.random(), 0.5) * 23 * M, px = C + Math.cos(a) * rr, py = C + Math.sin(a) * rr, edge = rr / (23 * M); drift(px, py, rnd(1.5, 7) * M, rnd(0.3, 1.2) * M, rnd(0.3, 0.7) * (0.4 + 0.6 * edge)); }
  for (const [g, c] of [[x, '226,233,239'], [r, '240,240,240'], [h, '250,250,250']]) { const gr = g.createRadialGradient(C, C, 18.6 * M, C, C, 21.4 * M); gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.55, 'rgba(' + c + ',0.75)'); gr.addColorStop(1, 'rgba(' + c + ',1)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); }
  const tc = new THREE.CanvasTexture(cc), tr = new THREE.CanvasTexture(cr); tc.colorSpace = THREE.SRGBColorSpace; tc.anisotropy = 16; tr.anisotropy = 8;
  return { map: tc, rough: tr, normal: heightToNormal(ch, 3.2) };
}

// One conifer, as a single geometry with vertex colours: a trunk, and tier on tier of drooping boughs each carrying its load of snow.
// Every tier is a cone whose lower half is cut into ragged hanging sprays by an alpha fringe, so the outline is needles, not a solid.
function fringeTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.fillStyle = '#fff'; x.fillRect(0, 0, S, S * 0.38);
  for (let i = 0; i < 150; i++) { const px = Math.random() * S, len = S * (0.2 + Math.random() * 0.62), w = 2 + Math.random() * 9; x.beginPath(); x.moveTo(px - w, S * 0.3); x.quadraticCurveTo(px + rnd(-10, 10), S * 0.3 + len * 0.6, px + rnd(-14, 14), S * 0.3 + len); x.quadraticCurveTo(px + rnd(-6, 6), S * 0.3 + len * 0.6, px + w, S * 0.3); x.fill();
    for (let k = 0; k < 5; k++) { const t = 0.25 + Math.random() * 0.7, bx = px + rnd(-4, 4), by = S * 0.3 + len * t, l2 = rnd(8, 26), sd = Math.random() < 0.5 ? 1 : -1; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + sd * l2, by + l2 * 0.8); x.lineTo(bx + sd * l2 * 0.4, by + l2 * 0.2); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function coniferGeo(seed) {
  const R = (a, b) => { seed = (seed * 9301 + 49297) % 233280; return a + seed / 233280 * (b - a); };
  const pos = [], col = [], uvs = [], idx = [], push = (g, cfn, solid) => { const p = g.attributes.position, u = g.attributes.uv, base = pos.length / 3, c = new THREE.Color(); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); if (solid) uvs.push(0.5, 0.99); else uvs.push(u.getX(i) * 3, u.getY(i)); cfn(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); } const ix = g.index.array; for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base); g.dispose(); };
  const Ht = R(10, 17), tiers = Math.round(Ht * 1.5), baseR = Ht * R(0.15, 0.2);
  push(new THREE.CylinderGeometry(0.05, Ht * 0.02 + 0.1, Ht, 7, 1).translate(0, Ht / 2, 0), c => c.setRGB(0.045, 0.036, 0.03), true);
  for (let t = 0; t < tiers; t++) { const k = t / (tiers - 1), y = Ht * (0.13 + 0.86 * k), rad = baseR * Math.pow(1 - k, 0.8) * R(0.7, 1.2) + 0.12, hgt = Ht * 0.17 * (1 - k * 0.55) * R(0.85, 1.2), seg = 12;
    const g = new THREE.ConeGeometry(rad, hgt, seg, 4, true), p = g.attributes.position, ph = R(0, 6.283), ox = R(-0.18, 0.18) * (1 - k), oz = R(-0.18, 0.18) * (1 - k);
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), a = Math.atan2(pz, px), rr = Math.hypot(px, pz), low = clamp(0.5 - py / hgt, 0, 1), jag = 1 + 0.42 * Math.sin(a * 4 + ph) * low + 0.22 * Math.sin(a * 9 + ph * 2) * low; p.setXYZ(i, px * jag, py - low * low * rr * 0.36, pz * jag); }
    g.translate(ox, y, oz); g.computeVertexNormals(); const load = R(0.15, 1);
    push(g, (c, px, py, pz) => { const up = clamp((py - (y - hgt / 2)) / hgt, 0, 1), sn = clamp((up * 1.7 - 0.55 + (hash(px * 2.3 + t, pz * 2.3) - 0.5) * 0.9) * load, 0, 1) * (0.5 + 0.5 * k), d = 0.75 + 0.5 * hash(px * 5, pz * 5 + t); c.setRGB((0.02 + 0.5 * sn) * (sn > 0.1 ? 1 : d), (0.036 + 0.52 * sn) * (sn > 0.1 ? 1 : d), (0.028 + 0.57 * sn) * (sn > 0.1 ? 1 : d)); }, false); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildTundra(scene, H, Q, fire, smoke) {
  const W = { t: 0, braziers: [], candleLit: 1, flare: 0, dim: 1, storm: 0, wind: new V3(1, 0, 0.25).normalize(), holes: [], fireNow: [3.4, 1.3, 0.3], seat: { y: 0.55, z: -25.6, front: -24.6, plinth: 0 }, snow: true };
  const add = (geo, mat, x, y, z, sh = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; scene.add(m); return m; };
  for (const t of [H.snowD, H.snowN, H.snowA, H.barkD, H.barkN, H.barkA]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } H.snowD.colorSpace = H.barkD.colorSpace = THREE.SRGBColorSpace;

  // ---------- sky: the photograph, with haze laid over the horizon that thickens when the weather closes in ----------
  H.sky.colorSpace = THREE.SRGBColorSpace;
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tSky: { value: H.sky }, uTint: { value: new THREE.Color(1, 1, 1) }, uFog: { value: new THREE.Color(0x8a97a6) }, uHaze: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vD; void main(){ vUv=uv; vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D tSky; uniform vec3 uTint,uFog; uniform float uHaze; varying vec2 vUv; varying vec3 vD;
      void main(){ vec3 c=texture2D(tSky,vUv).rgb*uTint; float hz=clamp(uHaze+(1.0-smoothstep(-0.02,0.16,vD.y))*0.85,0.0,1.0); gl_FragColor=vec4(mix(c,uFog,hz),1.0); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(330, 48, 24), skyMat); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  // ---------- the lake ----------
  const it = iceTextures(Q.shadow >= 2048 ? 2048 : 1024);
  const iceMat = W.iceMat = new THREE.MeshPhysicalMaterial({ map: it.map, roughnessMap: it.rough, roughness: 1, metalness: 0, normalMap: it.normal, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 0.6, clearcoat: 0.16, clearcoatRoughness: 0.42 });
  { const g = new THREE.CircleGeometry(23, 72).rotateX(-Math.PI / 2), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 46 + 0.5, 0.5 - p.getZ(i) / 46); const m = add(g, iceMat, 0, 0, 0, false); m.receiveShadow = true; W.ice = m; }

  // ---------- the shore: banked snow rising into low hills ----------
  const snowMat = new THREE.MeshStandardMaterial({ map: H.snowD, normalMap: H.snowN, roughnessMap: H.snowA, aoMap: null, roughness: 1, metalness: 0, color: 0xdfe6ee, envMapIntensity: 0.7, normalScale: new THREE.Vector2(1.3, 1.3) });
  { const NR = 34, NS = 112, pos = [], uv = [], idx = [];
    for (let j = 0; j <= NR; j++) { const k = j / NR, r = 20.2 + Math.pow(k, 1.9) * 150; for (let i = 0; i <= NS; i++) { const a = i / NS * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r; pos.push(x, j === 0 ? -0.04 : shoreH(x, z), z); uv.push(x * 0.14, z * 0.14); } }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NS; i++) { const a = j * (NS + 1) + i, b = a + NS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = add(g, snowMat, 0, 0, 0, false); m.receiveShadow = true; }

  // ---------- things on the bank ----------
  const prep = (src, size) => { const o = src.clone(true), holder = new THREE.Group(); holder.add(o); o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; if (m.material) { m.material = m.material.clone(); m.material.envMapIntensity = 0.5; } } });
    const box = new THREE.Box3().setFromObject(o), sz = box.getSize(new V3()), sc = size / Math.max(sz.x, sz.y, sz.z); holder.scale.setScalar(sc); o.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2); return holder; };
  const put = (src, size, r, a, sink = 0.1, ry = rnd(0, 6.283), tilt = 0) => { const h = prep(src, size), x = Math.sin(a) * r, z = Math.cos(a) * r; h.position.set(x, shoreH(x, z) - sink * size, z); h.rotation.set(tilt ? rnd(-tilt, tilt) : 0, ry, tilt ? rnd(-tilt, tilt) : 0); scene.add(h); return h; };
  // a cap of snow for whatever lies out in the weather: a flattened dome sat on its top
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe4eaf1, roughness: 1, normalMap: H.snowN, normalScale: new THREE.Vector2(0.8, 0.8), envMapIntensity: 0.6 });
  const cap = (x, y, z, rx, ry, rz) => { const m = add(new THREE.SphereGeometry(1, 14, 8, 0, 6.283, 0, 1.45), capMat, x, y, z, false); m.scale.set(rx, ry, rz); m.rotation.y = rnd(0, 6.28); return m; };
  const camp = a => Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI) > 2.75; // the far bank, kept clear for the camp
  for (let i = 0; i < 22; i++) { const a = rnd(0, 6.283); if (camp(a)) continue; const r = rnd(21.6, 31), s = rnd(1.1, 3.4), o = put(H.rock, s, r, a, 0.3); cap(o.position.x + W.wind.x * s * 0.3, o.position.y + s * 0.02, o.position.z + W.wind.z * s * 0.3, s * 0.75, s * 0.2, s * 0.6); } // a drift banked against the lee of each rock
  for (let i = 0; i < 9; i++) { const a = rnd(0, 6.283); if (camp(a)) continue; put(H.trunk, rnd(4, 6.5), rnd(22.5, 34), a, 0.03, rnd(0, 6.28), 0.06); }
  for (let i = 0; i < 5; i++) { const a = rnd(0, 6.283); if (camp(a)) continue; put(H.trunk2, rnd(3.5, 5.5), rnd(23, 36), a, 0.02); }
  for (let i = 0; i < 9; i++) { const a = rnd(0, 6.283); if (camp(a)) continue; put(H.stump, rnd(1, 1.6), rnd(21.8, 30), a, 0.14); }
  for (let i = 0; i < 12; i++) { const a = rnd(0, 6.283); put(H.branches, rnd(1.6, 3), rnd(21.4, 29), a, 0.06); }

  // ---------- the trees: one instanced forest, three shapes ----------
  { const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.3, alphaMap: fringeTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), N = Q.shadow >= 2048 ? 150 : 96, per = Math.ceil(N / 3), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V3(), p = new V3(), e = new THREE.Euler();
    for (let k = 0; k < 3; k++) { const im = new THREE.InstancedMesh(coniferGeo(17 + k * 31), treeMat, per); im.castShadow = true; im.receiveShadow = false; im.frustumCulled = false;
      for (let i = 0; i < per; i++) { let a, r, tries = 0; do { a = rnd(0, 6.283); r = 26 + Math.pow(Math.random(), 1.7) * 95; } while (camp(a) && r < 40 && tries++ < 20);
        const x = Math.sin(a) * r, z = Math.cos(a) * r, sc = rnd(0.75, 1.5) * (1 + r / 220); p.set(x, shoreH(x, z) - 0.4, z); e.set(rnd(-0.04, 0.04), rnd(0, 6.283), rnd(-0.04, 0.04)); q.setFromEuler(e); s.set(sc, sc * rnd(0.9, 1.15), sc); im.setMatrixAt(i, mx.compose(p, q, s)); }
      scene.add(im); } }

  // ---------- the hunter's camp, on the far bank ----------
  const hideMat = new THREE.MeshStandardMaterial({ map: H.hideD, normalMap: H.hideN, roughness: 0.92, color: 0x8a6f55, side: THREE.DoubleSide, envMapIntensity: 0.3 }), woodMat = new THREE.MeshStandardMaterial({ map: H.barkD, normalMap: H.barkN, roughnessMap: H.barkA, roughness: 1, color: 0x9a8a78, envMapIntensity: 0.3 }), boneMat = new THREE.MeshStandardMaterial({ color: 0xcfc6b0, roughness: 0.7, envMapIntensity: 0.4 }), ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.55, metalness: 0.9, envMapIntensity: 0.6 });
  const CZ = -26.2, gy = (x, z) => shoreH(x, z);
  const pole = (x0, y0, z0, x1, y1, z1, r = 0.06, mat = woodMat) => { const a = new V3(x0, y0, z0), b = new V3(x1, y1, z1), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r * 0.8, r, d.length(), 7); g.attributes.uv.array.forEach((v, i, arr) => { if (i % 2) arr[i] = v * d.length() * 0.6; }); const m = add(g, mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); return m; };
  { // a low hide tent: seven poles lashed at the top, skins laid over them and left open towards the fire
    const tx = -5.2, tz = CZ - 3.4, ty = gy(tx, tz), Rt = 2.5, Ht = 3.7; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.3; pole(tx + Math.sin(a) * Rt, ty - 0.1, tz + Math.cos(a) * Rt, tx - Math.sin(a) * 0.35, ty + Ht + 0.7, tz - Math.cos(a) * 0.35, 0.055); }
    const g = new THREE.ConeGeometry(Rt * 0.97, Ht, 14, 6, true, 0.75, 5.2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), sag = Math.sin(a * 7) * 0.07 * (1 - (y / Ht + 0.5)); p.setXYZ(i, p.getX(i) * (1 - sag), y, p.getZ(i) * (1 - sag)); } g.computeVertexNormals(); g.attributes.uv.array.forEach((v, i, arr) => { arr[i] = v * (i % 2 ? 2 : 4); });
    H.hideD.wrapS = H.hideD.wrapT = THREE.RepeatWrapping; add(g, hideMat, tx, ty + Ht / 2 - 0.05, tz); cap(tx - 0.2, ty + Ht * 0.52, tz - 0.5, 1.5, 0.5, 1.3).rotation.z = 0.5; }
  { // the fire: a ring of stones, charred logs, a spit
    const fx = 0, fz = CZ + 0.9, fy = gy(fx, fz); const pit = prep(H.firepit, 1.9); pit.position.set(fx, fy - 0.08, fz); scene.add(pit); W.fire = { x: fx, y: fy + 0.25, z: fz };
    W.fireLight = new THREE.PointLight(0xff8a3a, 90, 30, 1.7); W.fireLight.position.set(fx, fy + 1.3, fz); scene.add(W.fireLight);
    pole(fx - 1.25, fy, fz, fx - 1.25, fy + 1.5, fz, 0.045); pole(fx + 1.25, fy, fz, fx + 1.25, fy + 1.5, fz, 0.045); pole(fx - 1.45, fy + 1.42, fz, fx + 1.45, fy + 1.42, fz, 0.03);
    const pot = add(new THREE.SphereGeometry(0.27, 14, 10, 0, 6.283, 1.1, 2.1), ironMat, fx, fy + 0.98, fz); pot.rotation.x = Math.PI; pole(fx, fy + 1.4, fz, fx, fy + 1.1, fz, 0.012, ironMat); }
  { // the log he sits on, facing the lake; and beside it the day's work - a rack of pelts, antlers, spare spears standing in the snow
    const lz = W.seat.z, ly = gy(0, lz); const lg = add(new THREE.CylinderGeometry(0.34, 0.37, 3.4, 12).rotateZ(Math.PI / 2), woodMat, 0, ly + 0.3, lz); lg.geometry.attributes.uv.array.forEach((v, i, arr) => { if (i % 2) arr[i] = v * 2; }); W.seat.y = ly + 0.62;
    const rx = 5.4, rz = CZ - 1.2, ry = gy(rx, rz); pole(rx - 1.5, ry - 0.1, rz - 0.3, rx - 1.3, ry + 2.3, rz, 0.05); pole(rx + 1.5, ry - 0.1, rz + 0.3, rx + 1.3, ry + 2.3, rz, 0.05); pole(rx - 1.5, ry + 2.22, rz, rx + 1.5, ry + 2.22, rz, 0.04);
    for (let i = 0; i < 3; i++) { const w = rnd(0.7, 0.85), hh = rnd(1.2, 1.6), g = new THREE.PlaneGeometry(w, hh, 5, 7), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getX(k) / w, v = p.getY(k) / hh; p.setXYZ(k, p.getX(k) * (1 + 0.35 * Math.abs(v) * (v < 0 ? 1.6 : 0.6)) + Math.sin(v * 9 + i) * 0.02, p.getY(k), Math.sin(u * 5 + i * 2) * 0.05 + Math.cos(v * 4) * 0.04); } g.computeVertexNormals();
      const m = add(g, hideMat.clone(), rx - 0.95 + i * 0.95, ry + 2.2 - hh / 2, rz + 0.02); m.material.color.setHex([0x7a6a58, 0x9a9388, 0x5c4a3a][i]); }
    for (let i = 0; i < 4; i++) { const sx = rx + 2.3 + i * 0.22, sz = rz + 0.8 + i * 0.3, sy = gy(sx, sz), lean = 0.12 - i * 0.07; pole(sx, sy - 0.2, sz, sx + lean, sy + 2.5, sz - 0.25, 0.022); const tip = add(new THREE.ConeGeometry(0.035, 0.3, 6), ironMat, sx + lean * 1.06, sy + 2.64, sz - 0.265); tip.rotation.z = -lean / 2.7; }
    // antlers and a skull on a stake by the path down to the ice
    for (const sd of [-1, 1]) { const sx = sd * 3.3, sz = -22.4, sy = gy(sx, sz); pole(sx, sy - 0.2, sz, sx + sd * 0.1, sy + 2.2, sz, 0.05); const sk = add(new THREE.SphereGeometry(0.17, 10, 8), boneMat, sx + sd * 0.1, sy + 2.28, sz + 0.05); sk.scale.set(0.8, 0.9, 1.5);
      for (const s2 of [-1, 1]) { const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(new V3(s2 * (0.08 + t * 0.5 + Math.sin(t * 3) * 0.12), t * 0.75, -t * t * 0.3)); } const an = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.022, 5), boneMat, sx + sd * 0.1, sy + 2.38, sz); for (let k = 0; k < 3; k++) { const b = pts[3 + k * 2], tn = add(new THREE.ConeGeometry(0.016, 0.26, 5), boneMat, an.position.x + b.x, an.position.y + b.y + 0.1, an.position.z + b.z + 0.04); tn.rotation.x = 0.4; } } } }

  // ---------- torches on stakes round the lake (these are the "braziers" the game lights and puts out) ----------
  const torchHead = new THREE.CylinderGeometry(0.09, 0.06, 0.34, 8), coalMat = W.coalMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8, x = Math.sin(a) * 20.9, z = Math.cos(a) * 20.9, y = shoreH(x, z), lx = -Math.sin(a) * 0.18, lz = -Math.cos(a) * 0.18;
    pole(x, y - 0.3, z, x + lx, y + 2.5, z + lz, 0.05); const hd = add(torchHead, ironMat, x + lx * 1.05, y + 2.62, z + lz * 1.05); const coal = add(new THREE.SphereGeometry(0.085, 8, 6), coalMat, hd.position.x, hd.position.y + 0.19, hd.position.z, false);
    let light = null; if (i % (8 / Q.lights) === 0) { light = new THREE.PointLight(0xff8a3a, 40, 22, 1.8); light.position.set(hd.position.x, hd.position.y + 0.5, hd.position.z); scene.add(light); }
    W.braziers.push({ x: hd.position.x, z: hd.position.z, y: hd.position.y + 0.2, light, seed: Math.random() * 10, lit: 1 }); }

  // ---------- light ----------
  const hemi = W.hemi = new THREE.HemisphereLight(0x7f95b8, 0x6c7684, 0.95); scene.add(hemi);
  const sun = W.moon = new THREE.DirectionalLight(0xffc9a0, 2.4); sun.position.copy(SUN).multiplyScalar(60); sun.castShadow = true;
  sun.shadow.mapSize.set(Q.shadow, Q.shadow); { const sc = sun.shadow.camera; sc.left = -27; sc.right = 27; sc.top = 27; sc.bottom = -27; sc.near = 5; sc.far = 130; } sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06; sun.shadow.radius = 5; scene.add(sun);
  const fill = W.fill = new THREE.DirectionalLight(0x8fa8d0, 0.55); fill.position.set(-30, 40, 35); scene.add(fill);
  scene.fog = new THREE.FogExp2(0x8a97a6, 0.011);

  // ---------- snow in the air: one draw call, moved entirely in the shader, wrapped in a box that follows the camera ----------
  const NSN = Math.round(5200 * Q.parts), sp = new Float32Array(NSN * 3), sr = new Float32Array(NSN * 2); for (let i = 0; i < NSN; i++) { sp[i * 3] = Math.random(); sp[i * 3 + 1] = Math.random(); sp[i * 3 + 2] = Math.random(); sr[i * 2] = Math.random(); sr[i * 2 + 1] = Math.random(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aR', new THREE.BufferAttribute(sr, 2));
  const snowU = { uT: { value: 0 }, uCam: { value: new V3() }, uWind: { value: new V3(1.2, -1.6, 0.3) }, uCol: { value: new THREE.Color(0.9, 0.93, 1) }, uScale: { value: 600 }, uDens: { value: 0.5 }, uGust: { value: 0 } };
  const snowPts = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: snowU, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute vec2 aR; uniform float uT,uScale,uDens,uGust; uniform vec3 uCam,uWind; varying float vA;
      void main(){ vec3 B=vec3(46.0,22.0,46.0); float sp=0.7+0.6*aR.x; vec3 p=position*B+uWind*uT*sp; p.x+=sin(uT*(0.6+aR.y)+aR.x*40.0)*(0.5+uGust); p.z+=cos(uT*(0.5+aR.x)+aR.y*40.0)*(0.5+uGust);
        p=mod(p-uCam+B*0.5,B)-B*0.5+uCam; p.y=max(p.y,0.03); vec4 mv=modelViewMatrix*vec4(p,1.0); float d=-mv.z;
        vA=step(aR.y,uDens)*smoothstep(0.4,2.0,d)*(1.0-smoothstep(16.0,23.0,d))*(0.55+0.45*aR.x); gl_PointSize=(0.028+0.03*aR.x)*uScale/max(d,0.3); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float a=(1.0-smoothstep(0.1,0.5,d))*vA; if(a<0.01) discard; gl_FragColor=vec4(uCol,a); }` }));
  snowPts.frustumCulled = false; snowPts.renderOrder = 9; scene.add(snowPts); W.snowU = snowU;

  // ---------- breath of mist low over the ice ----------
  const ft = softTexture(); W.fogCards = [];
  for (let i = 0; i < Q.fogCards; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, color: 0xaab8c8, opacity: rnd(0.035, 0.07), transparent: true, depthWrite: false, fog: false }));
    const s = rnd(10, 18), a = rnd(0, 6.283), r = rnd(4, 24); m.scale.set(s * 1.9, s * 0.26, 1); m.position.set(Math.sin(a) * r, s * 0.1 + 0.15, Math.cos(a) * r); m.renderOrder = 8; scene.add(m); W.fogCards.push({ m, a, r, sp: rnd(0.01, 0.05), y: m.position.y, ph: rnd(0, 6), o: m.material.opacity }); }

  // ---------- broken ice: holes of black water opened in the last phase ----------
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x020507, fog: false }), lipMat = new THREE.MeshStandardMaterial({ color: 0xb4cbd4, roughness: 0.55, envMapIntensity: 0.5 }), shardMat = new THREE.MeshPhysicalMaterial({ color: 0x6f8e9c, roughness: 0.3, transmission: 0, envMapIntensity: 1.0, clearcoat: 1, clearcoatRoughness: 0.15, transparent: true, opacity: 0.88 });
  // A blow on lake ice: a crushed white star where it landed, a handful of long straight-ish cracks running out from it that kink and fork, and a few short ones
  // jumping from one to the next like a web.  Each is a hair of bright fracture inside a wider band of frosted, bruised ice.
  const crackTex = (() => { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.translate(S / 2, S / 2); g.lineCap = 'round'; g.lineJoin = 'round';
    const segs = [], rads = [], RM = 244;
    const run = (x, y, a, len, w, depth) => { const pts = [[x, y]]; let d = 0; while (d < len) { const st = rnd(9, 24); a += rnd(-0.13, 0.13) + (Math.random() < 0.2 ? rnd(-0.45, 0.45) : 0);
        if (!depth) { let da = Math.atan2(y, x) - a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.hypot(x, y) > 14) a += da * 0.22; } // the long ones keep heading away from the blow
        const nx = x + Math.cos(a) * st, ny = y + Math.sin(a) * st; if (Math.hypot(nx, ny) > RM) break; const ww = w * (1 - 0.82 * d / len); segs.push([x, y, nx, ny, ww]); x = nx; y = ny; d += st; pts.push([x, y]);
        if (depth < 2 && d > 18 && Math.random() < (depth ? 0.1 : 0.17)) run(x, y, a + (Math.random() < 0.5 ? -1 : 1) * rnd(0.3, 0.75), (len - d) * rnd(0.3, 0.65), ww * 0.62, depth + 1);
        if (Math.random() < 0.2 && d < len - 20) { const ha = a + (Math.random() < 0.5 ? -1 : 1) * rnd(0.45, 1.0), hl = rnd(4, 11); segs.push([x, y, x + Math.cos(ha) * hl, y + Math.sin(ha) * hl, 0.6]); } } return pts; };
    const N = 9; for (let i = 0; i < N; i++) { const a = i / N * 6.283 + rnd(-0.26, 0.26), r0 = rnd(1, 7); rads.push(run(Math.cos(a) * r0, Math.sin(a) * r0, a, i % 3 === 0 ? rnd(215, 250) : rnd(95, 200), rnd(1.1, 2.0), 0)); }
    const at = (pts, R) => { let b = pts[0], bd = 1e9; for (const p of pts) { const d = Math.abs(Math.hypot(p[0], p[1]) - R); if (d < bd) { bd = d; b = p; } } return bd < R * 0.25 + 6 ? b : null; };
    [[30, 0.85], [58, 0.65], [96, 0.42], [146, 0.2]].forEach(([R, pr]) => { for (let i = 0; i < N; i++) { if (Math.random() > pr) continue; const p = at(rads[i], R * rnd(0.85, 1.15)), q = at(rads[(i + 1) % N], R * rnd(0.85, 1.15)); if (!p || !q) continue;
        const k = rnd(0.86, 0.98), mx = (p[0] + q[0]) * 0.5 * k + rnd(-4, 4), my = (p[1] + q[1]) * 0.5 * k + rnd(-4, 4), w = rnd(0.9, 1.5); segs.push([p[0], p[1], mx, my, w], [mx, my, q[0], q[1], w]); } });
    const pass = (style, f, add) => { g.strokeStyle = style; for (const s of segs) { g.lineWidth = s[4] * f + add; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.stroke(); } };
    g.shadowColor = 'rgba(165,210,245,0.55)'; g.shadowBlur = 9; pass('rgba(185,220,245,0.1)', 2.2, 1.2); g.shadowBlur = 2.5; // the bruise in the ice either side of the break
    { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 34); gr.addColorStop(0, 'rgba(235,246,255,0.75)'); gr.addColorStop(0.45, 'rgba(210,232,250,0.3)'); gr.addColorStop(1, 'rgba(200,225,250,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 34, 0, 6.283); g.fill(); }
    g.strokeStyle = 'rgba(235,246,255,0.7)'; g.lineWidth = 0.9; for (let i = 0; i < 16; i++) { const a = rnd(0, 6.283), r = rnd(4, 24), s = rnd(2.5, 6), n = 3 + (i % 3), x = Math.cos(a) * r, y = Math.sin(a) * r, a0 = rnd(0, 6); g.beginPath(); for (let j = 0; j <= n; j++) { const b = a0 + j / n * 6.283, px = x + Math.cos(b) * s * rnd(0.6, 1), py = y + Math.sin(b) * s * rnd(0.6, 1); j ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); g.stroke(); } // crushed to chips in the middle
    pass('rgba(244,251,255,0.96)', 1, 0.15); g.shadowBlur = 0;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  // The cracks are not there all at once.  They start where the blow was and run outward, further along some bearings than others, with the running tip brighter than what it leaves behind.
  const crackMat = (col, additive) => { const m = new THREE.MeshBasicMaterial({ map: crackTex, color: col, transparent: true, opacity: 0, depthWrite: false, fog: false }); if (additive) m.blending = THREE.AdditiveBlending;
    m.userData.grow = { value: 0 }; m.userData.seed = { value: rnd(0, 6.283) };
    m.onBeforeCompile = sh => { sh.uniforms.uGrow = m.userData.grow; sh.uniforms.uSeed = m.userData.seed; const NL = String.fromCharCode(10);
      sh.fragmentShader = 'uniform float uGrow; uniform float uSeed;' + NL + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>' + NL + ' { vec2 cq = vMapUv - 0.5; float cr = length(cq) * 2.0, ca = atan(cq.y, cq.x); float lim = uGrow * 1.75 * (0.8 + 0.2 * sin(ca * 3.0 + uSeed) * sin(ca * 7.0 - uSeed * 1.7)); diffuseColor.a *= 1.0 - smoothstep(lim - 0.035, lim, cr); diffuseColor.rgb *= 1.0 + 2.2 * smoothstep(lim - 0.2, lim - 0.02, cr) * step(uGrow, 0.995); }' + NL); };
    return m; };
  // cracks travel in jumps: a run, a held breath, another run
  const spurt = g => { g = Math.min(1, Math.max(0, g)); const q = g * 4, f = q - Math.floor(q); return Math.min(1, (Math.floor(q) + Math.min(1, f * 2.6)) / 4); };
  // the ice does not open at once: it stars and groans for `delay` seconds first, and only then is it water.  W.onBreak(hole) is called when it goes.
  W.breakIce = (x, z, r, delay = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); const n = 18, shape = new THREE.Shape(); for (let i = 0; i <= n; i++) { const a = i / n * 6.283, rr = r * (0.82 + 0.3 * hash(i % n * 7.3, x + z)); i ? shape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : shape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const open = new THREE.Group(); g.add(open); const w = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), holeMat); w.position.y = 0.012; open.add(w); const lip = new THREE.Mesh(w.geometry, lipMat); lip.scale.set(1.07, 1, 1.07); lip.position.y = 0.006; lip.receiveShadow = true; open.add(lip); /* the white broken edge of the sheet round the black water */ const shards = [];
    for (let i = 0; i < 5 + r; i++) { const a = rnd(0, 6.283), rr = rnd(0.25, 0.88) * r, s = rnd(0.16, 0.42) * Math.min(1.4, r * 0.5), m = new THREE.Mesh(new THREE.CylinderGeometry(s, s * rnd(0.7, 1), 0.1, 5 + (i % 3)), shardMat); m.position.set(Math.cos(a) * rr, 0.0, Math.sin(a) * rr); m.rotation.set(rnd(-0.25, 0.25), rnd(0, 6), rnd(-0.25, 0.25)); m.castShadow = true; open.add(m); shards.push({ m, ph: rnd(0, 6), y: m.position.y, rx: m.rotation.x, rz: m.rotation.z }); }
    const ck = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.5, r * 2.5).rotateX(-Math.PI / 2), crackMat(new THREE.Color(1.3, 1.7, 2.2), true)); ck.position.y = 0.02; ck.rotation.y = rnd(0, 6.283); g.add(ck);
    open.visible = delay <= 0; scene.add(g); const hole = { x, z, r, g, open, ck, shards, t: 0, wait: delay, T: Math.max(delay, 0.01), isOpen: delay <= 0 }; W.holes.push(hole); return hole; };
  W.scars = []; W.scar = (x, z, r, T = 0.9) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.5, r * 2.5).rotateX(-Math.PI / 2), crackMat(new THREE.Color(0.75, 0.9, 1.05), false)); m.material.opacity = 0.85; m.gk = 0; m.gT = T; m.position.set(x, 0.018, z); m.rotation.y = rnd(0, 6.283); scene.add(m); W.scars.push(m); return m; }; // ice that starred and held
  W.clearHoles = () => { for (const m of W.scars) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } W.scars.length = 0; for (const h of W.holes) { scene.remove(h.g); h.g.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); h.ck.material.dispose(); } W.holes.length = 0; };
  W.inHole = (x, z) => { for (const h of W.holes) if (h.isOpen && Math.hypot(x - h.x, z - h.z) < h.r * 0.86) return h; return null; };
  W.onCrack = (x, z) => { for (const h of W.holes) if (!h.isOpen && Math.hypot(x - h.x, z - h.z) < h.r) return h; return null; };

  // ---------- moods: the day going, and the weather coming in ----------
  const MOODS = {
    1: { fog: 0x8794a4, sun: 0xffc9a0, sunI: 2.4, hemi: 0x7f95b8, hemiI: 0.95, fire: [3.4, 1.3, 0.3], light: 0xff8a3a, card: 0xaab8c8, dens: 0.011, tint: [1, 1, 1], haze: 0.0, snow: 0.38, wind: 1, fill: 0.55 },
    2: { fog: 0x5d6b80, sun: 0xd98f78, sunI: 1.35, hemi: 0x5e749c, hemiI: 0.8, fire: [3.6, 1.15, 0.22], light: 0xff7a2e, card: 0x8698b4, dens: 0.019, tint: [0.62, 0.66, 0.78], haze: 0.22, snow: 0.7, wind: 2.2, fill: 0.5 },
    3: { fog: 0x525c6a, sun: 0x9aa6c0, sunI: 1.0, hemi: 0x6f7f9a, hemiI: 0.95, fire: [3.0, 0.9, 0.2], light: 0xff6a22, card: 0x9aa6b8, dens: 0.021, tint: [0.46, 0.5, 0.6], haze: 0.35, snow: 0.82, wind: 3.4, fill: 0.55 }
  };
  const keys = ['fog', 'sun', 'hemi', 'light', 'card'], cur = { fire: [0, 0, 0], tint: [1, 1, 1], sunI: 0, hemiI: 0, dens: 0, haze: 0, snow: 0, wind: 1, fill: 0.5 }, tgt = {}; for (const k of keys) { cur[k] = new THREE.Color(); tgt[k] = new THREE.Color(); }
  let mood = MOODS[1]; const NUM = ['sunI', 'hemiI', 'dens', 'haze', 'snow', 'wind', 'fill'];
  W.setMood = (p, instant) => { mood = MOODS[p]; for (const k of keys) tgt[k].setHex(mood[k]); if (instant) { for (const k of keys) cur[k].copy(tgt[k]); cur.fire = mood.fire.slice(); cur.tint = mood.tint.slice(); for (const n of NUM) cur[n] = mood[n]; } };
  W.setMood(1, true); W.setLitAll = v => { for (const b of W.braziers) b.lit = v; };
  let windT = 0;
  W.update = (dt, quality) => {
    W.t += dt; const k = 1 - Math.exp(-0.9 * dt); W.fireNow = cur.fire;
    for (const c of keys) cur[c].lerp(tgt[c], k); for (let i = 0; i < 3; i++) { cur.fire[i] += (mood.fire[i] - cur.fire[i]) * k; cur.tint[i] += (mood.tint[i] - cur.tint[i]) * k; } for (const n of NUM) cur[n] += (mood[n] - cur[n]) * k;
    const gust = 0.5 + 0.5 * Math.sin(W.t * 0.37) * Math.sin(W.t * 0.23 + 1), st = clamp(W.storm, 0, 1), dens = cur.dens * (1 + st * 2.6) * (1 + 0.12 * gust * cur.wind / 5);
    scene.fog.color.copy(cur.fog); scene.fog.density = dens; if (scene.background && scene.background.isColor) scene.background.copy(cur.fog);
    skyMat.uniforms.uTint.value.setRGB(cur.tint[0], cur.tint[1], cur.tint[2]); skyMat.uniforms.uFog.value.copy(cur.fog); skyMat.uniforms.uHaze.value = clamp(cur.haze + st * 0.4, 0, 1); if (W.camera) sky.position.copy(W.camera.position);
    sun.color.copy(cur.sun); sun.intensity = cur.sunI * W.dim; hemi.color.copy(cur.hemi); hemi.intensity = cur.hemiI * W.dim; fill.intensity = cur.fill * W.dim;
    // snow: speed and slant from the wind, numbers from the weather
    const wv = cur.wind * (1 + st * 2.2) * (0.8 + 0.4 * gust); windT += dt * (0.6 + wv * 0.4); snowU.uT.value = windT; snowU.uWind.value.set(W.wind.x * 1.4 * wv / (0.6 + wv * 0.4), -1.5 / (0.6 + wv * 0.4) - 0.4, W.wind.z * 1.4 * wv / (0.6 + wv * 0.4));
    snowU.uDens.value = clamp(cur.snow + st * 0.5, 0, 1); snowU.uGust.value = wv * 0.25; snowU.uCol.value.setRGB(0.5 + 0.45 * cur.tint[0], 0.53 + 0.44 * cur.tint[1], 0.6 + 0.4 * cur.tint[2]); if (W.camera) { snowU.uCam.value.copy(W.camera.position); snowU.uScale.value = innerHeight * 1.1; }
    // spindrift: snow blown along the surface of the ice in long low streamers
    { const n = quality * (2 + wv * 5) * dt * 6; let c = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); while (c-- > 0) { const a = rnd(0, 6.283), r = rnd(0, 24), v = 2.5 + wv * 2.2; smoke.spawn(Math.sin(a) * r, rnd(0.05, 0.3), Math.cos(a) * r, W.wind.x * v, rnd(0, 0.25), W.wind.z * v, rnd(1.2, 2.4), rnd(0.5, 1.2), 0.8, 0.84, 0.9, 0.05 + 0.035 * Math.min(wv, 5), 0, 0.1, 1.6); } }
    W.flare = Math.max(0, W.flare - dt * 0.6); const f = cur.fire, fl = 1 + W.flare * 2.5;
    { const lv = Math.max(0.03, W.braziers.reduce((a, b) => a + b.lit, 0) / W.braziers.length); coalMat.color.setRGB(f[0] * 1.3 * lv, f[1] * 1.3 * lv, f[2] * 1.3 * lv); }
    for (const b of W.braziers) { const fk = 0.75 + 0.25 * Math.sin(W.t * 13 + b.seed) * Math.sin(W.t * 7.3 + b.seed * 2) + Math.random() * 0.08; b.pop = Math.max(0, (b.pop || 0) - dt * 1.4);
      if (b.light) { b.light.color.copy(cur.light); b.light.intensity = 44 * fk * fl * b.lit * (1 + 3 * b.pop); } if (b.lit < 0.03) continue;
      const n = quality * fl * 26 * dt * b.lit; let c = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); // a torch flame, laid over by the wind
      while (c-- > 0) fire.spawn(b.x + rnd(-0.06, 0.06), b.y + rnd(0, 0.08), b.z + rnd(-0.06, 0.06), W.wind.x * wv * 0.5 + rnd(-0.15, 0.15), rnd(0.9, 2.0), W.wind.z * wv * 0.5 + rnd(-0.15, 0.15), rnd(0.25, 0.55), rnd(0.16, 0.32), f[0], f[1], f[2], 0.55, 0, 0.6, -0.7);
      if (Math.random() < 3 * dt) fire.spawn(b.x, b.y + 0.2, b.z, W.wind.x * wv + rnd(-0.4, 0.4), rnd(0.8, 2.2), W.wind.z * wv + rnd(-0.4, 0.4), rnd(1, 2.4), rnd(0.03, 0.05), f[0] * 2, f[1] * 2, f[2] * 2, 1, -0.3, 0.3, 0); }
    if (W.fire) { const c0 = W.fire, lit = W.candleLit, fk = 0.8 + 0.2 * Math.sin(W.t * 9) * Math.sin(W.t * 5.3) + Math.random() * 0.06; W.fireLight.color.copy(cur.light); W.fireLight.intensity = 95 * fk * fl * lit;
      if (lit > 0.05) { const n = quality * 46 * dt * lit; let c = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); while (c-- > 0) fire.spawn(c0.x + rnd(-0.35, 0.35), c0.y + rnd(0, 0.15), c0.z + rnd(-0.35, 0.35), W.wind.x * wv * 0.3 + rnd(-0.2, 0.2), rnd(1.2, 2.8), W.wind.z * wv * 0.3 + rnd(-0.2, 0.2), rnd(0.35, 0.8), rnd(0.3, 0.6), f[0], f[1], f[2], 0.5, 0, 0.6, -0.75);
        if (Math.random() < 7 * dt) fire.spawn(c0.x + rnd(-0.2, 0.2), c0.y + 0.4, c0.z + rnd(-0.2, 0.2), W.wind.x * wv + rnd(-0.6, 0.6), rnd(1.5, 3.5), W.wind.z * wv + rnd(-0.6, 0.6), rnd(1.5, 3.2), rnd(0.035, 0.07), f[0] * 2, f[1] * 2, f[2] * 2, 1, -0.4, 0.3, 0);
        if (Math.random() < 5 * dt) smoke.spawn(c0.x, c0.y + 1.2, c0.z, W.wind.x * wv * 0.6, rnd(0.8, 1.5), W.wind.z * wv * 0.6, rnd(2.5, 4), rnd(0.6, 1), 0.1, 0.1, 0.11, 0.22, 0, 0.1, 2.5); } }
    for (const c of W.fogCards) { c.a += c.sp * dt * (0.5 + wv * 0.4); c.m.position.set(Math.sin(c.a) * c.r, c.y + Math.sin(W.t * 0.2 + c.ph) * 0.12, Math.cos(c.a) * c.r); c.m.material.color.copy(cur.card); c.m.material.opacity = c.o * (1 + st * 1.5) * (0.5 + 0.5 * W.dim); }
    for (const m of W.scars) if (m.gk < 1) { m.gk = Math.min(1, m.gk + dt / m.gT); m.material.userData.grow.value = spurt(m.gk); }
    for (const h of W.holes) { if (!h.isOpen) { h.wait -= dt; const k = 1 - h.wait / h.T; h.ck.material.userData.grow.value = spurt(k / 0.7); h.ck.material.opacity = 0.8 + 0.2 * Math.sin(W.t * (8 + 26 * k * k)) * Math.min(1, k * 1.5); /* the cracks run outward first, then flicker quicker and quicker */ if (h.wait <= 0) { h.isOpen = true; h.open.visible = true; h.ck.visible = false; h.t = 0; if (W.onBreak) W.onBreak(h); } continue; }
      h.t += dt; const up = Math.min(1, h.t / 0.5); for (const s of h.shards) { s.m.position.y = s.y + Math.sin(W.t * 1.3 + s.ph) * 0.025 + (1 - up) * 0.25 * Math.sin(up * 3.14); s.m.rotation.x = s.rx + Math.sin(W.t * 0.9 + s.ph) * 0.05; s.m.rotation.z = s.rz + Math.cos(W.t * 1.1 + s.ph) * 0.05; } }
  };
  return W;
}
