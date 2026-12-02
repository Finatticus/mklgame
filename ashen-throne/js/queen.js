// The Eclipse Saint: everything that makes the second boss look like herself rather than the Ashen King.
// A tall, narrow figure in ivory enamel mended with gold, a gown that pools in the water, and behind her head
// a moon with something passing in front of it - a sliver in her first form, a ring of fire in the second,
// swallowed whole in the third.
import * as THREE from 'three';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const QUEEN = {
  raise: 1.15,          // hips carried this much higher: long legs under the gown
  upper: 0.9,           // torso, arms and head a touch smaller against that height
  head: 0.9,
  ph: {
    1: { name: '蝕月聖女・伊瑟琳', sub: '', glow: [1.05, 1.25, 1.6] },
    2: { name: '金環之主・伊瑟琳', sub: '第二型態・金環蝕', glow: [2.0, 1.4, 0.42] },
    3: { name: '血月化身', sub: '最終型態・全蝕', glow: [1.8, 0.13, 0.1] }
  },
  intro: '溺月聖堂的主祭',
  win: ['月　蝕　已　盡', '溺月聖堂，重歸寂靜']
};

function gownTextures() {
  const S = 1024, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const cc = mk(), ce = mk(), x = cc.getContext('2d'), e = ce.getContext('2d');
  x.fillStyle = '#e9e2d2'; x.fillRect(0, 0, S, S); e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  for (let i = 0; i < 520; i++) { const px = Math.random() * S, w = rnd(1, 5); x.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '120,105,80' : '255,252,244') + ',' + rnd(0.03, 0.09) + ')'; x.fillRect(px, 0, w, S); } // the fall of the cloth
  const gold = (fn) => { for (const [g, col] of [[x, '#b08a3a'], [e, '#fff']]) { g.fillStyle = col; g.strokeStyle = col; fn(g); } };
  const Y = v => S - v * S; // v = 0 at the hem
  gold(g => { g.fillRect(0, Y(0.022), S, S * 0.022); g.fillRect(0, Y(0.036), S, 3); g.fillRect(0, Y(0.2), S, 2); });
  const N = 8, cw = S / N;
  for (let k = 0; k < N; k++) { const cx = (k + 0.5) * cw, cy = Y(0.115), r = cw * 0.27, ph = k / N; // the moon through its covering, round the hem
    gold(g => { g.beginPath(); g.arc(cx, cy, r, 0, 6.3); g.fill(); g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, r * 1.32, 0, 6.3); g.stroke(); for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283; g.beginPath(); g.moveTo(cx + Math.sin(a) * r * 1.45, cy + Math.cos(a) * r * 1.45); g.lineTo(cx + Math.sin(a) * r * (q % 3 ? 1.62 : 1.9), cy + Math.cos(a) * r * (q % 3 ? 1.62 : 1.9)); g.stroke(); } });
    x.fillStyle = '#e9e2d2'; e.fillStyle = '#000'; for (const g of [x, e]) { g.beginPath(); g.arc(cx + (ph - 0.5) * r * 3.2, cy, r * 0.96, 0, 6.3); g.fill(); }
    gold(g => { g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, 0, 6.3); g.stroke(); });
  }
  for (let k = 0; k < N * 3; k++) { const px = (k + 0.5) * cw / 3, top = 0.24 + ((k * 7) % 5) * 0.075 + (k % 3 === 1 ? 0.16 : 0); // thin rays climbing from the hem, each ending in a star
    gold(g => { g.lineWidth = k % 3 === 1 ? 2.4 : 1.4; g.beginPath(); g.moveTo(px, Y(0.2)); g.lineTo(px, Y(top)); g.stroke(); const sy = Y(top) - 9, s = k % 3 === 1 ? 9 : 5; g.beginPath(); g.moveTo(px, sy - s * 1.6); g.lineTo(px + s * 0.35, sy - s * 0.35); g.lineTo(px + s, sy); g.lineTo(px + s * 0.35, sy + s * 0.35); g.lineTo(px, sy + s * 1.6); g.lineTo(px - s * 0.35, sy + s * 0.35); g.lineTo(px - s, sy); g.lineTo(px - s * 0.35, sy - s * 0.35); g.fill(); });
  }
  for (let i = 0; i < 170; i++) { const px = Math.random() * S, v = rnd(0.24, 0.95), s = rnd(1, 2.6) * (1 - v * 0.5); gold(g => { g.beginPath(); g.arc(px, Y(v), s, 0, 6.3); g.fill(); }); }
  gold(g => { g.fillRect(0, Y(1), S, 10); g.fillRect(0, Y(0.975), S, 2); });
  const tc = new THREE.CanvasTexture(cc), te = new THREE.CanvasTexture(ce); tc.colorSpace = THREE.SRGBColorSpace; for (const t of [tc, te]) { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; }
  return { map: tc, emissive: te };
}

