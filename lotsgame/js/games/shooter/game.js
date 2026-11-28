// 蒼穹戰機的遊戲引擎：固定時間步長的邏輯（畫面座標），每幀把狀態同步到 3D 場景。
import * as THREE from '../../../vendor/three/three.module.js';
import { createWorld, W } from './world.js';
import { createFX } from './fx.js';
import { loadModels, makeUnit, flashUnit, charUnit, disposeUnit, makeItem } from './models.js';
import { pathX } from './terrain.js';
import { STAGES } from './stages.js';
import { PLANES } from './planes.js';
import * as audio from '../../audio.js';
import { h } from '../../ui.js';

const DT = 1 / 120;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ang = (x0, y0, x1, y1) => Math.atan2(y1 - y0, x1 - x0);
// 各類單位的飛行高度（世界 y；0 為飛行平面，地面在 -gap）
const ALT = { player: 10, fighter: 0, heavy: -12, heli: -60, boss: -26, item: 14, shot: 18, eshot: 20 };
const MAT_DARK = new THREE.Color(0.55, 0.52, 0.46);

export async function createGame(canvas, { difficulty = 'normal', loadout = {}, seed = Date.now(), hud: hudRoot, onEvent = () => {}, onHud = () => {}, onProgress = () => {} } = {}) {
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  const W3 = await createWorld(canvas, { mobile, onProgress: (k) => onProgress(k * 0.5) });
  const M = await loadModels((k) => onProgress(0.5 + k * 0.5));
  const FX = createFX(W3.scene, { mobile });
  const scene = W3.scene;
  // 預先編譯所有會用到的著色器（避免第一次出現某種單位或道具時卡一下）
  {
    const warm = new THREE.Group();
    for (const k of Object.keys(M)) warm.add(makeUnit(M, k));
    for (const k of ['V', 'L', 'P', 'M', 'B', 'medal']) warm.add(makeItem(k));
    warm.position.set(W / 2, -2000, 0); scene.add(warm);
    try { await W3.renderer.compileAsync(scene, W3.camera); } catch (e) { /* 舊瀏覽器沒有 compileAsync */ }
    // 貼圖也先上傳（否則第一次出現某種單位時才上傳，會頓一下）
    warm.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) for (const t of [m.map, m.emissiveMap]) if (t) W3.renderer.initTexture(t); });
    scene.remove(warm);
    await W3.prewarm();
  }
  const hard = difficulty === 'hard';
  const BS = hard ? 1.22 : 1;
  const PL = PLANES[loadout.plane] || PLANES.f22;
  let rs = (Math.abs(seed) % 2147483646) + 1;
  const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
  const rand = (a, b) => a + Math.random() * (b - a);

  const G = {
    H: 640, scroll: 0, speed: 34, t: 0, stageIdx: 0, stage: null,
    shots: [], eshots: [], enemies: [], items: [], wrecks: [],
    score: 0, state: 'load', stateT: 0, spawnIdx: 0, boss: null, shake: 0, paused: false, banner: null, flash: 0, gOff: 0,
  };
  const P = { x: W / 2, y: 560, alive: true, inv: 0, weapon: 'V', lv: 1, mis: 0, bombs: 3, lives: 3, fireT: 0, misT: 0, deadT: 0, bank: 0, laserOn: 0, laserHits: [], armor: PL.armor, v: null };
  G.P = P;

  // ---------------- HUD（DOM，疊在畫布上） ----------------
  const hudScore = h('b', { class: 'num' }, '00000000');
  const hudLives = h('span');
  const hudWeap = h('small');
  const bossFill = h('i');
  const bossBar = h('div', { class: 'sh-bossbar' }, bossFill);
  const bannerT = h('b'), bannerS = h('small');
  const banner = h('div', { class: 'sh-banner' }, bannerT, bannerS);
  const flashEl = h('div', { class: 'sh-flash' });
  const floats = h('div', { class: 'sh-floats' });
  const hudEl = h('div', { class: 'sh-hud' }, h('div', { class: 'sh-score' }, hudScore, h('div', null, hudLives, hudWeap)), bossBar, banner, floats, flashEl);
  hudRoot && hudRoot.appendChild(hudEl);
  function floatText(x, y, s) {
    const el = h('span', { style: `left:${(x / W) * 100}%;top:${(y / G.H) * 100}%` }, s);
    floats.appendChild(el); setTimeout(() => el.remove(), 1000);
  }
  let lastHud = '';
  function hud() {
    G.ext = G.ext || 0;
    if (G.ext < EXTENDS.length && G.score >= EXTENDS[G.ext]) { G.ext++; P.lives++; audio.play('power', { volume: 0.6, rate: 0.8 }); floatText(P.x, P.y - 30, '增加一架'); }
    hudScore.textContent = String(G.score).padStart(8, '0');
    const key = P.lives + '|' + P.weapon + P.lv + '|' + P.mis + '|' + P.armor;
    if (key !== lastHud) {
      lastHud = key;
      hudLives.textContent = '備用機 ' + Math.max(0, P.lives);
      hudWeap.textContent = (P.weapon === 'V' ? '機砲 ' : '雷射 ') + P.lv + (P.mis ? ' · 飛彈 ' + P.mis : '') + (PL.armor ? (P.armor ? ' · 裝甲' : '') : '');
    }
    onHud({ score: G.score, lives: P.lives, bombs: P.bombs, stage: G.stageIdx + 1, weapon: P.weapon, lv: P.lv, mis: P.mis });
  }
  function showBanner(title, sub, warn) { G.banner = { t: 0 }; bannerT.textContent = title; bannerS.textContent = sub; banner.classList.toggle('warn', !!warn); banner.classList.add('show'); }

  // ---------------- 畫布尺寸 ----------------
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    G.H = W3.resize(r.width, r.height);
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(canvas);

  // ---------------- 操作 ----------------
  let drag = null;
  const keys = new Set();
  const toUnits = (e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * G.H }; };
  const onDown = (e) => { if (G.paused) return; const p = toUnits(e); drag = { id: e.pointerId, sx: p.x, sy: p.y, px: P.x, py: P.y }; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); e.preventDefault(); };
  const onMove = (e) => {
    if (!drag || drag.id !== e.pointerId || !P.alive) return;
    const p = toUnits(e);
    const k = 1.25 * PL.speed; // 手指移動 1 公分，飛機移動 1.25 公分，手指不會擋住機身
    P.tx = clamp(drag.px + (p.x - drag.sx) * k, 14, W - 14);
    P.ty = clamp(drag.py + (p.y - drag.sy) * k, 34, G.H - 24);
  };
  const onUp = (e) => { if (drag && drag.id === e.pointerId) drag = null; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  const kd = (e) => { keys.add(e.key.toLowerCase()); if (e.key === ' ' || e.key.toLowerCase() === 'x') { bomb(); e.preventDefault(); } if (e.key.startsWith('Arrow')) e.preventDefault(); };
  const ku = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

  // ---------------- 關卡 ----------------
  function clearVisuals() {
    for (const e of G.enemies) dropVisual(e);
    for (const it of G.items) it.v && scene.remove(it.v);
    for (const w of G.wrecks) { scene.remove(w.v); disposeUnit(w.v); }
    G.wrecks = [];
    FX.clear();
  }
  function startStage(i, carry) {
    clearVisuals();
    const st = STAGES[i];
    G.stageIdx = i; G.stage = st;
    W3.setStage(st);
    G.scroll = 0; G.speed = st.speed; G.spawnIdx = 0; G.boss = null;
    W3.setScroll(0); W3.stream(true);
    G.shots = []; G.eshots = []; G.enemies = []; G.items = [];
    if (carry) Object.assign(P, carry);
    Object.assign(P, { x: W / 2, y: G.H + 30, tx: W / 2, ty: G.H - 100, alive: true, inv: 3, deadT: 0, armor: PL.armor });
    if (!P.v) { P.v = makeUnit(M, PL.model); scene.add(P.v); }
    G.state = 'intro'; G.stateT = 0;
    showBanner(st.title, st.sub);
    hud();
  }
  const snapshot = () => ({ stage: G.stageIdx, score: G.score, lives: P.lives, bombs: P.bombs, weapon: P.weapon, lv: P.lv, mis: P.mis });
  // 分數達到 10 萬、30 萬各加一架
  const EXTENDS = [100000, 300000];

  // ---------------- 敵人 ----------------
  const pal = () => G.stage.pal;
  function addEnemy(e) {
    e.t = 0; e.flash = 0; e.fire = e.fire || 0; e.maxhp = e.hp; e.rot = e.rot ?? Math.PI; e.bank = 0;
    G.enemies.push(e);
    return e;
  }
  // 地面單位：關卡座標 → 畫面座標
  const gp = new THREE.Vector3(), sp = {};
  function groundScreen(e) { W3.groundAt(e.gx, e.d, gp); W3.project(gp, sp); e.x = sp.x; e.y = sp.y; }

  // 隨機變化：鏡像路線、偏移位置、偶爾更換運輸機攜帶的道具
  const MIRROR = { curveL: 'curveR', curveR: 'curveL', swoopL: 'swoopR', swoopR: 'swoopL' };
  function vary(s) {
    const o = { ...s };
    if (o.type === 'fighter' && rnd() < 0.5) { if (MIRROR[o.path]) o.path = MIRROR[o.path]; if (o.x != null) o.x = W - o.x; }
    if ((o.type === 'heli' || o.type === 'heavy') && o.x != null) o.x = clamp(o.x + (rnd() - 0.5) * 50, 40, W - 40);
    if (o.type === 'heli' && o.carrier && rnd() < 0.25) o.drop = ['W', 'M', 'B', 'P'][(rnd() * 4) | 0];
    if (o.type === 'fighter' && rnd() < 0.15) o.n = (o.n || 1) + 1;
    return o;
  }
  const SPAWN = {
    fighter(s) {
      const n = s.n || 1;
      for (let i = 0; i < n; i++) addEnemy({ kind: 'fighter', air: true, hp: hard ? 4 : 3, r: 11, score: 200, model: 'mig21', path: s.path || 'dive', x0: s.x ?? rand(40, W - 40), delay: i * (s.gap ?? 0.35), i, shoot: s.shoot ?? 0.5, x: -999, y: -999 });
    },
    heavy(s) { addEnemy({ kind: 'heavy', air: true, hp: hard ? 34 : 28, r: 17, score: 1500, model: 'su34', x: s.x ?? W / 2, y: -40, ty: s.ty ?? 130, stay: s.stay ?? 5, drop: s.drop }); },
    heli(s) { addEnemy({ kind: 'heli', air: true, hp: s.carrier ? 10 : 12, r: 13, score: 600, model: s.carrier ? 'ch47' : 'mi24', x: s.x ?? rand(60, W - 60), y: -40, ty: s.ty ?? rand(90, 200), stay: s.stay ?? 4.5, drop: s.carrier ? (s.drop || 'W') : null, carrier: !!s.carrier }); },
    tank(s) {
      const n = s.n || 1;
      for (let i = 0; i < n; i++) addEnemy({ kind: 'tank', ground: true, hp: 9, r: 10, score: 400, model: 't90', gx: s.x ?? 180, d: s.d + G.gOff + 30 + i * 26, road: s.road, vd: s.vd ?? -8, rot: s.road ? Math.PI : (s.rot ?? Math.PI), trot: Math.PI, drop: s.drop });
    },
    aa(s) { addEnemy({ kind: 'aa', ground: true, hp: 16, r: 10, score: 700, model: 'shilka', gx: s.x, d: s.d + G.gOff + 30, trot: Math.PI, rot: Math.PI }); },
    boat(s) { addEnemy({ kind: 'boat', ground: true, hp: 18, r: 14, score: 900, model: 'pbr', gx: s.x, d: s.d + G.gOff + 40, vd: s.vd ?? 14, vx: s.vx || 0, rot: 0, trot: Math.PI, wake: true, drop: s.drop }); },
    truck(s) {
      const n = s.n || 3;
      for (let i = 0; i < n; i++) addEnemy({ kind: 'truck', ground: true, hp: 4, r: 8, score: 300, model: 'ural', gx: s.x ?? 180, d: s.d + G.gOff + 30 + i * 22, road: s.road, vd: s.vd ?? 18, rot: 0, drop: i === n - 1 ? (s.drop || 'P') : null });
    },
    boss(s) { G.boss = makeBoss(s.kind); G.enemies.push(G.boss); G.state = 'boss'; showBanner(G.stage.bossName, '注意', true); },
  };

  const PATHS = {
    dive: (e, t) => ({ x: e.x0 + Math.sin(t * 1.6 + e.i) * 18, y: -20 + t * 150 }),
    curveL: (e, t) => { const a = t * 0.9; return { x: -20 + Math.sin(a) * 260, y: -20 + (1 - Math.cos(a)) * 300 }; },
    curveR: (e, t) => { const a = t * 0.9; return { x: W + 20 - Math.sin(a) * 260, y: -20 + (1 - Math.cos(a)) * 300 }; },
    vee: (e, t) => { const y = -20 + t * 170; return { x: e.x0 + (e.i % 2 ? 1 : -1) * Math.ceil(e.i / 2) * 22, y }; },
    swoopL: (e, t) => (t < 1.4 ? { x: e.x0, y: -20 + t * 160 } : { x: e.x0 - (t - 1.4) * 170, y: 204 - (t - 1.4) * 60 }),
    swoopR: (e, t) => (t < 1.4 ? { x: e.x0, y: -20 + t * 160 } : { x: e.x0 + (t - 1.4) * 170, y: 204 - (t - 1.4) * 60 }),
    loop: (e, t) => { if (t < 1.2) return { x: e.x0, y: -20 + t * 170 }; const a = (t - 1.2) * 2.4; return { x: e.x0 + Math.sin(a) * 50 * (e.x0 < W / 2 ? 1 : -1), y: 184 + Math.cos(a) * -50 + 50 - (t > 3.8 ? (t - 3.8) * 260 : 0) }; },
    straight: (e, t) => ({ x: e.x0, y: -20 + t * 220 }),
  };

  // 子彈：kind 決定大小與顏色
  function bullet(x, y, a, spd, kind = 'ebSmall', r = 3) { G.eshots.push({ x, y, vx: Math.cos(a) * spd * BS, vy: Math.sin(a) * spd * BS, sp: kind, r, rot: a }); }
  function aimed(x, y, spd, n = 1, spread = 0.18, kind, r) { const a = ang(x, y, P.x, P.y); for (let i = 0; i < n; i++) bullet(x, y, a + (i - (n - 1) / 2) * spread, spd, kind, r); }
  function ring(x, y, n, spd, off = 0, kind, r) { for (let i = 0; i < n; i++) bullet(x, y, off + (i / n) * TAU, spd, kind, r); }
  const onScreen = (e, m = 10) => e.y > -m && e.y < G.H + m && e.x > -m && e.x < W + m;

  function updateEnemy(e, dt) {
    e.t += dt; if (e.flash > 0) e.flash -= dt;
    if (e.ground && e.kind !== 'boss') {
      if (e.road) { e.d += (e.vd || 0) * dt; const nx = pathX(e.road, e.d + Math.sign(e.vd || 1) * 4), x0 = pathX(e.road, e.d); e.gx = x0; e.rot = (e.vd || 1) > 0 ? Math.atan2(nx - x0, 4) : Math.PI + Math.atan2(x0 - nx, 4); }
      else if (e.vd) { e.d += e.vd * dt; e.gx += (e.vx || 0) * dt; }
      groundScreen(e);
    }
    switch (e.kind) {
      case 'fighter': {
        const t = e.t - e.delay; if (t < 0) { e.x = -999; return; }
        const p = PATHS[e.path](e, t), dx = p.x - e.x, dy = p.y - e.y;
        if (e.x > -900) { const nr = Math.atan2(dy, dx) + Math.PI / 2; let dr = nr - e.rot; while (dr > Math.PI) dr -= TAU; while (dr < -Math.PI) dr += TAU; e.bank += (clamp(dr / dt * 0.05, -1, 1) - e.bank) * Math.min(1, dt * 6); e.rot = nr; }
        e.x = p.x; e.y = p.y;
        if (!e.shot && t > e.shoot && onScreen(e) && e.y < G.H * 0.6) { e.shot = true; aimed(e.x, e.y, 120); }
        if (t > 1 && !onScreen(e, 40)) e.dead = 'gone';
        break;
      }
      case 'heavy': {
        if (e.t < 1.5) e.y += (e.ty - e.y) * Math.min(1, dt * 2.2) + 0.4;
        else if (e.t < 1.5 + e.stay) { e.x += Math.sin(e.t * 0.9) * 22 * dt; if ((e.fire -= dt) <= 0) { e.fire = 1.3; if (e.t % 2.6 < 1.3) aimed(e.x, e.y + 12, 115, hard ? 7 : 5, 0.2, 'ebMid', 4); else { aimed(e.x - 10, e.y + 6, 150, 1, 0, 'ebNeedle', 3); aimed(e.x + 10, e.y + 6, 150, 1, 0, 'ebNeedle', 3); } } }
        else { e.y -= 90 * dt; if (e.y < -50) e.dead = 'gone'; }
        e.rot = Math.PI; e.bank = Math.sin(e.t * 0.9) * 0.15;
        break;
      }
      case 'heli': {
        if (e.t < 1.4) e.y += (e.ty - e.y) * Math.min(1, dt * 2.5) + 0.5;
        else if (e.t < 1.4 + e.stay) { e.x += Math.sin(e.t * 1.3) * 16 * dt; if (!e.carrier && (e.fire -= dt) <= 0) { e.fire = 1.6; e.burst = 3; } if (e.burst > 0 && (e.bt = (e.bt || 0) - dt) <= 0) { e.bt = 0.12; e.burst--; aimed(e.x, e.y + 8, 140, 1, 0, 'ebSmall', 3); muzzleAir(e, 0, -12); } }
        else { e.y -= 70 * dt; e.x += (e.x < W / 2 ? -1 : 1) * 40 * dt; if (e.y < -50) e.dead = 'gone'; }
        e.rot = Math.PI + clamp((P.x - e.x) * 0.004, -0.4, 0.4); e.bank = Math.sin(e.t * 1.3) * 0.12;
        break;
      }
      case 'tank': case 'aa': case 'boat': {
        e.trot = ang(e.x, e.y, P.x, P.y) + Math.PI / 2;
        if (onScreen(e, -8) && e.y < G.H - 60 && (e.fire -= dt) <= 0) {
          e.fire = e.kind === 'aa' ? 1.5 : rand(1.6, 2.6);
          const a = e.trot - Math.PI / 2, mx = e.x + Math.cos(a) * 12, my = e.y + Math.sin(a) * 12;
          if (e.kind === 'aa') { e.burst = 4; } else aimed(mx, my, e.kind === 'boat' ? 110 : 100, e.kind === 'boat' ? 3 : 1, 0.22, 'ebMid', 4);
          e.muzzle = 0.1;
        }
        if (e.burst > 0 && (e.bt = (e.bt || 0) - dt) <= 0) { e.bt = 0.1; e.burst--; aimed(e.x, e.y, 150, 2, 0.08, 'ebSmall', 3); e.muzzle = 0.06; }
        if (e.muzzle > 0) e.muzzle -= dt;
        if (e.y > G.H + 50 || (e.y < -200 && e.vd > 0)) e.dead = 'gone';
        break;
      }
      case 'truck': if (e.y > G.H + 50 || e.y < -260) e.dead = 'gone'; break;
      case 'boss': updateBoss(e, dt); break;
      default: break;
    }
  }

  // ---------------- 頭目 ----------------
  function part(ox, oy, sp, hp, r, extra = {}) { return { ox, oy, sp, hp, maxhp: hp, r, rot: Math.PI, flash: 0, dead: false, fire: rand(0.5, 1.5), ...extra }; }
  function makeBoss(kind) {
    const k = hard ? 1.25 : 1;
    const B = { kind: 'boss', boss: kind, air: false, x: W / 2, y: -180, t: 0, flash: 0, phase: 1, rot: 0, fire: 2, parts: [], r: 30, score: 30000 };
    if (kind === 'cruiser') Object.assign(B, { hp: 420 * k, r: 26, ty: 210, ground: true, parts: [part(0, -84, 'bigTurret', 60 * k, 12), part(0, -56, 'bigTurret', 60 * k, 12), part(0, 50, 'bigTurret', 60 * k, 12), part(0, 78, 'boatTurret', 30 * k, 8)] });
    if (kind === 'tank') Object.assign(B, { hp: 520 * k, r: 34, ty: 220, ground: true, parts: [part(0, -6, 'main', 110 * k, 16, { main: true }), part(-27, 30, 'bossTurretSmall', 40 * k, 9), part(27, 30, 'bossTurretSmall', 40 * k, 9)] });
    if (kind === 'fortress') Object.assign(B, { ground: true, hp: 560 * k, r: 18, ty: 220, core: true, parts: [part(-80, -55, 'bigTurret', 70 * k, 12), part(80, -55, 'bigTurret', 70 * k, 12), part(-80, 60, 'bigTurret', 70 * k, 12), part(80, 60, 'bigTurret', 70 * k, 12)] });
    if (kind === 'bomber') Object.assign(B, { air: true, hp: 600 * k, r: 18, ty: 180, parts: [part(-69, -5, 'engine', 55 * k, 12, { eng: true }), part(-39, -28, 'engine', 55 * k, 12, { eng: true }), part(39, -28, 'engine', 55 * k, 12, { eng: true }), part(69, -5, 'engine', 55 * k, 12, { eng: true })] });
    if (kind === 'wing') Object.assign(B, { air: true, hp: 900 * k, r: 22, ty: 175, core: true, parts: [part(-118, 22, 'bigTurret', 60 * k, 12), part(-62, -6, 'bossTurretSmall', 45 * k, 9), part(62, -6, 'bossTurretSmall', 45 * k, 9), part(118, 22, 'bigTurret', 60 * k, 12), part(-28, 26, 'aa', 40 * k, 9), part(28, 26, 'aa', 40 * k, 9)] });
    B.maxhp = B.hp;
    for (const p of B.parts) { p.x = B.x + p.ox; p.y = B.y + p.oy; }
    return B;
  }
  function updateBoss(B, dt) {
    if (B.y < B.ty) { B.y += Math.max(20, (B.ty - B.y) * 0.9) * dt; if (B.y >= B.ty) { B.y = B.ty; B.ready = true; } }
    const ready = B.ready;
    if (B.hp < B.maxhp * 0.5 && B.phase === 1) { B.phase = 2; G.shake = 0.5; audio.play('bigboom', { volume: 0.6 }); }
    B.x = W / 2 + Math.sin(B.t * 0.35) * (B.boss === 'fortress' ? 0 : B.boss === 'cruiser' ? 30 : 46);
    if (B.air) B.rot = Math.sin(B.t * 0.7) * 0.04;
    for (const p of B.parts) {
      p.x = B.x + p.ox; p.y = B.y + p.oy;
      if (p.dead) continue;
      p.flash > 0 && (p.flash -= dt);
      p.rot = p.eng ? 0 : ang(p.x, p.y, P.x, P.y) + Math.PI / 2;
      if (!ready) continue;
      if ((p.fire -= dt) <= 0) {
        if (p.main) { p.fire = B.phase === 2 ? 1.4 : 2; aimed(p.x, p.y + 10, 120, 3, 0.26, 'ebBig', 6); }
        else if (p.eng) { p.fire = 2.2; bullet(p.x, p.y + 14, Math.PI / 2, 70, 'ebBig', 6); aimed(p.x, p.y + 14, 130, 2, 0.4, 'ebMid', 4); }
        else if (p.sp === 'aa') { p.fire = 1.6; p.burst = 5; }
        else { p.fire = rand(1.4, 2.2) / (B.phase === 2 ? 1.3 : 1); aimed(p.x, p.y, 125, 2, 0.12, 'ebMid', 4); }
        p.muzzle = 0.1;
      }
      if (p.muzzle > 0) p.muzzle -= dt;
      if (p.burst > 0 && (p.bt = (p.bt || 0) - dt) <= 0) { p.bt = 0.09; p.burst--; aimed(p.x, p.y, 160, 1, 0, 'ebNeedle', 3); }
    }
    if (!ready) return;
    B.fire -= dt;
    if (B.fire <= 0) {
      const ph2 = B.phase === 2;
      switch (B.boss) {
        case 'cruiser': B.fire = ph2 ? 1.6 : 2.4; ring(B.x, B.y + 12, hard ? 22 : 16, 85, B.t, 'ebSmall', 3); if (ph2) B.ring2 = 0.3; break;
        case 'tank': B.fire = ph2 ? 1.3 : 2; for (let i = -2; i <= 2; i++) bullet(B.x + i * 12, B.y + 40, Math.PI / 2 + i * 0.12, 105, 'ebMid', 4); break;
        case 'fortress': B.fire = 0.12; B.spin = (B.spin || 0) + (ph2 ? 0.37 : 0.29); for (let k = 0; k < (ph2 ? 4 : 3); k++) bullet(B.x, B.y, B.spin + (k * TAU) / (ph2 ? 4 : 3), 80, 'ebSmall', 3); if (B.t % 6 > 4.5) B.fire = 0.4; break;
        case 'bomber': B.fire = ph2 ? 1 : 1.6; aimed(B.x, B.y - 40, 150, ph2 ? 7 : 5, 0.15, 'ebNeedle', 3); break;
        case 'wing': {
          B.fire = hard ? (ph2 ? 0.1 : 0.16) : (ph2 ? 0.16 : 0.22); B.spin = (B.spin || 0) + (ph2 ? 0.21 : 0.17);
          const n = ph2 ? (hard ? 5 : 4) : 3;
          for (let k = 0; k < n; k++) bullet(B.x, B.y + 20, B.spin + (k * TAU) / n, 90, ph2 && k % 2 ? 'ebMid' : 'ebSmall', 3.5);
          if (B.t % 5 < (hard ? 0.2 : 0.22) && !B.ringed) { B.ringed = true; ring(B.x, B.y + 20, hard ? 24 : 16, 60, B.t, 'ebBig', 6); }
          if (B.t % 5 > 0.5) B.ringed = false;
          break;
        }
        default: break;
      }
    }
    if (B.ring2 > 0 && (B.ring2 -= dt) <= 0) ring(B.x, B.y + 12, 16, 70, B.t + 0.2, 'ebMid', 4);
    if (B.boss === 'tank') B.ty = 220 + (B.phase === 2 ? Math.sin(B.t * 0.8) * 50 : 0);
  }

  // ---------------- 玩家武器 ----------------
  function firePlayer(dt) {
    P.fireT -= dt; P.misT -= dt;
    if (P.weapon === 'V') {
      if (P.fireT <= 0) {
        P.fireT = 0.072;
        const lv = P.lv, n = [2, 3, 4, 5, 6, 7, 8, 9][lv - 1], spread = [0, 0.07, 0.09, 0.11, 0.12, 0.13, 0.14, 0.15][lv - 1] * PL.spread;
        for (let i = 0; i < n; i++) {
          const off = i - (n - 1) / 2, a = -Math.PI / 2 + off * spread * (lv <= 1 ? 0 : 1);
          const x = P.x + (lv <= 1 ? off * 7 : off * 2.4);
          G.shots.push({ x, y: P.y - 16, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, dmg: PL.dmg });
        }
        audio.gun(0.06);
      }
      P.laserOn = 0;
    } else {
      P.laserOn = Math.min(1, P.laserOn + dt * 8);
      if (P.fireT <= 0) { P.fireT = 0.4; audio.play('laser', { volume: 0.12, rate: 1.3 }); }
    }
    if (P.mis > 0 && P.misT <= 0) {
      P.misT = 0.62 - P.mis * 0.06;
      for (const s of [-1, 1]) for (let k = 0; k < Math.ceil(P.mis / 2); k++) G.shots.push({ x: P.x + s * (10 + k * 4), y: P.y + 2, vx: s * 60, vy: -60, dmg: 3, missile: true, t: 0 });
      audio.play('missile', { volume: 0.08, rate: 1.4 });
    }
  }
  function laserTick(dt) {
    if (P.weapon !== 'L' || !P.alive || P.laserOn <= 0) return;
    const w = 5 + P.lv * 1.6, dps = (34 + P.lv * 8) * PL.dmg;
    P.laserHits = [];
    for (const e of G.enemies) {
      if (e.dead || e.y > P.y || e.y < -20) continue;
      const tg = e.parts && e.ready ? [...e.parts.filter((p) => !p.dead), e] : [e];
      for (const o of tg) if (Math.abs(o.x - P.x) < o.r + w / 2 && o.y < P.y) { hit(e, o, dps * dt * (e.ground ? PL.ground : 1)); if (Math.random() < dt * 24) P.laserHits.push({ x: P.x + rand(-w / 2, w / 2), y: o.y + rand(-4, 4), e }); }
    }
  }

  function hit(e, o, dmg) {
    if (e.dead) return;
    if (e.kind === 'boss' && !e.ready) return;
    o.hp -= dmg; o.flash = 0.05;
    if (o !== e) { if (o.hp <= 0 && !o.dead) { o.dead = true; G.score += 2000; explodeAt(partWorld(e, o), 1.4, !e.ground); hud(); } return; }
    if (e.hp <= 0) kill(e);
  }
  function kill(e) {
    e.dead = 'killed';
    G.score += e.score;
    const big = e.kind === 'heavy' || e.kind === 'boat' || e.kind === 'aa';
    const size = e.kind === 'boss' ? 3 : big ? 1.6 : e.kind === 'fighter' ? 1 : 1.2;
    if (e.v) explodeAt(e.v.position, size, !!e.ground);
    if (e.ground && e.kind !== 'boat' && e.kind !== 'boss') {
      W3.decal(e.gx, e.d, big ? 15 : 11);
      if (e.v) { charUnit(e.v); G.wrecks.push({ v: e.v, t: 0, life: 9 }); e.v = null; }
    }
    if (e.drop) dropItem(e.x, e.y, e.drop);
    else if (e.kind === 'heavy' || (e.kind !== 'fighter' && Math.random() < 0.18)) dropItem(e.x, e.y, 'medal');
    if (e.kind === 'boss') bossDown(e);
    hud();
  }

  // ---------------- 道具 ----------------
  function dropItem(x, y, type) { G.items.push({ type, x: clamp(x, 16, W - 16), y: clamp(y, 30, G.H - 60), vx: rand(-30, 30), vy: rand(20, 40), t: 0 }); }
  function pickup(it) {
    const at = () => { G.score += 5000; floatText(it.x, it.y, '5000'); };
    let label = '';
    if (it.type === 'medal') { G.medal = Math.min(10000, (G.medal || 500) + 500); G.score += G.medal; label = String(G.medal); audio.play('hitm', { volume: 0.25, rate: 1.8 }); }
    else {
      audio.play('power', { volume: 0.5 });
      if (it.type === 'W') { const w = Math.floor(it.t / 2.2) % 2 ? 'L' : 'V'; if (P.weapon === w) { if (P.lv < 8) { P.lv++; label = '火力提升'; } else at(); } else { P.weapon = w; label = w === 'V' ? '機砲' : '雷射'; } }
      else if (it.type === 'P') { if (P.lv < 8) { P.lv++; label = '火力提升'; } else at(); }
      else if (it.type === 'M') { if (P.mis < PL.misMax) { P.mis++; label = '追蹤飛彈'; } else at(); }
      else if (it.type === 'B') { if (P.bombs < 6) { P.bombs++; label = '炸彈'; } else at(); }
    }
    if (label) floatText(it.x, it.y, label);
    hud();
  }

  // ---------------- 爆炸 ----------------
  const wv = new THREE.Vector3();
  function screenWorld(x, y, air, alt = 0) {
    if (air) return W3.toPlane(x, y, alt, new THREE.Vector3());
    const g = W3.screenToGround(x, y); return W3.groundAt(g.x, g.d, new THREE.Vector3()).add(new THREE.Vector3(0, 4, 0));
  }
  function explodeAt(pos, size = 1, ground = false) {
    FX.explode(pos.x, pos.y, pos.z, size, ground);
    if (size >= 1.5) G.shake = Math.max(G.shake, 0.12 * size);
    audio.play(size >= 2.5 ? 'bigboom' : 'boom', { volume: Math.min(0.9, 0.3 + size * 0.15), rate: size >= 1.5 ? 0.85 : 1.1 });
  }
  function explode(x, y, size = 1, air = true) { if (!Number.isFinite(x + y)) return; explodeAt(screenWorld(x, y, air, air ? ALT.fighter : 0), size, !air); }
  function bossDown(B) {
    for (const p of B.parts) p.dead = true;
    G.state = 'bossdown'; G.stateT = 0; G.eshots = [];
    B.down = { n: 0, t: 0 };
  }
  function bossDownTick(B, dt) {
    const d = B.down; if (!d) return;
    d.t += dt;
    while (d.n < 14 && d.t > d.n * 0.14) { d.n++; explode(B.x + rand(-70, 70), B.y + rand(-60, 60), rand(1.2, 2.4), B.air); }
    if (d.n === 14 && d.t > 2.1) { d.n++; explode(B.x, B.y, 4, B.air); G.flash = 1; if (B.v) { if (B.air) { scene.remove(B.v); for (const t of B.extra || []) scene.remove(t); } else { charUnit(B.v); G.wrecks.push({ v: B.v, t: 0, life: 30 }); for (const t of B.extra || []) G.wrecks.push({ v: t, t: 0, life: 30 }); } B.v = null; B.extra = []; } }
  }

  function bomb() {
    if (G.paused || !P.alive || P.bombs <= 0 || G.state === 'load' || G.bombT > 0) return;
    P.bombs--; P.inv = Math.max(P.inv, 2.6); G.bombT = 2.4;
    const p = W3.toPlane(P.x, P.y - 120, -W3.gap * 0.5, wv);
    FX.bombWave(p.x, p.y, p.z);
    audio.play('bigboom', { volume: 0.8 });
    hud();
  }
  function bombTick(dt) {
    if (!(G.bombT > 0)) return;
    G.bombT -= dt;
    G.eshots = [];
    G.shake = Math.max(G.shake, 0.15);
    for (const e of G.enemies) {
      if (e.dead || !onScreen(e, 20)) continue;
      if (e.kind === 'boss') { if (e.ready) { hit(e, e, 45 * dt); for (const p of e.parts) if (!p.dead) hit(e, p, 30 * dt); } }
      else hit(e, e, 60 * dt);
    }
    if (Math.random() < dt * 22) explode(rand(20, W - 20), rand(40, G.H - 120), rand(0.8, 1.6), false);
  }

  function playerHit() {
    if (P.armor > 0) { P.armor--; P.inv = 1.6; G.eshots = G.eshots.filter((b) => Math.hypot(b.x - P.x, b.y - P.y) > 60); const p = W3.toPlane(P.x, P.y, ALT.player, wv); FX.hit(p.x, p.y, p.z, true); audio.play('hitm', { volume: 0.6, rate: 0.7 }); floatText(P.x, P.y - 26, '裝甲受損'); hud(); return; }
    playerDie();
  }
  function playerDie() {
    P.alive = false; P.deadT = 0;
    if (P.v) { explodeAt(P.v.position, 2, false); P.v.visible = false; }
    G.eshots = [];
    if (P.lv > 1) dropItem(P.x, P.y - 20, 'P');
    P.lv = Math.max(1, P.lv - 2); P.mis = Math.max(PL.misStart, P.mis - 1);
    P.lives--;
    hud();
  }

  // ---------------- 主更新 ----------------
  function step(dt) {
    G.t += dt;
    const st = G.stage;
    if (G.state === 'intro') { G.stateT += dt; if (G.stateT > 1.2) G.state = 'play'; }
    const halted = G.state === 'boss' || G.state === 'bossdown' || G.state === 'clear';
    if (!halted) G.scroll += G.speed * dt;
    else if (G.boss && G.boss.ground && !G.boss.ready) G.scroll += G.speed * 0.5 * dt;
    // 地面單位的出場位置往前推，避免在畫面上方憑空出現
    W3.setScroll(G.scroll);
    const top = W3.visibleD()[1];
    G.gOff = Math.max(0, top + 10 - (G.scroll + G.H + 30));
    while (G.spawnIdx < st.spawns.length && st.spawns[G.spawnIdx].d <= G.scroll + G.H) {
      const s = vary(st.spawns[G.spawnIdx++]);
      if (s.type === 'boss') { if (G.state !== 'boss') SPAWN.boss(s); }
      else SPAWN[s.type](s);
    }
    if (P.alive) {
      let kx = 0, ky = 0;
      if (keys.has('arrowleft') || keys.has('a')) kx--; if (keys.has('arrowright') || keys.has('d')) kx++;
      if (keys.has('arrowup') || keys.has('w')) ky--; if (keys.has('arrowdown') || keys.has('s')) ky++;
      if (kx || ky) { P.tx = clamp((P.tx ?? P.x) + kx * 230 * PL.speed * dt, 14, W - 14); P.ty = clamp((P.ty ?? P.y) + ky * 230 * PL.speed * dt, 34, G.H - 24); }
      const ox = P.x;
      P.x += ((P.tx ?? P.x) - P.x) * Math.min(1, dt * 22);
      P.y += ((P.ty ?? P.y) - P.y) * Math.min(1, dt * 22);
      P.bank += (clamp((P.x - ox) / dt / 300, -1, 1) - P.bank) * Math.min(1, dt * 10);
      if (P.inv > 0) P.inv -= dt;
      if (G.state !== 'intro' && G.state !== 'clear') firePlayer(dt);
      laserTick(dt);
    } else {
      P.deadT += dt;
      if (P.deadT > 1.6) {
        if (P.lives < 0) { if (G.state !== 'over') { G.state = 'over'; onEvent('over', snapshot()); } }
        else { Object.assign(P, { alive: true, x: W / 2, y: G.H + 30, tx: W / 2, ty: G.H - 100, inv: 3, bombs: Math.max(P.bombs, 3), armor: PL.armor }); if (P.v) P.v.visible = true; hud(); }
      }
    }
    bombTick(dt);
    // 玩家子彈
    for (const s of G.shots) {
      if (s.missile) {
        s.t += dt;
        let tg = s.tg;
        if (!tg || tg.dead || !onScreen(tg)) { tg = null; let best = 1e9; for (const e of G.enemies) { if (e.dead || !onScreen(e) || e.y > s.y) continue; const d = Math.hypot(e.x - s.x, e.y - s.y); if (d < best) { best = d; tg = e; } } s.tg = tg; }
        const want = tg ? ang(s.x, s.y, tg.x, tg.y) : -Math.PI / 2;
        const cur = Math.atan2(s.vy, s.vx);
        let da = want - cur; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        const na = cur + clamp(da, -6 * dt, 6 * dt), spd = Math.min(420, Math.hypot(s.vx, s.vy) + 500 * dt);
        s.vx = Math.cos(na) * spd; s.vy = Math.sin(na) * spd;
        if ((s.pt = (s.pt || 0) - dt) <= 0) { s.pt = 0.03; const p = W3.toPlane(s.x, s.y, ALT.shot - 4, wv); FX.puff(p.x, p.y, p.z, 0.8); }
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.y < -20 || s.x < -20 || s.x > W + 20 || s.y > G.H + 20) s.dead = true;
    }
    for (const s of G.shots) {
      if (s.dead) continue;
      for (const e of G.enemies) {
        if (e.dead || e.x < -900) continue;
        const dmg = s.dmg * (e.ground ? PL.ground : 1);
        if (e.parts && e.ready) {
          let done = false;
          for (const p of e.parts) if (!p.dead && Math.abs(s.x - p.x) < p.r + 2 && Math.abs(s.y - p.y) < p.r + 4) { hit(e, p, dmg); done = true; break; }
          if (done) { s.dead = true; spark(s, e); break; }
        }
        const hx = e.kind === 'boss' ? bossBox(e) : null;
        if (hx ? s.x > hx[0] && s.x < hx[2] && s.y > hx[1] && s.y < hx[3] : Math.abs(s.x - e.x) < e.r + 2 && Math.abs(s.y - e.y) < e.r + 4) {
          s.dead = true;
          hit(e, e, dmg); spark(s, e);
          if (e.ground) audio.play('hitm', { volume: 0.05, rate: 1.6 });
          break;
        }
      }
    }
    G.shots = G.shots.filter((s) => !s.dead);
    for (const e of G.enemies) updateEnemy(e, dt);
    if (G.boss) bossDownTick(G.boss, dt);
    if (P.alive && P.inv <= 0) for (const e of G.enemies) if (!e.dead && e.air && e.kind !== 'boss' && e.x > -900 && Math.hypot(e.x - P.x, e.y - P.y) < e.r * 0.7 + 4) { hit(e, e, 999); playerHit(); break; }
    G.enemies = G.enemies.filter((e) => { if (!e.dead) return true; if (e.kind !== 'boss') dropVisual(e); return false; });
    // 敵彈
    for (const b of G.eshots) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < -30 || b.y > G.H + 30 || b.x < -30 || b.x > W + 30) b.dead = true;
      else if (P.alive && P.inv <= 0 && Math.hypot(b.x - P.x, b.y - P.y) < b.r * 0.75 + 2.6) { b.dead = true; playerHit(); }
    }
    G.eshots = G.eshots.filter((b) => !b.dead);
    // 道具
    const mag = loadout.magnet ? 30 + loadout.magnet * 25 : 0;
    for (const it of G.items) {
      it.t += dt; it.x += it.vx * dt; it.y += it.vy * dt;
      if (it.type !== 'medal') { if (it.x < 14 || it.x > W - 14) it.vx *= -1; if (it.y < 30 && it.vy < 0) it.vy *= -1; if (it.t > 10) it.vy += 30 * dt; else if (it.y > G.H - 60 && it.vy > 0) it.vy = -Math.abs(it.vy); }
      else it.vy = Math.min(70, it.vy + 40 * dt);
      if (mag && P.alive) { const dx = P.x - it.x, dy = P.y - it.y, d = Math.hypot(dx, dy); if (d < mag + 18) { it.x += (dx / d) * 160 * dt; it.y += (dy / d) * 160 * dt; } }
      if (P.alive && Math.hypot(it.x - P.x, it.y - P.y) < 18) { it.dead = true; pickup(it); }
      if (it.y > G.H + 20) it.dead = true;
      if (it.dead && it.v) { scene.remove(it.v); it.v = null; }
    }
    G.items = G.items.filter((i) => !i.dead);
    for (const w of G.wrecks) w.t += dt;
    G.wrecks = G.wrecks.filter((w) => { if (w.t < w.life) return true; scene.remove(w.v); disposeUnit(w.v); return false; });
    if (G.shake > 0) G.shake -= dt;
    if (G.flash > 0) G.flash -= dt * 1.5;
    if (G.banner) { G.banner.t += dt; if (G.banner.t > 2.6) { G.banner = null; banner.classList.remove('show'); } }
    if (G.state === 'bossdown') {
      G.stateT += dt;
      if (G.stateT > 3.6) { G.state = 'clear'; G.stateT = 0; P.ty = -80; onEvent('clear', snapshot()); }
    }
    if (G.state === 'clear' && P.alive) { P.ty = -140; }
  }
  const bossBox = (B) => {
    const w = B.boss === 'cruiser' ? 22 : B.boss === 'tank' ? 34 : B.boss === 'fortress' ? 20 : B.boss === 'bomber' ? 16 : 26;
    const hh = B.boss === 'cruiser' ? 108 : B.boss === 'tank' ? 54 : B.boss === 'fortress' ? 20 : B.boss === 'bomber' ? 80 : 40;
    return [B.x - w, B.y - hh, B.x + w, B.y + hh];
  };
  function spark(s, e) { if (Math.random() < 0.6) { const p = e.ground ? screenWorld(s.x, s.y - 2, false) : W3.toPlane(s.x, s.y - 2, e.kind === 'boss' ? ALT.boss + 6 : altOf(e) + 3, new THREE.Vector3()); FX.hit(p.x, p.y, p.z); } }
  const altOf = (e) => (e.kind === 'boss' ? ALT.boss : ALT[e.kind] ?? 0);

  // ---------------- 3D 同步 ----------------
  const UP = new THREE.Vector3(0, 1, 0), eul = new THREE.Euler(0, 0, 0, 'YXZ');
  function ensureVisual(e) {
    if (e.v || e.x < -900) return;
    if (e.kind === 'boss') { e.v = buildBoss(e); scene.add(e.v); return; }
    const tint = e.kind === 'heli' && e.carrier ? new THREE.Color(1.05, 0.95, 0.75) : null;
    e.v = makeUnit(M, e.model, { scale: e.ground ? W3.unitScale : 1, tint });
    scene.add(e.v);
  }
  function dropVisual(e) { if (e.v) { scene.remove(e.v); disposeUnit(e.v); e.v = null; } if (e.extra) for (const x of e.extra) scene.remove(x); }
  // 頭目：模型與砲塔
  function turretModel(scale) { const t = makeUnit(M, 'gun130', { scale }); return t; }
  function buildBoss(B) {
    const g = new THREE.Group();
    const S = W3.unitScale;
    B.pv = [];
    if (B.boss === 'cruiser') { const ship = makeUnit(M, 'destroyer', { scale: S }); g.add(ship); g.userData.mats = ship.userData.mats; for (const p of B.parts) B.pv.push(turretModel(S * (p.sp === 'boatTurret' ? 0.55 : 0.8))); }
    if (B.boss === 'tank') { const t = makeUnit(M, 't90', { scale: S * 4.6 }); g.add(t); g.userData.mats = t.userData.mats; g.userData.turretRef = t.userData.turret; for (const p of B.parts) B.pv.push(p.main ? null : turretModel(S * 0.55)); }
    if (B.boss === 'fortress') { const f = fortressModel(S); g.add(f); g.userData.mats = f.userData.mats; for (const p of B.parts) B.pv.push(turretModel(S * 0.9)); }
    if (B.boss === 'bomber') { const b = makeUnit(M, 'b52'); g.add(b); g.userData.mats = b.userData.mats; for (const p of B.parts) B.pv.push(null); }
    if (B.boss === 'wing') { const b = makeUnit(M, 'b2'); g.add(b); g.userData.mats = b.userData.mats; for (const p of B.parts) B.pv.push(turretModel(p.sp === 'bigTurret' ? 0.75 : 0.5)); }
    for (const t of B.pv) if (t) scene.add(t);
    B.extra = B.pv.filter(Boolean);
    return g;
  }
  let fortMat = null;
  function fortressModel(S) {
    if (!fortMat) { const t = new THREE.TextureLoader().load(new URL('../../../assets/shooter/tex/concrete_wall_008.jpg', import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); fortMat = new THREE.MeshStandardMaterial({ map: t, color: 0xd8c8a8, roughness: 0.92 }); }
    const g = new THREE.Group(); const mats = [];
    const m = (geo, x, y, z) => { const mm = fortMat.clone(); mats.push(mm); const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    m(new THREE.BoxGeometry(220 * S, 10 * S, 160 * S), 0, 5 * S, 0);
    m(new THREE.CylinderGeometry(34 * S, 44 * S, 22 * S, 8), 0, 20 * S, 0);
    for (const [x, z] of [[-80, -55], [80, -55], [-80, 60], [80, 60]]) m(new THREE.CylinderGeometry(20 * S, 24 * S, 14 * S, 12), x * S, 14 * S, z * S);
    const dome = m(new THREE.SphereGeometry(20 * S, 24, 12, 0, TAU, 0, Math.PI / 2), 0, 30 * S, 0); dome.material.color.set(0x9a9488);
    g.userData.mats = mats;
    return g;
  }
  function syncBoss(B) {
    const g = B.v; if (!g) return;
    const S = W3.unitScale;
    if (B.air) {
      W3.toPlane(B.x, B.y, ALT.boss, g.position);
      g.rotation.set(0, 0, B.rot);
    } else {
      const gg = W3.screenToGround(B.x, B.y); W3.groundAt(gg.x, gg.d, g.position);
      if (B.boss === 'tank') g.rotation.y = Math.PI;
      if (B.boss === 'cruiser') { g.position.y = -W3.gap - 1.5 - 7 + Math.sin(G.t * 0.9) * 0.6; g.rotation.set(Math.sin(G.t * 0.7) * 0.01, 0, Math.sin(G.t * 0.5) * 0.015); }
    }
    flashUnit(g, B.flash > 0 ? (Math.floor(G.t * 30) % 2 ? 0.1 : 0.04) : 0); // 頭目持續被打時只微微發亮
    // 砲塔
    B.parts.forEach((p, i) => {
      const t = B.pv[i];
      if (p.main && g.userData.turretRef) { g.userData.turretRef.rotation.y = -(p.rot - Math.PI); if (p.dead && !p.charred) { p.charred = true; g.userData.turretRef.traverse((o) => { if (o.isMesh) { o.material.color.multiplyScalar(0.22); o.material.emissive.setRGB(0, 0, 0); } }); } }
      if (!t) { if (p.dead && (p.eng || p.main)) emitDamage(p, B); return; }
      const deckY = B.boss === 'cruiser' ? 9 : B.boss === 'tank' ? 20 : B.boss === 'fortress' ? 21 : 3;
      if (B.air) { W3.toPlane(p.x, p.y, ALT.boss + deckY, t.position); }
      else { const pg = W3.screenToGround(p.x, p.y); W3.groundAt(pg.x, pg.d, t.position); t.position.y = (B.boss === 'cruiser' ? g.position.y + deckY * S : t.position.y + deckY * S); }
      t.rotation.set(0, -p.rot, 0);
      if (p.dead) { if (!p.charred) { p.charred = true; charUnit(t); } emitDamage(p, B); }
      else flashUnit(t, p.flash > 0 ? 0.35 : 0);
      if (p.muzzle > 0) { const mv = t.position; FX.muzzle(mv.x, mv.y + 4, mv.z, 1.2); }
    });
    // 本體受損冒煙
    if (B.hp < B.maxhp * 0.5 && Math.random() < 0.3) { const q = B.air ? W3.toPlane(B.x + rand(-40, 40), B.y + rand(-30, 30), ALT.boss + 4, wv) : screenWorld(B.x + rand(-40, 40), B.y + rand(-30, 30), false); FX.smokeTrail(q.x, q.y + 6, q.z, 1.2); }
  }
  function emitDamage(p, B) {
    if (Math.random() > 0.35) return;
    const q = B.air ? W3.toPlane(p.x, p.y, ALT.boss + 2, wv) : screenWorld(p.x, p.y, false);
    FX.smokeTrail(q.x, q.y + 6, q.z, 1);
    if (Math.random() < 0.4) FX.muzzle(q.x, q.y + 3, q.z, 0.8);
  }
  const partWorld = (B, p) => (B.air ? W3.toPlane(p.x, p.y, ALT.boss + 4, new THREE.Vector3()) : screenWorld(p.x, p.y, false));

  const COL = { ebSmall: [1, 0.42, 0.55], ebMid: [1, 0.3, 0.75], ebBig: [1, 0.48, 0.2], ebNeedle: [1, 0.75, 0.35] };
  const nozzle = new THREE.Vector3();
  function sync(dt) {
    W3.setScroll(G.scroll);
    if (G.shake > 0) W3.camera.position.add(new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).multiplyScalar(G.shake * 10));
    W3.stream(false);
    W3.tick(dt, G.t);
    // 玩家
    if (P.v) {
      W3.toPlane(P.x, P.y, ALT.player, P.v.position);
      eul.set(-0.08 - (P.ty != null ? clamp((P.ty - P.y) * -0.002, -0.15, 0.15) : 0), 0, -P.bank * 0.75); P.v.rotation.copy(eul);
      P.v.visible = P.alive && !(P.inv > 0 && Math.floor(P.inv * 14) % 2);
      // 淡淡的暗色底暈：淺色機身在雪地、沙漠上也看得清楚
      if (P.v.visible) FX.alpha.push(P.v.position.x, P.v.position.y - 3, P.v.position.z + 1, 46, 0, 0, 0, 0.32, 0, 0, 2);
      if (P.v.visible) for (const s of PL.nozzles) { nozzle.set(s[0], s[1], s[2]).applyEuler(eul).add(P.v.position); const f = 1 + Math.random() * 0.3; FX.add.push(nozzle.x, nozzle.y, nozzle.z + 1, s[3] * 8 * f, 1, 0.55, 0.25, 0.75, 0, 0, 2); FX.add.push(nozzle.x, nozzle.y, nozzle.z + 3, s[3] * 3.6 * f, 1, 0.95, 0.85, 1, 2.2, 0, 3, 0, 0, 1); }
    }
    // 敵人
    for (const e of G.enemies) {
      if (e.kind === 'boss') { if (!e.v && !e.down) ensureVisual(e); if (e.v) syncBoss(e); continue; }
      if (e.x < -900) continue;
      ensureVisual(e);
      const v = e.v; if (!v) continue;
      if (e.ground) {
        W3.groundAt(e.gx, e.d, v.position);
        if (e.kind === 'boat') { v.position.y = -W3.gap - 1.5 - 0.8 * W3.unitScale + Math.sin(G.t * 3 + e.gx) * 0.5; if (Math.random() < dt * 30) { const q = nozzle.set(0, 1, 11 * W3.unitScale).applyAxisAngle(UP, -e.rot).add(v.position); FX.puff(q.x + rand(-2, 2), q.y, q.z, 1.2); } }
        // 邏輯的 rot 以畫面向上為 0、順時針為正；模型機頭朝 -Z（畫面上方）
        v.rotation.set(0, -e.rot, 0);
        const tu = v.userData.turret; if (tu) tu.rotation.y = -(e.trot - e.rot);
        if (e.muzzle > 0) { const q = v.position; FX.muzzle(q.x, q.y + 8, q.z, 0.9); }
      } else {
        W3.toPlane(e.x, e.y, altOf(e), v.position);
        eul.set(e.kind === 'heli' ? 0.12 : 0, -e.rot, e.bank * -0.9); v.rotation.copy(eul);
        if (e.kind === 'fighter' || e.kind === 'heavy') { nozzle.set(0, 0.4, e.kind === 'heavy' ? 18 : 12).applyEuler(eul).add(v.position); FX.add.push(nozzle.x, nozzle.y, nozzle.z, e.kind === 'heavy' ? 13 : 9, 1, 0.58, 0.26, 0.8, 0, 0, 2); }
      }
      for (const r of v.userData.rotors) r.o.rotation[r.tail ? 'x' : 'y'] += dt * (r.tail ? 60 : 32);
      flashUnit(v, e.flash > 0 ? 0.55 : 0);
    }
    // 殘骸冒煙
    for (const w of G.wrecks) if (Math.random() < dt * 3.5 * (1 - w.t / w.life)) FX.smokeTrail(w.v.position.x + rand(-3, 3), w.v.position.y + 6, w.v.position.z + rand(-3, 3), 1);
    // 道具
    for (const it of G.items) {
      if (!it.v) { it.v = makeItem(it.type === 'W' ? 'V' : it.type); scene.add(it.v); it.vt = 'V'; }
      if (it.type === 'W') { const w = Math.floor(it.t / 2.2) % 2 ? 'L' : 'V'; if (w !== it.vt) { scene.remove(it.v); it.v = makeItem(w); scene.add(it.v); it.vt = w; } }
      W3.toPlane(it.x, it.y, ALT.item, it.v.position);
      it.v.rotation.set(0.5, it.t * 2.2, 0);
      it.v.visible = !(it.t > 9 && Math.floor(it.t * 8) % 2);
      const p = it.v.position; FX.add.push(p.x, p.y - 1, p.z, 22, 1, 0.85, 0.5, 0.25 + Math.sin(it.t * 6) * 0.08, 0, 0, 2);
    }
    // 玩家子彈
    for (const s of G.shots) {
      const p = W3.toPlane(s.x, s.y, ALT.shot, wv);
      if (s.missile) { FX.alpha.push(p.x, p.y, p.z, 1.6, 0.25, 0.25, 0.25, 1, 4, 0, 3, s.vx, 0, s.vy); FX.add.push(p.x - s.vx * 0.012, p.y, p.z - s.vy * 0.012, 4, 1, 0.7, 0.35, 1, 0, 0, 2); }
      else { FX.add.push(p.x, p.y, p.z, 4.2, 1.6, 1.25, 0.6, 1, 5.5, 0, 3, s.vx, 0, s.vy); FX.add.push(p.x, p.y, p.z, 10, 1, 0.7, 0.3, 0.22, 2.5, 0, 3, s.vx, 0, s.vy); }
    }
    // 雷射
    if (P.weapon === 'L' && P.alive && P.laserOn > 0) {
      const w = (5 + P.lv * 1.6) * P.laserOn;
      const a = W3.toPlane(P.x, P.y - 18, ALT.shot, new THREE.Vector3()), b = W3.toPlane(P.x, -20, ALT.shot, new THREE.Vector3());
      const mid = a.clone().add(b).multiplyScalar(0.5), len = a.distanceTo(b), d = b.clone().sub(a);
      const wob = 1 + Math.sin(G.t * 60) * 0.06;
      FX.add.push(mid.x, mid.y, mid.z, w * 2.2 * wob, 0.35, 0.6, 1.3, 0.75, len / (w * 2.2), 0, 3, d.x, d.y, d.z);
      FX.add.push(mid.x, mid.y, mid.z, w * 0.9, 1.3, 1.4, 1.5, 0.95, len / (w * 0.9), 0, 3, d.x, d.y, d.z);
      FX.add.push(a.x, a.y, a.z, w * 3, 0.6, 0.8, 1.4, 0.9, 0, 0, 2);
      for (const hp of P.laserHits) { const q = hp.e && hp.e.ground ? screenWorld(hp.x, hp.y, false) : W3.toPlane(hp.x, hp.y, ALT.shot - 2, wv); FX.add.push(q.x, q.y, q.z, 9, 0.7, 0.85, 1.4, 0.9, 0, 0, 2); }
    }
    // 敵彈
    for (const b of G.eshots) {
      const p = W3.toPlane(b.x, b.y, ALT.eshot, wv), c = COL[b.sp] || COL.ebSmall;
      if (b.sp === 'ebNeedle') FX.orb.push(p.x, p.y, p.z, b.r * 1.8, c[0], c[1], c[2], 1, 2.2, 0, 0, b.vx, 0, b.vy);
      else FX.orb.push(p.x, p.y, p.z, b.r * 2.7, c[0], c[1], c[2], 1);
    }
    FX.update(dt);
    FX.flush();
    flashEl.style.opacity = G.flash > 0 ? Math.min(1, G.flash).toFixed(2) : '0';
    if (G.boss && !G.boss.dead && G.state === 'boss') { bossBar.classList.add('show'); bossFill.style.transform = `scaleX(${Math.max(0, G.boss.hp / G.boss.maxhp).toFixed(3)})`; bossFill.classList.toggle('low', G.boss.hp < G.boss.maxhp * 0.5); }
    else bossBar.classList.remove('show');
    if (Math.floor(G.t * 10) !== G.lastScoreT) { G.lastScoreT = Math.floor(G.t * 10); hudScore.textContent = String(G.score).padStart(8, '0'); }
  }
  function muzzleAir(e, ox, oy) { const p = W3.toPlane(e.x + ox, e.y - oy, altOf(e), wv); FX.muzzle(p.x, p.y, p.z, 0.7); }

  // ---------------- 主迴圈 ----------------
  let raf = 0, last = 0, acc = 0, running = true;
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (!last) last = now;
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (G.paused) { W3.render(); return; }
    acc += dt;
    let n = 0;
    while (acc >= DT && n < 12) { step(DT); acc -= DT; n++; }
    sync(dt);
    W3.render();
  }

  return {
    G, W3, FX,
    start(stageIdx = 0, carry = null) { if (carry) G.score = carry.score ?? G.score; startStage(stageIdx, carry && { lives: carry.lives, bombs: carry.bombs, weapon: carry.weapon, lv: carry.lv, mis: carry.mis }); last = 0; acc = 0; if (!raf) raf = requestAnimationFrame(frame); },
    next() { if (G.stageIdx + 1 < STAGES.length) startStage(G.stageIdx + 1); },
    continueGame() { P.lives = 2; P.bombs = 3; P.alive = true; Object.assign(P, { x: W / 2, y: G.H + 30, tx: W / 2, ty: G.H - 100, inv: 3, armor: PL.armor }); if (P.v) P.v.visible = true; G.state = G.boss ? 'boss' : 'play'; hud(); },
    pause(v) { G.paused = v; last = 0; },
    // 本機測試用：直接推進 sec 秒
    debugStep(sec) { for (let i = 0; i < sec / DT; i++) step(DT); sync(1 / 60); W3.render(); },
    bomb,
    snapshot,
    destroy() { running = false; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); clearVisuals(); FX.dispose(); W3.dispose(); hudEl.remove(); },
  };
}
