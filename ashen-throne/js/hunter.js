// The Hunter King: everything that makes the third boss himself.
// A huge old hunter in hardened hide, a bear's pelt over his shoulders, a stag's skull tied over his face with its antlers left on.
// Nothing forged for show: a hunting spear, a bundle of javelins on his back, a bearded axe for the close work - and his wolves.
// Every piece here is built in human metres (a 1.84 m man) and hung on one bone, sized to that limb, so it moves with the body and never through it.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const HUNTER = {
  ph: {
    1: { name: '雪原獵王・霍爾格', sub: '', glow: [1.0, 0.62, 0.3], hp: 3000, cd: [1.0, 1.5], speed: 0.98, walk: 2.8, dmg: 1.2 },
    2: { name: '嗜血獵王・霍爾格', sub: '第二型態・頭狼之靈', glow: [0.45, 1.0, 2.1], hp: 3500, cd: [0.9, 1.35], speed: 1.02, walk: 4.0, dmg: 1.36 },
    3: { name: '白災・霍爾格', sub: '最終型態・凍湖歸來', glow: [1.2, 1.6, 2.3], hp: 4000, cd: [0.75, 1.2], speed: 1.06, walk: 4.4, dmg: 1.52 }
  },
  intro: '凍湖獵場的主人',
  win: ['獵　王　已　倒', '凍湖之上，風雪漸息'],
  grow: [0.9, 0.9, 0.94]
};

function heightToNormal(src, strength) {
  const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data, out = document.createElement('canvas'); out.width = w; out.height = h;
  const o = out.getContext('2d'), img = o.createImageData(w, h), H = (x, y) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255; }
  o.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(out); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// A pelt, close to: thousands of short hairs all lying one way (down the picture), dark at the root and paler at the tip.