// The gown: a stack of rings hung from the hips.  Each ring follows the one above a little late, so the cloth trails
// when she moves, swings out when she turns, and spreads flat on the water when she kneels or falls.
export class Gown {
  constructor(scene, velvetN) {
    this.NR = 14; this.NS = 84; const { NR, NS } = this, n = NR * (NS + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
    for (let j = 0; j < NR; j++) for (let i = 0; i <= NS; i++) { const k = j * (NS + 1) + i; uv[k * 2] = i / NS * 3; uv[k * 2 + 1] = 1 - j / (NR - 1); }
    for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NS; i++) { const a = j * (NS + 1) + i, b = a + NS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const t = gownTextures(), nm = velvetN.clone(); nm.repeat.set(9, 6); nm.wrapS = nm.wrapT = THREE.RepeatWrapping; nm.needsUpdate = true;
    this.mat = new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emissive, emissive: new THREE.Color(0, 0, 0), normalMap: nm, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.78, metalness: 0.05, side: THREE.DoubleSide, envMapIntensity: 0.5 });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.c = Array.from({ length: NR }, () => new V3()); this.init = false; this.hem = new V3(); this.hemR = 1.5; this.prevY = 0; this.vy = 0;
  }
  update(dt, hip, yaw, L, grow, time, legs) {
    const { NR, NS, c } = this, p = this.geo.attributes.position.array, sn = Math.sin(yaw), cs = Math.cos(yaw);
    this.vy += ((hip.y - this.prevY) / Math.max(dt, 1e-3) - this.vy) * Math.min(1, 8 * dt); this.prevY = hip.y; const lift = clamp(-this.vy * 0.06, -0.25, 0.5); // falling: the skirt balloons; rising: it draws in
    for (let j = 0; j < NR; j++) {
      const u = j / (NR - 1), tr = 0.85 * grow * Math.pow(u, 2.2), tx = hip.x - sn * tr, tz = hip.z - cs * tr, k = this.init ? 1 - Math.exp(-dt * (34 - 30 * u)) : 1;
      c[j].x += (tx - c[j].x) * k; c[j].z += (tz - c[j].z) * k;
      let y = hip.y + 0.26 * grow - u * L; const over = Math.max(0, 0.06 - y); y = Math.max(0.06 + 0.05 * grow * (NR - 1 - j) * Math.min(1, over * 3 + 0.25), y); c[j].y = y;
      let r = (0.42 + (0.36 * u + 0.72 * Math.pow(u, 2.3)) * (1 + lift * u)) * grow + Math.min(over, 1.2) * 0.3;
      if (legs) for (let q = 0; q < legs.length; q++) { const lp = legs[q]; if (lp.y > y - 0.5 * grow) { const need = Math.hypot(lp.x - c[j].x, lp.z - c[j].z) + 0.3 * grow; if (need > r) r = need; } } // nothing of the legs below this ring may poke through it
      for (let i = 0; i <= NS; i++) {
        const th = i / NS * Math.PI * 2 + Math.PI, bk = Math.max(0, -Math.cos(th)); // seam at the back
        const rr = r * (1 + (0.02 + 0.075 * u) * Math.sin(th * 14 + Math.sin(th * 3) * 0.8 + j * 0.25) + 0.03 * u * Math.sin(th * 4 - time * 1.3 + j * 0.5)) * (1 + 0.6 * u * u * bk * bk);
        const dx = Math.sin(th), dz = Math.cos(th), o = (j * (NS + 1) + i) * 3;
        p[o] = c[j].x + (dx * cs + dz * sn) * rr; p[o + 1] = y; p[o + 2] = c[j].z + (-dx * sn + dz * cs) * rr;
      }
    }
    this.init = true; this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
    { const nr = this.geo.attributes.normal.array; for (let j = 0; j < NR; j++) { const a = j * (NS + 1) * 3, b = a + NS * 3; for (let q = 0; q < 3; q++) { const v = (nr[a + q] + nr[b + q]) * 0.5; nr[a + q] = nr[b + q] = v; } } }
    this.hem.copy(c[NR - 1]); this.hemR = 1.5 * grow;
  }
}

