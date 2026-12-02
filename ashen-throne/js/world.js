import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { softTexture } from './fx.js';

export const ARENA_R = 18.5; // walkable radius

function scaleBoxUV(geo, w, h, d, s) {
  const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / s); }
  return geo;
}
function scaleUV(geo, su, sv) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; }

// Wet-stone mirror: planar reflection, distorted by the cobble normal map, stronger at grazing angles.
const WetShader = {
  name: 'WetFloor',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tNormal: { value: null }, uFog: { value: 0.02 }, uStrength: { value: 1 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv=textureMatrix*vec4(position,1.0); vW=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform sampler2D tNormal; uniform float uFog,uStrength; varying vec4 vUv; varying vec3 vW;
    void main(){
      vec3 n=texture2D(tNormal,vW.xz*0.25).xyz*2.0-1.0;
      vec3 n2=texture2D(tNormal,vW.xz*0.047+0.3).xyz*2.0-1.0;
      vec4 uv=vUv; uv.xy+=(n.xy*0.03+n2.xy*0.02)*uv.w;
      vec3 refl=texture2DProj(tDiffuse,uv).rgb;
      vec3 V=cameraPosition-vW; float d=length(V); V/=d;
      float fres=pow(1.0-max(V.y,0.0),2.6);
      float gaps=smoothstep(0.25,0.85,n.z);
      float a=mix(0.2,0.94,fres)*mix(0.45,1.0,gaps)*uStrength;
      a*=exp(-d*d*uFog*uFog*0.6);
      gl_FragColor=vec4(refl*color,a);
    }`
};

export function buildWorld(scene, tex, Q, fire, smoke, props) {
  const W = { braziers: [], t: 0 };
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- materials ----------
  const setup = (t, srgb) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  setup(tex.floorD, true); setup(tex.floorN); setup(tex.floorA); setup(tex.wallD, true); setup(tex.wallN); setup(tex.wallA); setup(tex.blockD, true); setup(tex.blockN); setup(tex.blockA);
  tex.floorD.repeat.set(13, 13); tex.floorA.repeat.set(13, 13);
  const floorN = tex.floorN.clone(); floorN.repeat.set(13, 13); floorN.needsUpdate = true;
  const floorMat = new THREE.MeshStandardMaterial({ map: tex.floorD, normalMap: floorN, aoMap: tex.floorA, roughnessMap: tex.floorA, metalnessMap: tex.floorA, roughness: 0.78, metalness: 1, color: 0x77726c, normalScale: new THREE.Vector2(1.6, 1.6), aoMapIntensity: 1.4 });
  const wallMat = new THREE.MeshStandardMaterial({ map: tex.wallD, normalMap: tex.wallN, aoMap: tex.wallA, roughnessMap: tex.wallA, metalnessMap: tex.wallA, roughness: 1, metalness: 1, color: 0x6f6b66, normalScale: new THREE.Vector2(1.8, 1.8) });
  const darkStone = new THREE.MeshStandardMaterial({ map: tex.wallD, normalMap: tex.wallN, roughness: 1, color: 0x2e2c2b, normalScale: new THREE.Vector2(1.5, 1.5), side: THREE.BackSide });
  const blockMat = new THREE.MeshStandardMaterial({ map: tex.blockD, normalMap: tex.blockN, aoMap: tex.blockA, roughnessMap: tex.blockA, metalnessMap: tex.blockA, roughness: 1, metalness: 1, color: 0x8a8580, normalScale: new THREE.Vector2(1.6, 1.6) });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x121110, roughness: 0.5, metalness: 0.95 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0x6b4a1c, roughness: 0.38, metalness: 1 });

  // ---------- floor: lit cobbles + wet mirror layer ----------
  const floor = new THREE.Mesh(new THREE.CircleGeometry(27, 96).rotateX(-Math.PI / 2), floorMat); floor.receiveShadow = true; scene.add(floor);
  if (Q.reflect) {
    const mirror = new Reflector(new THREE.CircleGeometry(27, 64), { textureWidth: Q.reflect, textureHeight: Q.reflect, color: 0x8e939c, shader: WetShader, multisample: 0, clipBias: 0.003 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0.012; mirror.material.transparent = true; mirror.material.depthWrite = false; mirror.renderOrder = 1;
    mirror.material.uniforms.tNormal.value = tex.floorN; scene.add(mirror); W.mirror = mirror;
  }

  const add = (geo, mat, x, y, z, ry = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m; };

  // ---------- rotunda shell: no sky gaps ----------
  const H = 26, R = 26.5;
  add(scaleUV(new THREE.CylinderGeometry(R, R, H, 72, 1, true), 40, 6.2), darkStone, 0, H / 2 - 0.2, 0, 0, false);
  const dome = new THREE.Mesh(scaleUV(new THREE.SphereGeometry(R + 0.4, 56, 18, 0, Math.PI * 2, 0.17, Math.PI / 2 - 0.17), 30, 8), darkStone); dome.scale.y = 0.62; dome.position.y = H - 0.4; scene.add(dome);
  const ocu = new THREE.Mesh(new THREE.CircleGeometry(4.9, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); ocu.position.y = H + 16.2; scene.add(ocu);
  add(new THREE.TorusGeometry(4.75, 0.55, 8, 40).rotateX(Math.PI / 2), wallMat, 0, H + 15.9, 0, 0, false);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; add(scaleBoxUV(new THREE.BoxGeometry(1.7, H, 1.3), 1.7, H, 1.3, 4.2), wallMat, Math.sin(a) * (R - 0.5), H / 2 - 0.2, Math.cos(a) * (R - 0.5), a, false); }
  for (const y of [8.6, 17.5, H - 0.6]) add(scaleUV(new THREE.TorusGeometry(R - 0.55, 0.42, 6, 96).rotateX(Math.PI / 2), 60, 1), wallMat, 0, y, 0, 0, false);
  const nicheMat = new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 1, side: THREE.DoubleSide });
  for (let i = 0; i < 24; i++) {
    if (i === 11 || i === 12) continue; const a = (i + 0.5) / 24 * Math.PI * 2, x = Math.sin(a) * (R - 0.35), z = Math.cos(a) * (R - 0.35);
    add(new THREE.BoxGeometry(3.4, 5.2, 0.4), nicheMat, x, 2.6, z, a, false);
    add(new THREE.CircleGeometry(1.7, 20, 0, Math.PI), nicheMat, x * 0.995, 5.2, z * 0.995, a + Math.PI, false);
    add(scaleUV(new THREE.TorusGeometry(1.75, 0.2, 6, 20, Math.PI), 3, 1), wallMat, x * 0.992, 5.2, z * 0.992, a, false);
  }

  // ---------- colonnade ----------
  const CH = 15.5, CR = 21.4;
  for (let i = 0; i < 12; i++) {
    const a = (i + 0.5) / 12 * Math.PI * 2, x = Math.sin(a) * CR, z = Math.cos(a) * CR;
    const broken = [2, 9].includes(i), h = broken ? rnd(3, 5.5) : CH;
    add(scaleUV(new THREE.CylinderGeometry(0.82, 0.98, h, 24, 1), 3.4, h / 2.2), blockMat, x, h / 2 + 0.9, z, rnd(0, 6));
    if (broken) { const pc = add(scaleUV(new THREE.CylinderGeometry(0.84, 0.86, 4, 20, 1), 3.4, 1.8), blockMat, x * 0.9 + rnd(-1, 1), 0.86, z * 0.9 + rnd(-1, 1), rnd(0, 6)); pc.rotation.z = Math.PI / 2; }
    add(scaleBoxUV(new THREE.BoxGeometry(2.7, 0.5, 2.7), 2.7, 0.5, 2.7, 3), blockMat, x, 0.25, z, a);
    add(new THREE.CylinderGeometry(1.0, 1.25, 0.45, 24), blockMat, x, 0.7, z, a);
    if (!broken) { add(new THREE.CylinderGeometry(1.3, 0.84, 0.9, 24), blockMat, x, CH + 1.3, z); add(scaleBoxUV(new THREE.BoxGeometry(2.8, 0.5, 2.8), 2.8, 0.5, 2.8, 3), blockMat, x, CH + 2.0, z, a); add(new THREE.TorusGeometry(0.86, 0.09, 6, 24).rotateX(Math.PI / 2), goldMat, x, CH + 0.75, z, 0, false); }
  }
  add(scaleUV(new THREE.CylinderGeometry(CR + 1.2, CR + 1.2, 1.5, 72, 1, true), 50, 0.4), blockMat, 0, CH + 3.0, 0, 0, false);
  add(scaleUV(new THREE.CylinderGeometry(CR - 1.2, CR - 1.2, 1.5, 72, 1, true), 50, 0.4), darkStone, 0, CH + 3.0, 0, 0, false);
  add(new THREE.RingGeometry(CR - 1.2, CR + 1.2, 72).rotateX(Math.PI / 2), blockMat, 0, CH + 2.25, 0, 0, false);

  // ---------- throne: stepped dais, carved stone seat, gothic arched back, velvet, gilding, candle stands ----------
  {
    const velvet = new THREE.MeshStandardMaterial({ color: 0x4a0a0c, roughness: 0.96, metalness: 0 });
    const gilt = new THREE.MeshStandardMaterial({ color: 0x9a6d24, roughness: 0.32, metalness: 1 });
    const TZ = -21.0, uvs = g => scaleUV(g, 1 / 3, 1 / 3);
    // broad stone steps climbing to the seat
    for (let i = 0; i < 4; i++) { const w = 10.5 - i * 1.3, front = -18.3 - i * 0.55, dp = 26.2 + front, g = scaleBoxUV(new THREE.BoxGeometry(w, 0.34, dp), w, 0.34, dp, 3); add(g, blockMat, 0, 0.17 + i * 0.34, front - dp / 2); add(new THREE.BoxGeometry(w, 0.035, 0.07), gilt, 0, 0.345 + i * 0.34, front - 0.05, 0, false); }
    const top = 1.36, th = new THREE.Group(); th.position.set(0, top, TZ - 2.1); scene.add(th);
    W.seat = { y: top + 1.72, z: TZ - 2.1 + 0.15, front: TZ - 2.1 + 0.25 + 1.15, plinth: top + 0.5 }; // top of the cushion, middle of the seat
    const t = (geo, mat, x, y, z, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; th.add(m); return m; };
    const arch = (w, h, peak) => { const sh = new THREE.Shape(); sh.moveTo(-w, 0); sh.lineTo(-w, h); sh.quadraticCurveTo(-w, h + peak * 0.62, 0, h + peak); sh.quadraticCurveTo(w, h + peak * 0.62, w, h); sh.lineTo(w, 0); sh.lineTo(-w, 0); return sh; };
    // plinth + seat + cushion
    t(scaleBoxUV(new THREE.BoxGeometry(4.6, 0.5, 3.2), 4.6, 0.5, 3.2, 3), blockMat, 0, 0.25, 0.2);
    t(new THREE.BoxGeometry(4.7, 0.09, 3.3), gilt, 0, 0.52, 0.2, false);
    t(scaleBoxUV(new THREE.BoxGeometry(3.0, 1.0, 2.3), 3.0, 1.0, 2.3, 3), blockMat, 0, 1.05, 0.25);
    const cush = t(new THREE.SphereGeometry(1, 24, 12), velvet, 0, 1.58, 0.35); cush.scale.set(1.25, 0.16, 0.95);
    // arm rests with front posts and gilded pommels
    for (const sd of [-1, 1]) {
      t(scaleBoxUV(new THREE.BoxGeometry(0.62, 1.95, 2.5), 0.62, 1.95, 2.5, 3), blockMat, sd * 1.72, 1.5, 0.25);
      t(new THREE.BoxGeometry(0.74, 0.12, 2.62), gilt, sd * 1.72, 2.52, 0.25, false);
      t(scaleUV(new THREE.CylinderGeometry(0.2, 0.26, 2.2, 16), 2, 1), blockMat, sd * 1.72, 1.6, 1.52);
      t(new THREE.SphereGeometry(0.27, 16, 12), gilt, sd * 1.72, 2.85, 1.52);
      t(new THREE.TorusGeometry(0.22, 0.05, 6, 16), gilt, sd * 1.72, 2.62, 1.52, false).rotation.x = Math.PI / 2;
      // side pinnacles
      t(scaleBoxUV(new THREE.BoxGeometry(0.7, 8.6, 0.8), 0.7, 8.6, 0.8, 3), blockMat, sd * 2.45, 4.8, -0.95);
      t(scaleBoxUV(new THREE.BoxGeometry(0.95, 0.3, 1.05), 0.95, 0.3, 1.05, 3), blockMat, sd * 2.45, 9.2, -0.95);
      t(new THREE.ConeGeometry(0.46, 2.4, 4), blockMat, sd * 2.45, 10.55, -0.95).rotation.y = Math.PI / 4;
      t(new THREE.OctahedronGeometry(0.2), gilt, sd * 2.45, 11.95, -0.95);
      for (let k = 0; k < 4; k++) t(new THREE.BoxGeometry(0.82, 0.07, 0.92), gilt, sd * 2.45, 2.2 + k * 1.9, -0.95, false);
    }
    // gothic arched back: stone frame, gilt border, velvet panel, carved boss and rays
    t(uvs(new THREE.ExtrudeGeometry(arch(2.05, 6.4, 3.4), { depth: 0.75, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 2, curveSegments: 20 })), blockMat, 0, 0.5, -1.35);
    t(new THREE.ExtrudeGeometry(arch(1.7, 6.0, 2.9), { depth: 0.08, bevelEnabled: false, curveSegments: 20 }), gilt, 0, 0.85, -0.55, false);
    t(new THREE.ExtrudeGeometry(arch(1.56, 5.9, 2.72), { depth: 0.08, bevelEnabled: false, curveSegments: 20 }), velvet, 0, 0.95, -0.5, false);
    t(new THREE.TorusGeometry(0.62, 0.07, 8, 28), gilt, 0, 6.3, -0.38, false);
    t(new THREE.CircleGeometry(0.56, 28), new THREE.MeshStandardMaterial({ color: 0x1a0406, roughness: 0.9 }), 0, 6.3, -0.4, false);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, r = t(new THREE.ConeGeometry(0.05, 0.5, 5), gilt, Math.sin(a) * 0.93, 6.3 + Math.cos(a) * 0.93, -0.4, false); r.rotation.z = -a; }
    for (let k = 0; k < 7; k++) { const x = (k - 3) * 0.44; t(new THREE.BoxGeometry(0.035, 3.6 - Math.abs(k - 3) * 0.25, 0.03), gilt, x, 3.6, -0.4, false); }
    t(new THREE.OctahedronGeometry(0.34), gilt, 0, 10.65, -0.95);
    t(new THREE.ConeGeometry(0.12, 1.1, 6), gilt, 0, 11.4, -0.95);
    // red runner from the throne into the hall
    add(new THREE.PlaneGeometry(3.4, 11).rotateX(-Math.PI / 2), velvet, 0, 0.03, -12.8, 0, false);
    for (const sd of [-1, 1]) add(new THREE.PlaneGeometry(0.12, 11).rotateX(-Math.PI / 2), gilt, sd * 1.5, 0.034, -12.8, 0, false);
    // tall iron candle stands lighting the throne
    W.candles = []; W.flames = []; W.candleLit = 1;
    for (const sd of [-1, 1]) {
      const cx = sd * 6.2, cz = -19.6, top = 0;
      add(new THREE.CylinderGeometry(0.05, 0.07, 3.4, 8), ironMat, cx, top + 1.7, cz); add(new THREE.CylinderGeometry(0.34, 0.42, 0.12, 12), ironMat, cx, top + 0.06, cz);
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, x = cx + Math.sin(a) * 0.42, z = cz + Math.cos(a) * 0.42, y = top + 3.1 + (k % 2) * 0.22;
        add(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8), new THREE.MeshStandardMaterial({ color: 0xd8cfb8, roughness: 0.7 }), x, y, z, 0, false);
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); fl.material.color.setRGB(5, 2.6, 0.8); fl.scale.y = 1.9; fl.position.set(x, y + 0.26, z); scene.add(fl); W.flames.push(fl); }
      add(new THREE.TorusGeometry(0.42, 0.03, 6, 20).rotateX(Math.PI / 2), ironMat, cx, top + 3.0, cz, 0, false);
      const cl = new THREE.PointLight(0xffb060, 26, 15, 2); cl.position.set(cx, top + 3.7, cz + 0.4); scene.add(cl); W.candles.push(cl);
    }
  }
  const banMat = new THREE.MeshStandardMaterial({ color: 0x2a0707, roughness: 0.95, side: THREE.DoubleSide });
  for (const s of [-2, -1, 1, 2]) { const a = Math.PI + s * 0.2; add(new THREE.PlaneGeometry(2.2, 13), banMat, Math.sin(a) * (R - 1.6), 11.5, Math.cos(a) * (R - 1.6), a + Math.PI, false); }

  // ---------- scanned rocks, boulders and statues ----------
  if (props) {
    const prep = (o, shadow) => o.traverse(m => { if (m.isMesh) { m.castShadow = shadow; m.receiveShadow = true; m.material.envMapIntensity = 0.5; } });
    const scatter = (src, n, s0, s1, r0, r1, shadow) => {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, 6.283); if (Math.abs(Math.sin(a)) < 0.32 && Math.cos(a) < 0) continue;
        const o = src.clone(), r = rnd(r0, r1), sc = rnd(s0, s1); o.scale.setScalar(sc); o.position.set(Math.sin(a) * r, -0.02 * sc, Math.cos(a) * r); o.rotation.y = rnd(0, 6.283); prep(o, shadow); scene.add(o);
      }
    };
    scatter(props.rock, 18, 2.2, 6.5, 19.9, 24.6, false);
    scatter(props.boulder, 5, 0.9, 1.6, 22.4, 24.8, true);
    for (const sd of [-1, 1]) {
      const o = props.statue.clone(); prep(o, true); const holder = new THREE.Group(); holder.add(o); scene.add(holder);
      const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()), sc = 6.2 / Math.max(size.x, size.y, size.z);
      holder.scale.setScalar(sc); box.setFromObject(holder); holder.position.set(sd * 9.6 - (box.min.x + box.max.x) / 2, -box.min.y + 0.9, -21.4 - (box.min.z + box.max.z) / 2);
      add(scaleBoxUV(new THREE.BoxGeometry(3, 0.9, 3), 3, 0.9, 3, 3), blockMat, sd * 9.6, 0.45, -21.4);
    }
  }

  // ---------- lights ----------
  const hemi = W.hemi = new THREE.HemisphereLight(0x2b3a5c, 0x0c0a09, 0.3); scene.add(hemi);
  const moon = W.moon = new THREE.DirectionalLight(0x9db8ff, 2.2);
  moon.position.set(-7, 44, -9); moon.castShadow = true;
  moon.shadow.mapSize.set(Q.shadow, Q.shadow); const sc = moon.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 8; sc.far = 70;
  moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.05; moon.shadow.radius = 4; scene.add(moon);
  scene.fog = new THREE.FogExp2(0x06080d, 0.018);

  // moon shaft through the oculus
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x9db8ff) }, uI: { value: 0.16 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vH; void main(){ vH=uv.y; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uI; varying vec3 vN; varying vec3 vV; varying float vH; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6); float h=smoothstep(0.0,0.25,vH)*(0.35+0.65*vH); gl_FragColor=vec4(uColor,f*h*uI); }`
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 9.5, H + 16, 40, 1, true), shaftMat); shaft.position.set(-1.2, (H + 16) / 2, -1.5); shaft.rotation.z = 0.05; shaft.renderOrder = 7; scene.add(shaft);

  // ---------- braziers (outside the walkable ring) ----------
  const bowl = new THREE.LatheGeometry([new THREE.Vector2(0.05, 0), new THREE.Vector2(0.42, 0.12), new THREE.Vector2(0.62, 0.42), new THREE.Vector2(0.66, 0.52), new THREE.Vector2(0.55, 0.52)], 18);
  const coalMat = W.coalMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 8, x = Math.sin(a) * 19.7, z = Math.cos(a) * 19.7;
    add(new THREE.CylinderGeometry(0.08, 0.2, 1.7, 8), ironMat, x, 0.85, z);
    add(bowl, ironMat, x, 1.65, z);
    const coal = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14).rotateX(-Math.PI / 2), coalMat); coal.position.set(x, 2.12, z); scene.add(coal);
    let light = null;
    if (i % (8 / Q.lights) === 0) { light = new THREE.PointLight(0xff7a2e, 60, 26, 1.8); light.position.set(x, 2.9, z); scene.add(light); }
    W.braziers.push({ x, z, light, seed: Math.random() * 10, lit: 1 });
  }

  // ---------- low ground mist ----------
  const ft = softTexture(); W.fogCards = [];
  for (let i = 0; i < Q.fogCards; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, color: 0x334466, opacity: rnd(0.03, 0.06), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    const s = rnd(9, 17), a = rnd(0, 6.283), r = rnd(3, 22); m.scale.set(s * 1.8, s * 0.32, 1); m.position.set(Math.sin(a) * r, s * 0.15 + 0.2, Math.cos(a) * r);
    m.renderOrder = 8; scene.add(m); W.fogCards.push({ m, a, r, sp: rnd(-0.03, 0.03), y: m.position.y, ph: rnd(0, 6) });
  }

  // ---------- moods per boss phase ----------
  const MOODS = {
    1: { fog: 0x06080d, moon: 0x9db8ff, moonI: 2.2, hemi: 0x2b3a5c, fire: [3.6, 1.15, 0.22], light: 0xff7a2e, card: 0x2a3a5c, dens: 0.018, sky: [1.6, 2.1, 3.4] },
    2: { fog: 0x0c0705, moon: 0xd9966c, moonI: 1.3, hemi: 0x2a180f, fire: [3.4, 0.85, 0.12], light: 0xff5a1a, card: 0x5a2c14, dens: 0.022, sky: [3.4, 1.7, 0.7] },
    3: { fog: 0x07040a, moon: 0xb45866, moonI: 1.35, hemi: 0x1c0a14, fire: [2.4, 0.2, 0.26], light: 0xb0283a, card: 0x2a0c18, dens: 0.025, sky: [3.4, 0.35, 0.6] }
  };
  const keys = ['fog', 'moon', 'hemi', 'light', 'card'];
  const cur = { fog: new THREE.Color(), moon: new THREE.Color(), hemi: new THREE.Color(), light: new THREE.Color(), card: new THREE.Color(), fire: [0, 0, 0], sky: [0, 0, 0], moonI: 0, dens: 0 };
  const tgt = { fog: new THREE.Color(), moon: new THREE.Color(), hemi: new THREE.Color(), light: new THREE.Color(), card: new THREE.Color() };
  let mood = MOODS[1];
  W.setMood = (p, instant) => {
    mood = MOODS[p]; for (const k of keys) tgt[k].setHex(mood[k]);
    if (instant) { for (const k of keys) cur[k].copy(tgt[k]); cur.fire = mood.fire.slice(); cur.sky = mood.sky.slice(); cur.moonI = mood.moonI; cur.dens = mood.dens; }
  };
  W.setMood(1, true); W.flare = 0;
  W.setLitAll = v => { for (const b of W.braziers) b.lit = v; };

  W.update = (dt, quality) => {
    W.t += dt; const k = 1 - Math.exp(-1.2 * dt); W.fireNow = cur.fire;
    for (const c of keys) cur[c].lerp(tgt[c], k);
    for (let i = 0; i < 3; i++) { cur.fire[i] += (mood.fire[i] - cur.fire[i]) * k; cur.sky[i] += (mood.sky[i] - cur.sky[i]) * k; }
    cur.moonI += (mood.moonI - cur.moonI) * k; cur.dens += (mood.dens - cur.dens) * k;
    scene.fog.color.copy(cur.fog); scene.fog.density = cur.dens; if (scene.background && scene.background.isColor) scene.background.copy(cur.fog);
    moon.color.copy(cur.moon); moon.intensity = cur.moonI; hemi.color.copy(cur.hemi);
    ocu.material.color.setRGB(cur.sky[0], cur.sky[1], cur.sky[2]); shaftMat.uniforms.uColor.value.copy(cur.moon); W.vg = (W.vg || 0) + ((W.vglow || 0) - (W.vg || 0)) * (1 - Math.exp(-0.5 * dt)); shaftMat.uniforms.uI.value = (0.15 + 0.02 * Math.sin(W.t * 0.7)) * (1 + 1.6 * W.vg); hemi.intensity = 0.3 + 0.25 * W.vg;
    if (W.mirror) W.mirror.material.uniforms.uFog.value = cur.dens;
    { const lv = Math.max(0.03, W.braziers.reduce((a, b) => a + b.lit, 0) / W.braziers.length); coalMat.color.setRGB(cur.fire[0] * 1.2 * lv, cur.fire[1] * 1.2 * lv, cur.fire[2] * 1.2 * lv); }
    W.flare = Math.max(0, W.flare - dt * 0.6);
    const f = cur.fire, fl = 1 + W.flare * 2.5;
    if (W.candles) { for (let i = 0; i < W.candles.length; i++) W.candles[i].intensity = 26 * W.candleLit * (0.86 + 0.14 * Math.sin(W.t * 9 + i * 3) * Math.sin(W.t * 5.3 + i)); for (const f of W.flames) f.visible = W.candleLit > 0.05; }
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
    if (Math.random() < 30 * dt * quality) { const a = rnd(0, 6.283), r = rnd(0, 8); fire.spawn(-1.2 + Math.sin(a) * r, rnd(0.5, 14), -1.5 + Math.cos(a) * r, rnd(-0.15, 0.15), rnd(-0.25, 0.05), rnd(-0.15, 0.15), rnd(4, 7), rnd(0.025, 0.05), cur.moon.r * 1.5, cur.moon.g * 1.5, cur.moon.b * 1.5, 0.7, 0, 0, 0); }
    if (Math.random() < 14 * dt * quality) { const a = rnd(0, 6.283), r = rnd(0, 22); fire.spawn(Math.sin(a) * r, rnd(0, 4), Math.cos(a) * r, rnd(-0.5, 0.5), rnd(0.2, 0.9), rnd(-0.5, 0.5), rnd(3, 6), rnd(0.03, 0.06), f[0], f[1], f[2], 0.9, -0.05, 0.1, 0); }
    for (const c of W.fogCards) { c.a += c.sp * dt; c.m.position.set(Math.sin(c.a) * c.r, c.y + Math.sin(W.t * 0.2 + c.ph) * 0.15, Math.cos(c.a) * c.r); c.m.material.color.copy(cur.card); }
  };
  return W;
}
