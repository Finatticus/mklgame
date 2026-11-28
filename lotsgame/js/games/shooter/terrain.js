// 地形：以實拍航照貼圖（Poly Haven，CC0）為底，依關卡資料畫出海岸、河流、道路、田地，
// 樹林用 3D 樹木模型俯視烘焙的圖集（trees.webp）一棵棵種上去，含落影。
// 座標：x 為畫面寬方向（0–360，地形另外向兩側延伸到 XL–XR），d 為飛行距離（越往前越大）。
// 地形切成 CH 長的區塊，每塊畫成一張畫布當 3D 地面的貼圖。城鎮建築、油槽、岩石改由 world.js 以 3D 物件擺放。

export const W = 360, CH = 240, XL = -60, XR = 420;
const TEX_UNITS = 170; // 一張 512 貼圖鋪滿幾個單位

let seedState = 1;
const rnd = () => ((seedState = (seedState * 16807) % 2147483647) / 2147483647);
const seed = (s) => { seedState = (Math.abs(Math.floor(s * 9301 + 49297)) % 2147483646) + 1; };
export function rng(s) { let st = (Math.abs(Math.floor(s * 9301 + 49297)) % 2147483646) + 1; return () => ((st = (st * 16807) % 2147483647) / 2147483647); }

// 沿路徑在某個 d 的 x（路徑點依 d 遞增）
export function pathX(path, d) {
  if (d <= path[0][1]) return path[0][0];
  for (let i = 1; i < path.length; i++) {
    const [x0, d0] = path[i - 1], [x1, d1] = path[i];
    if (d <= d1) { const t = (d - d0) / (d1 - d0), s = t * t * (3 - 2 * t); return x0 + (x1 - x0) * s; }
  }
  return path[path.length - 1][0];
}

// ---------------- 地形高度 ----------------
// 平滑雜訊（值雜訊＋三次內插）
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.1, y * 2.1) * 0.3 + vnoise(x * 4.3, y * 4.3) * 0.15;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const edgeD = (d, x, ph, wav) => d + Math.sin(x * 0.045 + ph + d * 0.01) * wav + Math.sin(x * 0.13 + ph * 2) * wav * 0.35;
const shoreX = (L, d) => pathX(L.shore, d) + Math.sin(d * 0.05) * 6 + Math.sin(d * 0.017) * 10;

// 某點離水面多深（>0 在水裡），沒有水回傳 -1e9
function waterDepth(layers, x, d) {
  let best = -1e9;
  for (const L of layers) {
    if (L.t === 'sea') {
      if (L.side) { if (d < L.from || d > L.to) continue; const sx = shoreX(L, d); best = Math.max(best, L.side === 'left' ? sx - x : x - sx); }
      else { const a = edgeD(L.from, x, 2, 14), b = edgeD(L.to, x, 2, 14); best = Math.max(best, Math.min(d - a, b - d)); }
    } else if (L.t === 'river' && !L.frozen && d >= L.from && d <= L.to) {
      const rx = pathX(L.path, d) + Math.sin(d * 0.04) * 8;
      best = Math.max(best, L.w / 2 - Math.abs(x - rx));
    }
  }
  return best;
}
// 需要壓平的地方（道路、城鎮、基地、跑道）：回傳 0–1，1 表示完全平
function flatness(layers, x, d) {
  let f = 0;
  for (const L of layers) {
    if (L.t === 'road' && d >= L.from - 20 && d <= L.to + 20) f = Math.max(f, 1 - sstep(L.w * 0.6, L.w * 0.6 + 26, Math.abs(x - pathX(L.path, d))));
    else if ((L.t === 'town' || L.t === 'base') && d > L.from - 40 && d < L.to + 40) f = Math.max(f, Math.min(sstep(L.from - 40, L.from, d), 1 - sstep(L.to, L.to + 40, d)) * Math.min(sstep(L.x0 - 30, L.x0, x), 1 - sstep(L.x1, L.x1 + 30, x)));
    else if (L.t === 'runway' && d > L.from - 40 && d < L.to + 40) f = Math.max(f, Math.min(sstep(L.from - 40, L.from, d), 1 - sstep(L.to, L.to + 40, d)) * (1 - sstep(L.w, L.w + 40, Math.abs(x - L.x))));
    else if (L.t === 'fields' && d > L.from && d < L.to && x > L.x0 && x < L.x1) f = Math.max(f, 0.7);
  }
  return f;
}
// 地面高度（遊戲單位，0 為一般地面；水面在 -1.5）
export function heightAt(stage, x, d) {
  const L = stage.terrain, R = stage.relief || { amp: 12, scale: 0.006 };
  const wd = waterDepth(L, x, d);
  let h = fbm(x * R.scale + 13.1, d * R.scale) * R.amp;
  if (R.valley) { const rv = L.find((q) => q.t === 'river'); if (rv) h += R.valley * sstep(40, 190, Math.abs(x - pathX(rv.path, d))) * (0.6 + fbm(x * 0.01, d * 0.01) * 0.8); }
  if (R.dunes) h += (0.5 + 0.5 * Math.sin(x * 0.03 + d * 0.012 + Math.sin(d * 0.004) * 3)) * R.dunes * 2 * (0.5 + fbm(x * 0.02, d * 0.02));
  h *= 1 - flatness(L, x, d);
  if (wd > -30) { const shore = sstep(-30, 0, wd); h = h * (1 - shore) + 1.2 * shore; } // 往岸邊緩降
  if (wd > 0) h = 1.2 - Math.min(14, 2.8 + wd * 0.35); // 水底
  else h = Math.max(h, 0.5); // 陸地一律高於水面（水面是整片的）
  return h;
}

