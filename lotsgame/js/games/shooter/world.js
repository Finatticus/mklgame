// 蒼穹戰機的 3D 場景：攝影機、地形區塊、水面、建築、光影。
// 遊戲邏輯使用畫面座標（寬 360、高 H，y 往下）；這裡負責把畫面座標對應到 3D：
//   空中單位：從攝影機穿過該畫面點的射線，與飛行高度平面（y = 高度）的交點
//   地面單位：地形上的世界座標，投影回畫面座標給邏輯做判定
import * as THREE from '../../../vendor/three/three.module.js';
import { HDRLoader } from '../../../vendor/three/HDRLoader.js';
import { mergeGeometries } from '../../../vendor/three/BufferGeometryUtils.js';
import { Painter, paintDecal, heightAt, chunkProps, snowAtlas, shadowAtlas, TEXTURES, CH, XL, XR, W } from './terrain.js';

export { W };
const TILT = (17 * Math.PI) / 180, FOV = 34, S = 1.25; // S：地面上 1 單位相對畫面中央的放大（視差）
const BASE = new URL('../../../assets/shooter/', import.meta.url).href;
const texLoader = new THREE.TextureLoader();
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const loadImg = (u) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = u; });

// 各關的光線
const LIGHT = {
  olive: { sun: 0xfff0d8, sunI: 3.1, sky: 0xc9dcf0, gnd: 0x4a4430, hemi: 0.75, fog: 0x8fa0a8, exp: 1.0, water: 0x1e4a56 },
  sand: { sun: 0xffe6c2, sunI: 3.4, sky: 0xe4dccb, gnd: 0x6a5232, hemi: 0.8, fog: 0xc8b090, exp: 0.95, water: 0x1e5560 },
  snow: { sun: 0xe8eeff, sunI: 2.6, sky: 0xd4e2f4, gnd: 0x8090a0, hemi: 0.9, fog: 0xb8c6d4, exp: 0.9, water: 0x22404c },
  dark: { sun: 0xffd6ae, sunI: 2.7, sky: 0xa4abb4, gnd: 0x3c3934, hemi: 0.7, fog: 0x6a6c70, exp: 1.0, water: 0x1c3038 },
};

