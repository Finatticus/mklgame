import * as THREE from 'three';

// GPU point particles. Colours may exceed 1.0 so that bloom picks them up.
export class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.i = 0; this.additive = additive;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max).fill(1);
    this.base = new Float32Array(max * 3); this.phys = new Float32Array(max * 2);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 800 }, uGain: { value: additive ? 0.5 : 1 } }, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 aColor; attribute float aSize; varying vec4 vC; uniform float uScale;
        void main(){ vC=aColor; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=aSize*uScale/max(-mv.z,0.1); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec4 vC; uniform float uGain; void main(){ float d=length(gl_PointCoord-0.5); float a=1.0-smoothstep(0.05,0.5,d); a*=a; gl_FragColor=vec4(min(vC.rgb*uGain,vec3(1.6)),vC.a*a); }`
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = additive ? 11 : 10;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, life, size, r, g, b, a = 1, grav = 0, drag = 0, grow = 0) {
    const i = this.i; this.i = (i + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = life; this.maxLife[i] = life;
    this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = 0;
    this.base[i * 3] = a; this.base[i * 3 + 1] = size; this.base[i * 3 + 2] = grow;
    this.phys[i * 2] = grav; this.phys[i * 2 + 1] = drag;
  }
  update(dt) {
    const { pos, vel, life, maxLife, col, size, base, phys, max } = this;
    for (let i = 0; i < max; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { size[i] = 0; col[i * 4 + 3] = 0; continue; }
      const i3 = i * 3, dr = Math.max(0, 1 - phys[i * 2 + 1] * dt);
      vel[i3] *= dr; vel[i3 + 1] *= dr; vel[i3 + 2] *= dr; vel[i3 + 1] -= phys[i * 2] * dt;
      pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
      if (pos[i3 + 1] < 0.03 && phys[i * 2] > 0) { pos[i3 + 1] = 0.03; vel[i3 + 1] *= -0.35; vel[i3] *= 0.6; vel[i3 + 2] *= 0.6; }
      const k = 1 - life[i] / maxLife[i];
      size[i] = base[i3 + 1] * (1 + base[i3 + 2] * k);
      col[i * 4 + 3] = this.additive ? base[i3] * (1 - k) : base[i3] * Math.min(1, k * 7) * (1 - k);
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aColor.needsUpdate = true; this.geo.attributes.aSize.needsUpdate = true;
  }
}

// Ribbon that follows a blade.
export class Trail {
  constructor(scene, color, life = 0.2, N = 44) {
    this.N = N; this.life = life; this.pts = [];
    this.pos = new Float32Array(N * 6); this.al = new Float32Array(N * 4);
    const idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aA', new THREE.BufferAttribute(this.al, 2)); g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uGain: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec2 aA; varying vec2 vA; void main(){ vA=aA; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColor; uniform float uGain; varying vec2 vA; void main(){ float y=clamp(vA.y,0.0,1.0), x=clamp(vA.x,0.0,1.0); float e=y*y; gl_FragColor=vec4(max(uColor,vec3(0.0))*uGain*(0.15+e*1.1), x*x*x*(0.08+0.55*e)); }`
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; scene.add(this.mesh);
  }
  clear() { this.pts.length = 0; this.geo.setDrawRange(0, 0); }
  update(dt, base, tip, active) {
    const pts = this.pts;
    for (const p of pts) p.age += dt;
    while (pts.length && pts[pts.length - 1].age > this.life) pts.pop();
    if (active) { pts.unshift({ b: base.clone(), t: tip.clone(), age: 0 }); if (pts.length > this.N) pts.pop(); }
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = 1 - p.age / this.life;
      this.pos.set([p.b.x, p.b.y, p.b.z, p.t.x, p.t.y, p.t.z], i * 6);
      this.al.set([a, 0, a, 1], i * 4);
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aA.needsUpdate = true;
    this.geo.setDrawRange(0, Math.max(0, pts.length - 1) * 6);
  }
}

