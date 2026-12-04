// 寫實畫面（設定裡的「超真實畫面」，所有球場都能用）：實景 HDR 天空與太陽、照片掃描的草地 / 沙材質、掃描樹的替身圖
// 素材都在 assets/real（Poly Haven 與 ambientCG 的 CC0 素材，由 .claude/real-bake 的工具處理過）
//   天空：kloofendal_48d_partly_cloudy_puresky（背景用 4096 的色調對應 JPG，光線用 1k HDR）
//   草：ambientCG Grass008（球道 / 果嶺）、Grass006（長草）、Grass004（深草）；沙：Poly Haven sand_01
//   樹：Poly Haven island_tree_01、tree_small_02，從 16 個方位拍成顏色圖與法線圖（法線 RG + 枝葉深度 B）
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { getSetting } from './config.js';

// 所有球場都能用；由設定裡的「超真實畫面」決定（預設關：比較耗電）
export const isRealCourse = course => !!course && getSetting('real', false) === true;

const BASE = 'assets/real/';
let loading = null;

// 載入一次就留著（換洞不用重新下載）
export function loadReal(world) {
  if (loading) return loading;
  const r = world.renderer;
  const tl = new THREE.TextureLoader();
  const tex = (name, srgb, repeat = true) => new Promise(res => tl.load(BASE + name, t => {
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    res(t);
  }, undefined, () => res(null)));
  loading = (async () => {
    const [meta, hdr, sky, ...maps] = await Promise.all([
      fetch(BASE + 'real.json').then(x => x.json()),
      new Promise(res => new RGBELoader().setDataType(THREE.FloatType).load(BASE + 'sky_env.hdr', res, undefined, () => res(null))),
      tex('sky.jpg', true, false),
      tex('fair_c.jpg', true), tex('fair_n.jpg'), tex('rough_c.jpg', true), tex('rough_n.jpg'),
      tex('deep_c.jpg', true), tex('deep_n.jpg'), tex('sand_c.jpg', true), tex('sand_n.jpg'),
      tex('tree_a_c.webp', true, false), tex('tree_a_n.webp', false, false), tex('tree_b_c.webp', true, false), tex('tree_b_n.webp', false, false),
    ]);
    const [fairC, fairN, roughC, roughN, deepC, deepN, sandC, sandN, treeAC, treeAN, treeBC, treeBN] = maps;
    for (const t of [treeAC, treeBC, treeAN, treeBN]) if (t) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
    const R = { meta, fairC, fairN, roughC, roughN, deepC, deepN, sandC, sandN, trees: { a: [treeAC, treeAN], b: [treeBC, treeBN] } };
    // 天空
    if (sky) { sky.mapping = THREE.EquirectangularReflectionMapping; R.sky = sky; }
    if (hdr) {
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      const pm = new THREE.PMREMGenerator(r);
      R.env = pm.fromEquirectangular(hdr).texture;
      pm.dispose();
      R.sun = sunFromHdr(hdr);
    }
    return R;
  })();
  return loading;
}

// HDR 裡最亮的點就是太陽：換算成方向（和 three.js 的全景貼圖對應方式一致）與顏色
function sunFromHdr(hdr) {
  const { data, width: W, height: H } = hdr.image;
  let best = -1, bi = 0;
  for (let i = 0; i < W * H; i++) {
    const l = data[i * 4] * 0.2126 + data[i * 4 + 1] * 0.7152 + data[i * 4 + 2] * 0.0722;
    if (l > best) { best = l; bi = i; }
  }
  const col = bi % W, row = Math.floor(bi / W);
  const u = (col + 0.5) / W, v = 1 - (row + 0.5) / H;
  const lat = (v - 0.5) * Math.PI, phi = (u - 0.5) * Math.PI * 2;
  const dir = new THREE.Vector3(Math.cos(phi) * Math.cos(lat), Math.sin(lat), Math.sin(phi) * Math.cos(lat)).normalize();
  const c = new THREE.Color(data[bi * 4], data[bi * 4 + 1], data[bi * 4 + 2]);
  const m = Math.max(c.r, c.g, c.b);
  c.multiplyScalar(1 / m);
  return { dir, color: c };
}