function furTextures(S, base, tip) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, cc = mk(), ch = mk(), x = cc.getContext('2d'), h = ch.getContext('2d');
  x.fillStyle = 'rgb(' + base.map(v => v * 0.55 | 0) + ')'; x.fillRect(0, 0, S, S); h.fillStyle = '#303030'; h.fillRect(0, 0, S, S);
  for (let i = 0; i < S * S / 26; i++) { const px = Math.random() * S, py = Math.random() * S, l = rnd(8, 24) * S / 512, lean = rnd(-0.35, 0.35), k = Math.random(), c = base.map((v, n) => v + (tip[n] - v) * k * k | 0), g = rnd(0.5, 1);
    for (const [gx, col, wd] of [[x, 'rgba(' + c.map(v => v * g | 0) + ',0.85)', 1.3], [h, 'rgba(' + [255, 255, 255].map(v => v * (0.4 + 0.6 * k) | 0) + ',0.7)', 1.6]]) { gx.strokeStyle = col; gx.lineWidth = wd; gx.beginPath(); for (const o of [0, S, -S]) { gx.moveTo(px + o, py); gx.quadraticCurveTo(px + o + lean * l * 0.3, py + l * 0.5, px + o + lean * l, py + l); gx.moveTo(px, py + o); gx.quadraticCurveTo(px + lean * l * 0.3, py + o + l * 0.5, px + lean * l, py + o + l); } gx.stroke(); } }
  const t = new THREE.CanvasTexture(cc); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return { map: t, normal: heightToNormal(ch, 2.2) };
}
// old bone: off-white, stained brown in the hollows, hairline cracks
function boneTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = '#cbbfa6'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) { const px = Math.random() * S, py = Math.random() * S, r = rnd(8, 60), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(' + (Math.random() < 0.5 ? '92,66,40' : '226,216,196') + ',' + rnd(0.08, 0.25) + ')'); g.addColorStop(1, 'rgba(120,90,60,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  x.strokeStyle = 'rgba(60,42,28,0.55)'; for (let i = 0; i < 26; i++) { let px = Math.random() * S, py = Math.random() * S, a = rnd(0, 6.28); x.lineWidth = rnd(0.5, 1.4); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 14; k++) { a += rnd(-0.5, 0.5); px += Math.cos(a) * 9; py += Math.sin(a) * 9; x.lineTo(px, py); } x.stroke(); }
  for (let i = 0; i < 3000; i++) { x.fillStyle = 'rgba(70,50,34,' + rnd(0.05, 0.2) + ')'; x.fillRect(Math.random() * S, Math.random() * S, 1.5, 1.5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.n = heightToNormal(c, 1.6); return t;
}

// ---- fur that stands off the body: locks of hair as instanced cones, laid the way the pelt lies ----
const lockGeo = (() => { const g = new THREE.ConeGeometry(1, 1, 3, 2, true); g.translate(0, 0.5, 0); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const y = p.getY(i), v = 0.42 + 0.62 * y; c[i * 3] = v; c[i * 3 + 1] = v; c[i * 3 + 2] = v; p.setX(i, p.getX(i) + y * y * 0.9); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g; })();
function locks(n, sample, mat, lay, len = [0.045, 0.1], wide = [0.011, 0.02], frost = 0.35) {
  n = Math.round(n * 3.2); const im = new THREE.InstancedMesh(lockGeo, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), p = new V3(), nr = new V3(), d = new V3(), s = new V3(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { sample(p, nr); const L = rnd(len[0], len[1]) * 1.15, w = rnd(wide[0], wide[1]) * 0.42; d.copy(lay).addScaledVector(nr, -lay.dot(nr)); if (d.lengthSq() < 0.02) d.set(rnd(-1, 1), 0, rnd(-1, 1)).addScaledVector(nr, -d.dot(nr)); d.normalize().addScaledVector(nr, 0.3).add(s.set(rnd(-0.22, 0.22), rnd(-0.22, 0.22), rnd(-0.22, 0.22))).normalize(); q.setFromUnitVectors(up, d); s.set(w, L, w); p.addScaledVector(nr, -0.012); im.setMatrixAt(i, m.compose(p, q, s));
    const g = rnd(0.6, 1.25), f = Math.random() < frost * 0.5 * clamp(nr.dot(lay) * -1 + 0.6, 0, 1) ? rnd(0.3, 0.8) : 0; c.setRGB(g + f * 1.1, g + f * 1.2, g + f * 1.4); im.setColorAt(i, c); }
  im.castShadow = true; im.frustumCulled = false; return im;
}
// a lump of pelt: an uneven ellipsoid (or part of one) in fur, bristling with locks
function pelt(F, rx, ry, rz, n, lay, o = {}) {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, o.t0 || 0, o.t1 || Math.PI), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.07 * Math.sin(x * 9 + y * 7) + 0.06 * Math.sin(z * 11 + x * 5); p.setXYZ(i, x * rx * k, y * ry * k, z * rz * k); } geo.computeVertexNormals(); geo.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? (o.rv || 2) : (o.ru || 4)); });
  const m = new THREE.Mesh(geo, F.mat); m.castShadow = true; g.add(m); const t0 = o.t0 || 0, t1 = (o.t0 || 0) + (o.t1 || Math.PI);
  g.add(locks(n, (pp, nn) => { const th = Math.acos(rnd(Math.cos(t1), Math.cos(t0))), ph = rnd(0, 6.283), sx = Math.sin(th) * Math.cos(ph), sy = Math.cos(th), sz = Math.sin(th) * Math.sin(ph); pp.set(sx * rx, sy * ry, sz * rz); nn.set(sx / rx, sy / ry, sz / rz).normalize(); }, F.lock, lay, o.len, o.wide, o.frost));
  return g;
}
// a cuff of fur round a limb whose bone runs along +Y: a short uneven tube, bristling, hairs lying toward the hand or foot
function cuff(F, r0, r1, len, n, o = {}) {
  const g = new THREE.Group(), geo = new THREE.CylinderGeometry(r1, r0, len, 14, 3, true), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.08 * Math.sin(a * 5 + p.getY(i) * 30); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); } geo.computeVertexNormals(); geo.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? 1 : 3); });
  const m = new THREE.Mesh(geo, F.mat); m.material = F.matD; m.castShadow = true; g.add(m); const lay = new V3(0, 1, 0);
  g.add(locks(n, (pp, nn) => { const a = rnd(0, 6.283), t = rnd(-0.5, 0.5), r = r0 + (r1 - r0) * (t + 0.5); pp.set(Math.cos(a) * r, t * len, Math.sin(a) * r); nn.set(Math.cos(a), 0, Math.sin(a)); }, F.lock, lay, o.len || [0.035, 0.075], o.wide || [0.009, 0.016], o.frost == null ? 0.25 : o.frost));
  return g;
}