// Expanding ground shockwaves and telegraph discs.
export class Rings {
  constructor(scene) {
    this.scene = scene; this.list = [];
    this.ringGeo = new THREE.RingGeometry(0.8, 1, 80).rotateX(-Math.PI / 2);
    this.discGeo = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2);
  }
  _mesh(geo, color, pos, y) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    m.material.color.setRGB(color[0], color[1], color[2]); m.position.set(pos.x, y, pos.z); m.renderOrder = 9; this.scene.add(m); return m;
  }
  ring(pos, r0, r1, dur, color, op = 1) { this.list.push({ m: this._mesh(this.ringGeo, color, pos, 0.06), r0, r1, dur, t: 0, op, grow: false }); }
  disc(pos, r, dur, color, op = 0.5) { const o = { m: this._mesh(this.discGeo, color, pos, 0.045), r0: r, r1: r, dur, t: 0, op, grow: true }; this.list.push(o); return o; }
  clear() { for (const o of this.list) { this.scene.remove(o.m); o.m.material.dispose(); } this.list.length = 0; }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i]; o.t += dt; const k = Math.min(1, o.t / o.dur);
      o.m.scale.setScalar(o.r0 + (o.r1 - o.r0) * (1 - (1 - k) * (1 - k)));
      o.m.material.opacity = o.grow ? o.op * (0.25 + 0.75 * k * k) * (0.8 + 0.2 * Math.sin(o.t * 30)) : o.op * (1 - k);
      if (k >= 1) { this.scene.remove(o.m); o.m.material.dispose(); this.list.splice(i, 1); }
    }
  }
}

