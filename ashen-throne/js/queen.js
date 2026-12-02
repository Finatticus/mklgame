// The Eclipse Saint: everything that makes the second boss herself rather than the Ashen King.
// A tall narrow figure in pearl enamel and gold-worked silk; a moon-bladed glaive taller than she is; behind her head
// a moon with something passing in front of it, and - from her second form - the great gilded rings of an armillary
// turning round it.  No wings, no greatsword: nothing here is shared with the knight but the skeleton underneath.
import * as THREE from 'three';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const QUEEN = {
  raise: 1.15, upper: 0.9, head: 0.9,
  ph: {
    1: { name: '蝕月聖女・伊瑟琳', sub: '', glow: [1.05, 1.25, 1.6] },
    2: { name: '金環之主・伊瑟琳', sub: '第二型態・金環蝕', glow: [2.0, 1.4, 0.42] },
    3: { name: '血月化身', sub: '最終型態・全蝕', glow: [1.8, 0.13, 0.1] }
  },
  intro: '溺月聖堂的主祭',
  win: ['月　蝕　已　盡', '溺月聖堂，重歸寂靜']
};

// height picture -> tangent-space normal map, so embroidery and weave really stand up under the light
function heightToNormal(src, strength) {
  const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data, out = document.createElement('canvas'); out.width = w; out.height = h;
  const o = out.getContext('2d'), img = o.createImageData(w, h), H = (x, y) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4; img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255; }
  o.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(out); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// ivory silk damask worked with gold thread: colour, a metal mask for the thread, and a relief for both
