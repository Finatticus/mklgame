// 特效：以實例化的面片一次畫出大量粒子。
//   add：加亮混合（火焰、閃光、火花、曳光彈、雷射）
//   alpha：一般混合（煙、碎片）
//   orb：敵彈（白芯、彩色環、暗色外框，在任何地面上都看得清楚）
// 每顆粒子朝向攝影機；有「拉長方向」的粒子（曳光、火花、雷射）沿該方向在畫面上拉長。
import * as THREE from '../../../vendor/three/three.module.js';

const VERT = `
attribute vec3 iPos; attribute vec4 iCol; attribute vec4 iPar; attribute vec3 iDir;
varying vec2 vUv; varying vec4 vCol; varying float vFrame;
void main() {
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  vec2 c = position.xy;
  vec2 off;
  if (iPar.y > 0.0) {
    vec2 d = (viewMatrix * vec4(iDir, 0.0)).xy; float l = length(d);
    vec2 a = l > 1e-5 ? d / l : vec2(0.0, 1.0);
    vec2 n = vec2(a.y, -a.x); // 與 a 組成右手座標，三角形繞向不變（否則會被背面剔除）
    off = n * c.x * iPar.x + a * c.y * iPar.x * iPar.y;
  } else {
    float s = sin(iPar.z), co = cos(iPar.z);
    off = vec2(c.x * co - c.y * s, c.x * s + c.y * co) * iPar.x;
  }
  mv.xy += off;
  gl_Position = projectionMatrix * mv;
  vUv = position.xy + 0.5; vCol = iCol; vFrame = iPar.w;
}`;
const FRAG_TEX = `
uniform sampler2D map; varying vec2 vUv; varying vec4 vCol; varying float vFrame;
void main() {
  float f = floor(vFrame + 0.5); // 內插後可能是 1.9999，先四捨五入
  vec2 cell = vec2(f - 2.0 * floor(f * 0.5 + 0.01), floor(f * 0.5 + 0.01)); // 貼圖不翻轉：v 由畫布上方往下
  vec4 t = texture2D(map, (cell + vUv) * 0.5);
  gl_FragColor = vec4(t.rgb * vCol.rgb, t.a * vCol.a);
  if (gl_FragColor.a < 0.004) discard;
}`;
const FRAG_ORB = `
varying vec2 vUv; varying vec4 vCol; varying float vFrame;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  if (r > 1.0) discard;
  vec3 c = mix(vec3(1.0), vCol.rgb, smoothstep(0.28, 0.5, r));
  c = mix(c, vec3(0.08, 0.02, 0.04), smoothstep(0.72, 0.8, r));
  float a = 1.0 - smoothstep(0.9, 1.0, r);
  gl_FragColor = vec4(c, a * vCol.a);
}`;

function makeAtlas() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N * 2;
  const g = c.getContext('2d');
  // 0、1：煙團（多層雜訊＋圓形衰減）
  const noise = (seed) => { const S = 64, a = new Float32Array(S * S); let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < a.length; i++) a[i] = r(); return (x, y) => { x = ((x % S) + S) % S; y = ((y % S) + S) % S; const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = (xi + 1) % S, Y = (yi + 1) % S; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return a[yi * S + xi] * (1 - u) * (1 - v) + a[yi * S + X] * u * (1 - v) + a[Y * S + xi] * (1 - u) * v + a[Y * S + X] * u * v; }; };
  for (const [cell, sd] of [[0, 11], [1, 37]]) {
    const n = noise(sd), im = g.createImageData(N, N), d = im.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (x - N / 2) / (N / 2), dy = (y - N / 2) / (N / 2), r = Math.hypot(dx, dy);
      let f = 0, amp = 0.55, fr = 2.2;
      for (let o = 0; o < 5; o++) { f += n(x / N * fr * 4 + o * 13, y / N * fr * 4 + o * 7) * amp; amp *= 0.5; fr *= 2; }
      const fall = Math.max(0, 1 - r) ** 1.3;
      const a = Math.max(0, Math.min(1, (f - 0.28) * 2.2)) * fall * 1.4;
      const shade = 0.7 + (f - 0.5) * 0.9 - dy * 0.18 - dx * 0.1; // 左上受光
      const i = (y * N + x) * 4; const v = Math.max(0, Math.min(1, shade)) * 255;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = Math.min(255, a * 255);
    }
    g.putImageData(im, (cell % 2) * N, Math.floor(cell / 2) * N);
  }
  // 2：光暈
  let gr = g.createRadialGradient(N / 2, N + N / 2, 0, N / 2, N + N / 2, N / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.8)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, N, N, N);
  // 3：細長光條（曳光、火花、雷射）
  const im = g.createImageData(N, N), d = im.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x - N / 2) / (N / 2), v = (y - N / 2) / (N / 2);
    const a = Math.exp(-u * u * 9) * Math.pow(Math.max(0, 1 - Math.abs(v)), 0.6), core = Math.exp(-u * u * 60);
    const i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255 * (0.7 + core * 0.3); d[i + 3] = 255 * Math.min(1, a);
  }
  g.putImageData(im, N, N);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false;
  return t;
}