// Real cloth: a grid of points pinned along the shoulders, pulled by gravity, held together by stretch constraints
// and pushed off the body, so it drapes, sways and trails instead of hanging like a board.
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
export class Cape {
  constructor(scene, width, length, color, sx = 8, sy = 14) {
    this.w = width; this.len = length; this.sx = sx; this.sy = sy; this.scale = 1; this.reveal = 1; this.burn = 0; this.t = Math.random() * 9; this.init = false;
    const n = (sx + 1) * (sy + 1); this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.pins = []; for (let i = 0; i <= sx; i++) this.pins.push(new THREE.Vector3());
    this.geo = new THREE.PlaneGeometry(width, length, sx, sy);
    this.mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    this.u = { uReveal: { value: 1 }, uBurn: { value: 0 }, uEdge: { value: new THREE.Color(0.6, 0.8, 2.4) }, uEdge2: { value: new THREE.Color(4, 1.2, 0.2) } };
    this.mat.onBeforeCompile = sh => { // woven into being from the shoulders down; burnt away from the hem up
      Object.assign(sh.uniforms, this.u);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uReveal, uBurn; uniform vec3 uEdge, uEdge2;')
        .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
          #ifdef USE_ALPHAMAP
            float capeV = vAlphaMapUv.y; if (capeV < 1.0 - uReveal || capeV < uBurn) discard;
          #endif`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          #ifdef USE_ALPHAMAP
            totalEmissiveRadiance += uEdge * (1.0 - smoothstep(0.0, 0.07, capeV - (1.0 - uReveal))) * step(uReveal, 0.995) * step(0.005, uReveal);
            totalEmissiveRadiance += uEdge2 * (1.0 - smoothstep(0.0, 0.09, capeV - uBurn)) * step(0.005, uBurn);
          #endif`);
    };
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  // A: actor (uses its shoulder, spine, hip and leg joints); size: body scale for the collision spheres
  update(dt, A, yaw, back = 0.12, size = 1, extra = null) {
    this.t += dt; this.u.uReveal.value = this.reveal; this.u.uBurn.value = this.burn;
    if (!this.mesh.visible) { this.init = false; return; }            // nothing to simulate while it is not there; it re-hangs when it comes back
    const { sx, sy, p, q } = this, b = A.bones, sn = Math.sin(yaw), cs = Math.cos(yaw), W = sx + 1;
    const L = b.LeftArm.getWorldPosition(_a), R = b.RightArm.getWorldPosition(_b), N = b.Neck.getWorldPosition(_c);
    for (let i = 0; i <= sx; i++) { // collar line: from one shoulder, round behind the neck, to the other
      const u = i / sx, v = this.pins[i], arc = Math.sin(u * Math.PI);
      v.lerpVectors(L, R, u); v.y += (N.y - v.y) * arc * 0.55 + 0.05 * size; v.x -= sn * (back + 0.07 * size * arc); v.z -= cs * (back + 0.07 * size * arc);
    }
    const top = this.pins[0].distanceTo(this.pins[sx]), h = this.len * this.scale / sy;
    if (!isFinite(top) || !isFinite(p[p.length - 1]) || !isFinite(p[4])) { if (!isFinite(top)) { this.mesh.visible = false; return; } this.init = false; } // never let a bad frame poison the cloth
    if (!this.init || this.pins[0].distanceToSquared(_a.set(p[0], p[1], p[2])) > 9) { // (re)hang it straight down
      for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) { const k = (j * W + i) * 3, v = this.pins[i]; p[k] = q[k] = v.x - sn * j * 0.01; p[k + 1] = q[k + 1] = Math.max(0.03, v.y - j * h); p[k + 2] = q[k + 2] = v.z - cs * j * 0.01; }
      this.init = true;
    }
    // collision spheres along the body
    const sph = this.sph || (this.sph = []); let ns = 0;
    const add = (bone, r, oy = 0) => { const o = b[bone]; if (!o) return; const s = sph[ns] || (sph[ns] = { c: new THREE.Vector3(), r: 0 }); o.getWorldPosition(s.c); s.c.y += oy * size; s.r = r * size; ns++; };
    add('Hips', 0.25); add('Spine', 0.25); add('Spine1', 0.26); add('Spine2', 0.27); add('LeftUpLeg', 0.17, -0.2); add('RightUpLeg', 0.17, -0.2); add('LeftLeg', 0.13); add('RightLeg', 0.13); add('LeftLeg', 0.12, -0.25); add('RightLeg', 0.12, -0.25);
    if (extra) for (const e of extra) { const s = sph[ns] || (sph[ns] = { c: new THREE.Vector3(), r: 0 }); s.c.copy(e.c); s.r = e.r; ns++; } // whatever else the cloth has to lie over (a skirt)
    const steps = 2, sdt = Math.min(dt, 1 / 30) / steps, g = -13 * sdt * sdt, damp = 0.985;
    for (let st = 0; st < steps; st++) {
      const wind = Math.sin(this.t * 1.3) * 0.6 + Math.sin(this.t * 3.1) * 0.25;
      for (let j = 1; j <= sy; j++) for (let i = 0; i <= sx; i++) {
        const k = (j * W + i) * 3, fl = (Math.sin(this.t * 2.3 + i * 0.9 + j * 0.5) * 0.5 + wind) * sdt * sdt * 1.6 * (j / sy);
        const vx = (p[k] - q[k]) * damp, vy = (p[k + 1] - q[k + 1]) * damp, vz = (p[k + 2] - q[k + 2]) * damp;
        q[k] = p[k]; q[k + 1] = p[k + 1]; q[k + 2] = p[k + 2];
        p[k] += vx - sn * fl + cs * fl * 0.5; p[k + 1] += vy + g; p[k + 2] += vz - cs * fl - sn * fl * 0.5;
      }
      for (let it = 0; it < 5; it++) {
        for (let i = 0; i <= sx; i++) { const v = this.pins[i], k = i * 3; p[k] = v.x; p[k + 1] = v.y; p[k + 2] = v.z; }
        for (let j = 0; j <= sy; j++) {
          const rw = (top + (this.w - top) * Math.min(1, j / (sy * 0.6))) / sx;
          for (let i = 0; i <= sx; i++) {
            const k = (j * W + i) * 3;
            if (i < sx) this._link(k, k + 3, rw, j === 0);
            if (j < sy) this._link(k, k + W * 3, h, j === 0);
            if (i < sx && j < sy && it % 2 === 0) this._link(k, k + W * 3 + 3, Math.hypot(rw, h), j === 0);
          }
        }
        for (let j = 1; j <= sy; j++) for (let i = 0; i <= sx; i++) {
          const k = (j * W + i) * 3;
          for (let s = 0; s < ns; s++) { const c = sph[s].c, r = sph[s].r, dx = p[k] - c.x, dy = p[k + 1] - c.y, dz = p[k + 2] - c.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2), f = (r - d) / d; p[k] += dx * f; p[k + 1] += dy * f; p[k + 2] += dz * f; } }
          { const v = this.pins[i], f = (p[k] - v.x) * sn + (p[k + 2] - v.z) * cs, lim = -0.02 * size - 0.035 * size * Math.min(j, 4); if (f > lim) { p[k] -= sn * (f - lim); p[k + 2] -= cs * (f - lim); } } // never wraps round to the front of the body
          if (p[k + 1] < 0.04) { p[k + 1] = 0.04; p[k] -= (p[k] - q[k]) * 0.5; p[k + 2] -= (p[k + 2] - q[k + 2]) * 0.5; }
        }
      }
    }
    this.geo.attributes.position.array.set(p); this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
  _link(a, b, rest, pinA) {
    const p = this.p, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - rest) / d * (pinA ? 1 : 0.5);
    if (!pinA) { p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; }
    p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
  }
}