// ---------- weapons ----------
function lashing(mat, y, r, h = 0.05) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), mat); m.position.y = y; return m; }
// A hunting spear: an ash shaft as long as a man is tall, a broad leaf blade bound on with hide, a tuft of hair below the socket.
export function makeSpear(M, len = 2.0, grip = 0.72) { // grip = how far up from the butt the hand holds it
  const g = new THREE.Group(), y0 = -grip, shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, len, 9), M.wood); shaft.position.y = y0 + len / 2; shaft.castShadow = true; g.add(shaft);
  const s = new THREE.Shape(), w = 0.036, L = 0.3; s.moveTo(0, 0); s.lineTo(-w * 0.45, L * 0.06); s.lineTo(-w, L * 0.34); s.lineTo(-w * 0.55, L * 0.75); s.lineTo(0, L); s.lineTo(w * 0.55, L * 0.75); s.lineTo(w, L * 0.34); s.lineTo(w * 0.45, L * 0.06);
  const bg = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 1 }); bg.translate(0, y0 + len - 0.02, -0.002); const blade = new THREE.Mesh(bg, M.iron); blade.castShadow = true; g.add(blade);
  const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.13, 8), M.iron); sock.position.y = y0 + len - 0.05; g.add(sock);
  g.add(lashing(M.hide, y0 + len - 0.14, 0.021, 0.07), lashing(M.hide, 0, 0.02, 0.2), lashing(M.hide, y0 + 0.06, 0.02, 0.05));
  const butt = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.08, 7), M.iron); butt.rotation.x = Math.PI; butt.position.y = y0 - 0.03; g.add(butt);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, t = new THREE.Mesh(lockGeo, M.lock); t.scale.set(0.008, rnd(0.1, 0.17), 0.008); t.position.set(Math.cos(a) * 0.018, y0 + len - 0.17, Math.sin(a) * 0.018); t.rotation.set(Math.PI + Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35); g.add(t); }
  const base = new THREE.Object3D(); base.position.y = y0 + len - 0.5; g.add(base); const tip = new THREE.Object3D(); tip.position.y = y0 + len + L - 0.02; g.add(tip);
  return { group: g, base, tip };
}
// A bearded axe on a long haft: a heavy forged head with the beard drawn down, the edge ground bright, the haft wrapped where the hands go.
export function makeAxe(M, len = 1.35) {
  const g = new THREE.Group(), y0 = -0.16, haft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.021, len, 9), M.wood); haft.position.y = y0 + len / 2; haft.scale.z = 1.25; haft.castShadow = true; g.add(haft);
  const hy = y0 + len - 0.12, s = new THREE.Shape(); // side view of the head: eye round the haft at x=0, cheek running out to a long curved edge at +x, beard hanging below
  s.moveTo(-0.03, 0.055); s.lineTo(0.03, 0.06); s.quadraticCurveTo(0.12, 0.07, 0.2, 0.125); s.quadraticCurveTo(0.245, 0.02, 0.215, -0.19); s.quadraticCurveTo(0.14, -0.1, 0.07, -0.065); s.lineTo(0.03, -0.06); s.lineTo(-0.03, -0.055); s.lineTo(-0.055, -0.03); s.lineTo(-0.055, 0.03);
  const hg = new THREE.ExtrudeGeometry(s, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.012, bevelSegments: 2, curveSegments: 10 }); hg.translate(0, 0, -0.014);
  { const p = hg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = clamp((x - 0.05) / 0.17, 0, 1); p.setZ(i, p.getZ(i) * (1 - 0.92 * k)); } hg.computeVertexNormals(); } // drawn out thin to the edge
  const head = new THREE.Mesh(hg, M.iron); head.position.y = hy; head.castShadow = true; g.add(head);
  { const es = new THREE.Shape(); es.moveTo(0.2, 0.125); es.quadraticCurveTo(0.245, 0.02, 0.215, -0.19); es.quadraticCurveTo(0.225, 0.0, 0.185, 0.11); const eg = new THREE.ExtrudeGeometry(es, { depth: 0.003, bevelEnabled: false }); eg.translate(0, 0, -0.0015); const edge = new THREE.Mesh(eg, M.bright); edge.position.y = hy; g.add(edge); } // the ground edge, bright against the black of the forging
  g.add(lashing(M.hide, 0.02, 0.024, 0.3), lashing(M.hide, 0.5, 0.024, 0.16), lashing(M.hide, hy - 0.1, 0.024, 0.05));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), M.wood); knob.position.y = y0; g.add(knob);
  const base = new THREE.Object3D(); base.position.set(0.05, hy - 0.2, 0); g.add(base); const tip = new THREE.Object3D(); tip.position.set(0.2, hy + 0.1, 0); g.add(tip);
  return { group: g, base, tip, head };
}
// a throwing javelin, lighter than the spear, built lying along +Z so it can simply be pointed where it flies
export function makeJavelin(M) { const sp = makeSpear(M, 1.7, 0.85), g = new THREE.Group(); sp.group.rotation.x = Math.PI / 2; g.add(sp.group); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
// a jaw trap: two toothed iron bows on a plate, a length of chain
export function makeTrap(M) {
  const g = new THREE.Group(), plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 12), M.iron); plate.position.y = 0.02; g.add(plate); const jaws = [];
  for (const sd of [-1, 1]) { const j = new THREE.Group(), bow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.022, 5, 18, Math.PI), M.iron); j.add(bow); for (let i = 0; i < 9; i++) { const a = (i + 0.5) / 9 * Math.PI, t = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.1, 4), M.iron); t.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, sd * 0.03); t.rotation.z = a - Math.PI / 2; t.rotation.x = sd * 0.5; j.add(t); }
    j.rotation.x = sd * 1.48; j.position.y = 0.03; g.add(j); jaws.push(j); }
  for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 4, 8), M.iron); l.position.set(0.5 + i * 0.06, 0.015, 0.02 * Math.sin(i * 2)); l.rotation.set(i % 2 ? 0 : Math.PI / 2, 0, 0.3 * i); g.add(l); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return { group: g, jaws };
}