function silk(S, draw) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, cc = mk(), cm = mk(), chh = mk(), x = cc.getContext('2d'), m = cm.getContext('2d'), hh = chh.getContext('2d');
  x.fillStyle = '#cfc7b6'; x.fillRect(0, 0, S, S); m.fillStyle = '#000'; m.fillRect(0, 0, S, S); hh.fillStyle = '#404040'; hh.fillRect(0, 0, S, S);
  for (let i = 0; i < S * 1.2; i++) { const px = Math.random() * S, w = rnd(0.5, 2); x.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '130,115,90' : '255,252,244') + ',' + rnd(0.03, 0.08) + ')'; x.fillRect(px, 0, w, S); hh.fillStyle = 'rgba(255,255,255,' + rnd(0.02, 0.06) + ')'; hh.fillRect(px, 0, w, S); }
  // tone-on-tone damask: ogee leaves in staggered rows, a shade lighter where the weave catches the light
  const N = 12, cw = S / N, chh2 = cw * 1.5;
  for (let j = -1; j < S / chh2 + 1; j++) for (let i = -1; i <= N; i++) { const cx = (i + (j % 2 ? 0.5 : 0)) * cw + cw / 2, cy = j * chh2 + chh2 / 2;
    for (const [g, col] of [[x, 'rgba(255,250,238,0.5)'], [hh, 'rgba(255,255,255,0.22)']]) { g.fillStyle = col; g.beginPath(); g.moveTo(cx, cy - chh2 * 0.46); g.bezierCurveTo(cx + cw * 0.5, cy - chh2 * 0.15, cx + cw * 0.3, cy + chh2 * 0.3, cx, cy + chh2 * 0.46); g.bezierCurveTo(cx - cw * 0.3, cy + chh2 * 0.3, cx - cw * 0.5, cy - chh2 * 0.15, cx, cy - chh2 * 0.46); g.fill(); }
    x.fillStyle = 'rgba(150,135,105,0.35)'; x.beginPath(); x.ellipse(cx, cy, cw * 0.09, chh2 * 0.16, 0, 0, 6.3); x.fill(); }
  const gold = fn => { for (const [g, col] of [[x, '#b48c36'], [m, '#fff'], [hh, '#fff']]) { g.fillStyle = col; g.strokeStyle = col; fn(g); } x.save(); x.globalCompositeOperation = 'source-atop'; x.restore(); };
  draw(gold, S, x, m, hh);
  const tc = new THREE.CanvasTexture(cc), tm = new THREE.CanvasTexture(cm); tc.colorSpace = THREE.SRGBColorSpace; for (const t of [tc, tm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return { map: tc, metal: tm, normal: heightToNormal(chh, 2.6) };
}
const star = (g, px, py, s) => { g.beginPath(); g.moveTo(px, py - s * 1.7); g.lineTo(px + s * 0.32, py - s * 0.32); g.lineTo(px + s, py); g.lineTo(px + s * 0.32, py + s * 0.32); g.lineTo(px, py + s * 1.7); g.lineTo(px - s * 0.32, py + s * 0.32); g.lineTo(px - s, py); g.lineTo(px - s * 0.32, py - s * 0.32); g.fill(); };
function gownTextures() {
  return silk(1024, (gold, S, x, m, hh) => {
    const Y = v => S - v * S; // v = 0 at the hem
    gold(g => { g.fillRect(0, Y(0.02), S, S * 0.02); g.fillRect(0, Y(0.034), S, 3); g.fillRect(0, Y(0.19), S, 3); g.fillRect(0, Y(0.2), S, 1.5); });
    const N = 16, cw = S / N;
    for (let k = 0; k < N; k++) { const cx = (k + 0.5) * cw, cy = Y(0.11), r = cw * 0.3, ph = k / N; // the moon through its covering, all round the hem
      gold(g => { g.beginPath(); g.arc(cx, cy, r, 0, 6.3); g.fill(); g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r * 1.34, 0, 6.3); g.stroke(); for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283, r1 = r * (q % 3 ? 1.6 : 1.95); g.beginPath(); g.moveTo(cx + Math.sin(a) * r * 1.42, cy + Math.cos(a) * r * 1.42); g.lineTo(cx + Math.sin(a) * r1, cy + Math.cos(a) * r1); g.stroke(); } });
      for (const [g, col] of [[x, '#cfc7b6'], [m, '#000'], [hh, '#404040']]) { g.fillStyle = col; g.beginPath(); g.arc(cx + (ph - 0.5) * r * 3.2, cy, r * 0.95, 0, 6.3); g.fill(); }
      gold(g => { g.lineWidth = 1.8; g.beginPath(); g.arc(cx, cy, r, 0, 6.3); g.stroke(); }); }
    for (let k = 0; k < N * 3; k++) { const px = (k + 0.5) * cw / 3, top = 0.24 + ((k * 7) % 5) * 0.07 + (k % 3 === 1 ? 0.17 : 0); // fine rays climbing from the hem, each ending in a star
      gold(g => { g.lineWidth = k % 3 === 1 ? 2.2 : 1.2; g.beginPath(); g.moveTo(px, Y(0.2)); g.lineTo(px, Y(top)); g.stroke(); star(g, px, Y(top) - 9, k % 3 === 1 ? 8 : 4.5); }); }
    for (let i = 0; i < 220; i++) { const px = Math.random() * S, v = rnd(0.24, 0.95), s = rnd(0.8, 2.2) * (1 - v * 0.5); gold(g => { g.beginPath(); g.arc(px, Y(v), s, 0, 6.3); g.fill(); }); }
    // the stole down the front: a broad gold-bordered band carrying a column of eclipses
    const fx = S / 2, fw = S * 0.05;
    for (const [g, col] of [[x, '#d9d1c0'], [m, '#000'], [hh, '#5a5a5a']]) { g.fillStyle = col; g.fillRect(fx - fw, 0, fw * 2, S); }
    gold(g => { g.fillRect(fx - fw, 0, 5, S); g.fillRect(fx + fw - 5, 0, 5, S); g.fillRect(fx - fw + 9, 0, 1.5, S); g.fillRect(fx + fw - 10.5, 0, 1.5, S);
      for (let k = 0; k < 9; k++) { const cy = Y(0.08 + k * 0.105), r = fw * 0.5; g.lineWidth = 2.5; g.beginPath(); g.arc(fx, cy, r, 0, 6.3); g.stroke(); g.beginPath(); g.arc(fx + r * (0.9 - k * 0.11), cy, r * 0.82, 0, 6.3); g.fill(); star(g, fx, cy + r * 2.1, 5); } });
    gold(g => { g.fillRect(0, Y(1), S, 12); g.fillRect(0, Y(0.972), S, 2.5); });
  });
}
function sleeveTextures() {
  return silk(512, (gold, S) => { gold(g => { g.fillRect(0, 0, S, S * 0.045); g.fillRect(0, S * 0.06, S, 3); g.fillRect(0, S * 0.16, S, 2); for (let k = 0; k < 10; k++) { const cx = (k + 0.5) * S / 10; g.beginPath(); g.arc(cx, S * 0.11, S * 0.022, 0, 6.3); g.fill(); star(g, cx + S / 20, S * 0.11, 4); } }); });
}
const silkMat = (t, rep) => { for (const k of ['map', 'metal', 'normal']) t[k].repeat.set(rep[0], rep[1]);
  return new THREE.MeshPhysicalMaterial({ map: t.map, normalMap: t.normal, normalScale: new THREE.Vector2(1.1, 1.1), metalnessMap: t.metal, metalness: 1, roughness: 0.52, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(0.55, 0.52, 0.45), emissiveMap: t.metal, emissive: new THREE.Color(0, 0, 0), side: THREE.DoubleSide, envMapIntensity: 0.9 }); };