// ---------------- 樹木圖集 ----------------
// trees.webp：4 欄 256 格。kind：fir 冷杉、broad 闊葉、desert 沙漠植物；span 為樹冠寬（公尺）
export const TREE_CELLS = [
  { kind: 'fir', span: 6.68 }, { kind: 'fir', span: 6.51 }, { kind: 'fir', span: 6.51 },
  { kind: 'broad', span: 5.02 }, { kind: 'broad', span: 4.38 }, { kind: 'broad', span: 25.41 },
  { kind: 'desert', span: 0.92 }, { kind: 'desert', span: 1.71 }, { kind: 'desert', span: 1.33 }, { kind: 'desert', span: 2.37 }, { kind: 'desert', span: 1.14 },
];
// 落影用的黑色剪影圖集
export function shadowAtlas(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  return c;
}
// 覆雪版：受光的上表面刷白（在畫布上即時做一次）
export function snowAtlas(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), p = im.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255;
    const s = Math.min(1, Math.max(0, (l - 0.1) * 3.2)) * 0.9;
    p[i] = p[i] * (1 - s) + 232 * s; p[i + 1] = p[i + 1] * (1 - s) + 238 * s; p[i + 2] = p[i + 2] * (1 - s) + 246 * s;
  }
  g.putImageData(im, 0, 0);
  return c;
}