// A bat / demon wing built like a real one: upper arm, forearm, a wrist with four long finger bones, and skin
// stretched between them that sags between the finger tips. `f` folds (0) or spreads (1) the whole structure.
const D2R = Math.PI / 180;
export class Wing {
  constructor(skinMat, boneMat) {
    this.group = new THREE.Group(); this.f = 0; this.t = Math.random() * 10; this.K = 7; this.R = 4;
    // joints in wing space (x = outward, y = up): S shoulder, E elbow, W wrist, T0..T3 finger tips, B where the skin joins the back
    this.pt = { S: new THREE.Vector3(), E: new THREE.Vector3(), W: new THREE.Vector3(), T0: new THREE.Vector3(), T1: new THREE.Vector3(), T2: new THREE.Vector3(), T3: new THREE.Vector3(), B: new THREE.Vector3(0.03, -0.44, 0) };
    // skin panels: fan from a centre joint to the edge between two others, with how much that edge sags
    this.panels = [['S', 'W', 'E', 0], ['E', 'W', 'T3', 0.04], ['W', 'T0', 'T1', 0.26], ['W', 'T1', 'T2', 0.28], ['W', 'T2', 'T3', 0.28], ['E', 'T3', 'B', 0.3]];
    const per = 1 + this.R * (this.K + 1), n = this.panels.length * per, idx = [];
    this.pos = new Float32Array(n * 3); this.uv = new Float32Array(n * 2);
    this.panels.forEach((p, pi) => {
      const o = pi * per;
      for (let k = 0; k < this.K; k++) idx.push(o, o + 1 + k, o + 2 + k);
      for (let r = 0; r < this.R - 1; r++) for (let k = 0; k < this.K; k++) { const a = o + 1 + r * (this.K + 1) + k, b = a + this.K + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    });
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2)); this.geo.setIndex(idx);
    this.skin = new THREE.Mesh(this.geo, skinMat); this.skin.castShadow = true; this.skin.frustumCulled = false; this.group.add(this.skin);
    // bones: tapered rods re-posed every frame, plus a hooked thumb claw and small claws on the finger tips
    this.rods = [['S', 'E', 0.03, 0.024], ['E', 'W', 0.024, 0.017], ['W', 'T0', 0.015, 0.004], ['W', 'T1', 0.015, 0.004], ['W', 'T2', 0.014, 0.004], ['W', 'T3', 0.013, 0.004]].map(r => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r[3], r[2], 1, 7), boneMat); m.castShadow = true; this.group.add(m); return { m, a: r[0], b: r[1] };
    });
    this.knuckles = ['E', 'W'].map(k => { const m = new THREE.Mesh(new THREE.SphereGeometry(k === 'E' ? 0.034 : 0.028, 8, 6), boneMat); this.group.add(m); return { m, k }; });
    this.claw = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.11, 6), boneMat); this.group.add(this.claw);
    this.update(0, 0);
    // texture coordinates from the fully spread shape, so the hide does not swim when the wing folds
    const keep = this.f; this.f = 1; this._solve(); this._fill(true); this.f = keep; this.update(0, 0);
  }
  _solve() {
    const f = this.f, L = (a, b) => a + (b - a) * f, p = this.pt, dir = (deg, len, from, out) => out.set(from.x + Math.cos(deg * D2R) * len, from.y + Math.sin(deg * D2R) * len, 0);
    const br = Math.sin(this.t * 1.1) * 2 * f; // slow breathing of the spread wing
    const g = this.g == null ? 1 : this.g, s3 = (a, b) => { const t = Math.max(0, Math.min(1, (g - a) / (b - a))); return t * t * (3 - 2 * t); }, ga = s3(0, 0.34), gb = s3(0.26, 0.66), gc = s3(0.58, 1), tw = this.tw || 0; this.gb = gb;
    p.S.set(0, 0, 0); dir(L(80, 52) + br + tw * 7, 0.3 * ga, p.S, p.E); dir(L(-122, -6) + br + (this.bend || 0) * f * 3 - tw * 16 + (1 - gb) * 30, 0.4 * gb, p.E, p.W);
    const open = [24, -16, -52, -88], shut = [-112, -116, -121, -126], len = [0.68, 0.64, 0.56, 0.44];
    const bd = (this.bend || 0) * f; // air drag bends the long fingers back against the stroke, the outer ones most
    for (let i = 0; i < 4; i++) dir(L(shut[i], open[i]) + br * (1 + i * 0.3) + bd * (5 + i * 5) + tw * (9 + i * 7), len[i] * L(0.82, 1) * gc, p.W, p['T' + i]);
    p.B.set(0.03, L(-0.3, -0.46), 0);
  }
  _fill(uvOnly) {
    const { K, R, pos, uv } = this, web = uvOnly || this.web == null ? 1 : this.web, per = 1 + R * (K + 1), c = new THREE.Vector3(), e = new THREE.Vector3(), q = new THREE.Vector3();
    this.panels.forEach((pn, pi) => {
      const C = this.pt[pn[0]], A = this.pt[pn[1]], Bp = this.pt[pn[2]], sag = pn[3] * (0.45 + 0.55 * this.f), o = pi * per;
      const put = (i, v, cup) => { if (uvOnly) { uv[i * 2] = v.x * 0.9 + 0.1; uv[i * 2 + 1] = v.y * 0.9 + 0.6; } else { pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = cup; } };
      put(o, C, 0);
      for (let r = 1; r <= R; r++) for (let k = 0; k <= K; k++) {
        const u = k / K, rr = r / R, s = Math.sin(u * Math.PI);
        e.lerpVectors(A, Bp, u); c.copy(e).sub(C); e.addScaledVector(c, -sag * s);                    // skin pulled taut between the bones, sagging in the middle
        q.lerpVectors(C, e, rr * web);
        const cup = -0.05 * s * Math.sin(rr * Math.PI * 0.9) * (0.4 + this.f) + Math.sin(this.t * 3 + u * 5 + pi) * 0.006 * s * rr; // billows like a sail
        put(o + 1 + (r - 1) * (K + 1) + k, q, cup);
      }
    });
  }
  update(dt, f, bend = 0) {
    this.t += dt; this.f = f; this.bend = bend; this._solve(); this._fill(false);
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
    const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), th = this.thick || 1;
    for (const r of this.rods) { const a = this.pt[r.a], b = this.pt[r.b]; d.subVectors(b, a); const len = d.length() || 1e-4; r.m.position.copy(a).addScaledVector(d, 0.5); r.m.quaternion.setFromUnitVectors(up, d.multiplyScalar(1 / len)); r.m.scale.set(th, len, th); }
    for (const k of this.knuckles) { k.m.position.copy(this.pt[k.k]); k.m.scale.setScalar(th); }
    this.claw.position.copy(this.pt.W).add(d.set(0.02, 0.06, 0)); this.claw.rotation.z = -0.5; this.claw.scale.setScalar(Math.max(0.001, this.gb == null ? 1 : this.gb));
  }
}