export async function createWorld(canvas, { mobile = false, onProgress = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 9 / 16, 50, 6000);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 3); scene.add(sun); scene.add(sun.target);
  sun.castShadow = true;
  const SM = mobile ? 1024 : 2048;
  sun.shadow.mapSize.set(SM, SM); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  // 太陽從左前上方照下：影子落在右下方
  const SUNDIR = new THREE.Vector3(-0.32, 1, -0.2).normalize();

  // ---- 素材 ----
  const [env, aerial, treesImg, roofs] = await Promise.all([
    once('env', () => new HDRLoader().loadAsync(BASE + 'sky.hdr').then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; return t; })),
    once('aerial', () => Promise.all(TEXTURES.map((n) => loadImg(BASE + n + '.jpg'))).then((a) => Object.fromEntries(TEXTURES.map((n, i) => [n, a[i]])))),
    once('trees', () => loadImg(BASE + 'trees.webp')),
    once('roofs', () => Promise.all(['clay_roof_tiles', 'grey_roof_tiles', 'corrugated_iron', 'red_slate_roof_tiles_01', 'concrete_wall_008'].map((n) => texLoader.loadAsync(BASE + 'tex/' + n + '.jpg')))),
  ]);
  onProgress(0.3);
  const pm = new THREE.PMREMGenerator(renderer);
  const envMap = pm.fromEquirectangular(env).texture; pm.dispose();
  scene.environment = envMap;
  const treeSet = { img: treesImg, snow: snowAtlas(treesImg), shadow: shadowAtlas(treesImg) };
  for (const t of roofs) { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  const roofMats = roofs.slice(0, 4).map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0.05 }));
  roofMats[2].metalness = 0.5; roofMats[2].roughness = 0.5;
  const wallMat = new THREE.MeshStandardMaterial({ map: roofs[4], roughness: 0.9, vertexColors: true });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xd8d6cf, roughness: 0.4, metalness: 0.55 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a8274, roughness: 0.95, flatShading: true });

  // ---- 水面：半透明，法線用程式產生的可拼接波紋 ----
  const waterNormal = makeWaterNormal(256);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x1e4a56, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.86, normalMap: waterNormal, normalScale: new THREE.Vector2(0.28, 0.28), envMapIntensity: 0.85 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4000, 6000), waterMat);
  water.rotation.x = -Math.PI / 2; water.receiveShadow = true; water.renderOrder = 1;
  scene.add(water);

  const W3 = {
    renderer, scene, camera, sun, envMap, H: 640, gap: 280, scroll: 0, stage: null, chunks: new Map(),
    ppu: mobile ? 1.5 : 2.2, mobile,
  };
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), target = new THREE.Vector3();

  // ---- 尺寸與攝影機 ----
  W3.resize = (cw, ch) => {
    const dpr = Math.min(mobile ? 1.6 : 2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr); renderer.setSize(cw, ch, false);
    W3.H = (W * ch) / cw;
    camera.aspect = cw / ch;
    W3.D = W3.H / 2 / Math.tan(((FOV / 2) * Math.PI) / 180);
    // 地面與飛行平面的高度差固定（改變畫面比例時已建好的地形不必重建）
    camera.far = W3.D * 3; camera.near = W3.D * 0.2;
    camera.updateProjectionMatrix();
    place();
    return W3.H;
  };
  // 依捲動距離擺放攝影機：讓地面 d = scroll + H/2 落在畫面中央
  function place() {
    const tz = -(W3.scroll + W3.H / 2) * S + W3.gap * Math.tan(TILT);
    target.set(W / 2, 0, tz);
    camera.position.set(W / 2, Math.cos(TILT) * W3.D, tz + Math.sin(TILT) * W3.D);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    if (W3.shake) camera.position.add(W3.shake);
    // 陰影範圍：可見地面
    const cx = W / 2, cz = tz - W3.gap * Math.tan(TILT);
    sun.position.set(cx + SUNDIR.x * 1500, -W3.gap + SUNDIR.y * 1500, cz + SUNDIR.z * 1500);
    sun.target.position.set(cx, -W3.gap, cz);
    const sc = sun.shadow.camera, hw = W * 0.75, hh = W3.H * 0.82;
    sc.left = -hw; sc.right = hw; sc.top = hh; sc.bottom = -hh; sc.near = 400; sc.far = 3200; sc.updateProjectionMatrix();
    water.position.set(cx, -W3.gap - 1.5, cz);
  }
  // 畫面座標 → 高度 h 的平面
  W3.toPlane = (x, y, h = 0, out = new THREE.Vector3()) => {
    tmp.set((x / W) * 2 - 1, 1 - (y / W3.H) * 2, 0.5).unproject(camera).sub(camera.position);
    const t = (h - camera.position.y) / tmp.y;
    return out.copy(camera.position).addScaledVector(tmp, t);
  };
  // 世界座標 → 畫面座標
  W3.project = (v, out = {}) => { tmp2.copy(v).project(camera); out.x = ((tmp2.x + 1) / 2) * W; out.y = ((1 - tmp2.y) / 2) * W3.H; return out; };
  // 關卡座標（x, d）→ 地面世界座標
  W3.groundAt = (x, d, out = new THREE.Vector3()) => out.set(W / 2 + (x - W / 2) * S, -W3.gap + heightAt(W3.stage, x, d), -d * S);
  W3.heightAt = (x, d) => heightAt(W3.stage, x, d);
  // 畫面座標 → 地面上的關卡座標（近似：先打到地面基準高度，再用高度修正一次）
  W3.screenToGround = (x, y) => {
    const p = W3.toPlane(x, y, -W3.gap, new THREE.Vector3());
    let gx = W / 2 + (p.x - W / 2) / S, d = -p.z / S;
    const h = heightAt(W3.stage, gx, d);
    const p2 = W3.toPlane(x, y, -W3.gap + h, p);
    gx = W / 2 + (p2.x - W / 2) / S; d = -p2.z / S;
    return { x: gx, d };
  };
  W3.unitScale = S;

  // ---- 關卡 ----
  let painter = null;
  W3.setStage = (st) => {
    for (const c of W3.chunks.values()) dropChunk(c);
    W3.chunks.clear();
    W3.stage = st;
    const L = LIGHT[st.pal] || LIGHT.olive;
    sun.color.set(L.sun); sun.intensity = L.sunI; hemi.color.set(L.sky); hemi.groundColor.set(L.gnd); hemi.intensity = L.hemi;
    scene.background = new THREE.Color(L.fog); scene.fog = new THREE.Fog(L.fog, W3.D * 1.5, W3.D * 2.6);
    renderer.toneMappingExposure = L.exp;
    waterMat.color.set(L.water);
    painter = new Painter(st, aerial, treeSet, W3.ppu);
    W3.scroll = 0; place();
  };
  // 可見的地面範圍（d）
  W3.visibleD = () => {
    const top = Math.max(W3.screenToGround(0, 0).d, W3.screenToGround(W, 0).d);
    const bot = Math.min(W3.screenToGround(0, W3.H).d, W3.screenToGround(W, W3.H).d);
    return [bot, top];
  };

  // ---- 地形區塊 ----
  const SEG_X = mobile ? 36 : 48, SEG_D = mobile ? 16 : 22;
  // 建一塊地形分三步，可以分散在三幀做：畫貼圖 → 上傳 GPU → 建網格與建築
  // 畫布轉成 ImageBitmap 是非同步的，瀏覽器可在背景完成點陣化，上傳時就很快
  const toBitmap = (c) => (window.createImageBitmap ? createImageBitmap(c.cv, { imageOrientation: 'flipY' }).then((b) => { c.bmp = b; }).catch(() => { c.bmp = null; c.noBmp = true; }) : (c.noBmp = true));
  function paintChunk(k) { return { k, cv: painter.paint(k, null, 'base'), step: 0 }; }
  function plantChunk(c) { painter.paint(c.k, c.cv, 'trees'); c.step = 1; toBitmap(c); }
  function uploadChunk(c, force) {
    if (!c.bmp && !c.noBmp && !force) return false; // 還在背景處理，下一幀再來
    let tex;
    if (c.bmp) { tex = new THREE.Texture(c.bmp); tex.flipY = false; tex.needsUpdate = true; }
    else tex = new THREE.CanvasTexture(c.cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    renderer.initTexture(tex); c.tex = tex; c.step = 2;
    return true;
  }
  function meshChunk(c) {
    const k = c.k;
    const geo = new THREE.PlaneGeometry((XR - XL) * S, CH * S, SEG_X, SEG_D);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i), lz = pos.getZ(i); // 中心為原點
      const x = (XL + XR) / 2 + lx / S, d = (k + 0.5) * CH - lz / S;
      pos.setY(i, heightAt(W3.stage, x, d));
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: c.tex, roughness: 0.96, metalness: 0, envMapIntensity: 0.35 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(W / 2 + ((XL + XR) / 2 - W / 2) * S, -W3.gap, -(k + 0.5) * CH * S);
    mesh.receiveShadow = true;
    scene.add(mesh);
    c.mesh = mesh;
    c.props = buildProps(k);
    if (c.props) scene.add(c.props);
    c.step = 3;
  }
  function buildChunk(k) { const c = { k, cv: painter.paint(k), step: 1, noBmp: true }; uploadChunk(c, true); meshChunk(c); return c; }
  function dropChunk(c) {
    if (c.mesh) { scene.remove(c.mesh); c.mesh.geometry.dispose(); } // 材質不 dispose：否則著色器程式會被釋放，下一塊要重新編譯而卡頓
    if (c.tex) c.tex.dispose();
    if (c.bmp) c.bmp.close && c.bmp.close();
    if (c.props) { scene.remove(c.props); c.props.traverse((o) => o.isMesh && o.geometry.dispose()); }
  }
  // 建築（牆＋人字形屋頂）、油槽、岩石：每塊合併成少數幾個網格
  function buildProps(k) {
    const P = chunkProps(W3.stage, k);
    if (!P.houses.length && !P.tanks.length && !P.rocks.length) return null;
    const grp = new THREE.Group();
    const walls = [], roofsBy = [[], [], [], []], tanks = [], rocks = [];
    const pal = (W3.stage.pal === 'snow' ? [[0.92, 0.93, 0.94], [0.8, 0.82, 0.84], [0.75, 0.55, 0.5]] : W3.stage.pal === 'dark' ? [[0.55, 0.57, 0.6], [0.68, 0.68, 0.66], [0.5, 0.48, 0.46]] : W3.stage.pal === 'sand' ? [[0.9, 0.82, 0.68], [0.82, 0.72, 0.58]] : [[0.95, 0.92, 0.86], [0.86, 0.82, 0.74], [0.78, 0.74, 0.7]]);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const b of P.houses) {
      const g0 = W3.groundAt(b.x, b.d, new THREE.Vector3());
      const w = b.w * S, l = b.l * S, h = b.h * S;
      const box = new THREE.BoxGeometry(w, h, l); box.translate(0, h / 2 - 1, 0);
      const c = pal[Math.floor(b.tint * pal.length)]; const n = box.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
      box.setAttribute('color', new THREE.BufferAttribute(col, 3));
      // 牆面貼圖依尺寸重複
      const uv = box.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 14, uv.getY(i) * h / 14);
      m4.compose(v.copy(g0), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rot), sc.set(1, 1, 1));
      box.applyMatrix4(m4); walls.push(box);
      const roof = b.flat ? flatRoof(w, l) : gableRoof(w, l, Math.min(w, l) * (b.hangar ? 0.22 : 0.42));
      roof.translate(0, h - 1, 0); roof.applyMatrix4(m4);
      roofsBy[b.flat ? 2 : b.roof].push(roof);
    }
    for (const t of P.tanks) {
      const g0 = W3.groundAt(t.x, t.d, new THREE.Vector3());
      const cyl = new THREE.CylinderGeometry(t.r * S, t.r * S, t.h * S, 28, 1); cyl.translate(g0.x, g0.y + (t.h * S) / 2 - 0.5, g0.z);
      const top = new THREE.SphereGeometry(t.r * S, 28, 6, 0, Math.PI * 2, 0, 0.35); top.scale(1, 0.6, 1); top.translate(g0.x, g0.y + t.h * S - 0.5 - t.r * S * 0.56, g0.z);
      tanks.push(cyl, top);
    }
    for (const r of P.rocks) {
      const g0 = W3.groundAt(r.x, r.d, new THREE.Vector3());
      const ge = new THREE.IcosahedronGeometry(r.s * S, 1);
      const p = ge.attributes.position; for (let i = 0; i < p.count; i++) { const f = 0.75 + Math.abs(Math.sin(p.getX(i) * 3.1 + p.getZ(i) * 2.3 + r.rot)) * 0.4; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.6, p.getZ(i) * f); }
      ge.rotateY(r.rot); ge.translate(g0.x, g0.y, g0.z); rocks.push(ge);
    }
    const add = (list, mat) => { if (!list.length) return; const g = mergeGeometries(list.map((x) => x.index ? x.toNonIndexed() : x), false); if (!g) return; g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; grp.add(m); };
    add(walls, wallMat); roofsBy.forEach((l, i) => add(l, roofMats[i])); add(tanks, tankMat); add(rocks, rockMat);
    return grp;
  }
  // 每幀：確保可見範圍的區塊都已建立（每幀最多新建一塊，開場時一次建完）
  W3.stream = (all = false) => {
    if (!W3.stage) return;
    const [bot, top] = W3.visibleD();
    const k0 = Math.floor((bot - 40) / CH), k1 = Math.floor((top + CH * 0.7) / CH); // 提前約大半塊開始建
    if (all) { for (let k = k0; k <= k1; k++) { const c = W3.chunks.get(k); if (!c) W3.chunks.set(k, buildChunk(k)); else { if (c.step < 1) { painter.paint(c.k, c.cv, 'trees'); c.step = 1; } if (c.step < 2) uploadChunk(c, true); if (c.step < 3) meshChunk(c); } } }
    else {
      // 每幀只做一步
      let busy = false;
      for (const c of W3.chunks.values()) if (c.step < 3) { if (c.step === 0) plantChunk(c); else if (c.step === 1) { if (!uploadChunk(c)) continue; } else meshChunk(c); busy = true; break; }
      if (!busy) for (let k = k0; k <= k1; k++) if (!W3.chunks.has(k)) { W3.chunks.set(k, paintChunk(k)); break; }
    }
    for (const [k, c] of W3.chunks) if (k < k0 - 1 || k > k1 + 1) { dropChunk(c); W3.chunks.delete(k); }
  };
  W3.setScroll = (s) => { W3.scroll = s; place(); };
  // 地面焦痕
  W3.decal = (x, d, r) => {
    const sd = Math.random() * 1e6 | 0;
    for (const c of W3.chunks.values()) if (d > c.k * CH - r && d < (c.k + 1) * CH + r) {
      paintDecal(c.cv, W3.ppu, c.k, x, d, r, sd);
      if (!c.tex) continue;
      if (c.tex.isCanvasTexture || !window.createImageBitmap) { c.tex.needsUpdate = true; continue; }
      const ver = (c.decalVer = (c.decalVer || 0) + 1);
      createImageBitmap(c.cv, { imageOrientation: 'flipY' }).then((b) => {
        if (ver !== c.decalVer || !c.tex) { b.close(); return; } // 連續爆炸時只換最新的一張
        const old = c.tex.image; c.tex.image = b; c.tex.needsUpdate = true; c.bmp = b; if (old && old.close && old !== b) setTimeout(() => old.close(), 100);
      }).catch(() => {});
    }
  };
  W3.tick = (dt, t) => { waterNormal.offset.set((t * 0.012) % 1, (t * 0.02) % 1); };
  W3.render = () => renderer.render(scene, camera);
  W3.dispose = () => { for (const c of W3.chunks.values()) dropChunk(c); renderer.dispose(); waterMat.dispose(); };
  // 預先編譯地形與建築的著色器（城鎮第一次出現時才不會卡一下）
  W3.prewarm = async () => {
    const g = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1);
    const terr = new THREE.MeshStandardMaterial({ map: roofs[4], roughness: 0.96, metalness: 0, envMapIntensity: 0.35 });
    for (const m of [...roofMats, wallMat, tankMat, rockMat, terr]) { const o = new THREE.Mesh(box, m); o.castShadow = o.receiveShadow = true; g.add(o); }
    g.position.set(W / 2, -W3.gap, -(W3.scroll + W3.H / 2) * S); scene.add(g);
    try { await renderer.compileAsync(scene, camera); } catch (e) { /* 沒有 compileAsync 就略過 */ }
    scene.remove(g);
  };
  onProgress(0.4);
  return W3;
}