function system(max, frag, blending, map) {
  const geo = new THREE.InstancedBufferGeometry();
  const base = new THREE.PlaneGeometry(1, 1);
  geo.index = base.index; geo.attributes.position = base.attributes.position;
  const A = {
    iPos: new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3),
    iCol: new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4),
    iPar: new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4),
    iDir: new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3),
  };
  for (const [k, a] of Object.entries(A)) { a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); }
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: { map: { value: map } }, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  const sys = { mesh, A, max, n: 0 };
  sys.push = (x, y, z, size, r, g2, b, a, stretch = 0, rot = 0, frame = 2, dx = 0, dy = 0, dz = 0) => {
    if (sys.n >= max) return;
    const i = sys.n++;
    A.iPos.array.set([x, y, z], i * 3); A.iCol.array.set([r, g2, b, a], i * 4); A.iPar.array.set([size, stretch, rot, frame], i * 4); A.iDir.array.set([dx, dy, dz], i * 3);
  };
  sys.flush = () => { geo.instanceCount = sys.n; for (const a of Object.values(A)) a.needsUpdate = true; };
  return sys;
}

const rand = (a, b) => a + Math.random() * (b - a);
// 火焰顏色：白黃 → 橘 → 暗紅
function fireCol(k) {
  if (k < 0.15) return [1, 0.95 - k, 0.8 - k * 3];
  if (k < 0.5) { const t = (k - 0.15) / 0.35; return [1, 0.8 - t * 0.45, 0.35 - t * 0.27]; }
  const t = (k - 0.5) / 0.5; return [1 - t * 0.6, 0.35 - t * 0.25, 0.08];
}