// ---------------- 區塊繪製 ----------------
export class Painter {
  // tex：航照貼圖（Image），trees：{ img, snow }
  constructor(stage, tex, trees, ppu) {
    this.stage = stage; this.tex = tex; this.trees = trees; this.ppu = ppu;
    this.layers = stage.terrain;
    this.pw = Math.ceil((XR - XL) * ppu); this.ph = Math.ceil(CH * ppu);
  }
  // 畫出第 k 塊（d 從 k*CH 到 (k+1)*CH）
  // part：'base' 只畫地面、'trees' 只種樹（可分在兩幀做），省略則全部
  paint(k, canvas, part) {
    let c = canvas;
    if (!c) { c = document.createElement('canvas'); c.width = this.pw; c.height = this.ph; }
    const g = c.getContext('2d');
    g.setTransform(this.ppu, 0, 0, this.ppu, -XL * this.ppu, 0);
    const Y = (d) => (k + 1) * CH - d;
    const d0 = k * CH - 30, d1 = (k + 1) * CH + 30;
    if (part !== 'trees') {
      g.fillStyle = '#4a4636'; g.fillRect(XL, 0, XR - XL, CH);
      for (const L of this.layers) {
        if (L.to != null && (L.to < d0 - 200 || L.from > d1 + 200)) continue;
        seed(k * 31 + (L.seed || 0) + 7);
        const f = PAINT[L.t]; if (f) f(g, L, k, Y, d0, d1, this);
      }
    }
    if (part === 'base') { g.setTransform(1, 0, 0, 1, 0, 0); return c; }
    // 樹林最後畫（蓋在道路邊緣之上），先畫全部落影再畫樹冠
    const trees = [];
    for (const L of this.layers) if (L.t === 'forest' && !(L.to < d0 || L.from > d1)) collectTrees({ ...L, layers: this.layers }, k, d0, d1, trees);
    if (trees.length) drawTrees(g, Y, trees, this.trees);
    g.setTransform(1, 0, 0, 1, 0, 0);
    return c;
  }
  pattern(g, name, k) {
    const img = this.tex[name];
    const p = g.createPattern(img, 'repeat');
    const s = TEX_UNITS / img.width;
    const off = (((k + 1) * CH) % TEX_UNITS + TEX_UNITS) % TEX_UNITS;
    p.setTransform(new DOMMatrix([s, 0, 0, s, 0, off]));
    return p;
  }
}
// 焦痕：直接畫進區塊畫布
export function paintDecal(c, ppu, k, x, d, r, s) {
  const g = c.getContext('2d');
  g.setTransform(ppu, 0, 0, ppu, -XL * ppu, 0);
  const y = (k + 1) * CH - d;
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, 'rgba(16,12,9,0.78)'); gr.addColorStop(0.5, 'rgba(26,20,14,0.5)'); gr.addColorStop(1, 'rgba(30,24,16,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 7; i++) {
    s = (s * 16807) % 2147483647; const a = (s / 2147483647) * Math.PI * 2, l = r * (0.9 + (s % 100) / 160);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.strokeStyle = 'rgba(20,16,12,0.3)'; g.lineWidth = 1; g.stroke();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}

// 帶狀區域的上下邊緣用波浪柔化
function bandPath(g, Y, from, to, d0, d1, wav = 10, ph = 0) {
  const a = Math.max(from, d0 - 40), b = Math.min(to, d1 + 40);
  if (a >= b) return false;
  g.beginPath();
  g.moveTo(XL, Y(a === from ? edgeD(from, XL, ph, wav) : a));
  for (let x = XL; x <= XR; x += 12) g.lineTo(x, Y(a === from ? edgeD(from, x, ph, wav) : a));
  for (let x = XR; x >= XL; x -= 12) g.lineTo(x, Y(b === to ? edgeD(to, x, ph, wav) : b));
  g.closePath();
  return true;
}
function sidePath(g, Y, L, d0, d1) {
  const a = Math.max(L.from, d0 - 40), b = Math.min(L.to, d1 + 40);
  if (a >= b) return false;
  g.beginPath();
  const edgeX = L.side === 'left' ? XL - 20 : XR + 20;
  g.moveTo(edgeX, Y(a));
  for (let d = a; d <= b; d += 8) g.lineTo(shoreX(L, d), Y(d));
  g.lineTo(shoreX(L, b), Y(b)); g.lineTo(edgeX, Y(b));
  g.closePath();
  return true;
}