function gableRoof(w, l, rise) {
  // 屋脊沿長邊
  const along = l >= w, a = along ? w / 2 : l / 2, L = along ? l / 2 : w / 2, o = 0.8;
  const v = [];
  const P = (x, y, z) => (along ? [x, y, z] : [z, y, x]);
  const quad = (p0, p1, p2, p3) => v.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
  quad(P(-a - o, 0, -L - o), P(-a - o, 0, L + o), P(0, rise, L + o), P(0, rise, -L - o));
  quad(P(a + o, 0, L + o), P(a + o, 0, -L - o), P(0, rise, -L - o), P(0, rise, L + o));
  v.push(...P(-a, 0, L), ...P(a, 0, L), ...P(0, rise, L));
  v.push(...P(a, 0, -L), ...P(-a, 0, -L), ...P(0, rise, -L));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  // UV：屋瓦沿坡面，以 10 單位一片貼圖
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const s = along ? z : x, t = Math.hypot(along ? x : z, y); uv[i * 2] = s / 10; uv[i * 2 + 1] = t / 10; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
function flatRoof(w, l) { const g = new THREE.BoxGeometry(w + 0.6, 0.8, l + 0.6); g.translate(0, 0.4, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 10, uv.getY(i) * l / 10); return g; }

// 可拼接的水面波紋法線（多組正弦波疊加）
function makeWaterNormal(N) {
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data;
  const waves = [];
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 44; i++) { const kx = Math.round((r() - 0.5) * 28), ky = Math.round((r() - 0.5) * 28); if (!kx && !ky) continue; waves.push([kx, ky, r() * 6.28, 1 / Math.hypot(kx, ky)]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = 0, dy = 0;
    for (const [kx, ky, ph, a] of waves) { const t = ((kx * x + ky * y) / N) * Math.PI * 2 + ph, cs = Math.cos(t) * a; dx += cs * kx; dy += cs * ky; }
    const nx = -dx * 0.06, ny = -dy * 0.06, l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
    d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(34, 52);
  return t;
}