// The eclipse behind her head.
export class Eclipse {
  constructor(scene, gold) {
    const g = this.group = new THREE.Group(); scene.add(g); this.R = 1.05;
    this.bright = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }); this.rim = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const dark = new THREE.MeshBasicMaterial({ color: 0x030304 }), R = this.R;
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(R, 56), this.bright); g.add(this.moon);
    this.shadow = new THREE.Group(); for (const s of [1, -1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(R, 56), s > 0 ? dark : gold); d.position.z = 0.035 * s; if (s < 0) d.rotation.y = Math.PI; this.shadow.add(d); } g.add(this.shadow);
    this.rimMesh = new THREE.Mesh(new THREE.TorusGeometry(R * 1.015, 0.012, 6, 72), this.rim); g.add(this.rimMesh);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(R * 1.1, 0.028, 8, 72), gold); frame.castShadow = true; g.add(frame);
    const frame2 = new THREE.Mesh(new THREE.TorusGeometry(R * 1.2, 0.012, 6, 72), gold); g.add(frame2);
    this.rayMat = gold.clone(); this.rayMat.emissive = new THREE.Color(0, 0, 0); this.rays = new THREE.Group(); g.add(this.rays); this.N = 44;
    for (let i = 0; i < this.N; i++) { const a = i / this.N * Math.PI * 2, len = (i % 4 === 0 ? 1.55 : i % 2 === 0 ? 0.95 : 0.5) * (0.85 + 0.3 * Math.abs(Math.sin(i * 12.9))), m = new THREE.Mesh(new THREE.ConeGeometry(i % 4 === 0 ? 0.03 : 0.02, 1, 4), this.rayMat);
      m.userData = { a, len }; m.rotation.z = -a; m.castShadow = true; this.rays.add(m); }
    this.pos = new V3(); this.init = false; this.k = 1; this.drop = 0;
  }
  // head: world position of her head; ecx/ecs/cor: the dials; k: 0..1 how far it has kindled; glow: colour; free: stop following (she has fallen)
  update(dt, head, yaw, grow, ecx, ecs, cor, k, glow, dead, free, time, spin) {
    const g = this.group, R = this.R, sn = Math.sin(yaw), cs = Math.cos(yaw);
    if (!free) { const tx = head.x - sn * 0.85 * grow, ty = head.y + 0.5 * grow, tz = head.z - cs * 0.85 * grow, kk = this.init ? 1 - Math.exp(-13 * dt) : 1; this.pos.x += (tx - this.pos.x) * kk; this.pos.y += (ty - this.pos.y) * kk; this.pos.z += (tz - this.pos.z) * kk; this.init = true; this.drop = 0; g.rotation.set(-0.1, yaw, 0); }
    else { this.drop = Math.min(1, this.drop + dt * 0.12); if (this.pos.y > 2.8) this.pos.y -= dt * 0.14; } // she has fallen: it hangs where it was, and the shadow slides off the moon
    g.position.copy(this.pos); g.scale.setScalar(grow);
    const ex = ecx + this.drop * 1.5;
    this.shadow.position.set(-ex * R, ex * R * 0.18, 0); this.shadow.scale.setScalar(ecs);
    const b = (0.62 + 0.05 * Math.sin(time * 2.1)) * k * (free ? 0.35 + 0.65 * this.drop : dead);
    { const w = free ? this.drop : 0; this.bright.color.setRGB((glow[0] + (1.1 - glow[0]) * w) * b, (glow[1] + (1.25 - glow[1]) * w) * b, (glow[2] + (1.6 - glow[2]) * w) * b); } // once she is gone the moon comes out silver again this.rim.color.setRGB(glow[0] * 0.7 * k * dead, glow[1] * 0.7 * k * dead, glow[2] * 0.7 * k * dead);
    this.rayMat.emissive.setRGB(glow[0] * 0.1 * k * dead, glow[1] * 0.1 * k * dead, glow[2] * 0.1 * k * dead);
    this.rays.rotation.z += dt * spin;
    const N = this.N; this.rays.children.forEach((m, i) => { const kr = clamp(k * (N + 6) / 6 - i / 6, 0, 1) * (free ? 1 - this.drop : 1), len = Math.max(0.001, m.userData.len * cor * kr), a = m.userData.a, r0 = R * 1.24; m.scale.set(1, len, 1); m.position.set(Math.sin(a) * (r0 + len / 2), Math.cos(a) * (r0 + len / 2), 0); m.visible = kr > 0.01; });
  }
}