// ---------- 地面 ----------
// 顏色圖負責「哪裡是什麼草、什麼顏色」，照片材質負責細節：顏色 × (照片 ÷ 照片平均色)，所以色調照原本的調色、細節是真的草
// 遮罩：R = 沙、G = 果嶺 / 果嶺邊、B = 草的長度與割草條紋（0 = 球道 A 條、0.2 = B 條、0.5 = 長草、0.8 = 深草）
// opt（各球場 / 主題的差異，render.js 給）：rock 陡坡岩石的比例、rockTint、air 遠景的空氣色、grassy [長草, 深草] 是不是草（不是就用沙石的細節）、
//   divots 球道草皮痕、warp 草區交界的扭曲、sat [近, 遠] 彩度、voidOn / voidY / voidCol 浮島岩壁往下淡出
export const plantLike = c => c[1] >= c[0] * 0.88 && c[1] > c[2] * 1.05;
export function realTerrainMaterial(world, colorTex, maskTex, hole, opt = {}) {
  const R = world.real, A = R.meta.avg;
  const m = new THREE.MeshStandardMaterial({ map: colorTex, roughness: 0.9, metalness: 0, envMapIntensity: 0.32 });
  colorTex.channel = 1;
  const tee = hole.tees[0], g = hole.green;
  const mow = new THREE.Vector2(g.u - tee.u, -(g.v - tee.v)).normalize();
  const v3 = a => new THREE.Vector3(...a);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, {
      tMask: { value: maskTex }, tFairC: { value: R.fairC }, tFairN: { value: R.fairN }, tRoughC: { value: R.roughC }, tRoughN: { value: R.roughN },
      tDeepC: { value: R.deepC }, tDeepN: { value: R.deepN }, tSandC: { value: R.sandC }, tSandN: { value: R.sandN },
      uAF: { value: v3(A.fair) }, uAR: { value: v3(A.rough) }, uAD: { value: v3(A.deep) }, uAS: { value: v3(A.sand) }, uMow: { value: mow },
      uGreen: { value: new THREE.Vector4(g.u, g.v, Math.cos(g.rot + 0.4), Math.sin(g.rot + 0.4)) },
      tRock: { value: world.tex.rockD }, uRock: { value: opt.rock ?? 0.35 }, uRockTint: { value: v3(opt.rockTint || [1.08, 0.82, 0.72]) },
      uAir: { value: new THREE.Color(opt.air ?? 0x6b8090) }, uKind: { value: new THREE.Vector2(...(opt.grassy || [1, 1])) },
      uDivot: { value: opt.divots === false ? 0 : 1 }, uWarp: { value: opt.warp ?? 1 }, uSat: { value: new THREE.Vector2(...(opt.sat || [0.84, 0.7])) },
      uVoid: { value: opt.voidOn ? 1 : 0 }, uVoidY: { value: opt.voidY || 0 }, uVoidCol: { value: new THREE.Color(opt.voidCol || 0) },
      uUvM: { value: new THREE.Vector2(1 / (hole.bbox.maxU - hole.bbox.minU), -1 / (hole.bbox.maxV - hole.bbox.minV)) },
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWN; varying vec2 vMaskUv;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);
        vMaskUv = vMapUv;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; varying vec3 vWN; varying vec2 vMaskUv;
        uniform sampler2D tMask, tFairC, tFairN, tRoughC, tRoughN, tDeepC, tDeepN, tSandC, tSandN;
        uniform vec3 uAF, uAR, uAD, uAS; uniform vec2 uMow, uUvM; uniform vec4 uGreen;
        uniform sampler2D tRock; uniform float uRock, uDivot, uWarp, uVoid, uVoidY; uniform vec3 uRockTint, uAir, uVoidCol; uniform vec2 uKind, uSat;
        float sqw(float x){ return clamp(sin(x * 3.14159265 / 3.2) * 5.0, -1.0, 1.0); }
        vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
        float rh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(rh(i), rh(i + vec2(1.0, 0.0)), f.x), mix(rh(i + vec2(0.0, 1.0)), rh(i + vec2(1.0, 1.0)), f.x), f.y); }
        float fbm(vec2 p){ return rn(p) * 0.5 + rn(p * 2.03 + 7.1) * 0.25 + rn(p * 4.1 + 3.3) * 0.125 + rn(p * 8.3 + 1.7) * 0.0625; }
        vec3 rmk; float rDist; vec3 rW;`)
      .replace('#include <map_fragment>', `
        rDist = length(vWPos - cameraPosition);
        vec2 wp = vWPos.xz;
        // 草長的交界不是一條直線：割草機走的邊緣有大小起伏。顏色圖與草長遮罩用扭曲過的位置取樣（果嶺、沙坑的邊不動）
        vec3 mk0 = texture2D(tMask, vMaskUv).rgb;
        vec2 warpM = (vec2(rn(wp / 3.2), rn(wp / 3.2 + 19.7)) - 0.5) * 1.6 + (vec2(rn(wp / 0.8 + 5.1), rn(wp / 0.8 + 33.3)) - 0.5) * 0.45;
        vec2 wuv = vMaskUv + warpM * uWarp * uUvM * (1.0 - mk0.g) * (1.0 - mk0.r);
        rmk = vec3(mk0.r, mk0.g, texture2D(tMask, wuv).b);
        diffuseColor *= texture2D(map, wuv);
        float lvl = rmk.b;
        float wF = 1.0 - smoothstep(0.3, 0.42, lvl), wD = smoothstep(0.62, 0.74, lvl), wR = clamp(1.0 - wF - wD, 0.0, 1.0);
        rW = vec3(wF, wR, wD);
        float gScale = mix(1.7, 0.8, rmk.g);
        // 兩種尺度、旋轉過的取樣，避免一格一格重複的感覺
        vec3 cF = texture2D(tFairC, wp / gScale).rgb / uAF;
        vec3 cF2 = texture2D(tFairC, rot2(wp, 0.7) / 9.0).rgb / uAF;
        vec3 cR = texture2D(tRoughC, rot2(wp, 1.3) / 2.3).rgb / uAR;
        vec3 cD = texture2D(tDeepC, rot2(wp, 2.1) / 2.8).rgb / uAD;
        vec3 cS = texture2D(tSandC, wp / 2.6).rgb / uAS;
        // 不是草的長草區 / 深草區（雪、沙、岩地…）：改用沙石的細節
        cR = mix(cS, cR, uKind.x); cD = mix(cS, cD, uKind.y);
        vec3 det = cF * wF + cR * wR + cD * wD;
        det *= mix(vec3(1.0), cF2, 0.5 * (1.0 - rmk.g));
        // 中距離（十幾到一百公尺）照片細節已經縮到看不見，補一層 2~3 公尺的草叢疏密，地面才不像塑膠
        det *= 1.0 + (rn(rot2(wp, 0.4) / 2.6 + 61.0) - 0.5) * 0.16 * smoothstep(6.0, 30.0, rDist) * (1.0 - rmk.g * 0.7) * (1.0 - rmk.r);
        det = mix(det, cS, rmk.r);
        float rNear = smoothstep(450.0, 20.0, rDist);
        // 近處把照片的明暗對比放大一點（草葉的細節），遠處維持原樣
        det = 1.0 + (det - 1.0) * mix(1.0, 1.7, smoothstep(25.0, 2.0, rDist));
        vec3 k = mix(vec3(1.0), det, mix(0.45, 0.95, rNear));
        diffuseColor.rgb *= clamp(k, 0.35, 2.0);
        // 遠看的草地靠「一塊一塊的色差」：大小不同的明暗與偏黃斑塊（長草、深草更明顯）
        float big = fbm(wp / 26.0), mid = fbm(wp / 6.5 + 13.0), small = fbm(wp / 1.6 + 41.0);
        float roughK = wR + wD;
        float vari = (big - 0.47) * mix(0.22, 0.34, roughK) + (mid - 0.47) * mix(0.12, 0.3, roughK) + (small - 0.47) * 0.14 * roughK;
        vari *= 1.0 - rmk.r * 0.6;
        diffuseColor.rgb *= 1.0 + vari;
        // 球道上打球留下的草皮痕（大約每 100 平方公尺一個）：沙色的補沙、邊緣深一點
        {
          vec2 cell = floor(wp / 1.1), fp = fract(wp / 1.1) - 0.5;
          float on = uDivot * step(0.988, rh(cell + 3.7)) * wF * (1.0 - rmk.g) * (1.0 - rmk.r) * step(lvl, 0.3);
          vec2 q = rot2(fp - (vec2(rh(cell), rh(cell + 1.3)) - 0.5) * 0.5, rh(cell + 2.1) * 6.28) / vec2(0.07, 0.038);
          float d = dot(q, q);
          vec3 sandFill = vec3(0.2, 0.16, 0.095) * (0.8 + 0.4 * rh(cell + 5.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, sandFill, on * smoothstep(1.0, 0.7, d));
          diffuseColor.rgb *= 1.0 - on * 0.25 * smoothstep(1.4, 1.0, d) * smoothstep(0.7, 1.0, d);
        }
        // 乾一點的地方偏黃（深草最明顯，果嶺幾乎沒有）
        float dry = uKind.y * smoothstep(0.55, 0.8, fbm(wp / 14.0 + 77.0)) * mix(0.12, 0.45, wD) * (1.0 - rmk.g) * (1.0 - rmk.r);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.08, 0.7), dry);
        // 割草條紋：草葉倒向的方向不同，順著看較亮、逆著看較暗（真實球道的條紋就是這樣來的）
        // 交界柔和（草葉倒向是漸變的），強度也收斂：真實的條紋是看得出、但不像油漆
        float sgn = mix(-1.0, 1.0, smoothstep(0.05, 0.15, lvl)) * (1.0 - smoothstep(0.24, 0.3, lvl)) - smoothstep(0.24, 0.3, lvl);
        float isGreen = rmk.g * (1.0 - smoothstep(0.3, 0.36, lvl)) * (1.0 - rmk.r);
        float isMow = (1.0 - smoothstep(0.3, 0.4, lvl)) * (1.0 - rmk.r) * (1.0 - isGreen);
        vec3 vd = normalize(vWPos - cameraPosition);
        float vdot = dot(normalize(vd.xz + 1e-5), uMow);
        diffuseColor.rgb *= 1.0 + 0.095 * sgn * (0.35 + 0.65 * abs(vdot)) * sign(vdot) * isMow * smoothstep(700.0, 25.0, rDist) * (0.85 + 0.3 * mid);
        // 細紋：草葉一根一根的顆粒（6 公分、2 公分兩層）。只在畫素夠細時才加，遠處自動淡掉，不會閃
        {
          float fw = length(fwidth(wp));
          float gr1 = (rn(rot2(wp, 0.9) / 0.06) - 0.5) * (1.0 - smoothstep(0.015, 0.05, fw));
          float gr2 = (rn(rot2(wp, 2.3) / 0.022 + 7.0) - 0.5) * (1.0 - smoothstep(0.006, 0.02, fw));
          float shortK = (1.0 - rmk.r) * (wF + isGreen * 0.3);
          diffuseColor.rgb *= 1.0 + (gr1 * 0.16 + gr2 * 0.14) * shortK;
        }
        // 果嶺：兩個方向交錯割（棋盤格），每一條順著看亮、逆著看暗；加一點大片的深淺與斜看時的光澤
        if (isGreen > 0.0) {
          vec2 gq = vec2(wp.x - uGreen.x, -wp.y - uGreen.y);
          float lu = gq.x * uGreen.z - gq.y * uGreen.w, lw = gq.x * uGreen.w + gq.y * uGreen.z;
          vec2 a1 = vec2(uGreen.z, uGreen.w), a2 = vec2(uGreen.w, -uGreen.z);
          vec2 vdn = normalize(vd.xz + 1e-5);
          float st = sqw(lu) * dot(vdn, a1) * 0.6 + sqw(lw) * dot(vdn, a2) * 0.6;
          float gk = isGreen * smoothstep(260.0, 8.0, rDist);
          diffuseColor.rgb *= 1.0 + gk * (0.11 * st + (fbm(wp / 4.5 + 91.0) - 0.47) * 0.09);
          diffuseColor.rgb *= 1.0 + isGreen * 0.1 * pow(1.0 - abs(vd.y), 5.0);
        }
        // 照片裡的草沒有這麼鮮：整體降一點彩度，越遠降越多
        float lu = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(vec3(lu), diffuseColor.rgb, mix(uSat.x, uSat.y, smoothstep(60.0, 600.0, rDist)));
        // 越遠越帶一點空氣的藍灰（大氣透視），比單純的霧自然
        // 陡坡露出岩石（三個方向投影的岩石照片）
        {
          vec3 an = abs(vWN);
          vec3 rk = texture2D(tRock, vWPos.zy / 7.0).rgb * an.x + texture2D(tRock, vWPos.xy / 7.0).rgb * an.z + texture2D(tRock, vWPos.xz / 7.0).rgb * an.y;
          rk /= (an.x + an.y + an.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, rk * uRockTint, smoothstep(0.42, 0.62, 1.0 - vWN.y) * uRock);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, uAir, smoothstep(250.0, 2600.0, rDist) * 0.35);`)
      .replace('#include <fog_fragment>', `float vk = uVoid * smoothstep(uVoidY - 1.0, uVoidY - 12.0, vWPos.y);
        if (vk > 0.0 && vk > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uVoidCol, vk * 0.7);
        #include <fog_fragment>`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.92, 0.74, rmk.g * (1.0 - rmk.r));
        roughnessFactor = mix(roughnessFactor, 0.97, rmk.r);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 wp2 = vWPos.xz;
          vec3 nF = texture2D(tFairN, wp2 / mix(1.7, 0.8, rmk.g)).xyz * 2.0 - 1.0;
          vec3 nR = texture2D(tRoughN, rot2(wp2, 1.3) / 2.3).xyz * 2.0 - 1.0;
          vec3 nD = texture2D(tDeepN, rot2(wp2, 2.1) / 2.8).xyz * 2.0 - 1.0;
          vec3 nS = texture2D(tSandN, wp2 / 2.6).xyz * 2.0 - 1.0;
          vec3 nT = nF * rW.x + mix(nS, nR, uKind.x) * rW.y + mix(nS, nD, uKind.y) * rW.z;
          nT = mix(nT, nS, rmk.r);
          float ns = mix(mix(0.55, 0.3, rmk.g), 1.1, rmk.r) * smoothstep(320.0, 8.0, rDist);
          vec3 wn = normalize(vWN + (vec3(1.0, 0.0, 0.0) * nT.x + vec3(0.0, 0.0, -1.0) * nT.y) * ns);
          normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
        }`);
  };
  return m;
}

// ---------- 樹 ----------
// 每棵樹是一張面向鏡頭的四邊形，依鏡頭所在的方位挑 16 張裡最接近的那張；法線圖讓陽光照在樹冠的哪一面都對，
// 枝葉深度讓樹冠裡面比較暗。陰影：投影時鏡頭換成太陽，四邊形自動轉向太陽，影子的形狀就是從太陽看過去的樹
const REAL_TYPES = new Set(['broad', 'pine', 'maple', 'shrub', 'juniper']);
export const realTreeType = t => REAL_TYPES.has(t.type);

function billboardShader(sh, N, COLS, depthOnly) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vAng; varying vec3 vRightW; varying vec3 vFwdW; attribute float aRec; varying float vRec;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vRec = aRec;
      #ifdef USE_INSTANCING
        mat4 bbM = modelMatrix * instanceMatrix;
        vec3 camL = (inverse(bbM) * vec4(cameraPosition, 1.0)).xyz;
        vec2 bbD = normalize(camL.xz + vec2(1e-5, 0.0));
        vec3 rightL = vec3(bbD.y, 0.0, -bbD.x);
        transformed = rightL * position.x + vec3(0.0, position.y, 0.0);
        vAng = atan(bbD.x, bbD.y);
        vRightW = normalize(mat3(bbM) * rightL);
        vFwdW = normalize(mat3(bbM) * vec3(bbD.x, 0.0, bbD.y));
      #endif`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying float vAng; varying vec3 vRightW; varying vec3 vFwdW; varying float vRec;
      vec2 bbUv;`)
    .replace('#include <map_fragment>', `
      {
        float fa = vAng / 6.2831853 * ${N.toFixed(1)};
        float fi = mod(floor(fa + 0.5) + ${N.toFixed(1)}, ${N.toFixed(1)});
        float cx = mod(fi, ${COLS.toFixed(1)}), cy = floor(fi / ${COLS.toFixed(1)});
        float rows = ${(N / COLS).toFixed(1)};
        bbUv = (vec2(cx, rows - 1.0 - cy) + clamp(vMapUv, 0.003, 0.997)) / vec2(${COLS.toFixed(1)}, rows);
        vec4 tc = texture2D(map, bbUv);
        // 遠處的貼圖縮小時透明度會被平均掉，樹冠變稀：依縮小程度把透明度拉回來
        vec2 px = vMapUv * 512.0;
        float mipL = log2(max(1.0, max(length(dFdx(px)), length(dFdy(px)))));
        tc.a = clamp(tc.a * (1.0 + 0.35 * mipL), 0.0, 1.0);
        // 換色的樹（櫻花、楓紅、雪…）：葉子（偏綠的畫素）改成指定顏色 × 原本的明暗，樹幹維持原色
        float leaf = smoothstep(-0.005, 0.02, tc.g - tc.r) * vRec;
        float ll = dot(tc.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(1.0), vRec) * tc.rgb, diffuseColor.rgb * clamp(ll * 9.0, 0.2, 1.7), leaf);
        diffuseColor.a *= tc.a;
      }`);
  if (!depthOnly) sh.fragmentShader = sh.fragmentShader
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec3 nn = texture2D(tNrm, bbUv).rgb;
        vec2 nxy = nn.rg * 2.0 - 1.0;
        float nz = sqrt(max(0.0, 1.0 - dot(nxy, nxy)));
        vec3 wn = normalize(vRightW * nxy.x + vec3(0.0, 1.0, 0.0) * nxy.y + vFwdW * nz);
        normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
        // 樹冠裡面（離外層越深）越暗：真實的樹冠內部是陰影
        diffuseColor.rgb *= 1.0 - 0.6 * nn.b;
      }`);
}