// The gown: a stack of rings hung from the hips.  Each ring follows the one above a little late, so the silk trails
// when she moves, swings when she turns, lies out on the water behind her, and settles in a heap when she kneels.
export class Gown {
  constructor(scene) {
    this.NR = 16; this.NS = 96; const { NR, NS } = this, n = NR * (NS + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
    for (let j = 0; j < NR; j++) for (let i = 0; i <= NS; i++) { const k = j * (NS + 1) + i; uv[k * 2] = i / NS; uv[k * 2 + 1] = 1 - j / (NR - 1); }
    for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NS; i++) { const a = j * (NS + 1) + i, b = a + NS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mat = silkMat(gownTextures(), [1, 1]);
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.c = Array.from({ length: NR }, () => new V3()); this.r = new Float32Array(NR); this.init = false; this.hem = new V3(); this.hemR = 1.5; this.prevY = 0; this.vy = 0;
    this.sph = Array.from({ length: NR }, () => ({ c: new V3(), r: 0 })); this.bA = new Float32Array(16); this.bD = new Float32Array(16);
  }
  update(dt, hip, yaw, L, grow, time, legs) {
    const { NR, NS, c } = this, p = this.geo.attributes.position.array, sn = Math.sin(yaw), cs = Math.cos(yaw);
    this.vy += ((hip.y - this.prevY) / Math.max(dt, 1e-3) - this.vy) * Math.min(1, 8 * dt); this.prevY = hip.y; const lift = clamp(-this.vy * 0.06, -0.25, 0.5); // falling: the skirt fills with air; rising: it draws in
    for (let j = 0; j < NR; j++) {
      const u = j / (NR - 1), tr = 0.85 * grow * Math.pow(u, 2.2), tx = hip.x - sn * tr, tz = hip.z - cs * tr, k = this.init ? 1 - Math.exp(-dt * (34 - 30 * u)) : 1;
      c[j].x += (tx - c[j].x) * k; c[j].z += (tz - c[j].z) * k;
      let y = hip.y + 0.26 * grow - u * L; const over = Math.max(0, 0.07 - y); y = Math.max(0.07 + 0.011 * (NR - 1 - j), y); c[j].y = y;
      let r = (0.42 + (0.34 * u + 0.66 * Math.pow(u, 2.3)) * (1 + lift * u)) * grow + Math.min(over, 1.6) * 0.42 + (j === NR - 1 ? 0.16 * grow : 0); // the last ring is the hem lying out on the water
      let nb = 0; const bA = this.bA, bD = this.bD; // bumps: where a knee or shin stands out at this height the cloth is pushed out over it, in that direction only
      if (legs) for (let q = 0; q < legs.length; q++) { const lp = legs[q]; if (Math.abs(lp.y - y) < 0.55 * grow || (over > 0 && lp.y < 0.7 * grow)) { const ox = lp.x - c[j].x, oz = lp.z - c[j].z, d = Math.hypot(ox, oz) + 0.3 * grow; if (d > r) { bA[nb] = Math.atan2(ox * cs - oz * sn, ox * sn + oz * cs); bD[nb++] = d; } } }
      this.r[j] = r;
      for (let i = 0; i <= NS; i++) {
        const th = i / NS * Math.PI * 2 + Math.PI, bk = Math.max(0, -Math.cos(th)); // seam at the back
        const fold = Math.sin(th * 16 + Math.sin(th * 3) * 0.8 + j * 0.22), fold2 = Math.sin(th * 37 + j * 0.6);
        let rb = r; for (let q = 0; q < nb; q++) { let da = th - bA[q]; da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2; const w = Math.cos(clamp(da * 1.15, -Math.PI / 2, Math.PI / 2)), v = r + (bD[q] - r) * w * w; if (v > rb) rb = v; }
        const rr = rb * (1 + (0.015 + 0.07 * u) * fold + 0.012 * u * fold2 + 0.025 * u * Math.sin(th * 4 - time * 1.3 + j * 0.5)) * (1 + 0.6 * u * u * bk * bk);
        const dx = Math.sin(th), dz = Math.cos(th), o = (j * (NS + 1) + i) * 3;
        p[o] = c[j].x + (dx * cs + dz * sn) * rr; p[o + 1] = y + (j === NR - 1 ? 0 : 0.012 * u * grow * fold); p[o + 2] = c[j].z + (-dx * sn + dz * cs) * rr;
      }
      const s = this.sph[j]; s.c.set(c[j].x - sn * 0.25 * r * u, y, c[j].z - cs * 0.25 * r * u); s.r = r * (1.05 + 0.25 * u * u); // what the mantle must lie over
    }
    this.init = true; this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
    { const nr = this.geo.attributes.normal.array; for (let j = 0; j < NR; j++) { const a = j * (NS + 1) * 3, b = a + NS * 3; for (let q = 0; q < 3; q++) { const v = (nr[a + q] + nr[b + q]) * 0.5; nr[a + q] = nr[b + q] = v; } } }
    this.hem.copy(c[NR - 1]); this.hemR = this.r[NR - 1];
  }
}

// A wide hanging sleeve: tube from the upper arm to the wrist, ending in a long open mouth that hangs with gravity.
export class Sleeve {
  constructor(scene, mat) {
    this.NR = 5; this.NS = 18; const { NR, NS } = this, n = NR * (NS + 1), uv = new Float32Array(n * 2), idx = [];
    for (let j = 0; j < NR; j++) for (let i = 0; i <= NS; i++) { const k = j * (NS + 1) + i; uv[k * 2] = i / NS * 2; uv[k * 2 + 1] = j / (NR - 1); }
    for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NS; i++) { const a = j * (NS + 1) + i, b = a + NS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.dn = new V3(0, -1, 0); this.a = new V3(); this.u = new V3(); this.v = new V3(); this.t = new V3(); this.cc = new V3();
  }
  update(dt, sh, el, wr, S) {
    const { NR, NS, a, u, v, t, cc } = this, p = this.geo.attributes.position.array;
    a.subVectors(wr, el).normalize();
    t.set(0, -1, 0).addScaledVector(a, a.y); // gravity, flattened into the plane across the forearm
    if (t.lengthSq() > 0.05) { t.normalize(); this.dn.lerp(t, Math.min(1, 7 * dt)).normalize(); }
    u.copy(this.dn).addScaledVector(a, -this.dn.dot(a)).normalize(); v.crossVectors(a, u);
    for (let j = 0; j < NR; j++) {
      let rw, rh, off = 0;
      if (j === 0) { cc.lerpVectors(sh, el, 0.14); rw = rh = 0.125 * S; }
      else if (j === 1) { cc.copy(el); rw = rh = 0.13 * S; }
      else if (j === 2) { cc.lerpVectors(el, wr, 0.5); rw = 0.14 * S; rh = 0.165 * S; off = 0.03 * S; }
      else if (j === 3) { cc.lerpVectors(el, wr, 0.84); rw = 0.15 * S; rh = 0.24 * S; off = 0.1 * S; }
      else { cc.lerpVectors(el, wr, 0.97); rw = 0.16 * S; rh = 0.33 * S; off = 0.19 * S; } // the mouth: a tall oval hanging below the wrist, the hand comes out through it
      for (let i = 0; i <= NS; i++) { const th = i / NS * Math.PI * 2, cu = Math.cos(th), sv = Math.sin(th), o = (j * (NS + 1) + i) * 3, du = cu * rh + off, dv = sv * rw;
        p[o] = cc.x + u.x * du + v.x * dv; p[o + 1] = cc.y + u.y * du + v.y * dv; p[o + 2] = cc.z + u.z * du + v.z * dv; }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
}

// The eclipse behind her head, and the armillary that opens round it.
export class Eclipse {
  constructor(scene, gold) {
    const g = this.group = new THREE.Group(); scene.add(g); this.R = 1.05;
    this.bright = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }); this.rim = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const dark = new THREE.MeshBasicMaterial({ color: 0x030304 }), R = this.R;
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(R, 56), this.bright); this.moon.visible = false; g.add(this.moon);
    this.shadow = new THREE.Group(); for (const s of [1, -1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(R, 56), s > 0 ? dark : gold); d.position.z = 0.035 * s; if (s < 0) d.rotation.y = Math.PI; this.shadow.add(d); } this.shadow.visible = false; g.add(this.shadow);
    this.rimMesh = new THREE.Mesh(new THREE.TorusGeometry(R * 1.015, 0.012, 6, 72), this.rim); g.add(this.rimMesh);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(R * 1.1, 0.03, 8, 72), gold); frame.castShadow = true; g.add(frame, new THREE.Mesh(new THREE.TorusGeometry(R * 1.2, 0.012, 6, 72), gold));
    this.rayMat = gold.clone(); this.rayMat.emissive = new THREE.Color(0, 0, 0); this.rays = new THREE.Group(); g.add(this.rays); this.N = 44;
    for (let i = 0; i < this.N; i++) { const a = i / this.N * Math.PI * 2, len = (i % 4 === 0 ? 1.45 : i % 2 === 0 ? 0.9 : 0.48) * (0.85 + 0.3 * Math.abs(Math.sin(i * 12.9))), m = new THREE.Mesh(new THREE.ConeGeometry(i % 4 === 0 ? 0.03 : 0.02, 1, 4), this.rayMat); m.userData = { a, len }; m.rotation.z = -a; m.castShadow = true; this.rays.add(m); }
    // armillary: three graduated hoops and an outer scale, each in two halves so that they can break
    this.armMat = gold.clone(); this.armMat.emissive = new THREE.Color(0, 0, 0); this.arm = new THREE.Group(); this.arm.position.z = -0.12; g.add(this.arm); this.rings = [];
    const defs = [[1.75, 0.2, -0.08, 0.5, 24], [2.15, -0.14, 0.2, -0.34, 30], [2.55, 0.1, 0.16, 0.22, 36], [2.9, 0, 0, -0.1, 72]];
    defs.forEach(([Rr, tx, ty, sp, ticks], n) => { const ring = new THREE.Group(), spin = new THREE.Group(); ring.add(spin); const halves = [];
      for (let hk = 0; hk < 2; hk++) { const hg = new THREE.Group(), band = new THREE.Mesh(new THREE.TorusGeometry(Rr, n === 3 ? 0.014 : 0.028, 6, 56, Math.PI), this.armMat); band.scale.z = n === 3 ? 4.5 : 2.4; band.castShadow = true; hg.add(band);
        hg.add(new THREE.Mesh(new THREE.TorusGeometry(Rr + 0.035, 0.008, 5, 56, Math.PI), this.armMat), new THREE.Mesh(new THREE.TorusGeometry(Rr - 0.035, 0.008, 5, 56, Math.PI), this.armMat));
        for (let k = 0; k < ticks / 2; k++) { const a = (k + 0.5) / (ticks / 2) * Math.PI, big = k % 3 === 1, tk = new THREE.Mesh(new THREE.BoxGeometry(0.012, big ? 0.14 : 0.07, 0.07), this.armMat); tk.position.set(Math.cos(a) * (Rr - (big ? 0.09 : 0.05)), Math.sin(a) * (Rr - (big ? 0.09 : 0.05)), 0); tk.rotation.z = a + Math.PI / 2; hg.add(tk); }
        hg.rotation.z = hk * Math.PI; spin.add(hg); halves.push(hg); }
      if (n < 3) { const orb = new THREE.Mesh(new THREE.SphereGeometry(0.075 + n * 0.012, 14, 10), n === 1 ? this.rim : this.armMat); orb.position.set(Rr, 0, 0); spin.add(orb); }
      ring.userData = { tx, ty, sp, Rr, spin, halves }; this.arm.add(ring); this.rings.push(ring); });
    this.pos = new V3(); this.init = false; this.drop = 0;
  }
  // head: her head (world).  ecx/ecs/cor: the eclipse dials.  k: how far it has kindled.  open/spread: the armillary.  brk: how far it has broken.
  update(dt, head, yaw, grow, ecx, ecs, cor, k, glow, dead, free, time, spin, open, spread, brk, fly) {
    const g = this.group, R = this.R, sn = Math.sin(yaw), cs = Math.cos(yaw);
    if (!free) { const tx = head.x - sn * 1.25 * grow, ty = head.y, tz = head.z - cs * 1.25 * grow, kk = this.init ? 1 - Math.exp(-13 * dt) : 1; this.pos.x += (tx - this.pos.x) * kk; this.pos.y += (ty - this.pos.y) * kk; this.pos.z += (tz - this.pos.z) * kk; this.init = true; this.drop = 0; g.rotation.set(-0.1, yaw, 0); }
    else { this.drop = Math.min(1, this.drop + dt * 0.12); if (this.pos.y > 2.8) this.pos.y -= dt * 0.14; } // she has fallen: it hangs where it was, and the shadow slides off the moon
    g.position.copy(this.pos); g.scale.setScalar(grow);
    const ex = ecx + this.drop * 1.5; this.shadow.position.set(-ex * R, ex * R * 0.18, 0); this.shadow.scale.setScalar(ecs);
    const b = (0.44 + 0.04 * Math.sin(time * 2.1)) * k * (free ? 0.35 + 0.65 * this.drop : dead), w = free ? this.drop : 0;
    this.bright.color.setRGB((glow[0] + (1.1 - glow[0]) * w) * b, (glow[1] + (1.25 - glow[1]) * w) * b, (glow[2] + (1.6 - glow[2]) * w) * b); // once she is gone the moon comes out silver again
    this.rim.color.setRGB(glow[0] * 0.7 * k * dead, glow[1] * 0.7 * k * dead, glow[2] * 0.7 * k * dead);
    this.rayMat.emissive.setRGB(glow[0] * 0.1 * k * dead, glow[1] * 0.1 * k * dead, glow[2] * 0.1 * k * dead);
    this.rays.rotation.z += dt * spin;
    const N = this.N; this.rays.children.forEach((m, i) => { const kr = clamp(k * (N + 6) / 6 - i / 6, 0, 1) * (free ? 1 - this.drop : 1), len = Math.max(0.001, m.userData.len * cor * kr), a = m.userData.a, r0 = R * 1.24; m.scale.set(1, len, 1); m.position.set(Math.sin(a) * (r0 + len / 2), Math.cos(a) * (r0 + len / 2), 0); m.visible = kr > 0.01; });
    // the hoops: they come out of the disc one after another, tip into their planes, and turn; never lower than the floor allows
    const room = clamp((this.pos.y - 0.3) / (3.0 * grow), 0.2, 1), fall = free ? 1 - this.drop : 1;
    this.arm.visible = open > 0.004; this.armMat.emissive.setRGB(glow[0] * (0.06 + 0.25 * brk) * dead, glow[1] * (0.06 + 0.25 * brk) * dead, glow[2] * (0.06 + 0.25 * brk) * dead);
    if (this.arm.visible) this.rings.forEach((ring, n) => { const d = ring.userData, ko = clamp(open * 4.6 - n * 0.9, 0, 1), e = ko * ko * (3 - 2 * ko);
      ring.scale.setScalar(Math.max(0.001, (0.45 + 0.55 * e) * e * room * fall)); ring.rotation.set(d.tx * spread + 0.1, d.ty * spread, 0);
      d.spin.rotation.z += dt * d.sp * (1 + 2.5 * fly) * (1 + brk);
      d.halves[0].rotation.x = brk * 0.32 * (n % 2 ? 1 : -1); d.halves[1].rotation.y = brk * 0.26 * (n % 2 ? -1 : 1); d.halves[1].position.set(0, -brk * 0.16, brk * 0.1 * (n - 1.5)); }); // broken: the halves hang apart, no longer in one plane
  }
}