// Dress the borrowed knight's body as the saint: tiara, veil, slim shoulder plates, collar.
export function buildQueenParts(ctx) {
  const { A, pieceU, steelMat, glow, ptex } = ctx;
  const gold = steelMat(0xc9a24c, 0.3, 1), enamel = steelMat(0xe6dfce, 0.42, 2, { metalness: 0.25 });
  const head = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.119, 0.011, 6, 32), gold); band.rotation.x = Math.PI / 2; band.position.y = 0.172; head.add(band);
  const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.121, 0.006, 6, 32), gold); band2.rotation.x = Math.PI / 2; band2.position.y = 0.148; head.add(band2);
  for (let i = -6; i <= 6; i++) { const a = i * 0.2, h = 0.3 - Math.abs(i) * 0.034 + (i % 2 ? -0.05 : 0), c = new THREE.Mesh(new THREE.ConeGeometry(0.0075, h, 5), gold); // a fan of fine needles, tallest over the brow
    const d = new V3(Math.sin(a) * 0.22, 1, Math.cos(a) * 0.1).normalize(); c.quaternion.setFromUnitVectors(new V3(0, 1, 0), d); c.position.set(Math.sin(a) * 0.118, 0.18, Math.cos(a) * 0.118).addScaledVector(d, h / 2); head.add(c); }
  { const cr = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 20, Math.PI * 1.25), gold); cr.position.set(0, 0.205, 0.122); cr.rotation.z = Math.PI * 0.875 + Math.PI / 2; head.add(cr); } // crescent on the brow
  const helm = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), enamel); helm.scale.set(0.136, 0.186, 0.168); helm.position.set(0, 0.1, 0.018); helm.castShadow = true; head.add(helm);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 5, 40, Math.PI), gold); seam.scale.set(0.169, 0.187, 0.169); seam.rotation.y = -Math.PI / 2; seam.position.set(0, 0.1, 0.018); head.add(seam);
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.007, 0.02), glow); eye.position.set(0, 0.11, 0.178); head.add(eye);
  { const vn = ptex.vn.clone(); vn.repeat.set(3, 3); vn.wrapS = vn.wrapT = THREE.RepeatWrapping; vn.needsUpdate = true;
    const veilMat = new THREE.MeshStandardMaterial({ color: 0xe8e0cf, roughness: 0.8, side: THREE.DoubleSide, normalMap: vn, transparent: true, opacity: 0.93 });
    const pts = [[0.118, 0.19], [0.13, 0.1], [0.135, 0.0], [0.15, -0.12], [0.185, -0.3], [0.23, -0.52], [0.27, -0.72]].map(q => new THREE.Vector2(q[0], q[1]));
    const veil = new THREE.Mesh(new THREE.LatheGeometry(pts, 26, Math.PI * 0.62, Math.PI * 1.76), veilMat); veil.castShadow = true; head.add(veil); // open at the face
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.005, 5, 40, Math.PI * 1.76), gold); hem.rotation.x = Math.PI / 2; hem.rotation.z = -Math.PI * 0.62 - Math.PI * 1.76 + Math.PI / 2; hem.position.y = -0.72; head.add(hem); }
  pieceU(A, 'Head', head);
  for (const M of ['Left', 'Right']) { // three narrow overlapping leaves on each shoulder
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.125 - i * 0.012, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), enamel); s.rotation.x = Math.PI; s.scale.set(0.95, 1.5, 1.05); s.position.y = 0.03 + i * 0.075; g.add(s);
      const r = new THREE.Mesh(new THREE.TorusGeometry((0.125 - i * 0.012) * 0.97, 0.007, 5, 24), gold); r.rotation.x = Math.PI / 2; r.scale.set(0.95, 1.05, 1); r.position.y = 0.03 + i * 0.075; g.add(r); }
    pieceU(A, M + 'Arm', g);
  }
  { const collar = new THREE.Mesh(new THREE.LatheGeometry([[0.075, -0.02], [0.085, 0.03], [0.11, 0.075]].map(q => new THREE.Vector2(q[0], q[1])), 24), enamel); collar.material.side = THREE.DoubleSide; const g = new THREE.Group(); g.add(collar);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.006, 5, 28), gold); rim.rotation.x = Math.PI / 2; rim.position.y = 0.075; g.add(rim); pieceU(A, 'Neck', g); }
  return { gold, enamel, head };
}