// recolor(t)：這棵樹的葉子要換成別的顏色（櫻花、楓紅、雪松…）時回傳顏色，否則 null；dark(t)：深色樹種的亮度倍率
export function buildRealTrees(world, hole, g, list, castNear, recolor = null, dark = null) {
  const R = world.real, meta = R.meta.trees;
  const groups = { a: { near: [], far: [] }, b: { near: [], far: [] } };
  for (const t of list) {
    // 寬的樹冠用 island_tree，高瘦的用 tree_small
    const k = t.type === 'shrub' || t.type === 'juniper' || t.r / Math.max(1, t.h) > 0.3 ? 'a' : 'b';
    groups[k][t.near ? 'near' : 'far'].push(t);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (const k of ['a', 'b']) {
    const M = meta[k], [albedo, nrm] = R.trees[k];
    if (!albedo) continue;
    const S = M.S;
    const geo = new THREE.PlaneGeometry(S, S);
    geo.translate(0, S * 0.49, 0);
    const mat = new THREE.MeshStandardMaterial({ map: albedo, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.82, metalness: 0, envMapIntensity: 0.65, alphaToCoverage: true });
    mat.onBeforeCompile = sh => { sh.uniforms.tNrm = { value: nrm }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tNrm;'); billboardShader(sh, M.N, M.COLS, false); };
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: albedo, alphaTest: 0.45 });
    depth.onBeforeCompile = sh => billboardShader(sh, M.N, M.COLS, true);
    for (const which of ['near', 'far']) {
      const L = groups[k][which];
      if (!L.length) continue;
      const geoI = geo.clone(), rec = new Float32Array(L.length);
      const im = new THREE.InstancedMesh(geoI, mat, L.length);
      L.forEach((t, i) => {
        // 樹的高度照遊戲的設定；灌木壓扁成低矮的一叢
        const sc = (t.type === 'shrub' ? Math.max(t.h, 1.6) * 1.3 : t.h) / M.H;
        p.set(t.x, t.y - 0.2, t.z); q.setFromAxisAngle(up, t.rot || 0);
        s.set(sc, t.type === 'shrub' ? sc * 0.55 : sc, sc);
        m4.compose(p, q, s); im.setMatrixAt(i, m4);
        // 每棵樹顏色稍微不同；松樹系偏深綠
        const v = 0.86 + (t.tint || 0.5) * 0.22;
        const rc = recolor && recolor(t);
        if (rc) { c.copy(rc); rec[i] = 1; }
        else if (t.type === 'pine' || t.type === 'juniper') c.setRGB(v * 0.78, v * 0.9, v * 0.78); else c.setRGB(v, v * (0.98 + (t.tint || 0) * 0.05), v * 0.92);
        if (!rc && dark) c.multiplyScalar(dark(t));
        im.setColorAt(i, c);
      });
      geoI.setAttribute('aRec', new THREE.InstancedBufferAttribute(rec, 1));
      im.customDepthMaterial = depth;
      im.castShadow = which === 'near' && castNear;
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.instanceMatrix.needsUpdate = true;
      g.add(im);
    }
  }
}