export function createFX(scene, { mobile = false } = {}) {
  const map = makeAtlas();
  const add = system(mobile ? 1400 : 2400, FRAG_TEX, THREE.AdditiveBlending, map);
  const alpha = system(mobile ? 1000 : 1800, FRAG_TEX, THREE.NormalBlending, map);
  const orb = system(700, FRAG_ORB, THREE.NormalBlending, map);
  alpha.mesh.renderOrder = 5; add.mesh.renderOrder = 6; orb.mesh.renderOrder = 7;
  scene.add(alpha.mesh, add.mesh, orb.mesh);
  const P = []; // 活著的粒子
  const lim = mobile ? 900 : 1600;
  // kind：fire / smoke / dsmoke / spark / flash / debris / puff / ring
  function spawn(kind, x, y, z, o) {
    if (P.length > lim && kind !== 'flash') return;
    P.push({ kind, x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, t: 0, life: o.life, s0: o.s0, s1: o.s1 ?? o.s0, rot: rand(0, 6.28), vr: rand(-1.5, 1.5), frame: o.frame ?? (Math.random() < 0.5 ? 0 : 1), drag: o.drag ?? 1.5, grav: o.grav || 0, a: o.a ?? 1, col: o.col });
  }
  const FX = { add, alpha, orb };
  // 爆炸：size 1 約小型戰機；ground 表示在地面（煙往上冒、有碎屑落地）
  FX.explode = (x, y, z, size = 1, ground = false) => {
    const s = size * 1.45;
    spawn('flash', x, y, z, { life: 0.1 + s * 0.03, s0: 16 * s, s1: 30 * s });
    const nf = Math.round((mobile ? 5 : 8) + s * 4);
    for (let i = 0; i < nf; i++) { const a = rand(0, 6.28), sp = rand(8, 34) * s, up = ground ? rand(6, 26) * s : rand(-8, 8) * s; spawn('fire', x + rand(-3, 3) * s, y + rand(-2, 2) * s, z + rand(-3, 3) * s, { vx: Math.cos(a) * sp, vy: up, vz: Math.sin(a) * sp, life: rand(0.45, 0.85) * (0.8 + s * 0.15), s0: rand(8, 13) * s, s1: rand(18, 30) * s, drag: 2.6 }); }
    const ns = Math.round((mobile ? 4 : 7) + s * 3);
    for (let i = 0; i < ns; i++) { const a = rand(0, 6.28), sp = rand(4, 16) * s; spawn(ground || i % 2 ? 'dsmoke' : 'smoke', x + rand(-5, 5) * s, y, z + rand(-5, 5) * s, { vx: Math.cos(a) * sp, vy: ground ? rand(10, 26) : rand(-4, 6), vz: Math.sin(a) * sp, life: rand(1.4, 2.8) * Math.sqrt(s), s0: rand(8, 14) * s, s1: rand(26, 44) * s, drag: 1.2 }); }
    const nk = Math.round((mobile ? 8 : 14) + s * 6);
    for (let i = 0; i < nk; i++) { const a = rand(0, 6.28), e = rand(-0.4, 1), sp = rand(60, 190) * Math.sqrt(s); spawn('spark', x, y, z, { vx: Math.cos(a) * sp * Math.cos(e), vy: Math.sin(e) * sp * 0.8, vz: Math.sin(a) * sp * Math.cos(e), life: rand(0.25, 0.6), s0: rand(1.4, 2.4), drag: 2.2, grav: ground ? 160 : 60 }); }
    const nd = Math.round(3 + s * 3);
    for (let i = 0; i < nd; i++) { const a = rand(0, 6.28), sp = rand(30, 90) * Math.sqrt(s); spawn('debris', x, y, z, { vx: Math.cos(a) * sp, vy: rand(20, 70), vz: Math.sin(a) * sp, life: rand(0.7, 1.3), s0: rand(1.6, 3.2) * Math.min(2, s), drag: 0.6, grav: 200, frame: 0 }); }
  };
  FX.hit = (x, y, z, big = false) => { spawn('flash', x, y, z, { life: 0.08, s0: big ? 12 : 7, s1: big ? 16 : 9 }); for (let i = 0; i < (big ? 4 : 2); i++) { const a = rand(0, 6.28), sp = rand(40, 110); spawn('spark', x, y, z, { vx: Math.cos(a) * sp, vy: rand(-10, 40), vz: Math.sin(a) * sp, life: rand(0.12, 0.3), s0: 1.2, drag: 3 }); } };
  FX.muzzle = (x, y, z, s = 1) => spawn('flash', x, y, z, { life: 0.09, s0: 8 * s, s1: 11 * s, col: [1, 0.8, 0.45] });
  FX.puff = (x, y, z, s = 1, dark = false) => spawn(dark ? 'dsmoke' : 'puff', x, y, z, { vx: rand(-3, 3), vy: rand(2, 8), vz: rand(-3, 3), life: rand(0.5, 0.9) * (dark ? 2.2 : 1), s0: 3 * s, s1: 9 * s, drag: 1 });
  FX.smokeTrail = (x, y, z, s = 1) => spawn('dsmoke', x, y, z, { vx: rand(-4, 4), vy: rand(8, 18), vz: rand(-4, 4), life: rand(1.2, 2), s0: 5 * s, s1: 18 * s, drag: 0.8, a: 0.45 });
  FX.bombWave = (x, y, z) => { spawn('ring', x, y, z, { life: 1.1, s0: 30, s1: 900 }); spawn('flash', x, y, z, { life: 0.5, s0: 200, s1: 500, col: [1, 0.85, 0.6] }); };

  // 每幀：更新粒子並寫入實例資料；dynamic 為本幀額外的面片（子彈等，由 game 先推入）
  FX.update = (dt) => {
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t += dt;
      if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
      const dr = Math.max(0, 1 - p.drag * dt);
      p.vx *= dr; p.vy = p.vy * dr - p.grav * dt; p.vz *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt;
    }
  };
  FX.flush = () => {
    for (const p of P) {
      const k = p.t / p.life, s = p.s0 + (p.s1 - p.s0) * Math.sqrt(k);
      switch (p.kind) {
        case 'fire': { const c = fireCol(k); alpha.push(p.x, p.y, p.z, s, c[0] * 1.05, c[1] * 1.05, c[2] * 1.05, Math.min(1, (1 - k) * 1.6) * 0.95, 0, p.rot, p.frame); if (k < 0.4) add.push(p.x, p.y + 1, p.z, s * 0.7, 1, 0.62, 0.25, (1 - k / 0.4) * 0.55, 0, p.rot, p.frame); break; }
        case 'smoke': case 'puff': { const a = (p.kind === 'puff' ? 0.5 : 0.7) * Math.min(1, k * 5) * (1 - k) * p.a; const v = p.kind === 'puff' ? 0.75 : 0.34; alpha.push(p.x, p.y, p.z, s, v, v * 0.97, v * 0.95, a, 0, p.rot, p.frame); break; }
        case 'dsmoke': { const a = 0.8 * Math.min(1, k * 4) * (1 - k) * p.a; alpha.push(p.x, p.y, p.z, s, 0.17, 0.155, 0.145, a, 0, p.rot, p.frame); break; }
        case 'spark': add.push(p.x, p.y, p.z, s, 1.4, 1.05, 0.55, 1 - k, 5, 0, 3, p.vx, p.vy, p.vz); break;
        case 'flash': { const c = p.col || [1, 0.9, 0.7]; add.push(p.x, p.y, p.z, s, c[0], c[1], c[2], (1 - k) * 1.2, 0, 0, 2); break; }
        case 'debris': alpha.push(p.x, p.y, p.z, s, 0.1, 0.09, 0.08, 1 - k * k, 0, p.rot * 4, 0); break;
        case 'ring': add.push(p.x, p.y, p.z, s, 1, 0.75, 0.45, (1 - k) * 0.35, 0, 0, 2); break;
        default: break;
      }
    }
    add.flush(); alpha.flush(); orb.flush();
    add.n = 0; alpha.n = 0; orb.n = 0;
  };
  FX.clear = () => { P.length = 0; };
  FX.dispose = () => { for (const s of [add, alpha, orb]) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); } map.dispose(); };
  return FX;
}
