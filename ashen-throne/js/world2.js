// The drowned cathedral: a roofless gothic nave standing in a hand's depth of still water, a rose window at the
// far end with the moon behind it.  Same interface as world.js so the game does not care which hall it is in.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { softTexture } from './fx.js';

const NR = 12;
// Still water: a planar mirror broken up by two slow drifting swells, plus ring waves spreading from wherever something touched it.
const WaterShader = {
  name: 'ShallowWater',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tNormal: { value: null }, uFog: { value: 0.012 }, uTime: { value: 0 },
    uRip: { value: Array.from({ length: NR }, () => new THREE.Vector4(0, 0, 0, 0)) } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv=textureMatrix*vec4(position,1.0); vW=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform sampler2D tNormal; uniform float uFog,uTime; uniform vec4 uRip[${NR}]; varying vec4 vUv; varying vec3 vW;
    void main(){
      vec2 p=vW.xz;
      vec3 n=texture2D(tNormal,p*0.085+vec2(uTime*0.011,uTime*0.007)).xyz*2.0-1.0;
      vec3 n2=texture2D(tNormal,p*0.23-vec2(uTime*0.017,uTime*0.005)).xyz*2.0-1.0;
      vec2 off=(n.xy+n2.xy*0.6)*0.011; float crest=0.0;
      for(int i=0;i<${NR};i++){ vec4 r=uRip[i]; if(r.w>0.0){ vec2 dv=p-r.xy; float d=length(dv)+0.0001, front=0.25+r.z*2.4;
        float env=r.w*exp(-r.z*1.15)*smoothstep(front+0.35,front-0.05,d)*smoothstep(front-2.6,front-0.5,d);
        float w=sin((d-front)*8.5)*env; off+=dv/d*w*0.045; crest+=max(w,0.0); } }
      vec4 uv=vUv; uv.xy+=off*uv.w;
      vec3 refl=texture2DProj(tDiffuse,uv).rgb;
      vec3 V=cameraPosition-vW; float d=length(V); V/=d;
      float fres=pow(1.0-max(V.y,0.0),2.1);
      float a=mix(0.6,0.98,fres)*exp(-d*d*uFog*uFog*0.5);
      gl_FragColor=vec4(refl*color+crest*color*0.05,a);
    }`
};

function scaleBoxUV(geo, w, h, d, s) {
  const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / s); }
  return geo;
}
function scaleUV(geo, su, sv) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; }

export function buildCathedral(scene, tex, Q, fire, smoke, props) {
  const W = { braziers: [], t: 0, water: true };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const setup = (t, srgb) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  setup(tex.floorD, true); setup(tex.floorN); setup(tex.floorA); setup(tex.wallD, true); setup(tex.wallN); setup(tex.wallA); setup(tex.blockD, true); setup(tex.blockN); setup(tex.blockA);
  tex.floorD.repeat.set(20, 22); tex.floorA.repeat.set(20, 22);
  const floorN = tex.floorN.clone(); floorN.repeat.set(20, 22); floorN.needsUpdate = true;
  // the bed of the pool: dark, slick stone seen through the water
  const floorMat = new THREE.MeshStandardMaterial({ map: tex.floorD, normalMap: floorN, aoMap: tex.floorA, roughnessMap: tex.floorA, roughness: 0.5, metalness: 0.2, color: 0x33353a, normalScale: new THREE.Vector2(1.3, 1.3), aoMapIntensity: 1.3 });
  const wallMat = new THREE.MeshStandardMaterial({ map: tex.wallD, normalMap: tex.wallN, aoMap: tex.wallA, roughnessMap: tex.wallA, metalnessMap: tex.wallA, roughness: 1, metalness: 1, color: 0x77746f, normalScale: new THREE.Vector2(1.8, 1.8) });
  const blockMat = new THREE.MeshStandardMaterial({ map: tex.blockD, normalMap: tex.blockN, aoMap: tex.blockA, roughnessMap: tex.blockA, metalnessMap: tex.blockA, roughness: 1, metalness: 1, color: 0x8d8983, normalScale: new THREE.Vector2(1.6, 1.6) });
  const darkMat = new THREE.MeshStandardMaterial({ map: tex.wallD, normalMap: tex.wallN, roughness: 1, color: 0x24252a, normalScale: new THREE.Vector2(1.4, 1.4), side: THREE.DoubleSide });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x121110, roughness: 0.5, metalness: 0.95 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0x8a6a2a, roughness: 0.35, metalness: 1 });
  const add = (geo, mat, x, y, z, ry = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, ry = 0, shadow = true, s = 4) => add(scaleBoxUV(new THREE.BoxGeometry(w, h, d), w, h, d, s), mat, x, y, z, ry, shadow);

  const PX = 23, WX = 31.5, ZE = 35, FW = 2 * WX + 4, FD = 2 * ZE + 6; // pier rows, outer walls, end walls
  // ---------- floor and water ----------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, FD).rotateX(-Math.PI / 2), floorMat); floor.receiveShadow = true; scene.add(floor);
  if (Q.reflect) {
    const mirror = new Reflector(new THREE.PlaneGeometry(FW, FD), { textureWidth: Q.reflect, textureHeight: Q.reflect, color: 0xc9d4e2, shader: WaterShader, multisample: 0, clipBias: 0.003 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0.05; mirror.material.transparent = true; mirror.material.depthWrite = false; mirror.renderOrder = 1;
    mirror.material.uniforms.tNormal.value = tex.floorN; scene.add(mirror); W.mirror = mirror;
  } else { floorMat.roughness = 0.22; floorMat.metalness = 0.55; floorMat.color.setHex(0x3a3d44); }
  let ripI = 0; const rips = Array.from({ length: NR }, () => ({ age: 9 }));
  W.ripple = (x, z, s = 1) => { if (!W.mirror) return; ripI = (ripI + 1) % NR; rips[ripI].age = 0; W.mirror.material.uniforms.uRip.value[ripI].set(x, z, 0, s); };

  // ---------- sky: the walls are open to it ----------
  const skyC = document.createElement('canvas'); skyC.width = 1024; skyC.height = 512;
  { const x = skyC.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#1c2740'); g.addColorStop(0.45, '#151d30'); g.addColorStop(0.5, '#0c111c'); g.addColorStop(1, '#05070b'); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 900; i++) { const b = Math.random(); x.fillStyle = 'rgba(220,230,255,' + (0.15 + b * b * 0.85) + ')'; const s = b > 0.97 ? 1.8 : 1; x.fillRect(Math.random() * 1024, Math.random() * 250, s, s); }
    for (let i = 0; i < 26; i++) { const px = Math.random() * 1024, py = 120 + Math.random() * 120, r = 60 + Math.random() * 140, gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(70,84,120,0.16)'); gr.addColorStop(1, 'rgba(70,84,120,0)'); x.fillStyle = gr; x.fillRect(px - r, py - r, r * 2, r * 2); } }
  const skyT = new THREE.CanvasTexture(skyC); skyT.colorSpace = THREE.SRGBColorSpace;
  const skyMat = new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(330, 32, 16), skyMat); sky.renderOrder = -5; scene.add(sky);
  // the moon, and what is passing in front of it
  const moonDir = new THREE.Vector3(-7, 30, -40).normalize();
  const mBright = new THREE.Mesh(new THREE.CircleGeometry(13, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })), mDark = new THREE.Mesh(new THREE.CircleGeometry(13, 48), new THREE.MeshBasicMaterial({ color: 0x030406, fog: false }));
  const mHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: 0x8fa8e0, transparent: true, opacity: 0.5, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); mHalo.scale.setScalar(110);
  const moonG = new THREE.Group(); moonG.position.copy(moonDir).multiplyScalar(290); moonG.lookAt(0, 0, 0); mDark.position.z = 1; mHalo.position.z = -1; moonG.add(mHalo, mBright, mDark); scene.add(moonG);

  // ---------- piers: clustered shafts on stepped bases ----------
  const pierZ = [-27.5, -18.5, -9.2, 0, 9.2, 18.5, 27.5], PH_ = 19;
  const broken = new Set(['1,2', '-1,5']);
  for (const sd of [-1, 1]) pierZ.forEach((z, i) => {
    const x = sd * PX, br = broken.has(sd + ',' + i), h = br ? rnd(4.5, 7) : PH_;
    box(3.6, 0.6, 3.6, blockMat, x, 0.3, z, 0, true, 3); add(new THREE.CylinderGeometry(1.45, 1.7, 0.6, 8), blockMat, x, 0.9, z, Math.PI / 8);
    add(scaleUV(new THREE.CylinderGeometry(1.02, 1.1, h, 16, 1), 4, h / 2.4), blockMat, x, 1.2 + h / 2, z, rnd(0, 6));
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; add(scaleUV(new THREE.CylinderGeometry(0.26, 0.28, h, 8, 1), 1, h / 2.4), blockMat, x + Math.sin(a) * 1.02, 1.2 + h / 2, z + Math.cos(a) * 1.02, 0, false); }
    if (!br) { add(new THREE.CylinderGeometry(1.75, 1.2, 1.0, 8), blockMat, x, 1.2 + h + 0.5, z, Math.PI / 8); box(3.5, 0.5, 3.5, blockMat, x, 1.2 + h + 1.25, z, 0, true, 3); add(new THREE.TorusGeometry(1.14, 0.08, 6, 20).rotateX(Math.PI / 2), goldMat, x, 1.2 + h - 0.1, z, 0, false); }
    else { const pc = add(scaleUV(new THREE.CylinderGeometry(1.02, 1.05, 6.5, 14, 1), 4, 2.6), blockMat, x - sd * 3.4 + rnd(-0.6, 0.6), 0.75, z + rnd(-1.5, 1.5), rnd(0, 6)); pc.rotation.z = Math.PI / 2 + rnd(-0.08, 0.08); }
  });
  // pointed arcade between the piers, and the wall that still stands above it - ragged where the roof came down
  const archWall = (span, rise, top) => { const s = new THREE.Shape(), w = span / 2; s.moveTo(-w - 1.4, 0); s.lineTo(-w - 1.4, top); s.lineTo(w + 1.4, top); s.lineTo(w + 1.4, 0); s.lineTo(w, 0); s.quadraticCurveTo(w, rise * 0.72, 0, rise); s.quadraticCurveTo(-w, rise * 0.72, -w, 0); s.lineTo(-w - 1.4, 0); return s; };
  for (const sd of [-1, 1]) for (let i = 0; i < pierZ.length - 1; i++) {
    if (broken.has(sd + ',' + i) || broken.has(sd + ',' + (i + 1))) continue;
    const z0 = pierZ[i], z1 = pierZ[i + 1], span = z1 - z0 - 2.4, top = 6.5 + ((i * 7 + (sd > 0 ? 3 : 0)) % 4) * 1.6;
    const g = scaleUV(new THREE.ExtrudeGeometry(archWall(span, 5.2, top), { depth: 1.6, bevelEnabled: false, curveSegments: 10 }), 0.25, 0.25);
    const m = add(g, wallMat, sd * PX - 0.8, 1.2 + PH_ + 1.5, (z0 + z1) / 2, Math.PI / 2); m.position.x = sd * PX + 0.8; // extruded along +z of the shape -> turned to run down the nave
    for (let k = 0; k < 3; k++) if (Math.random() < 0.6) box(rnd(1.2, 2.6), rnd(0.8, 2.4), 1.5, wallMat, sd * PX, 1.2 + PH_ + 1.5 + top + 0.5, (z0 + z1) / 2 + (k - 1) * span * 0.3, 0, false);
  }
  // ---------- outer aisle walls with tall open lancets ----------
  const lancet = (w, h, peak) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(-w, h); s.quadraticCurveTo(-w, h + peak * 0.7, 0, h + peak); s.quadraticCurveTo(w, h + peak * 0.7, w, h); s.lineTo(w, 0); s.lineTo(-w, 0); return s; };
  for (const sd of [-1, 1]) for (let i = 0; i < pierZ.length - 1; i++) {
    const zc = (pierZ[i] + pierZ[i + 1]) / 2, bw = pierZ[i + 1] - pierZ[i], gone = (sd === 1 && i === 4), H = gone ? rnd(3, 5) : 17 + ((i * 5 + (sd > 0 ? 1 : 0)) % 3) * 2.2;
    const s = new THREE.Shape(); s.moveTo(-bw / 2, 0); s.lineTo(-bw / 2, H); s.lineTo(bw / 2, H); s.lineTo(bw / 2, 0); s.lineTo(-bw / 2, 0);
    if (!gone) { const hole = new THREE.Path(), l = lancet(1.5, 8.5, 3.2).getPoints(10); hole.moveTo(l[0].x, l[0].y + 4); for (const q of l.slice(1)) hole.lineTo(q.x, q.y + 4); s.holes.push(hole); }
    const m = add(scaleUV(new THREE.ExtrudeGeometry(s, { depth: 1.4, bevelEnabled: false, curveSegments: 10 }), 0.25, 0.25), wallMat, sd * WX, 0, zc, Math.PI / 2, true); m.position.x = sd * WX + 0.7;
    if (!gone) { add(new THREE.BoxGeometry(0.18, 11, 0.18), ironMat, sd * WX, 9.5, zc, 0, false); box(1.6, 2.0 + H * 0.02, 2.6, blockMat, sd * (WX - 1.4), H * 0.35, pierZ[i], 0, true); }
  }
  // ---------- east end: the great wall and its rose window ----------
  const RY = 18.5, RR = 7.2;
  { const s = new THREE.Shape(), w = WX + 1; s.moveTo(-w, 0); s.lineTo(-w, 24); s.lineTo(-w * 0.62, 27); s.lineTo(-w * 0.5, 31); s.lineTo(-8, 34); s.lineTo(0, 39); s.lineTo(7, 35); s.lineTo(w * 0.45, 30); s.lineTo(w * 0.6, 24.5); s.lineTo(w, 21); s.lineTo(w, 0); s.lineTo(-w, 0);
    const hole = new THREE.Path(); hole.absarc(0, RY, RR, 0, Math.PI * 2, true); s.holes.push(hole);
    add(scaleUV(new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: false, curveSegments: 40 }), 0.22, 0.22), wallMat, 0, 0, -ZE - 2.2, 0, true); }
  const roseGlow = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  add(new THREE.CircleGeometry(RR + 0.2, 48), roseGlow, 0, RY, -ZE - 1.9, 0, false);
  { const tr = new THREE.Group(); tr.position.set(0, RY, -ZE - 0.6); scene.add(tr); const tm = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.9 });
    const ring = (r, t) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 56), tm); tr.add(m); };
    ring(RR, 0.42); ring(RR * 0.62, 0.2); ring(RR * 0.2, 0.2);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(0.2, RR * 0.8, 0.3), tm); sp.position.set(Math.sin(a) * RR * 0.6, Math.cos(a) * RR * 0.6, 0); sp.rotation.z = -a; tr.add(sp);
      const a2 = a + Math.PI / 12, c = new THREE.Mesh(new THREE.TorusGeometry(RR * 0.17, 0.13, 5, 20), tm); c.position.set(Math.sin(a2) * RR * 0.81, Math.cos(a2) * RR * 0.81, 0); tr.add(c);
      const c2 = new THREE.Mesh(new THREE.TorusGeometry(RR * 0.1, 0.1, 5, 16), tm); c2.position.set(Math.sin(a) * RR * 0.41, Math.cos(a) * RR * 0.41, 0); tr.add(c2); } }
  // west end: a tall dark doorway
  { const s = new THREE.Shape(), w = WX + 1; s.moveTo(-w, 0); s.lineTo(-w, 19); s.lineTo(-w * 0.4, 23); s.lineTo(-5, 21); s.lineTo(3, 26); s.lineTo(w * 0.5, 22); s.lineTo(w, 17); s.lineTo(w, 0); s.lineTo(-w, 0);
    const hole = new THREE.Path(), l = lancet(3.2, 8, 4).getPoints(12); hole.moveTo(l[0].x, l[0].y); for (const q of l.slice(1)) hole.lineTo(q.x, q.y); s.holes.push(hole);
    add(scaleUV(new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: false, curveSegments: 12 }), 0.22, 0.22), wallMat, 0, 0, ZE, 0, true);
    add(new THREE.PlaneGeometry(8, 14), new THREE.MeshBasicMaterial({ color: 0x020203, fog: false }), 0, 7, ZE + 2.6, Math.PI, false); }
  // ---------- what is left of the vault: stone ribs against the sky ----------
  const rib = (z, half) => { const span = PX * 2 - 1.2, w = span / 2, s = new THREE.Shape(), rise = 11, th = 1.1;
    s.moveTo(-w, 0); s.quadraticCurveTo(-w * 0.86, rise * 0.78, 0, rise); if (!half) { s.quadraticCurveTo(w * 0.86, rise * 0.78, w, 0); s.lineTo(w - th, 0); s.quadraticCurveTo(w * 0.86 - th, rise * 0.78 - th, 0, rise - th * 1.25); } else s.lineTo(0.4, rise - th * 1.6);
    s.quadraticCurveTo(-w * 0.86 + th, rise * 0.78 - th, -w + th, 0); s.lineTo(-w, 0);
    const m = add(scaleUV(new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false, curveSegments: 16 }), 0.25, 0.25), blockMat, 0, 1.2 + PH_ + 1.5, z - 0.6, 0, true); if (half < 0) m.scale.x = -1; return m; };
  rib(-27.5, 0); rib(-9.2, 0); rib(9.2, 1); rib(18.5, -1); rib(27.5, 0);

  // ---------- altar end: low dais, altar stone, the tall candle stands ----------
  for (let i = 0; i < 3; i++) { const w = 26 - i * 3, dp = 9 - i * 1.6; box(w, 0.3, dp, blockMat, 0, 0.15 + i * 0.3, -ZE + dp / 2 + 0.2, 0, true, 3); }
  box(6.4, 1.5, 2.2, blockMat, 0, 0.9 + 0.75, -ZE + 2.6, 0, true, 3); box(6.9, 0.22, 2.6, blockMat, 0, 0.9 + 1.6, -ZE + 2.6, 0, true, 3);
  add(new THREE.BoxGeometry(6.0, 0.03, 0.06), goldMat, 0, 0.9 + 1.2, -ZE + 3.72, 0, false);
  W.candles = []; W.flames = []; W.candleLit = 1; W.seat = { y: 0, z: -24, front: -23, plinth: 0 };
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xd8cfb8, roughness: 0.7 }), flameMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); flameMat.color.setRGB(5, 2.6, 0.8);
  for (const sd of [-1, 1]) {
    const cx = sd * 8.5, cz = -ZE + 9.5;
    add(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 8), ironMat, cx, 2.1, cz); add(new THREE.CylinderGeometry(0.4, 0.5, 0.14, 12), ironMat, cx, 0.1, cz); add(new THREE.TorusGeometry(0.5, 0.035, 6, 20).rotateX(Math.PI / 2), ironMat, cx, 3.8, cz, 0, false);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, x = cx + Math.sin(a) * 0.5, z = cz + Math.cos(a) * 0.5, y = 3.95 + (k % 2) * 0.2; add(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8), waxMat, x, y, z, 0, false);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), flameMat); fl.scale.y = 1.9; fl.position.set(x, y + 0.26, z); scene.add(fl); W.flames.push(fl); }
    const cl = new THREE.PointLight(0xffb060, 26, 17, 2); cl.position.set(cx, 4.6, cz + 0.4); scene.add(cl); W.candles.push(cl);
  }
  // ---------- hundreds of votive candles standing in the water round the edge of the floor ----------
  { const N = Math.round(150 * (0.5 + 0.5 * Q.parts)), wax = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.05, 1, 6), waxMat, N), fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 6), flameMat, N), o = new THREE.Object3D();
    const spots = []; for (let c = 0; c < 26; c++) { const a = rnd(0, 6.283), r = rnd(19.6, 21.6); spots.push([Math.sin(a) * r, Math.cos(a) * r, rnd(0.6, 2.2)]); }
    for (const sd of [-1, 1]) for (const z of pierZ) spots.push([sd * (PX - 2.3), z, 1.5]); spots.push([-5, -ZE + 8, 3], [5, -ZE + 8, 3], [0, -ZE + 6.2, 2.5]);
    for (let i = 0; i < N; i++) { const s = spots[i % spots.length], a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * s[2], h = rnd(0.12, 0.5), x = s[0] + Math.sin(a) * r, z = s[1] + Math.cos(a) * r, y = z < -ZE + 9.4 ? 0.9 : 0;
      o.position.set(x, y + h / 2, z); o.scale.set(1, h, 1); o.updateMatrix(); wax.setMatrixAt(i, o.matrix); o.position.y = y + h + 0.07; o.scale.set(1, 1.9, 1); o.updateMatrix(); fl.setMatrixAt(i, o.matrix); }
    wax.receiveShadow = true; scene.add(wax, fl); W.votive = fl; }

  // ---------- rubble, fallen saints ----------
  if (props) {
    const prep = (o, shadow) => o.traverse(m => { if (m.isMesh) { m.castShadow = shadow; m.receiveShadow = true; m.material.envMapIntensity = 0.5; } });
    for (let i = 0; i < 20; i++) { const sd = Math.random() < 0.5 ? -1 : 1, o = (i % 4 ? props.rock : props.boulder).clone(), sc = i % 4 ? rnd(1.6, 4.8) : rnd(0.8, 1.5); o.scale.setScalar(sc); o.position.set(sd * rnd(PX + 1.5, WX - 1.5), -0.03 * sc, rnd(-ZE + 6, ZE - 3)); o.rotation.y = rnd(0, 6.283); prep(o, false); scene.add(o); }
    const place = (x, z, ry, lying) => { const o = props.statue.clone(); prep(o, true); const holder = new THREE.Group(); holder.add(o); scene.add(holder);
      const bx = new THREE.Box3().setFromObject(o), size = bx.getSize(new THREE.Vector3()), sc = 6.4 / Math.max(size.x, size.y, size.z); holder.scale.setScalar(sc);
      if (lying) { holder.rotation.set(-Math.PI / 2 + 0.12, 0, ry); bx.setFromObject(holder); holder.position.set(x - (bx.min.x + bx.max.x) / 2, -bx.min.y - 0.35, z - (bx.min.z + bx.max.z) / 2); }
      else { holder.rotation.y = ry; bx.setFromObject(holder); holder.position.set(x - (bx.min.x + bx.max.x) / 2, -bx.min.y + 1.9, z - (bx.min.z + bx.max.z) / 2); box(3, 1.0, 3, blockMat, x, 1.4, z, 0, true, 3); } };
    place(-13.5, -ZE + 5.5, 0.25, false); place(13.5, -ZE + 5.5, -0.25, false); place(-PX + 3.6, 14, 0.9, true); // one of them lies face-up in the water by the north arcade
  }

  // ---------- lights ----------
  const hemi = W.hemi = new THREE.HemisphereLight(0x33456e, 0x0b0c0f, 0.36); scene.add(hemi);
  const moon = W.moon = new THREE.DirectionalLight(0xa9c0ff, 2.4); moon.position.copy(moonDir).multiplyScalar(60); moon.castShadow = true;
  moon.shadow.mapSize.set(Q.shadow, Q.shadow); const sc = moon.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 10; sc.far = 110; moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.05; moon.shadow.radius = 4; scene.add(moon);
  const fill = W.fill = new THREE.DirectionalLight(0x8fa6dc, 1.0); fill.position.set(8, 16, 34); scene.add(fill); // the moon is behind her: something has to find her face
  scene.fog = new THREE.FogExp2(0x070a12, 0.013);
  // moonlight falling through the rose window down the length of the nave
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xa9c0ff) }, uI: { value: 0.16 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vH; void main(){ vH=uv.y; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uI; varying vec3 vN; varying vec3 vV; varying float vH; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6); float h=smoothstep(0.0,0.2,vH)*smoothstep(1.0,0.75,vH)*(0.3+0.7*vH); gl_FragColor=vec4(uColor,f*h*uI); }`
  });
  { const from = new THREE.Vector3(0, RY, -ZE - 1), to = new THREE.Vector3(0.6, 0, -9), len = from.distanceTo(to), sh = new THREE.Mesh(new THREE.CylinderGeometry(RR * 0.95, RR * 1.25, len, 36, 1, true), shaftMat);
    sh.position.copy(from).add(to).multiplyScalar(0.5); sh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize()); sh.renderOrder = 7; scene.add(sh); }

  // ---------- braziers on tall stands round the fighting floor ----------
  const bowl = new THREE.LatheGeometry([new THREE.Vector2(0.05, 0), new THREE.Vector2(0.42, 0.12), new THREE.Vector2(0.62, 0.42), new THREE.Vector2(0.66, 0.52), new THREE.Vector2(0.55, 0.52)], 18);
  const coalMat = W.coalMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 8, x = Math.sin(a) * 19.9, z = Math.cos(a) * 19.9;
    add(new THREE.CylinderGeometry(0.08, 0.2, 1.7, 8), ironMat, x, 0.85, z); add(bowl, ironMat, x, 1.65, z); add(new THREE.CylinderGeometry(0.5, 0.6, 0.12, 10), ironMat, x, 0.06, z);
    const coal = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14).rotateX(-Math.PI / 2), coalMat); coal.position.set(x, 2.12, z); scene.add(coal);
    let light = null; if (i % (8 / Q.lights) === 0) { light = new THREE.PointLight(0xff7a2e, 60, 26, 1.8); light.position.set(x, 2.9, z); scene.add(light); }
    W.braziers.push({ x, z, light, seed: Math.random() * 10, lit: 1 });
  }
  // ---------- mist lying on the water ----------
  const ft = softTexture(); W.fogCards = [];
  for (let i = 0; i < Q.fogCards; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, color: 0x334466, opacity: rnd(0.035, 0.07), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    const s = rnd(9, 17), a = rnd(0, 6.283), r = rnd(3, 24); m.scale.set(s * 1.8, s * 0.26, 1); m.position.set(Math.sin(a) * r, s * 0.1 + 0.15, Math.cos(a) * r); m.renderOrder = 8; scene.add(m); W.fogCards.push({ m, a, r, sp: rnd(-0.03, 0.03), y: m.position.y, ph: rnd(0, 6) });
  }

  // ---------- moods: how much of the moon is covered follows her three forms ----------
  // ecx = how far the dark body is off-centre (moon radii), ecs = its size against the moon
  const MOODS = {
    1: { fog: 0x070a12, moon: 0xa9c0ff, moonI: 2.4, hemi: 0x33456e, fire: [3.6, 1.5, 0.4], light: 0xff8a3e, card: 0x2c3c60, dens: 0.013, sky: [1.0, 1.0, 1.0], rose: [0.75, 0.95, 1.5], ecx: 1.25, ecs: 1.0 },
    2: { fog: 0x0d0a07, moon: 0xffd9a0, moonI: 1.6, hemi: 0x3a2c18, fire: [3.6, 1.9, 0.5], light: 0xffa040, card: 0x5a4420, dens: 0.016, sky: [0.75, 0.6, 0.45], rose: [1.6, 1.1, 0.45], ecx: 0.0, ecs: 0.84 },
    3: { fog: 0x0a0406, moon: 0xc8505a, moonI: 1.45, hemi: 0x220a10, fire: [2.6, 0.25, 0.2], light: 0xb0283a, card: 0x300c14, dens: 0.019, sky: [0.5, 0.2, 0.22], rose: [1.3, 0.15, 0.15], ecx: 0.0, ecs: 1.02 }
  };
  const keys = ['fog', 'moon', 'hemi', 'light', 'card'], nums = ['moonI', 'dens', 'ecx', 'ecs'];
  const cur = { fog: new THREE.Color(), moon: new THREE.Color(), hemi: new THREE.Color(), light: new THREE.Color(), card: new THREE.Color(), fire: [0, 0, 0], sky: [0, 0, 0], rose: [0, 0, 0], moonI: 0, dens: 0, ecx: 0, ecs: 1 };
  const tgt = { fog: new THREE.Color(), moon: new THREE.Color(), hemi: new THREE.Color(), light: new THREE.Color(), card: new THREE.Color() };
  let mood = MOODS[1];
  W.setMood = (p, instant) => {
    mood = MOODS[p]; for (const k of keys) tgt[k].setHex(mood[k]);
    if (instant) { for (const k of keys) cur[k].copy(tgt[k]); cur.fire = mood.fire.slice(); cur.sky = mood.sky.slice(); cur.rose = mood.rose.slice(); for (const n of nums) cur[n] = mood[n]; }
  };
  W.setMood(1, true); W.flare = 0; W.uncover = 0;
  W.setLitAll = v => { for (const b of W.braziers) b.lit = v; };

  W.update = (dt, quality) => {
    W.t += dt; const k = 1 - Math.exp(-1.2 * dt), ks = 1 - Math.exp(-0.45 * dt); W.fireNow = cur.fire;
    for (const c of keys) cur[c].lerp(tgt[c], k);
    for (let i = 0; i < 3; i++) { cur.fire[i] += (mood.fire[i] - cur.fire[i]) * k; cur.sky[i] += (mood.sky[i] - cur.sky[i]) * k; cur.rose[i] += (mood.rose[i] - cur.rose[i]) * k; }
    cur.moonI += (mood.moonI - cur.moonI) * k; cur.dens += (mood.dens - cur.dens) * k; cur.ecx += (mood.ecx - cur.ecx) * ks; cur.ecs += (mood.ecs - cur.ecs) * ks;
    scene.fog.color.copy(cur.fog); scene.fog.density = cur.dens; if (scene.background && scene.background.isColor) scene.background.copy(cur.fog);
    W.vg = (W.vg || 0) + ((W.vglow || 0) - (W.vg || 0)) * (1 - Math.exp(-0.5 * dt)); const vg = W.vg, dim = W.dim == null ? 1 : W.dim; // dim: the opening holds the moonlight back
    moon.color.copy(cur.moon); moon.intensity = cur.moonI * (1 + 0.5 * vg) * dim; fill.color.copy(cur.moon).lerp(cur.hemi, 0.35); fill.intensity = (0.75 + 0.4 * vg) * (0.3 + 0.7 * dim); hemi.color.copy(cur.hemi); hemi.intensity = (0.36 + 0.3 * vg) * (0.45 + 0.55 * dim);
    skyMat.color.setRGB(cur.sky[0] * (1 + vg), cur.sky[1] * (1 + vg), cur.sky[2] * (1 + vg));
    roseGlow.color.setRGB(cur.rose[0] * (1 + vg) * dim, cur.rose[1] * (1 + vg) * dim, cur.rose[2] * (1 + vg) * dim);
    shaftMat.uniforms.uColor.value.copy(cur.moon); shaftMat.uniforms.uI.value = (0.17 + 0.02 * Math.sin(W.t * 0.7)) * (1 + 1.4 * vg) * dim;
    // the eclipse in the sky: after the fight the shadow slides off the moon again
    { const ex = cur.ecx + vg * 2.4; mDark.position.x = ex * 13; mDark.scale.setScalar(cur.ecs); mBright.material.color.setRGB(cur.moon.r * 3.2, cur.moon.g * 3.2, cur.moon.b * 3.2); mHalo.material.color.copy(cur.moon); mHalo.material.opacity = 0.42 + 0.2 * vg; }
    if (W.mirror) { const u = W.mirror.material.uniforms; u.uFog.value = cur.dens; u.uTime.value = W.t; for (let i = 0; i < NR; i++) { const r = rips[i]; r.age += dt; const v = u.uRip.value[i]; v.z = r.age; if (r.age > 4.5) v.w = 0; } }
    { const lv = Math.max(0.03, W.braziers.reduce((a, b) => a + b.lit, 0) / W.braziers.length); coalMat.color.setRGB(cur.fire[0] * 1.2 * lv, cur.fire[1] * 1.2 * lv, cur.fire[2] * 1.2 * lv); }
    W.flare = Math.max(0, W.flare - dt * 0.6);
    const f = cur.fire, fl = 1 + W.flare * 2.5;
    for (let i = 0; i < W.candles.length; i++) W.candles[i].intensity = 26 * W.candleLit * (0.86 + 0.14 * Math.sin(W.t * 9 + i * 3) * Math.sin(W.t * 5.3 + i));
    for (const fm of W.flames) fm.visible = W.candleLit > 0.05; if (W.votive) W.votive.visible = W.candleLit > 0.05;
    flameMat.color.setRGB(5 * (0.9 + 0.1 * Math.sin(W.t * 13)), 2.6, 0.8);
    for (const b of W.braziers) {
      const fk = 0.8 + 0.2 * Math.sin(W.t * 11 + b.seed) * Math.sin(W.t * 7.3 + b.seed * 2) + Math.random() * 0.06;
      b.pop = Math.max(0, (b.pop || 0) - dt * 1.4);
      if (b.light) { b.light.color.copy(cur.light); b.light.intensity = 62 * fk * fl * b.lit * (1 + 3 * b.pop); }
      if (b.lit < 0.03) continue;
      const n = quality * fl * 55 * dt * b.lit; let c = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
      while (c-- > 0) fire.spawn(b.x + rnd(-0.32, 0.32), 2.1 + rnd(0, 0.15), b.z + rnd(-0.32, 0.32), rnd(-0.25, 0.25), rnd(1.4, 3.2) * fl, rnd(-0.25, 0.25), rnd(0.35, 0.8), rnd(0.35, 0.75), f[0], f[1], f[2], 0.5, 0, 0.6, -0.75);
      if (Math.random() < 6 * dt * fl) fire.spawn(b.x + rnd(-0.2, 0.2), 2.4, b.z + rnd(-0.2, 0.2), rnd(-0.6, 0.6), rnd(1.5, 3.5), rnd(-0.6, 0.6), rnd(1.5, 3.5), rnd(0.04, 0.08), f[0] * 2, f[1] * 2, f[2] * 2, 1, -0.4, 0.3, 0);
      if (Math.random() < 4 * dt) smoke.spawn(b.x, 3.0, b.z, rnd(-0.2, 0.2), rnd(0.8, 1.5), rnd(-0.2, 0.2), rnd(2, 3.5), rnd(0.6, 1), 0.02, 0.02, 0.025, 0.2, 0, 0.1, 2.5);
    }
    // dust in the moonbeam, and the odd drip falling from the broken vault into the pool
    if (Math.random() < 26 * dt * quality) { const u = Math.random(), a = rnd(0, 6.283), r = rnd(0, 6); fire.spawn(Math.sin(a) * r, RY * (1 - u) + rnd(-1, 1), -ZE + (ZE - 9) * u + Math.cos(a) * r, rnd(-0.15, 0.15), rnd(-0.25, 0.05), rnd(-0.15, 0.15), rnd(4, 7), rnd(0.025, 0.05), cur.moon.r * 1.5, cur.moon.g * 1.5, cur.moon.b * 1.5, 0.7, 0, 0, 0); }
    if (Math.random() < 0.55 * dt) { const a = rnd(0, 6.283), r = rnd(2, 21); W.ripple(Math.sin(a) * r, Math.cos(a) * r, rnd(0.25, 0.5)); }
    for (const c of W.fogCards) { c.a += c.sp * dt; c.m.position.set(Math.sin(c.a) * c.r, c.y + Math.sin(W.t * 0.2 + c.ph) * 0.1, Math.cos(c.a) * c.r); c.m.material.color.copy(cur.card); }
  };
  return W;
}