// ---------- the man ----------
export function buildHunterParts(ctx) {
  const { A, pieceU, taperedCurve, glow, ptex } = ctx, P = {};
  const fb = furTextures(512, [74, 52, 34], [150, 120, 86]), fd = furTextures(512, [48, 40, 34], [120, 112, 104]); fb.map.repeat.set(3, 2); fb.normal.repeat.set(3, 2);
  const F = { mat: new THREE.MeshStandardMaterial({ map: fb.map, normalMap: fb.normal, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.95, metalness: 0, envMapIntensity: 0.25 }), matD: new THREE.MeshStandardMaterial({ map: fd.map, normalMap: fd.normal, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.95, metalness: 0, envMapIntensity: 0.25 }),
    lock: new THREE.MeshStandardMaterial({ color: 0x6b4f39, roughness: 1, metalness: 0, envMapIntensity: 0.2, side: THREE.DoubleSide, vertexColors: true }) };
  const hideT = ptex.ld.clone(); hideT.repeat.set(2, 2); hideT.needsUpdate = true; const hideN = ptex.ln.clone(); hideN.repeat.set(2, 2); hideN.needsUpdate = true;
  const M = P.M = { hide: new THREE.MeshStandardMaterial({ map: hideT, normalMap: hideN, color: 0x6a5140, roughness: 0.85, envMapIntensity: 0.3 }), wood: new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.7, envMapIntensity: 0.3, normalMap: hideN, normalScale: new THREE.Vector2(0.4, 0.4) }),
    iron: new THREE.MeshStandardMaterial({ color: 0x3a3936, roughness: 0.5, metalness: 0.92, envMapIntensity: 0.9, normalMap: ptex.mn, normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: ptex.ma }), bright: new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.22, metalness: 1, envMapIntensity: 1.4 }),
    bone: (() => { const t = boneTexture(); return new THREE.MeshStandardMaterial({ map: t, normalMap: t.userData.n, normalScale: new THREE.Vector2(0.8, 0.8), color: 0xd8cfbb, roughness: 0.7, metalness: 0, envMapIntensity: 0.4 }); })(), dark: new THREE.MeshBasicMaterial({ color: 0x030202 }), lock: F.lock, fur: F.mat };
  P.F = F; const down = new V3(0, -1, 0), along = new V3(0, 1, 0);

  // ---- head: the helm stays underneath, darkened, as the skull of the man; over it a fur hood, and over his face the stag ----
  const head = P.head = new THREE.Group();
  { const hood = pelt(F, 0.15, 0.155, 0.16, 330, down, { len: [0.05, 0.1], wide: [0.013, 0.022] }); hood.position.set(0, 0.1, -0.07); head.add(hood);
    const nape = pelt(F, 0.155, 0.12, 0.125, 220, down, { len: [0.06, 0.11], wide: [0.013, 0.022] }); nape.position.set(0, -0.02, -0.075); head.add(nape);
    // the skull: braincase behind, the wide orbits, then the long narrow muzzle; worn tipped down over his face like a visor
    const sk = new THREE.Group(), NR = 30, NS = 18, pos = [], uv = [], idx = [], lerp = (a, b, t) => a + (b - a) * t;
    const prof = (t, k) => { let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const a = k[i], b = k[i + 1], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), e = u * u * (3 - 2 * u); return lerp(a[1], b[1], e); };
    const KW = [[0, 0.046], [0.16, 0.05], [0.3, 0.064], [0.4, 0.058], [0.55, 0.034], [0.78, 0.026], [0.93, 0.023], [1, 0.017]], KH = [[0, 0.04], [0.16, 0.046], [0.3, 0.04], [0.45, 0.032], [0.65, 0.025], [0.9, 0.018], [1, 0.011]], KY = [[0, 0], [0.3, 0.004], [0.6, -0.008], [1, -0.022]];
    for (let r = 0; r <= NR; r++) { const t = r / NR, cap = t < 0.12 ? Math.sqrt(1 - Math.pow(1 - t / 0.12, 2)) : t > 0.95 ? Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.95) / 0.05, 2))) * 0.6 + 0.4 : 1, w = prof(t, KW) * cap, h = prof(t, KH) * cap, cy = prof(t, KY), z = -0.06 + 0.3 * t;
      for (let k = 0; k <= NS; k++) { const a = k / NS * 6.2832, ca = Math.cos(a), sa = Math.sin(a); let x = w * ca * (1 - 0.18 * sa * sa * (sa > 0 ? 1 : 0)), y = cy + h * sa * (sa < 0 ? 0.55 : 1);
        const orb = Math.exp(-(Math.pow((t - 0.3) / 0.075, 2) + Math.pow((sa - 0.25) / 0.5, 2))) * Math.abs(ca); x -= Math.sign(ca) * orb * 0.012; // the hollow of the orbit
        const nas = Math.exp(-(Math.pow((t - 0.84) / 0.1, 2))) * Math.max(0, sa) * Math.max(0, sa); y -= nas * 0.008; // the roof of the nose falls away
        pos.push(x, y, z); uv.push(k / NS * 2, t * 2); } }
    for (let r = 0; r < NR; r++) for (let k = 0; k < NS; k++) { const a = r * (NS + 1) + k, b2 = a + NS + 1; idx.push(a, a + 1, b2, a + 1, b2 + 1, b2); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const skull = new THREE.Mesh(geo, M.bone); skull.castShadow = true; sk.add(skull); const zt = t => -0.06 + 0.3 * t;
    for (const sd of [-1, 1]) { // orbits: a raised rim of bone round a black hollow, looking out to the side and a little forward; an ember far back in each
      const o = new THREE.Group(), rim = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0055, 6, 16), M.bone), hole = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 8), M.dark); hole.scale.set(1, 1, 0.45); hole.position.z = -0.004; o.add(rim, hole);
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), glow); e.position.z = 0.003; o.add(e); o.position.set(sd * 0.05, 0.016, zt(0.3)); o.rotation.y = sd * 0.95; o.rotation.z = sd * -0.15; sk.add(o);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.019, 0.035, 8), M.bone); ped.position.set(sd * 0.03, 0.05, zt(0.14)); ped.rotation.z = sd * -0.3; sk.add(ped); // the pedicle the antler grows from
      const zy = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.07, 5), M.bone); zy.rotation.x = Math.PI / 2 - 0.12; zy.position.set(sd * 0.058, -0.008, zt(0.36)); sk.add(zy); // cheekbone
      for (let i = 0; i < 6; i++) { const t = 0.47 + i * 0.045, tt = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.012, 0.011), M.bone); tt.position.set(sd * (prof(t, KW) * 0.72), prof(t, KY) - prof(t, KH) * 0.55 - 0.004, zt(t)); tt.rotation.y = rnd(-0.2, 0.2); sk.add(tt); } }
    { const n = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), M.dark); n.scale.set(0.0125, 0.007, 0.04); n.position.set(0, prof(0.86, KY) + prof(0.86, KH) - 0.008, zt(0.86)); n.rotation.x = 0.09; sk.add(n); // the open nose
      const sut = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.002, 0.12), M.dark); sut.position.set(0, prof(0.5, KY) + prof(0.5, KH) + 0.0002, zt(0.5)); sut.rotation.x = 0.075; sk.add(sut); } // the seam down the face
    { const mk = P.marks = new THREE.Group(); P.markMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.4, 3.0), fog: false }); // three strokes of a wolf's claw down the brow of the skull: they are not there until the old wolf is in him
      for (const x of [-0.019, 0, 0.019]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.004, 0.105), P.markMat); m.position.set(x + 0.006, prof(0.3, KY) + prof(0.3, KH) * 0.97 - Math.abs(x) * 0.25, zt(0.3)); m.rotation.set(0.09, 0.22, 0); mk.add(m); } mk.visible = false; sk.add(mk); }
    sk.scale.setScalar(1.3); sk.position.set(0, 0.2, 0.1); sk.rotation.x = 1.0; head.add(sk); P.skull = sk;
    // antlers: a heavy beam each side sweeping out, back and up, with brow, bez and trez tines and a forked crown
    P.ice = []; P.iceMat = new THREE.MeshPhysicalMaterial({ color: 0x8fc0dc, roughness: 0.15, envMapIntensity: 1.2, clearcoat: 1, emissive: 0x1c4a70, emissiveIntensity: 0.9, transparent: true, opacity: 0.9, flatShading: true });
    const beam = sd => { const g = new THREE.Group(), B = [[0, 0, 0], [0.07, 0.08, -0.03], [0.17, 0.17, -0.09], [0.25, 0.33, -0.12], [0.26, 0.5, -0.07], [0.21, 0.64, 0.02]].map(q => [q[0] * sd, q[1], q[2]]);
      g.add(taperedCurve(B, 0.02, 0.006, M.bone)); const tine = (i, d, l, r) => { const a = B[i]; g.add(taperedCurve([a, [a[0] + d[0] * sd * l * 0.5, a[1] + d[1] * l * 0.4, a[2] + d[2] * l * 0.5], [a[0] + d[0] * sd * l, a[1] + d[1] * l, a[2] + d[2] * l]], r, 0.003, M.bone)); };
      tine(1, [0.2, 0.5, 1], 0.16, 0.011); tine(2, [0.5, 0.7, 0.8], 0.19, 0.012); tine(3, [0.9, 0.5, 0.3], 0.2, 0.011); tine(4, [0.8, 0.7, -0.4], 0.17, 0.01); tine(5, [-0.5, 0.9, 0.5], 0.13, 0.008); tine(5, [0.7, 0.8, -0.2], 0.12, 0.008);
      for (const [i, l] of [[1, 0.07], [2, 0.11], [3, 0.14], [4, 0.12], [5, 0.16], [5, 0.09]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.013, l, 5), P.iceMat); m.geometry.translate(0, l * 0.45, 0); m.position.set(B[i][0] + rnd(-0.01, 0.01), B[i][1], B[i][2] + rnd(-0.01, 0.01)); m.rotation.set(rnd(-0.6, 0.6), rnd(0, 6), sd * rnd(-0.9, -0.2)); m.visible = false; g.add(m); P.ice.push(m); } // what grows on them after the lake
      g.position.set(sd * 0.039, 0.25, 0.13); g.rotation.x = -0.2; return g; };
    head.add(beam(1), beam(-1));
    // the thongs that tie the skull on, and bone toggles hanging at the temples
    for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.004, 0.06, 5), M.bone); t.position.set(sd * 0.135, 0.05 - k * 0.03, 0.06 - k * 0.03); t.rotation.z = sd * 0.25; head.add(t); } }
  pieceU(A, 'Head', head);

  // ---- the bear's pelt: a heavy mantle lying on the shoulders, thick behind the neck, with the forepaws hanging down the chest ----
  const mantle = P.mantle = new THREE.Group();
  { const yoke = pelt(F, 0.34, 0.13, 0.25, 420, down, { len: [0.06, 0.13], wide: [0.013, 0.024], ru: 5, rv: 2 }); yoke.position.set(0, 0.25, -0.02); mantle.add(yoke);
    const ruff = pelt(F, 0.2, 0.11, 0.17, 220, down, { len: [0.06, 0.12], wide: [0.013, 0.022] }); ruff.position.set(0, 0.34, -0.09); mantle.add(ruff);
    for (const sd of [-1, 1]) { const paw = pelt(F, 0.075, 0.2, 0.05, 110, down, { len: [0.04, 0.08] }); paw.position.set(sd * 0.13, 0.08, 0.2); paw.rotation.set(0.12, 0, sd * -0.1); mantle.add(paw);
      for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.05, 5), M.bone); c.position.set(sd * 0.13 + (k - 1.5) * 0.024, -0.13, 0.215); c.rotation.x = Math.PI - 0.3; mantle.add(c); } }
    // across the chest: a baldric of hide carrying the javelins, and a string of teeth
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.022, 5, 26), M.hide); strap.scale.set(1, 1, 0.82); strap.rotation.set(Math.PI / 2 - 0.12, 0.72, 0); strap.position.set(0, 0.06, 0.0); mantle.add(strap);
    for (let i = 0; i < 11; i++) { const a = -0.9 + i * 0.18, t = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.045, 5), M.bone); t.position.set(Math.sin(a) * 0.17, 0.16 - Math.cos(a) * 0.05 - 0.035 * Math.cos(a * 1.7), 0.2 + Math.cos(a) * 0.04); t.rotation.x = Math.PI; mantle.add(t); } }
  pieceU(A, 'Spine2', mantle);
  // the javelins on his back: three, in a hide sling, heads up over the right shoulder
  const quiver = P.quiver = new THREE.Group(); P.jav = [];
  { const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.55, 9, 1, true), M.hide); sl.material = M.hide.clone(); sl.material.side = THREE.DoubleSide; sl.position.y = -0.2; quiver.add(sl);
    for (let i = 0; i < 3; i++) { const j = makeSpear(M, 1.7, 0.85).group; j.position.set((i - 1) * 0.036, 0.05 + i * 0.03, (i % 2) * 0.03 - 0.015); j.rotation.z = (i - 1) * 0.045; quiver.add(j); P.jav.push(j); }
    quiver.rotation.set(0.1, 0, 0.42); }
  pieceU(A, 'Spine2', quiver, -0.08, 0.05, -0.27);
  // the axe, slung at his back until he wants it
  const slung = P.slung = makeAxe(M).group; slung.rotation.set(0.1, Math.PI / 2, Math.PI - 0.45); pieceU(A, 'Spine2', slung, 0.1, 0.4, -0.25);

  // ---- arms: the pelt carried out over each shoulder; hide bracers bound with thong; fur at the wrists ----
  P.arms = [];
  for (const [S, sd] of [['Left', 1], ['Right', -1]]) {
    const sh = pelt(F, 0.125, 0.15, 0.135, 170, along, { len: [0.05, 0.1], wide: [0.012, 0.02] }); sh.rotation.z = 0; P.arms.push(pieceU(A, S + 'Arm', sh, 0, 0.05, 0));
    const br = new THREE.Group(), tube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.2, 12, 1, true), M.hide); tube.position.y = 0.12; br.add(tube); for (let k = 0; k < 4; k++) br.add(lashing(M.wood, 0.045 + k * 0.05, 0.062 - k * 0.0028, 0.008));
    const wc = cuff(F, 0.066, 0.058, 0.07, 70); wc.position.y = 0.025; br.add(wc); const ec = cuff(F, 0.052, 0.05, 0.05, 50); ec.position.y = 0.235; br.add(ec); P.arms.push(pieceU(A, S + 'ForeArm', br));
  }
  // ---- waist: a broad belt, a pelt wrapped round the hips to mid-thigh and split at the sides so the legs are free, a knife, a horn ----
  const hips = P.hips = new THREE.Group();
  { const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.22, 0.085, 22, 1, true), M.hide); belt.position.y = 0.06; hips.add(belt); const bk = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.009, 5, 12), M.iron); bk.position.set(0, 0.06, 0.218); hips.add(bk);
    for (const [a0, a1, L, n] of [[-0.62, 0.62, 0.42, 150], [Math.PI - 0.7, Math.PI + 0.7, 0.5, 170], [Math.PI / 2 - 0.42, Math.PI / 2 + 0.42, 0.3, 70], [-Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42, 0.3, 70]]) { // front, back, and two short side flaps
      const geo = new THREE.CylinderGeometry(0.225, 0.27, L, 10, 4, true, a0, a1 - a0), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i) / L, e = Math.sin(p.getX(i) * 31 + p.getZ(i) * 17) * 0.02 * t; p.setY(i, p.getY(i) + e); } geo.computeVertexNormals(); geo.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? 1.5 : 2); });
      const m = new THREE.Mesh(geo, F.matD.clone()); m.material.side = THREE.DoubleSide; m.position.y = 0.02 - L / 2; m.castShadow = true; hips.add(m);
      const lk = locks(n, (pp, nn) => { const a = rnd(a0, a1), t = Math.random(), r = 0.225 + 0.045 * t; pp.set(Math.sin(a) * r, 0.02 - t * L, Math.cos(a) * r); nn.set(Math.sin(a), 0, Math.cos(a)); }, F.lock, down, [0.05, 0.1], [0.011, 0.02], 0.2); hips.add(lk); }
    const kn = new THREE.Group(), sheath = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.26, 6), M.hide); sheath.rotation.x = Math.PI; sheath.position.y = -0.12; sheath.scale.z = 0.55; kn.add(sheath); const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.11, 7), M.bone); hl.position.y = 0.06; kn.add(hl); kn.position.set(-0.2, 0.0, 0.1); kn.rotation.z = 0.25; hips.add(kn);
    const horn = taperedCurve([[0, 0, 0], [0.02, -0.08, 0.02], [0.07, -0.16, 0.03], [0.14, -0.2, 0.02]], 0.03, 0.006, M.bone); horn.position.set(0.2, 0.02, 0.08); hips.add(horn);
    for (let i = 0; i < 3; i++) { const sk = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M.bone); sk.scale.set(0.8, 0.9, 1.3); sk.position.set(0.16 - i * 0.07, -0.03 - (i % 2) * 0.02, -0.19 - (i === 1 ? 0.02 : 0)); hips.add(sk); } }
  pieceU(A, 'Hips', hips);
  // ---- legs: hide bound round the shin with crossed thongs, a deep cuff of fur under the knee and another at the ankle ----
  P.legs = [];
  for (const S of ['Left', 'Right']) { const g = new THREE.Group(), c1 = cuff(F, 0.082, 0.072, 0.12, 110, { len: [0.04, 0.09] }); c1.position.y = 0.09; g.add(c1); const c2 = cuff(F, 0.066, 0.07, 0.09, 80); c2.position.y = 0.4; g.add(c2);
    for (let k = 0; k < 5; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.066 - k * 0.002, 0.005, 4, 14), M.wood); t.rotation.x = Math.PI / 2 + (k % 2 ? 0.35 : -0.35); t.position.y = 0.17 + k * 0.045; g.add(t); }
    P.legs.push(pieceU(A, S + 'Leg', g)); }
  return P;
}

