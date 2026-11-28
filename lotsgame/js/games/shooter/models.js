// 單位模型：Sketchfab 上 CC-BY 授權的寫實模型，離線烘焙成「一個網格＋一張貼圖」（見 CREDITS.md）。
// 機頭朝 -Z、上方 +Y，長度已縮放成遊戲單位。直升機有可旋轉的旋翼，戰車有可旋轉的砲塔。
import * as THREE from '../../../vendor/three/three.module.js';
import { GLTFLoader } from '../../../vendor/three/GLTFLoader.js';

const BASE = new URL('../../../assets/shooter/units/', import.meta.url).href;
export const UNIT_FILES = ['f22', 'f15', 'a10', 'mig21', 'su34', 'mi24', 'ch47', 't90', 'shilka', 'ural', 'pbr', 'destroyer', 'gun130', 'b52', 'b2'];
const loader = new GLTFLoader();
const cache = new Map();

export async function loadModels(onProgress = () => {}) {
  let done = 0;
  const out = {};
  await Promise.all(UNIT_FILES.map(async (k) => {
    if (!cache.has(k)) cache.set(k, loader.loadAsync(BASE + k + '.glb').then((g) => prepare(g.scene)));
    out[k] = await cache.get(k);
    onProgress(++done / UNIT_FILES.length);
  }));
  return out;
}
function prepare(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const m = o.material;
    if (m.map) { m.map.anisotropy = 4; }
    m.envMapIntensity = 0.9;
  });
  return root;
}

// 旋翼：轉動時半透明的旋轉盤（真實直升機在空中看起來就是一片模糊的圓盤）
const discTex = (() => {
  let t = null;
  return () => {
    if (t) return t;
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
    const gr = g.createRadialGradient(N / 2, N / 2, N * 0.04, N / 2, N / 2, N / 2);
    gr.addColorStop(0, 'rgba(30,30,30,0.5)'); gr.addColorStop(0.15, 'rgba(30,30,30,0.16)'); gr.addColorStop(0.9, 'rgba(40,40,40,0.2)'); gr.addColorStop(0.97, 'rgba(60,60,60,0.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, N, N);
    t = new THREE.CanvasTexture(c); return t;
  };
})();

// 建立一個單位：回傳 Group，userData：mats（受擊閃光用）、rotors、turret
export function makeUnit(M, key, { scale = 1, tint = null } = {}) {
  const src = M[key];
  const g = src.clone(true);
  g.scale.setScalar(scale);
  const mats = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    if (tint) o.material.color.multiply(tint);
    mats.push(o.material);
  });
  const ud = g.userData = { mats, rotors: [], turret: null, key, flash: 0 };
  for (const name of ['rotor', 'rotor2', 'tail']) {
    const r = g.getObjectByName(name);
    if (!r) continue;
    ud.rotors.push({ o: r, tail: name === 'tail' });
    if (name !== 'tail') {
      const box = new THREE.Box3().setFromObject(r.children[0]); const rad = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(rad, 40), new THREE.MeshBasicMaterial({ map: discTex(), transparent: true, depthWrite: false }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; r.add(disc);
    }
  }
  ud.turret = g.getObjectByName('turret');
  return g;
}

// 受擊閃一下：暫時加上暖白自發光
export function flashUnit(u, k) {
  const ud = u.userData;
  if (ud.flashK === k) return;
  ud.flashK = k;
  for (const m of ud.mats) { m.emissive.setRGB(k, k * 0.85, k * 0.6); }
}
// 被擊毀的地面單位：燒焦變黑
export function charUnit(u) {
  for (const m of u.userData.mats) { m.color.multiplyScalar(0.22); m.emissive.setRGB(0, 0, 0); m.roughness = 1; }
}
export function disposeUnit(u) { u.traverse((o) => { if (o.isMesh) o.material.dispose(); }); }

// ---- 道具：旋轉的金屬徽章，正面刻字 ----
const ITEM_STYLE = { V: ['#c8452e', 'V'], L: ['#2f66c4', 'L'], P: ['#b8862a', 'P'], M: ['#3f7d46', 'M'], B: ['#6b4aa0', 'B'], medal: ['#c9a24a', ''] };
const itemCache = {};
export function makeItem(type) {
  if (!itemCache[type]) {
    const [col, ch] = ITEM_STYLE[type];
    const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
    const gr = g.createRadialGradient(N * 0.38, N * 0.34, 4, N / 2, N / 2, N / 2);
    gr.addColorStop(0, '#fff6dc'); gr.addColorStop(0.25, type === 'medal' ? '#f0d58a' : col); gr.addColorStop(1, type === 'medal' ? '#7a5a1c' : '#1a1410');
    g.fillStyle = gr; g.beginPath(); g.arc(N / 2, N / 2, N / 2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,240,200,0.85)'; g.lineWidth = 5; g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 6, 0, Math.PI * 2); g.stroke();
    if (ch) { g.font = '700 72px "LG Latin", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillText(ch, N / 2 + 2, N / 2 + 5); g.fillStyle = '#fff8e6'; g.fillText(ch, N / 2, N / 2 + 3); }
    else { g.fillStyle = 'rgba(90,60,10,0.6)'; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 5; g.save(); g.translate(N / 2, N / 2); g.rotate(a); g.fillRect(-3, -30, 6, 22); g.restore(); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshStandardMaterial({ map: t, metalness: 0.6, roughness: 0.3, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 });
    const rim = new THREE.MeshStandardMaterial({ color: type === 'medal' ? 0xd9b45a : 0xb9b2a0, metalness: 0.9, roughness: 0.25 });
    itemCache[type] = { geo: new THREE.CylinderGeometry(9.5, 9.5, 2.8, 32), mats: [rim, face, face] };
  }
  const { geo, mats } = itemCache[type];
  const m = new THREE.Mesh(geo, mats); m.castShadow = true;
  return m;
}
