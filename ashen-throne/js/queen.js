// The Eclipse Saint: everything that makes the second boss herself rather than the Ashen King.
// A tall narrow figure in pearl enamel and gold-worked silk; a moon-bladed glaive taller than she is; behind her head
// a moon with something passing in front of it, and - from her second form - the great gilded rings of an armillary
// turning round it.  No wings, no greatsword: nothing here is shared with the knight but the skeleton underneath.
import * as THREE from 'three';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const QUEEN = {
  raise: 1.15, upper: 0.9, head: 0.74,
  ph: {
    1: { name: '蝕月聖女・伊瑟琳', sub: '', glow: [1.05, 1.25, 1.6] },
    2: { name: '金環之主・伊瑟琳', sub: '第二型態・金環蝕', glow: [2.0, 1.4, 0.42] },
    3: { name: '溺月之潮', sub: '最終型態・黑潮', glow: [1.0, 0.86, 2.0] }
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

// The robe: real cloth.  A tube of silk pinned round the waist and left to gravity - it hangs close down the legs, lies
// over a knee when she bends one, breaks on the floor and trails out behind her as a train (the back is cut longer).
export class Gown {
  constructor(scene) {
    this.NR = 20; this.NS = 40; const { NR, NS } = this, n = NR * (NS + 1), uv = new Float32Array(n * 2), idx = [];
    for (let j = 0; j < NR; j++) for (let i = 0; i <= NS; i++) { const k = j * (NS + 1) + i; uv[k * 2] = i / NS; uv[k * 2 + 1] = 1 - j / (NR - 1); }
    for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NS; i++) { const a = j * (NS + 1) + i, b = a + NS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mat = silkMat(gownTextures(), [1, 1]); this.mat.vertexColors = true;
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.p = new Float32Array(NR * NS * 3); this.q = new Float32Array(NR * NS * 3); this.len = new Float32Array(NS); this.dx = new Float32Array(NS); this.dz = new Float32Array(NS);
    for (let i = 0; i < NS; i++) { const th = i / NS * Math.PI * 2 + Math.PI, bk = Math.max(0, -Math.cos(th)); this.dx[i] = Math.sin(th); this.dz[i] = Math.cos(th); this.len[i] = 1 + 0.5 * bk * bk * bk; } // seam at the back; back columns longer = the train
    this.belt = new THREE.Group(); { const gm = new THREE.MeshStandardMaterial({ color: 0xd2a84e, metalness: 1, roughness: 0.28, envMapIntensity: 1.4 }); for (const [y, t] of [[0.03, 0.05], [-0.07, 0.022], [0.11, 0.018]]) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, t, 8, 48), gm); r.rotation.x = Math.PI / 2; r.position.y = y; r.castShadow = true; this.belt.add(r); }
      const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 24), gm); clasp.position.set(0, 0.02, 1.02); this.belt.add(clasp); const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), gm); drop.scale.y = 2; drop.position.set(0, -0.2, 1.04); this.belt.add(drop); scene.add(this.belt); } // the girdle the robe hangs from
    // under the robe: a plain close underskirt, so there is always a body inside the cloth - when the silk swings wide or trails behind her, what shows is a figure, not air
    { const ug = new THREE.CylinderGeometry(0.27, 0.46, 1, 28, 8, true); ug.translate(0, -0.5, 0); this.under = new THREE.Mesh(ug, new THREE.MeshStandardMaterial({ color: 0xb9b3a6, map: this.mat.map, normalMap: this.mat.normalMap, roughness: 0.7, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.5 })); this.under.castShadow = true; this.under.frustumCulled = false; this.mesh.add(this.under); this._ud = new V3(); this._uq = new THREE.Quaternion(); }
    this.init = false; this.hem = new V3(); this.hemR = 1; this.last = new V3(); this.sph = Array.from({ length: 6 }, () => ({ c: new V3(), r: 0 }));
  }
  update(dt, hip, yaw, L, grow, time, legs, ink = 0, lean = null) {
    // the waistband sits on her pelvis and tips with it: when she bends at the waist the band goes over with her, so the body never comes out through the top of the skirt
    const U = this._U || (this._U = new V3()), F = this._F || (this._F = new V3()), R = this._R || (this._R = new V3()), C = this._C || (this._C = new V3());
    if (lean) { U.copy(lean); U.y = Math.max(U.y, 0.5); U.normalize(); } else U.set(0, 1, 0); if (this._Us) this._Us.lerp(U, Math.min(1, dt * 14)).normalize(); else this._Us = U.clone(); U.copy(this._Us);
    F.set(Math.sin(yaw), 0, Math.cos(yaw)).addScaledVector(U, -(Math.sin(yaw) * U.x + Math.cos(yaw) * U.z)).normalize(); R.crossVectors(U, F); C.copy(hip).addScaledVector(U, 0.34 * grow);
    const { NR, NS, p, q, len, dx, dz } = this, sn = Math.sin(yaw), cs = Math.cos(yaw), W0 = 0.33 * grow, top = C.y, h = (L + 0.34 * grow) / (NR - 1), FL = 0.075;
    const wx = i => dx[i] * cs + dz[i] * sn, wz = i => -dx[i] * sn + dz[i] * cs, I = (j, i) => (j * NS + ((i + NS) % NS)) * 3;
    const fx = legs ? (legs[0].x + legs[7].x) / 2 : hip.x, fz = legs ? (legs[0].z + legs[7].z) / 2 : hip.z;
    if (!this.init || this.last.distanceToSquared(hip) > 1.2) { // (re)hang it
      for (let j = 0; j < NR; j++) for (let i = 0; i < NS; i++) { const k = I(j, i), u = j / (NR - 1), drop = j * h * len[i], over = Math.max(0, drop - (top - FL)), r = W0 + 0.42 * grow * u + over; p[k] = q[k] = hip.x + wx(i) * r; p[k + 1] = q[k + 1] = Math.max(FL, top - drop); p[k + 2] = q[k + 2] = hip.z + wz(i) * r; }
      this.init = true;
    }
    { const mx = hip.x - this.last.x, my = hip.y - this.last.y, mz = hip.z - this.last.z; if (mx * mx + my * my + mz * mz > 1e-6) for (let j = 1; j < NR; j++) { const f = 0.9 - 0.3 * j / (NR - 1); for (let i = 0; i < NS; i++) { const k = I(j, i); p[k] += mx * f; q[k] += mx * f; p[k + 1] += my * f; q[k + 1] += my * f; p[k + 2] += mz * f; q[k + 2] += mz * f; } } } // the robe is on her: it goes where she goes, and only the rest of the motion is left for the cloth to trail
    this.last.copy(hip); this.belt.position.copy(C); this.belt.quaternion.setFromRotationMatrix((this._M || (this._M = new THREE.Matrix4())).makeBasis(R, U, F)); this.belt.scale.set(W0 * 1.15, W0 * 1.05, W0 * 1.04); this.belt.visible = this.mesh.visible;
    const steps = this.lite ? 1 : 2, iters = this.lite ? 3 : 5, sdt = Math.min(dt, 1 / 30) / steps, g = -15 * sdt * sdt, damp = 0.972;
    const link = (a, b, rest, pinA, soft) => { const ex = p[b] - p[a], ey = p[b + 1] - p[a + 1], ez = p[b + 2] - p[a + 2], d = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1e-6; if (soft && d < rest) return; const f = (d - rest) / d * (pinA ? 1 : 0.5); if (!pinA) { p[a] += ex * f; p[a + 1] += ey * f; p[a + 2] += ez * f; } p[b] -= ex * f; p[b + 1] -= ey * f; p[b + 2] -= ez * f; };
    for (let st = 0; st < steps; st++) {
      for (let j = 1; j < NR; j++) for (let i = 0; i < NS; i++) { const k = I(j, i); let vx = (p[k] - q[k]) * damp, vy = (p[k + 1] - q[k + 1]) * damp, vz = (p[k + 2] - q[k + 2]) * damp; const sp = Math.sqrt(vx * vx + vy * vy + vz * vz); if (sp > 0.25) { const f = 0.25 / sp; vx *= f; vy *= f; vz *= f; }
        q[k] = p[k]; q[k + 1] = p[k + 1]; q[k + 2] = p[k + 2]; const fl = Math.sin(time * 1.7 + i * 0.8 + j * 0.4) * sdt * sdt * 0.5 * (j / NR); p[k] += vx + wx(i) * fl; p[k + 1] += vy + g; p[k + 2] += vz + wz(i) * fl; }
      for (let it = 0; it < iters; it++) {
        for (let i = 0; i < NS; i++) { const k = I(0, i), e = 1 + 0.12 * Math.abs(dx[i]); const ex = dx[i] * W0 * e, ez = dz[i] * W0 * e; p[k] = C.x + R.x * ex + F.x * ez; p[k + 1] = C.y + R.y * ex + F.y * ez; p[k + 2] = C.z + R.z * ex + F.z * ez; } // the waistband
        for (let j = 0; j < NR; j++) { const u = j / (NR - 1), rest = 2 * Math.PI * (W0 * 1.04 + 0.44 * grow * Math.pow(u, 1.35)) / NS;
          for (let i = 0; i < NS; i++) { const k = I(j, i); if (j < NR - 1) link(k, I(j + 1, i), h * len[i], j === 0, false); if (j > 0) { link(k, I(j, i + 1), rest * (0.5 + 0.5 * len[i]), false, true); if (j < NR - 1 && it % 2 === 0) link(k, I(j + 1, i + 1), Math.hypot(rest, h * len[i]) * 1.03, false, true); } } }
        for (let j = 1; j < NR; j++) for (let i = 0; i < NS; i++) { const k = I(j, i);
          { const v = clamp((top - p[k + 1]) / Math.max(top, 0.5), 0, 1), ax = hip.x + (fx - hip.x) * v, az = hip.z + (fz - hip.z) * v, ox = p[k] - ax, oz = p[k + 2] - az, d = Math.sqrt(ox * ox + oz * oz) || 1e-4, rin = (0.3 + 0.16 * v * v + 0.05 * v) * grow; if (d < rin) { p[k] = ax + ox / d * rin; p[k + 2] = az + oz / d * rin; } } // she is inside it
          if (legs) for (let n = 0; n < legs.length; n++) { const lp = legs[n], ox = p[k] - lp.x, oy = p[k + 1] - lp.y, oz = p[k + 2] - lp.z; if (lp.y < 0.5 * grow) { if (p[k + 1] < lp.y + 0.45 * grow) { const d2 = ox * ox + oz * oz, r = 0.4 * grow; if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2), f = (r - d) / d; p[k] += ox * f; p[k + 2] += oz * f; } } } else { const d2 = ox * ox + oy * oy + oz * oz, r = 0.28 * grow; if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2), f = (r - d) / d; p[k] += ox * f; p[k + 1] += oy * f; p[k + 2] += oz * f; } } } // and so are her legs
          const fy = FL + 0.0035 * (NR - 1 - j); if (p[k + 1] < fy) { p[k + 1] = fy; p[k] -= (p[k] - q[k]) * 0.55; p[k + 2] -= (p[k + 2] - q[k + 2]) * 0.55; } } // lying on the wet floor it drags
      }
    }
    if (!isFinite(p[p.length - 2])) { this.init = false; return; }
    const out = this.geo.attributes.position.array, col = this.geo.attributes.color.array, lvl = 1 - ink * 1.3;
    for (let j = 0; j < NR; j++) { const u = j / (NR - 1), e = clamp((u - lvl + 0.16) / 0.2, 0, 1), sh = (1 - 0.975 * e * e * (3 - 2 * e)) * (1 - 0.3 * clamp((u - 0.8) / 0.2, 0, 1)); // dye climbing from the hem like ink in water
      for (let i = 0; i <= NS; i++) { const k = I(j, i), o = (j * (NS + 1) + i) * 3; out[o] = p[k]; out[o + 1] = p[k + 1]; out[o + 2] = p[k + 2]; col[o] = sh; col[o + 1] = sh * (1 - 0.12 * e); col[o + 2] = sh * (1 - 0.1 * e); } }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; this.geo.computeVertexNormals();
    { const nr = this.geo.attributes.normal.array; for (let j = 0; j < NR; j++) { const a = j * (NS + 1) * 3, b = a + NS * 3; for (let n = 0; n < 3; n++) { const v = (nr[a + n] + nr[b + n]) * 0.5; nr[a + n] = nr[b + n] = v; } } }
    const ring = (j, c) => { let x = 0, y = 0, z = 0; for (let i = 0; i < NS; i++) { const k = I(j, i); x += p[k]; y += p[k + 1]; z += p[k + 2]; } c.set(x / NS, y / NS, z / NS); let r = 0; for (let i = 0; i < NS; i++) { const k = I(j, i); r += Math.hypot(p[k] - c.x, p[k + 2] - c.z); } return r / NS; };
    this.hemR = ring(NR - 1, this.hem);
    { const u = this.under, bot = Math.max(0.02, top - (L + 0.34 * grow)), d = this._ud.set(clamp((this.hem.x - hip.x) * 0.5, -0.5, 0.5) * grow, bot - top, clamp((this.hem.z - hip.z) * 0.5, -0.5, 0.5) * grow), H = d.length(); d.multiplyScalar(1 / H); /* it leans a little the way the hem lies */
      u.position.copy(C).addScaledVector(U, -0.02 * grow); u.quaternion.slerp(this._uq.setFromUnitVectors(V3.prototype.set.call(this._ud2 || (this._ud2 = new V3()), 0, -1, 0), d), Math.min(1, dt * 6)); u.scale.set(grow, H, grow); const k = 1 - 0.94 * clamp(ink * 1.25, 0, 1); u.material.color.setRGB(0.72 * k, 0.70 * k, 0.65 * k); }
    this.sph.forEach((sp, n) => { sp.r = ring(3 + n * 3, sp.c) * 1.08; });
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
  const head = new THREE.Group(), L2 = pts => pts.map(q => new THREE.Vector2(q[0], q[1])), parts = {};
  // The knight's own helm stays - it is real armour, properly made - under a silk hood: a close cap over the crown of the
  // skull and a long curtain falling from the brow band to the shoulders, open at the face.
  // A porcelain face: brow, closed lids, the line of the nose, lips, chin - shaped on a sphere, one unbroken surface.
  { const geo = new THREE.SphereGeometry(1, 72, 56), pa = geo.attributes.position, G2 = (a, b) => Math.exp(-(a * a + b * b)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    for (let i = 0; i < pa.count; i++) { let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); if (z > -0.15) { const ax = Math.abs(x), f = sm(-0.15, 0.25, z); let d = 0;
        d += 0.085 * G2((y - 0.31) / 0.075, x / 0.6) + 0.05 * G2((ax - 0.36) / 0.2, (y - 0.33) / 0.055);                     // brow
        d -= 0.16 * G2((ax - 0.34) / 0.16, (y - 0.175) / 0.085); d += 0.075 * G2((ax - 0.34) / 0.12, (y - 0.16) / 0.048); d -= 0.03 * G2((ax - 0.34) / 0.13, (y - 0.115) / 0.012);   // sockets, and the closed lids within them
        { const t = clamp((0.34 - y) / 0.44, 0, 1), hgt = (0.035 + 0.125 * Math.pow(t, 1.6)) * (y < -0.1 ? Math.exp(-Math.pow((y + 0.1) / 0.045, 2)) : 1) * (y > 0.34 ? 0 : 1); d += hgt * Math.exp(-Math.pow(x / (0.055 + 0.055 * t), 2)); } // nose
        d += 0.03 * G2((ax - 0.075) / 0.04, (y + 0.1) / 0.035);                                                                // wings of the nose
        d += 0.07 * G2((ax - 0.5) / 0.18, (y + 0.0) / 0.15); d -= 0.022 * G2((ax - 0.52) / 0.13, (y + 0.28) / 0.13); d += 0.06 * G2(x / 0.27, (y + 0.32) / 0.15);                                                                    // cheekbones
        const ym = y - 1.15 * x * x; d += 0.065 * G2(x / 0.2, (ym + 0.275) / 0.03) * (1 - 0.4 * G2(x / 0.035, 0)) + 0.075 * G2(x / 0.16, (ym + 0.36) / 0.036); d -= 0.022 * G2((ax - 0.235) / 0.035, (y + 0.255) / 0.035); d += 0.03 * G2((ax - 0.31) / 0.1, (y + 0.17) / 0.08); // lips, with the dip of the bow
        d -= 0.032 * G2(x / 0.21, (ym + 0.315) / 0.011); d -= 0.035 * G2(x / 0.1, (y + 0.44) / 0.03); d -= 0.01 * G2(x / 0.03, (y + 0.2) / 0.05);                             // the line between them; the hollow under the lower lip
        d += 0.085 * G2(x / 0.19, (y + 0.62) / 0.12); d += 0.03 * G2((ax - 0.42) / 0.12, (y + 0.52) / 0.1);                                                                             // chin
        x *= 1 - 0.3 * sm(0.05, -0.95, y); z = z * (0.9 + 0.1 * (1 - f)) + d * 1.75 * f; }
      pa.setXYZ(i, x, y, z); }
    geo.computeVertexNormals();
    const FS = 1024, fc = document.createElement('canvas'), fm = document.createElement('canvas'); fc.width = fc.height = fm.width = fm.height = FS; const fx = fc.getContext('2d'), mx = fm.getContext('2d');
    fx.fillStyle = '#ffffff'; fx.fillRect(0, 0, FS, FS); mx.fillStyle = '#000'; mx.fillRect(0, 0, FS, FS);
    const U = (x, y) => { const st = Math.sqrt(Math.max(0.02, 1 - y * y)); return [(0.25 + Math.asin(clamp(x / st, -1, 1)) / (Math.PI * 2)) * FS, (Math.acos(clamp(y, -1, 1)) / Math.PI) * FS]; }; // face coordinates -> texture
    const shade = (x, y, rx, ry, a) => { const [px, py] = U(x, y), g = fx.createRadialGradient(px, py, 0, px, py, rx * FS); g.addColorStop(0, 'rgba(96,78,60,' + a + ')'); g.addColorStop(1, 'rgba(96,78,60,0)'); fx.save(); fx.translate(px, py); fx.scale(1, ry / rx); fx.translate(-px, -py); fx.fillStyle = g; fx.fillRect(px - rx * FS, py - rx * FS, rx * 2 * FS, rx * 2 * FS); fx.restore(); };
    for (const sd of [-1, 1]) { shade(sd * 0.34, 0.2, 0.045, 0.028, 0.26); shade(sd * 0.13, -0.02, 0.022, 0.05, 0.3); shade(sd * 0.42, -0.3, 0.05, 0.07, 0.22); } shade(0, -0.16, 0.03, 0.014, 0.22); for (let k = -5; k <= 5; k++) { const sx = k * 0.042; shade(sx, -0.315 + 1.15 * sx * sx, 0.009, 0.006, 0.42); } shade(0, -0.45, 0.03, 0.014, 0.18); // sockets, sides of the nose, under the cheekbones, under the nose, the mouth, under the lip
    const line = (pts, w) => { for (const [g, col] of [[fx, '#f0c04a'], [mx, '#fff']]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach((q, i) => { const [px, py] = U(q[0], q[1]); i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke(); } };
    const dot = (x, y, w) => line([[x, y], [x, y + 0.001]], w), arc = (cx, cy, r, a0, a1, w, n = 14) => line(Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9]; }), w);
    // brow: a crescent with a fan of rays over it, and a fine line down the bridge of the nose
    arc(0, 0.6, 0.085, Math.PI * 1.15, Math.PI * 1.85, 9); for (let k = -3; k <= 3; k++) { const a = Math.PI / 2 + k * 0.3; line([[Math.cos(a) * 0.12, 0.6 + Math.sin(a) * 0.1], [Math.cos(a) * (0.2 - Math.abs(k) * 0.012), 0.6 + Math.sin(a) * (0.19 - Math.abs(k) * 0.02)]], k % 2 ? 5 : 7); }
    dot(0, 0.47, 12); line([[0, 0.42], [0, 0.2]], 5);
    // chin: three strokes from the lower lip, the middle one longest, beaded at the ends
    line([[0, -0.47], [0, -0.82]], 10); dot(0, -0.87, 13); for (const sd of [-1, 1]) { line([[sd * 0.085, -0.5], [sd * 0.1, -0.72]], 7); dot(sd * 0.105, -0.76, 10); }
    for (const sd of [-1, 1]) {
      line([[sd * 0.19, 0.118], [sd * 0.27, 0.094], [sd * 0.36, 0.088], [sd * 0.45, 0.104], [sd * 0.52, 0.135]], 8);        // the closed lash line
      for (let k = 0; k < 5; k++) { const x = sd * (0.24 + k * 0.06); line([[x, 0.085 - Math.abs(k - 2) * 0.004], [x + sd * 0.012, 0.045 - (2 - Math.abs(k - 2)) * 0.012]], 4.5); } // lashes
      line([[sd * 0.36, 0.03], [sd * 0.375, -0.12], [sd * 0.36, -0.3], [sd * 0.31, -0.5], [sd * 0.27, -0.6]], 9.5); dot(sd * 0.26, -0.64, 12); // tear tracks down the cheeks, ending in a bead
      line([[sd * 0.455, 0.04], [sd * 0.48, -0.08], [sd * 0.47, -0.24], [sd * 0.44, -0.36]], 6.5); dot(sd * 0.43, -0.4, 9);
      arc(sd * 0.56, -0.12, 0.075, sd > 0 ? Math.PI * 0.6 : Math.PI * 0.4, sd > 0 ? Math.PI * 2.1 : -Math.PI * 1.1, 6); dot(sd * 0.56, -0.12, 9); // a curl on the cheekbone
      line([[sd * 0.11, 0.41], [sd * 0.25, 0.455], [sd * 0.41, 0.435], [sd * 0.56, 0.35], [sd * 0.63, 0.25]], 8);         // the arch of the brow, with beads set above it
      for (let k = 0; k < 4; k++) dot(sd * (0.2 + k * 0.11), 0.52 - k * k * 0.012, 8 - k);
      line([[sd * 0.62, 0.2], [sd * 0.66, 0.02], [sd * 0.64, -0.2]], 5); }                                                   // a border down the temple, where the coif meets the face
    const ft = new THREE.CanvasTexture(fc), mt = new THREE.CanvasTexture(fm); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = mt.anisotropy = 8;
    const gc = document.createElement('canvas'); gc.width = gc.height = 256; { const gx = gc.getContext('2d'); gx.fillStyle = '#808080'; gx.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { const v = Math.floor(90 + Math.random() * 80); gx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; gx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); } }
    const grainN = heightToNormal(gc, 1.4); grainN.repeat.set(5, 5);
    const reliefN = heightToNormal(fm, 2.2); reliefN.wrapS = reliefN.wrapT = THREE.ClampToEdgeWrapping;
    const porcelain = new THREE.MeshPhysicalMaterial({ map: ft, normalMap: reliefN, normalScale: new THREE.Vector2(0.9, 0.9), metalnessMap: mt, metalness: 1, emissiveMap: mt, emissive: new THREE.Color(0.2, 0.13, 0.03), color: 0x807a6e, roughness: 0.5, clearcoat: 0.1, clearcoatRoughness: 0.5, sheen: 0.8, sheenRoughness: 0.7, sheenColor: new THREE.Color(1, 0.9, 0.76), envMapIntensity: 0.9 });
    if (ptex.pr) { porcelain.clearcoat = 0.38; porcelain.clearcoatRoughness = 1; porcelain.clearcoatRoughnessMap = ptex.pr; } // a real glaze over the bisque: thin, glossy, never quite even
    const mask = new THREE.Mesh(geo, porcelain); mask.scale.set(0.117, 0.17, 0.134); mask.position.set(0, 0.082, 0.026); mask.castShadow = true; head.add(mask); parts.porcelain = porcelain;
    { // The last form: the mask breaks round one eye - and it really breaks.  The porcelain itself carries a map of
      // fifteen shards, each with the moment it lets go; as the dial turns they drop out one by one and leave a hole you
      // can look into, with something looking back.  Hairline cracks show on the shards before they fall; long cracks
      // run on across the face afterwards, with a chipped pale edge and a black core, and the gold tears run black.
      const CS = 2048, K = CS / FS, mk = S => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
      const hc = mk(FS), hx = hc.getContext('2d'); hx.fillStyle = '#fff'; hx.fillRect(0, 0, FS, FS);
      const pc = mk(FS), px = pc.getContext('2d');
      const cc = mk(CS), ca = mk(CS), cx = cc.getContext('2d'), ax = ca.getContext('2d'); cx.fillStyle = '#040306'; cx.fillRect(0, 0, CS, CS); ax.fillStyle = '#000'; ax.fillRect(0, 0, CS, CS);
      const hs = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }, grey = d => { const v = Math.round(255 * (1 - 0.9 * clamp(d, 0, 1))); return 'rgb(' + v + ',' + v + ',' + v + ')'; };
      const E = [0.34, 0.15], pol = (a, r) => [E[0] + Math.cos(a) * r * 1.05, E[1] + Math.sin(a) * r * 0.8 + 0.015], U2 = (x, y) => { const q = U(x, y); return [q[0] * K, q[1] * K]; };
      const NO = 10, ang = j => ((j % NO) + 0.5 * (hs(j % NO + 90) - 0.5)) / NO * 6.2832, I = j => pol(ang(j), 0.08 + 0.05 * hs(j % NO + 40)), O = j => pol(ang(j), 0.2 + 0.08 * hs(j % NO + 60));
      const shards = []; for (let i = 0; i < 5; i++) shards.push({ pts: [E, I(2 * i), I(2 * i + 1), I(2 * i + 2)], v: 0.06 + 0.034 * ((i * 3) % 5) });
      for (let j = 0; j < NO; j++) shards.push({ pts: [I(j), O(j), O(j + 1), I(j + 1)], v: 0.28 + 0.044 * ((j * 7) % NO), j });
      const path = (g, pts, f) => { g.beginPath(); pts.forEach((q, i) => { const [x, y] = f(q[0], q[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
      for (const sh of shards) { const v = Math.round(sh.v * 255), col = 'rgb(' + v + ',' + v + ',' + v + ')'; hx.fillStyle = col; hx.strokeStyle = col; hx.lineWidth = 1.2; path(hx, sh.pts, U); hx.fill(); hx.stroke(); }
      for (const sh of shards) { px.lineJoin = 'round'; px.strokeStyle = 'rgba(210,202,186,0.9)'; px.lineWidth = 2.0; path(px, sh.pts, U); px.stroke(); px.strokeStyle = '#08060c'; px.lineWidth = 1.1; path(px, sh.pts, U); px.stroke(); }
      const stroke = (a, b, w, col, d) => { const [x0, y0] = U2(a[0], a[1]), [x1, y1] = U2(b[0], b[1]); for (const [g, st, lw] of d == null ? [[cx, col, w]] : [[cx, col, w], [ax, grey(d), w + 2.5]]) { g.strokeStyle = st; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } };
      const fallAt = v => 0.25 + 0.45 * v / 0.72, out = (q, k) => [E[0] + (q[0] - E[0]) * k, E[1] + (q[1] - E[1]) * k];
      for (const sh of shards) if (sh.j != null) { const d = fallAt(sh.v) / 0.928, a = out(O(sh.j), 1.035), b = out(O(sh.j + 1), 1.035); stroke(a, b, 9, '#e6dfcf', d); stroke(out(a, 0.985), out(b, 0.985), 3.5, '#2a2622', null); } // the broken edge: the thickness of the mask, unglazed
      let id = 20; const crack = (p0, a0, len, d0, w, lvl) => { let p = p0, d = d0, a = a0; const n = Math.ceil(len / 0.03);
        for (let i = 0; i < n; i++) { a += (hs(id++) - 0.5) * 0.9; const q = [p[0] + Math.cos(a) * 0.03, p[1] + Math.sin(a) * 0.027]; if (Math.abs(q[0]) > 0.61 || q[1] > 0.53 || q[1] < -0.82) break;
          const ww = Math.max(1.6, w * (1 - 0.75 * i / n)); stroke(p, q, ww + 1.8, '#cfc6b4', d); stroke(p, q, ww, '#030205', null);
          if (lvl < 2 && hs(id++) < 0.11) crack(q, a + (hs(id++) < 0.5 ? 1 : -1) * (0.6 + 0.6 * hs(id++)), len * 0.42, d, ww * 0.6, lvl + 1);
          p = q; d += (1 - d0) / n; } };
      [[1, 0.35], [3, 0.7], [4, 0.9], [6, 0.85], [7, 0.5], [9, 0.3]].forEach(([j, len]) => { const sh = shards[5 + j], d = fallAt(sh.v) / 0.928; crack(out(O(j), 1.03), ang(j), len, Math.max(0.12, d - 0.2), 7, 0); });
      for (const sd of [-1, 1]) { const pts = [[sd * 0.33, 0.06], [sd * 0.338, -0.06], [sd * 0.33, -0.2], [sd * 0.318, -0.34], [sd * 0.3, -0.5], [sd * 0.288, -0.66]]; // the gold tears run black, pooling and thinning the way ink does
        for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 4; k++) { const t0 = k / 4, t1 = (k + 1) / 4, a = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t0, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t0], b = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t1, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t1]; stroke(a, b, (22 - i * 3.4) * (0.75 + 0.5 * hs(id++)), '#020104', 0.5 + (i + t0) * 0.1); }
        { const [bx, by] = U2(sd * 0.286, -0.685); for (const [g, st] of [[cx, '#020104'], [ax, grey(1)]]) { g.fillStyle = st; g.beginPath(); g.ellipse(bx, by, 9, 15, 0, 0, 6.3); g.fill(); } }
        const p2 = [[sd * 0.265, 0.05], [sd * 0.25, -0.1], [sd * 0.243, -0.24], [sd * 0.246, -0.33]]; for (let i = 0; i < 3; i++) stroke(p2[i], p2[i + 1], 10 - i * 3, '#020104', 0.6 + i * 0.12);
        const p3 = [[sd * 0.4, 0.05], [sd * 0.415, -0.05], [sd * 0.41, -0.16]]; for (let i = 0; i < 2; i++) stroke(p3[i], p3[i + 1], 7 - i * 3, '#020104', 0.7 + i * 0.14); }
      const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, ht = T(hc), ct = T(cc, 1), at = T(ca), pt = T(pc, 1);
      porcelain.alphaMap = ht; porcelain.alphaTest = 0.004;
      const pre = new THREE.MeshBasicMaterial({ map: pt, alphaMap: ht, alphaTest: 0.004, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const cm = new THREE.MeshPhysicalMaterial({ map: ct, alphaMap: at, alphaTest: 1, roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const over = m => { const o = new THREE.Mesh(geo, m); o.scale.copy(mask.scale).multiplyScalar(1.003); o.position.copy(mask.position); o.visible = false; head.add(o); return o; };
      parts.pre = pre; parts.preMesh = over(pre); parts.crack = cm; parts.crackMesh = over(cm);
      const eye = new THREE.Group(), voidM = new THREE.MeshBasicMaterial({ color: 0x000000 }); // behind the hole: nothing, and in the nothing a ring of cold light
      const dark = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), voidM); dark.scale.set(1, 0.85, 0.5); dark.position.z = -0.04; eye.add(dark);
      eye.add(new THREE.Mesh(new THREE.TorusGeometry(0.0125, 0.0026, 8, 28), glow), new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0008, 6, 28), glow)); const pup = new THREE.Mesh(new THREE.CircleGeometry(0.0105, 20), voidM); pup.position.z = 0.0005; eye.add(pup);
      eye.position.set(0.04, 0.109, 0.129); eye.rotation.y = 0.3; eye.visible = false; head.add(eye); parts.eye = eye; }
    for (const sd of [-1, 1]) { const lid = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0016, 4, 16, Math.PI * 0.8), glow); lid.position.set(sd * 0.04, 0.11, 0.152); lid.rotation.set(0.2, sd * 0.3, Math.PI * 1.1); head.add(lid); if (sd > 0) parts.lid = lid; } // light under the closed lids: it turns red when she means to kill
    const mark = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0022, 5, 16, Math.PI * 1.2), gold); mark.position.set(0, 0.156, 0.162); mark.rotation.z = Math.PI * 1.4; head.add(mark);
    }
  { const vn = ptex.vn.clone(); vn.repeat.set(3, 3); vn.wrapS = vn.wrapT = THREE.RepeatWrapping; vn.needsUpdate = true;
    const hoodMat = new THREE.MeshPhysicalMaterial({ color: 0xc9c1b0, roughness: 0.62, side: THREE.DoubleSide, normalMap: vn, normalScale: new THREE.Vector2(0.8, 0.8), sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0.6, 0.56, 0.48) });
    const cap = new THREE.Mesh(new THREE.LatheGeometry(L2([[0.0, 0.292], [0.05, 0.283], [0.095, 0.258], [0.122, 0.225], [0.133, 0.19]]), 32), hoodMat); cap.scale.z = 1.14; cap.castShadow = true; head.add(cap);
    const fall = new THREE.Mesh(new THREE.LatheGeometry(L2([[0.133, 0.195], [0.142, 0.11], [0.147, 0.02], [0.156, -0.08], [0.17, -0.17], [0.184, -0.25]]), 40, Math.PI * 0.235, Math.PI * 1.53), hoodMat); fall.scale.z = 1.14; fall.castShadow = true; head.add(fall);
    for (const sd of [-1, 1]) { const a = sd * Math.PI * 0.235, roll = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.44, 8), hoodMat); roll.position.set(Math.sin(a) * 0.15, -0.025, Math.cos(a) * 0.15 * 1.14); roll.rotation.z = -sd * 0.09; roll.castShadow = true; head.add(roll); }
    { const wim = new THREE.Mesh(new THREE.TorusGeometry(0.127, 0.019, 12, 56), hoodMat); wim.scale.set(1, 1.38, 2.5); wim.position.set(0, 0.082, 0.075); wim.castShadow = true; head.add(wim); } // the padded edge of the coif: it lies against the face all the way round, so there is no gap between cloth and cheek
    const inner = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshStandardMaterial({ color: 0x14110d, roughness: 1 })); inner.scale.set(0.118, 0.16, 0.13); inner.position.set(0, 0.08, -0.03); head.add(inner); // wraps the back and sides, 0.42pi clear either side of the nose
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
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.006, 5, 28), gold); rim.rotation.x = Math.PI / 2; rim.position.y = 0.075; g.add(rim);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.078, 0.23, 24), new THREE.MeshPhysicalMaterial({ color: 0xd9d1c0, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.5, sheenColor: new THREE.Color(1, 0.92, 0.8) })); neck.position.y = 0.11; neck.castShadow = true; g.add(neck); // the throat, porcelain like the face
    for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.077 - k * 0.0056, 0.004, 5, 28), gold); r.rotation.x = Math.PI / 2; r.position.y = 0.03 + k * 0.045; g.add(r); } // a tall collar of gold rings
    parts.neckG = pieceU(A, 'Neck', g); }
  const sleeveMat = silkMat(sleeveTextures(), [1, 1]);
  return { gold, enamel, head, sleeveMat, porcelain: parts.porcelain, neckG: parts.neckG, crack: parts.crack, crackMesh: parts.crackMesh, pre: parts.pre, preMesh: parts.preMesh, eye: parts.eye, lid: parts.lid };
}