// ---------- the wolves ----------
// One dire wolf: its own copy of the rig, its own mixer.  All it knows is how to stand somewhere, face a way, and play a clip.
function ghostMat(map) { // a spirit that reads against snow and against dark trees alike: a deep blue body, lit from inside, with a hard bright edge
  const m = new THREE.MeshStandardMaterial({ map, color: new THREE.Color(0.1, 0.22, 0.5), emissive: new THREE.Color(0.1, 0.5, 1.5), emissiveMap: map, emissiveIntensity: 1.5, roughness: 1, metalness: 0, envMapIntensity: 0, transparent: true, opacity: 0, fog: false });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + String.fromCharCode(10) + ' { float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.2); totalEmissiveRadiance += vec3(0.55, 1.5, 3.2) * rim * 1.6; }'); };
  return m; }
export class Wolf {
  constructor(scene, gltf, size = 1.05, ghost = false) {
    this.root = new THREE.Group(); this.model = SkeletonUtils.clone(gltf.scene); this.model.scale.setScalar(size); this.root.add(this.model); scene.add(this.root); this.size = size;
    this.mats = []; this.ghost = ghost; this.model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.material = ghost ? ghostMat(o.material.map) : o.material.clone(); if (!ghost) o.material.envMapIntensity = 0.35; this.mats.push(o.material); } }); // a spirit is the same animal with the light coming through it
    this.mixer = new THREE.AnimationMixer(this.model); this.act = {}; for (const c of gltf.animations) this.act[c.name] = this.mixer.clipAction(c); this.cur = null; this.curName = '';
    this.pos = this.root.position; this.yaw = 0; this.vis = false; this.root.visible = false; this.howl = 0; this.bn = {}; this.model.traverse(o => { if (o.isBone) this.bn[o.name] = o; });
  }
  play(name, o = {}) { const a = this.act[name]; if (!a) return null; if (this.curName === name && !o.restart) { if (o.speed) a.timeScale = o.speed; return a; } a.reset(); a.setLoop(o.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; a.timeScale = o.speed || 1; a.fadeIn(o.fade == null ? 0.3 : o.fade).play(); if (this.cur && this.cur !== a) this.cur.fadeOut(o.fade == null ? 0.3 : o.fade); if (this.stepping && name !== 'walk_loop' && name !== 'idle_loop') { this.act.walk_loop.fadeOut(0.25); } this.stepping = false; this.stepW = 0; this.cur = a; this.curName = name; return a; }
  show(v) { this.vis = v; this.root.visible = v; }
  fade(a) { for (const m of this.mats) m.opacity = a; }
  update(dt) { if (!this.vis) return; const b = this.bn, hq = this.hq || (this.hq = {}); for (const n in hq) b[n].quaternion.copy(hq[n]); // put back what the howl bent, in case the clip does not key that bone
    { let d = this.yaw - (this.py == null ? this.yaw : this.py); d = Math.atan2(Math.sin(d), Math.cos(d)); this.py = this.yaw; const rate = dt > 0 ? Math.min(6, Math.abs(d) / dt) : 0; this.yr = (this.yr || 0) + (rate - (this.yr || 0)) * Math.min(1, 6 * dt); const wk = this.act.walk_loop; // an animal that turns where it stands moves its feet to do it
      if (wk && this.curName === 'idle_loop') { const tg = Math.min(1, Math.max(0, (this.yr - 0.12) / 0.8)); this.stepW = (this.stepW || 0) + (tg - (this.stepW || 0)) * Math.min(1, 5 * dt); if (this.stepW > 0.02) { if (!this.stepping) { wk.reset(); wk.play(); this.stepping = true; } wk.enabled = true; wk.timeScale = 0.8; wk.setEffectiveWeight(this.stepW); } else if (this.stepping) { wk.setEffectiveWeight(0); wk.stop(); this.stepping = false; } } }
    this.mixer.update(dt); this.root.rotation.order = 'YXZ'; this.root.rotation.y = this.yaw + (this.flip ? Math.PI : 0); this.root.rotation.x += ((this.pitch || 0) - this.root.rotation.x) * Math.min(1, 14 * dt);
    for (const [n, a] of [['neck_01', 0.42], ['neck_02', 0.42], ['head', 0.5], ['jaw', -0.38]]) if (b[n]) { (hq[n] || (hq[n] = b[n].quaternion.clone())).copy(b[n].quaternion); if (this.howl > 0.01) b[n].rotateX(a * this.howl); } } // the muzzle goes up and the throat opens
}
// both weapons live in his right hand and only one is shown: the spear to begin with, the axe once he has thrown the spear away
export function makeHuntWeapons(M) {
  const g = new THREE.Group(), spear = makeSpear(M, 2.05, 0.74), axe = makeAxe(M, 1.4), base = new THREE.Object3D(), tip = new THREE.Object3D(); g.add(spear.group, axe.group, base, tip);
  const W = { group: g, base, tip, spear, axe, mode: '', set(mode) { W.mode = mode; spear.group.visible = mode === 'spear'; axe.group.visible = mode === 'axe'; const s = mode === 'axe' ? axe : spear; base.position.copy(s.base.position); tip.position.copy(s.tip.position); if (mode === 'none') { base.position.set(0, 0.02, 0); tip.position.set(0, 0.12, 0); } } };
  W.set('spear'); return W;
}