// Final colour grade: chromatic aberration, vignette, split-tone, grain, hit flash.
export const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 1.0 }, uFlash: { value: new THREE.Vector4(1, 0, 0, 0) }, uDesat: { value: 0 }, uCA: { value: 0.004 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uFade: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uVig,uDesat,uCA,uFade; uniform vec4 uFlash; uniform vec3 uTint; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime*7.13)*43758.5453); }
    void main(){ vec2 d=vUv-0.5; float r2=dot(d,d);
      vec3 c; c.r=texture2D(tDiffuse,vUv+d*uCA*(0.4+r2*4.0)).r; c.g=texture2D(tDiffuse,vUv).g; c.b=texture2D(tDiffuse,vUv-d*uCA*(0.4+r2*4.0)).b;
      float l=dot(c,vec3(0.2126,0.7152,0.0722));
      c=mix(c,vec3(l),uDesat);
      c*=mix(vec3(0.86,0.97,1.12),vec3(1.06,1.0,0.94),smoothstep(0.0,0.5,l));
      c*=uTint;
      c*=1.0-uVig*smoothstep(0.08,0.62,r2);
      c+=uFlash.rgb*uFlash.a*(0.12+r2*2.4);
      c*=1.0+(hash(gl_FragCoord.xy)-0.5)*0.09;
      gl_FragColor=vec4(c*uFade,1.0); }`
};

export function softTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