// The glaive: a long lacquered shaft carrying a crescent moon of polished steel, horns upward.
export function makeGlaive(steel, gold, glowMat) {
  const g = new THREE.Group(), lac = new THREE.MeshStandardMaterial({ color: 0x1b1612, roughness: 0.3, metalness: 0.2, envMapIntensity: 1.2 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0155, 1.62, 10), lac); shaft.position.y = 0.67; shaft.castShadow = true; g.add(shaft);
  for (const y of [-0.13, 0.2, 0.75, 1.3, 1.44]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.0165, 0.005, 5, 14), gold); b.rotation.x = Math.PI / 2; b.position.y = y; g.add(b); }
  const butt = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.1, 8), gold); butt.rotation.x = Math.PI; butt.position.y = -0.19; g.add(butt);
  const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.016, 0.16, 10), gold); sock.position.y = 1.53; g.add(sock);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), gold); knob.position.y = 1.47; g.add(knob);
  const ro = 0.34, ri = 0.3, d = 0.12, cy = 1.94, s = new THREE.Shape();
  s.absarc(0, 0, ro, 0.5124, Math.PI - 0.5124, true); s.absarc(0, d, ri, Math.PI - 0.1563, 0.1563 + Math.PI * 2, false);
  const bg = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.012, bevelSegments: 2, curveSegments: 40 }); bg.translate(0, cy, -0.004);
  const blade = new THREE.Mesh(bg, steel); blade.castShadow = true; g.add(blade);
  const spine = new THREE.Mesh(new THREE.TorusGeometry(ri + 0.004, 0.007, 5, 48, Math.PI + 0.3126), gold); spine.position.set(0, cy + d, 0); spine.rotation.z = Math.PI - 0.1563; g.add(spine); // gilt along the inner curve
  if (glowMat) { const f = new THREE.Mesh(new THREE.TorusGeometry(ro - 0.03, 0.0045, 5, 48, 2.1), glowMat); f.position.set(0, cy, 0.012); f.rotation.z = Math.PI * 1.5 - 1.05; g.add(f); const f2 = f.clone(); f2.position.z = -0.012; g.add(f2); }
  for (const sd of [-1, 1]) { const rb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.002), new THREE.MeshStandardMaterial({ color: 0xe7dfce, roughness: 0.6, side: THREE.DoubleSide })); rb.position.set(sd * 0.03, 1.27, 0.02 * sd); rb.rotation.z = sd * 0.12; g.add(rb); }
  const base = new THREE.Object3D(); base.position.y = 1.58; g.add(base);
  const tip = new THREE.Object3D(); tip.position.y = cy + 0.19; g.add(tip);
  return { group: g, base, tip };
}

