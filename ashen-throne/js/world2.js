// The drowned cathedral.  A long, pale limestone nave under a broken vault, moonlight pouring through jewel-coloured
// glass onto a chequered marble floor that lies under a hand's depth of still water.  Everything about it is meant to be
// the opposite of the Ashen King's hall: long instead of round, pale instead of black, cold light instead of fire.
// Same interface as world.js so the game does not care which place it is in.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { softTexture } from './fx.js';

const NR = 12;
const WaterShader = {
  name: 'ShallowWater',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tNormal: { value: null }, uFog: { value: 0.012 }, uTime: { value: 0 },
    uRip: { value: Array.from({ length: NR }, () => new THREE.Vector4(0, 0, 0, 0)) } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv=textureMatrix*vec4(position,1.0); vW=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform sampler2D tNormal; uniform float uFog,uTime; uniform vec4 uRip[${NR}]; varying vec4 vUv; varying vec3 vW;
    void main(){
      vec2 p=vW.xz;
      vec3 n=texture2D(tNormal,p*0.03+vec2(uTime*0.006,uTime*0.004)).xyz*2.0-1.0;
      vec3 n2=texture2D(tNormal,p*0.07-vec2(uTime*0.009,uTime*0.003)).xyz*2.0-1.0;
      vec2 off=(n.xy+n2.xy*0.6)*0.0035; float crest=0.0;
      for(int i=0;i<${NR};i++){ vec4 r=uRip[i]; if(r.w>0.0){ vec2 dv=p-r.xy; float d=length(dv)+0.0001, front=0.25+r.z*2.4;
        float env=r.w*exp(-r.z*1.15)*smoothstep(front+0.35,front-0.05,d)*smoothstep(front-2.6,front-0.5,d);
        float w=sin((d-front)*8.5)*env; off+=dv/d*w*0.045; crest+=max(w,0.0); } }
      vec4 uv=vUv; uv.xy+=off*uv.w;
      vec3 refl=texture2DProj(tDiffuse,uv).rgb;
      vec3 V=cameraPosition-vW; float d=length(V); V/=d;
      float fres=pow(1.0-max(V.y,0.0),2.4);
      float a=mix(0.3,0.96,fres)*exp(-d*d*uFog*uFog*0.5); // looking straight down you see the marble; at a glancing angle, the mirror
      gl_FragColor=vec4(refl*color+crest*color*0.05,a);
    }`
};

function scaleBoxUV(geo, w, h, d, s) {
  const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / s); }
  return geo;
}
function scaleUV(geo, su, sv) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; }
const rnd = (a, b) => a + Math.random() * (b - a);
let seed = 7; const sr = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, srr = (a, b) => a + sr() * (b - a);

// lozenge marble paving: cream and deep green-grey, veined, with thin brass joints
function marbleFloor() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), N = 4, t = S / N;
  x.fillStyle = '#e4d9c0'; x.fillRect(0, 0, S, S);
  for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) { const cx = (i + 0.5) * t, cy = (j + 0.5) * t; x.fillStyle = '#07070a'; x.beginPath(); x.moveTo(cx, cy - t / 2); x.lineTo(cx + t / 2, cy); x.lineTo(cx, cy + t / 2); x.lineTo(cx - t / 2, cy); x.fill(); }
  for (let k = 0; k < 220; k++) { let px = Math.random() * S, py = Math.random() * S, a = Math.random() * 6.28; x.strokeStyle = Math.random() < 0.5 ? 'rgba(250,240,215,' + rnd(0.03, 0.1) + ')' : 'rgba(120,96,58,' + rnd(0.05, 0.16) + ')'; x.lineWidth = rnd(0.6, 2.4); x.beginPath(); x.moveTo(px, py); for (let n = 0; n < 8; n++) { a += rnd(-0.7, 0.7); px += Math.cos(a) * rnd(14, 46); py += Math.sin(a) * rnd(14, 46); x.lineTo(px, py); } x.stroke(); }
  for (let k = 0; k < 60; k++) { const px = Math.random() * S, py = Math.random() * S, r = rnd(30, 120), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(60,70,60,0.12)'); g.addColorStop(1, 'rgba(60,70,60,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  x.strokeStyle = '#8a6f38'; x.lineWidth = 3; for (let i = -N; i <= 2 * N; i++) { x.beginPath(); x.moveTo(i * t + t / 2, 0); x.lineTo(i * t + t / 2 + S, S); x.stroke(); x.beginPath(); x.moveTo(i * t + t / 2, 0); x.lineTo(i * t + t / 2 - S, S); x.stroke(); }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx;
}
// dressed limestone: large pale blocks in staggered courses, each a slightly different tone, weathered and streaked
function ashlar() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), rows = 8, rh = S / rows;
  x.fillStyle = '#b9b3a6'; x.fillRect(0, 0, S, S);
  for (let j = 0; j < rows; j++) { let px = -(j % 2) * 90 - sr() * 40; while (px < S) { const w = 150 + sr() * 110, v = 196 + Math.floor(sr() * 34), t = sr(); x.fillStyle = 'rgb(' + v + ',' + Math.floor(v * (0.975 - t * 0.02)) + ',' + Math.floor(v * (0.93 - t * 0.04)) + ')'; x.fillRect(px + 2, j * rh + 2, w - 4, rh - 4); px += w; } }
  for (let k = 0; k < 2600; k++) { x.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,250' : '70,66,58') + ',' + rnd(0.02, 0.07) + ')'; x.fillRect(Math.random() * S, Math.random() * S, rnd(1, 5), rnd(1, 5)); }
  for (let k = 0; k < 70; k++) { const px = Math.random() * S, py = Math.random() * S, h = rnd(60, 260), g = x.createLinearGradient(0, py, 0, py + h); g.addColorStop(0, 'rgba(60,62,58,' + rnd(0.05, 0.16) + ')'); g.addColorStop(1, 'rgba(60,62,58,0)'); x.fillStyle = g; x.fillRect(px, py, rnd(6, 26), h); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// old ivory: warm cream, darker in the grain, crossed by the fine arcs every tusk carries; cut in large panels
function ivoryTex() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.fillStyle = '#e9dfc8'; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 90; k++) { const px = Math.random() * S, py = Math.random() * S, r = rnd(60, 240), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(' + (Math.random() < 0.5 ? '246,238,220' : '196,176,138') + ',' + rnd(0.1, 0.24) + ')'); g.addColorStop(1, 'rgba(220,205,170,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  x.lineWidth = 1; for (let k = 0; k < 520; k++) { const py = Math.random() * S, px = Math.random() * S, len = rnd(80, 420); x.strokeStyle = 'rgba(150,126,84,' + rnd(0.05, 0.16) + ')'; x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + len * 0.3, py + rnd(-5, 5), px + len * 0.7, py + rnd(-5, 5), px + len, py + rnd(-3, 3)); x.stroke(); } // the long grain
  for (let k = 0; k < 150; k++) { const cx = Math.random() * S, cy = Math.random() * S, r = rnd(40, 160), a0 = rnd(0, 6.28); x.strokeStyle = 'rgba(170,146,100,' + rnd(0.04, 0.1) + ')'; x.beginPath(); x.arc(cx, cy, r, a0, a0 + rnd(0.3, 0.9)); x.stroke(); } // crossing arcs
  for (let k = 0; k < 26; k++) { let px = Math.random() * S, py = Math.random() * S, a = rnd(0, 6.28); x.strokeStyle = 'rgba(96,74,44,' + rnd(0.2, 0.42) + ')'; x.lineWidth = rnd(0.5, 1.3); x.beginPath(); x.moveTo(px, py); for (let n = 0; n < 7; n++) { a += rnd(-0.5, 0.5); px += Math.cos(a) * rnd(8, 36); py += Math.sin(a) * rnd(8, 36); x.lineTo(px, py); } x.stroke(); } // age cracks
  x.strokeStyle = 'rgba(92,72,44,0.5)'; x.lineWidth = 2.5; for (const v of [0, 0.5]) { x.beginPath(); x.moveTo(0, v * S + 1); x.lineTo(S, v * S + 1); x.stroke(); } for (const [u, v0] of [[0.02, 0], [0.52, 0], [0.27, 0.5], [0.77, 0.5]]) { x.beginPath(); x.moveTo(u * S, v0 * S); x.lineTo(u * S, (v0 + 0.5) * S); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// obsidian: black glass.  Almost no colour of its own - faint smoky bands frozen in the flow, and a scatter of grey 'snowflakes'
function obsidianTex() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = '#060608'; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 40; k++) { const py = Math.random() * S, h = rnd(4, 40), g = x.createLinearGradient(0, py, 0, py + h); g.addColorStop(0, 'rgba(60,62,76,0)'); g.addColorStop(0.5, 'rgba(60,62,76,' + rnd(0.1, 0.3) + ')'); g.addColorStop(1, 'rgba(60,62,76,0)'); x.fillStyle = g; x.save(); x.translate(S / 2, py); x.rotate(rnd(-0.25, 0.25)); x.fillRect(-S, 0, S * 2, h); x.restore(); }
  for (let k = 0; k < 110; k++) { const px = Math.random() * S, py = Math.random() * S, r = rnd(1.5, 7), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(150,152,160,' + rnd(0.2, 0.5) + ')'); g.addColorStop(1, 'rgba(150,152,160,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function woodTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#3d2a1c'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { x.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '90,62,38' : '20,12,8') + ',' + rnd(0.08, 0.3) + ')'; x.fillRect(0, Math.random() * 256, 256, rnd(0.5, 3)); }
  for (let i = 0; i < 5; i++) { x.strokeStyle = 'rgba(15,9,6,0.6)'; x.beginPath(); x.ellipse(rnd(20, 236), rnd(20, 236), rnd(6, 14), rnd(2, 5), 0, 0, 6.3); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
// leaded glass: a field of small jewel-coloured panes round a string of medallions showing the moon being covered
const PALETTES = [['#1b3a8c', '#2a59c8', '#0f2460', '#7fb0ff', '#c9a23a', '#8a1a2a'], ['#7a1026', '#b3202c', '#3c0a18', '#e0a030', '#1c3f8a', '#e6d9b0'], ['#0f5a4a', '#1f8a6a', '#0a3a34', '#d8b040', '#274a9a', '#d9e6e0'], ['#4a2a8a', '#7a4ac0', '#2a1650', '#d0a040', '#1a4a8a', '#e8d8f0']];
function glassTexture(pi, rose) {
  const W = rose ? 512 : 256, H = rose ? 512 : 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), pal = PALETTES[pi % PALETTES.length];
  x.fillStyle = '#0a0a0c'; x.fillRect(0, 0, W, H); x.lineJoin = 'round';
  const pane = (pts, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) x.lineTo(q[0], q[1]); x.closePath(); x.fill(); x.strokeStyle = '#08080a'; x.lineWidth = rose ? 3 : 3.5; x.stroke();
    const g = x.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]); g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0.22)'); x.fillStyle = g; x.fill(); };
  if (!rose) {
    const cw = W / 6, ch = H / 26; for (let j = 0; j < 26; j++) for (let i = 0; i < 6; i++) { const ox = (j % 2) * cw / 2, x0 = i * cw - ox, y0 = j * ch; pane([[x0 + cw / 2, y0], [x0 + cw, y0 + ch / 2], [x0 + cw / 2, y0 + ch], [x0, y0 + ch / 2]], pal[Math.floor(sr() * 3)]); pane([[x0 + cw, y0 + ch / 2], [x0 + cw * 1.5, y0 + ch], [x0 + cw, y0 + ch * 1.5], [x0 + cw / 2, y0 + ch]], pal[Math.floor(sr() * 4)]); }
    for (let k = 0; k < 4; k++) { const cy = H * (0.16 + k * 0.215), r = W * 0.33, ph = k / 3; x.fillStyle = pal[5]; x.beginPath(); x.arc(W / 2, cy, r, 0, 6.3); x.fill(); x.fillStyle = pal[4]; x.beginPath(); x.arc(W / 2, cy, r * 0.62, 0, 6.3); x.fill(); x.fillStyle = '#101018'; x.beginPath(); x.arc(W / 2 + (1 - ph) * r * 0.95, cy, r * 0.6, 0, 6.3); x.fill();
      x.strokeStyle = '#08080a'; x.lineWidth = 5; x.beginPath(); x.arc(W / 2, cy, r, 0, 6.3); x.stroke(); x.lineWidth = 3; for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283; x.beginPath(); x.moveTo(W / 2 + Math.sin(a) * r * 0.62, cy + Math.cos(a) * r * 0.62); x.lineTo(W / 2 + Math.sin(a) * r, cy + Math.cos(a) * r); x.stroke(); } }
    x.strokeStyle = '#060608'; x.lineWidth = 9; x.strokeRect(0, 0, W, H); x.lineWidth = 6; x.beginPath(); x.moveTo(W / 2, 0); x.lineTo(W / 2, H); x.stroke();
  } else {
    const C = W / 2; for (let ring = 0; ring < 5; ring++) { const r0 = C * (0.16 + ring * 0.168), r1 = r0 + C * 0.168, n = 12 * (ring < 2 ? 1 : 2); for (let k = 0; k < n; k++) { const a0 = k / n * 6.283, a1 = (k + 1) / n * 6.283, am = (a0 + a1) / 2; pane([[C + Math.sin(a0) * r0, C + Math.cos(a0) * r0], [C + Math.sin(am) * r1, C + Math.cos(am) * r1], [C + Math.sin(a1) * r0, C + Math.cos(a1) * r0]], pal[(k + ring) % 4]); pane([[C + Math.sin(am) * r1, C + Math.cos(am) * r1], [C + Math.sin(a1) * r0, C + Math.cos(a1) * r0], [C + Math.sin(a1 + (a1 - a0) / 2) * r1, C + Math.cos(a1 + (a1 - a0) / 2) * r1]], pal[(k * 2 + ring) % 6 === 4 ? 4 : (k + ring + 2) % 4]); } }
    x.fillStyle = pal[5]; x.beginPath(); x.arc(C, C, C * 0.16, 0, 6.3); x.fill(); x.fillStyle = '#101018'; x.beginPath(); x.arc(C + C * 0.06, C, C * 0.12, 0, 6.3); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildCathedral(scene, tex, Q, fire, smoke, props) {
  const W = { braziers: [], t: 0, water: true };
  const setup = (t, srgb) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  setup(tex.floorN); setup(tex.wallD, true); setup(tex.wallN); setup(tex.wallA); setup(tex.blockD, true); setup(tex.blockN); setup(tex.blockA);
  // pale limestone: the same scanned masonry, bleached
  const ivT = ivoryTex(), obT = obsidianTex(), grain = tex.wallN.clone(); grain.repeat.set(2, 2); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.needsUpdate = true;
  const flow = tex.floorN.clone(); flow.repeat.set(0.35, 0.35); flow.wrapS = flow.wrapT = THREE.RepeatWrapping; flow.needsUpdate = true;
  // ivory: soft polish - a broad, warm highlight under a thin lacquer of handling;  obsidian: a black mirror with the faint ripple of fractured glass
  const ivory = (col, rough) => new THREE.MeshPhysicalMaterial({ map: ivT, normalMap: grain, normalScale: new THREE.Vector2(0.12, 0.12), color: col, roughness: rough, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.35, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color(1, 0.9, 0.7), envMapIntensity: 0.7 });
  const obsidian = () => new THREE.MeshPhysicalMaterial({ map: obT, normalMap: flow, normalScale: new THREE.Vector2(0.1, 0.1), color: 0xffffff, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, reflectivity: 0.9, envMapIntensity: 2.2 });
  const wallMat = ivory(0xdcd4c2, 0.5), trimMat = ivory(0xf0e8d6, 0.36), pierMat = obsidian();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x14130f, roughness: 0.5, metalness: 0.95 }), goldMat = new THREE.MeshStandardMaterial({ color: 0xc8a04a, roughness: 0.3, metalness: 1, envMapIntensity: 1.6 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0x9a8c7c, roughness: 0.75 }), marbleMat = pierMat;
  const add = (geo, mat, x, y, z, ry = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, ry = 0, shadow = true, s = 4) => add(scaleBoxUV(new THREE.BoxGeometry(w, h, d), w, h, d, s), mat, x, y, z, ry, shadow);
  const PX = 23, WX = 32, ZE = 36, FW = 2 * WX + 4, FD = 2 * ZE + 6, PH_ = 25, TOP = 1.2 + PH_ + 1.5;

  // ---------- floor: chequered marble under water ----------
  const fm = marbleFloor(); fm.repeat.set(FW / 6, FD / 6);
  const fn = tex.floorN.clone(); fn.repeat.set(FW / 9, FD / 9); fn.wrapS = fn.wrapT = THREE.RepeatWrapping; fn.needsUpdate = true;
  const floorMat = new THREE.MeshStandardMaterial({ map: fm, normalMap: fn, normalScale: new THREE.Vector2(0.08, 0.08), roughness: 0.42, metalness: 0, color: 0xb2aea6, envMapIntensity: 0.45 }); /* wet stone, not a mirror: the glare off it was hiding the fight */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, FD).rotateX(-Math.PI / 2), floorMat); floor.receiveShadow = true; scene.add(floor);
  if (Q.reflect) {
    const mirror = new Reflector(new THREE.PlaneGeometry(FW, FD), { textureWidth: Q.reflect, textureHeight: Q.reflect, color: 0xd4dcea, shader: WaterShader, multisample: 0, clipBias: 0.003 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0.05; mirror.material.transparent = true; mirror.material.depthWrite = false; mirror.renderOrder = 1;
    mirror.material.uniforms.tNormal.value = tex.floorN; scene.add(mirror); W.mirror = mirror;
  } else { floorMat.roughness = 0.3; floorMat.envMapIntensity = 0.6; }
  let ripI = 0; const rips = Array.from({ length: NR }, () => ({ age: 9 }));
  W.ripple = (x, z, s = 1) => { if (!W.mirror) return; ripI = (ripI + 1) % NR; rips[ripI].age = 0; W.mirror.material.uniforms.uRip.value[ripI].set(x, z, 0, s); };

  // ---------- sky and moon, seen through the fallen vault ----------
  const skyC = document.createElement('canvas'); skyC.width = 1024; skyC.height = 512;
  { const x = skyC.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#2a3a60'); g.addColorStop(0.42, '#1f2c4a'); g.addColorStop(0.5, '#141c2e'); g.addColorStop(1, '#080b12'); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 1100; i++) { const b = Math.random(); x.fillStyle = 'rgba(225,235,255,' + (0.2 + b * b * 0.8) + ')'; const s = b > 0.97 ? 1.8 : 1; x.fillRect(Math.random() * 1024, Math.random() * 250, s, s); }
    for (let i = 0; i < 34; i++) { const px = Math.random() * 1024, py = 90 + Math.random() * 150, r = 60 + Math.random() * 150, gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(120,140,190,0.2)'); gr.addColorStop(1, 'rgba(120,140,190,0)'); x.fillStyle = gr; x.fillRect(px - r, py - r, r * 2, r * 2); } }
  const skyT = new THREE.CanvasTexture(skyC); skyT.colorSpace = THREE.SRGBColorSpace;
  const skyMat = new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(330, 32, 16), skyMat); sky.renderOrder = -5; scene.add(sky);
  const moonDir = new THREE.Vector3(-20, 34, -16).normalize();
  const mBright = new THREE.Mesh(new THREE.CircleGeometry(15, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })), mDark = new THREE.Mesh(new THREE.CircleGeometry(15, 48), new THREE.MeshBasicMaterial({ color: 0x05070c, fog: false }));
  const mHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: 0x8fa8e0, transparent: true, opacity: 0.5, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); mHalo.scale.setScalar(130);
  const moonG = new THREE.Group(); moonG.position.copy(moonDir).multiplyScalar(290); moonG.lookAt(0, 0, 0); mDark.position.z = 1; mHalo.position.z = -1; moonG.add(mHalo, mBright, mDark); scene.add(moonG);

  // ---------- nave arcade: clustered piers, pointed arches, a gallery, and the tall windows above ----------
  const pierZ = [-30, -20, -10, 0, 10, 20, 30], broken = new Set(['1,4']);
  const lancet = (w, h, peak, ox = 0, oy = 0) => { const s = new THREE.Shape(); s.moveTo(ox - w, oy); s.lineTo(ox - w, oy + h); s.quadraticCurveTo(ox - w, oy + h + peak * 0.7, ox, oy + h + peak); s.quadraticCurveTo(ox + w, oy + h + peak * 0.7, ox + w, oy + h); s.lineTo(ox + w, oy); s.lineTo(ox - w, oy); return s; };
  const holeOf = (sh) => { const p = new THREE.Path(), l = sh.getPoints(10); p.moveTo(l[0].x, l[0].y); for (const q of l.slice(1)) p.lineTo(q.x, q.y); return p; };
  for (const sd of [-1, 1]) pierZ.forEach((z, i) => {
    const x = sd * PX, br = broken.has(sd + ',' + i), h = br ? 6 : PH_;
    box(3.8, 0.7, 3.8, trimMat, x, 0.35, z, 0, true, 3); add(new THREE.CylinderGeometry(1.5, 1.8, 0.5, 8), trimMat, x, 0.95, z, Math.PI / 8);
    add(scaleUV(new THREE.CylinderGeometry(1.0, 1.08, h, 16, 1), 4, h / 2.4), pierMat, x, 1.2 + h / 2, z);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = k % 2 ? 0.2 : 0.3; add(scaleUV(new THREE.CylinderGeometry(r, r * 1.05, h, 8, 1), 1, h / 2.4), pierMat, x + Math.sin(a) * 1.06, 1.2 + h / 2, z + Math.cos(a) * 1.06, 0, false); }
    for (const yy of [5.2, 11.5, 18]) if (yy < h) add(new THREE.TorusGeometry(1.34, 0.11, 6, 24).rotateX(Math.PI / 2), trimMat, x, 1.2 + yy, z, 0, false);
    if (!br) { add(new THREE.CylinderGeometry(1.85, 1.3, 1.0, 8), trimMat, x, 1.2 + h + 0.5, z, Math.PI / 8); box(3.6, 0.5, 3.6, trimMat, x, 1.2 + h + 1.25, z, 0, true, 3); add(new THREE.TorusGeometry(1.36, 0.07, 6, 24).rotateX(Math.PI / 2), goldMat, x, 1.2 + h - 0.05, z, 0, false); }
    else { const pc = add(scaleUV(new THREE.CylinderGeometry(1.0, 1.04, 7, 14, 1), 4, 2.6), pierMat, x + 4.2, 0.8, z + 1.2, 0.5); pc.rotation.z = Math.PI / 2 + 0.06; }
  });
  const GH = 17; // height of the wall above the arcade (gallery + clerestory)
  for (const sd of [-1, 1]) for (let i = 0; i < pierZ.length - 1; i++) {
    if (broken.has(sd + ',' + i) || broken.has(sd + ',' + (i + 1))) continue;
    const z0 = pierZ[i], z1 = pierZ[i + 1], bay = z1 - z0, w = bay / 2, s = new THREE.Shape(), top = GH - ((i * 3 + (sd > 0 ? 2 : 0)) % 4) * 0.9;
    s.moveTo(-w, 0); s.lineTo(-w, top); s.lineTo(w, top); s.lineTo(w, 0); s.lineTo(w - 1.2, 0); s.quadraticCurveTo(w - 1.2, 4.4, 0, 5.6); s.quadraticCurveTo(-w + 1.2, 4.4, -w + 1.2, 0); s.lineTo(-w, 0);
    s.holes.push(holeOf(lancet(1.5, 5.4, 2.6, 0, 7.6))); // clerestory light
    for (const ox of [-3.0, 3.0]) s.holes.push(holeOf(lancet(0.6, 3.0, 1.2, ox, 8.2)));
    add(scaleUV(new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: false, curveSegments: 12 }), 0.22, 0.22), wallMat, sd * PX + 0.75, TOP, (z0 + z1) / 2, Math.PI / 2);
    box(0.5, 0.3, bay, trimMat, sd * (PX - 0.95), TOP + 6.6, (z0 + z1) / 2, 0, false); // string course under the windows
  }
  // ---------- aisle walls: tall lancets filled with coloured glass ----------
  const glassMats = [], pools = [];
  for (const sd of [-1, 1]) for (let i = 0; i < pierZ.length - 1; i++) {
    const zc = (pierZ[i] + pierZ[i + 1]) / 2, bw = pierZ[i + 1] - pierZ[i], gone = (sd === 1 && i === 4), H = gone ? 4.5 : 28;
    const s = new THREE.Shape(); s.moveTo(-bw / 2, 0); s.lineTo(-bw / 2, H); s.lineTo(bw / 2, H); s.lineTo(bw / 2, 0); s.lineTo(-bw / 2, 0);
    if (!gone) s.holes.push(holeOf(lancet(2.0, 15, 4, 0, 4)));
    add(scaleUV(new THREE.ExtrudeGeometry(s, { depth: 1.4, bevelEnabled: false, curveSegments: 12 }), 0.22, 0.22), wallMat, sd * WX + 0.7, 0, zc, Math.PI / 2, true);
    box(1.7, H * 0.8, 2.4, trimMat, sd * (WX - 1.3), H * 0.4, pierZ[i], 0, true); // buttress pier between the bays
    if (gone) continue;
    const pi = (i + (sd > 0 ? 2 : 0)) % 4, gm = new THREE.MeshBasicMaterial({ map: glassTexture(pi), fog: false, side: THREE.DoubleSide }), gg = new THREE.ShapeGeometry(lancet(2.0, 15, 4), 12), uv = gg.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 4 + 0.5, uv.getY(k) / 19);
    add(gg, gm, sd * WX, 4, zc, Math.PI / 2, false); gm.userData.k = sd < 0 ? 1.25 : 0.7; glassMats.push(gm); // the moon stands behind the north side
    for (const yy of [8, 12, 16]) add(new THREE.BoxGeometry(0.12, 0.12, 4), ironMat, sd * WX, yy, zc, 0, false);
    // the colour it throws on the water
    const col = new THREE.Color(PALETTES[pi][sd < 0 ? 1 : 0]), pm = new THREE.MeshBasicMaterial({ map: softTexture(), color: col, transparent: true, opacity: sd < 0 ? 0.3 : 0.12, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(7, 15).rotateX(-Math.PI / 2), pm); pl.position.set(sd * (WX - 9.5), 0.07, zc + 2.5); pl.rotation.y = sd * 0.5; pl.renderOrder = 3; scene.add(pl); pools.push(pm); pm.userData.o = pm.opacity;
  }
  // slanting beams from the north windows
  const beamMat = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(0xa9c0ff) }, uI: { value: 0.1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uI; varying vec2 vU; void main(){ float e=smoothstep(0.0,0.3,vU.x)*smoothstep(1.0,0.7,vU.x); float h=smoothstep(0.0,0.15,vU.y)*(0.25+0.75*vU.y); gl_FragColor=vec4(uColor,e*h*uI); }` });
  for (let i = 0; i < pierZ.length - 1; i++) { const zc = (pierZ[i] + pierZ[i + 1]) / 2, from = new THREE.Vector3(-WX + 0.5, 17, zc), to = new THREE.Vector3(-WX + 17, 0, zc + 4.5), len = from.distanceTo(to);
    for (const tw of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(3.8, len), beamMat); b.position.copy(from).add(to).multiplyScalar(0.5); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize()); b.rotateY(tw); b.renderOrder = 7; scene.add(b); } }

  // ---------- east end: apse wall, the rose, the altar and the great ring above it ----------
  const RY = 32, RR = 9.5;
  { const s = new THREE.Shape(), w = WX + 1; s.moveTo(-w, 0); s.lineTo(-w, 46); s.lineTo(-w * 0.5, 54); s.lineTo(0, 64); s.lineTo(w * 0.5, 54); s.lineTo(w, 46); s.lineTo(w, 0); s.lineTo(-w, 0);
    const hole = new THREE.Path(); hole.absarc(0, RY, RR, 0, Math.PI * 2, true); s.holes.push(hole);
    for (const ox of [-21, -15.5, 15.5, 21]) s.holes.push(holeOf(lancet(1.7, 15, 3.6, ox, 5)));
    add(scaleUV(new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: false, curveSegments: 40 }), 0.2, 0.2), wallMat, 0, 0, -ZE - 2.2, 0, true); }
  const roseMat = new THREE.MeshBasicMaterial({ map: glassTexture(0, true), fog: false }); roseMat.userData.k = 1.15; glassMats.push(roseMat);
  add(new THREE.CircleGeometry(RR + 0.1, 64), roseMat, 0, RY, -ZE - 1.6, 0, false);
  for (const ox of [-21, -15.5, 15.5, 21]) { const gm = new THREE.MeshBasicMaterial({ map: glassTexture(Math.abs(ox) > 18 ? 2 : 3), fog: false }), gg = new THREE.ShapeGeometry(lancet(1.7, 15, 3.6), 12), uv = gg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 3.4 + 0.5, uv.getY(k) / 18.6); gm.userData.k = 1; glassMats.push(gm); add(gg, gm, ox, 5, -ZE - 1.6, 0, false); }
  { const tr = new THREE.Group(); tr.position.set(0, RY, -ZE - 0.3); scene.add(tr); const ring = (r, t) => tr.add(new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 64), trimMat));
    ring(RR, 0.5); ring(RR * 0.66, 0.16); ring(RR * 0.33, 0.14);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(0.16, RR * 0.84, 0.3), trimMat); sp.position.set(Math.sin(a) * RR * 0.58, Math.cos(a) * RR * 0.58, 0); sp.rotation.z = -a; tr.add(sp); } }
  for (let i = 0; i < 4; i++) { const w = 30 - i * 3.4, dp = 10.5 - i * 1.7; box(w, 0.32, dp, marbleMat, 0, 0.16 + i * 0.32, -ZE + dp / 2 + 0.2, 0, true, 3); add(new THREE.BoxGeometry(w, 0.04, 0.08), goldMat, 0, 0.33 + i * 0.32, -ZE + dp + 0.16, 0, false); }
  const AY = 1.28; box(7.2, 1.5, 2.4, marbleMat, 0, AY + 0.75, -ZE + 3.0, 0, true, 3); box(7.7, 0.2, 2.8, marbleMat, 0, AY + 1.6, -ZE + 3.0, 0, true, 3);
  for (let k = -3; k <= 3; k++) add(new THREE.BoxGeometry(0.08, 1.2, 0.05), goldMat, k * 1.0, AY + 0.75, -ZE + 4.22, 0, false);
  // reredos: three gilded arches behind the altar
  for (const [ox, hh] of [[-7.2, 7.5], [-3.6, 10.5], [0, 14], [3.6, 10.5], [7.2, 7.5]]) { const s = lancet(1.5, hh, 2.4); s.holes.push(holeOf(lancet(1.15, hh - 0.4, 2.0, 0, 0.5))); add(new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 12 }), goldMat, ox, AY, -ZE + 0.7, 0, true); add(new THREE.ShapeGeometry(lancet(1.15, hh - 0.4, 2.0), 12), new THREE.MeshStandardMaterial({ color: 0x16223c, roughness: 0.6, metalness: 0.2 }), ox, AY + 0.5, -ZE + 0.95, 0, false); }
  // the eclipse ring: a great gilded hoop hanging in front of the rose
  { const g = new THREE.Group(); g.position.set(0, 21.5, -ZE + 3.4); g.scale.setScalar(1.7); scene.add(g); W.altarRing = g; g.userData.home = g.position.clone(); g.userData.s = 1.7; g.add(new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.13, 10, 64), goldMat), new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.04, 6, 64), goldMat));
    for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, c = new THREE.Mesh(new THREE.ConeGeometry(0.05, k % 2 ? 0.5 : 1.0, 5), goldMat); c.position.set(Math.sin(a) * (2.75 + (k % 2 ? 0.25 : 0.5)), Math.cos(a) * (2.75 + (k % 2 ? 0.25 : 0.5)), 0); c.rotation.z = -a; g.add(c); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); for (const ox of [-2.2, 2.2]) add(new THREE.CylinderGeometry(0.04, 0.04, 26, 5), ironMat, ox * 1.7, 38.5, -ZE + 3.4, 0, false); }
  // west end
  { const s = new THREE.Shape(), w = WX + 1; s.moveTo(-w, 0); s.lineTo(-w, 34); s.lineTo(-w * 0.4, 42); s.lineTo(-5, 37); s.lineTo(3, 47); s.lineTo(w * 0.5, 39); s.lineTo(w, 31); s.lineTo(w, 0); s.lineTo(-w, 0);
    s.holes.push(holeOf(lancet(4.2, 12, 5.5)));
    add(scaleUV(new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: false, curveSegments: 12 }), 0.2, 0.2), wallMat, 0, 0, ZE, 0, true);
    add(new THREE.PlaneGeometry(10, 19), new THREE.MeshBasicMaterial({ color: 0x0a1220, fog: false }), 0, 9.5, ZE + 2.6, Math.PI, false); }
  // ---------- the vault: whole over the choir, ribs only over the fighting floor, open sky beyond ----------
  const SPAN = PX * 2 - 1.4, RISE = 13, VY = TOP + GH - 0.5;
  const archBand = (th, half) => { const w = SPAN / 2, s = new THREE.Shape(); s.moveTo(-w, 0); s.quadraticCurveTo(-w * 0.86, RISE * 0.78, 0, RISE); if (!half) { s.quadraticCurveTo(w * 0.86, RISE * 0.78, w, 0); s.lineTo(w - th, 0); s.quadraticCurveTo(w * 0.86 - th, RISE * 0.78 - th, 0, RISE - th * 1.25); } else s.lineTo(0.4, RISE - th * 1.6); s.quadraticCurveTo(-w * 0.86 + th, RISE * 0.78 - th, -w + th, 0); s.lineTo(-w, 0); return s; };
  add(scaleUV(new THREE.ExtrudeGeometry(archBand(0.5, 0), { depth: 16, bevelEnabled: false, curveSegments: 20 }), 0.2, 0.2), wallMat, 0, VY, -ZE, 0, true); // stone webbing over the choir
  const rib = (z, half) => { const m = add(scaleUV(new THREE.ExtrudeGeometry(archBand(1.2, half), { depth: 1.3, bevelEnabled: false, curveSegments: 18 }), 0.25, 0.25), trimMat, 0, VY - 0.4, z - 0.65, 0, true); if (half < 0) m.scale.x = -1; };
  rib(-30, 0); rib(-20, 0); rib(-10, 0); rib(0, 0); rib(10, 1); rib(20, -1); rib(30, 0);
  for (const sd of [-1, 1]) box(1.6, 1.0, 2 * ZE, trimMat, sd * (PX - 0.2), VY - 0.3, 0, 0, false); // wall plate the ribs spring from

  // what is outside: towers and flying buttresses against the sky, so the nave reads as one part of something far larger
  { const far = new THREE.MeshStandardMaterial({ color: 0x2c3040, roughness: 0.6 });
    for (const [x, z, h, r] of [[-52, -58, 86, 7], [48, -62, 104, 8], [0, -80, 128, 10], [-72, 6, 70, 6], [74, -14, 78, 6.5], [-62, 54, 62, 6], [60, 62, 66, 6]]) { add(new THREE.CylinderGeometry(r * 0.8, r, h * 0.62, 8), far, x, h * 0.31, z, 0, false); add(new THREE.ConeGeometry(r * 0.86, h * 0.38, 8), far, x, h * 0.81, z, 0, false); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; add(new THREE.ConeGeometry(r * 0.2, h * 0.16, 5), far, x + Math.sin(a) * r * 0.85, h * 0.68, z + Math.cos(a) * r * 0.85, 0, false); } }
    for (const sd of [-1, 1]) for (const z of pierZ) { const m = box(1.4, 1.4, 17, far, sd * (WX + 8), 33, z, Math.PI / 2, false); m.rotation.z = -sd * 0.7; box(2.2, 42, 2.6, far, sd * (WX + 14.5), 21, z, 0, false); add(new THREE.ConeGeometry(1.5, 7, 4), far, sd * (WX + 14.5), 45.5, z, Math.PI / 4, false); } }
  // ---------- chandeliers: iron hoops of candles on long chains ----------
  W.candles = []; W.flames = []; W.candleLit = 1; W.seat = { y: 0, z: -24, front: -23, plinth: 0 };
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.7 }), flameMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); flameMat.color.setRGB(5, 2.8, 1.0);
  const chandelier = (x, y, z, r, lit) => { const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
    g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 8, 40).rotateX(Math.PI / 2), ironMat), new THREE.Mesh(new THREE.TorusGeometry(r * 0.55, 0.05, 6, 32).rotateX(Math.PI / 2), ironMat));
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, r * 2), ironMat); bar.rotation.y = a; g.add(bar); }
    const n = 14; for (let k = 0; k < n; k++) { const a = k / n * 6.283, c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), waxMat); c.position.set(Math.sin(a) * r, 0.26, Math.cos(a) * r); g.add(c); if (lit) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), flameMat); f.scale.y = 1.9; f.position.set(Math.sin(a) * r, 0.56, Math.cos(a) * r); g.add(f); W.flames.push(f); } }
    return g; };
  for (const z of [-22, 0, 22]) { chandelier(0, 17.5, z, 3.4, true); for (let k = 0; k < 3; k++) { const a = k * 2.094; add(new THREE.CylinderGeometry(0.03, 0.03, VY + RISE - 18, 5), ironMat, Math.sin(a) * 1.7, 17.5 + (VY + RISE - 18) / 2, z + Math.cos(a) * 1.7, 0, false); }
    const cl = new THREE.PointLight(0xffc880, 90, 44, 1.7); cl.position.set(0, 16.4, z); scene.add(cl); W.candles.push(cl); }
  { const g = chandelier(PX - 5.5, 0.5, 24, 2.4, false); g.rotation.set(0.5, 0.3, 0.18); } // one has come down
  // ---------- votive candles standing in the water ----------
  { const N = Math.round(170 * (0.5 + 0.5 * Q.parts)), wax = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.05, 1, 6), waxMat, N), fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 6), flameMat, N), o = new THREE.Object3D();
    const spots = []; for (const sd of [-1, 1]) for (const z of pierZ) spots.push([sd * (PX - 2.4), z, 1.6]); spots.push([-6, -ZE + 11.5, 3], [6, -ZE + 11.5, 3], [0, -ZE + 12, 2.5], [-12, 21, 2], [11, 22.5, 2]);
    for (let i = 0; i < N; i++) { const s = spots[i % spots.length], a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * s[2], h = rnd(0.12, 0.5), x = s[0] + Math.sin(a) * r, z = s[1] + Math.cos(a) * r;
      o.position.set(x, h / 2, z); o.scale.set(1, h, 1); o.updateMatrix(); wax.setMatrixAt(i, o.matrix); o.position.y = h + 0.07; o.scale.set(1, 1.9, 1); o.updateMatrix(); fl.setMatrixAt(i, o.matrix); }
    wax.receiveShadow = true; scene.add(wax, fl); W.votive = fl; }
  // ---------- pews: the back of the nave is still full of them; the side aisles hold the wreckage ----------
  const pew = (x, z, ry, tilt = 0, w = 7) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.set(tilt, ry, tilt * 0.6); scene.add(g);
    const b = (ww, h, d, px, py, pz) => { const m = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(ww, h, d), ww, h, d, 1.5), woodMat); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; g.add(m); };
    b(w, 0.09, 0.62, 0, 0.62, 0); b(w, 0.95, 0.08, 0, 1.08, -0.3); b(w, 0.12, 0.12, 0, 1.58, -0.3); for (const e of [-1, 0, 1]) { b(0.09, e ? 1.5 : 0.6, 0.72, e * (w / 2 - 0.05), e ? 0.75 : 0.3, 0); } };
  for (let r = 0; r < 6; r++) for (const sd of [-1, 1]) { const z = 22.5 + r * 2.15; if (r === 2 && sd === 1) pew(sd * 6.4, z + 0.4, Math.PI + 0.35, 0.5); else pew(sd * 5.3, z, Math.PI + rnd(-0.04, 0.04)); }
  for (const sd of [-1, 1]) for (let k = 0; k < 5; k++) { const z = -24 + k * 11 + srr(-2, 2); if (sd === 1 && k === 3) continue; pew(sd * (PX + 4.6 + srr(-0.6, 0.6)), z, sd * Math.PI / 2 + srr(-0.5, 0.5), k % 2 ? srr(0.3, 1.3) : 0, 4.4); }

  // ---------- the moon stelae: two needles of black glass either side of the altar, each inlaid with the moon in all its phases ----------
  for (const sd of [-1, 1]) { const x = sd * 15.5, z = -ZE + 7.5, H = 21;
    box(4.8, 1.2, 4.8, trimMat, x, 0.6, z, 0, true, 3); box(3.7, 0.5, 3.7, pierMat, x, 1.45, z, 0, true, 3);
    add(new THREE.CylinderGeometry(0.78, 1.45, H, 4, 1), pierMat, x, 1.7 + H / 2, z, Math.PI / 4); add(new THREE.ConeGeometry(0.82, 2.2, 4), goldMat, x, 1.7 + H + 1.1, z, Math.PI / 4);
    for (let k = 0; k < 7; k++) { const y = 4.2 + k * 2.5, r = 1.45 - (y - 1.7) / H * 0.67, zz = z + r * 0.7071 + 0.012, ph = k / 6, dsc = 0.36 + 0.14 * (1 - k / 6);
      add(new THREE.CircleGeometry(dsc, 32), trimMat, x, y, zz, 0, false); const sh = add(new THREE.CircleGeometry(dsc * 0.97, 32), pierMat, x + (ph - 0.5) * dsc * 2.6, y, zz + 0.008, 0, false); sh.visible = k !== 0 && k !== 6; add(new THREE.TorusGeometry(dsc + 0.045, 0.03, 6, 32), goldMat, x, y, zz + 0.012, 0, false); }
    for (const yy of [2.4, 1.7 + H - 0.2]) { const r = 1.45 - (yy - 1.7) / H * 0.67; add(new THREE.TorusGeometry(r * 1.02, 0.06, 4, 4).rotateX(Math.PI / 2), goldMat, x, yy, z, Math.PI / 4, false); } }
  // ---------- what has fallen: blocks of ivory facing and shards of the black glass ----------
  for (const [hx, hz] of [[PX + 2.5, 14], [PX + 4, 10.5], [PX - 0.5, 17.5], [PX + 5.5, 16], [-PX - 4, -4], [PX + 1, 21], [16, 28.5], [-26, 30]]) for (let k = 0; k < 5; k++) { const sc2 = rnd(0.5, 1.6), m = k % 2 === 0 ? box(sc2 * 1.5, sc2 * 0.8, sc2, trimMat, hx + rnd(-1.6, 1.6), sc2 * 0.3, hz + rnd(-1.6, 1.6), rnd(0, 3), true, 2) : add(new THREE.TetrahedronGeometry(sc2 * 0.9), pierMat, hx + rnd(-1.6, 1.6), sc2 * 0.25, hz + rnd(-1.6, 1.6), rnd(0, 3)); m.rotation.x = rnd(-0.5, 0.5); m.rotation.z = rnd(-0.4, 0.4); }

  // ---------- lights ----------
  const hemi = W.hemi = new THREE.HemisphereLight(0x8ea6dc, 0x3a3630, 0.8); scene.add(hemi);
  const moon = W.moon = new THREE.DirectionalLight(0xcfe0ff, 3.2); moon.position.copy(moonDir).multiplyScalar(60); moon.castShadow = true;
  moon.shadow.mapSize.set(Q.shadow, Q.shadow); const sc = moon.shadow.camera; sc.left = -27; sc.right = 27; sc.top = 27; sc.bottom = -27; sc.near = 10; sc.far = 120; moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.05; moon.shadow.radius = 4; scene.add(moon);
  const fill = W.fill = new THREE.DirectionalLight(0x9fb4e6, 0.7); fill.position.set(14, 18, 30); scene.add(fill);
  scene.fog = new THREE.FogExp2(0x18223a, 0.0085);

  // ---------- moon-fire urns round the fighting floor (they answer to the same calls as the king's braziers) ----------
  const bowl = new THREE.LatheGeometry([new THREE.Vector2(0.05, 0), new THREE.Vector2(0.42, 0.12), new THREE.Vector2(0.62, 0.42), new THREE.Vector2(0.66, 0.52), new THREE.Vector2(0.55, 0.52)], 18);
  const coalMat = W.coalMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 8, x = Math.sin(a) * 19.9, z = Math.cos(a) * 19.9;
    add(new THREE.CylinderGeometry(0.62, 0.72, 0.3, 8), marbleMat, x, 0.15, z); add(new THREE.CylinderGeometry(0.3, 0.42, 1.35, 8), marbleMat, x, 0.95, z); add(new THREE.TorusGeometry(0.36, 0.05, 6, 16).rotateX(Math.PI / 2), goldMat, x, 1.55, z, 0, false); add(bowl, goldMat, x, 1.62, z);
    const coal = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14).rotateX(-Math.PI / 2), coalMat); coal.position.set(x, 2.09, z); scene.add(coal);
    let light = null; if (i % (8 / Q.lights) === 0) { light = new THREE.PointLight(0x9fc0ff, 60, 26, 1.8); light.position.set(x, 2.9, z); scene.add(light); }
    W.braziers.push({ x, z, light, seed: Math.random() * 10, lit: 1 });
  }
  const ft = softTexture(); W.fogCards = [];
  for (let i = 0; i < Q.fogCards; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, color: 0x334466, opacity: rnd(0.03, 0.06), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    const s = rnd(9, 17), a = rnd(0, 6.283), r = rnd(3, 24); m.scale.set(s * 1.8, s * 0.24, 1); m.position.set(Math.sin(a) * r, s * 0.09 + 0.15, Math.cos(a) * r); m.renderOrder = 8; scene.add(m); W.fogCards.push({ m, a, r, sp: rnd(-0.03, 0.03), y: m.position.y, ph: rnd(0, 6) });
  }

  // ---------- moods follow her three forms: how much of the moon is covered, and what colour is left ----------
  const MOODS = {
    1: { fog: 0x18223a, moon: 0xcfe0ff, moonI: 2.5, hemi: 0x8ea6dc, hemiI: 0.62, fire: [1.1, 1.9, 3.6], light: 0x9fc0ff, card: 0x3a4c78, dens: 0.0085, sky: [1.0, 1.0, 1.0], glass: 1.0, ecx: 1.3, ecs: 1.0, refl: 0.42 },
    2: { fog: 0x241c10, moon: 0xffdca0, moonI: 2.1, hemi: 0xb09a6a, hemiI: 0.52, fire: [3.4, 2.1, 0.6], light: 0xffb450, card: 0x6a5226, dens: 0.01, sky: [0.8, 0.66, 0.5], glass: 0.95, ecx: 0.0, ecs: 0.84, refl: 0.26 },
    3: { fog: 0x0a0c1a, moon: 0xc0b4ff, moonI: 1.9, hemi: 0x5a5c92, hemiI: 0.42, fire: [1.3, 1.1, 3.0], light: 0x8a78ff, card: 0x1e1c40, dens: 0.0105, sky: [0.42, 0.38, 0.66], glass: 0.6, ecx: 0.0, ecs: 1.02, refl: 0.45 }
  };
  const keys = ['fog', 'moon', 'hemi', 'light', 'card'], nums = ['moonI', 'dens', 'ecx', 'ecs', 'hemiI', 'glass', 'refl'];
  const cur = { fog: new THREE.Color(), moon: new THREE.Color(), hemi: new THREE.Color(), light: new THREE.Color(), card: new THREE.Color(), fire: [0, 0, 0], sky: [0, 0, 0], moonI: 0, dens: 0, ecx: 0, ecs: 1, hemiI: 0.8, glass: 1, refl: 0.42 };
  const tgt = { fog: new THREE.Color(), moon: new THREE.Color(), hemi: new THREE.Color(), light: new THREE.Color(), card: new THREE.Color() };
  let mood = MOODS[1];
  W.setMood = (p, instant) => { mood = MOODS[p]; for (const k of keys) tgt[k].setHex(mood[k]); if (instant) { for (const k of keys) cur[k].copy(tgt[k]); cur.fire = mood.fire.slice(); cur.sky = mood.sky.slice(); for (const n of nums) cur[n] = mood[n]; } };
  W.setMood(1, true); W.flare = 0;
  W.setLitAll = v => { for (const b of W.braziers) b.lit = v; };

  W.update = (dt, quality) => {
    W.t += dt; const k = 1 - Math.exp(-1.2 * dt), ks = 1 - Math.exp(-0.45 * dt); W.fireNow = cur.fire;
    for (const c of keys) cur[c].lerp(tgt[c], k);
    for (let i = 0; i < 3; i++) { cur.fire[i] += (mood.fire[i] - cur.fire[i]) * k; cur.sky[i] += (mood.sky[i] - cur.sky[i]) * k; }
    for (const n of ['moonI', 'dens', 'hemiI', 'glass', 'refl']) cur[n] += (mood[n] - cur[n]) * k; cur.ecx += (mood.ecx - cur.ecx) * ks; cur.ecs += (mood.ecs - cur.ecs) * ks;
    scene.fog.color.copy(cur.fog); scene.fog.density = cur.dens; if (scene.background && scene.background.isColor) scene.background.copy(cur.fog);
    W.vg = (W.vg || 0) + ((W.vglow || 0) - (W.vg || 0)) * (1 - Math.exp(-0.5 * dt)); const vg = W.vg, dim = W.dim == null ? 1 : W.dim;
    moon.color.copy(cur.moon); moon.intensity = cur.moonI * (1 + 0.3 * vg) * dim; hemi.color.copy(cur.hemi); hemi.intensity = (cur.hemiI + 0.25 * vg) * (0.55 + 0.45 * dim);
    fill.color.copy(cur.moon).lerp(cur.hemi, 0.4); fill.intensity = (0.5 + 0.3 * vg) * (0.5 + 0.5 * dim);
    skyMat.color.setRGB(cur.sky[0] * (1 + 0.6 * vg), cur.sky[1] * (1 + 0.6 * vg), cur.sky[2] * (1 + 0.6 * vg));
    { const gk = cur.glass * (0.55 + 0.45 * dim) * (1 + 0.3 * vg), mc = cur.moon; for (const gm of glassMats) { const v = gk * gm.userData.k; gm.color.setRGB(v * (0.6 + 0.4 * mc.r), v * (0.6 + 0.4 * mc.g), v * (0.6 + 0.4 * mc.b)); } for (const pm of pools) pm.opacity = pm.userData.o * cur.glass * dim; }
    beamMat.uniforms.uColor.value.copy(cur.moon); beamMat.uniforms.uI.value = (0.085 + 0.01 * Math.sin(W.t * 0.7)) * (1 + vg) * dim;
    { const ex = cur.ecx + vg * 2.4; mDark.position.x = ex * 15; mDark.scale.setScalar(cur.ecs); mBright.material.color.setRGB(cur.moon.r * 2.6, cur.moon.g * 2.6, cur.moon.b * 2.6); mHalo.material.color.copy(cur.moon); mHalo.material.opacity = 0.42 + 0.2 * vg; }
    if (W.mirror) { const u = W.mirror.material.uniforms; u.uFog.value = cur.dens; W.inkS = (W.inkS || 0) + ((W.ink || 0) - (W.inkS || 0)) * (1 - Math.exp(-1.5 * dt)); const ik = (1 - 0.72 * W.inkS) * cur.refl; u.color.value.setRGB(0.83 * (0.5 + 0.5 * cur.moon.r) * ik, 0.86 * (0.35 + 0.65 * cur.moon.g) * ik, 0.92 * (0.3 + 0.7 * cur.moon.b) * ik); u.uTime.value = W.t; for (let i = 0; i < NR; i++) { const r = rips[i]; r.age += dt; const v = u.uRip.value[i]; v.z = r.age; if (r.age > 4.5) v.w = 0; } }
    { const lv = Math.max(0.03, W.braziers.reduce((a, b) => a + b.lit, 0) / W.braziers.length); coalMat.color.setRGB(cur.fire[0] * 1.1 * lv, cur.fire[1] * 1.1 * lv, cur.fire[2] * 1.1 * lv); }
    W.flare = Math.max(0, W.flare - dt * 0.6);
    const f = cur.fire, fl = 1 + W.flare * 2.5;
    for (let i = 0; i < W.candles.length; i++) W.candles[i].intensity = 90 * W.candleLit * (0.88 + 0.12 * Math.sin(W.t * 9 + i * 3) * Math.sin(W.t * 5.3 + i));
    for (const fm2 of W.flames) fm2.visible = W.candleLit > 0.05; if (W.votive) W.votive.visible = W.candleLit > 0.05;
    flameMat.color.setRGB(5 * (0.9 + 0.1 * Math.sin(W.t * 13)), 2.8, 1.0);
    for (const b of W.braziers) {
      const fk = 0.8 + 0.2 * Math.sin(W.t * 11 + b.seed) * Math.sin(W.t * 7.3 + b.seed * 2) + Math.random() * 0.06;
      b.pop = Math.max(0, (b.pop || 0) - dt * 1.4);
      if (b.light) { b.light.color.copy(cur.light); b.light.intensity = 46 * fk * fl * b.lit * (1 + 3 * b.pop); }
      if (b.lit < 0.03) continue;
      const n = quality * fl * 50 * dt * b.lit; let c = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
      while (c-- > 0) fire.spawn(b.x + rnd(-0.3, 0.3), 2.1 + rnd(0, 0.15), b.z + rnd(-0.3, 0.3), rnd(-0.2, 0.2), rnd(1.4, 3.0) * fl, rnd(-0.2, 0.2), rnd(0.35, 0.8), rnd(0.3, 0.65), f[0], f[1], f[2], 0.45, 0, 0.6, -0.75);
      if (Math.random() < 5 * dt * fl) fire.spawn(b.x + rnd(-0.2, 0.2), 2.4, b.z + rnd(-0.2, 0.2), rnd(-0.5, 0.5), rnd(1.5, 3.5), rnd(-0.5, 0.5), rnd(1.5, 3.5), rnd(0.035, 0.07), f[0] * 2, f[1] * 2, f[2] * 2, 1, -0.4, 0.3, 0);
    }
    // dust turning in the moonbeams; the odd drip from the vault
    if (Math.random() < 30 * dt * quality) { const u = Math.random(), zc = rnd(-30, 30); fire.spawn(-WX + 1 + 12 * u + rnd(-1, 1), 12 * (1 - u) + rnd(-0.6, 0.6), zc + 3.5 * u, rnd(-0.12, 0.12), rnd(-0.2, 0.05), rnd(-0.12, 0.12), rnd(4, 7), rnd(0.025, 0.05), cur.moon.r * 1.4, cur.moon.g * 1.4, cur.moon.b * 1.4, 0.7, 0, 0, 0); }
    if (Math.random() < 0.55 * dt) { const a = rnd(0, 6.283), r = rnd(2, 21); W.ripple(Math.sin(a) * r, Math.cos(a) * r, rnd(0.25, 0.5)); }
    for (const c of W.fogCards) { c.a += c.sp * dt; c.m.position.set(Math.sin(c.a) * c.r, c.y + Math.sin(W.t * 0.2 + c.ph) * 0.1, Math.cos(c.a) * c.r); c.m.material.color.copy(cur.card); }
  };
  return W;
}
