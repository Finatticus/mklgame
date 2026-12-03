// 寫實的球桿模型：一號木 / 球道木（流線桿頭、碳纖維般的亮面桿冠、鈦合金桿底、擊球面溝紋）、
// 鐵桿 / 挖起桿（刀背輪廓、凹背、溝紋、緞面鍍鉻）、推桿（Anser 式刀型、黑色擊球面、白色瞄準線）、
// 桿身（鐵桿是鍍鉻鋼桿身、木桿是碳纖維）、有紋路的橡膠握把、桿頸套環
// 座標：先在「設計座標」做（X = 朝目標、Y = 上、Z = 趾端，原點 = 桿身末端），最後轉 180° 成 character.js 的球桿座標（x = 背後、y = 下、z = 趾端）
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const D2R = Math.PI / 180;
let TEX = null;

// 程式畫的貼圖（只做一次）：桿冠的碳纖維編織、握把的紋路
function textures() {
  if (TEX) return TEX;
  const mk = (w, h, draw, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(...rep); return t;
  };
  const carbon = mk(128, 128, (g, w, h) => {
    g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const v = (x + y) % 2 ? 60 : 150, gr = g.createLinearGradient(x * 16, y * 16, x * 16 + ((x + y) % 2 ? 16 : 0), y * 16 + ((x + y) % 2 ? 0 : 16));
      gr.addColorStop(0, `rgb(${v},${v},${v})`); gr.addColorStop(0.5, `rgb(${v + 50},${v + 50},${v + 50})`); gr.addColorStop(1, `rgb(${v},${v},${v})`);
      g.fillStyle = gr; g.fillRect(x * 16, y * 16, 16, 16);
    }
  }, [6, 6]);
  const grip = mk(64, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    // 菱形防滑紋 + 橫向細紋
    g.strokeStyle = '#3a3a3a'; g.lineWidth = 2;
    for (let i = -h; i < h * 2; i += 10) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i + 24); g.stroke(); g.beginPath(); g.moveTo(0, i + 24); g.lineTo(w, i); g.stroke(); }
    g.fillStyle = '#b0b0b0'; for (let i = 0; i < h; i += 4) g.fillRect(0, i, w, 1);
  }, [3, 1]);
  return (TEX = { carbon, grip });
}

// 依三角形的中心點分成多個材質群組
function groupBy(geo, classify, n) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, tri = p.count / 3, buckets = Array.from({ length: n }, () => []);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < tri; t++) {
    a.fromBufferAttribute(p, t * 3); b.fromBufferAttribute(p, t * 3 + 1); c.fromBufferAttribute(p, t * 3 + 2);
    buckets[classify(a.add(b).add(c).multiplyScalar(1 / 3))].push(t);
  }
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(g.attributes)) {
    const src = g.attributes[name], it = src.itemSize, arr = new Float32Array(src.array.length);
    let k = 0;
    for (const B of buckets) for (const t of B) for (let v = 0; v < 3; v++) for (let q = 0; q < it; q++) arr[k++] = src.array[(t * 3 + v) * it + q];
    out.setAttribute(name, new THREE.BufferAttribute(arr, it));
  }
  let start = 0;
  buckets.forEach((B, i) => { out.addGroup(start * 3, B.length * 3, i); start += B.length; });
  return out;
}

// 木桿頭：球體依角度變形成「正面平、後方圓、桿冠往後下斜、桿底平」的形狀
function woodHead(s, loft) {
  const geo = new THREE.SphereGeometry(1, 72, 40);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const back = Math.max(0, -v.x), front = Math.max(0, v.x);
    let x = v.x >= 0 ? 0.016 * Math.pow(front, 0.28) : -0.098 * Math.pow(back, 0.85);
    let z = 0.058 + v.z * 0.06 * (1 - 0.22 * front) * (1 - 0.12 * back);
    let y = v.y >= 0 ? 0.03 * Math.pow(v.y, 0.75) * (1 - 0.45 * back) : -0.031 * Math.pow(-v.y, 0.42);
    // 擊球面往上後仰（桿面角）
    y -= 0; x -= Math.max(0, y + 0.03) * Math.tan(loft) * front;
    p.setXYZ(i, x * s, y * s, (z - 0.058) * s + 0.058 * s);
  }
  geo.computeVertexNormals();
  // 0 = 桿冠、1 = 桿底、2 = 擊球面
  return groupBy(geo, c => (c.x > 0.006 * s ? 2 : c.y > -0.008 * s ? 0 : 1), 3);
}

// 鐵桿 / 挖起桿 / 推桿的輪廓（Z = 趾端、Y = 上）
function bladeShape(wedge) {
  const s = new THREE.Shape(), k = wedge ? 1.06 : 1;
  s.moveTo(0.004, -0.031);
  s.lineTo(0.066 * k, -0.032);
  s.quadraticCurveTo(0.083 * k, -0.031, 0.085 * k, -0.012);
  s.quadraticCurveTo(0.086 * k, 0.018, 0.073 * k, (wedge ? 0.03 : 0.026));
  s.quadraticCurveTo(0.04, 0.016, 0.012, 0.004);
  s.lineTo(0.003, -0.004);
  s.closePath();
  return s;
}
// 擠出後的座標轉成設計座標：擠出方向 → 往後（−X）
const toDesign = new THREE.Matrix4().set(0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1);