// Dress the borrowed body: a smooth faceless helm with a needle crown and veil, shoulder leaves, collar, girdle.
export function buildQueenParts(ctx) {
  const { A, pieceU, steelMat, glow, ptex } = ctx;
  const gold = steelMat(0xd2a84e, 0.26, 1, { envMapIntensity: 1.7 }), enamel = steelMat(0xb9b3a5, 0.34, 2, { metalness: 0.2, envMapIntensity: 1.0, side: THREE.DoubleSide });
  const head = new THREE.Group(), L2 = pts => pts.map(q => new THREE.Vector2(q[0], q[1]));
  // The knight's own helm stays - it is real armour, properly made - under a silk hood: a close cap over the crown of the
  // skull and a long curtain falling from the brow band to the shoulders, open at the face.
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.008, 0.02), glow); eye.position.set(0, 0.095, 0.119); head.add(eye);
  { const vn = ptex.vn.clone(); vn.repeat.set(3, 3); vn.wrapS = vn.wrapT = THREE.RepeatWrapping; vn.needsUpdate = true;
    const hoodMat = new THREE.MeshPhysicalMaterial({ color: 0xc9c1b0, roughness: 0.62, side: THREE.DoubleSide, normalMap: vn, normalScale: new THREE.Vector2(0.8, 0.8), sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0.6, 0.56, 0.48) });
    const cap = new THREE.Mesh(new THREE.LatheGeometry(L2([[0.0, 0.292], [0.05, 0.283], [0.095, 0.258], [0.122, 0.225], [0.133, 0.19]]), 32), hoodMat); cap.scale.z = 1.1; cap.castShadow = true; head.add(cap);
    const fall = new THREE.Mesh(new THREE.LatheGeometry(L2([[0.133, 0.195], [0.142, 0.11], [0.147, 0.02], [0.158, -0.08], [0.19, -0.26], [0.235, -0.46], [0.275, -0.66], [0.3, -0.8]]), 32, Math.PI * 0.42, Math.PI * 1.16), hoodMat); fall.scale.z = 1.1; fall.castShadow = true; head.add(fall); // wraps the back and sides, 0.42pi clear either side of the nose
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.011, 6, 36), gold); band.rotation.x = Math.PI / 2; band.scale.y = 1.1; band.position.y = 0.195; head.add(band);
  const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.137, 0.005, 6, 36), gold); band2.rotation.x = Math.PI / 2; band2.scale.y = 1.1; band2.position.y = 0.172; head.add(band2);
  for (let i = -8; i <= 8; i++) { const a = i * 0.185, h = 0.34 - Math.abs(i) * 0.028 + (i % 2 ? -0.07 : 0), c = new THREE.Mesh(new THREE.ConeGeometry(0.0065, h, 5), gold); // a sunburst of fine needles, tallest over the brow
    const dd = new V3(Math.sin(a) * 0.3, 1, Math.cos(a) * 0.12).normalize(); c.quaternion.setFromUnitVectors(new V3(0, 1, 0), dd); c.position.set(Math.sin(a) * 0.133, 0.2, Math.cos(a) * 0.146).addScaledVector(dd, h / 2); head.add(c); }
  { const cr = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 20, Math.PI * 1.25), gold); cr.position.set(0, 0.236, 0.152); cr.rotation.z = Math.PI * 1.375; head.add(cr);
    for (const sd of [-1, 1]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.2, 4), gold); ch.position.set(sd * 0.132, 0.09, 0.062); head.add(ch); const dr = new THREE.Mesh(new THREE.OctahedronGeometry(0.014), gold); dr.scale.y = 1.8; dr.position.set(sd * 0.132, -0.03, 0.062); head.add(dr); } } // temple chains with a drop
  pieceU(A, 'Head', head);
  for (const M of ['Left', 'Right']) { const g = new THREE.Group(); // three narrow overlapping leaves on each shoulder, each rimmed in gold
    for (let i = 0; i < 3; i++) { const r = 0.125 - i * 0.012, s = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), enamel); s.rotation.x = Math.PI; s.scale.set(0.95, 1.5, 1.05); s.position.y = 0.03 + i * 0.075; s.castShadow = true; g.add(s);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.97, 0.007, 5, 24), gold); rim.rotation.x = Math.PI / 2; rim.scale.set(0.95, 1.05, 1); rim.position.y = 0.03 + i * 0.075; g.add(rim); }
    pieceU(A, M + 'Arm', g); }
  { const g = new THREE.Group(), collar = new THREE.Mesh(new THREE.LatheGeometry(L2([[0.075, -0.02], [0.085, 0.03], [0.11, 0.075]]), 24), enamel); g.add(collar);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.006, 5, 28), gold); rim.rotation.x = Math.PI / 2; rim.position.y = 0.075; g.add(rim); pieceU(A, 'Neck', g); }
  const sleeveMat = silkMat(sleeveTextures(), [1, 1]);
  return { gold, enamel, head, sleeveMat };
}