const PAINT = {
  fill(g, L, k, Y, d0, d1, T) {
    if (!bandPath(g, Y, L.from, L.to, d0, d1, L.wav ?? 12, L.seed || 0)) return;
    g.fillStyle = T.pattern(g, L.tex, k); g.fill();
    if (L.tint) { g.fillStyle = L.tint; g.fill(); }
  },
  // 海：畫成水底（深處偏暗藍綠、近岸是淺灘沙色），真正的水面是 3D 的半透明水
  sea(g, L, k, Y, d0, d1, T) {
    if (L.side) { if (!sidePath(g, Y, L, d0, d1)) return; }
    else if (!bandPath(g, Y, L.from, L.to, d0, d1, 14, 2)) return;
    g.save(); g.clip();
    g.fillStyle = T.pattern(g, 'aerial_beach_01', k); g.fillRect(XL, -20, XR - XL, CH + 40);
    g.fillStyle = 'rgba(14,52,62,0.62)'; g.fillRect(XL, -20, XR - XL, CH + 40);
    g.restore();
    // 浪花：沿海岸線
    const lines = [];
    if (L.side) { const line = []; for (let d = Math.max(L.from, d0 - 40); d <= Math.min(L.to, d1 + 40); d += 8) line.push([shoreX(L, d), Y(d)]); lines.push(line); }
    else for (const e of [L.from, L.to]) { if (e < d0 - 40 || e > d1 + 40 || Math.abs(e) > 8000) continue; const line = []; for (let x = XL - 12; x <= XR + 12; x += 12) line.push([x, Y(edgeD(e, x, 2, 14))]); lines.push(line); }
    for (const line of lines) {
      if (line.length < 2) continue;
      const path = () => { g.beginPath(); line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
      path(); g.lineWidth = 9; g.strokeStyle = 'rgba(210,200,170,0.35)'; g.stroke();
      path(); g.setLineDash([3, 5, 9, 4]); g.lineWidth = 1.4; g.strokeStyle = 'rgba(255,255,255,0.55)'; g.stroke(); g.setLineDash([]);
    }
  },
  river(g, L, k, Y, d0, d1, T) {
    const pts = [];
    for (let d = Math.max(L.from, d0 - 40); d <= Math.min(L.to, d1 + 40); d += 6) pts.push([pathX(L.path, d) + Math.sin(d * 0.04) * 8, d]);
    if (pts.length < 2) return;
    const stroke = (w, style) => { g.beginPath(); pts.forEach(([x, d], i) => (i ? g.lineTo(x, Y(d)) : g.moveTo(x, Y(d)))); g.lineWidth = w; g.strokeStyle = style; g.lineCap = 'round'; g.stroke(); };
    stroke(L.w + 14, 'rgba(70,60,40,0.35)');
    stroke(L.w + 6, T.pattern(g, 'aerial_mud_1', k));
    if (L.frozen) {
      stroke(L.w, 'rgba(214,228,236,0.95)');
      g.setLineDash([14, 7, 4, 9]); stroke(0.8, 'rgba(120,150,170,0.6)'); g.setLineDash([]);
      stroke(L.w * 0.5, 'rgba(180,205,220,0.35)');
    } else { stroke(L.w, '#24362e'); stroke(L.w * 0.5, 'rgba(14,26,24,0.6)'); }
  },
  road(g, L, k, Y, d0, d1, T) {
    const pts = [];
    for (let d = Math.max(L.from, d0 - 40); d <= Math.min(L.to, d1 + 40); d += 6) pts.push([pathX(L.path, d), d]);
    if (pts.length < 2) return;
    const line = () => { g.beginPath(); pts.forEach(([x, d], i) => (i ? g.lineTo(x, Y(d)) : g.moveTo(x, Y(d)))); };
    g.lineCap = 'round';
    line(); g.lineWidth = L.w + 6; g.strokeStyle = 'rgba(40,34,26,0.35)'; g.stroke();
    line(); g.lineWidth = L.w; g.strokeStyle = T.pattern(g, L.tex || 'aerial_asphalt_01', k); g.stroke();
    if (L.dirt) { line(); g.lineWidth = L.w; g.strokeStyle = 'rgba(120,95,60,0.35)'; g.stroke(); }
    else { line(); g.lineWidth = L.w; g.strokeStyle = 'rgba(30,30,32,0.25)'; g.stroke(); }
    if (L.marks) { line(); g.setLineDash([7, 9]); g.lineWidth = 0.8; g.strokeStyle = 'rgba(235,225,190,0.7)'; g.stroke(); g.setLineDash([]); }
  },
  // 田地：每塊田用不同的航照貼圖加上耕作的條紋
  fields(g, L, k, Y, d0, d1, T) {
    const texs = ['aerial_grass_rock', 'dirt_aerial_02', 'aerial_mud_1', 'aerial_grass_rock', 'aerial_sand'];
    const tints = ['rgba(120,140,40,0.35)', 'rgba(150,120,60,0.2)', 'rgba(90,110,40,0.3)', 'rgba(170,160,70,0.32)', 'rgba(110,130,50,0.3)'];
    for (let d = Math.floor(L.from / 50) * 50; d < L.to; d += 50) {
      if (d + 60 < d0 || d - 60 > d1) continue;
      seed(d * 7 + (L.seed || 0));
      let x = L.x0;
      while (x < L.x1) {
        const w = 26 + rnd() * 30, i = (rnd() * texs.length) | 0;
        g.save(); g.translate(x + w / 2, Y(d + 25)); g.rotate((rnd() - 0.5) * 0.06);
        g.fillStyle = T.pattern(g, texs[i], k); g.fillRect(-w / 2, -24, w - 2, 48);
        g.fillStyle = tints[i]; g.fillRect(-w / 2, -24, w - 2, 48);
        // 耕作條紋：用預先做好的條紋圖樣一次鋪上（逐條畫線太慢）
        const light = rnd() < 0.5, vert = rnd() < 0.5;
        g.fillStyle = stripes(g, light, vert); g.fillRect(-w / 2 + 1, -23, w - 4, 46);
        g.strokeStyle = 'rgba(40,36,20,0.3)'; g.lineWidth = 0.8; g.strokeRect(-w / 2, -24, w - 2, 48);
        g.restore();
        x += w;
      }
    }
  },
  // 城鎮：只畫地面（街道與院子），建築是 3D
  town(g, L, k, Y, d0, d1, T) {
    if (L.to < d0 - 40 || L.from > d1 + 40) return;
    g.save();
    g.beginPath(); g.rect(L.x0 - 6, Y(L.to + 6), L.x1 - L.x0 + 12, L.to - L.from + 12); g.clip();
    g.fillStyle = 'rgba(120,112,96,0.35)'; g.fillRect(L.x0 - 6, Y(L.to + 6), L.x1 - L.x0 + 12, L.to - L.from + 12);
    g.strokeStyle = T.pattern(g, 'aerial_asphalt_01', k); g.lineWidth = 6;
    for (let d = L.from; d < L.to; d += 26) { g.beginPath(); g.moveTo(L.x0, Y(d - 3)); g.lineTo(L.x1, Y(d - 3)); g.stroke(); }
    g.restore();
  },
  runway(g, L, k, Y, d0, d1, T) {
    if (L.to < d0 - 40 || L.from > d1 + 40) return;
    g.save();
    g.fillStyle = 'rgba(60,62,58,0.4)'; g.fillRect(L.x - L.w / 2 - 14, Y(L.to + 10), L.w + 28, L.to - L.from + 20);
    g.fillStyle = T.pattern(g, 'aerial_asphalt_01', k); g.fillRect(L.x - L.w / 2, Y(L.to), L.w, L.to - L.from);
    g.fillStyle = 'rgba(20,20,22,0.25)'; g.fillRect(L.x - L.w / 2, Y(L.to), L.w, L.to - L.from);
    g.fillStyle = 'rgba(240,236,220,0.8)';
    for (let d = L.from + 10; d < L.to - 10; d += 26) g.fillRect(L.x - 0.8, Y(d + 12), 1.6, 12);
    g.fillRect(L.x - L.w / 2 + 2, Y(L.to), 1, L.to - L.from); g.fillRect(L.x + L.w / 2 - 3, Y(L.to), 1, L.to - L.from);
    for (let i = -3; i <= 3; i++) if (i) g.fillRect(L.x + i * 4 - 1, Y(L.from + 16), 2, 12);
    g.fillStyle = 'rgba(15,15,15,0.18)'; for (let d = L.from + 30; d < L.to - 30; d += 70) g.fillRect(L.x - 6, Y(d + 30), 12, 30);
    g.restore();
  },
  dunes(g, L, k, Y, d0, d1) {
    for (let d = Math.floor(L.from / 22) * 22; d < L.to; d += 22) {
      if (d < d0 - 30 || d > d1 + 30) continue;
      seed(d * 3 + 5);
      const ph = rnd() * 6, amp = 6 + rnd() * 8;
      g.beginPath();
      for (let x = XL - 10; x <= XR + 10; x += 8) g.lineTo(x, Y(d + Math.sin(x * 0.03 + ph) * amp));
      g.lineWidth = 7; g.strokeStyle = 'rgba(90,60,30,0.12)'; g.stroke();
    }
  },
  // 基地：水泥停機坪（油槽是 3D）
  base(g, L, k, Y, d0, d1, T) {
    if (L.to < d0 - 60 || L.from > d1 + 60) return;
    g.save();
    g.fillStyle = T.pattern(g, 'aerial_asphalt_01', k); g.fillRect(L.x0, Y(L.to), L.x1 - L.x0, L.to - L.from);
    g.fillStyle = 'rgba(150,146,134,0.28)'; g.fillRect(L.x0, Y(L.to), L.x1 - L.x0, L.to - L.from);
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 0.4;
    for (let x = L.x0; x < L.x1; x += 12) { g.beginPath(); g.moveTo(x, Y(L.to)); g.lineTo(x, Y(L.from)); g.stroke(); }
    for (let d = L.from; d < L.to; d += 12) { g.beginPath(); g.moveTo(L.x0, Y(d)); g.lineTo(L.x1, Y(d)); g.stroke(); }
    g.strokeStyle = 'rgba(235,225,160,0.6)'; g.lineWidth = 0.8; g.strokeRect(L.x0 + 3, Y(L.to) + 3, L.x1 - L.x0 - 6, L.to - L.from - 6);
    g.restore();
  },
};

// 田地條紋圖樣（每 2.2 單位一條，畫布座標已縮放 ppu，所以圖樣用 22×22 再縮成 2.2）
const stripeCache = {};
function stripes(g, light, vert) {
  const key = (light ? 'l' : 'd') + (vert ? 'v' : 'h');
  if (!stripeCache[key]) {
    const c = document.createElement('canvas'); c.width = c.height = 22; const x = c.getContext('2d');
    x.fillStyle = light ? 'rgba(255,255,240,0.07)' : 'rgba(0,0,0,0.08)';
    if (vert) x.fillRect(10, 0, 6, 22); else x.fillRect(0, 10, 22, 6);
    stripeCache[key] = c;
  }
  const p = g.createPattern(stripeCache[key], 'repeat'); p.setTransform(new DOMMatrix([0.1, 0, 0, 0.1, 0, 0]));
  return p;
}
// 樹的位置（與舊版相同的格點與種子，讓關卡的樹林形狀不變）
function collectTrees(L, k, d0, d1, out) {
  const cell = 12;
  for (let d = Math.floor(L.from / cell) * cell; d < L.to; d += cell) {
    if (d < d0 - 20 || d > d1 + 20) continue;
    for (let x = Math.floor(XL / cell) * cell; x < XR; x += cell) {
      seed(d * 131 + x * 7 + (L.seed || 0));
      const inside = L.mask ? L.mask(x, d) : true;
      if (!inside || rnd() > (L.density ?? 0.6) * 1.25) continue;
      if (busy(L.layers || [], x, d)) continue;
      const kind = L.palm ? 'broad' : L.snow ? 'fir' : L.kind || (rnd() < 0.35 ? 'fir' : 'broad');
      out.push({ x: x + rnd() * cell, d: d + rnd() * cell, s: 0.8 + rnd() * 0.55, kind, snow: !!L.snow, r: rnd(), rot: rnd() * Math.PI * 2 });
    }
  }
}
const SUN_SH = [0.62, 0.42]; // 落影方向（右下）
// 不種樹的地方：城鎮、基地、跑道、田地、道路、水
function busy(layers, x, d) {
  for (const L of layers) {
    if ((L.t === 'town' || L.t === 'base') && d > L.from - 6 && d < L.to + 6 && x > L.x0 - 6 && x < L.x1 + 6) return L.t === 'base' || hash(x, d) < 0.85; // 固定的雜湊，區塊交界兩邊畫的樹一致
    if (L.t === 'runway' && d > L.from - 10 && d < L.to + 10 && Math.abs(x - L.x) < L.w / 2 + 14) return true;
    if (L.t === 'fields' && d > L.from && d < L.to && x > L.x0 && x < L.x1) return true;
    if (L.t === 'road' && d >= L.from && d <= L.to && Math.abs(x - pathX(L.path, d)) < L.w / 2 + 4) return true;
  }
  return waterDepth(layers, x, d) > -4;
}
function drawTrees(g, Y, trees, T) {
  const C = 256, cols = 4;
  const pick = (t) => { const ids = TREE_CELLS.map((c, i) => (c.kind === t.kind ? i : -1)).filter((i) => i >= 0); return ids[Math.floor(t.r * ids.length)]; };
  trees.sort((a, b) => b.d - a.d);
  for (const pass of [0, 1]) {
    for (const t of trees) {
      const id = pick(t), cell = TREE_CELLS[id];
      // 樹冠直徑（遊戲單位）：冷杉約 11、闊葉約 13，大型闊葉縮小
      const size = (cell.kind === 'fir' ? 11 : cell.kind === 'desert' ? 6 : 13) * t.s;
      const img = pass === 0 ? T.shadow : t.snow ? T.snow : T.img;
      const sx = (id % cols) * C, sy = Math.floor(id / cols) * C;
      g.save(); g.translate(t.x, Y(t.d)); g.rotate(t.rot);
      if (pass === 0) {
        // 落影：用預先做好的黑色剪影圖集（不可用 ctx.filter，會讓畫布在上傳貼圖時卡上數百毫秒）
        g.globalAlpha = 0.5;
        const o = size * (cell.kind === 'fir' ? 0.75 : 0.5);
        g.rotate(-t.rot); g.translate(SUN_SH[0] * o, SUN_SH[1] * o); g.rotate(t.rot);
        g.drawImage(img, sx, sy, C, C, -size / 2, -size / 2, size, size);
        g.globalAlpha = 1;
      } else g.drawImage(img, sx, sy, C, C, -size / 2, -size / 2, size, size);
      g.restore();
    }
  }
}

// ---------------- 3D 物件的擺放（由 world.js 建模） ----------------
// 建築：{ x, d, w, l, h, rot, roof }；油槽：{ x, d, r, h }；岩石：{ x, d, s }
export function chunkProps(stage, k) {
  const d0 = k * CH, d1 = (k + 1) * CH, out = { houses: [], tanks: [], rocks: [] };
  for (const L of stage.terrain) {
    if (L.to != null && (L.to < d0 - 60 || L.from > d1 + 60)) continue;
    if (L.t === 'town') {
      for (let d = L.from; d < L.to; d += 26) {
        if (d < d0 || d >= d1) continue;
        seed(d * 17 + (L.seed || 0));
        for (let x = L.x0; x < L.x1; x += 30 + rnd() * 10) {
          if (L.road && Math.abs(x - pathX(L.road, d)) < 26) continue;
          if (rnd() < 0.38) continue;
          const big = rnd() < 0.15;
          out.houses.push({ x: x + rnd() * 8, d: d + 6 + rnd() * 10, w: (big ? 20 : 11) + rnd() * 10, l: (big ? 16 : 9) + rnd() * 8, h: 6 + rnd() * (L.tall ? 18 : 7), rot: (rnd() - 0.5) * 0.5 + (rnd() < 0.3 ? Math.PI / 2 : 0), roof: (rnd() * 4) | 0, flat: rnd() < (L.flat ?? 0.15), tint: rnd() });
        }
      }
    } else if (L.t === 'base') {
      seed(L.from);
      for (let i = 0; i < (L.tanks || 0); i++) {
        const x = L.x0 + 14 + rnd() * (L.x1 - L.x0 - 28), d = L.from + 14 + rnd() * (L.to - L.from - 28);
        if (d >= d0 && d < d1) out.tanks.push({ x, d, r: 7 + rnd() * 2, h: 6 + rnd() * 3 });
      }
      // 機庫
      seed(L.from * 3);
      if (L.to - L.from > 120 && rnd() < 0.8) { const d = L.from + 40; if (d >= d0 && d < d1) out.houses.push({ x: L.x0 + 30, d, w: 40, l: 30, h: 12, rot: 0, roof: 2, flat: false, tint: 0.2, hangar: true }); }
    } else if (L.t === 'rocks') {
      const n = L.n ?? 10;
      for (let d = Math.floor(L.from / 60) * 60; d < L.to; d += 60) {
        if (d < d0 - 60 || d >= d1) continue;
        seed(d * 11 + (L.seed || 0));
        for (let i = 0; i < n; i++) {
          const x = XL + rnd() * (XR - XL), dd = d + rnd() * 60, s = 2 + rnd() * (L.size || 5);
          if (dd < d0 || dd >= d1) continue;
          if (L.mask && !L.mask(x, dd)) continue;
          out.rocks.push({ x, d: dd, s, rot: rnd() * 6.28 });
        }
      }
    }
  }
  return out;
}

export const TEXTURES = ['aerial_beach_01', 'aerial_grass_rock', 'aerial_sand', 'aerial_rocks_02', 'aerial_asphalt_01', 'snow_field_aerial', 'dirt_aerial_02', 'aerial_ground_rock', 'coast_sand_rocks_02', 'aerial_mud_1'];