// 寫實的水：深一點的綠褐色、清楚的天空倒影
export function realWater(m, color = 0x0a1d18) {
  m.color.set(color);
  m.roughness = 0.1;
  m.envMapIntensity = 0.32;
  m.opacity = 0.97;
  m.normalScale.set(0.22, 0.22);
  return m;
}

// ---------- 鏡頭附近的草叢 ----------
// 長草 / 深草區在鏡頭附近長出一叢一叢的 3D 草葉（每叢 8 片），會隨風擺動、越遠越矮最後消失；
// 鏡頭移動超過 6 公尺就在新位置重新種一次（打球時鏡頭通常是跳到下一個球位）
const SURF_TEE = 0, SURF_FAIRWAY = 1, SURF_FRINGE = 2, SURF_ROUGH = 4, SURF_DEEP = 5;
export class NearGrass {
  // opts.short：球道 / 發球台 / 果嶺邊的短草絨毛（只在鏡頭前幾公尺）
  constructor(world, hole, g, count, opts = {}) {
    const radius = opts.radius || 12;
    this.world = world; this.hole = hole; this.R = radius; this.count = count; this.short = !!opts.short;
    // opts.inner：外圈用（鏡頭附近這麼多公尺內留給精細的內圈）；外圈的一叢片數少、草葉寬，遠看一樣是一整片
    this.inner = opts.inner || 0;
    const pos = [], hgt = [], idx = [];
    let base = 0;
    // 長草一叢 12 片、散得開、往外彎（像真的長草被風吹、被自己重量壓彎）；短草一叢 6 片、細、直
    const NB = opts.blades || (opts.short ? 6 : 12), WM = opts.wide || 1;
    for (let b = 0; b < NB; b++) {
      const a = b / NB * Math.PI * 2 + Math.random() * 0.8, off = opts.short ? 0.015 + Math.random() * 0.05 : 0.02 + Math.random() * 0.11;
      const ox = Math.cos(a) * off, oz = Math.sin(a) * off, fa = a + Math.PI / 2 + (Math.random() - 0.5);
      const bend = opts.short ? 0.35 : 0.9;
      const fx = Math.cos(fa), fz = Math.sin(fa), lean = (Math.random() - 0.5) * bend + Math.cos(a) * bend * 0.4, lean2 = (Math.random() - 0.5) * bend + Math.sin(a) * bend * 0.4;
      const hs = 0.6 + Math.random() * 0.4;
      const segs = [0, 0.35, 0.7, 1];
      segs.forEach((h, k) => {
        const w = (opts.short ? 0.0032 : 0.0042) * WM * (1 - h * 0.9);
        const lx = ox + lean * h * h * 0.25, lz = oz + lean2 * h * h * 0.25;
        if (k < 3) { pos.push(lx - fx * w, h * hs, lz - fz * w, lx + fx * w, h * hs, lz + fz * w); hgt.push(h, h); }
        else { pos.push(lx, h * hs, lz); hgt.push(h); }
      });
      // 三段：兩個四邊形 + 頂端三角形
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4, base + 3, base + 5, base + 4, base + 4, base + 5, base + 6);
      base += 7;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aH', new THREE.Float32BufferAttribute(hgt, 1));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geo.setIndex(idx);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, envMapIntensity: opts.short ? 0.25 : 0.4 });
    this.u = { uSun: { value: world.sunDir.clone() }, uTime: { value: 0 }, uWind: { value: new THREE.Vector2() }, uR: { value: radius }, uTip: { value: new THREE.Vector2(...(opts.short ? [0.66, 0.86] : [0.56, 0.9])) } };
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aH; varying float vH; varying float vGlow; uniform float uTime; uniform vec2 uWind; uniform float uR; uniform vec3 uSun;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vH = aH;
          #ifdef USE_INSTANCING
            vec3 ip = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            float fd = distance(ip.xz, cameraPosition.xz);
            transformed.y *= smoothstep(uR, uR * 0.55, fd);
            float ph = ip.x * 0.7 + ip.z * 0.9;
            float sw = (0.35 + 0.65 * sin(uTime * (1.6 + length(uWind) * 0.15) + ph)) * aH * aH;
            transformed.xz += (uWind * 0.012 + vec2(0.012)) * sw;
            // 逆光（看向太陽那一側）的草葉會透光發亮
            vGlow = pow(max(dot(normalize(ip - cameraPosition), uSun), 0.0), 3.0) * aH;
          #endif`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vH; varying float vGlow; uniform vec2 uTip;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb *= mix(uTip.x, uTip.y, vH);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.1, 1.25, 0.6) * vGlow * 0.6;`);
    };
    const im = this.mesh = new THREE.InstancedMesh(geo, mat, count);
    im.frustumCulled = false;
    im.layers.set(1);        // 第 1 層：主鏡頭看得到、水面倒影不畫（省時間）
    im.receiveShadow = true;
    im.castShadow = false;
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    g.add(im);
    this.center = null;
  }

  update(camera, time, windVec) {
    this.u.uTime.value = time;
    if (windVec) this.u.uWind.value.set(windVec[0], windVec[1]);
    // 種在鏡頭前方一點（看得到的地方）
    const f = new THREE.Vector3(); camera.getWorldDirection(f);
    const cx = camera.position.x + f.x * this.R * 0.45, cz = camera.position.z + f.z * this.R * 0.45;
    if (this.center && Math.hypot(cx - this.center[0], cz - this.center[1]) < Math.min(6, this.R * 0.35)) return;
    this.center = [cx, cz];
    const hole = this.hole, world = this.world, im = this.mesh, R = this.R;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    // 只把真的種下去的草叢排在前面，數量設成 count（球道上不長的不畫，省下顯示卡的工作）
    let n = 0;
    const ball = world.ball && world.ball.position;
    for (let i = 0; i < this.count; i++) {
      // 越近越密（每平方公尺的數量大約和距離成反比）：畫面上近處的草才不會稀稀落落，遠處本來就看不清楚
      const a = Math.random() * Math.PI * 2, r = R * Math.pow(Math.random(), 0.8);
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      // 球的周圍留一小圈，球陷在草裡也看得到
      if (ball && (x - ball.x) * (x - ball.x) + (z - ball.z) * (z - ball.z) < 0.09) continue;
      if (this.inner && (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < (this.inner * 0.6) ** 2) continue;
      // 草的顏色跟著地面的顏色圖（各主題的球道、花田、糖果草…都對得上）；不是植物的地面（雪、沙、岩地）不長草
      const gc = world.groundColor ? world.groundColor(x, z) : null;
      if (gc && !gc.plant) continue;
      const sf = hole.surfaceUV(x, -z);
      let h = 0;
      // 球道 1~2 公分、果嶺邊 2~3.5 公分、長草 7~13 公分、深草 13~25 公分
      if (this.short) h = sf === SURF_FAIRWAY || sf === SURF_TEE ? 0.01 + Math.random() * 0.012 : sf === SURF_FRINGE ? 0.02 + Math.random() * 0.015 : 0;
      else if (sf === SURF_ROUGH) h = 0.07 + Math.random() * 0.06;
      else if (sf === SURF_DEEP) h = 0.13 + Math.random() * 0.12;
      else if (sf === SURF_FRINGE) h = Math.random() < 0.35 ? 0.035 + Math.random() * 0.02 : 0;
      if (!h) continue;
      p.set(x, world.meshHeight(x, z) - 0.005, z);
      q.setFromAxisAngle(up, Math.random() * Math.PI * 2);
      const wsc = 0.8 + Math.random() * 0.6;
      if (this.short) s.set(wsc * 0.7, h, wsc * 0.7); else s.set(wsc * (sf === SURF_DEEP ? 1.5 : 1.2), h, wsc * (sf === SURF_DEEP ? 1.5 : 1.2));
      m4.compose(p, q, s); im.setMatrixAt(n, m4);
      const k = Math.random();
      if (gc && !gc.std) { const f = this.short ? 0.8 + k * 0.25 : 0.82 + k * 0.4; c.setRGB(gc.r * f, gc.g * f, gc.b * f); }
      else if (this.short) c.setRGB(0.15 + k * 0.04, 0.24 + k * 0.06, 0.09 + k * 0.03);
      // 顏色要和底下的地面接得上（草葉朝上、太陽直射，比地面亮很多，所以本身要給暗一點）
      else if (sf === SURF_DEEP && k < 0.2) c.setRGB(0.2 + k * 0.3, 0.21 + k * 0.2, 0.08);
      else c.setRGB(0.095 + k * 0.045, 0.165 + k * 0.06, 0.05 + k * 0.025);
      im.setColorAt(n, c);
      n++;
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    im.instanceColor.needsUpdate = true;
  }
}

// ---------- 水面倒影 ----------
// 用鏡面反射（Reflector）把岸邊的樹、天空真的倒映在水面上，再用兩層波紋扭曲倒影、加上太陽的反光；
// 從正上方看比較透（看到深色的水），越斜看越像鏡子（菲涅耳）。每洞只給最大的一兩個水池用（每個倒影要多畫一次場景）
const WaterShader = {
  name: 'DixenWater',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tNormal: { value: null }, uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWPos;
    #include <common>
    void main() { vUv = textureMatrix * vec4(position, 1.0); vWPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform sampler2D tNormal; uniform float uTime; uniform vec3 uSun;
    varying vec4 vUv; varying vec3 vWPos;
    void main() {
      vec2 p = vWPos.xz;
      vec3 n1 = texture2D(tNormal, p * 0.055 + vec2(uTime * 0.011, uTime * 0.007)).xyz * 2.0 - 1.0;
      vec3 n2 = texture2D(tNormal, p * 0.16 - vec2(uTime * 0.008, -uTime * 0.012)).xyz * 2.0 - 1.0;
      vec3 n = normalize(vec3(n1.x + n2.x * 0.6, 7.0, n1.y + n2.y * 0.6));
      vec3 V = normalize(cameraPosition - vWPos);
      float fres = 0.02 + 0.98 * pow(1.0 - max(dot(V, n), 0.0), 5.0);
      vec4 uv = vUv; uv.xy += n.xz * 0.35 * uv.w * 0.06;
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;
      vec3 col = mix(color, refl * 0.92, clamp(fres + 0.12, 0.0, 1.0));
      vec3 R = reflect(-V, n);
      col += vec3(1.0, 0.96, 0.86) * pow(max(dot(R, uSun), 0.0), 500.0) * 8.0;
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
let ReflectorCls = null;
export async function preloadReflector() {
  if (!ReflectorCls) ReflectorCls = (await import('three/addons/objects/Reflector.js')).Reflector;
}
// geo：水平的水面（x, 0, z）；回傳已經放好位置的水面
export function reflectPond(world, geo, level, scale = 0.5, color = 0x0b1f1a) {
  if (!ReflectorCls) return null;
  const g2 = geo.clone();
  g2.rotateX(Math.PI / 2);            // 轉到 XY 平面（Reflector 以 +Z 為法線），網格再轉回水平
  const size = world.renderer.getDrawingBufferSize(new THREE.Vector2());
  const r = new ReflectorCls(g2, { color: new THREE.Color(color), textureWidth: Math.round(size.x * scale), textureHeight: Math.round(size.y * scale), clipBias: 0.003, shader: WaterShader, multisample: 0 });
  r.rotation.x = -Math.PI / 2;
  r.position.y = level + 0.05;
  r.material.uniforms.tNormal.value = world.waterNormal;
  r.material.uniforms.uSun.value.copy(world.sunDir);
  r.receiveShadow = false;
  return r;
}

// ---------- 遠山 ----------
// 半球加上兩層雜訊起伏：山稜線是一團一團的樹冠（不是光滑的圓頂），表面用雜訊畫出深淺不同的樹林與一點點陰影
let hillGeo = null;
export function forestHill() {
  if (!hillGeo) {
    const geo = new THREE.SphereGeometry(1, 120, 36, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = geo.attributes.position, v = new THREE.Vector3();
    const h = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
    const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
      return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w; };
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const a = Math.atan2(v.z, v.x), up = v.y;
      // 大起伏（山的形狀）+ 小起伏（樹冠），山腳不動
      const k = 1 + (n2(a * 3 + 5, up * 3) - 0.5) * 0.22 + (n2(a * 40, up * 22) - 0.5) * 0.05 * up;
      p.setXYZ(i, v.x * k, v.y * k, v.z * k);
    }
    geo.computeVertexNormals();
    geo.userData.shared = true;
    hillGeo = geo;
  }
  // 遠山自己處理空氣感（場景的霧到一兩公里外會整片泛白，像紙板）：只淡淡蓋一層藍灰，還看得出是樹林
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: 0.25, fog: false });
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.56, 0.64, 0.72), clamp(length(vHW - cameraPosition) / 3000.0, 0.0, 1.0) * 0.38);`);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvHW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vHW;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float hn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float c1 = hn(vHW.xz / 18.0), c2 = hn(vHW.xz / 5.0 + 9.0), c3 = hn(vHW.xz / 70.0 + 3.0);
        vec3 tree = mix(vec3(0.05, 0.085, 0.04), vec3(0.11, 0.15, 0.065), c1 * 0.7 + c2 * 0.3);
        tree = mix(tree, vec3(0.13, 0.14, 0.075), smoothstep(0.65, 0.9, c3) * 0.6);
        diffuseColor.rgb = tree * (0.75 + 0.5 * c2);`);
  };
  return { geo: hillGeo, mat };
}