function ironHead(wedge, loft, mats) {
  const g = new THREE.Group();
  const body = new THREE.ExtrudeGeometry(bladeShape(wedge), { depth: 0.011, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0014, bevelSegments: 3, curveSegments: 16 });
  body.applyMatrix4(toDesign);
  g.add(new THREE.Mesh(body, mats.head));
  // 凹背：下半部比較厚（周邊配重），背面有一片顏色飾牌
  const cav = new THREE.Shape();
  cav.moveTo(0.012, -0.031); cav.lineTo(0.07, -0.031); cav.quadraticCurveTo(0.08, -0.028, 0.08, -0.016); cav.lineTo(0.014, -0.014); cav.closePath();
  const back = new THREE.ExtrudeGeometry(cav, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0015, bevelSegments: 3 });
  back.applyMatrix4(toDesign); back.translate(-0.011, 0, 0);
  g.add(new THREE.Mesh(back, mats.head));
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.008, 0.04), mats.badge);
  badge.position.set(-0.0225, -0.022, 0.045); g.add(badge);
  // 擊球面溝紋
  for (let i = 0; i < 9; i++) {
    const gv = new THREE.Mesh(new THREE.BoxGeometry(0.0006, 0.0007, 0.048 - Math.max(0, i - 6) * 0.006), mats.groove);
    gv.position.set(0.0017, -0.026 + i * 0.0042, 0.042); g.add(gv);
  }
  // 桿面角：繞趾端方向的軸往後仰（以桿底前緣為支點）；桿頸沿著桿身方向，在 character.js 接
  g.children.forEach(m => { m.position.y += 0.031; m.position.applyAxisAngle(new THREE.Vector3(0, 0, 1), loft); m.rotation.z += loft; m.position.y -= 0.031; });
  return g;
}

function putterHead(mats) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.021, 0.108, 4, 0.004), mats.head);
  body.position.set(-0.01, -0.02, 0.052); g.add(body);
  // 黑色擊球面嵌片、白色瞄準線
  const insert = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.013, 0.07), mats.insert);
  insert.position.set(0.0032, -0.02, 0.052); g.add(insert);
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.0006, 0.0018), mats.sight);
  line.position.set(-0.008, -0.0092, 0.052); g.add(line);
  // 水管型桿頸
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0045, 0.022, 12), mats.head);
  neck.position.set(-0.002, -0.001, 0.006); g.add(neck);
  const bend = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.014, 12), mats.head);
  bend.rotation.x = Math.PI / 2; bend.position.set(-0.002, -0.011, 0.012); g.add(bend);
  return g;
}

// 回傳 { head, shaftMat, gripMat, ferrule }；skin = 球桿皮膚（有的話用皮膚的顏色）
export function realClub(type, skin, skinHead, shaftSkinMat) {
  const T = textures();
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xd2d6da, roughness: 0.2, metalness: 1, clearcoat: 0.2 });
  const satin = new THREE.MeshPhysicalMaterial({ color: 0xbab4aa, roughness: 0.34, metalness: 1 });
  const mats = {
    head: skinHead || (type === 'wedge' ? satin : chrome),
    groove: new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6, metalness: 0.6 }),
    badge: new THREE.MeshStandardMaterial({ color: 0x1d5a3a, roughness: 0.4, metalness: 0.5 }),
    insert: new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.45, metalness: 0.2 }),
    sight: new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 }),
  };
  let head;
  if (type === 'driver' || type === 'wood') {
    const s = type === 'driver' ? 1 : 0.8, loft = (type === 'driver' ? 10.5 : 15) * D2R;
    const crown = skinHead || new THREE.MeshPhysicalMaterial({ color: 0x15171b, roughness: 0.4, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, map: T.carbon });
    const sole = skinHead || new THREE.MeshPhysicalMaterial({ color: 0xa7abb0, roughness: 0.3, metalness: 1 });
    const face = new THREE.MeshPhysicalMaterial({ color: 0x55585e, roughness: 0.42, metalness: 1 });
    head = new THREE.Group();
    head.add(new THREE.Mesh(woodHead(s, loft), [crown, sole, face]));
    // 桿冠上的瞄準記號、桿頸
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.0006, 0.0012), mats.sight);
    mark.position.set(0.004 * s, 0.0215 * s, 0.058 * s); head.add(mark);
  } else if (type === 'putter') head = putterHead(mats);
  else head = ironHead(type === 'wedge', (type === 'wedge' ? 54 : 31) * D2R, mats);
  // 設計座標 → 球桿座標（繞趾端軸轉 180°）
  const wrap = new THREE.Group();
  head.rotation.z = Math.PI;
  wrap.add(head);
  wrap.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const wood = type === 'driver' || type === 'wood';
  const shaftMat = shaftSkinMat || (wood ? new THREE.MeshPhysicalMaterial({ color: 0x2a2d33, roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }) : chrome);
  const gripMat = new THREE.MeshStandardMaterial({ color: skin && skin.grip != null ? skin.grip : 0x2b2b2b, roughness: 0.88, bumpMap: T.grip, bumpScale: 2.2, map: T.grip });
  // 桿頸材質：木桿是黑色亮面、鐵桿 / 挖起桿跟桿頭一樣；推桿有自己的彎頸
  const hoselMat = type === 'putter' ? null : wood ? (skinHead || new THREE.MeshPhysicalMaterial({ color: 0x1a1c20, roughness: 0.3, clearcoat: 1 })) : mats.head;
  return { head: wrap, shaftMat, gripMat, hoselMat };
}
