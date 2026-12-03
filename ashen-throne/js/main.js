import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Sfx } from './audio.js';
import { Particles, Trail, Rings, Cape, Wing, GradeShader } from './fx.js';
import { buildWorld, ARENA_R } from './world.js';
import { buildCathedral } from './world2.js';
import { buildTundra, shoreH } from './world3.js';
import { HUNTER, buildHunterParts, makeHuntWeapons, makeJavelin, makeTrap, makeSpear, makeAxe, Wolf } from './hunter.js';
import { FireFx, Tide, crescent, RealFx } from './vfx.js';
import { QUEEN, Gown, Sleeve, Eclipse, buildQueenParts, makeGlaive } from './queen.js';

const $ = id => document.getElementById(id);
const V3 = THREE.Vector3;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const turn = (a, b, max) => a + clamp(angDiff(a, b), -max, max);
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fwdOf = (yaw, out = new V3()) => out.set(Math.sin(yaw), 0, Math.cos(yaw));

const QUAL = {
  low: { shadow: 1024, pr: 0.75, msaa: 0, lights: 4, fogCards: 6, parts: 0.5, reflect: 0 },
  mid: { shadow: 2048, pr: 1, msaa: 2, lights: 4, fogCards: 10, parts: 0.8, reflect: 512 },
  high: { shadow: 2048, pr: Math.min(window.devicePixelRatio || 1, 1.25), msaa: 4, lights: 8, fogCards: 14, parts: 1, reflect: 1024 }
};
let Q = QUAL.high;
const G = { started: false, time: 0, hitstop: 0, slowT: 0, slowF: 1, lock: true, trauma: 0, noLock: location.hash.includes('nolock'), flash: 0, desat: 0, fade: 0 };
const VERSION = 'v1.75　2026-12-03';
{ const h = document.querySelector('#start h1'); if (h && h.textContent.includes('王')) { // the test switch: tap the 王 of the title three times and it catches fire - while it burns the hero cannot be worn down
    h.innerHTML = h.textContent.replace('王', '<span id="gk">王</span>'); const k = h.querySelector('#gk'), st = document.createElement('style'); let n = 0, t0 = 0;
    st.textContent = '#gk{transition:color .6s}#gk.burn{color:#ffb24a;animation:gkb .9s infinite alternate}@keyframes gkb{0%{text-shadow:0 0 6px #ff7a18,0 -6px 14px #ff4d00,2px -14px 26px #c21a00}100%{text-shadow:0 0 10px #ffc34a,-2px -10px 20px #ff6a00,0 -22px 38px #e02a00}}'; document.head.appendChild(st);
    k.addEventListener('pointerdown', e => { e.stopPropagation(); const now = performance.now(); n = now - t0 < 1200 ? n + 1 : 1; t0 = now; if (n >= 3) { n = 0; G.god = !G.god; k.classList.toggle('burn', G.god); } }); } } // shown on the start screen so an installed copy can be checked against the latest build
{ const v = document.createElement('div'); v.id = 'ver'; v.textContent = '版本 ' + VERSION; v.style.cssText = 'position:absolute;right:18px;bottom:14px;font-size:13px;letter-spacing:.12em;color:#cfc6b0;opacity:.75'; const st = $('start'); if (st) st.appendChild(v); }
G.bossId = location.hash.includes('hunt') ? 'hunt' : location.hash.includes('ash') ? 'ash' : 'moon'; G.moon = G.bossId === 'moon'; G.hunt = G.bossId === 'hunt';
// phones and tablets: on-screen controls, HUD scaled to the short side, sharper default resolution (the canvas is few CSS pixels)
G.touch = location.hash.includes('touch') || ((navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches);
function uiScale() { const h = Math.min(innerWidth, innerHeight), st = document.documentElement.style; st.setProperty('--z', clamp(h / 720, 0.45, 1).toFixed(3)); st.setProperty('--zs', clamp(h / 640, 0.4, 1).toFixed(3)); st.setProperty('--b', clamp(h / 390, 0.85, 1.6).toFixed(3)); }
if (G.touch) {
  document.body.classList.add('touch'); uiScale(); addEventListener('resize', uiScale);
  const dpr = window.devicePixelRatio || 1; QUAL.low.pr = Math.min(dpr, 1.1); QUAL.mid.pr = Math.min(dpr, 1.25); QUAL.high.pr = Math.min(dpr, 1.5); QUAL.high.msaa = 2; Object.assign(QUAL.mid, { shadow: 1024, pr: Math.min(dpr, 1.3), msaa: 0, lights: 2, fogCards: 5, parts: 0.5, reflect: 256 }); Object.assign(QUAL.low, { shadow: 512, pr: Math.min(dpr, 0.85), lights: 2, fogCards: 4, parts: 0.35 }); Q = QUAL.mid;
  document.querySelectorAll('#qual button').forEach(x => x.classList.toggle('sel', x.dataset.q === 'mid'));
  document.querySelector('#victory .vagain').textContent = '點擊畫面　再戰一次'; $('skip').textContent = '點此略過'; $('prompt').textContent = '攻擊鍵　處決';
}
window.G = G; G.noCine = location.hash.includes('nocine'); G.get = () => ({ renderer, composer, bombs, projectiles, hazards, input, assets, player, boss, cam, world, scene, PATK, BATK, play, startBossAtk, hurtBoss, hurtPlayer });
const sfx = new Sfx();
const input = { keys: {}, block: false, buf: null, mx: 0, my: 0 };
G.input = input;

// =====================================================================
// loading
// =====================================================================
const assets = {};
async function load() {
  const mgr = new THREE.LoadingManager();
  mgr.onProgress = (u, l, t) => { $('ld').firstElementChild.style.width = (l / t * 100) + '%'; };
  mgr.onError = u => { window.__say && window.__say('讀取失敗：' + u); };
  const gl = new GLTFLoader(mgr), tl = new THREE.TextureLoader(mgr), hl = new RGBELoader(mgr);
  const T = n => tl.loadAsync('./assets/tex/' + n + '.jpg');
  const P3 = n => gl.loadAsync('./assets/props/' + n + '/' + n + '.gltf');
  const [g1, g2, hdr, fd, fn, fa, wd, wn, wa, bd, bn, ba, rock, boulder, statue] = await Promise.all([
    gl.loadAsync('./assets/models/UAL1.glb'), gl.loadAsync('./assets/models/UAL2.glb'), hl.loadAsync('./assets/hdr/night.hdr'),
    T('monastery_stone_floor_diff'), T('monastery_stone_floor_nor_gl'), T('monastery_stone_floor_arm'),
    T('castle_wall_slates_diff'), T('castle_wall_slates_nor_gl'), T('castle_wall_slates_arm'),
    T('medieval_blocks_05_diff'), T('medieval_blocks_05_nor_gl'), T('medieval_blocks_05_arm'),
    P3('rock_07'), P3('boulder_01'), P3('gothic_statue')]);
  const [md, mn, ma, vd, vn, ld, ln, la] = await Promise.all([T('rusty_metal_02_diff'), T('rusty_metal_02_nor_gl'), T('rusty_metal_02_arm'), T('velour_velvet_diff'), T('velour_velvet_nor_gl'), T('brown_leather_diff'), T('brown_leather_nor_gl'), T('brown_leather_arm')]);
  { const [sn, sr, ih] = await Promise.all([T('silk_n'), T('silk_r'), hl.loadAsync('./assets/hdr/interior.hdr')]); ih.mapping = THREE.EquirectangularReflectionMapping; assets.hdr2 = ih; for (const t of [sn, sr]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } assets.silk = { n: sn, r: sr }; } // scanned satin and a real church interior to reflect (Poly Haven, CC0)
  { const [vf, vb, ve, vs] = await Promise.all(['flame', 'fireball', 'explosion', 'smoke'].map(n => tl.loadAsync('./assets/vfx/' + n + '.jpg'))); ve.colorSpace = THREE.SRGBColorSpace; assets.vfx = { flame: vf, fireball: vb, explosion: ve, smoke: vs }; } // simulated fire, blast and smoke, frame by frame (Unity Labs flipbooks, CC0)
  ld.colorSpace = THREE.SRGBColorSpace;
  for (const t of [md, mn, ma, vd, vn, ld, ln, la]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } md.colorSpace = vd.colorSpace = THREE.SRGBColorSpace;
  assets.ptex = { md, mn, ma, vd, vn, ld, ln, la };
  { const F = await Promise.all(['iron_nor_gl', 'iron_arm', 'gold_nor_gl', 'gold_arm', 'hide_nor_gl', 'hide_arm', 'porcelain_r', 'weave_nor_gl', 'twill_nor_gl'].map(T)); for (const t of F) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; }
    assets.fine = { gn: F[2], ga: F[3], weave: F[7] }; Object.assign(assets.ptex, { ma: F[1], ln: F[4], la: F[5], pr: F[6], vn: F[8] }); } /* finer scans (ambientCG, CC0): worn forged iron for armour, polished gold, fine-grained hide, a porcelain glaze */
  // recorded CC0 sound effects (decoded once audio is allowed to start)
  const SND = ['blade_01', 'blade_02', 'blade_03', 'metal_01', 'metal_02', 'metal_03', 'creature_roar_01', 'creature_roar_02', 'creature_roar_03', 'creature_monster_01', 'creature_monster_02', 'creature_monster_03', 'creature_monster_04', 'creature_hurt_01', 'creature_hurt_02', 'creature_die_01', 'spell_fire_01', 'spell_fire_02', 'spell_fire_03', 'spell_fire_05', 'stones_01', 'stones_02', 'stones_03', 'chain_01', 'chain_02', 'swing_01.wav', 'swing_02.wav', 'swing_03.wav', 'giant_01.wav', 'giant_02.wav', 'giant_03.wav', 'giant_04.wav', 'giant_05.wav', 'bottle.wav', 'chainmail.wav', 'cloth.wav', 'bubble.wav', 'bubble2.wav'];
  assets.snd = {}; await Promise.all(SND.map(n => fetch('./assets/sfx/' + (n.includes('.') ? n : n + '.ogg')).then(r => r.ok ? r.arrayBuffer() : null).then(b => { if (b) assets.snd[n.split('.')[0]] = b; }).catch(() => { })));
  { const Hh = n => './assets/hunt/' + n, [wolf, rk, tr, tr2, st, br, fp, sd, sn2, sa, bkd, bkn, bka, sky, h3] = await Promise.all([...['wolf', 'rock_09', 'dead_tree_trunk', 'dead_quiver_trunk', 'tree_stump_01', 'dry_branches_medium_01', 'stone_fire_pit'].map(n => gl.loadAsync(Hh(n + '.glb'))), ...['snow_02_diff', 'snow_02_nor_gl', 'snow_02_arm', 'pine_bark_diff', 'pine_bark_nor_gl', 'pine_bark_arm', 'winter_lake_sky'].map(n => tl.loadAsync(Hh(n + '.jpg'))), hl.loadAsync(Hh('winter_lake_1k.hdr'))]);
    h3.mapping = THREE.EquirectangularReflectionMapping; assets.hunt = { wolf, rock: rk.scene, trunk: tr.scene, trunk2: tr2.scene, stump: st.scene, branches: br.scene, firepit: fp.scene, snowD: sd, snowN: sn2, snowA: sa, barkD: bkd, barkN: bkn, barkA: bka, sky, hdr: h3, hideD: ld, hideN: assets.ptex.ln }; } // the frozen lake and its wolves (Poly Haven CC0; wolf by Literock Studios, free licence)
  assets.knight = await new FBXLoader(mgr).loadAsync('./assets/mx/player/' + encodeURIComponent('Paladin J Nordstrom') + '.fbx');
  assets.model = g1.scene; assets.props = { rock: rock.scene, boulder: boulder.scene, statue: statue.scene }; assets.clips = {};
  for (const c of [...g1.animations, ...g2.animations]) {
    if (assets.clips[c.name]) continue;
    c.tracks = c.tracks.filter(t => t.name.endsWith('.quaternion') || t.name === 'pelvis.position');
    assets.clips[c.name] = c;
  }
  hdr.mapping = THREE.EquirectangularReflectionMapping; assets.hdr = hdr;
  assets.tex = { floorD: fd, floorN: fn, floorA: fa, wallD: wd, wallN: wn, wallA: wa, blockD: bd, blockN: bn, blockA: ba };
  $('go').textContent = '開始戰鬥'; $('go').classList.add('ready'); $('ldt').textContent = '';
}
if (location.protocol !== 'file:') load().catch(e => { console.error(e); $('ldt').textContent = '載入失敗：' + e.message; });
document.querySelectorAll('#qual button').forEach(b => b.onclick = () => { document.querySelectorAll('#qual button').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); Q = QUAL[b.dataset.q]; });
document.querySelectorAll('#pick button').forEach(b => { b.classList.toggle('sel', b.dataset.b === G.bossId); b.onclick = () => { G.bossId = b.dataset.b; G.moon = G.bossId === 'moon'; G.hunt = G.bossId === 'hunt'; document.querySelectorAll('#pick button').forEach(x => x.classList.toggle('sel', x === b)); }; });
$('go').onclick = () => { try { if (!G.noLock) { sfx.init(); sfx.decode(assets.snd); } if (G.touch) { document.body.classList.add('play'); if (!G.noLock) { try { const f = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); if (f && f.then) f.then(() => screen.orientation?.lock?.('landscape')?.catch(() => { })).catch(() => { }); } catch (e) { } } } enter(); } catch (e) { console.error(e); $('ldt').textContent = '錯誤：' + e.message + '\n' + (e.stack || '').split('\n')[1]; } };

// =====================================================================
// engine globals
// =====================================================================
let renderer, scene, camera, composer, bloom, grade, world, fire, smoke, rings, vfx;
let player, boss;
const cam = { yaw: 0, pitch: 0.18, pivot: new V3(0, 1.5, 11), look: new V3(0, 1.5, 0), dist: 4.4 };
const projectiles = [], hazards = [];
const tmp = new V3(), tmp2 = new V3(), tmp3 = new V3(), tmpC = new THREE.Color();
const _down = new V3(0, -1, 0);

function init() {
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  G.pr = Q.pr; renderer.setPixelRatio(G.pr); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  document.body.prepend(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); let n = 0; try { n = +(sessionStorage.getItem('ctxlost') || 0); sessionStorage.setItem('ctxlost', n + 1); } catch (err) { } const b = $('banner'); if (b) { b.className = 'phase'; b.innerHTML = '畫面中斷<small>' + (n < 2 ? '正在重新載入…' : '請關閉其他分頁或 App 後重新開啟，並把畫質改成「低」') + '</small>'; b.style.opacity = 1; } if (n < 2) setTimeout(() => location.reload(), 1200); });
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x06080d); scene.environment = G.hunt ? assets.hunt.hdr : G.moon ? assets.hdr2 : assets.hdr;
  camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 400);

  fire = new Particles(scene, 5000, true); smoke = new Particles(scene, 1200, false); rings = new Rings(scene);
  if (G.moon) { for (const k of [1, 2, 3]) Object.assign(PH[k], QUEEN.ph[k]); document.querySelector('#victory h1').textContent = QUEEN.win[0]; document.querySelector('#victory h3').textContent = QUEEN.win[1];
    // she is a caster who keeps her distance: light from the glaive, fire out of the floor, the burst round her - and only two measured strokes of the blade
    Object.assign(BATK.wave, { ph: [1, 2, 3], w: 3.6, minD: 4.5, clip: 'Spell_Simple_Shoot', speed: 0.85 }); Object.assign(BATK.rain, { ph: [1, 2, 3], w: 2.8 }); Object.assign(BATK.nova, { ph: [1, 2, 3], w: 2.0 }); Object.assign(BATK.sweep, { w: 1.1, speed: 0.7 }); Object.assign(BATK.thrust, { w: 1.0 }); BATK.aerial.w = 3.4;
    for (const k of ['punch', 'charge', 'leap', 'gust', 'breath', 'volley', 'cage', 'cross', 'feint', 'plough', 'strafe', 'triwave', 'whirl', 'firewall', 'clones', 'chain']) BATK[k].ph = [];
    BATK.tide = { custom: tideAtk, minD: 0, maxD: 30, w: 3.0, ph: [3] }; BATK.maelstrom = { custom: maelAtk, minD: 0, maxD: 30, w: 2.8, ph: [3] };
    BATK.mirror = { custom: mirrorAtk, minD: 0, maxD: 30, w: 2.6, ph: [1, 2] }; BATK.bell = { custom: bellAtk, minD: 0, maxD: 30, w: 2.4, ph: [1, 2] };
    BATK.beam = { custom: beamAtk, minD: 0, maxD: 30, w: 2.4, ph: [2] }; BATK.lances = { custom: lancesAtk, minD: 0, maxD: 30, w: 2.6, ph: [2] };
    BATK.tsunami = { custom: tsunamiAtk, minD: 0, maxD: 30, w: 2.4, ph: [3] }; BATK.blackrain = { custom: blackRainAtk, minD: 0, maxD: 30, w: 1.8, ph: [3] };
    BATK.aerial = { custom: judgeAtk, minD: 0, maxD: 30, w: 2.2, ph: [2, 3] }; MOVE.aerial = ['滿月審判', 1]; Object.assign(BATK.combo, { speed: 0.9, maxD: 6.6 }); Object.assign(BATK.overhead, { speed: 0.85 }); }
  if (G.hunt) { for (const k of [1, 2, 3]) Object.assign(PH[k], HUNTER.ph[k]); document.querySelector('#victory h1').textContent = HUNTER.win[0]; document.querySelector('#victory h3').textContent = HUNTER.win[1];
    for (const k in MORPH) MORPH[k] = k === 'grow' ? HUNTER.grow.slice() : k === 'cape' || k === 'blade' || k === 'horn' ? [1, 1, 1] : [0, 0, 0]; } // no magic in him: nothing grows out of his back, nothing burns - he only gets worse
  world = G.hunt ? buildTundra(scene, assets.hunt, Q, fire, smoke) : (G.moon ? buildCathedral : buildWorld)(scene, assets.tex, Q, fire, smoke, assets.props); world.camera = camera;

  const rt = new THREE.WebGLRenderTarget(innerWidth * G.pr, innerHeight * G.pr, { type: THREE.HalfFloatType, samples: Q.msaa });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.46, 0.7, 1.0); if (G.moon) { bloom.strength = 0.2; bloom.radius = 0.45; bloom.threshold = 1.35; } composer.addPass(bloom); /* the cathedral is white stone: at the old setting every spark and flash bloomed across half the screen and hid her */
  grade = new ShaderPass(GradeShader); composer.addPass(grade);
  composer.addPass(new OutputPass());
  resize(); addEventListener('resize', resize);

  G.fl = new THREE.PointLight(0xffd6a0, 0, 14, 2); scene.add(G.fl);
  // Shock fronts are thrown dust and embers, and danger zones are ground that visibly heats up - no painted circles.
  rings.ring = (pos, r0, r1, dur, color, op = 1) => {
    if (world.ripple) world.ripple(pos.x, pos.z, Math.min(3.2, 0.6 + r1 * 0.2));
    const n = Math.min(110, r1 * 10) * Q.parts, sp = (r1 - r0) / dur;
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = sp * rnd(0.7, 1.15), sx = Math.sin(a), cz = Math.cos(a);
      smoke.spawn(pos.x + sx * r0, rnd(0.1, 0.5), pos.z + cz * r0, sx * v, rnd(0.2, 1.4), cz * v, dur * rnd(1.4, 2.2), rnd(0.5, 1.1), 0.17, 0.16, 0.15, 0.26 * op, 0, 2.4, 2.2);
      if (i % 3 === 0) fire.spawn(pos.x + sx * r0, rnd(0.1, 0.6), pos.z + cz * r0, sx * v * 1.15, rnd(0.5, 2.5), cz * v * 1.15, dur * rnd(0.8, 1.3), rnd(0.05, 0.1), color[0], color[1], color[2], op, 6, 1.6); }
  };
  vfx = new FireFx(scene, G.moon); vfx.boost = G.moon ? 1.6 : 1; vfx.real = G.real = new RealFx(scene, assets.vfx, Q.parts); if (G.moon) for (const sp of [G.real.flames, G.real.balls, G.real.explo]) { sp.mesh.material.uniforms.uGain.value *= 1.35; if (sp.mesh.material.uniforms.uOcc) sp.mesh.material.uniforms.uOcc.value = 0.7; } G.real.dimFlash = G.moon; /* her hall is bright: the flame has to be brighter to read against white marble */   { const c2 = document.createElement('canvas'); c2.width = c2.height = 256; const x2 = c2.getContext('2d'); x2.fillStyle = '#808080'; x2.fillRect(0, 0, 256, 256); for (let i = 0; i < 520; i++) { const px = Math.random() * 256, py = Math.random() * 256, r = rnd(5, 26), v = Math.floor(Math.random() * 256), gr = x2.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(' + v + ',' + v + ',' + v + ',0.9)'); gr.addColorStop(1, 'rgba(' + v + ',' + v + ',' + v + ',0)'); x2.fillStyle = gr; x2.fillRect(px - r, py - r, r * 2, r * 2); } G.dzTex = new THREE.CanvasTexture(c2); G.dzTex.wrapS = G.dzTex.wrapT = THREE.RepeatWrapping; G.dzTex.repeat.set(2, 2); }
  G.debris = []; G.debrisGeo = new THREE.BoxGeometry(1, 1, 1); G.debrisMat = steelMat(0x2a2a30, 0.5, 1);
  G.walls = []; if (G.moon) { G.tide = new Tide(scene); buildSaintProps(); } { const cm = crescent(); cm.visible = false; scene.add(cm); } G.fxC = () => { const c = boss.glowC; return boss.q && boss.phase === 1 ? [c[0] * 0.3, c[1] * 0.7, c[2] * 1.6] : c; };
  G.smolder = []; const disc0 = rings.disc.bind(rings); rings.disc = (pos, r, dur) => { G.smolder.push({ pos: pos.clone(), r, t: 0, dur }); vfx.zone(pos, r, dur, boss ? G.fxC() : [2, 0.8, 0.2]);
    if (G.moon && boss) { const c0 = G.fxC(), mx = Math.max(c0[0], c0[1], c0[2], 0.001), c = [c0[0] / mx, c0[1] / mx, c0[2] / mx];
      disc0(pos, r, dur, [c[0] * 0.5 + 0.08, c[1] * 0.5 + 0.08, c[2] * 0.5 + 0.08], 0.55);
      rings.list.push({ m: rings._mesh(rings.ringGeo, [c[0] * 1.6 + 0.3, c[1] * 1.6 + 0.3, c[2] * 1.6 + 0.3], pos, 0.07), r0: r * 1.22, r1: r * 0.3, dur, t: 0, op: 0.95, grow: true });
      rings.list.push({ m: rings._mesh(rings.ringGeo, [c[0] * 1.2 + 0.2, c[1] * 1.2 + 0.2, c[2] * 1.2 + 0.2], pos, 0.065), r0: r * 1.03, r1: r * 1.03, dur, t: 0, op: 0.5, grow: true });
      const n = Math.round(clamp(r * 6, 8, 22) * Q.parts); for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), rr = r * rnd(0.55, 1); fire.spawn(pos.x + Math.sin(a) * rr, rnd(0.05, 0.3), pos.z + Math.cos(a) * rr, 0, rnd(0.9, 2.4), 0, rnd(0.5, 1) * Math.min(dur, 1.6), rnd(0.05, 0.09), c[0] * 2 + 0.4, c[1] * 2 + 0.4, c[2] * 2 + 0.4, 1); } }
    return {}; }; // every danger zone is ringed with real flame
  rings.clear = () => { G.smolder.length = 0; vfx.clear(); };
  buildPlayer(); { const keep = [assets.ptex.mn, assets.ptex.ma]; if (G.moon) { assets.ptex.mn = assets.fine.gn; assets.ptex.ma = assets.fine.ga; } buildBoss(); assets.ptex.mn = keep[0]; assets.ptex.ma = keep[1]; } buildSoul();
  { const k = G.keep = new THREE.Group(); k.visible = false; scene.add(k); // one of each short-lived effect, never drawn and never thrown away: so its shader is built now and is never dropped and rebuilt in the middle of a fight
    k.add(new THREE.Mesh(rings.ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })), new THREE.Mesh(G.debrisGeo, new THREE.MeshBasicMaterial({ color: 0xffffff })), crescent()); }
  if (boss.q) boss.q.gown.lite = G.touch;
  if (G.moon) { // the cathedral keeps each material's own reflectance (black glass, gold and porcelain mirror the interior; stone and cloth barely do)
    const sk = assets.silk, q = boss.q, dress = (m, ru, rv) => { const r = sk.r.clone(); r.repeat.set(ru, rv); r.needsUpdate = true; m.roughnessMap = r; m.roughness = 0.85; m.needsUpdate = true; };
    dress(q.gown.mat, 7, 9); dress(q.parts.sleeveMat, 4, 4);
    const weaveInto = (m, S, tiles, k) => { const base = m.normalMap && m.normalMap.image, wv = assets.fine.weave.image; if (!base || !wv) return; const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, ca = mk(), cb = mk(), xa = ca.getContext('2d', { willReadFrequently: true }), xb = cb.getContext('2d', { willReadFrequently: true });
      xa.drawImage(base, 0, 0, S, S); const ts = S / tiles; for (let j = 0; j < tiles; j++) for (let i = 0; i < tiles; i++) xb.drawImage(wv, i * ts, j * ts, ts, ts);
      const A = xa.getImageData(0, 0, S, S), Bd = xb.getImageData(0, 0, S, S).data, d = A.data; for (let i = 0; i < d.length; i += 4) { let x = (d[i] / 127.5 - 1) + (Bd[i] / 127.5 - 1) * k, y = (d[i + 1] / 127.5 - 1) + (Bd[i + 1] / 127.5 - 1) * k, z = d[i + 2] / 127.5 - 1; const l = Math.hypot(x, y, z) || 1; d[i] = (x / l * 0.5 + 0.5) * 255; d[i + 1] = (y / l * 0.5 + 0.5) * 255; d[i + 2] = (z / l * 0.5 + 0.5) * 255; }
      xa.putImageData(A, 0, 0); const t = new THREE.CanvasTexture(ca); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.copy(m.normalMap.repeat); t.anisotropy = 16; m.normalMap = t; m.needsUpdate = true; };
    weaveInto(q.gown.mat, G.touch ? 1024 : 2048, G.touch ? 9 : 14, 0.9); weaveInto(q.parts.sleeveMat, 1024, 7, 0.9);
    q.parts.head.traverse(o => { if (o.material && o.material.sheen === 1) { const n = assets.fine.weave.clone(); n.repeat.set(7, 8); n.needsUpdate = true; o.material.normalMap = n; o.material.normalScale.set(1.0, 1.0); dress(o.material, 5, 6); } });
    scene.traverse(o => { const m = o.material; if (m && m.isMeshStandardMaterial) m.envMapIntensity = Math.min(1.5, (m.envMapIntensity == null ? 1 : m.envMapIntensity) * 0.55); });
  } else scene.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) o.material.envMapIntensity = 0.55; });
  try { syncLights(); renderer.setRenderTarget(composer.renderTarget1); renderer.compile(scene, camera); try { dissolveStart(); renderer.compile(scene, camera); } catch (e) { } dissolveEnd(); renderer.setRenderTarget(null); } catch (e) { } // (after every material has its final maps) build every shader now, behind the start screen, instead of stalling the first seconds of play
  resetFight();
  bindInput();
  $('start').style.opacity = 0; setTimeout(() => $('start').remove(), 1000);
  $('hud').classList.add('on');
  G.started = true; G.fade = 0; /* the mouse is only taken once you click to step in */
  sfx.startMusic(G.hunt ? 'hunt' : G.moon ? 'moon' : 'ash'); sfx.musicVol(0.22, 2);
  G.last = performance.now(); requestAnimationFrame(frame);
}
function enter() { // a quiet page of text while everything is built: the press is answered at once, and the cutscene starts clean when you step in
  const o = document.createElement('div'); o.id = 'loading';
  o.style.cssText = 'position:fixed;inset:0;z-index:12;background:#030303;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;text-align:center;color:#d9cfb6;transition:opacity 1.2s;padding:0 8vw;font-family:inherit';
  const lines = G.hunt ? ['凍　湖　獵　場', '冰層下的東西，他都獵過了。', '狼群不再怕他，牠們跟著他。', '湖面上只剩下一種獵物還沒倒下。'] : G.moon ? ['溺　月　聖　堂', '月被吞沒的那一夜，鐘聲停了。', '水漫過了長椅，燭火卻沒有熄。', '她仍站在祭壇前，低著頭，等月亮回來。'] : ['灰　燼　王　座', '王早已死去，盔甲卻還坐在王座上。', '火盆一盞一盞熄滅，直到有人推開大門。', '黑暗在等一副新的軀殼。'];
  o.innerHTML = lines.map((t, i) => '<div style="opacity:0;transition:opacity 1.6s ' + (0.15 + i * 0.85) + 's;' + (i ? 'font-size:clamp(14px,2.2vw,20px);letter-spacing:.26em' : 'font-size:clamp(28px,5vw,54px);letter-spacing:.4em;color:#e2cf9c;margin-bottom:12px') + '">' + t + '</div>').join('') + '<div id="ldmsg" style="margin-top:30px;font-size:13px;letter-spacing:.5em;opacity:.6;transition:opacity .6s,color .6s">載　入　中</div>';
  document.body.appendChild(o); requestAnimationFrame(() => requestAnimationFrame(() => { for (const c of o.children) if (c.id !== 'ldmsg') c.style.opacity = 1; }));
  const t0 = performance.now(); setTimeout(() => { for (const c of o.children) if (c.id !== 'ldmsg') { c.style.transition = 'none'; c.style.opacity = 1; } }, 4200); // whatever the browser did with the fades, the words are there
  setTimeout(() => {
    try { init(); for (let k = 0; k < 3; k++) composer.render(); } catch (e) { console.error(e); $('ldmsg').textContent = '錯誤：' + e.message; $('ldmsg').style.opacity = 1; return; }
    const go2 = () => { o.removeEventListener('pointerdown', go2); if (!G.noLock && !G.touch) lockPointer(); o.style.opacity = 0; o.style.pointerEvents = 'none'; setTimeout(() => o.remove(), 1300); resetFight(); G.entered = true; G.last = performance.now(); };
    if (G.noLock) { go2(); return; }
    setTimeout(() => { const m = $('ldmsg'); m.textContent = '—　點擊畫面　進入　—'; m.style.opacity = 1; m.style.color = '#e2cf9c'; o.addEventListener('pointerdown', go2); }, Math.max(0, 3600 - (performance.now() - t0)));
  }, 90);
}
function lockPointer() { try { const p = renderer.domElement.requestPointerLock?.(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(G.pr); renderer.setSize(w, h); composer.setSize(w * G.pr, h * G.pr);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const sc = h * G.pr * 0.5 / Math.tan(camera.fov * Math.PI / 360); fire.mat.uniforms.uScale.value = sc; smoke.mat.uniforms.uScale.value = sc;
  if (G.started && boss) { try { composer.render(); } catch (e) { } } // resizing wipes the canvas: draw again at once or the screen blinks black for a frame
}

// =====================================================================
// actors
// =====================================================================
function makeSword(len, width, bladeMat, hiltMat, glowMat) {
  const g = new THREE.Group();
  const s = new THREE.Shape(); const w = width / 2;
  s.moveTo(-w * 0.75, 0); s.lineTo(-w, len * 0.08); s.lineTo(-w * 0.72, len * 0.86); s.lineTo(0, len); s.lineTo(w * 0.72, len * 0.86); s.lineTo(w, len * 0.08); s.lineTo(w * 0.75, 0);
  const bg = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: width * 0.11, bevelSize: width * 0.3, bevelSegments: 1 }); bg.translate(0, 0.1, -0.003);
  const blade = new THREE.Mesh(bg, bladeMat); blade.castShadow = true; g.add(blade);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(width * 3.6, 0.03, 0.05), hiltMat); guard.position.y = 0.09; guard.castShadow = true; g.add(guard);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.24, 8), hiltMat); grip.position.y = -0.04; g.add(grip);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), hiltMat); pom.position.y = -0.17; g.add(pom);
  if (glowMat) { const f = new THREE.Mesh(new THREE.BoxGeometry(width * 0.16, len * 0.8, width * 0.3), glowMat); f.position.y = 0.1 + len * 0.42; g.add(f); }
  const base = new THREE.Object3D(); base.position.y = 0.12; g.add(base);
  const tip = new THREE.Object3D(); tip.position.y = 0.1 + len; g.add(tip);
  return { group: g, base, tip };
}
// The professionally modelled knight is shown; the animation library plays on a hidden rig and every frame
// its pose is copied across bone by bone (both rigs rest in a T-pose, so world-space rotations carry over).
const RT_MAP = (() => {
  const m = [['pelvis', 'Hips'], ['spine_01', 'Spine'], ['spine_02', 'Spine1'], ['spine_03', 'Spine2'], ['neck_01', 'Neck'], ['Head', 'Head']];
  for (const [u, M] of [['l', 'Left'], ['r', 'Right']]) {
    m.push(['clavicle_' + u, M + 'Shoulder'], ['upperarm_' + u, M + 'Arm'], ['lowerarm_' + u, M + 'ForeArm'], ['hand_' + u, M + 'Hand']);
    for (const [f, F] of [['thumb', 'Thumb'], ['index', 'Index'], ['middle', 'Middle'], ['ring', 'Ring'], ['pinky', 'Pinky']]) for (let i = 1; i <= 3; i++) m.push([f + '_0' + i + '_' + u, M + 'Hand' + F + i]);
    m.push(['thigh_' + u, M + 'UpLeg'], ['calf_' + u, M + 'Leg'], ['foot_' + u, M + 'Foot'], ['ball_' + u, M + 'ToeBase']);
  }
  return m;
})();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _mq = new THREE.Quaternion();
function makeActor(scale, tune) {
  const root = new THREE.Group(); scene.add(root);
  const src = SkeletonUtils.clone(assets.model); src.scale.setScalar(scale); src.traverse(o => { if (o.isMesh) o.visible = false; }); root.add(src);
  const model = SkeletonUtils.clone(assets.knight); const box = new THREE.Box3().setFromObject(model); model.scale.multiplyScalar(1.84 * scale / (box.max.y - box.min.y)); root.add(model);
  const A = { root, model, src, scale, baseScale: model.scale.x, mixer: new THREE.AnimationMixer(src), actions: {}, bones: {}, mats: [], rt: [], cur: null, curName: '', swing: {}, bb: new V3(), bt: new V3(), pb: new V3(), pt: new V3() };
  const sb = {}, conv = new Map();
  src.traverse(o => { if (o.isBone) sb[o.name] = o; });
  const toStd = m => {
    if (conv.has(m)) return conv.get(m);
    const n = new THREE.MeshStandardMaterial({ name: m.name, map: m.map || null, normalMap: m.normalMap || null, color: 0xffffff, roughness: 0.5, metalness: 0.55, envMapIntensity: 0.6 });
    if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 8; }
    { const t = assets.ptex, rm = t.ma.clone(); rm.repeat.set(5, 5); rm.needsUpdate = true; n.roughnessMap = rm; n.roughness = 0.9; if (!n.normalMap) { const nm = t.mn.clone(); nm.repeat.set(5, 5); nm.needsUpdate = true; n.normalMap = nm; n.normalScale = new THREE.Vector2(0.45, 0.45); } }
    if (tune) tune(n); conv.set(m, n); A.mats.push(n); return n;
  };
  model.traverse(o => {
    if (o.isBone) { const n = o.name.replace(/^mixamorig:?/, ''); if (!A.bones[n]) A.bones[n] = o; } // this file nests a twin of every bone (body rig > helmet rig): drive the outer one, the twin follows
    if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.material = Array.isArray(o.material) ? o.material.map(toStd) : toStd(o.material); }
  });
  { // put the hidden rig into its true T-pose (the frame of the reference clip with the widest arm span) before measuring bone offsets
    const ref = A.mixer.clipAction(assets.clips.A_TPose), d = ref.getClip().duration, pa = new V3(), pb = new V3(); let best = 0, bt = 0; ref.play();
    for (let t = 0; t <= d; t += d / 30) { ref.time = t; A.mixer.update(0); root.updateMatrixWorld(true); const span = sb.hand_l.getWorldPosition(pa).distanceTo(sb.hand_r.getWorldPosition(pb)); if (span > best) { best = span; bt = t; } }
    ref.time = bt; A.mixer.update(0); A.tposeT = bt;
  }
  root.updateMatrixWorld(true);
  // The two rigs do not rest in exactly the same pose (arm and leg angles differ), so first work out, per bone,
  // the rotation that lines the knight's resting limb up with the animation rig's resting limb.
  const m2 = Object.fromEntries(RT_MAP), childOf = { spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head' }, inherit = { Head: 'neck_01' };
  for (const u of ['l', 'r']) {
    Object.assign(childOf, { ['clavicle_' + u]: 'upperarm_' + u, ['upperarm_' + u]: 'lowerarm_' + u, ['lowerarm_' + u]: 'hand_' + u, ['hand_' + u]: 'middle_01_' + u, ['thigh_' + u]: 'calf_' + u, ['calf_' + u]: 'foot_' + u, ['foot_' + u]: 'ball_' + u });
    inherit['ball_' + u] = 'foot_' + u;
    for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) { childOf[f + '_01_' + u] = f + '_02_' + u; childOf[f + '_02_' + u] = f + '_03_' + u; inherit[f + '_03_' + u] = f + '_02_' + u; }
  }
  const align = {}, pa = new V3(), pb = new V3(), wp = o => o.getWorldPosition(new V3());
  for (const [u, M] of RT_MAP) {
    const s = sb[u], t = A.bones[M]; if (!s || !t) continue;
    const cu = childOf[u], cs = cu && sb[cu], ct = cu && A.bones[m2[cu]];
    if (cs && ct) { pa.copy(wp(ct)).sub(wp(t)).normalize(); pb.copy(wp(cs)).sub(wp(s)).normalize(); align[u] = new THREE.Quaternion().setFromUnitVectors(pa, pb); }
    else align[u] = (inherit[u] && align[inherit[u]]) ? align[inherit[u]].clone() : new THREE.Quaternion();
    const tRef = align[u].clone().multiply(t.getWorldQuaternion(new THREE.Quaternion()));
    const e = { sb: s, tb: t, off: s.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(tRef), wq: new THREE.Quaternion() };
    t.userData.rt = e; A.rt.push(e); A.bones[u] = t;
  }
  A.hipS = sb.pelvis; A.hipT = A.bones.Hips;
  A.hipY0 = root.worldToLocal(A.hipT.getWorldPosition(new V3())).y; A.hipRatio = A.hipY0 / root.worldToLocal(A.hipS.getWorldPosition(new V3())).y;
  A.unit = scale / A.bones.RightHand.getWorldScale(new V3()).x; // metres (at this actor's size) -> bone-local units
  A.mixer.stopAllAction();
  for (const n in assets.clips) A.actions[n] = A.mixer.clipAction(assets.clips[n]);
  return A;
}
function roarPose(dt) { // chest out, head thrown back, on top of whatever the body is doing
  const B = boss;
  if (B.alive && !B.hidden && B.state !== 'sleep' && B.state !== 'intro') { // alive: the chest rises and falls, faster when he is working; and the head keeps turning to find you
    const b = B.A.bones, Pp = player.pos, toP2 = Math.atan2(Pp.x - B.pos.x, Pp.z - B.pos.z), watch = B.state === 'idle' || B.state === 'wake' || B.state === 'recoil' || (B.state === 'atk' && B.atk && B.atk.def.custom && !(B.av && B.av.spin));
    B.breath = (B.breath || 0) + dt * (B.state === 'atk' ? 3.4 : B.state === 'stun' || B.state === 'recoil' ? 4.6 : 1.7); b.Spine2.scale.setScalar(1 + 0.013 * Math.sin(B.breath)); b.Spine1.scale.setScalar(1 + 0.006 * Math.sin(B.breath - 0.5));
    B.look = (B.look || 0) + ((watch ? clamp(angDiff(B.yaw, toP2), -0.8, 0.8) : 0) - (B.look || 0)) * (1 - Math.exp(-4.5 * dt));
    b.Neck.quaternion.multiply(_q1.setFromAxisAngle(tmp3.set(0, 1, 0), B.look * 0.4)); b.Head.quaternion.multiply(_q1.setFromAxisAngle(tmp3.set(0, 1, 0), B.look * 0.6)); } if (B.q && B.alive && B.state !== 'down' && B.state !== 'stun') { const b = B.A.bones, ax = tmp3.set(1, 0, 0), k = B.state === 'atk' ? 0.45 : 1; for (const [n, a] of [['Spine', -0.035], ['Spine1', -0.06], ['Spine2', -0.07], ['Neck', -0.1], ['Head', 0.03]]) b[n].quaternion.multiply(_q1.setFromAxisAngle(ax, a * k)); }
  if (B.headDown) { const hx = tmp3.set(1, 0, 0); B.A.bones.Neck.quaternion.multiply(_q1.setFromAxisAngle(hx, 0.3 * B.headDown)); B.A.bones.Head.quaternion.multiply(_q1.setFromAxisAngle(hx, 0.4 * B.headDown)); B.A.bones.Spine2.quaternion.multiply(_q1.setFromAxisAngle(hx, 0.14 * B.headDown)); }
  if (B.hunch > 0 || B.spasm > 0) { const b = B.A.bones, ax = tmp3.set(1, 0, 0), h = B.hunch || 0, sp = B.spasm > 0 ? Math.sin(B.spasm * Math.PI) : 0; if (B.spasm > 0) B.spasm -= dt * 2.4;
    for (const [n, a, c] of [['Spine', 0.1, -0.08], ['Spine1', 0.14, -0.12], ['Spine2', 0.16, -0.14], ['Neck', 0.2, -0.2], ['Head', 0.15, -0.25]]) b[n].quaternion.multiply(_q1.setFromAxisAngle(ax, a * h + c * sp)); }
  { const at = B.alive && B.state === 'atk' && B.atk, tg = at ? (B.trailOn ? -0.55 : B.windup || 0) : 0, c0 = B.coil || 0, c = B.coil = c0 + (tg - c0) * (1 - Math.exp(-(tg < c0 ? 26 : 8) * dt));
    if (Math.abs(c) > 0.01) { const b = B.A.bones, amp = at ? clamp((B.atk.def.dmg || 22) / 22, 0.65, 1.5) : 1, sh = at && B.atk.held && B.atk.hold > 0 ? Math.sin(G.time * 41) * 0.014 : 0, ax = tmp3.set(1, 0, 0), k = c * amp;
      for (const [n, a] of [['Spine', -0.08], ['Spine1', -0.11], ['Spine2', -0.12]]) b[n].quaternion.multiply(_q1.setFromAxisAngle(ax, a * k + sh));
      tmp3.set(0, 1, 0); for (const [n, a] of [['Spine1', 0.2], ['Spine2', 0.22], ['Neck', -0.18], ['Head', -0.16]]) b[n].quaternion.multiply(_q1.setFromAxisAngle(tmp3, a * k)); } }
  if (!(B.roarT > 0)) return; B.roarT -= dt; const k = Math.sin(clamp(1 - B.roarT / B.roarD, 0, 1) * Math.PI), b = B.A.bones, ax = tmp3.set(1, 0, 0);
  for (const [n, a] of [['Spine', -0.1], ['Spine1', -0.14], ['Spine2', -0.14], ['Neck', -0.18], ['Head', -0.22]]) b[n].quaternion.multiply(_q1.setFromAxisAngle(ax, a * k));
  for (const [n, a] of [['LeftArm', 0.3], ['RightArm', -0.3]]) b[n].quaternion.premultiply(_q1.setFromAxisAngle(tmp3.set(0, 0, 1), a * k));
}
function startRoar(d) { boss.roarT = boss.roarD = d; }
function parentWorldQ(A, o) { if (o.userData.rt) return o.userData.rt.wq; if (o === A.model || !o.parent) return _mq; return parentWorldQ(A, o.parent).clone().multiply(o.quaternion); }
function retarget(A) {
  A.root.updateMatrixWorld(true); A.model.getWorldQuaternion(_mq);
  for (const e of A.rt) { e.sb.getWorldQuaternion(_q1); e.wq.copy(_q1).multiply(e.off); e.tb.quaternion.copy(_q2.copy(parentWorldQ(A, e.tb.parent)).invert().multiply(e.wq)); }
  const v = A.root.worldToLocal(A.hipS.getWorldPosition(tmp3)); v.multiplyScalar(A.hipRatio);
  A.hipT.position.copy(A.hipT.parent.worldToLocal(A.root.localToWorld(v)));
}
// Sword in the fist the way a person holds one: grip across the palm along the knuckle line,
// blade leaving on the thumb side, cutting edge in line with the fingers.
function attachSword(A, sw, size) {
  A.sword = sw; A.tip = sw.tip; A.base = sw.base;
  const hand = A.bones.RightHand, b = A.bones; hand.add(sw.group); A.root.updateMatrixWorld(true);
  const ws = hand.getWorldScale(new V3()).x, idx = b.RightHandIndex1, pinky = b.RightHandPinky1 || b.RightHandRing1, mid = b.RightHandMiddle1 || idx, thumb = b.RightHandThumb1;
  let by = new V3(0, 0, 1), finger = new V3(0, 1, 0), centre = new V3(0, 0.09 / ws, 0);
  if (idx && pinky && idx !== pinky) { by = idx.position.clone().sub(pinky.position).normalize(); finger = mid.position.clone().normalize(); centre = idx.position.clone().add(pinky.position).multiplyScalar(0.5 * 0.82); }
  const bx = finger.clone().addScaledVector(by, -finger.dot(by)).normalize(), bz = new V3().crossVectors(bx, by);
  const palm = thumb ? Math.sign(thumb.position.clone().sub(centre).dot(bz)) || 1 : 1;
  sw.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(bx, by, bz));
  sw.group.position.copy(centre).addScaledVector(bz, palm * 0.03 * size / ws);
  A.swordBase = size / ws; sw.group.scale.setScalar(A.swordBase); A.swordPos = sw.group.position.clone();
}
// attach a prop built in metres to a bone of the modelled character
function pieceU(A, bone, obj, x = 0, y = 0, z = 0) { obj.scale.multiplyScalar(A.unit); obj.position.set(x * A.unit, y * A.unit, z * A.unit); obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); A.bones[bone].add(obj); return obj; }
function steelMat(color, rough, rep = 2, extra = {}) { // armour plate with real scratches, pitting and rust from a scanned metal
  const t = assets.ptex, c = x => { const k = x.clone(); k.repeat.set(rep, rep); k.needsUpdate = true; return k; };
  return new THREE.MeshStandardMaterial({ color, normalMap: c(t.mn), roughnessMap: c(t.ma), aoMap: c(t.ma), metalness: 0.92, roughness: rough, normalScale: new THREE.Vector2(1.1, 1.1), envMapIntensity: 0.7, ...extra });
}
function dressCape(cape, color, torn) { // velvet weave + ragged hem
  const t = assets.ptex, d = t.vd.clone(), n = t.vn.clone(); d.repeat.set(3, 4); n.repeat.set(3, 4); d.needsUpdate = n.needsUpdate = true;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#000';
  for (let i = 0; i < 26; i++) { const px = Math.random() * 256, w = rnd(6, 22), h = rnd(8, torn); x.beginPath(); x.moveTo(px - w, 256); x.lineTo(px + rnd(-4, 4), 256 - h); x.lineTo(px + w, 256); x.fill(); }
  for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(rnd(20, 236), rnd(120, 235), rnd(2, 6), rnd(4, 14), rnd(0, 3), 0, 6.3); x.fill(); }
  const a = new THREE.CanvasTexture(c);
  Object.assign(cape.mat, { map: d, normalMap: n, alphaMap: a, alphaTest: 0.5, roughness: 0.88 }); cape.mat.color.set(color); cape.mat.normalScale = new THREE.Vector2(1.4, 1.4); cape.mat.needsUpdate = true;
}
function play(A, name, o = {}) {
  const a = A.actions[name]; if (!a) { console.warn('missing clip', name); return A.cur; }
  const { fade = 0.15, loop = false, speed = 1, start = 0 } = o, prev = A.cur;
  a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = speed; a.time = start; a.setEffectiveWeight(1);
  if (prev && prev !== a) a.crossFadeFrom(prev, fade, false);
  a.play(); A.cur = a; A.curName = name; return a;
}
// Sample a clip on the real rig and find when the blade is actually moving fast -> hit windows.
function analyze(A, name) {
  const a = A.actions[name]; if (!a) return; const dur = a.getClip().duration, step = 1 / 60;
  A.mixer.stopAllAction(); a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play();
  const sp = [], rs = [], prev = new V3(), cur = new V3();
  for (let i = 0, t = 0; t <= dur; i++, t += step) { a.time = t; A.mixer.update(0); retarget(A); A.root.updateMatrixWorld(true); A.tip.getWorldPosition(cur); sp.push(i ? cur.distanceTo(prev) / step : 0); rs.push(Math.hypot(cur.x - A.root.position.x, cur.z - A.root.position.z)); prev.copy(cur); }
  const mx = Math.max(...sp), th = Math.max(mx * 0.42, 4.5 * A.scale); let wins = [], s = -1;
  for (let i = 0; i < sp.length; i++) { if (sp[i] > th) { if (s < 0) s = i; } else if (s >= 0) { wins.push([s * step, i * step]); s = -1; } }
  if (s >= 0) wins.push([s * step, dur]);
  const m = []; for (const w of wins) { if (m.length && w[0] - m[m.length - 1][1] < 0.12) m[m.length - 1][1] = w[1]; else m.push(w); }
  wins = m.filter(w => w[1] - w[0] >= 0.045).map(w => [Math.max(0, w[0] - 0.02), Math.min(dur, w[1] + 0.035)]);
  if (!wins.length) wins = [[dur * 0.3, dur * 0.6]];
  let reach = 0; for (const w of wins) for (let i = Math.floor(w[0] / step); i <= Math.min(rs.length - 1, Math.ceil(w[1] / step)); i++) reach = Math.max(reach, rs[i]);
  A.swing[name] = { wins, dur, reach: reach + 0.35 }; a.stop();
}
function updateBlade(A) { A.pb.copy(A.bb); A.pt.copy(A.bt); A.base.getWorldPosition(A.bb); A.tip.getWorldPosition(A.bt); }
function bladeTouch(A, T, r, h) {
  for (let s = 0; s < 3; s++) {
    tmp.lerpVectors(A.pb, A.bb, s / 2); tmp2.lerpVectors(A.pt, A.bt, s / 2);
    for (let i = 0; i <= 6; i++) { tmp3.lerpVectors(tmp, tmp2, i / 6); const dx = tmp3.x - T.pos.x, dz = tmp3.z - T.pos.z; if (tmp3.y > T.pos.y - 0.3 && tmp3.y < T.pos.y + h && dx * dx + dz * dz < r * r) return tmp3.clone(); }
  }
  return null;
}

// =====================================================================
// player
// =====================================================================
// How far each body change has progressed in forms 1 / 2 / 3, and when it happens inside each transformation (seconds).
const MORPH = { horn: [1, 0.86, 0.86], cape: [1, 0, 0], wound: [0, 1, 1], wing: [0, 1, 1], spread: [0, 1, 1], x2: [0, 1, 1], rift: [0, 0, 1], tatter: [0, 0, 1], halo: [0, 0, 1], blade: [1, 1.12, 1.32], dark: [0, 0, 1], hover: [0, 0, 1], grow: [1, 1.08, 1.14], ecx: [0.62, 0, 0], ecs: [1, 0.84, 1.02], cor: [0.5, 0.85, 1.3], web: [0, 1, 1], crack: [0, 0, 1], pool: [0, 0, 1] };
const MTL = {
  2: { dur: 21.0, roar: 17.4, t: { horn: [2.2, 4.0], cape: [4.4, 8.0], wound: [8.2, 9.4], wing: [9.6, 13.6], web: [12.9, 15.0], spread: [15.2, 16.6], x2: [15.4, 16.6], blade: [15.6, 16.8], grow: [16.6, 19.0] } },
  3: { dur: 21, roar: 17.6, t: { ecs: [2.4, 5.4], cor: [13.8, 16.6], rift: [2.4, 5.4], tatter: [5.8, 9.0], halo: [9.4, 13.8], blade: [14.0, 15.6], dark: [13.8, 16.6], hover: [15.4, 17.4], grow: [15.8, 18.6] } }
};
// the Saint's changes run to their own clock
const MTLQ = {
  2: { dur: 18.2, roar: 14.6, t: { ecx: [2.2, 4.6], ecs: [2.2, 4.6], cor: [12.4, 14.4], cape: [8.8, 10.6], wing: [10.0, 12.2], spread: [12.4, 14.0], x2: [12.6, 13.8], blade: [12.8, 14.0], grow: [13.8, 16.2] } },
  3: { dur: 19.6, roar: 15.6, t: { crack: [3.0, 6.2], pool: [6.6, 10.2], dark: [7.0, 11.4], tatter: [11.0, 13.6], ecs: [12.6, 15.2], cor: [13.0, 15.4], blade: [13.6, 15.2], hover: [15.6, 17.4], grow: [15.8, 18.2] } }
};
const mtl = to => (boss.q ? MTLQ : MTL)[to];
function setMorphPhase(ph) { const B = boss; B.mv = B.mv || {}; for (const k in MORPH) B.mv[k] = MORPH[k][ph - 1]; B.backN = ph >= 2 ? 7 : 0; }
const PATK = {
  L1: { clip: 'Sword_Regular_A', speed: 1.0, dmg: 30, post: 7, st: 11, next: 'L2', rec: 'Sword_Regular_A_Rec' },
  L2: { clip: 'Sword_Regular_B', speed: 1.0, dmg: 32, post: 7, st: 11, next: 'L3', rec: 'Sword_Regular_B_Rec' },
  L3: { clip: 'Sword_Regular_C', speed: 1.1, dmg: 46, post: 12, st: 15, next: 'L1', tail: 0.45, heavy: true },
  DASH: { clip: 'Sword_Dash', speed: 1.15, dmg: 48, post: 12, st: 17, lunge: 5.5, tail: 0.4, heavy: true },
  JUMP: { clip: 'Sword_Attack', speed: 1.2, dmg: 74, post: 22, st: 26, lunge: 3.6, hop: 1.5, tail: 0.5, heavy: true },
  EXEC: { clip: 'Sword_Attack', speed: 1.0, dmg: 0, post: 0, st: 0, exec: true, tail: 0.5 }
};
function buildPlayer() {
  const A = makeActor(1, m => { m.roughness = 0.46; m.metalness = 0.7; m.color.setScalar(1.15); });
  attachSword(A, makeSword(0.98, 0.058, steelMat(0xaab2ba, 0.5, 1), new THREE.MeshStandardMaterial({ color: 0x3a2c1c, metalness: 0.7, roughness: 0.5 })), 1);
  for (const n of ['Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C', 'Sword_Dash', 'Sword_Attack', 'Sword_Heavy_Combo']) analyze(A, n);
  // heavy chain = sections of the heavy combo clip
  const hw = A.swing.Sword_Heavy_Combo, n = Math.min(3, hw.wins.length);
  for (let i = 0; i < n; i++) PATK['H' + i] = { clip: 'Sword_Heavy_Combo', speed: 1.12, dmg: 58 + i * 8, post: 17 + i * 3, st: 22, heavy: true, seg: i, from: i ? (hw.wins[i - 1][1] + hw.wins[i][0]) / 2 : 0, to: i < hw.wins.length - 1 ? (hw.wins[i][1] + hw.wins[i + 1][0]) / 2 + 0.1 : hw.dur, next: i < n - 1 ? 'H' + (i + 1) : null, heavyChain: true };
  player = { A, pos: new V3(), yaw: Math.PI, imp: new V3(), maxHp: 1000, maxSt: 100, r: 0.4, trail: new Trail(scene, 0xbfd8ff, 0.18), cape: new Cape(scene, 0.72, 1.18, 0x161a26, 8, 12) };
  dressCape(player.cape, 0x39425c, 26);
  { // the red potion he drinks from
    const v = new THREE.Group(), glass = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x7a0a0a, emissive: 0xaa1010, emissiveIntensity: 1.6, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.85 }));
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.04, 10), glass.material), cork = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.02, 8), new THREE.MeshStandardMaterial({ color: 0x5a3a1c, roughness: 0.9 }));
    neck.position.y = 0.07; cork.position.y = 0.1; v.add(glass, neck, cork); pieceU(A, 'LeftHand', v, 0, 0.09, 0.035); v.visible = false; player.vial = v;
  }
}
function setP(state) { player.state = state; player.t = 0; player.loco = null; if (player.vial) player.vial.visible = false; }
function pLoco(name, speed) { const P = player; if (P.loco !== name) { P.loco = name; play(P.A, name, { loop: true, fade: 0.24, speed }); } else P.A.cur.timeScale = speed; }
function useSt(v) { player.st = Math.max(0, player.st - v * 0.22); player.stDelay = 0.75; }
function startAtk(id) {
  const P = player, def = PATK[id]; if (!def) return;
  if (!def.exec) { if (P.st <= 0) return; useSt(def.st); }
  const sw = P.A.swing[def.clip], from = def.from || 0, to = def.to || sw.dur;
  const wins = sw.wins.filter(w => w[0] >= from - 0.01 && w[1] <= to + 0.2);
  setP('atk'); P.atk = { id, def, from, to, wins: wins.length ? wins : [[from + (to - from) * 0.3, from + (to - from) * 0.6]], wi: -1, hit: false, moved: 0 };
  play(P.A, def.clip, { start: from, speed: def.speed, fade: 0.09 });
  P.aim = boss.alive && !boss.hidden && (G.lock || dist2(P.pos, boss.pos) < 8);
  if (P.aim) P.yaw = turn(P.yaw, Math.atan2(boss.pos.x - P.pos.x, boss.pos.z - P.pos.z), 2.2);
}
function startRoll(mv) {
  const P = player; if (P.st <= 0) return; useSt(19); if (input.buf && input.buf.type === 'roll') input.buf = null;
  if (mv.lengthSq() > 0.01) P.yaw = Math.atan2(mv.x, mv.z);
  setP('roll'); play(P.A, 'Roll', { speed: 1.75, fade: 0.07 }); sfx.whoosh(0.15, 200, 600, 0.35); sfx.smp('cloth', 0.6, 1); sfx.smp('chainmail', 0.45, 1.1);
}
function inputDir(out) {
  const k = input.keys, f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0) - (input.jy || 0), r = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + (input.jx || 0);
  out.set(-Math.sin(cam.yaw) * f + Math.cos(cam.yaw) * r, 0, -Math.cos(cam.yaw) * f - Math.sin(cam.yaw) * r);
  if (out.lengthSq() > 1) out.normalize(); if (G.cine) out.set(0, 0, 0); return out;
}
function takeBuf(type) { const b = input.buf; if (b && b.type === type && G.time - b.t < 0.6) { input.buf = null; return true; } return false; }
const mv = new V3();
function ctext(t, cls = '', pos) { // floats up from where it happened (default: over the hero's head)
  const els = $('ctexts').children, e = els[G.ctI = ((G.ctI || 0) + 1) % els.length];
  e.firstChild.textContent = t; e.className = 'ct'; void e.offsetWidth; e.className = 'ct on ' + cls;
  e._life = 1.3; e._pos = (pos ? pos.clone() : player.pos.clone().setY(player.y + 2.2)); e._rot = rnd(-5, 5); e._dx = rnd(-18, 18);
}
function noStamina() { G.stFlash = 0.5; ctext('體力不足', 'bad'); input.buf = null; }
function tryActions(P, allowBlock = true) {
  if (input.buf && P.st <= 0 && G.time - input.buf.t < 0.6 && ['roll', 'light', 'heavy', 'jump'].includes(input.buf.type)) { noStamina(); return false; }
  const sprint = (input.keys.ShiftLeft || input.keys.ShiftRight) && mv.lengthSq() > 0.01;
  if (takeBuf('roll')) { if (P.st > 0) { startRoll(mv); return true; } }
  if (takeBuf('light')) {
    if (boss.state === 'stun' && dist2(P.pos, boss.pos) < 4.6) { startAtk('EXEC'); return true; }
    if (P.st > 0) { startAtk(sprint && P.sprinting ? 'DASH' : 'L1'); return true; }
  }
  if (takeBuf('heavy') && P.st > 0) { startAtk('H0'); return true; }
  if (takeBuf('jump') && P.st > 0) { startAtk('JUMP'); return true; }
  if (takeBuf('drink') && P.flasks > 0 && P.hp < P.maxHp) { P.flasks--; sfx.smp('bottle', 0.9, 1); setP('drink'); P.healed = false; play(P.A, 'Consume', { fade: 0.1, speed: 1.45 }); return true; }
  if (allowBlock && input.block) { setP('block'); play(P.A, 'Sword_Block', { fade: 0.07, speed: 1.6 }); return true; }
  return false;
}
function playerLogic(dt) {
  const P = player, B = boss; P.t += dt;
  P.stDelay -= dt; if (P.stDelay <= 0 && P.state !== 'dead') P.st = Math.min(P.maxSt, P.st + (P.state === 'block' ? 14 : 42) * dt);
  P.pos.addScaledVector(P.imp, dt); P.imp.multiplyScalar(Math.exp(-6 * dt));
  P.inv = Math.max(0, P.inv - dt); P.iframe = false; P.trailOn = false; P.y = 0;
  if (P.healLeft > 0) { const h = Math.min(P.healLeft, 1250 * dt); P.healLeft -= h; P.hp = Math.min(P.maxHp, P.hp + h); for (let i = 0; i < 2; i++) { const a = G.time * 7 + i * Math.PI, hh = (G.time * 1.4 + i * 0.5) % 1; fire.spawn(P.pos.x + Math.sin(a) * 0.55, 0.1 + hh * 1.8, P.pos.z + Math.cos(a) * 0.55, 0, 0.8, 0, 0.55, 0.08, 3.4, 0.5 + hh, 0.35, 1); } }
  inputDir(mv); if (G.cine) { input.buf = null; P.inv = Math.max(P.inv, 0.3); }
  P.blockEdge = input.block && !P.blockWas; P.blockWas = input.block; if (P.blockEdge) { P.noParry = G.time - (P.lastBP ?? -9) < 0.5; P.lastBP = G.time; } /* a parry is a fresh press made just before the blow: not a guard already held, and not a button hammered */ if (G.god && P.state !== 'dead') P.hp = P.maxHp;
  const toB = Math.atan2(B.pos.x - P.pos.x, B.pos.z - P.pos.z), lockOn = G.lock && B.alive && !B.hidden;
  switch (P.state) {
    case 'recover':
    case 'free': {
      if (tryActions(P)) break;
      if (P.state === 'recover') { if (mv.lengthSq() > 0.02 && P.t > 0.18 || P.t > P.recDur) setP('free'); else break; }
      const moving = mv.lengthSq() > 0.01, wantSp = moving && (input.keys.ShiftLeft || input.keys.ShiftRight); if (P.st <= 0) P.winded = true; else if (!wantSp || P.st > 30) P.winded = false; /* out of breath: he jogs until he has some back, he does not stutter between the two */ const sprint = wantSp && !P.winded;
      P.sprinting = sprint;
      if (moving) {
        const spd = sprint ? 6.9 : 4.3; P.pos.addScaledVector(mv, spd * dt);
        P.yaw = turn(P.yaw, Math.atan2(mv.x, mv.z), 14 * dt);
        if (sprint) { useSt(11 * dt); P.stDelay = 0.4; pLoco('Sprint_Loop', 1.3); }
        else pLoco('Jog_Fwd_Loop', 1.5); // quicker, shorter steps: at the old rate each stride covered more floor than a man in armour takes
      } else { if (lockOn) P.yaw = turn(P.yaw, toB, 8 * dt); pLoco('Sword_Idle', 1); }
      break;
    }
    case 'roll': {
      const k = P.t / 0.62; if (k < 1) P.pos.addScaledVector(fwdOf(P.yaw, tmp), 12.5 * (1 - k) * dt);
      P.iframe = P.t > 0.03 && P.t < 0.46;
      if (P.t > 0.5 && (takeBuf('block') || P.blockEdge || (input.block && P.t > 0.6))) { setP('block'); play(P.A, 'Sword_Block', { fade: 0.07, speed: 1.6 }); break; }
      if (P.t > 0.66 && tryActions(P, false)) break;
      if (P.t > 0.8) setP('free');
      break;
    }
    case 'atk': {
      const a = P.atk, def = a.def, act = P.A.cur, tc = act.time, w = a.wins;
      let wi = -1; for (let i = 0; i < w.length; i++) if (tc >= w[i][0] && tc <= w[i][1]) wi = i;
      const first = w[0][0], last = w[w.length - 1][1];
      if (def.exec) { P.iframe = true; }
      else if (P.st > 0 && takeBuf('roll')) { startRoll(mv); break; } // nothing commits you: a roll or a guard cuts any swing short, at any point in it
      else if (takeBuf('block') || P.blockEdge) { setP('block'); play(P.A, 'Sword_Block', { fade: 0.07, speed: 1.6 }); break; }
      if (tc < first && P.aim) P.yaw = turn(P.yaw, toB, 12 * dt);
      else if (tc < first && mv.lengthSq() > 0.01 && !P.aim) P.yaw = turn(P.yaw, Math.atan2(mv.x, mv.z), 8 * dt);
      const d = dist2(P.pos, B.pos), lunge = def.lunge || 1.5, lw0 = first - 0.22 * def.speed, lw1 = first + 0.1;
      if (tc > lw0 && tc < lw1 && (d > B.r + 1.25 || !B.alive)) P.pos.addScaledVector(fwdOf(P.yaw, tmp), lunge / ((lw1 - lw0) / def.speed) * dt);
      if (def.hop) { const k = clamp(tc / first, 0, 1); P.y = Math.sin(k * Math.PI) * def.hop; if (k >= 1 && !a.landed) { a.landed = true; dustBurst(P.pos, 14, 2.5); shake(0.14); sfx.hit(0.5, true); } }
      if (wi >= 0 && a.wi !== wi) { a.hit = false; sfx.smp(['swing_01', 'swing_02', 'swing_03'], def.heavy ? 0.9 : 0.7, def.heavy ? 0.82 : 1.05); sfx.whoosh(def.heavy ? 0.25 : 0.18, def.heavy ? 260 : 420, def.heavy ? 1300 : 2100, def.heavy ? 0.3 : 0.2); }
      a.wi = wi; P.trailOn = wi >= 0;
      const done = tc >= Math.min(a.to, P.A.swing[def.clip].dur) - 0.03 || (def.tail && tc > last + def.tail);
      if (tc > last + 0.04 || done) { // chain / cancel
        if (def.next && takeBuf(def.heavyChain ? 'heavy' : 'light') && P.st > 0) { startAtk(def.next); break; }
        if (takeBuf('roll') && P.st > 0) { startRoll(mv); break; }
        if (input.block && tc > last + 0.12) { setP('block'); play(P.A, 'Sword_Block', { fade: 0.09, speed: 1.6 }); break; }
      }
      if (done) {
        if (def.rec) { setP('recover'); P.recDur = P.A.actions[def.rec].getClip().duration * 0.85; play(P.A, def.rec, { fade: 0.08 }); }
        else setP('free');
      }
      break;
    }
    case 'block': {
      const a = P.A.cur; if (a.time > 0.42) { a.time = 0.42; a.timeScale = 0; }
      if (B.alive && !B.hidden && dist2(P.pos, B.pos) < 14) P.yaw = turn(P.yaw, toB, 10 * dt);
      P.pos.addScaledVector(mv, 1.7 * dt);
      if (takeBuf('roll') && P.st > 0) { startRoll(mv); break; }
      if (takeBuf('light') && P.st > 0) { startAtk('L1'); break; }
      if (!input.block && P.t > 0.2) setP('free');
      break;
    }
    case 'hit': if (P.t > P.stunDur * 0.6 && P.st > 0 && takeBuf('roll')) { startRoll(mv); break; } if (P.t > P.stunDur * 0.7 && input.block) { setP('block'); play(P.A, 'Sword_Block', { fade: 0.07, speed: 1.6 }); break; } if (P.t > P.stunDur) setP('free'); break;
    case 'down': {
      P.iframe = P.t > 0.25;
      if (!P.up && P.t > 0.95) { P.up = true; play(P.A, 'LayToIdle', { speed: 1.55, fade: 0.2 }); }
      if (P.t > 1.75 && takeBuf('roll') && P.st > 0) { startRoll(mv); break; }
      if (P.t > 1.95) setP('free');
      break;
    }
    case 'drink': {
      P.pos.addScaledVector(mv, 1.4 * dt);
      P.vial.visible = P.t > 0.12 && P.t < 0.95;
      if (P.t > 0.3 && P.t < 0.8 && Math.random() < 0.4) { P.A.bones.Head.getWorldPosition(tmp); smoke.spawn(tmp.x + rnd(-0.05, 0.05), tmp.y - 0.02, tmp.z + rnd(-0.05, 0.05), rnd(-0.3, 0.3), rnd(-0.8, -0.2), rnd(-0.3, 0.3), 0.5, 0.04, 0.5, 0.02, 0.03, 0.9, 9, 0.3); } // drops running off the chin
      if (!P.healed && P.t > 0.36) { P.healed = true; P.healLeft = 480; sfx.heal(); sfx.smp(['bubble', 'bubble2'], 0.8, 1); ctext('生命回復', 'heal'); G.flash = 0.3; grade.uniforms.uFlash.value.set(0.9, 0.12, 0.1, 0);
        for (let i = 0; i < 40 * Q.parts; i++) { const a = rnd(0, 6.283); fire.spawn(P.pos.x + Math.sin(a) * 0.7, 0.05, P.pos.z + Math.cos(a) * 0.7, Math.cos(a) * 1.6, rnd(1.2, 3.2), -Math.sin(a) * 1.6, rnd(0.6, 1.2), rnd(0.05, 0.1), 3.2, 0.35, 0.3, 1, -0.4, 0.8); } }
      if (P.t > 0.82) setP('free');
      break;
    }
    case 'dead': break;
  }
  const r = Math.hypot(P.pos.x, P.pos.z); if (r > ARENA_R) { P.pos.x *= ARENA_R / r; P.pos.z *= ARENA_R / r; }
}
function playerPost(dt) {
  const P = player, B = boss;
  updateBlade(P.A);
  P.trail.update(dt, P.A.bb, P.A.bt, P.trailOn);
  P.cape.scale += ((['roll', 'down', 'dead'].includes(P.state) ? 0.25 : 1) - P.cape.scale) * (1 - Math.exp(-10 * dt));
  P.cape.update(dt, P.A, P.yaw, 0.06, 1);
  if (B.h && P.state === 'atk' && P.trailOn) hBladeVsWolves();
  if (P.state !== 'atk' || !P.trailOn || P.atk.hit || !B.alive || B.hidden || B.invuln) return;
  const def = P.atk.def;
  let pt = bladeTouch(P.A, B, B.r + 0.4, 4.8);
  if (!pt) { const d = dist2(P.pos, B.pos), a = Math.abs(angDiff(P.yaw, Math.atan2(B.pos.x - P.pos.x, B.pos.z - P.pos.z))); if (d < B.r + 1.75 && a < 1.1 && B.pos.y < 2) pt = tmp.copy(B.pos).lerp(P.pos, 0.35).setY(1.7).clone(); }
  if (!pt) return;
  P.atk.hit = true;
  if (def.exec) { hurtBoss(B.maxHp * 0.2, 0, pt, true); G.slowT = 0.9; G.slowF = 0.25; shake(0.7); sfx.boom(0.7); bossKnockdown(); return; }
  if (B.state === 'atk' && B.trailOn && !B.atk.hit && B.atk.sw && G.time - (G.clashAt ?? -9) > 6 && Math.abs(angDiff(B.yaw, Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z))) < 1.3) { // blade meets blade: his swing is turned, yours is spent, and both of you are thrown a step apart
    B.atk.hit = true; G.clashAt = G.time; ctext('交　鋒', 'gold', pt); sfx.smp(['metal_01', 'metal_02', 'metal_03'], 1, 1.0); sfx.clang(0.55, 1.1); sparks(pt, 90, [3.8, 2.8, 1.2], 13); impact(pt, true); G.real.puff(pt.x, pt.y, pt.z, 0, 0, 0, 0.8, 0.16, [1, 0.8, 0.5], { a: 0.9, gw: 8 });
    G.hitstop = Math.max(G.hitstop, 0.12); shake(0.34); tmp2.subVectors(P.pos, B.pos).setY(0).normalize(); P.imp.addScaledVector(tmp2, 4.5); addPosture(6); hurtBoss(def.dmg * 0.5, 0, pt, false); return; }
  hurtBoss(def.dmg, def.post, pt, def.heavy);
}
function hurtPlayer(dmg, from, o = {}) {
  const P = player; if (P.state === 'dead' || P.inv > 0) return false; if (!isFinite(dmg)) dmg = 25; dmg *= o.melee ? 3.75 : 3; /* steel is slower than his spells and hits harder */ if (G.god) dmg = 0.01;
  if (P.iframe) { if (P.state === 'roll' && !(G.dodgeT > 0)) { ctext('閃　避', 'good'); G.dodgeT = 0.5; G.slowT = Math.max(G.slowT, 0.12); G.slowF = 0.45; } return false; }
  const dirTo = Math.atan2(from.x - P.pos.x, from.z - P.pos.z), facing = Math.abs(angDiff(P.yaw, dirTo)) < 1.9;
  const pt = o.point || tmp.copy(P.pos).setY(1.2).clone(), away = fwdOf(dirTo, new V3()).multiplyScalar(-1);
  if (P.state === 'block' && !o.unb && facing) {
    if (P.t < 0.17 && !P.noParry && G.time - (P.lastBP ?? -9) < 0.24) { // parry
      ctext('彈　反', 'gold', pt); G.stat.parry++; sfx.smp(['metal_01', 'metal_02', 'metal_03'], 1, 1.15); sfx.clang(0.6, 1.3); sparks(pt, 110, [3.6, 2.6, 1.1], 13); impact(pt, true); G.real.puff(pt.x, pt.y, pt.z, 0, 0, 0, 1.0, 0.18, [1, 0.85, 0.55], { a: 1, gw: 8 }); G.hitstop = 0.12; shake(0.3); G.flash = 0.35; grade.uniforms.uFlash.value.set(1, 0.9, 0.7, 0);
      if (o.melee && boss.alive) { addPosture(30); bossRecoil(away); }
      if (o.proj) { const pj = o.proj; pj.back = true; pj.hit = true; pj.dir.subVectors(boss.pos, pj.pos).setY(0).normalize(); pj.speed = 27; pj.life = 2.2; pj.m.rotation.y = Math.atan2(pj.dir.x, pj.dir.z); ctext('反　彈', 'gold', pt); } /* caught on the turn of the blade and sent home */ P.st = Math.min(P.maxSt, P.st + 12); P.inv = 0.25; P.t = 0.1; return true;
    }
    ctext('格　擋', '', pt); sfx.smp(['metal_01', 'metal_02', 'metal_03'], 0.8, 0.8); sfx.clang(0.3, 0.8); sparks(pt, 54, [3.0, 2.0, 0.8], 9, away); impact(pt, false, away); G.real.puff(pt.x, pt.y, pt.z, 0, 0, 0, 0.55, 0.14, [1, 0.8, 0.5], { a: 0.8, gw: 7 }); shake(0.18); G.hitstop = 0.05; if (o.melee) boss.cdBonus = 0.25; // steel on steel; and a guard held true buys a breath before his next blow
    P.hp -= dmg * 0.12; useSt(dmg * 0.833); P.stDelay = 1.1; P.imp.addScaledVector(away, 5);
    if (P.st <= 0) { ctext('架勢崩潰', 'bad'); setP('hit'); P.stunDur = 1.0; play(P.A, 'Hit_Head', { fade: 0.05, speed: 0.6 }); sfx.hit(0.6, true); }
    if (P.hp <= 0) killPlayer(); return true;
  }
  P.hp -= dmg; G.stat.hits++; sfx.hit(0.9, true); sfx.smp(['blade_01', 'blade_02', 'blade_03'], 0.9, 0.8); shake(0.6); G.hitstop = 0.09; G.flash = 0.3; grade.uniforms.uFlash.value.set(0.7, 0.02, 0.0, 0);
  blood(pt, 26, away); P.imp.addScaledVector(away, o.knock ? 9 : 4.5); P.inv = Math.max(P.inv, 0.45); // a moment of mercy after any hit so multi-hit attacks cannot stack instantly
  if (P.hp <= 0) { killPlayer(); return true; }
  if (o.knock) { setP('down'); P.up = false; play(P.A, 'Hit_Knockback', { fade: 0.06 }); P.yaw = dirTo; }
  else { setP('hit'); P.stunDur = 0.48; play(P.A, Math.random() < 0.5 ? 'Hit_Chest' : 'Hit_Head', { fade: 0.05 }); }
  return true;
}
function killPlayer() {
  const P = player; P.hp = 0; setP('dead'); play(P.A, 'Death01', { fade: 0.1 }); G.slowT = 1.6; G.slowF = 0.35; G.deadT = 0;
  banner('你已戰死', 'dead', G.touch ? '點擊畫面 重新挑戰' : '點擊滑鼠 重新挑戰', 1e9); sfx.musicVol(0.08, 2); sfx.bell(0.5, 82);
}

// =====================================================================
// boss
// =====================================================================
const PH = {
  1: { name: '守墓騎士・瓦爾岡', sub: '', hp: 3000, glow: [0.55, 0.85, 1.9], cd: [0.4, 0.75], speed: 1.06, walk: 2.6, dmg: 1.2 },
  2: { name: '燼火之王・瓦爾岡', sub: '第二型態', hp: 3600, glow: [1.9, 0.6, 0.1], cd: [0.25, 0.5], speed: 1.15, walk: 3.2, dmg: 1.38 },
  3: { name: '深淵化身', sub: '最終型態', hp: 4200, glow: [1.7, 0.1, 0.18], cd: [0.12, 0.32], speed: 1.24, walk: 4.0, dmg: 1.55 }
};
const BATK = {
  combo: { clip: 'Sword_Regular_Combo', speed: 0.8, wind: 0.6, dmg: 20, minD: 0, maxD: 6.0, w: 3, ph: [1, 2, 3] },
  overhead: { clip: 'Sword_Attack', speed: 0.78, wind: 0.5, dmg: 34, knock: true, minD: 0, maxD: 6.4, w: 2.2, ph: [1, 2, 3], slam: true, cut: 0.7 },
  thrust: { clip: 'Sword_Dash', speed: 0.85, wind: 0.55, dmg: 27, knock: true, minD: 6.5, maxD: 14, w: 3, ph: [1, 2, 3], lunge: 10 },
  sweep: { clip: 'Sword_Regular_C', speed: 0.8, wind: 0.55, dmg: 25, minD: 0, maxD: 5.8, w: 2, ph: [1, 2, 3], cut: 0.8 },
  punch: { clip: 'Melee_Hook', speed: 0.7, wind: 0.8, dmg: 13, minD: 0, maxD: 3.2, w: 1.6, ph: [1, 2], fist: true },
  heavy: { clip: 'Sword_Heavy_Combo', speed: 0.92, wind: 0.7, dmg: 25, minD: 0, maxD: 6.6, w: 3.2, ph: [2, 3] },
  quick: { clip: 'Sword_Regular_A', speed: 0.8, wind: 0.4, dmg: 15, minD: 0, maxD: 5.2, w: 2.4, ph: [1, 2, 3] },                                   // a single fast cut from the shoulder
  backhand: { clip: 'Sword_Regular_B', speed: 0.8, wind: 0.4, dmg: 17, minD: 0, maxD: 5.4, w: 2.2, ph: [1, 2, 3] },                               // and its answer, back across
  twin: { clip: 'Sword_Regular_Combo', speed: 0.95, wind: 0.6, dmg: 18, minD: 0, maxD: 5.8, w: 2.4, ph: [1, 2, 3], maxW: 2 },                    // two quick cuts and out
  stepcut: { clip: 'Sword_Regular_C', speed: 0.85, wind: 0.55, dmg: 26, minD: 5, maxD: 10, w: 2.6, ph: [1, 2, 3], lunge: 7, cut: 0.6 },           // a long step in behind a level cut
  crush: { clip: 'Sword_Heavy_Combo', speed: 0.95, wind: 0.7, dmg: 27, knock: true, minD: 0, maxD: 6.4, w: 2.2, ph: [1], maxW: 2 },              // two heavy blows, before he has the whole flurry
  dthrust: { clip: 'Sword_Dash', speed: 0.9, wind: 0.55, dmg: 28, knock: true, minD: 3.5, maxD: 9, w: 2.0, ph: [1, 2, 3], lunge: 8, holdR: [0.35, 0.9] }, // the point is held back, then sent
  flank: { custom: flankAtk, steel: true, dmg: 20, minD: 0, maxD: 7, w: 3.0, ph: [1, 2, 3] },
  pass: { custom: passAtk, steel: true, dmg: 24, knock: true, minD: 3, maxD: 12, w: 2.8, ph: [1, 2, 3] },
  retreat: { custom: retreatAtk, steel: true, dmg: 22, minD: 0, maxD: 5.5, w: 2.6, ph: [1, 2, 3] },
  whirlwind: { custom: whirlwindAtk, steel: true, dmg: 17, minD: 0, maxD: 7, w: 3.0, ph: [1, 2, 3] },
  jumpcut: { custom: jumpcutAtk, steel: true, who: 'k', dmg: 32, knock: true, minD: 3, maxD: 11, w: 2.8, ph: [1, 2, 3] },
  brawl: { custom: brawlAtk, steel: true, who: 'k', dmg: 16, minD: 0, maxD: 5.5, w: 2.8, ph: [1, 2, 3] },
  chop: { custom: chopAtk, steel: true, who: 'k', dmg: 24, minD: 0, maxD: 6.5, w: 2.6, ph: [2, 3] },
  poke3: { custom: poke3Atk, steel: true, who: 'q', dmg: 16, minD: 2.5, maxD: 9, w: 3.0, ph: [1, 2, 3] },
  vault: { custom: vaultAtk, steel: true, who: 'q', dmg: 22, minD: 3, maxD: 11, w: 2.6, ph: [1, 2, 3] },
  spin: { custom: spinAtk, steel: true, who: 'q', dmg: 20, minD: 0, maxD: 7, w: 2.8, ph: [1, 2, 3] },
  wave: { clip: 'Sword_Regular_B', speed: 0.5, wind: 0.6, dmg: 16, minD: 8, maxD: 30, w: 3, ph: [2, 3], proj: true },
  leap: { custom: leapAtk, dmg: 30, knock: true, unb: true, minD: 7, maxD: 30, w: 2.6, ph: [2, 3] },
  blink: { custom: blinkAtk, minD: 0, maxD: 30, w: 2.2, ph: [3] },
  volley: { custom: volleyAtk, minD: 5, maxD: 30, w: 2.8, ph: [3] },
  cage: { custom: cageAtk, minD: 0, maxD: 30, w: 2.6, ph: [3] },
  cross: { custom: crossAtk, minD: 4, maxD: 30, w: 2.6, ph: [3] },
  charge: { clip: 'Shield_Dash', speed: 0.8, wind: 0.55, dmg: 22, knock: true, minD: 6, maxD: 13, w: 2.2, ph: [1, 2], lunge: 11, fist: true },
  gust: { custom: gustAtk, minD: 0, maxD: 9, w: 2.0, ph: [2] },
  aerial: { custom: aerialAtk, dmg: 34, knock: true, unb: true, minD: 0, maxD: 30, w: 2.6, ph: [2, 3] },
  breath: { custom: breathAtk, minD: 3, maxD: 12, w: 2.4, ph: [2, 3] },
  nova: { custom: novaAtk, minD: 0, maxD: 8.5, w: 1.8, ph: [3] },
  rain: { custom: rainAtk, minD: 0, maxD: 30, w: 1.8, ph: [3] },
  feint: { clip: 'Sword_Attack', speed: 0.8, wind: 0.5, dmg: 38, knock: true, minD: 0, maxD: 6.6, w: 2.4, ph: [1, 2], slam: true, cut: 0.7, holdR: [0.55, 1.4] },
  plough: { custom: ploughAtk, dmg: 22, knock: true, minD: 6, maxD: 30, w: 2.6, ph: [1, 2] },
  strafe: { custom: strafeAtk, minD: 0, maxD: 30, w: 2.4, ph: [] }, // retired
  triwave: { custom: triwaveAtk, minD: 4.5, maxD: 30, w: 2.4, ph: [2, 3] },
  whirl: { custom: whirlAtk, minD: 0, maxD: 11, w: 2.2, ph: [2] },
  firewall: { custom: firewallAtk, minD: 3, maxD: 30, w: 1.8, ph: [2, 3], ok: () => !G.walls.some(w => w.long) },
  clones: { custom: clonesAtk, minD: 0, maxD: 30, w: 2.6, ph: [3], breakOnHit: true },
  chain: { custom: chainAtk, minD: 0, maxD: 30, w: 2.6, ph: [3] },
  blinkSlash: { clip: 'Sword_Regular_A', speed: 0.62, wind: 0.5, dmg: 26, minD: 99, maxD: 0, w: 0, ph: [], cut: 0.25 }
};
function crackTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512); x.lineCap = 'round';
  for (let k = 0; k < 26; k++) {
    let px = Math.random() * 512, py = Math.random() * 512, a = Math.random() * 6.28; const w = rnd(0.8, 3.2);
    x.strokeStyle = 'rgba(255,255,255,' + rnd(0.5, 1) + ')'; x.lineWidth = w; x.shadowColor = '#fff'; x.shadowBlur = 6; x.beginPath(); x.moveTo(px, py);
    for (let n = 0; n < 9; n++) { a += rnd(-0.9, 0.9); px += Math.cos(a) * rnd(12, 34); py += Math.sin(a) * rnd(12, 34); x.lineTo(px, py); if (Math.random() < 0.25) { x.stroke(); x.beginPath(); x.moveTo(px, py); x.lineWidth = w * 0.5; } }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function taperedCurve(pts, r0, r1, mat) { // chain of tapering segments along a path (horns)
  const g = new THREE.Group(), up = new V3(0, 1, 0), curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2]))), N = 10;
  for (let i = 0; i < N; i++) {
    const a = curve.getPoint(i / N), b = curve.getPoint((i + 1) / N), len = a.distanceTo(b), ra = r0 + (r1 - r0) * i / N, rb = r0 + (r1 - r0) * (i + 1) / N;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, len * 1.08, 8), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); m.castShadow = true; g.add(m);
  }
  return g;
}
function buildBoss() {
  const crack = crackTexture(), glow = new THREE.MeshBasicMaterial({ color: 0xffffff }), joint = new THREE.MeshStandardMaterial({ emissive: 0xffffff });
  const moonB = G.moon, huntB = G.hunt; let hp = null;
  const A = makeActor(2.4, huntB ? (m => { const t = assets.ptex.ld.clone(); t.repeat.set(5, 5); t.needsUpdate = true; m.map = t; m.color.setRGB(0.36, 0.27, 0.2); m.metalness = 0.04; m.roughness = 0.9; m.envMapIntensity = 0.25; m.emissive = new THREE.Color(0); }) : moonB ? (m => { m.color.setRGB(0.62, 0.59, 0.53); m.metalness = 0.3; m.roughness = 0.42; m.envMapIntensity = 0.8; m.emissive = new THREE.Color(0xffffff); m.emissiveMap = crack; })
    : (m => { m.color.setScalar(0.3); m.metalness = 0.85; m.roughness = 0.5; m.emissive = new THREE.Color(0xffffff); m.emissiveMap = crack; }));
  if (moonB) { A.hipRatio *= QUEEN.raise; A.bones.Spine.scale.setScalar(QUEEN.upper); A.bones.LeftUpLeg.scale.setScalar(0.02); A.bones.RightUpLeg.scale.setScalar(0.02); A.bones.Head.scale.multiplyScalar(QUEEN.head); A.bones.Head.position.y += 0.075 * A.unit; A.bones.Neck.position.y += 0.02 * A.unit;
    // nothing of the suit's hips or legs may show through the skirt: the leg joints are drawn in under her, and the pelvis plates of this copy of the mesh are pulled in toward the spine
    A.bones.LeftUpLeg.position.x *= 0.35; A.bones.RightUpLeg.position.x *= 0.35;
    A.root.updateMatrixWorld(true); { const hw = A.bones.Hips.getWorldPosition(new V3()), sw2 = A.bones.Spine2.getWorldPosition(new V3()), Dw = hw.distanceTo(sw2);
      A.root.traverse(o => { if (!o.isSkinnedMesh) return; const sk = o.skeleton, hi = sk.bones.findIndex(b => b.name === A.bones.Hips.name), s2 = sk.bones.findIndex(b => b.name === A.bones.Spine2.name); if (hi < 0 || s2 < 0) return;
        const bi = new THREE.Matrix4().copy(o.bindMatrix).invert(), at = n => new V3().applyMatrix4(new THREE.Matrix4().copy(sk.boneInverses[n]).invert()).applyMatrix4(bi), c = at(hi), up = at(s2).sub(c), Dg = up.length(), u = Dg / Dw; up.normalize();
        const g = o.geometry = o.geometry.clone(), ps = g.attributes.position = g.attributes.position.clone(), v = new V3(), top = 0.36 * u, band = 0.2 * u; /* everything from just under the waistband down is drawn in to a third of its width */
        for (let n = 0; n < ps.count; n++) { v.fromBufferAttribute(ps, n).sub(c); const h = v.dot(up); if (h >= top) continue; const k = Math.min(1, (top - h) / band), f = 1 - 0.68 * k * k * (3 - 2 * k); v.addScaledVector(up, -h).multiplyScalar(f).addScaledVector(up, h).add(c); ps.setXYZ(n, v.x, v.y, v.z); } ps.needsUpdate = true; }); }
    A.root.updateMatrixWorld(true); } // long-legged and narrow: hips carried higher under the gown, everything above them a little smaller
  const plate = steelMat(0x3a3a42, 0.55, 2, { emissive: new THREE.Color(0xffffff), emissiveMap: crack });
  const skirt = steelMat(0x34343c, 0.6, 3, { emissive: new THREE.Color(0xffffff), emissiveMap: crack, side: THREE.DoubleSide, flatShading: true });
  const trim = steelMat(0xb08a3a, 0.42, 1), horn = new THREE.MeshStandardMaterial({ color: 0x2b241b, metalness: 0.2, roughness: 0.55, normalMap: assets.ptex.mn });
  const L = (pts, seg = 22) => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), seg), up = new V3(0, 1, 0);
  // horns + crown on the helm
  const head = new THREE.Group();
  for (const sd of [-1, 1]) head.add(taperedCurve([[sd * 0.1, 0.12, 0], [sd * 0.26, 0.15, -0.04], [sd * 0.4, 0.31, -0.07], [sd * 0.44, 0.55, -0.02], [sd * 0.37, 0.79, 0.1]], 0.048, 0.006, horn));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.016, 6, 24), trim); band.rotation.x = Math.PI / 2; band.position.y = 0.17; head.add(band);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, h = i % 2 ? 0.1 : 0.19, c = new THREE.Mesh(new THREE.ConeGeometry(0.016, h, 5), trim); c.position.set(Math.sin(a) * 0.115, 0.18 + h / 2, Math.cos(a) * 0.115); head.add(c); }
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.02), glow); eye.position.set(0, 0.095, 0.118); head.add(eye);
  const parts = [pieceU(A, 'Head', head)];
  // forms 2 and 3: a fan of jagged blades that tears out of his back
  const back = new THREE.Group();
  for (let i = -3; i <= 3; i++) { const a = i * 0.33, len = 1.45 - Math.abs(i) * 0.16, sp = new THREE.Mesh(new THREE.ConeGeometry(0.055, len, 4), plate); sp.scale.z = 0.35; sp.position.set(Math.sin(a) * (0.14 + len / 2), 0.3 + Math.cos(a) * (0.06 + len / 2), -0.24 - Math.abs(i) * 0.03); sp.rotation.z = -a; sp.rotation.x = -0.2; back.add(sp); } // rooted at the collar line so the whole fan stands clear above the cloak
  pieceU(A, 'Spine2', back); back.userData.base = back.scale.x; back.scale.setScalar(0.0001); head.userData.base = head.scale.x;
  // form 3: spectral swords that circle him
  const haloGlow = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const halo = new THREE.Group(); scene.add(halo);
  for (let i = 0; i < 8; i++) { const g = new THREE.Group(), bl = new THREE.Mesh(moonB ? new THREE.CylinderGeometry(0.012, 0.07, 2.5, 4) : new THREE.BoxGeometry(0.16, 2.3, 0.03), moonB ? steelMat(0xe6dfce, 0.3, 1, { metalness: 0.6 }) : steelMat(0x101014, 0.4, 1)), core = new THREE.Mesh(new THREE.BoxGeometry(moonB ? 0.02 : 0.04, 2.0, moonB ? 0.03 : 0.045), haloGlow), gd = moonB ? new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 20, Math.PI), trim) : new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.07), trim); gd.position.y = 1.15; if (moonB) { bl.scale.z = 0.35; gd.position.y = 1.32; gd.rotation.z = Math.PI; } g.add(bl, core, gd); bl.castShadow = true; g.userData = { s: 0, free: false }; g.scale.setScalar(0.0001); halo.add(g); }
  halo.visible = false;
  // form 2 extras: a burning core in the chest and blades along the forearms.  form 3 extras: tusks on the helm and a ridge of spines down the back
  const x2 = [], x3 = [];
  { const core = new THREE.Group(), disc = new THREE.Mesh(new THREE.CircleGeometry(0.07, 20), glow), ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 6, 20), trim); core.add(disc, ring);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, r = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.12, 4), trim); r.position.set(Math.sin(a) * 0.14, Math.cos(a) * 0.14, 0); r.rotation.z = -a; core.add(r); }
    x2.push(pieceU(A, 'Spine2', core, 0, 0.1, 0.19)); }
  for (const M of ['Left', 'Right']) { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.34 - i * 0.05, 4), plate); c.scale.z = 0.4; c.position.set(0, 0.06 + i * 0.075, -0.09); c.rotation.x = -1.15; g.add(c); } x2.push(pieceU(A, M + 'ForeArm', g)); }
  { const g = new THREE.Group(); for (const sd of [-1, 1]) g.add(taperedCurve([[sd * 0.09, 0.03, 0.07], [sd * 0.17, -0.03, 0.16], [sd * 0.2, 0.06, 0.3], [sd * 0.16, 0.2, 0.37]], 0.03, 0.004, horn)); x3.push(pieceU(A, 'Head', g)); }
  for (const bn of ['Spine', 'Spine1']) { const g = new THREE.Group(); for (let i = 0; i < 2; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.42, 4), plate); c.scale.x = 0.4; c.position.set(0, 0.03 + i * 0.09, -0.2); c.rotation.x = -1.05; g.add(c); } x3.push(pieceU(A, bn, g)); }
  // ---- form 2: a pair of leathery wings that tear out of two wounds in his back
  const noise = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) { const px = Math.random() * 256, py = Math.random() * 256, r = rnd(6, 30), gr = x.createRadialGradient(px, py, 0, px, py, r), v = Math.floor(rnd(0, 150)); gr.addColorStop(0, 'rgb(' + v + ',' + v + ',' + v + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(px - r, py - r, r * 2, r * 2); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const lt = assets.ptex, wingSkin = new THREE.MeshStandardMaterial({ color: 0x7a2c20, map: moonB ? null : lt.ld, normalMap: lt.ln, roughnessMap: lt.la, roughness: 0.85, metalness: 0, side: THREE.DoubleSide, emissive: new THREE.Color(0, 0, 0), alphaMap: noise, alphaTest: 0.02, normalScale: new THREE.Vector2(1.6, 1.6) });
  const wingBone = new THREE.MeshStandardMaterial({ color: 0x1c1512, roughness: 0.55, metalness: 0.15, normalMap: lt.ln });
  const wings = [1, -1].map(sd => { const w = new Wing(wingSkin, wingBone), holder = new THREE.Group(); w.group.scale.x = sd; holder.add(w.group); pieceU(A, 'Spine2', holder, sd * 0.11, 0.2, -0.17); holder.userData.base = holder.scale.x; holder.scale.setScalar(0.0001); return { w, holder, sd }; });
  const woundGlow = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const wounds = [1, -1].map(sd => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.24, 0.03), woundGlow); m.rotation.z = sd * 0.22; const g = new THREE.Group(); g.add(m); pieceU(A, 'Spine2', g, sd * 0.1, 0.2, -0.16); g.userData.base = g.scale.x; g.scale.setScalar(0.0001); return g; });
  // ---- form 3: the breastplate splits and something burns inside
  const riftGlow = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), rift = new THREE.Group(), riftLight = new THREE.PointLight(0xffffff, 0, 9, 2);
  { const sh = new THREE.Shape(), Rp = [[0, 0.3], [0.03, 0.21], [0.012, 0.13], [0.055, 0.03], [0.018, -0.07], [0.042, -0.17], [0, -0.31]], Lp = [[-0.04, -0.19], [-0.014, -0.09], [-0.05, 0.0], [-0.016, 0.1], [-0.034, 0.2]];
    sh.moveTo(Rp[0][0], Rp[0][1]); for (const q of Rp.slice(1)) sh.lineTo(q[0], q[1]); for (const q of Lp) sh.lineTo(q[0], q[1]); sh.lineTo(Rp[0][0], Rp[0][1]);
    rift.add(new THREE.Mesh(new THREE.ShapeGeometry(sh), riftGlow)); riftLight.position.z = 0.15; anchorLight(riftLight, rift);
    for (let i = 0; i < 6; i++) { const sd = new THREE.Mesh(new THREE.TetrahedronGeometry(rnd(0.025, 0.05)), plate); sd.userData = { a: i * 1.05, r: rnd(0.14, 0.24), y: rnd(-0.22, 0.22), s: rnd(0.6, 1.4) }; rift.add(sd); } // shards of plate hanging in the air around the split
    pieceU(A, 'Spine2', rift, 0, 0.09, 0.205); rift.userData.base = rift.scale.x; rift.scale.setScalar(0.0001); }

  for (const g of [...x2, ...x3]) { g.userData.base = g.scale.x; g.scale.setScalar(0.0001); }
  back.visible = false; x2.slice(1).forEach(g => { g.visible = false; }); x3.forEach(g => { g.visible = false; });
  // faulds hanging from the hips
  const hips = new THREE.Group(); hips.add(new THREE.Mesh(new THREE.LatheGeometry([[0.21, 0.06], [0.25, -0.04], [0.36, -0.3], [0.45, -0.52]].map(q => new THREE.Vector2(q[0], q[1])), 12, 0.95, Math.PI * 2 - 1.9), skirt));
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.028, 8, 24), trim); belt.rotation.x = Math.PI / 2; belt.position.y = 0.05; hips.add(belt); hips.children[0].visible = false; pieceU(A, 'Hips', hips); // the iron skirt is gone, only the belt stays
  // layered, spiked pauldrons
  for (const M of ['Left', 'Right']) {
    const g = new THREE.Group(), p1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), plate); p1.rotation.x = Math.PI; p1.position.y = 0.05; p1.scale.set(1.15, 1.35, 1.15); g.add(p1);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), plate); p2.rotation.x = Math.PI; p2.position.y = 0.16; p2.scale.set(1.1, 1.2, 1.1); g.add(p2);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.016, 6, 20), trim); r.rotation.x = Math.PI / 2; r.position.y = 0.065; g.add(r);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, d = new V3(Math.sin(a), -0.55, Math.cos(a)).normalize(), c = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.17, 5), trim); c.position.set(Math.sin(a) * 0.155, -0.04, Math.cos(a) * 0.155); c.quaternion.setFromUnitVectors(up, d); g.add(c); }
    parts.push(pieceU(A, M + 'Arm', g));
  }
  const bladeGlow = new THREE.MeshBasicMaterial({ color: 0xffffff });
  attachSword(A, huntB ? makeHuntWeapons((hp = buildHunterParts({ A, pieceU, taperedCurve, glow, ptex: assets.ptex })).M) : moonB ? makeGlaive(steelMat(0xe4e2dc, 0.16, 1, { metalness: 1, envMapIntensity: 1.6 }), steelMat(0xd2a84e, 0.26, 1, { envMapIntensity: 1.7 }), bladeGlow) : makeSword(1.3, 0.13, steelMat(0x2a2a30, 0.35, 1), trim, bladeGlow), moonB ? A.scale * 0.8 : A.scale);
  if (moonB) { const sg = A.sword.group; sg.position.addScaledVector(new V3(0, 1, 0).applyQuaternion(sg.quaternion), -0.62 * sg.scale.x); A.swordPos.copy(sg.position); } // gripped a third of the way up, like a staff: the weight of the head is balanced by the length below the hand
  const light = new THREE.PointLight(0xffffff, 14, 16, 2); light.position.y = moonB ? 1.9 : 0.8; anchorLight(light, A.sword.group);
  parts.forEach((p, i) => { const a = i * 2.4 + 0.7, d = (3.2 + i * 0.9) * A.unit / A.scale * 2.4; p.userData.home = p.position.clone(); p.userData.hq = p.quaternion.clone(); p.userData.off = new V3(Math.sin(a) * d, -0.35 * d, Math.cos(a) * d * 0.8 + d * 0.5); p.userData.ax = new V3(Math.sin(a * 1.7), 0.4, Math.cos(a * 1.3)).normalize(); p.userData.spin = 5 + i * 1.3; });
  for (const n of Object.values(BATK)) if (n.clip) analyze(A, n.clip);
  for (const n of ['Sword_Attack', 'Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C', 'Sword_Dash', 'Punch_Jab', 'Punch_Cross', 'Melee_Hook', 'TreeChopping_Loop', 'OverhandThrow', 'Zombie_Scratch']) analyze(A, n);
  if (huntB) { const s1 = A.swing, names = Object.keys(s1); A.swing = {}; A.sword.set('axe'); for (const n of names) analyze(A, n); A.swingAxe = A.swing; A.swingSpear = A.swing = s1; A.sword.set('spear'); for (const S of [A.swingAxe, A.swingSpear]) { if (S.Sword_Attack) S.Sword_Attack.wins = [S.Sword_Attack.wins[0]]; } } // measured twice: the axe is a metre and more shorter than the spear, and reaches accordingly
  { const sw = A.swing; if (sw.Shield_Dash) sw.Shield_Dash.wins = [[0.3, 0.62]]; if (sw.Sword_Attack) sw.Sword_Attack.wins = [sw.Sword_Attack.wins[0]]; } // measured by blade speed, two clips came out wrong: the shoulder charge 'hit' in its first frames, before he had moved, and the overhead cut hit a second time on the way back up
  boss = { A, pos: new V3(), yaw: 0, r: 1.25, joint, glow, light, plates: [...A.mats, plate, skirt], crackI: 0.05, glowC: [0.5, 0.8, 1.9], trail: new Trail(scene, 0xffffff, 0.3, 60), cape: huntB ? new Cape(scene, 2.25, 2.7, 0x4a3828, 10, 14) : moonB ? new Cape(scene, 2.0, 4.2, 0xe8dfca, 10, 16) : new Cape(scene, 2.4, 3.8, 0x3a0909, 10, 16), postureMax: 100, grow: 1, parts, soul: 1, asm: 1, capeK: 1, ench: 1, swordK: 1, headG: head, back, halo, haloGlow, wings, wounds, woundGlow, rift, riftGlow, riftLight, wingSkin, wf: 0, wb: 0, hoverY: 0, haloA: 0, haloSpin: 1, haloR: null, haloLow: 0, roarT: 0, bladeGlow, x2, x3, hipsG: hips, pauld: parts.slice(1, 3), form: 1 };
  boss.wingC0 = [0.3, 0.11, 0.085]; boss.wingC1 = [0.04, 0.015, 0.015]; boss.wingE = 0.025; boss.haloK = 1; boss.wingBone = wingBone;
  if (moonB) { // the saint wears none of the king's iron
    head.visible = false; hips.visible = false; for (const g of boss.pauld) g.visible = false;
    const qp = buildQueenParts({ A, pieceU, steelMat, glow, ptex: assets.ptex });
    { // every part of the knight's helm - the skull on the head bone and the aventail on the neck bone - is shrunk to a speck at the joint,
      // so nothing of it can show when she bows or turns; her own head and throat are scaled back up to stand in its place
      const hb = A.bones.Head, nb = A.bones.Neck, keep = hb.scale.x, K = 0.03; nb.scale.setScalar(K); hb.scale.setScalar(1); hb.position.multiplyScalar(1 / K);
      qp.head.scale.multiplyScalar(keep / K); qp.neckG.scale.multiplyScalar(1 / K); qp.neckG.position.multiplyScalar(1 / K); }
    for (const g of boss.wounds) g.visible = false; for (const w of boss.wings) w.holder.visible = false;
    boss.q = { gown: new Gown(scene), ecl: new Eclipse(scene, qp.gold), sleeves: [new Sleeve(scene, qp.sleeveMat), new Sleeve(scene, qp.sleeveMat)], parts: qp, hip: new V3(), head: new V3(), rip: 0, legs: Array.from({ length: 14 }, () => new V3()) };
    boss.wingC0 = [0.86, 0.8, 0.62]; boss.wingC1 = [0.05, 0.03, 0.035]; boss.wingE = 0.09; wingBone.color.setHex(0x9a7a34); wingBone.metalness = 0.9; wingBone.roughness = 0.35;
    dressCape(boss.cape, 0xd9d0bb, 20); boss.cape.mat.map = null; boss.cape.mat.needsUpdate = true; boss.cape.u.uEdge2.value.setRGB(4, 2.4, 0.6);
  } else if (huntB) { // nor does the hunter: every plate of the king's harness is put away, and he is dressed in what he has killed
    head.visible = false; hips.visible = false; for (const g of boss.pauld) g.visible = false; for (const g of boss.wounds) g.visible = false; for (const w of boss.wings) w.holder.visible = false;
    boss.h = { parts: hp, wolves: [], traps: [], stuck: [] }; boss.r = 1.1;
    dressCape(boss.cape, 0x6b5440, 46); boss.cape.mat.map = hp.F.mat.map; boss.cape.mat.normalMap = hp.F.mat.normalMap; boss.cape.mat.normalScale = new THREE.Vector2(1.6, 1.6); boss.cape.mat.color.setHex(0x8f765e); boss.cape.mat.needsUpdate = true; boss.cape.u.uEdge2.value.setRGB(0.2, 0.15, 0.1);
  } else dressCape(boss.cape, 0x7a1414, 60);
  setMorphPhase(1);
}
function setB(state) { boss.state = state; boss.t = 0; boss.loco = null; }
function bLoco(name, speed) { const B = boss; if (B.loco !== name) { if (B.locoT > 0 && B.loco) return; B.loco = name; B.locoT = 0.6; play(B.A, name, { loop: true, fade: 0.5, speed }); } else B.A.cur.timeScale += (speed - B.A.cur.timeScale) * 0.1; }
function startBossAtk(def) {
  const B = boss; setB('atk'); B.at = 0; B.av = {}; B.last = def; if (isSpell(def)) { (B.spells || (B.spells = [])).push(def); if (B.spells.length > 2) B.spells.shift(); B.steelN = 0; } else B.steelN = (B.steelN || 0) + 1; /* the last two spells cast: neither comes round again until two others have */
  { const key = Object.keys(BATK).find(k2 => BATK[k2] === def), mv2 = MOVE[key]; if (mv2) { const e = $('bmove'); e.textContent = (key === 'leap' && B.mv.wing > 0.5 ? '俯　衝' : mv2[0]) + (mv2[1] ? '　·　無法格擋' : ''); e.className = mv2[1] ? 'on unb' : 'on'; G.moveT = 2.4; } }
  B.atk = { def, wi: -1, hit: false, T: clamp(0.24 + (def.dmg || 20) * 0.018, 0.48, 0.9), hold: def.holdR ? rnd(def.holdR[0], def.holdR[1]) : def === BATK.overhead && Math.random() < 0.4 ? rnd(0.35, 0.8) : def.clip && !def.proj && !def.fist && Math.random() < [0, 0.2, 0.3, 0.4][B.phase] ? rnd(0.2, 0.55) : 0 } /* and any cut may be held a moment at the top: the body says a blow is coming, never exactly when */; // the overhead is sometimes held at the top to catch an early roll
  if (B.h) B.atk.T *= 1.25; // a man four metres tall with an axe that size does not start a cut quickly
  sfx.smp(['giant_01', 'giant_02', 'giant_03', 'giant_04', 'giant_05', 'creature_monster_02', 'creature_monster_03'], 0.6, rnd(0.6, 0.75));
  if (def.clip) { B.atk.sw = B.A.swing[def.clip]; if (def.maxW) B.atk.sw = Object.assign({}, B.atk.sw, { wins: B.atk.sw.wins.slice(0, def.maxW) }); B.atk.action = play(B.A, def.clip, { fade: 0.38, speed: def.speed * def.wind }); }
}
function endBossAtk(extra = 0) {
  const B = boss, c = PH[B.phase].cd, last = B.atk && B.atk.def; B.flyTarget = 0; B.pitch = 0; setB('idle'); const bonus = B.cdBonus || 0; B.cdBonus = 0; B.cd = rnd(c[0], c[1]) * (last && !isSpell(last) && !B.h ? 0.75 : 1) + extra + bonus * 0.7 + (last && isSpell(last) ? 0.45 : 0); B.trailOn = false; if (B.pos.y > 0 && !(B.flyS > 0.2)) B.pos.y = 0; B.wingF = null; B.haloSpin = 1;
  // sometimes a string does not end where you expect: if you are still in his face he flows straight into a finisher
  // a blow is rarely alone: while you stay in reach he flows from one cut into the next - two in a row at first, three once he has changed - and only a guard held true breaks the string
  { const d = dist2(B.pos, player.pos), n = B.chainN || 0, steel = last && !isSpell(last) && !extra;
    const nx = steel && !bonus && player.state !== 'dead' && n < (B.h ? 1 : [0, 2, 3, 4][B.phase]) && Math.random() < (B.h ? [0, 0.12, 0.18, 0.24] : [0, 0.58, 0.68, 0.78])[B.phase] ? Object.values(BATK).filter(a => !isSpell(a) && mine(a) && a !== last && a.ph.includes(B.phase) && d >= a.minD && d <= a.maxD && (!a.ok || a.ok())) : [];
    if (nx.length) { B.chainN = n + 1; let tot = nx.reduce((q, a) => q + a.w, 0), r = Math.random() * tot, pick = nx[0]; for (const a of nx) { r -= a.w; if (r <= 0) { pick = a; break; } } startBossAtk(pick); }
    else B.chainN = 0; }
}
function pickAtk(d) {
  const B = boss, nsp = Object.values(BATK).filter(a => isSpell(a) && a.ph.includes(B.phase)).length, recent = (B.spells || []).slice(-Math.max(0, Math.min(B.h ? 1 : 2, nsp - 1))); // a form with only a few spells cannot wait for two others
  const c = Object.values(BATK).filter(a => mine(a) && a.ph.includes(B.phase) && d >= a.minD && d <= a.maxD && a !== B.last && !recent.includes(a) && (!a.ok || a.ok()));
  { const spell = isSpell, steel = c.filter(a => !spell(a)); // after any spell the next thing is a blow you can guard, if you are in reach of one; and blade-work is weighted up throughout
    if (steel.length && B.last && spell(B.last)) { c.length = 0; c.push(...steel); }
    else if ((B.steelN || 0) >= (B.h ? 2 : 4)) { const sp2 = c.filter(spell); if (sp2.length) { c.length = 0; c.push(...sp2); } } } // and after a run of steel, a spell, so the two are always woven together
  if (!c.length) return null; const W = a => a.w * (isSpell(a) ? 0.95 : 1.25); let tot = c.reduce((s, a) => s + W(a), 0), r = Math.random() * tot;
  for (const a of c) { r -= W(a); if (r <= 0) return a; } return c[0];
}
function bMove(yaw, v, dt) { const B = boss; B.pos.addScaledVector(fwdOf(yaw, tmp), v * dt); const r = Math.hypot(B.pos.x, B.pos.z); if (r > ARENA_R - 0.5) { B.pos.x *= (ARENA_R - 0.5) / r; B.pos.z *= (ARENA_R - 0.5) / r; } }
function bossLogic(dt) {
  const B = boss, P = player, ph = PH[B.phase]; B.t += dt;
  const d = dist2(B.pos, P.pos), toP = Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z);
  B.postDelay -= dt; if (B.postDelay <= 0 && B.state !== 'stun') B.posture = Math.max(0, B.posture - 7 * dt);
  B.trailOn = false; B.invuln = false; B.poiseT = (B.poiseT || 0) - dt; B.locoT = (B.locoT || 0) - dt; if (B.state !== 'atk') B.windup = 0;
  switch (B.state) {
    case 'intro': B.invuln = true; break;
    case 'sleep': B.invuln = true; if (!G.cine && (d < 11 || G.time > 14)) wakeBoss(); break;
    case 'wake': B.invuln = true; B.yaw = turn(B.yaw, toP, 2 * dt); if (B.t > 2.3) { setB('idle'); B.cd = 2.2; B.reactCd = 3; B.farT = 0; } break;
    case 'idle': {
      if (B.flinch > 0) { B.flinch -= dt; break; }
      B.yaw = turn(B.yaw, toP, 3.4 * dt); B.cd -= dt;
      if (P.state === 'dead') { bLoco(B.q ? 'Idle_Loop' : 'Sword_Idle', 0.7); break; }
      if (B.h) { huntIdle(dt, d, toP, ph); break; }
      B.reactCd = (B.reactCd || 0) - dt; B.farT = d > 13 ? (B.farT || 0) + dt : 0;
      if (B.reactCd <= 0) { // he answers what you do
        const behind = Math.abs(angDiff(B.yaw, toP)) > 2.0;
        if (P.state === 'drink' && P.t < 0.5 && d < 16) { B.reactCd = 5; startBossAtk(B.q ? (d > 6.5 ? BATK.thrust : BATK.quick) : (d > 6.5 ? BATK.charge : BATK.punch)); break; }      // drinking in front of him is punished
        if (behind && d < 5.5 * B.grow) { B.reactCd = 3; if (B.q) startBossAtk(BATK.spin); else { startBossAtk(BATK.sweep); B.atk.spin = true; } break; }                              // no camping behind his back
        if (B.farT > 3.2) { B.reactCd = 4; B.farT = 0; startBossAtk(B.q ? (B.phase >= 2 && Math.random() < 0.6 ? BATK.aerial : BATK.wave) : B.phase >= 2 ? (Math.random() < 0.5 ? BATK.leap : BATK.aerial) : (Math.random() < 0.5 ? BATK.jumpcut : BATK.charge)); break; } // keep away and he comes to you
      }
      if (B.cd <= 0) { const a = pickAtk(d); if (a) { startBossAtk(a); break; } }
      if (d > (B.loco === 'Walk_Loop' ? 3.6 : 4.6)) { bMove(B.yaw, ph.walk, dt); if (B.mv.hover > 0.5 || B.q) bLoco(B.q ? 'Idle_Loop' : 'Sword_Idle', 0.7); else bLoco('Walk_Loop', ph.walk / 3.3); B.stepT -= dt; if (B.stepT <= 0 && B.mv.hover < 0.5 && !B.q) { B.stepT = B.phase === 3 ? 0.42 : 0.62; sfx.step(clamp(0.5 - d * 0.02, 0.1, 0.5)); G.trauma = Math.max(G.trauma, clamp(0.22 - d * 0.012, 0, 0.2)); } }
      else bLoco(B.q ? 'Idle_Loop' : 'Sword_Idle', 0.7);
      break;
    }
    case 'atk': {
      B.at += dt; const a = B.atk, def = a.def;
      if (def.custom) { const r = def.custom(dt, d, toP); if (r === true) endBossAtk(); break; }
      const sw = a.sw, act = a.action, tc = act.time, w = sw.wins, first = w[0][0], last = w[w.length - 1][1], sp = def.speed * ph.speed;
      let wi = -1; for (let i = 0; i < w.length; i++) if (tc >= w[i][0] && tc <= w[i][1]) wi = i;
      if (a.hold > 0 && tc > first - 0.2 && tc < first - 0.03) { a.hold -= dt; act.timeScale = 0.03; a.held = true; }
      else { let want = tc < first - 0.06 ? Math.min(sp * Math.min(1, def.wind * 1.4), first / a.T) : sp; const ni = w.findIndex(x => x[0] > tc); if (ni > 0 && wi < 0) want = Math.min(want, (w[ni][0] - w[ni - 1][1]) / 0.38); /* between two cuts of a combination there is always time to see the second coming */ if (a.held && tc < first) want = Math.min(want, 0.5); a.want = want; act.timeScale += (want - act.timeScale) * (want < act.timeScale && tc < first - 0.06 ? 1 : Math.min(1, 14 * dt)); }
      { const nx = w.find(x => x[0] > tc), lead = nx ? (nx[0] - tc) / Math.max(a.want || sp, 0.05) + (a.hold > 0 && tc < first ? a.hold : 0) : 9; B.windup = wi >= 0 ? 1 : clamp(1 - lead / 0.9, 0, 1); if (a.held && tc < first) B.windup = 1;
        if (nx && wi < 0 && lead < 0.45 && a.glint !== nx && !def.proj) { a.glint = nx; tell(lead, def.unb); } }
      if (wi < 0 && tc < last) {
        B.yaw = turn(B.yaw, toP, (tc < first ? 3.6 : 2.6) * (a.spin ? 2.8 : 1) * dt);
        const nx = w.find(x => x[0] > tc), lead = nx ? nx[0] - tc : 9;
        if (def.lunge) { if (lead < 0.4 && d > 3.2) bMove(B.yaw, def.lunge / (0.4 / sp), dt); }
        else if (lead < 0.4 && d > 3.5) bMove(B.yaw, 4.6 * ph.speed, dt);
      }
      if (def.lunge && wi === 0 && d > 3.0) bMove(B.yaw, def.lunge * 0.8, dt);
      if (wi >= 0 && a.wi !== wi) { a.hit = false; sfx.smp(['swing_01', 'swing_02', 'swing_03'], 1, 0.5); sfx.whoosh(0.45, 120, 700, 0.42); if (def.proj) spawnWave(B.phase === 3 ? 3 : 1); }
      if (wi < 0 && a.wi >= 0 && def.slam) { fwdOf(B.yaw, tmp).multiplyScalar(3.4).add(B.pos); const p = tmp.clone(); dustBurst(p, 26, 5); shake(0.5, p); sfx.boom(0.6); rings.ring(p, 0.5, 4, 0.5, B.glowC.map(v => v * 1.5), 0.7); if (B.phase >= 2) aoe(p, 3.3, 20, { fireFx: true, quiet: true }); }
      a.wi = wi; B.trailOn = wi >= 0;
      if (tc >= sw.dur - 0.05 || tc > last + Math.min(def.cut || 9, 0.42) / sp) endBossAtk(); /* he does not stand and watch his own follow-through: the next cut starts out of this one */
      break;
    }
    case 'recoil': {
      bMove(B.kbYaw, B.kb, dt); B.kb *= Math.exp(-5 * dt);
      if (B.t > 1.25) { setB('idle'); B.cd = 0.45; }
      break;
    }
    case 'stun': {
      if (!B.kneel && B.t > 0.35) { B.kneel = true; play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.35 }); }
      if (B.t > 3) { B.posture = 0; setB('idle'); B.cd = 0.2; B.poiseT = 10; }
      break;
    }
    case 'down': {
      if (!B.up && B.t > 1.1) { B.up = true; play(B.A, 'LayToIdle', { fade: 0.25, speed: 1.1 }); }
      if (B.t > 2.5) { setB('idle'); B.cd = 0.3; }
      break;
    }
    case 'trans': { // a slow, staged change: each part of the body alters in turn while the camera goes to it
      B.invuln = true; if (B.h) { huntTrans(dt, toP); break; }
      const to = B.transTo, tl = mtl(to), t = B.t, c = PH[to].glow, m = B.mv, fx = B.fxOnce;
      const seg = key => { const sg = tl.t[key]; return sg ? clamp((t - sg[0]) / (sg[1] - sg[0]), 0, 1) : -1; }, once = (key, fn) => { if (!fx[key]) { fx[key] = 1; fn(); } };
      for (const key in MORPH) { const sg = tl.t[key], a = MORPH[key][to - 2], b = MORPH[key][to - 1]; m[key] = sg ? a + (b - a) * ease((t - sg[0]) / (sg[1] - sg[0])) : (t > tl.roar ? b : a); }
      B.yaw = turn(B.yaw, toP, 0.6 * dt); B.hunch = !B.q && to === 2 ? ease((t - 7.8) / 1.4) * (1 - ease((t - tl.t.spread[0] + 0.2) / 0.7)) : 0;
      if (B.q) { // her change is an eclipse, not a burning: the hall darkens, she is lifted off the water, and the great hoop over the altar comes down to her
        const up = ease(t / 3.2) * (1 - ease((t - tl.roar - 0.6) / 2.2)); B.lift = (to === 2 ? 2.3 : 0.6) * up; world.dim = 1 - 0.5 * ease(t / 3) * (1 - ease((t - tl.roar) / 1.2));
        if (world.ripple && Math.random() < 0.07) world.ripple(B.pos.x, B.pos.z, 1.4 + up);
        if (t < tl.roar && Math.random() < 0.8 * Q.parts) { const a = rnd(0, 6.28), r = rnd(0.6, 2.6); fire.spawn(B.pos.x + Math.sin(a) * r, 0.1, B.pos.z + Math.cos(a) * r, 0, rnd(1.2, 3.4), 0, rnd(0.8, 1.6), rnd(0.03, 0.06), c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 0.9, -0.2, 0.2); } // drops lifted off the floor round her, lit
        const hoop = world.altarRing; if (hoop && to === 2 && hoop.visible) { const k = ease((t - 3.6) / 6.2), hm = hoop.userData; if (k > 0) { tmp2.copy(B.q.ecl.pos); hoop.position.lerpVectors(hm.home, tmp2, k); hoop.scale.setScalar(hm.s * (1 - 0.62 * k)); hoop.rotation.y = k * Math.PI * 3; hoop.rotation.x = Math.sin(k * Math.PI) * 0.7; once('hoop', () => { sfx.smp(['chain_01', 'metal_02'], 0.8, 0.6); sfx.bell(0.4, 98); }); if (k >= 1) { hoop.visible = false; sparks(tmp2.clone(), 60, [3, 2.2, 0.8], 9); sfx.clang(0.5, 1.4); sfx.glint(); } } }
        if (to === 3) { // before anything else a blast of wind and water goes out from her and drives you back down the hall: what follows happens round her, not round you
          once('blow', () => { if (G.tide) G.tide.wave(B.pos, 15, 16, { col: [0.75, 0.8, 1.0], ink: [0.2, 0.24, 0.4], hk: 0.6 }); waterBurst(B.pos, 1.8); sfx.whoosh(1, 80, 600, 1.0); sfx.boom(0.6); shake(0.6); for (let i = 0; i < 3; i++) rings.ring(B.pos, 1, 10 + i * 4, 0.6 + i * 0.2, [1.2, 1.4, 2.2], 0.7);
            if (P.state !== 'dead') { setP('hit'); P.stunDur = 1.5; play(P.A, 'Hit_Chest', { fade: 0.05, speed: 0.5 }); P.yaw = Math.atan2(B.pos.x - P.pos.x, B.pos.z - P.pos.z); } });
          if (t < 2.2 && P.state !== 'dead') { const dx = P.pos.x - B.pos.x, dz = P.pos.z - B.pos.z, dd = Math.hypot(dx, dz) || 0.01, want = 10.5; if (dd < want) { const sp = Math.min(16, (want - dd) * 4 + 2) * dt; P.pos.x += dx / dd * sp; P.pos.z += dz / dd * sp; const pr = Math.hypot(P.pos.x, P.pos.z); if (pr > ARENA_R) { P.pos.x *= ARENA_R / pr; P.pos.z *= ARENA_R / pr; P.pos.x += -dz / dd * sp; P.pos.z += dx / dd * sp; } // nowhere to go but the wall: then along it
              if (Math.random() < 0.6) fire.spawn(P.pos.x + rnd(-0.4, 0.4), 0.1, P.pos.z + rnd(-0.4, 0.4), -dx / dd * 2, rnd(1, 3), -dz / dd * 2, rnd(0.3, 0.6), rnd(0.02, 0.05), 0.9, 1.1, 1.5, 0.8, 9, 0.3); if (world.ripple && Math.random() < 0.3) world.ripple(P.pos.x, P.pos.z, 0.9); } }
          const hd = B.q.head; // the mask breaks, the water under her turns black and opens, and it climbs until it has closed over her
          const kc = seg('crack'); if (kc > 0 && kc < 1) { once('crack', () => { sfx.smp(['stones_01', 'stones_03'], 0.8, 1.9); sfx.glint(); shake(0.25); B.spasm = 1; });
            if (Math.random() < 0.04) { sfx.smp(['stones_01', 'stones_02', 'stones_03'], 0.3, 2.2); B.spasm = Math.max(B.spasm || 0, 0.5); }
            if (Math.random() < 0.6 * Q.parts) fire.spawn(hd.x + rnd(-0.15, 0.15), hd.y + rnd(-0.1, 0.2), hd.z + rnd(-0.15, 0.15), rnd(-0.6, 0.6), rnd(-0.2, 0.8), rnd(-0.6, 0.6), rnd(0.6, 1.1), rnd(0.012, 0.03), 1.3, 1.25, 1.2, 0.9, 9, 0.3);
            { const st = Math.floor(clamp((kc - 0.25) / 0.45, 0, 1) * 15); if (st !== (B.shardN || 0)) { B.shardN = st; sfx.smp(['stones_01', 'stones_02', 'stones_03'], 0.35, 2.3); sfx.glint(); for (let i = 0; i < 7 * Q.parts; i++) fire.spawn(hd.x + rnd(-0.1, 0.1), hd.y + rnd(0, 0.15), hd.z + rnd(-0.1, 0.1), rnd(-1.2, 1.2), rnd(0, 1.6), rnd(-1.2, 1.2), rnd(0.8, 1.3), rnd(0.02, 0.045), 1.4, 1.35, 1.25, 1, 11, 0.2); } } } // flakes of porcelain falling from her face
          const kp = seg('pool'); if (kp > 0) once('pool', () => { sfx.whoosh(0.8, 40, 160, 2.6); sfx.bell(0.4, 55); });
          const cu = ease((t - 10.6) / 2.8), cd = t > tl.roar ? 1 - ease((t - tl.roar) / 0.45) : 1; B.coc = cu * cd;
          if (cu > 0 && t < tl.roar) { once('coc', () => { sfx.whoosh(1, 50, 260, 3); sfx.splash(0.5); }); if (Math.random() < 0.25) waterBurst(tmp2.set(B.pos.x + rnd(-2.6, 2.6), 0, B.pos.z + rnd(-2.6, 2.6)), 0.35, true); } }
      }
      const sn = Math.sin(B.yaw), cs = Math.cos(B.yaw), chest = B.A.bones.spine_03.getWorldPosition(tmp).clone(), backP = chest.clone(); backP.x -= sn * 0.75; backP.z -= cs * 0.75;
      if (!B.stood && t > (!B.q && to === 2 ? tl.t.spread[0] - 0.7 : 2.0)) { B.stood = true; play(B.A, B.q ? 'Spell_Simple_Idle_Loop' : 'Sword_Idle', { loop: true, fade: 1.3, speed: 0.45 }); }
      if (t < tl.roar && Math.random() < 0.4 && !(B.q && to === 3 && t < 6.8)) { const a = rnd(0, 6.28), r = rnd(4, 9); fire.spawn(B.pos.x + Math.sin(a) * r, rnd(0.2, 4), B.pos.z + Math.cos(a) * r, -Math.sin(a) * r * 1.1, rnd(-0.5, 0.5), -Math.cos(a) * r * 1.1, 0.85, 0.12, c[0] * 2, c[1] * 2, c[2] * 2, 1); }
      if (to === 2) {
        if (t < tl.roar && !B.q) { // every flame in the hall bends toward him and gutters as he drinks it
          const k = clamp(t / 3, 0, 1); for (const b of world.braziers) { b.lit = Math.max(0.14, 1 - k * 1.05); if (Math.random() < 0.6 * Q.parts) { const dx = B.pos.x - b.x, dz = B.pos.z - b.z; fire.spawn(b.x + rnd(-0.3, 0.3), 2.2 + rnd(0, 0.6), b.z + rnd(-0.3, 0.3), dx / 1.1, rnd(0.4, 1.8), dz / 1.1, 1.1, rnd(0.25, 0.5), 4.2, 1.2, 0.2, 0.8, 0, 0, -0.5); } }
          B.crackI = Math.max(B.crackI, clamp(t / tl.roar, 0, 1) * 1.0);
        }
        const kc = seg('cape'); // the cloak catches at the hem and burns upward in a line of fire
        if (kc > 0 && kc < 1 && !B.q) { once('cape', () => sfx.smp(['spell_fire_03', 'spell_fire_05'], 0.9, 0.8)); if (Math.random() < 0.03) sfx.smp(['spell_fire_01', 'spell_fire_02'], 0.4, 1.2);
          const Lc = 3.6 * (1 - B.cape.burn);
          for (let i = 0; i < 14 * Q.parts; i++) { const uu = rnd(-1.3, 1.3), x = backP.x - sn * 0.3 + cs * uu, z = backP.z - cs * 0.3 - sn * uu, y = Math.max(0.1, chest.y + 0.5 - Lc + rnd(-0.15, 0.25));
            fire.spawn(x, y, z, rnd(-0.6, 0.6), rnd(1, 4), rnd(-0.6, 0.6), rnd(0.4, 0.9), rnd(0.3, 0.7), 4.4, 1.3, 0.25, 0.75, 0, 0.8, -0.6);
            if (i % 3 === 0) fire.spawn(x, y, z, rnd(-2, 2), rnd(1, 5), rnd(-2, 2), rnd(1, 2.4), rnd(0.04, 0.09), 5, 2, 0.5, 1, 3, 0.5);
            if (i % 5 === 0) smoke.spawn(x, y + 0.3, z, rnd(-0.4, 0.4), rnd(1, 2.4), rnd(-0.4, 0.4), rnd(1, 2), rnd(0.5, 1), 0.02, 0.02, 0.02, 0.4, 0, 0.3, 2); } }
        const kw = seg('wound'); // two wounds split open either side of the spine
        if (!B.q && kw > 0 && kw < 1) { for (const sd of [1, -1]) { if (sd === 1 ? true : kw > 0.45) { once('w' + sd, () => { const p = backP.clone(); p.x += cs * sd * 0.3; p.z -= sn * sd * 0.3; sparks(p, 40, [3.6, 1.4, 0.4], 8); blood(p, 22, fwdOf(B.yaw + Math.PI, new V3())); sfx.smp(['blade_01', 'blade_02', 'blade_03'], 1, 0.6); sfx.smp(['creature_hurt_01', 'creature_hurt_02'], 0.8, 0.5); shake(0.4); startRoar(1.2); }); } }
          if (Math.random() < 0.5) blood(backP, 2, fwdOf(B.yaw + Math.PI, tmp2)); }
        const kg = seg('wing'); // the wings force their way out a bone at a time: upper arm, forearm, then the long fingers - bare and wet - and only then does skin web across them
        if (B.q && kg > 0 && kg < 1) { once('qarm', () => { sfx.glint(); sfx.bell(0.35, 196); sfx.smp(['metal_01', 'metal_02'], 0.6, 1.4); }); if (Math.random() < 0.5) sparks(tmp2.copy(B.q.ecl.pos).add(tmp3.set(rnd(-2, 2), rnd(-2, 2), rnd(-0.5, 0.5))), 4, [3, 2.2, 0.8], 4); } // the hoops slide out of the disc one after another, ringing
        if (!B.q && (kg > 0 || kw > 0) && m.web < 1) { G.fl.color.setRGB(1, 0.66, 0.5); G.fl.position.set(backP.x - sn * 2.4, chest.y + 2.0, backP.z - cs * 2.4); G.fl.intensity = 34 * Math.max(kw, 0) * (1 - m.web * 0.7); } // a low red light on his back, so the thing can be seen happening
        if (!B.q && kg > 0 && kg < 1) { G.trauma = Math.max(G.trauma, 0.12); const bk = fwdOf(B.yaw + Math.PI, new V3());
          for (const wg of B.wings) { const gk = clamp(m.wing * 1.22 - (wg.sd < 0 ? 0.22 : 0), 0, 1);
            for (const [key, th, jt] of [['a', 0.015, 'S'], ['b', 0.3, 'E'], ['c', 0.6, 'W']]) if (gk > th) once('wg' + key + wg.sd, () => { B.spasm = 1; wg.tw = 1; const p = wg.w.group.localToWorld(wg.w.pt[jt].clone()); blood(p, 30, bk); sparks(p, 12, [3.2, 1.0, 0.3], 5); sfx.smp(['stones_01', 'stones_02', 'stones_03'], 0.9, 1.5); sfx.smp(['blade_01', 'blade_02', 'blade_03'], 0.8, 0.55); sfx.smp(key === 'a' ? ['creature_hurt_01', 'creature_hurt_02'] : ['giant_02', 'giant_03'], 0.8, 0.5); shake(key === 'a' ? 0.5 : 0.3); });
            if (gk > 0 && gk < 1 && Math.random() < 0.7) { const p = wg.w.group.localToWorld(tmp2.copy(wg.w.pt[gk < 0.3 ? 'E' : gk < 0.62 ? 'W' : 'T' + (Math.random() * 4 | 0)])); blood(p, 1, tmp3.set(rnd(-0.3, 0.3), -1, rnd(-0.3, 0.3))); if (Math.random() < 0.3) smoke.spawn(p.x, p.y, p.z, rnd(-0.3, 0.3), rnd(0.3, 1), rnd(-0.3, 0.3), rnd(0.6, 1.1), rnd(0.2, 0.45), 0.05, 0.02, 0.02, 0.3, 0, 0.5, 1.6); } } }
        const kweb = seg('web'); if (!B.q && kweb > 0 && kweb < 1) { once('web', () => { sfx.smp(['cloth', 'chainmail'], 0.9, 0.5); sfx.smp(['giant_02', 'giant_03'], 0.6, 0.6); }); G.trauma = Math.max(G.trauma, 0.08); }
        const ks = seg('spread'); // and snap open
        if (ks > 0) once('spread', () => { B.wingBeat = 1; sfx.whoosh(0.9, 60, 380, 0.9); sfx.smp(['cloth', 'cloth'], 1, 0.45); dustBurst(B.pos, 50, 10); rings.ring(B.pos, 1, 12, 0.9, [0.6, 0.5, 0.4], 0.6); shake(0.5); const pd = dist2(B.pos, P.pos); if (pd < 12) { tmp2.subVectors(P.pos, B.pos).setY(0).normalize(); P.imp.addScaledVector(tmp2, 7); } });
      } else {
        if (t < tl.roar) { const k = clamp(t / 3, 0, 1); for (const b of world.braziers) b.lit = Math.max(0.08, 1 - k * 1.15); world.candleLit = Math.max(0.12, 1 - k); }
        const kr = seg('rift'); // the breastplate cracks down the middle and light pours out
        if (kr > 0 && kr < 1 && !B.q) { once('rift', () => { sfx.smp(['stones_01', 'stones_03'], 0.9, 1.4); sfx.smp(['metal_01', 'metal_03'], 0.8, 0.5); startRoar(1.6); shake(0.4); }); if (Math.random() < 0.06) { sfx.smp(['stones_01', 'stones_02', 'stones_03'], 0.4, 1.7); shake(0.2); }
          const p = chest.clone(); p.x += sn * 0.55; p.z += cs * 0.55; for (let i = 0; i < 4 * Q.parts; i++) fire.spawn(p.x + rnd(-0.15, 0.15), p.y + rnd(-0.6, 0.6), p.z + rnd(-0.15, 0.15), sn * rnd(1, 5) + rnd(-1, 1), rnd(-1, 2), cs * rnd(1, 5) + rnd(-1, 1), rnd(0.3, 0.8), rnd(0.04, 0.09), c[0] * 2.5, c[1] * 2.5, c[2] * 2.5, 1, 4, 0.8); }
        const kt = seg('tatter'); // the wings scorch through: holes spread across the hide until only burning rags are left
        if (kt > 0 && kt < 1) { once('tatter', () => B.q ? (sfx.smp(['metal_01', 'metal_03'], 0.7, 0.6), sfx.clang(0.4, 0.8)) : sfx.smp(['spell_fire_03', 'spell_fire_05'], 0.9, 0.7)); B.wingF = null;
          for (const sd of B.q ? [] : [1, -1]) for (let i = 0; i < 8 * Q.parts; i++) { const w = Math.random(), ox = sd * (0.5 + w * 3.6), p = backP.clone(); p.x += cs * ox - sn * w; p.z += -sn * ox - cs * w; p.y += 0.4 + w * 1.6 - w * w * 1.7 + rnd(-0.6, 0.6);
            fire.spawn(p.x, p.y, p.z, rnd(-0.6, 0.6), rnd(0.5, 3), rnd(-0.6, 0.6), rnd(0.4, 1), rnd(0.2, 0.5), c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 0.7, 0, 0.8, -0.6); if (i % 3 === 0) smoke.spawn(p.x, p.y, p.z, 0, rnd(0.5, 1.6), 0, rnd(0.8, 1.6), rnd(0.4, 0.8), 0.02, 0, 0.01, 0.4, 0, 0.3, 1.8); } }
        const kd = seg('dark'); if (kd > 0 && kd < 1 && !B.q) soulSmoke(dt, 0.25 + 0.6 * kd);
        const kb = seg('blade'); if (kb > 0 && kb < 1) { once('blade', () => { sfx.smp(['metal_01', 'metal_02', 'metal_03'], 0.7, 0.5); sfx.glint(); }); tmp2.lerpVectors(B.A.bb, B.A.bt, Math.random()); for (let i = 0; i < 4; i++) fire.spawn(tmp2.x, tmp2.y, tmp2.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(0.3, 0.6), 0.1, c[0] * 2.5, c[1] * 2.5, c[2] * 2.5, 1, 0, 1); }
        const kh = seg('hover'); if (kh > 0) once('hover', () => { B.wingBeat = 1; sfx.whoosh(0.8, 60, 300, 0.9); dustBurst(B.pos, 40, 8); });
        if (kh > 0 && kh < 1 && Math.floor(t / 0.5) !== B.fxBeat) { B.fxBeat = Math.floor(t / 0.5); B.wingBeat = 1; sfx.whoosh(0.5, 60, 260, 0.5); dustBurst(B.pos, 14, 6); }
      }
      G.trauma = Math.max(G.trauma, 0.05 + 0.1 * clamp(t / tl.roar, 0, 1));
      if (!B.roared && t > tl.roar) {
        B.roared = true; B.phase = to; const np = PH[to]; B.maxHp = np.hp; B.hpFill = true; B.posture = 0; startRoar(2.8); B.wingBeat = 1;
        if (to === 2) { for (let i = 0; i < world.braziers.length; i++) world.braziers[i].lit = 0, igniteBrazier(i); for (let i = 0; i < (B.q ? 0 : 260) * Q.parts; i++) { const a = rnd(0, 6.283), r = rnd(0, 1.6); fire.spawn(B.pos.x + Math.sin(a) * r, rnd(0, 1), B.pos.z + Math.cos(a) * r, Math.sin(a) * 1.5, rnd(6, 22), Math.cos(a) * 1.5, rnd(0.5, 1.3), rnd(0.4, 0.9), 4.6, 1.2, 0.15, 0.8, 0, 0.9, -0.5); } sfx.smp(['spell_fire_03', 'spell_fire_05'], 1, 0.7); }
        else { world.setLitAll(0); for (let i = 0; i < world.braziers.length; i++) igniteBrazier(i); world.candleLit = 1; sfx.smp(['stones_01', 'stones_03'], 1, 0.5); dustBurst(B.pos, 80, 12); for (let i = 0; i < 4; i++) rings.ring(B.pos, 1, 10 + i * 5, 0.6 + i * 0.3, B.q ? np.glow : [2.6, 0.15, 0.3], 1); if (B.q && G.tide) { G.tide.wave(B.pos, 14, 27); waterBurst(B.pos, 2.2); } }
        if (B.q) { sfx.bell(0.7, to === 3 ? 73 : 110); sfx.bell(0.5, to === 3 ? 110 : 165); sfx.bell(0.35, to === 3 ? 147 : 220); sfx.glint(); } else { sfx.roar(0.6, 2.6, to === 3 ? 0.7 : 0.85); sfx.smp(to === 3 ? 'creature_roar_03' : 'creature_roar_01', 1, to === 3 ? 0.4 : 0.5); } sfx.smp('stones_02', 1, 0.6); sfx.boom(1); sfx.setPhase(to); world.setMood(to); world.flare = 1;
        shake(1); G.flash = 0.7; grade.uniforms.uFlash.value.set(np.glow[0] * 0.4, np.glow[1] * 0.4, np.glow[2] * 0.4, 0);
        for (let i = 0; i < 3; i++) rings.ring(B.pos, 1, 16 + i * 5, 0.8 + i * 0.35, np.glow.map(v => v * 2), 0.9);
        dustBurst(B.pos, 60, 9); burst(tmp.copy(B.pos).setY(2), 160, np.glow.map(v => v * 2), 14, 0.16);
        const pd = dist2(B.pos, P.pos); if (pd < 14 && P.state !== 'dead') { tmp.subVectors(P.pos, B.pos).setY(0).normalize(); P.imp.addScaledVector(tmp, 16); }
        $('bn').textContent = np.name; $('bsub').textContent = np.sub; updatePips(); banner(np.name, 'phase', np.sub, 3.6);
      }
      if (B.hpFill) { B.hp = Math.min(B.maxHp, B.hp + B.maxHp * dt / 2); }
      if (t > tl.dur) { B.lift = 0; B.hunch = 0; B.coc = 0; if (B.q) world.dim = 1; B.hpFill = false; B.hp = B.maxHp; setMorphPhase(to); B.wingF = null; setB('idle'); faceOff(); }
      break;
    }
    case 'dead': bossDeath(dt, toP); break;
  }
  // phase visuals
  const gc = PH[B.state === 'trans' && B.t > (B.h ? HTL[B.transTo].glowAt : 1.5) ? B.transTo : B.phase].glow, k = Math.max(0, 1 - Math.exp(-2 * dt)), pulse = 1 + 0.25 * Math.sin(G.time * 3) + (B.state === 'stun' ? -0.6 : 0) + (B.flash > 0 ? 3 : 0);
  B.flash = Math.max(0, B.flash - dt);
  for (let i = 0; i < 3; i++) B.glowC[i] += (gc[i] - B.glowC[i]) * k;
  const dead = (B.state === 'dead' ? B.dg : 1) * B.soul;
  B.joint.emissive.setRGB(B.glowC[0] * pulse * dead, B.glowC[1] * pulse * dead, B.glowC[2] * pulse * dead);
  B.crackI += ((B.phase === 1 ? 0.05 : B.phase === 2 ? 0.62 : 0.72) - B.crackI) * k; const ck = B.crackI * (0.8 + 0.2 * Math.sin(G.time * 2.3)) * dead + (B.flash > 0 ? 2 : 0);
  if (!B.h) for (const m of B.plates) m.emissive.setRGB(B.glowC[0] * ck, B.glowC[1] * ck, B.glowC[2] * ck);
  B.wu = (B.wu || 0) + ((B.windup || 0) - (B.wu || 0)) * Math.min(1, 10 * dt); const wg = 1 + B.wu * 1.9;
  B.glow.color.setRGB(B.glowC[0] * 1.25 * dead * wg, B.glowC[1] * 1.25 * dead * wg, B.glowC[2] * 1.25 * dead * wg);
  if (B.warnT > 0) { B.warnT -= dt; const wk = 0.5 + 0.5 * Math.sin(B.warnT * 28); B.glow.color.setRGB(4.5 * wk + 1, 0.12, 0.06); } // eyes and blade burn red: this one cannot be blocked
  B.bladeGlow.color.copy(B.glow.color).multiplyScalar(B.ench * (B.q ? 0.55 : 1));
  B.light.color.setRGB(B.glowC[0], B.glowC[1], B.glowC[2]); B.light.intensity = (B.phase > 1 ? 16 : 8) * (B.q ? 0.16 : B.h ? 0.06 : 1) * dead * (1 + B.wu * 2) * B.ench;
  { // body changes driven by the morph dials (the transformation sequence turns them slowly; otherwise they rest at this form's values)
    const m = B.mv, u = B.A.unit, gc = B.glowC;
    if (B.state !== 'trans' && B.state !== 'dead') for (const key in MORPH) m[key] += (MORPH[key][B.phase - 1] - m[key]) * (1 - Math.exp(-3 * dt));
    B.grow = m.grow; B.A.model.scale.setScalar(B.A.baseScale * m.grow); B.A.src.scale.setScalar(2.4 * m.grow);
    B.A.sword.group.scale.setScalar(Math.max(0.0001, B.A.swordBase * m.blade * B.swordK));
    B.headG.scale.setScalar(B.headG.userData.base * m.horn);
    for (const g of B.x2) g.scale.setScalar(Math.max(0.0001, g.userData.base * m.x2));
    B.cape.scale = 1; B.cape.reveal = B.capeK; B.cape.burn = 1 - m.cape; B.cape.u.uEdge.value.setRGB(gc[0] * 1.6, gc[1] * 1.6, gc[2] * 1.6);
    const chest = B.A.bones.spine_03.getWorldPosition(tmp).clone(), sn = Math.sin(B.yaw), cs = Math.cos(B.yaw);
    // ---- wings: fold when he is at rest, open for attacks, beat when asked to
    const wantF = B.state === 'trans' ? Math.max(m.spread, 0.3 * Math.min(1, m.wing * 1.5)) : m.spread * (B.flyS > 0.4 ? 1 : B.wingF != null ? B.wingF : B.state === 'atk' ? 0.8 : m.hover > 0.5 ? 0.9 : 0.42);
    B.wf += (wantF - B.wf) * (1 - Math.exp(-3.2 * dt)); if (B.wingBeat) { B.wb = 1; B.wingBeat = 0; } B.wb = Math.max(0, B.wb - dt * 2.4);
    B.flyS = (B.flyS || 0) + ((B.flyTarget || 0) - (B.flyS || 0)) * (1 - Math.exp(-3.5 * dt)); const flyK = Math.max(B.flyS, 0.62 * m.hover) * m.spread;
    const prevS = B.wphase || 0; B.wphase = prevS + dt * (B.flyS > 0.3 ? 1.55 : 1.2) * (flyK > 0.02 ? 1 : 0); const cyc = wingCycle(B.wphase);
    if (flyK > 0.3 && Math.floor(B.wphase) !== Math.floor(prevS) && B.alive && !B.hidden && !B.q) { // each down-stroke: a heavy whump of air, and dust if he is near the floor
      sfx.whoosh(0.35 + 0.35 * B.flyS, 55, 260, 0.45); sfx.smp('cloth', 0.35 + 0.3 * B.flyS, 0.42); const alt = B.pos.y + B.hoverY;
      if (alt < 5) { dustBurst(tmp2.copy(B.pos).setY(0), Math.round(14 * (1 - alt / 5)), 7); } }
    B.wlift = cyc.lift * flyK;
    const beat = Math.sin(B.wb * Math.PI) * 0.95 - (B.wb > 0.75 ? (B.wb - 0.75) * 2.2 : 0);
    const flap = (0.1 * Math.sin(G.time * 1.5) + beat) * (1 - flyK) + cyc.ang * flyK * (0.75 + 0.25 * B.flyS), wFold = B.wf * (1 - flyK * (1 - cyc.fold)), wBend = cyc.bend * flyK + beat * 0.5 * (1 - flyK), wFwd = cyc.fwd * flyK;
    B.woundGlow.color.setRGB(gc[0] * 1.5 * dead, gc[1] * 1.5 * dead, gc[2] * 1.5 * dead);
    for (const g of B.wounds) g.scale.setScalar(Math.max(0.0001, g.userData.base * m.wound * (1 - 0.6 * m.wing)));
    for (const wg of B.wings) {
      const gk = clamp(m.wing * 1.22 - (wg.sd < 0 ? 0.22 : 0), 0, 1); wg.holder.scale.setScalar(Math.max(0.0001, wg.holder.userData.base * 1.6 * Math.min(1, gk * 14))); wg.holder.visible = gk > 0.003 && !B.q;
      wg.w.g = gk; wg.w.web = m.web; wg.w.thick = 1 + 0.9 * (1 - m.web); wg.tw = Math.max(0, (wg.tw || 0) - dt * 1.4); wg.w.tw = wg.tw * Math.sin(G.time * 38);
      wg.holder.rotation.set(0, wg.sd * (0.95 - 0.62 * B.wf - wFwd), wg.sd * (0.12 + flap * (0.35 + 0.65 * B.wf)));
      if (wg.holder.visible) wg.w.update(dt, wFold, wBend);
    }
    if (!B.q) { const e = (1 - m.web) * (m.wing > 0 ? 1 : 0) ; B.wingBone.emissive.setRGB(0.03 * e, 0.002 * e, 0.001 * e); B.wingBone.color.setRGB(0.11 + 0.1 * e, 0.082 - 0.055 * e, 0.07 - 0.05 * e); B.wingBone.roughness = 0.55 - 0.33 * e; }
    B.wingSkin.alphaTest = 0.02 + 0.58 * m.tatter; { const a = B.wingC0, b = B.wingC1, t = m.tatter; B.wingSkin.color.setRGB(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); }
    { const e = (B.q ? B.wingE * (1 - 0.8 * m.tatter) + 0.015 * m.tatter : B.wingE + 0.05 * m.tatter) * dead; B.wingSkin.emissive.setRGB(gc[0] * e, gc[1] * e, gc[2] * e); }
    if (m.tatter > 0.2 && B.alive && !B.hidden && !B.q) for (const wg of B.wings) for (let i = 0; i < Q.parts * 3 * m.tatter; i++) { // the burnt wings shed embers and smoke along their span
      const w = Math.random(), ox = wg.sd * (0.5 + w * 3.2 * B.wf + 0.4), oy = 0.6 + w * 1.5 - w * w * 1.6, bx = chest.x + cs * ox - sn * (0.7 + w), bz = chest.z - sn * ox - cs * (0.7 + w);
      if (i % 2) smoke.spawn(bx, chest.y + oy, bz, -sn * 0.8, rnd(-0.3, 0.7), -cs * 0.8, rnd(0.5, 1), rnd(0.3, 0.7), 0.02, 0.0, 0.01, 0.38, 0, 0.6, 1.6);
      else fire.spawn(bx, chest.y + oy, bz, rnd(-0.5, 0.5), rnd(0.2, 1.4), rnd(-0.5, 0.5), rnd(0.5, 1.1), rnd(0.05, 0.1), gc[0] * 2, gc[1] * 2, gc[2] * 2, 1, -0.2, 0.4); }
    // ---- the split breastplate
    B.rift.scale.setScalar(Math.max(0.0001, B.rift.userData.base * m.rift)); B.rift.visible = m.rift > 0.003 && !B.q;
    if (B.rift.visible && !(G.soul && G.soul.on)) { const fl = 0.8 + 0.2 * Math.sin(G.time * 13) * Math.sin(G.time * 7.7); B.riftGlow.color.setRGB(gc[0] * 1.5 * fl * dead, gc[1] * 1.5 * fl * dead, gc[2] * 1.5 * fl * dead); B.riftLight.color.setRGB(gc[0], gc[1], gc[2]); B.riftLight.intensity = 12 * m.rift * fl * dead;
      B.rift.children.forEach(c => { const d = c.userData; if (d && d.r) { const a = d.a + G.time * 0.6 * d.s; c.position.set(Math.sin(a) * d.r, d.y + Math.sin(G.time * 1.3 + d.a) * 0.03, 0.06 + Math.abs(Math.cos(a)) * 0.07); c.rotation.set(G.time * d.s, a, 0); } }); }
    // ---- he leaves the floor
    { const grounded = ['dead', 'down', 'stun'].includes(B.state), bob = (cyc.lift * 0.5 + 0.1) * flyK * (0.28 + 0.3 * B.flyS); // the body rides up on the down-stroke and sags on the recovery
      B.hoverY += ((grounded ? 0 : m.hover * 0.6 + bob) + (B.lift || 0) - B.hoverY) * (1 - Math.exp(-(grounded ? 2.5 : 9) * dt)); }
    if (B.hoverY > 0.15 && Math.random() < 0.5) smoke.spawn(B.pos.x + rnd(-0.8, 0.8), 0.1, B.pos.z + rnd(-0.8, 0.8), rnd(-1.2, 1.2), rnd(0.1, 0.5), rnd(-1.2, 1.2), rnd(0.6, 1.1), rnd(0.5, 0.9), 0.03, 0.01, 0.02, 0.3, 0, 1.2, 1.8);
    // ---- the eight swords
    const hv = B.halo, n = hv.children.length, R = 3.1 * m.grow;
    B.haloA += dt * 0.9 * B.haloSpin; hv.visible = m.halo > 0.001 && !B.hidden && !B.q; hv.position.copy(chest);
    B.haloGlow.color.setRGB(gc[0] * 0.5 * dead, gc[1] * 0.5 * dead, gc[2] * 0.5 * dead);
    if (hv.visible) hv.children.forEach((g, i) => {
      const ud = g.userData, want = B.alive && m.halo * n > i + 0.02 ? 1 : 0;
      if (want && ud.s < 0.02 && !ud.free) { g.getWorldPosition(tmp2); const at = tmp2.y > 0.5 ? tmp2 : chest; smokePuff(at, 6); sparks(at, 14, [gc[0] * 1.5, gc[1] * 1.5, gc[2] * 1.5], 5); sfx.smp(['blade_01', 'blade_02', 'blade_03'], 0.6, 1.3); sfx.glint(); }
      ud.s += (want - ud.s) * (1 - Math.exp(-2.6 * dt));
      if (ud.free) { // under the control of an attack
        ud.fade = 1; const done = ud.upd(dt, tmp2, tmp3);
        g.position.copy(tmp2).sub(chest); if (tmp3.lengthSq() > 1e-6) g.quaternion.setFromUnitVectors(_down, tmp3.normalize()); g.scale.setScalar(Math.max(0.001, m.grow * ud.fade));
        if (done) { ud.free = false; ud.s = 0; ud.land = false; }
      } else {
        const a = B.haloA + i / n * Math.PI * 2;
        g.position.set(Math.sin(a) * R, 0.6 + Math.sin(G.time * 1.7 + i) * 0.35, Math.cos(a) * R);
        g.rotation.set(Math.PI + 0.25 * Math.sin(G.time + i), -a, 0); g.scale.setScalar(Math.max(0.0001, ud.s * m.grow));
      }
    });
    if (B.q) { const pc = B.q.parts, P2 = player; if (pc.crackMesh) { const hole = B.maskOff ? 1.02 : 0.004 + 0.72 * clamp((m.crack - 0.25) / 0.45, 0, 1); pc.crackMesh.visible = m.crack > 0.01 && !B.maskOff; pc.crack.alphaTest = 1 - 0.97 * m.crack; pc.porcelain.alphaTest = hole; pc.pre.alphaTest = hole; pc.preMesh.visible = m.crack > 0.03 && m.crack < 0.72; pc.eye.visible = m.crack > 0.3; pc.lid.visible = m.crack < 0.3; }
      world.ink = m.pool * dead;
      if (G.tide) { G.tide.update(dt, B.pos, B.hidden ? 0 : m.pool * dead, B.hidden ? 0 : Math.max(B.coc || 0, 0.17 * m.pool * dead * (B.state === 'trans' ? 0 : 1)), 7.6 * m.grow);
        for (const w of G.tide.waves) if (w.on && w.dmg && !w.hit && P2.state !== 'dead') { const dw = Math.hypot(P2.pos.x - w.x, P2.pos.z - w.z); if (Math.abs(dw - w.r) < 0.8 && P2.y < 1.1) { if (hurtPlayer(w.dmg * PH[B.phase].dmg, tmp2.set(w.x, 0, w.z), { unb: true, knock: true }) || P2.iframe) w.hit = true; } if (world.ripple && Math.random() < 0.2) { const a = rnd(0, 6.283); world.ripple(w.x + Math.sin(a) * w.r, w.z + Math.cos(a) * w.r, 1.2); } } }
      if (m.pool > 0.3 && B.alive && !B.hidden && Math.random() < 0.14) { const a = rnd(0, 6.283), r = rnd(1.5, 5.5) * m.pool; G.real.mist(B.pos.x + Math.sin(a) * r, rnd(0.3, 1.2), B.pos.z + Math.cos(a) * r, rnd(2, 3.4), rnd(2.2, 3.4), 0.1); }
      if (G.tide) for (const w of G.tide.waves) if (w.on && Math.random() < 0.5) { const a = rnd(0, 6.283); G.real.mist(w.x + Math.sin(a) * w.r, rnd(0.8, 2.2), w.z + Math.cos(a) * w.r, rnd(1.6, 2.6), rnd(0.9, 1.5), 0.16); }
      if (m.pool > 0.3 && B.alive && !B.hidden) for (let i = 0; i < 2; i++) if (Math.random() < 0.6 * Q.parts) { const a = rnd(0, 6.283), r = rnd(0.6, 5.2) * m.pool; smoke.spawn(B.pos.x + Math.sin(a) * r, 0.1, B.pos.z + Math.cos(a) * r, Math.cos(a) * 0.5, rnd(1.2, 3.4), -Math.sin(a) * 0.5, rnd(0.8, 1.5), rnd(0.05, 0.11), 0.01, 0.012, 0.03, 0.85, 0, 0.2, 0.3); } } // beads of black water let go of the floor and rise round her
    if (B.q) { const d = m.dark; for (const mm of B.A.mats) mm.color.setRGB(0.62 - 0.54 * d, 0.59 - 0.52 * d, 0.53 - 0.45 * d); B.q.gown.mat.color.setRGB(0.74, 0.73, 0.7); { const gm = B.q.gown.mat; if (gm.userData.env0 == null) gm.userData.env0 = gm.envMapIntensity; gm.sheen = 1 - 0.97 * d; gm.envMapIntensity = gm.userData.env0 * (1 - 0.9 * d); gm.roughness = 0.52 + 0.36 * d; } for (const sl of B.q.sleeves) sl.mesh.material.color.setRGB(0.74 - 0.6 * d, 0.73 - 0.61 * d, 0.7 - 0.57 * d); if (B.q.parts.porcelain) B.q.parts.porcelain.color.setRGB(0.5 - 0.06 * d, 0.48 - 0.12 * d, 0.43 - 0.12 * d); const e = (0.04 + 0.26 * d * (1 - m.pool)) * dead; B.q.gown.mat.emissive.setRGB(gc[0] * e, gc[1] * e, gc[2] * e); B.q.parts.enamel.color.setRGB(0.72 - 0.5 * d, 0.7 - 0.5 * d, 0.65 - 0.47 * d); B.q.parts.sleeveMat.emissive.copy(B.q.gown.mat.emissive); }
    else if (!B.h) for (const mm of B.A.mats) mm.color.setScalar(0.3 - 0.17 * m.dark);
  }
  B.trail.mat.uniforms.uColor.value.setRGB(B.glowC[0], B.glowC[1], B.glowC[2]); B.trail.mat.uniforms.uGain.value = B.q ? 0.2 : 0.55;
}
function bossPost(dt) {
  const B = boss, P = player; if (B.h) huntTick(dt);
  if (B.q) { // the glaive cannot go through the floor: when a blow would bury the moon-blade, the shaft slides back through her hand and the blade rests on the stone
    const g = B.A.sword.group; g.position.copy(B.A.swordPos); g.updateWorldMatrix(true, true); const tp = B.A.tip.getWorldPosition(tmp), bs = B.A.base.getWorldPosition(tmp2);
    if (tp.y < 0.1) { const ay = (tp.y - bs.y) / (tp.distanceTo(bs) || 1); if (ay < -0.12) { const slide = Math.min(1.5, (0.1 - tp.y) / -ay); g.position.addScaledVector(tmp3.set(0, 1, 0).applyQuaternion(g.quaternion), -slide / g.parent.getWorldScale(tmp).x); g.updateWorldMatrix(false, true); } }
  }
  updateBlade(B.A);
  if (B.h) B.trail.update(dt, _trb.lerpVectors(B.A.bb, B.A.bt, B.h.drawn ? 0.6 : 0.84), B.A.bt, B.trailOn && !B.hidden); /* only the head of a spear or an axe draws a streak, not four metres of shaft */ else B.trail.update(dt, B.A.bb, B.A.bt, B.trailOn && !B.hidden);
  B.A.bones.spine_03.getWorldPosition(tmp); tmp.y += 0.15;
  if (B.q) { // gown and eclipse follow the body as it is posed this frame
    const q = B.q, m = B.mv, g = B.grow, dead = (B.state === 'dead' ? B.dg : 1) * B.soul; B.A.bones.Hips.getWorldPosition(q.hip); B.A.bones.Head.getWorldPosition(q.head);
    q.gown.mesh.visible = !B.hidden; q.ecl.group.visible = !B.hidden;
    if (!B.hidden) { let li = 0; for (const sd of ['Left', 'Right']) { const a = B.A.bones[sd + 'UpLeg'].getWorldPosition(tmp), b = B.A.bones[sd + 'Leg'].getWorldPosition(tmp2), c = B.A.bones[sd + 'Foot'].getWorldPosition(tmp3), d = B.A.bones[sd + 'ToeBase'].getWorldPosition(q.legs[li++]); for (let i = 1; i <= 3; i++) { q.legs[li++].lerpVectors(a, b, i / 3); q.legs[li++].lerpVectors(b, c, i / 3); } }
      q.gown.update(dt, q.hip, B.yaw, B.A.hipY0 * QUEEN.raise * g + 0.26 * g, g, G.time, q.legs, m.dark, (q.lean || (q.lean = new V3())).subVectors(B.A.bones.Spine1.getWorldPosition(tmp2), q.hip).normalize());
      q.ecl.update(dt, tmp.set(B.pos.x, B.pos.y + (B.hoverY || 0) + 4.7 * g, B.pos.z), B.yaw, g, m.ecx, m.ecs, m.cor, B.haloK, B.glowC, dead, B.state === 'dead' && B.t > 8.6, G.time, 0.03 + 0.22 * m.dark, m.wing, m.spread, m.tatter, B.flyS || 0);
      ['Left', 'Right'].forEach((sd, i) => q.sleeves[i].update(dt, B.A.bones[sd + 'Arm'].getWorldPosition(tmp), B.A.bones[sd + 'ForeArm'].getWorldPosition(tmp2), B.A.bones[sd + 'Hand'].getWorldPosition(tmp3), 2.4 * QUEEN.upper * g)); }
    else { q.gown.init = false; q.ecl.init = false; }
    for (const sl of q.sleeves) sl.mesh.visible = !B.hidden;
  }
  B.cape.mesh.visible = !B.hidden && B.cape.reveal > 0.01 && B.cape.burn < 0.99; B.cape.update(dt, B.A, B.yaw, 0.14 * B.grow, 2.4 * B.grow, B.q ? B.q.gown.sph : null);
  if (B.phase >= 2 && B.alive && !B.hidden && !B.h) { const n = Q.parts * 1.2; for (let i = 0; i < n; i++) { tmp.lerpVectors(B.A.bb, B.A.bt, Math.random()); const c = B.glowC; fire.spawn(tmp.x, tmp.y, tmp.z, rnd(-0.4, 0.4), rnd(0.5, 2), rnd(-0.4, 0.4), rnd(0.25, 0.55), rnd(0.18, 0.36), c[0], c[1], c[2], 0.3, 0, 0.5, -0.7); } }
  if (B.phase >= 2 && B.alive && !B.hidden && !B.h && !(B.q && B.phase === 3)) { // burning pauldrons and crown, embers shed by the cloak
    const c = B.glowC;
    for (const bn of ['upperarm_l', 'upperarm_r', 'Head']) { B.A.bones[bn].getWorldPosition(tmp); for (let i = 0; i < Q.parts * (B.phase === 3 ? 0.9 : 0.7); i++) if (Math.random() < 0.8) fire.spawn(tmp.x + rnd(-0.25, 0.25), tmp.y + rnd(0, 0.5), tmp.z + rnd(-0.25, 0.25), rnd(-0.3, 0.3), rnd(1, 3), rnd(-0.3, 0.3), rnd(0.3, 0.7), rnd(0.25, 0.5), c[0], c[1], c[2], 0.3, 0, 0.6, -0.7); }
    if (Math.random() < 0.6) { B.A.bones.pelvis.getWorldPosition(tmp); fire.spawn(tmp.x - Math.sin(B.yaw) * 0.9 + rnd(-0.8, 0.8), tmp.y + rnd(-2.2, 0.2), tmp.z - Math.cos(B.yaw) * 0.9 + rnd(-0.8, 0.8), rnd(-0.5, 0.5), rnd(0.3, 1.5), rnd(-0.5, 0.5), rnd(0.8, 1.8), rnd(0.04, 0.08), c[0] * 2, c[1] * 2, c[2] * 2, 1, -0.3, 0.4); }
    if (B.mv.dark > 0.5) for (let i = 0; i < 2; i++) { B.A.bones[['spine_02', 'pelvis', 'calf_l', 'calf_r'][Math.random() * 4 | 0]].getWorldPosition(tmp); smoke.spawn(tmp.x + rnd(-0.5, 0.5), tmp.y + rnd(-0.3, 0.6), tmp.z + rnd(-0.5, 0.5), rnd(-0.4, 0.4), rnd(0.4, 1.6), rnd(-0.4, 0.4), rnd(0.9, 1.7), rnd(0.6, 1.2), 0.015, 0.0, 0.01, 0.42, 0, 0.5, 1.8); }
  }
  if (B.state !== 'atk' || !B.trailOn || B.atk.hit) return;
  const def = B.atk.def; let pt = null;
  const wn = B.atk.sw && B.atk.wi >= 0 ? B.atk.sw.wins[B.atk.wi] : null, prog = wn && B.atk.action ? clamp((B.atk.action.time - wn[0]) / (wn[1] - wn[0]), 0, 1) : 1; // how far through the cutting part of the swing he is
  if (def.fist || B.atk.fist) { if (prog > 0.4 && dist2(B.pos, P.pos) < 3.6 && Math.abs(angDiff(B.yaw, Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z))) < 1.0) pt = tmp.copy(P.pos).setY(1.3).clone(); }
  else if (P.y < 1.0) { pt = bladeTouch(B.A, P, 0.85, 2.05);
    // the sword is huge and often passes over a man's head: if you are inside its sweep and in front of him, it connects
    // - but only once the blade has actually come round to you: its point on your side of him and down out of the air, or the cut all but finished.  A guard or a parry can only meet a blow that has arrived.
    let how = pt ? 'blade' : '';
    if (!pt && B.atk.sw) { const toP2 = Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z), dd = dist2(B.pos, P.pos), aa = Math.abs(angDiff(B.yaw, toP2)), bt = B.A.bt, al = Math.abs(angDiff(Math.atan2(bt.x - B.pos.x, bt.z - B.pos.z), toP2));
      if (dd < B.atk.sw.reach * B.grow && aa < 1.2 && ((al < 0.7 && bt.y < 1.9 * B.grow) || prog > 0.85)) { pt = tmp.copy(P.pos).setY(1.3).clone(); how = al < 0.7 ? 'arrived' : 'late'; } }
    if (pt) G.lastHit = { how, prog: +prog.toFixed(2), tipY: +B.A.bt.y.toFixed(2) }; }
  if (pt) { if (hurtPlayer((def.dmg || 30) * PH[B.phase].dmg, B.pos, { knock: def.knock, unb: def.unb, point: pt, melee: true })) B.atk.hit = true; }
}
function bossRecoil(dir) { // parried: the blade is knocked wide and the boss staggers back, open to a punish
  const B = boss; if (!B.alive || B.state === 'stun' || B.state === 'trans' || B.state === 'down' || B.hidden) return;
  bossReset(); B.pos.y = 0; B.haloSpin = 1; B.wingF = null; B.flyTarget = 0; B.pitch = 0; setB('recoil'); B.trailOn = false; B.kb = 8.5; B.kbYaw = B.yaw + Math.PI; play(B.A, 'Hit_Chest', { fade: 0.05, speed: 0.42 });
  sfx.smp(['creature_hurt_01', 'creature_hurt_02'], 0.7, 0.55); dustBurst(B.pos, 14, 4); G.slowT = Math.max(G.slowT, 0.35); G.slowF = 0.35;
}
function addPosture(v) { const B = boss; if (B.state === 'stun' || B.state === 'down' || B.invuln) return; B.posture += v; B.postDelay = 3.5; if (B.posture >= B.postureMax) { B.posture = B.postureMax; B.haloSpin = 1; B.wingF = null; B.flyTarget = 0; B.pitch = 0; bossReset(); B.postureMax = Math.min(190, B.postureMax + 22); setB('stun'); B.kneel = false; B.hidden = false; B.A.root.visible = true; B.pos.y = 0; play(B.A, 'Hit_Chest', { fade: 0.08, speed: 0.6 }); sfx.clang(0.8, 0.5); sfx.boom(0.5); G.slowT = 0.5; G.slowF = 0.3; shake(0.5); rings.ring(B.pos, 0.5, 5, 0.5, [3, 2.2, 0.8], 0.8); } }
function hurtBoss(dmg, post, pt, heavy) {
  const B = boss; if (!B.alive || B.invuln) return;
  if (B.state === 'stun') dmg *= 1.35;
  if (B.state === 'recoil') { dmg *= 1.6; ctext('破　綻', 'gold', pt); }
  B.hp -= dmg; B.flash = 0.09; addPosture(post * 0.3); if (B.state !== 'trans') B.spasm = Math.max(B.spasm || 0, B.state === 'atk' || B.poiseT > 0 ? 0.25 : heavy ? 1 : 0.55);
  sfx.hit(heavy ? 0.8 : 0.55, heavy); sfx.smp(['blade_01', 'blade_02', 'blade_03'], heavy ? 1 : 0.8, heavy ? 0.85 : 1.05); if (!B.h) sfx.smp(['metal_01', 'metal_02', 'metal_03'], heavy ? 0.6 : 0.35, heavy ? 0.6 : 0.9);
  if (heavy && Math.random() < 0.6) sfx.smp(['creature_hurt_01', 'creature_hurt_02'], 0.6, 0.6);
  G.hitstop = Math.max(G.hitstop, heavy ? 0.13 : 0.06); if (heavy) { shake(G.time - (G.lastShk ?? -9) > 1.5 ? 0.36 : 0.16); G.lastShk = G.time; } G.real.puff(pt.x, pt.y, pt.z, 0, 0.6, 0, heavy ? 0.75 : 0.45, 0.15, [1, 0.8, 0.5], { a: 0.85, gw: 7 });
  const hd = tmp2.subVectors(B.pos, player.pos).setY(0).normalize().clone();
  if (B.h) blood(pt, heavy ? 22 : 12, hd); else sparks(pt, heavy ? 46 : 24, [3.4, 2.3, 1.1], heavy ? 11 : 7.5, hd); impact(pt, heavy, hd);
  const firm = B.poiseT > 0; // he has just been staggered: for the next few seconds heavy blows land but do not move him
  if (B.state !== 'atk' && !firm) bMove(Math.atan2(hd.x, hd.z), heavy ? 9 : 4, 0.03);
  B.hitN = G.time - (B.hitAt || 0) < 2.4 ? (B.hitN || 0) + 1 : 1; B.hitAt = G.time;
  if (heavy && B.state === 'idle') { if (!firm) { play(B.A, 'Hit_Chest', { fade: 0.05, speed: 0.75 }); B.loco = null; B.flinch = 0.28; B.cd = Math.min(B.cd, 0.12); B.reactCd = 0; B.poiseT = 16; } /* one blow may rock him; after that he swings back through whatever you do */ else { B.cd = Math.min(B.cd, 0.1); B.reactCd = 0; ctext('霸　體', '', pt); } }
  else if (B.state === 'idle') { B.cd = Math.min(B.cd, B.hitN >= 2 ? 0.05 : 0.3); } // three in a row and he stops taking it
  if (B.state === 'atk' && B.atk.def.breakOnHit && B.hp > 0) bossRecoil(hd); const c = B.glowC; burst(pt, heavy ? 22 : 12, [c[0] * 1.6, c[1] * 1.6, c[2] * 1.6], 4, 0.1);
  smoke.spawn(pt.x, pt.y, pt.z, 0, 0.5, 0, 0.5, 0.5, 0.02, 0.02, 0.02, 0.5, 0, 1, 2);
  G.dmgSum = (G.dmgT > 0 ? G.dmgSum : 0) + dmg; G.dmgT = 2.2;
  if (B.hp <= 0) {
    bossReset(); B.hp = 0; B.trailOn = false; B.hidden = false; B.A.root.visible = true; B.pos.y = 0;
    if (B.phase < 3) { B.transTo = B.phase + 1; clearHazards(); transCine(B.transTo); setB('trans'); B.roared = false; B.stood = false; B.capeSnd = false; B.bladeSnd = false; B.haloSpin = 1; B.wingF = null; B.flyTarget = 0; B.pitch = 0; B.fxOnce = {}; play(B.A, B.q ? 'Idle_Loop' : 'Crouch_Idle_Loop', { loop: true, fade: 0.6 }); G.slowT = 1.1; G.slowF = 0.3; sfx.roar(0.6, 1.6, 0.6); shake(0.6); }
    else { B.alive = false; setB('dead'); B.fxOnce = {}; B.dg = 1; B.headDown = 0; B.pos.y = 0; B.wingF = 0.3; deathCine(); G.slowT = 1.4; G.slowF = 0.25; sfx.roar(0.8, 2.2, 0.6); sfx.boom(1); shake(1); sfx.musicVol(0.0001, 5); clearHazards(); G.lock = false; }
  }
}
function bossKnockdown() { const B = boss; if (!B.alive || B.state === 'trans') return; bossReset(); setB('down'); B.up = false; B.posture = 0; play(B.A, 'Hit_Knockback', { fade: 0.08, speed: 0.8 }); dustBurst(B.pos, 30, 5); }

// ---- special attacks ----
function aoe(p, r, dmg, o = {}) {
  const P = player, c = boss.glowC.map(v => v * 1.2); vfx.burst(p, r * 0.82, G.fxC(), 2.6 + r * 0.9); waterBurst(p, Math.min(2.2, r * 0.3));
  rings.ring(p, r * 0.2, r, 0.45, c, 1); rings.ring(p, r * 0.1, r * 0.8, 0.7, c, 0.5);
  if (!o.quiet) { sfx.boom(0.8); sfx.smp(['stones_01', 'stones_02', 'stones_03'], 1, 0.7); sfx.smp(['spell_fire_03', 'spell_fire_05'], 0.7, 0.8); shake(0.9, p); dustBurst(p, 40, r * 1.4); }
  const n = Q.parts * r * 5; for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), rr = rnd(0, r); fire.spawn(p.x + Math.sin(a) * rr, 0.1, p.z + Math.cos(a) * rr, Math.sin(a) * 2, rnd(2, 8), Math.cos(a) * 2, rnd(0.3, 0.8), rnd(0.3, 0.7), c[0], c[1], c[2], 0.7, 0, 1, -0.6); }
  if (dist2(P.pos, p) < r + 0.3 && P.y < 1.2) hurtPlayer(dmg * PH[boss.phase].dmg, p, { unb: true, knock: !o.fireFx });
}
function leapAtk(dt, d, toP) { // without wings: a heavy jump.  with wings: he beats up into the air, hangs there tracking you, then stoops
  const B = boss, P = player, v = B.av, winged = B.mv.wing > 0.5;
  if (!v.s) { v.s = 1; play(B.A, 'NinjaJump_Start', { fade: 0.2, speed: 1.4 }); sfx.smp(['giant_01', 'giant_03', 'giant_05'], 0.7, 0.6); B.wingF = 1; }
  if (v.s === 1) { B.yaw = turn(B.yaw, toP, 6 * dt); if (B.at > 0.6) { v.s = 2; v.t = 0; v.b = -1; v.T = winged ? 2.3 : 0.95; v.from = B.pos.clone(); v.to = P.pos.clone(); const sw = B.A.swing.Sword_Attack; play(B.A, 'Sword_Attack', { fade: 0.3, speed: sw.wins[0][0] / v.T }); sfx.whoosh(0.8, 90, 500, 0.9); dustBurst(B.pos, 26, 5); } }
  else if (v.s === 2) {
    v.t += dt; const k = Math.min(1, v.t / v.T);
    if (winged) {
      const up = ease(k / 0.32), dive = ease((k - 0.64) / 0.36);
      if (k < 0.64) { v.to.lerp(P.pos, 1 - Math.exp(-4 * dt)); B.yaw = turn(B.yaw, toP, 4 * dt); const beat = Math.floor(v.t / 0.44); if (beat !== v.b) { v.b = beat; B.wingBeat = 1; sfx.whoosh(0.6, 70, 300, 0.4); sfx.smp('cloth', 0.6, 0.5); dustBurst(tmp.copy(B.pos).setY(0), 12, 6); } }
      else if (!v.stoop) { v.stoop = true; sfx.glint(); sfx.whoosh(0.9, 200, 900, 0.7); }
      tmp.subVectors(v.from, v.to).setY(0).normalize().multiplyScalar(2.6).add(v.to); const kh = 0.22 * up + 0.78 * dive;
      B.pos.x = v.from.x + (tmp.x - v.from.x) * kh; B.pos.z = v.from.z + (tmp.z - v.from.z) * kh; B.pos.y = 7.5 * up * (1 - dive * dive); B.trailOn = dive > 0.2;
    } else {
      if (k < 0.55) v.to.lerp(P.pos, 1 - Math.exp(-3 * dt));
      tmp.subVectors(v.from, v.to).setY(0).normalize().multiplyScalar(2.6).add(v.to);
      B.pos.lerpVectors(v.from, tmp, k); B.pos.y = Math.sin(k * Math.PI) * 4.6; B.trailOn = k > 0.5;
    }
    if (k >= 1) { B.pos.y = 0; v.s = 3; v.t = 0; B.A.cur.timeScale = 0.9; B.wingF = 0.5; fwdOf(B.yaw, tmp).multiplyScalar(2.2).add(B.pos); aoe(tmp.clone(), winged ? 6.2 : 5.6, 36); }
  } else { v.t += dt; B.trailOn = v.t < 0.2; if (v.t > 1.5) return true; }
}
function gustAtk(dt, d, toP) { // wings thrown wide and brought down: a wall of air and embers that shoves you back and opens the distance
  const B = boss, P = player, v = B.av;
  if (!v.s) { v.s = 1; play(B.A, 'Sword_Idle', { loop: true, fade: 0.3, speed: 0.5 }); B.wingF = 1; sfx.smp(['giant_02', 'giant_04'], 0.6, 0.6); }
  B.yaw = turn(B.yaw, toP, 2.5 * dt);
  if (!v.hit && B.at > 0.85) {
    v.hit = true; B.wingBeat = 1; startRoar(1.0); sfx.whoosh(1, 60, 500, 0.9); sfx.smp('cloth', 1, 0.4); shake(0.5); dustBurst(B.pos, 60, 13); rings.ring(B.pos, 1, 14, 0.8, B.glowC.map(x => x * 1.5), 0.8);
    const f = fwdOf(B.yaw, new V3()); for (let i = 0; i < 120 * Q.parts; i++) { const a = rnd(-0.9, 0.9), sp = rnd(8, 20); fire.spawn(B.pos.x + f.x * 1.5, rnd(0.3, 3.5), B.pos.z + f.z * 1.5, Math.sin(B.yaw + a) * sp, rnd(-0.5, 2), Math.cos(B.yaw + a) * sp, rnd(0.5, 1.2), rnd(0.05, 0.12), B.glowC[0] * 2, B.glowC[1] * 2, B.glowC[2] * 2, 1, 1, 1.2); }
    if (d < 14 && Math.abs(angDiff(B.yaw, toP)) < 1.3 && !P.iframe && P.state !== 'dead') { const blk = P.state === 'block'; tmp.subVectors(P.pos, B.pos).setY(0).normalize(); P.imp.addScaledVector(tmp, blk ? 7 : 19); if (blk) { ctext('格　擋', ''); useSt(18); } else hurtPlayer(8 * PH[B.phase].dmg, B.pos, { unb: true }); }
  }
  if (B.at > 1.9) { B.farT = 0; return true; }
}
function breathAtk(dt, d, toP) { // rears back, then pours fire from the helm in a long cone that follows you slowly - get round behind him
  const B = boss, P = player, v = B.av, t = B.at, c = B.glowC;
  if (!v.s) { v.s = 1; v.tick = 0; v.snd = 0; play(B.A, 'Sword_Idle', { loop: true, fade: 0.3, speed: 0.5 }); startRoar(3.6); warn(); sfx.smp(['creature_roar_01', 'creature_roar_02'], 0.9, 0.55); B.wingF = 0.9; }
  B.yaw = turn(B.yaw, toP, (t < 0.95 ? 3.2 : 0.8) * dt);
  if (t > 0.95 && t < 3.4) {
    const hd = B.A.bones.Head.getWorldPosition(tmp).clone(), sn = Math.sin(B.yaw), cs = Math.cos(B.yaw);
    const T3 = G.real.tint(c), hgt = hd.y - 0.2; v.acc = (v.acc || 0) + dt * 105 * Math.max(0.6, Q.parts);
    while (v.acc >= 1) { v.acc -= 1; const a = rnd(-0.24, 0.24), sp = rnd(11, 17), ya = B.yaw + a, life = rnd(0.62, 0.9); G.real.lick(hd.x + sn * 0.8, hgt, hd.z + cs * 0.8, Math.sin(ya) * sp, -hgt / life * rnd(0.5, 0.95), Math.cos(ya) * sp, rnd(1.2, 1.7), life, T3, { gw: rnd(3.0, 4.2), drag: 0.5, fo: life * 0.45, a: 0.7 }); if (Math.random() < 0.3) G.real.puff(hd.x + sn * 0.8, hgt, hd.z + cs * 0.8, Math.sin(ya) * sp, -hgt / life * 0.8, Math.cos(ya) * sp, 0.5, life, T3, { gw: 3, drag: 0.5, a: 0.25 }); } // the stream: small and fast at the mouth, rolling and swelling to a man's height by the time it reaches the floor
    for (let i = 0; i < 3 * Q.parts; i++) { const a = rnd(-0.28, 0.28), sp = rnd(9, 16), ya = B.yaw + a; fire.spawn(hd.x + sn * 0.8, hd.y - 0.2, hd.z + cs * 0.8, Math.sin(ya) * sp, rnd(-5.5, -1.5), Math.cos(ya) * sp, rnd(0.45, 0.85), rnd(0.04, 0.08), c[0] * 2, c[1] * 2, c[2] * 2, 1, 4, 0.6); }
    if (Math.random() < 0.6) { const r = rnd(4, 12), a = B.yaw + rnd(-0.26, 0.26), fx2 = B.pos.x + Math.sin(a) * r, fz2 = B.pos.z + Math.cos(a) * r; G.real.flame(fx2, fz2, rnd(1.0, 2.0), rnd(0.5, 1.0), T3); if (Math.random() < 0.35) G.real.soot(fx2, rnd(1, 2), fz2, rnd(1.2, 2), rnd(1.4, 2.2)); } // where it lands the floor burns for a moment
    v.snd -= dt; if (v.snd <= 0) { v.snd = 0.45; sfx.smp(['spell_fire_01', 'spell_fire_02', 'spell_fire_05'], 0.7, rnd(0.7, 0.9)); G.trauma = Math.max(G.trauma, 0.15); }
    G.fl.position.set(hd.x + sn * 3, 1.5, hd.z + cs * 3); G.fl.intensity = Math.max(G.fl.intensity, 60);
    v.tick -= dt; if (v.tick <= 0 && d < 12 && d > 1.2 && Math.abs(angDiff(B.yaw, toP)) < 0.36 && P.y < 1.5) { if (hurtPlayer(9 * PH[B.phase].dmg, B.pos, { unb: true })) v.tick = 0.3; }
  }
  if (t > 4.0) return true;
}
function spawnWave(n) {
  const B = boss; sfx.fire(0.4, 0.9); sfx.smp(['spell_fire_01', 'spell_fire_02'], 0.9, 0.85);
  for (let i = 0; i < n; i++) {
    const yaw = B.yaw + (i - (n - 1) / 2) * 0.32, m = crescent();
    m.material.uniforms.uC.value.setRGB(B.glowC[0] * 1.7, B.glowC[1] * 1.7, B.glowC[2] * 1.7); m.rotation.y = yaw; scene.add(m);
    const pos = fwdOf(yaw, new V3()).multiplyScalar(2.6).add(B.pos); pos.y = 0;
    projectiles.push({ m, pos, dir: fwdOf(yaw, new V3()), speed: 17, life: 2.2, hit: false });
  }
}
function novaAtk(dt, d) {
  const B = boss, v = B.av, c = B.glowC;
  if (!v.s) { v.s = 1; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.3 }); warn(); sfx.roar(0.6, 1.8, 0.75); rings.disc(B.pos, 9, 1.75, [0.55, 0.02, 0.05], 0.22); }
  if (v.s === 1) {
    for (let i = 0; i < 3; i++) { const a = rnd(0, 6.28), r = rnd(5, 9); fire.spawn(B.pos.x + Math.sin(a) * r, rnd(0.2, 3), B.pos.z + Math.cos(a) * r, -Math.sin(a) * r * 1.6, 0.5, -Math.cos(a) * r * 1.6, 0.55, 0.16, c[0] * 2, c[1] * 2, c[2] * 2, 1); }
    if (B.at > 1.75) { v.s = 2; play(B.A, 'Spell_Simple_Shoot', { fade: 0.08 }); aoe(B.pos.clone(), 9, 40); G.flash = 0.5; grade.uniforms.uFlash.value.set(0.8, 0.1, 0.2, 0); }
  } else if (B.at > 3.5) return true;
}
function rainAtk(dt) {
  const B = boss, P = player, v = B.av;
  if (!v.s) { v.s = 1; v.n = 0; v.next = 0.45; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.3 }); warn(); }
  while (B.at > v.next && v.n < 7) { const p = P.pos.clone(); p.x += rnd(-0.7, 0.7); p.z += rnd(-0.7, 0.7); p.y = 0; hazards.push({ pos: p, r: 2.2, t: 0, delay: 0.95, dmg: 23 }); rings.disc(p, 2.2, 0.95, [0.8, 0.03, 0.08], 0.4); v.n++; v.next += 0.36; }
  if (B.at > 0.45 + 7 * 0.36) return true;
}
function warn() { // unblockable attack coming: his eyes and blade flare red, red sparks burst from the helm, a harsh double tone sounds
  const B = boss; sfx.warn(); B.warnT = 1.0; const h = B.A.bones.Head.getWorldPosition(tmp).clone();
  for (let i = 0; i < 36 * Q.parts; i++) { tmp3.set(rnd(-1, 1), rnd(-0.3, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 7)); fire.spawn(h.x, h.y, h.z, tmp3.x, tmp3.y, tmp3.z, rnd(0.3, 0.7), rnd(0.05, 0.1), 5, 0.25, 0.15, 1, 4, 1.2); }
  fire.spawn(h.x, h.y, h.z, 0, 0, 0, 0.22, 1.5, 4, 0.2, 0.12, 0.85); G.fl.color.setRGB(1, 0.12, 0.06); G.fl.position.copy(h); G.fl.intensity = 70;
}
// what the player reads under the boss bar; the second value marks moves that cannot be blocked
const MOVE = { combo: ['連　斬', 0], overhead: ['斷罪重劈', 0], thrust: ['突　刺', 0], sweep: ['迴身橫掃', 0], punch: ['重　拳', 0], heavy: ['亂　舞', 0], wave: ['劍　氣', 0], leap: ['躍　擊', 1], blink: ['影　襲', 0], nova: ['深淵爆發', 1], rain: ['地　裂', 1], volley: ['劍陣齊射', 0], cage: ['劍　牢', 1], cross: ['迴旋雙刃', 0], charge: ['衝　撞', 0], gust: ['風　壓', 0], breath: ['焚　息', 1], aerial: ['空　襲', 1], tide: ['黑　潮', 1], maelstrom: ['渦　流', 1], feint: ['遲　斬', 0], plough: ['拖劍犁地', 0], strafe: ['低空掠襲', 1], jumpcut: ['躍空斬', 0], brawl: ['拳劍連打', 0], chop: ['劈砸連環', 0], poke3: ['點水三刺', 0], vault: ['撐竿躍斬', 0], spin: ['月弧連斬', 0], flank: ['影步連斬', 0], pass: ['穿身斬', 0], retreat: ['退步斬', 0], whirlwind: ['疾風連斬', 0], quick: ['迅　斬', 0], backhand: ['反手斬', 0], twin: ['雙連斬', 0], stepcut: ['踏前斬', 0], crush: ['重二連', 0], dthrust: ['遲　刺', 0], triwave: ['烈焰三連斬', 0], whirl: ['火翼旋風', 1], firewall: ['火牆分場', 1], clones: ['影分身', 0], chain: ['連續瞬斬', 0], mirror: ['鏡月步', 0], bell: ['鐘聲震波', 1], beam: ['指針光束', 1], lances: ['十字聖槍', 1], tsunami: ['潮汐巨浪', 1], blackrain: ['黑　雨', 1] };
function swordFx(pos, k = 1) { const c = boss.glowC; fire.spawn(pos.x, pos.y, pos.z, 0, 0, 0, 0.3, 0.3 * k, c[0], c[1], c[2], 0.6, 0, 0, -0.6); }
// One wing beat, the way a large flier does it: a long powered down-stroke with the wing fully spread and the tips
// trailing upward, then a quicker up-stroke with the wing half folded and the tips trailing down.  s = 0..1 through the beat.
function wingCycle(s) {
  s -= Math.floor(s);
  if (s < 0.56) { const k = s / 0.56, e = ease(k); return { ang: 0.8 - 1.42 * e, fold: 1, bend: 0.9 * Math.sin(k * Math.PI), fwd: 0.22 * Math.sin(k * Math.PI), lift: Math.sin(k * Math.PI), down: true }; }
  const k = (s - 0.56) / 0.44, e = ease(k); return { ang: -0.62 + 1.42 * e, fold: 1 - 0.42 * Math.sin(k * Math.PI), bend: -1.2 * Math.sin(k * Math.PI), fwd: -0.16 * Math.sin(k * Math.PI), lift: -0.55 * Math.sin(k * Math.PI), down: false };
}
const bombs = [];
function fireball(from, target, T = 1.15, mine = false) { // lobbed: you can watch it come and see where the floor starts to scorch
  const c = G.fxC(), m = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.material.color.setRGB(c[0] * 3, c[1] * 3, c[2] * 3); m.scale.setScalar(0.45); scene.add(m);
  const bp = from.clone(), ctl = { a: 1, h: 1, dead: false }, T3 = G.real.tint(c); G.real.ball(bp, 1.9, ctl, T3);
  const G0 = mine ? 0 : 18, vel = new V3((target.x - from.x) / T, mine ? (target.y - from.y) / T : (0.2 - from.y) / T + 0.5 * G0 * T, (target.z - from.z) / T);
  bombs.push({ m, pos: bp, vel, t: 0, T, target: mine ? target.clone() : target.clone().setY(0), g: G0, ctl, tint: T3, mine }); if (!mine) rings.disc(target.clone().setY(0), 2.5, T); sfx.smp(['spell_fire_01', 'spell_fire_02'], 0.8, 1.1);
}
function updateBombs(dt) {
  const c = boss.glowC;
  for (let i = bombs.length - 1; i >= 0; i--) {
    const b = bombs[i]; b.t += dt; b.vel.y -= b.g * dt; b.pos.addScaledVector(b.vel, dt); b.m.position.copy(b.pos);
    G.real.puff(b.pos.x + rnd(-0.15, 0.15), b.pos.y + rnd(-0.15, 0.15), b.pos.z + rnd(-0.15, 0.15), b.vel.x * 0.25, b.vel.y * 0.25 + 0.6, b.vel.z * 0.25, rnd(0.9, 1.3), rnd(0.3, 0.5), b.tint, { gw: -1.6, a: 0.8 }); // the tail it drags
    if (Math.random() < 0.5 * Q.parts) fire.spawn(b.pos.x, b.pos.y, b.pos.z, rnd(-1.5, 1.5), rnd(-1, 2), rnd(-1.5, 1.5), rnd(0.4, 0.9), rnd(0.03, 0.06), c[0] * 2, c[1] * 2, c[2] * 2, 1, 6, 0.5);
    if (Math.random() < 0.3) G.real.soot(b.pos.x, b.pos.y, b.pos.z, rnd(0.7, 1.1), rnd(0.9, 1.4), 0.25);
    if (b.t >= b.T || (!b.mine && b.pos.y < 0.25)) { b.ctl.dead = true; scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); bombs.splice(i, 1); sfx.smp(['spell_fire_03', 'spell_fire_05'], 0.8, 1); sfx.boom(0.45); shake(0.45, b.target); dustBurst(b.target, 16, 5); const P2 = player;
      if (b.mine) { G.real.explode(b.pos, 4, b.tint, b.pos.y); if (b.pos.y < 2.5) vfx.burst(b.pos, 2.2, G.fxC()); const by = boss.pos.y + (boss.hoverY || 0) + 2; if (boss.alive && !boss.invuln && !boss.hidden && dist2(boss.pos, b.pos) < 3.8 && Math.abs(by - b.pos.y) < 4.5) hurtBoss(55, 24, b.pos.clone(), true); } /* thrown back: it flies straight at him, wherever he is - in the air included */
      else if (P2.state === 'block' && P2.t < 0.3 && !P2.noParry && G.time - (P2.lastBP ?? -9) < 0.36 && dist2(P2.pos, b.target) < 3.2) { ctext('反　彈', 'gold'); G.stat.parry++; sfx.clang(0.6, 1.2); sparks(tmp.copy(P2.pos).setY(1.3), 80, [3.6, 2.6, 1.1], 12); G.hitstop = 0.14; shake(0.4); P2.inv = Math.max(P2.inv, 0.4); fireball(P2.pos.clone().setY(1.5), boss.pos.clone().setY(boss.pos.y + (boss.hoverY || 0) + 2), 0.6, true); } // the guard raised at the instant it lands: it goes back the way it came
      else aoe(b.target, 2.7, 13, { fireFx: true, quiet: true }); }
  }
}
function clearBombs() { for (const b of bombs) { b.ctl.dead = true; scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); } bombs.length = 0; }
function throwSword(g) { // send one of the circling swords straight at the player
  const B = boss, P = player, ud = g.userData; if (ud.s < 0.5 || ud.free) return false;
  const p0 = g.getWorldPosition(new V3()), aim = P.pos.clone(); aim.y = 0.2; const dir = aim.sub(p0).normalize(), T = Math.max(0.15, (p0.y - 0.3) / Math.max(0.05, -dir.y) / 30);
  ud.free = true; ud.t = 0; ud.hit = false; ud.land = false; sfx.smp(['swing_01', 'swing_02', 'swing_03'], 0.8, 1.4); sfx.glint();
  ud.upd = (dt2, pos, d) => {
    ud.t += dt2; pos.copy(p0).addScaledVector(dir, 30 * Math.min(ud.t, T)); d.copy(dir);
    if (ud.t < T) { swordFx(pos); if (!ud.hit && P.y < 1.2 && pos.y < 2.4 && Math.hypot(pos.x - P.pos.x, pos.z - P.pos.z) < 0.95 && hurtPlayer(9 * PH[B.phase].dmg, p0, { point: pos.clone() })) ud.hit = true; }
    else if (!ud.land) { ud.land = true; sparks(pos, 16, [2.5, 1.5, 1], 5); dustBurst(pos, 5, 2); sfx.smp(['metal_01', 'metal_02'], 0.5, 1.2); }
    if (ud.t > T + 0.45) ud.fade = Math.max(0.001, 1 - (ud.t - T - 0.45) * 4);
    return ud.t > T + 0.75;
  };
  return true;
}
// Takes to the air on his wings, holds station out of reach and rains attacks down - nothing to do but read them and move -
// then folds his wings and stoops on you.  The landing is the opening.
function aerialAtk(dt, d, toP) {
  const B = boss, P = player, v = B.av, p3 = B.phase === 3 && !B.q, ALT = 8.2;
  if (!v.s) { v.s = 1; v.t = 0; v.casts = 0; v.side = Math.random() < 0.5 ? 1 : -1; play(B.A, 'NinjaJump_Start', { fade: 0.3, speed: 0.9 }); sfx.smp(['giant_01', 'giant_03', 'giant_05'], 0.7, 0.6); B.wingF = 1; }
  v.t += dt;
  const drift = (want, sp) => { // hold a distance from the player and slide round him
    const rx = (B.pos.x - P.pos.x) / (d || 1), rz = (B.pos.z - P.pos.z) / (d || 1), rad = clamp((want - d) * 0.9, -3, 3);
    B.pos.x += (rx * rad + -rz * v.side * sp) * dt; B.pos.z += (rz * rad + rx * v.side * sp) * dt;
    const r = Math.hypot(B.pos.x, B.pos.z); if (r > ARENA_R - 2) { B.pos.x *= (ARENA_R - 2) / r; B.pos.z *= (ARENA_R - 2) / r; v.side *= -1; }
  };
  if (v.s === 1) { // crouches, wings raised high
    B.yaw = turn(B.yaw, toP, 4 * dt);
    if (v.t > 0.75) { v.s = 2; v.t = 0; B.flyTarget = 1; B.wphase = 0; play(B.A, 'NinjaJump_Idle_Loop', { loop: true, fade: 0.45, speed: 0.55 }); dustBurst(B.pos, 50, 10); rings.ring(B.pos, 1, 9, 0.7, [0.6, 0.5, 0.4], 0.6); sfx.whoosh(1, 60, 400, 0.9); }
  } else if (v.s === 2) { // climbs: height is won on each down-stroke and given back a little on each up-stroke
    B.yaw = turn(B.yaw, toP, 3 * dt); B.pos.y = Math.min(ALT, B.pos.y + (2.6 + 3.2 * Math.max(0, B.wlift || 0)) * dt); drift(11, 1.2); B.pitch = 0.12;
    if (B.pos.y >= ALT - 0.05) { v.s = 3; v.t = 0; v.next = 0.5; }
  } else if (v.s === 3) { // on station, throwing things
    B.yaw = turn(B.yaw, toP, 3.5 * dt); B.pos.y += (ALT - B.pos.y) * (1 - Math.exp(-2 * dt)); drift(11.5, 2.0); B.pitch = 0.16;
    if (v.t > v.next) {
      const k = v.casts++, hand = B.A.bones.hand_l.getWorldPosition(new V3()), aim = () => P.pos.clone().add(new V3(rnd(-0.8, 0.8), 0, rnd(-0.8, 0.8)));
      if (!p3) {
        if (k < 3 || k === 4 || k === 5) { play(B.A, 'OverhandThrow', { fade: 0.2, speed: 1.5 }); fireball(hand, aim(), 1.15); v.next = v.t + (k < 3 ? 1.0 : 0.65); if (k === 2 || k === 5) v.back = v.t + 0.7; }
        else if (k === 3) { play(B.A, 'Sword_Regular_B', { fade: 0.2, speed: 0.9 }); sfx.smp(['swing_01', 'swing_02'], 1, 0.5); spawnWave(3); v.next = v.t + 1.35; v.back = v.t + 0.8; }
        else { v.s = 4; }
      } else {
        const sw = B.halo.children;
        if (k < 8) { if (k === 0) { warn(); play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.3 }); B.haloSpin = 0.15; } throwSword(sw[k]); v.next = v.t + 0.3; if (k === 7) { v.back = v.t + 0.6; v.next = v.t + 1.2; } }
        else if (k < 11) { play(B.A, 'OverhandThrow', { fade: 0.2, speed: 1.5 }); fireball(hand, aim(), 1.0); v.next = v.t + 0.7; if (k === 10) v.back = v.t + 0.7; }
        else { v.s = 4; }
      }
      if (v.s === 4) { v.t = 0; v.from = B.pos.clone(); v.to = P.pos.clone(); B.flyTarget = 0; B.wingF = 0.12; B.haloSpin = 1; const sw2 = B.A.swing.Sword_Attack; play(B.A, 'Sword_Attack', { fade: 0.25, speed: sw2.wins[0][0] / 0.85 }); sfx.glint(); sfx.whoosh(0.9, 200, 900, 0.8); sfx.smp(['creature_roar_01', 'creature_roar_02'], 0.7, 0.7); }
    }
    if (v.back && v.t > v.back) { v.back = 0; play(B.A, 'NinjaJump_Idle_Loop', { loop: true, fade: 0.4, speed: 0.55 }); }
  } else if (v.s === 4) { // wings folded tight, falling on you like a hawk; they snap open only to break the fall
    const k = Math.min(1, v.t / 0.85), kk = k * k; if (k < 0.5) v.to.lerp(P.pos, 1 - Math.exp(-2.5 * dt));
    tmp.subVectors(v.from, v.to).setY(0).normalize().multiplyScalar(2.6).add(v.to);
    B.pos.x = v.from.x + (tmp.x - v.from.x) * kk; B.pos.z = v.from.z + (tmp.z - v.from.z) * kk; B.pos.y = v.from.y * (1 - kk); B.yaw = turn(B.yaw, toP, 5 * dt);
    B.pitch = 0.95 * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.5) * (k > 0.86 ? (1 - k) / 0.14 : 1); B.trailOn = true; if (k > 0.84) B.wingF = 1;
    if (k >= 1) { B.pos.y = 0; B.pitch = 0; v.s = 5; v.t = 0; B.wingBeat = 1; B.wingF = 0.6; B.A.cur.timeScale = 0.9; fwdOf(B.yaw, tmp).multiplyScalar(2.2).add(B.pos); aoe(tmp.clone(), 6.4, 38); }
  } else { B.trailOn = v.t < 0.2; if (v.t > 2.0) return true; }
}
function volleyAtk(dt) { // the circling swords stop, turn toward you and are thrown one after another
  const B = boss, P = player, v = B.av, sw = B.halo.children;
  if (!v.s) { v.s = 1; v.n = 0; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.35 }); warn(); sfx.smp(['giant_01', 'giant_04'], 0.6, 0.6); B.haloSpin = 0.15; }
  B.yaw = turn(B.yaw, Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z), 2 * dt);
  while (v.n < sw.length && B.at > 0.9 + v.n * 0.34) throwSword(sw[v.n++]);
  if (B.at > 0.9 + sw.length * 0.34 + 0.9) { B.haloSpin = 1; return true; }
}
function cageAtk(dt) { // the swords ring you from above and drive into the floor as bars; a breath later everything inside the ring burns - get out between them
  const B = boss, P = player, v = B.av, sw = B.halo.children, c = B.glowC;
  if (!v.s) {
    v.s = 1; v.c = P.pos.clone(); v.c.y = 0; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.35 }); warn(); sfx.smp(['giant_02', 'giant_05'], 0.6, 0.55); B.haloSpin = 0.15;
    sw.forEach((g, i) => {
      const ud = g.userData; if (ud.s < 0.5 || ud.free) return;
      const a = i / sw.length * Math.PI * 2, tx = v.c.x + Math.sin(a) * 3.4, tz = v.c.z + Math.cos(a) * 3.4, p0 = g.getWorldPosition(new V3()), drop = 1.55 + i * 0.07;
      ud.free = true; ud.t = 0; ud.land = false;
      ud.upd = (dt2, pos, d) => {
        ud.t += dt2; const t = ud.t; d.set(0, -1, 0);
        if (t < 0.95) { const k = ease(t / 0.95); pos.set(p0.x + (tx - p0.x) * k, p0.y + (5.6 - p0.y) * k, p0.z + (tz - p0.z) * k); }
        else if (t < drop) { pos.set(tx, 5.6 + Math.sin(t * 30) * 0.03, tz); if (Math.random() < 0.3) swordFx(pos, 0.6); }
        else { const k = Math.min(1, (t - drop) / 0.09); pos.set(tx, 5.6 - 4.4 * k, tz);
          if (k >= 1 && !ud.land) { ud.land = true; sparks(tmp.set(tx, 0.1, tz), 22, [2.5, 1.5, 1], 6); dustBurst(tmp, 6, 2.5); sfx.smp(['metal_01', 'metal_02', 'metal_03'], 0.6, 1.1); shake(0.2, tmp); if (Math.hypot(P.pos.x - tx, P.pos.z - tz) < 0.95 && P.y < 1.2) hurtPlayer(14 * PH[B.phase].dmg, tmp, {}); } }
        if (t > 4.0) ud.fade = Math.max(0.001, 1 - (t - 4.0) * 3);
        return t > 4.35;
      };
    });
    rings.disc(v.c, 3.1, 3.5);
  }
  if (!v.boom && B.at > 3.5) {
    v.boom = true; sfx.boom(0.8); sfx.smp(['spell_fire_03', 'spell_fire_05'], 1, 0.8); shake(0.7, v.c);
    for (let i = 0; i < 220 * Q.parts; i++) { const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * 3.1; fire.spawn(v.c.x + Math.sin(a) * r, rnd(0, 0.4), v.c.z + Math.cos(a) * r, 0, rnd(4, 15), 0, rnd(0.4, 0.9), rnd(0.4, 0.9), c[0] * 2, c[1] * 2, c[2] * 2, 0.8, 0, 1.3, -0.6); }
    if (dist2(P.pos, v.c) < 3.1 && P.y < 1.2) hurtPlayer(30 * PH[B.phase].dmg, v.c, { unb: true, knock: true });
  }
  if (B.at > 4.5) { B.haloSpin = 1; return true; }
}
function crossAtk(dt) { // pairs of swords are sent spinning out wide and come scything back across you from both sides - the timing changes with each pair
  const B = boss, P = player, v = B.av, sw = B.halo.children;
  if (!v.s) { v.s = 1; v.n = 0; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.35 }); warn(); sfx.smp(['giant_01', 'giant_03'], 0.6, 0.6); B.haloSpin = 0.3; }
  B.yaw = turn(B.yaw, Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z), 2 * dt);
  while (v.n < 4 && B.at > 0.8 + v.n * 0.8) {
    for (const sgn of [-1, 1]) {
      const g = sw[v.n * 2 + (sgn > 0 ? 1 : 0)], ud = g.userData; if (ud.s < 0.5 || ud.free) continue;
      const p0 = g.getWorldPosition(new V3()), tg = P.pos.clone(), f = tg.clone().sub(B.pos).setY(0).normalize(), side = new V3(f.z, 0, -f.x).multiplyScalar(sgn);
      const ctrl = p0.clone().lerp(tg, 0.5).addScaledVector(side, 8.5), end = tg.clone().addScaledVector(f, 2).addScaledVector(side, -6), T = 1.45 + (sgn > 0 ? 0.18 : 0), prev = p0.clone();
      ud.free = true; ud.t = 0; ud.hit = false; sfx.smp(['swing_01', 'swing_02', 'swing_03'], 0.7, 1.2);
      ud.upd = (dt2, pos, d) => {
        ud.t += dt2; const k = Math.min(1, ud.t / T), a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c2 = k * k;
        pos.set(a * p0.x + b * ctrl.x + c2 * end.x, 0, a * p0.z + b * ctrl.z + c2 * end.z); pos.y = p0.y + (1.05 - p0.y) * ease(k * 3.5);
        d.set(Math.cos(ud.t * 26), 0.02, Math.sin(ud.t * 26)); swordFx(pos, 0.8); // flat, spinning like a thrown blade
        if (Math.floor(ud.t / 0.22) !== Math.floor((ud.t - dt2) / 0.22)) sfx.smp(['swing_01', 'swing_02'], 0.3, 1.7);
        if (!ud.hit && P.y < 0.9 && Math.hypot(pos.x - P.pos.x, pos.z - P.pos.z) < 1.25 && hurtPlayer(9 * PH[B.phase].dmg, prev, { point: pos.clone().setY(1.1) })) ud.hit = true;
        prev.copy(pos); if (k > 0.85) ud.fade = Math.max(0.001, 1 - (k - 0.85) / 0.15);
        return k >= 1;
      };
    }
    v.n++;
  }
  if (B.at > 0.8 + 4 * 0.8 + 1.7) { B.haloSpin = 1; return true; }
}
// =====================================================================
// the second set of attacks: two (or three) more for every form of both bosses
// =====================================================================
function bossReset() { // whatever a special attack had borrowed is handed back when it is cut short
  const B = boss; if (!B) return; B.hidden = false; B.A.root.visible = true; if (B.alive) B.soul = 1; B.coc = 0; B.headDown = 0; B.pitch = 0;
  if (G.beam) G.beam.visible = false; if (G.bell) G.bell.visible = false; if (G.safe) for (const s of G.safe) s.visible = false; if (B.q && B.state !== 'trans') world.dim = 1;
}
// a line of fire that stays where it was laid and burns whoever stands in it
function fireLine(a, b, dur, r = 1.1) {
  const ctl = { a: 0, h: 0.7, dead: false }, T = G.real.tint(G.fxC()), L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(2, Math.round(L / 0.6 * Math.max(0.55, Q.parts)));
  for (let i = 0; i < n; i++) { const k = clamp((i + rnd(-0.3, 0.3)) / (n - 1), 0, 1), s = rnd(1.9, 2.9); G.real.flames.add({ x: a.x + (b.x - a.x) * k + rnd(-0.25, 0.25), y: 0.02, z: a.z + (b.z - a.z) * k + rnd(-0.25, 0.25), w: s * 0.8, h: s, up: 1, fps: rnd(24, 36), a: rnd(0.6, 0.9), col: T, ctl }); }
  G.walls.push({ a: a.clone(), b: b.clone(), dur, t: 0, r, ctl, tick: 0, long: L > 20 });
}
function updateWalls(dt) {
  const P = player;
  for (let i = G.walls.length - 1; i >= 0; i--) { const w = G.walls[i]; w.t += dt; w.ctl.a = Math.min(1, w.t / 0.4) * clamp((w.dur - w.t) / 0.8, 0, 1); w.ctl.h = 0.85 + 0.15 * Math.sin(w.t * 3 + i);
    const abx = w.b.x - w.a.x, abz = w.b.z - w.a.z, tt = clamp(((P.pos.x - w.a.x) * abx + (P.pos.z - w.a.z) * abz) / (abx * abx + abz * abz + 1e-6), 0, 1), cx = w.a.x + abx * tt, cz = w.a.z + abz * tt;
    w.tick -= dt; if (w.t > 0.35 && w.tick <= 0 && Math.hypot(P.pos.x - cx, P.pos.z - cz) < w.r && P.y < 1.4 && hurtPlayer(11 * PH[boss.phase].dmg, tmp.set(cx, 0, cz), { unb: true })) w.tick = 0.7;
    if (Math.random() < 0.05) { const k = Math.random(); G.real.soot(w.a.x + abx * k, rnd(1.8, 2.6), w.a.z + abz * k, rnd(1.2, 1.8), rnd(1.4, 2.2), 0.22); }
    if (w.t >= w.dur) { w.ctl.dead = true; G.walls.splice(i, 1); } }
}
function hideBoss() { const B = boss; B.hidden = true;  smokePuff(B.pos, 30); sfx.whoosh(0.6, 80, 300, 0.5); }
function showBoss() { const B = boss; B.hidden = false; B.A.root.visible = true; smokePuff(B.pos, 30); if (B.q) { B.q.gown.init = false; B.q.ecl.init = false; } }
function placeNear(a, r) { const B = boss, P = player; B.pos.set(P.pos.x + Math.sin(a) * r, 0, P.pos.z + Math.cos(a) * r); const rr = Math.hypot(B.pos.x, B.pos.z); if (rr > ARENA_R - 1) B.pos.multiplyScalar((ARENA_R - 1) / rr); B.yaw = Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z); }

// ---- the knight, first form
function ploughAtk(dt, d, toP) { // he drags the point of the sword along the floor as he runs you down; the furrow it leaves smoulders, and then goes up along its whole length
  const B = boss, P = player, v = B.av; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.pts = []; v.last = null; play(B.A, 'Sword_Idle', { loop: true, fade: 0.25, speed: 0.6 }); B.headDown = 0.5; sfx.smp(['metal_01', 'metal_03'], 0.7, 0.5); }
  if (v.s === 1) { B.yaw = turn(B.yaw, toP, 5 * dt); if (B.at > 0.75) { v.s = 2; v.t = 0; play(B.A, 'Sprint_Loop', { loop: true, fade: 0.15, speed: 1.1 }); sfx.smp(['giant_02', 'giant_04'], 0.8, 0.7); } }
  else if (v.s === 2) { v.t += dt; B.yaw = turn(B.yaw, toP, 1.3 * dt); bMove(B.yaw, 11.5, dt);
    const gp = fwdOf(B.yaw + 2.4, tmp2).multiplyScalar(1.5 * B.grow).add(B.pos).setY(0.08); sparks(gp, 2, [3.4, 2.0, 0.8], 5); if (Math.random() < 0.3) sfx.smp(['metal_01', 'metal_02', 'metal_03'], 0.25, 1.6);
    if ((!v.last || dist2(v.last, gp) > 1.7) && v.pts.length < 9) { v.last = gp.clone().setY(0); v.pts.push(v.last); }
    if (!v.hit && d < 2.5 * B.grow && Math.abs(angDiff(B.yaw, toP)) < 1.0 && hurtPlayer(22 * PH[B.phase].dmg, B.pos, { melee: true, knock: true })) v.hit = true;
    if (v.t > 1.3 || (v.t > 0.45 && Math.abs(angDiff(B.yaw, toP)) > 1.9)) { v.s = 3; v.t = 0; B.headDown = 0; play(B.A, 'Sword_Idle', { loop: true, fade: 0.3 }); v.pts.forEach((p, i) => { const dl = 0.85 + i * 0.1; hazards.push({ pos: p, r: 1.5, t: 0, delay: dl, dmg: 20 }); rings.disc(p, 1.5, dl); }); } }
  else { v.t += dt; B.yaw = turn(B.yaw, toP, 3 * dt); if (v.t > 1.7) return true; }
}
// ---- the knight, second form
// ---- strings of steel.  Not one clip played through but a written sequence: each step is a cut, or a movement, or both,
// and between the cuts he is somewhere else - at your flank, through you and behind you, a step out of reach and back in.
const isSpell = a => !!((a.custom && !a.steel) || a.proj);
const WHO = { k: ['overhead', 'feint', 'sweep', 'heavy', 'crush', 'punch', 'charge', 'stepcut', 'retreat', 'jumpcut', 'brawl', 'chop'], q: ['combo', 'thrust', 'dthrust', 'quick', 'backhand', 'twin', 'flank', 'pass', 'whirlwind', 'poke3', 'vault', 'spin'] };
const mine = a => { if (a.who === undefined) { const k = Object.keys(BATK).find(n => BATK[n] === a); a.who = WHO.k.includes(k) ? 'k' : WHO.q.includes(k) ? 'q' : ''; } return boss.h ? a.who === 'h' : a.who !== 'h' && (!a.who || a.who === (boss.q ? 'q' : 'k')); };
function runString(dt, d, toP, steps) {
  const B = boss, P = player, v = B.av, a = B.atk; if (v.i == null) { v.i = 0; v.ph = 0; }
  const st = steps[v.i]; if (!st) return true;
  const go = (to, T) => { const r = Math.hypot(to.x, to.z); if (r > ARENA_R - 1) to.multiplyScalar((ARENA_R - 1) / r); to.y = 0; v.mv = { from: B.pos.clone().setY(0), to, t: 0, T }; };
  if (v.ph === 0) { v.ph = 1; v.t = 0; a.hit = false; a.wi = -1; v.mv = null; v.gl = false; v.thr = false; a.fist = !!st.fist; v.hp = null; B.pos.y = 0;
    if (st.move) { go(st.move(), st.mt || 0.22); dustBurst(B.pos, 12, 3.5); sfx.whoosh(0.7, 200, 900, 0.22); if (world.ripple) world.ripple(B.pos.x, B.pos.z, 1.4); }
    if (st.clip) { v.nc = (v.nc || 0) + 1; v.rt = st.rt ? rnd(st.rt[0], st.rt[1]) : Math.random() < 0.3 ? rnd(0.6, 0.85) : rnd(0.36, 0.48); a.sw = B.A.swing[st.clip]; a.action = play(B.A, st.clip, { fade: st.fade == null ? 0.1 : st.fade, speed: st.sp * (st.wind || 1) }); }
    if (st.hop) { const back = fwdOf(Math.atan2(B.pos.x - P.pos.x, B.pos.z - P.pos.z), new V3()); v.hp = { from: B.pos.clone().setY(0), to: back.multiplyScalar(2.7).add(P.pos).setY(0) }; dustBurst(B.pos, 16, 4); sfx.whoosh(0.8, 120, 600, 0.5); } } // off the ground and down on top of you
  v.t += dt;
  if (v.mv) { const m = v.mv; m.t += dt; const k = Math.min(1, m.t / m.T), e = k * (2 - k); B.pos.lerpVectors(m.from, m.to, e); if (k >= 1) v.mv = null; else if (Math.random() < 0.6) dustBurst(B.pos, 2, 1.5); }
  if (!st.clip) { B.yaw = turn(B.yaw, toP, 14 * dt); if (!v.mv) { v.i++; v.ph = 0; } return; }
  const act = a.action, tc = act.time, w = a.sw.wins[0], inW = tc >= w[0] && tc <= w[1], sp = st.sp * PH[B.phase].speed;
  act.timeScale = tc < w[0] - 0.04 ? Math.min(sp * (st.wind || 1), w[0] / (v.nc === 1 ? a.T : v.rt)) : sp;
  const lead = (w[0] - tc) / Math.max(act.timeScale, 0.05); B.windup = inW ? 1 : clamp(1 - lead / 0.7, 0, 1);
  if (!v.gl && lead < 0.42) { v.gl = true; tell(lead); }
  if (!inW && tc < w[0] && !v.thr) B.yaw = turn(B.yaw, toP, (st.turn == null ? 9 : st.turn) * dt);
  if (v.hp) { const k = clamp(tc / Math.max(w[0], 0.05), 0, 1); B.pos.lerpVectors(v.hp.from, v.hp.to, k * k * (3 - 2 * k)); B.pos.y = Math.sin(k * Math.PI) * st.hop; if (k >= 1) { v.hp = null; B.pos.y = 0; dustBurst(B.pos, 20, 5); shake(0.3, B.pos); } }
  if (st.lunge && tc < w[1] && lead < 0.3 && d > 3.1) bMove(B.yaw, st.lunge, dt);
  if (inW && a.wi !== 0) { a.wi = 0; a.hit = false; sfx.smp(['swing_01', 'swing_02', 'swing_03'], 1, 0.6 + 0.1 * v.i); sfx.whoosh(0.45, 140, 800, 0.3);
    if (st.through) { v.thr = true; go(fwdOf(B.yaw, new V3()).multiplyScalar(Math.min(d + 4.6, 10)).add(B.pos), Math.max(0.26, (w[1] - w[0]) / sp)); } } // straight through where you stand and out the other side
  if (!inW) a.wi = -1; B.trailOn = inW;
  if (tc > w[1] + (st.tail == null ? 0.07 : st.tail) || tc >= a.sw.dur - 0.03) { if (st.after) st.after(); v.i++; v.ph = 0; }
}
const flankAt = sgn => () => { const B = boss, P = player, a0 = Math.atan2(B.pos.x - P.pos.x, B.pos.z - P.pos.z) + sgn * 1.9; return fwdOf(a0, new V3()).multiplyScalar(3.3).add(P.pos); };
function flankAtk(dt, d, toP) { // a cut, and he is at your left; a cut, and he is at your right; and the third comes from there
  const v = boss.av; if (!v.sg) v.sg = Math.random() < 0.5 ? 1 : -1;
  return runString(dt, d, toP, [{ clip: 'Sword_Regular_A', sp: 1.0, wind: 0.45, fade: 0.3, lunge: 5 }, { move: flankAt(v.sg), mt: 0.2 }, { clip: 'Sword_Regular_B', sp: 1.1, wind: 0.75 }, { move: flankAt(-v.sg), mt: 0.2 }, { clip: 'Sword_Regular_C', sp: 1.2, wind: 0.85, tail: 0.14 }]);
}
function passAtk(dt, d, toP) { // he goes through you with the point, turns behind you and comes through again, and the third time the blade comes down
  return runString(dt, d, toP, [{ clip: 'Sword_Dash', sp: 1.0, wind: 0.5, fade: 0.3, through: true }, { clip: 'Sword_Dash', sp: 1.25, wind: 0.85, through: true, turn: 16 }, { clip: 'Sword_Attack', sp: 1.1, wind: 0.8, turn: 16, lunge: 9, tail: 0.18, after: slamFx }]);
}
// -- the Ashen King's own: weight.  He leaves the ground, he uses his fist and the pommel, he chops like a man splitting wood.
function jumpcutAtk(dt, d, toP) { return runString(dt, d, toP, [{ clip: 'Sword_Attack', sp: 0.85, wind: 0.5, fade: 0.25, hop: 3.4, tail: 0.22, after: slamFx }]); }
function brawlAtk(dt, d, toP) { return runString(dt, d, toP, [{ clip: 'Punch_Jab', fist: true, sp: 1.1, wind: 0.55, fade: 0.25, lunge: 5 }, { clip: 'Punch_Cross', fist: true, sp: 1.15, lunge: 4 }, { clip: 'Melee_Hook', fist: true, sp: 1.0, lunge: 3 }, { clip: 'Sword_Attack', sp: 1.15, wind: 0.85, lunge: 6, tail: 0.2, after: slamFx }]); }
function chopAtk(dt, d, toP) { return runString(dt, d, toP, [{ clip: 'TreeChopping_Loop', sp: 1.0, wind: 0.6, fade: 0.25, lunge: 5 }, { clip: 'Sword_Attack', sp: 1.2, wind: 0.9, lunge: 6, after: slamFx }, { clip: 'TreeChopping_Loop', sp: 1.25, lunge: 5 }, { clip: 'Sword_Attack', sp: 1.3, wind: 0.9, lunge: 6, tail: 0.2, after: slamFx }]); }
function retreatAtk(dt, d, toP) { // he gives ground - a long step back out of your reach - and the instant you follow he is back in
  return runString(dt, d, toP, [{ move: () => fwdOf(boss.yaw + Math.PI, new V3()).multiplyScalar(5.5).add(boss.pos), mt: 0.26 }, { clip: 'Sword_Regular_C', sp: 1.05, wind: 0.6, lunge: 17 }, { clip: 'Sword_Attack', sp: 1.2, wind: 0.9, lunge: 7, tail: 0.2, after: slamFx }]);
}
// -- the Saint's own: reach and turning.  The point of the glaive, the whole length of it going round, the shaft planted to vault on.
function poke3Atk(dt, d, toP) { return runString(dt, d, toP, [{ clip: 'Sword_Dash', sp: 1.25, wind: 0.5, fade: 0.25, lunge: 7, tail: 0.02 }, { clip: 'Sword_Dash', sp: 1.5, lunge: 7, tail: 0.02 }, { clip: 'Sword_Dash', sp: 1.7, lunge: 9, tail: 0.14 }]); }
function vaultAtk(dt, d, toP) { return runString(dt, d, toP, [{ clip: 'Sword_Regular_B', sp: 0.9, wind: 0.35, fade: 0.2, hop: 3.8 }, { clip: 'Sword_Regular_A', sp: 1.25, lunge: 4 }, { clip: 'Sword_Dash', sp: 1.25, wind: 0.9, lunge: 8, tail: 0.15 }]); }
function spinAtk(dt, d, toP) { // the long turning cut is gone: now it is the arc of the glaive once across, once back, and in her last form the point after them - three plain beats
  const v = boss.av; if (!v.steps) { v.steps = [{ clip: 'Sword_Regular_C', sp: 0.9, wind: 0.5, fade: 0.25, lunge: 5, tail: 0.1 }, { clip: 'Sword_Regular_B', sp: 0.95, lunge: 5, tail: boss.phase === 3 ? 0.06 : 0.16 }]; if (boss.phase === 3) v.steps.push({ clip: 'Sword_Dash', sp: 1.05, wind: 0.9, lunge: 8, tail: 0.16 }); }
  return runString(dt, d, toP, v.steps);
}
function whirlwindAtk(dt, d, toP) { // cut after cut, each quicker than the last, walking you backwards; the last one is brought down with both hands
  const v = boss.av; if (!v.steps) { v.steps = []; const n = 3 + boss.phase; for (let i = 0; i < n; i++) v.steps.push({ clip: i % 2 ? 'Sword_Regular_B' : 'Sword_Regular_A', sp: 0.95 + 0.14 * i, wind: i ? 1 : 0.45, fade: i ? 0.08 : 0.3, lunge: 6, tail: 0.03 }); v.steps.push({ clip: 'Sword_Attack', sp: 1.15, wind: 0.8, lunge: 8, tail: 0.2, after: slamFx }); }
  return runString(dt, d, toP, v.steps);
}
// =====================================================================
// the Hunter King.  A spear, things thrown, iron left on the ice, an axe, his hands; then the wolves on the bank, the ones that are dead, and the cold itself.
// Everything he does is announced by his body - the arm cocked back, the crouch before the spring, the wolf that stops circling and sets itself.
// =====================================================================
const _hc = new THREE.Color();
const HTL = { 2: { dur: 18.8, roar: 15.6, glowAt: 12.6 }, 3: { dur: 15.6, roar: 11.2, glowAt: 8.3 } };
function snowBurst(p, n, sp, up = 1) { n *= Q.parts; for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(0.3, 1) * sp; smoke.spawn(p.x + Math.sin(a) * 0.4, 0.15, p.z + Math.cos(a) * 0.4, Math.sin(a) * s, rnd(0.4, 2.2) * up, Math.cos(a) * s, rnd(0.8, 1.8), rnd(0.5, 1.2), 0.82, 0.86, 0.93, 0.34, 0, 2.2, 2.2); } }
function iceFx(at) { const B = boss, p = at && at.isVector3 ? at : fwdOf(B.yaw, new V3()).multiplyScalar(3.0 * B.grow).add(B.pos); p.y = 0; snowBurst(p, 26, 5); sparks(tmp2.copy(p).setY(0.15), 24, [1.5, 1.9, 2.6], 7); shake(0.4, p); sfx.boom(0.5); sfx.smp(['stones_01', 'stones_02', 'stones_03'], 0.6, 1.5); }
function hHowl(vol = 1, pitch = 1) { sfx.roar(0.45 * vol, 2.4, 1.5 * pitch); sfx.smp(['creature_roar_01', 'creature_roar_02'], 0.8 * vol, 1.3 * pitch); }
function hSetWeapon(mode) { const B = boss, h = B.h, W = B.A.sword; W.set(mode); B.A.swing = mode === 'axe' ? B.A.swingAxe : B.A.swingSpear; h.parts.slung.visible = !h.drawn; }
function hOffhand(on) { // while he throws, the spear waits in his left hand
  const B = boss, h = B.h, W = B.A.sword, sp = W.spear.group; if (W.mode !== 'spear') on = false;
  if (!h.lh) { const g = W.group; h.lh = new THREE.Group(); B.A.bones.LeftHand.add(h.lh); h.lh.position.set(-g.position.x, g.position.y, g.position.z); h.lh.quaternion.set(g.quaternion.x, -g.quaternion.y, -g.quaternion.z, g.quaternion.w); }
  h.lh.scale.copy(W.group.scale); if (on && sp.parent !== h.lh) h.lh.add(sp); else if (!on && sp.parent !== W.group) W.group.add(sp); h.off = on;
}
function hInit() { // once: the things that are his but were not made with his clothes
  const B = boss, h = B.h; if (h.ready) return; h.ready = true; h.shots = []; h.props = []; h.ghosts = []; h.spikes = []; h.waves = []; h.lines = []; h.orbs = []; h.lances = []; packInit(); world.onBreak = hHoleOpens; h.pv = new V3(); h.pp = player.pos.clone(); h.howlCd = 0; h.gap = 0; h.frost = 0; h.stormT = 0; h.low = 0; h.wet = 0; h.javT = 0;
  h.jh = makeSpear(h.parts.M, 1.7, 0.85).group; h.jh.visible = false; B.A.sword.group.add(h.jh);
  h.col = { lock: h.parts.F.lock.color.clone(), mat: h.parts.F.mat.color.clone(), matD: h.parts.F.matD.color.clone() };
  try { // everything he will conjure later is built and compiled now, so that the first time it appears the game does not catch its breath
    const gs = [ghostGet(1.7), ghostGet(1.7), ghostGet(1.7), ghostGet(3.3)]; for (const g of gs) g.W.fade(0.5); hSpike(0, 0, 1); hLance(0, 0, 1, 0, true); hOrbNew(0, 1, 9, 0); world.scar(0, 0, 1); const cr = crescent(); scene.add(cr); renderer.compile(scene, camera); scene.remove(cr); cr.material.dispose(); cr.geometry.dispose();
    for (const g of gs) { g.on = false; g.W.show(false); } for (const q of h.spikes) { q.on = false; q.m.visible = false; } for (const q of h.lances) { q.on = false; q.m.visible = false; } for (const o of h.orbs) { o.on = false; o.m.visible = false; } world.clearHoles();
  } catch (e) { console.warn(e); }
}
// ---- things thrown: a javelin goes where it was sent and stays there; the axe goes out, hangs, and comes back to his hand
function hThrow(kind, dmg) {
  const B = boss, P = player, h = B.h, from = B.A.bones.RightHand.getWorldPosition(new V3()), sc = B.A.sword.group.getWorldScale(new V3()).x, SPD = kind === 'jav' ? 29 : 21;
  const m = kind === 'jav' ? makeJavelin(h.parts.M) : makeAxe(h.parts.M).group; m.scale.setScalar(sc); if (kind === 'jav') m.scale.set(sc * 2.3, sc * 2.3, sc * 1.2); /* in the air it has to be seen: a heavier shaft than the ones on his back */ m.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(m);
  const dd = Math.hypot(P.pos.x - from.x, P.pos.z - from.z), T = dd / SPD, tg = new V3(P.pos.x + h.pv.x * T * 0.62, kind === 'jav' ? 1.1 : from.y, P.pos.z + h.pv.z * T * 0.62), dir = tg.sub(from).normalize();
  if (kind === 'axe') { dir.y = 0; dir.normalize(); }
  h.shots.push({ kind, m, pos: from.clone(), prev: from.clone(), dir, sp: SPD, dmg, hit: false, t: 0, spin: 0, st: 'out', far: dd + 5.5, len: 1.1 * sc, snd: 0 });
  sfx.whoosh(0.7, 300, 1400, 0.25); sfx.smp(['swing_01', 'swing_02', 'swing_03'], 1, 0.8);
}
function hShotGone(s) { scene.remove(s.m); }
function hShots(dt) {
  const B = boss, P = player, h = B.h;
  for (let i = h.shots.length - 1; i >= 0; i--) { const s = h.shots[i]; s.t += dt;
    if (s.st === 'fall') { s.v.y -= 22 * dt; s.pos.addScaledVector(s.v, dt); s.m.position.copy(s.pos); s.m.rotation.x += 9 * dt; s.m.rotation.z += 6 * dt; if (s.pos.y < 0.08) { s.pos.y = 0.08; s.m.position.y = 0.08; s.m.rotation.set(0, s.m.rotation.y, 0); s.st = 'lie'; s.t = 0; sfx.smp(['metal_01', 'metal_02'], 0.3, 1.5); } continue; }
    if (s.st === 'lie') { if (s.t > 7) { hShotGone(s); h.shots.splice(i, 1); } continue; }
    if (s.st === 'hang') { s.spin += 14 * dt; if (s.t > 0.22) { s.st = 'back'; s.hit = false; s.t = 0; } }
    else { s.prev.copy(s.pos);
      if (s.st === 'back') { const hd = B.A.bones.RightHand.getWorldPosition(tmp2); s.dir.subVectors(hd, s.pos); const L = s.dir.length(); s.dir.multiplyScalar(1 / (L || 1)); s.sp = 25;
        if (L < 1.4 * B.grow || s.t > 3 || !B.alive) { hShotGone(s); h.shots.splice(i, 1); h.axeAir = false; if (B.alive) { hSetWeapon('axe'); sfx.smp(['metal_01', 'metal_03'], 0.5, 0.8); sfx.smp('cloth', 0.5, 1.2); } continue; } }
      s.pos.addScaledVector(s.dir, s.sp * dt);
      if (s.kind === 'axe') { s.spin += 15 * dt; if (s.st === 'out') s.pos.y += (1.35 - s.pos.y) * Math.min(1, 5 * dt); s.snd -= dt; if (s.snd <= 0) { s.snd = 0.2; sfx.whoosh(clamp(0.5 - dist2(s.pos, P.pos) * 0.03, 0.08, 0.5), 180, 520, 0.18); } }
      // does it pass through where you stand?
      if (!s.hit && P.y < 1.2 && P.state !== 'dead') { const ax = s.pos.x - s.prev.x, az = s.pos.z - s.prev.z, k = clamp(((P.pos.x - s.prev.x) * ax + (P.pos.z - s.prev.z) * az) / (ax * ax + az * az + 1e-6), 0, 1), cx = s.prev.x + ax * k, cz = s.prev.z + az * k, cy = s.prev.y + (s.pos.y - s.prev.y) * k;
        if (Math.hypot(P.pos.x - cx, P.pos.z - cz) < (s.kind === 'axe' ? 1.0 : 0.72) && cy > 0.1 && cy < 2.3) { const from = tmp3.copy(s.pos).addScaledVector(s.dir, -3).clone(), pt = new V3(cx, clamp(cy, 0.9, 1.5), cz);
          if (hurtPlayer(s.dmg * PH[B.phase].dmg, from, { point: pt })) { s.hit = true;
            if (s.kind === 'jav') { if (P.state === 'block') { s.st = 'fall'; s.v = new V3(-s.dir.x * 3 + rnd(-2, 2), rnd(4, 6), -s.dir.z * 3 + rnd(-2, 2)); s.pos.copy(pt); continue; } hShotGone(s); h.shots.splice(i, 1); continue; } } } }
      if (s.kind === 'jav') { const r = Math.hypot(s.pos.x, s.pos.z);
        if (s.pos.y <= 0.12 || r > ARENA_R + 2.5) { // home: it stands in the ice (or in the bank beyond it), shivering
          s.pos.y = Math.max(s.pos.y, 0.1); { const pt = Math.max(Math.asin(clamp(-s.dir.y, 0, 1)), rnd(0.5, 0.75)), hl = Math.hypot(s.dir.x, s.dir.z) || 1; s.dir.set(s.dir.x / hl * Math.cos(pt), -Math.sin(pt), s.dir.z / hl * Math.cos(pt)); s.pos.addScaledVector(s.dir, 0.25); } s.m.position.copy(s.pos).addScaledVector(s.dir, -s.len); s.m.lookAt(tmp2.copy(s.m.position).add(s.dir)); s.q0 = s.m.quaternion.clone(); h.stuck.push(s); h.shots.splice(i, 1); s.q = 1; snowBurst(s.pos, 6, 2.2); sparks(tmp2.copy(s.pos).setY(0.12), 10, [1.5, 1.9, 2.6], 4); sfx.smp(['stones_02', 'stones_03'], clamp(0.7 - dist2(s.pos, P.pos) * 0.03, 0.15, 0.7), 1.9); sfx.hit(0.25);
          if (h.stuck.length > 7) hShotGone(h.stuck.shift()); continue; }
        else if (s.t > 2) { hShotGone(s); h.shots.splice(i, 1); continue; } }
      else if (s.st === 'out' && (s.t * s.sp > s.far || Math.hypot(s.pos.x, s.pos.z) > ARENA_R + 1)) { s.st = 'hang'; s.t = 0; } }
    if (s.kind === 'jav') { s.m.position.copy(s.pos).addScaledVector(s.dir, -s.len); s.m.lookAt(tmp2.copy(s.m.position).add(s.dir));
      for (let j = 0; j < 5; j++) { const u = Math.random(), x = s.prev.x + (s.pos.x - s.prev.x) * u, y = s.prev.y + (s.pos.y - s.prev.y) * u, z = s.prev.z + (s.pos.z - s.prev.z) * u; fire.spawn(x, y, z, 0, 0.15, 0, 0.4, 0.1, 1.6, 1.9, 2.3, 0.85, 0, 0); if (j < 3) smoke.spawn(x, y, z, rnd(-0.3, 0.3), rnd(0, 0.4), rnd(-0.3, 0.3), 0.75, 0.34, 0.92, 0.95, 1, 0.45, 0, 0.5, 1.3); } fire.spawn(s.pos.x, s.pos.y, s.pos.z, 0, 0, 0, 0.07, 0.42, 2.2, 2.4, 2.8, 1, 0, 0); } /* seen end-on a spear is a dot: the iron catches the light, and the cold air shows where it has been */ // and it pulls a pale line through the air behind it
    else { s.m.position.copy(s.pos); s.m.quaternion.setFromAxisAngle(tmp3.set(0, 1, 0), Math.atan2(s.dir.x, s.dir.z)).multiply(_q1.setFromAxisAngle(tmp3.set(1, 0, 0), s.spin)).multiply(_q1.setFromAxisAngle(tmp3.set(0, 1, 0), -Math.PI / 2)); }
  }
  for (const s of h.stuck) if (s.q > 0.01) { s.q *= Math.exp(-5 * dt); s.m.quaternion.copy(s.q0).multiply(_q1.setFromAxisAngle(tmp3.set(1, 0, 0), Math.sin(G.time * 55) * 0.045 * s.q)); }
}
function hjavAtk(dt, d, toP) { // the spear goes to his left hand; the right goes back over the shoulder for a javelin, the arm is cocked - sometimes held there - and it comes
  const B = boss, h = B.h, v = B.av, a = B.atk, sw = B.A.swingSpear.OverhandThrow, rel = (sw.wins[0][0] + sw.wins[0][1]) / 2, ph = PH[B.phase], axe = a.def.axe; a.hit = true;
  if (!v.s) { v.s = 1; v.n = a.def.n || 1; v.k = 0; if (!axe) hOffhand(true); }
  if (v.s === 1) { v.s = 2; v.rel = false; v.gl = false; v.hold = v.k === 0 ? (Math.random() < 0.5 ? rnd(0.15, 0.5) : 0) : Math.random() < 0.4 ? rnd(0.3, 0.65) : 0; v.T = v.k === 0 ? a.T + 0.12 : rnd(0.44, 0.6); v.act = play(B.A, 'OverhandThrow', { fade: v.k ? 0.12 : 0.25, speed: 1 }); }
  if (v.s === 2) { const act = v.act, tc = act.time;
    if (tc < rel) { B.yaw = turn(B.yaw, toP, 7 * dt);
      if (!axe && tc > 0.05 && !h.jh.visible) { h.jh.visible = true; const q = h.parts.jav.find(j => j.visible); if (q) q.visible = false; sfx.smp(['cloth', 'chainmail'], 0.4, 1.3); }
      if (v.hold > 0 && tc > rel - 0.17) { v.hold -= dt; act.timeScale = 0.03; B.windup = 1; a.held = true; }
      else { act.timeScale = Math.min(1.25 * ph.speed, rel / v.T); const lead = (rel - tc) / act.timeScale + Math.max(0, v.hold); B.windup = clamp(1 - lead / 0.8, 0, 1); if (!v.gl && lead < 0.4) { v.gl = true; tell(lead); } } }
    else if (!v.rel) { v.rel = true; a.held = false; act.timeScale = 1.1 * ph.speed; if (axe) { hSetWeapon('none'); h.axeAir = true; hThrow('axe', a.def.dmg); } else { h.jh.visible = false; hThrow('jav', a.def.dmg); } v.k++; }
    else { B.windup = 0; if (tc > rel + 0.3 || tc >= sw.dur - 0.05) { if (v.k < v.n) v.s = 1; else if (axe) { v.s = 3; play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.3 }); } else { hOffhand(false); h.javT = 8; return true; } } } }
  else if (v.s === 3) { B.yaw = turn(B.yaw, toP, 3 * dt); if (!h.axeAir) return true; } // empty-handed, waiting for it: this is the moment to go in - and to mind your back
}
// ---- iron left on the ice
function hTrap(p) { const B = boss, h = B.h, t = makeTrap(h.parts.M); t.group.scale.setScalar(1.55); t.group.position.set(p.x, 0.02, p.z); t.group.rotation.y = rnd(0, 6.28); scene.add(t.group); h.traps.push({ g: t.group, jaws: t.jaws, pos: new V3(p.x, 0, p.z), t: 0, shut: -1 }); if (h.traps.length > 3) scene.remove(h.traps.shift().g); sfx.smp(['chain_01', 'metal_02'], 0.6, 1.2); }
function hTraps(dt) { const B = boss, P = player, h = B.h;
  for (let i = h.traps.length - 1; i >= 0; i--) { const t = h.traps[i]; t.t += dt;
    if (t.shut < 0) { if (t.t > 0.8 && P.y < 0.4 && !P.iframe && P.state !== 'dead' && dist2(P.pos, t.pos) < 0.78) { t.shut = 0; sfx.clang(0.7, 1.7); sfx.smp(['metal_01', 'metal_03'], 0.9, 1.4); sparks(tmp2.copy(t.pos).setY(0.4), 20, [3, 2.4, 1.6], 5);
        if (hurtPlayer(11 * PH[B.phase].dmg, t.pos, { unb: true }) && P.state !== 'dead') { setP('hit'); P.stunDur = 1.15; play(P.A, 'Hit_Chest', { fade: 0.05, speed: 0.45 }); ctext('獸　夾', 'bad'); } }
      if (t.t > 45) { scene.remove(t.g); h.traps.splice(i, 1); } }
    else { t.shut += dt; const k = Math.min(1, t.shut / 0.07); t.jaws[0].rotation.x = -1.48 + 1.36 * k; t.jaws[1].rotation.x = 1.48 - 1.36 * k; if (t.shut > 1.6) { scene.remove(t.g); h.traps.splice(i, 1); } } }
}
function htrapAtk(dt, d, toP) { // down on one knee, the jaws pulled open and set; then he goes back from it and waits for you to come to him
  const B = boss, v = B.av; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.T = B.A.actions.Farm_PlantSeed.getClip().duration / 1.5; play(B.A, 'Farm_PlantSeed', { fade: 0.25, speed: 1.5 }); }
  if (!v.put && B.at > v.T * 0.55) { v.put = true; hTrap(fwdOf(B.yaw, new V3()).multiplyScalar(1.3 * B.grow).add(B.pos)); }
  if (B.at > v.T * 0.88) { if (!v.bk) { v.bk = true; play(B.A, 'Walk_Loop', { loop: true, fade: 0.2, speed: -1.6 }); } B.yaw = turn(B.yaw, toP, 4 * dt); bMove(B.yaw + Math.PI, 5.5, dt); if (B.at > v.T * 0.88 + 0.75) return true; }
}
// ---- the spear: reach, and the room it keeps
const hStr = (steps) => function (dt, d, toP) { const v = boss.av; return runString(dt, d, toP, v.steps || (v.steps = steps())); };
const hthrustAtk = hStr(() => [{ clip: 'Sword_Dash', sp: 1.0, wind: 0.5, fade: 0.3, lunge: 9, tail: 0.14 }]);
const hpokeAtk = hStr(() => [{ clip: 'Sword_Dash', sp: 1.0, wind: 0.5, fade: 0.3, lunge: 7, tail: 0.16 }, { clip: 'Sword_Regular_C', sp: 0.95, rt: [0.8, 1.05], fade: 0.22, lunge: 5, tail: 0.16 }]);
const hsweepAtk = hStr(() => [{ clip: 'Sword_Regular_B', sp: 0.9, wind: 0.45, fade: 0.3, lunge: 5, turn: 14, tail: 0.16 }, { clip: 'Sword_Regular_A', sp: 1.0, rt: [0.75, 1.0], fade: 0.22, lunge: 4, tail: 0.16 }]);
const hbackAtk = hStr(() => [{ move: () => fwdOf(boss.yaw + Math.PI, new V3()).multiplyScalar(5.5).add(boss.pos), mt: 0.34 }, { clip: 'Sword_Dash', sp: 1.0, wind: 0.6, rt: [0.7, 0.95], lunge: 18, tail: 0.16 }]);
const hbuttAtk = hStr(() => [{ clip: 'Melee_Hook', fist: true, sp: 1.0, wind: 0.55, fade: 0.25, lunge: 4, tail: 0.12 }, { clip: 'Sword_Attack', sp: 1.0, rt: [0.9, 1.25], fade: 0.22, lunge: 6, tail: 0.26, after: iceFx }]);
// ---- the axe, and what is under the man.  It goes into the ice and has to be got out again before it can be used.
const hchopAtk = hStr(() => [{ clip: 'Sword_Attack', sp: 0.95, wind: 0.5, fade: 0.25, lunge: 7, tail: 0.32, after: iceFx }, { clip: 'Sword_Regular_C', sp: 1.0, rt: [0.95, 1.3], fade: 0.26, lunge: 6, tail: 0.18 }]);
const hcleaveAtk = hStr(() => [{ clip: 'Sword_Regular_C', sp: 0.95, wind: 0.6, fade: 0.25, lunge: 6, turn: 14, tail: 0.18 }, { clip: 'Sword_Regular_B', sp: 1.0, rt: [0.75, 1.0], fade: 0.22, lunge: 5, tail: 0.16 }]);
const hclawAtk = hStr(() => [{ clip: 'Zombie_Scratch', fist: true, sp: 1.05, wind: 0.6, fade: 0.2, lunge: 5, tail: 0.1 }, { clip: 'Melee_Hook', fist: true, sp: 1.0, rt: [0.6, 0.8], fade: 0.18, lunge: 4, tail: 0.12 }, { clip: 'Sword_Regular_A', sp: 1.0, rt: [0.9, 1.2], fade: 0.22, lunge: 5, tail: 0.16 }]);
const hfrenzyAtk = hStr(() => [{ clip: 'Sword_Regular_A', sp: 1.0, wind: 0.5, fade: 0.25, lunge: 6, tail: 0.12 }, { clip: 'Sword_Regular_B', sp: 1.05, rt: [0.65, 0.85], fade: 0.2, lunge: 6, tail: 0.12 }, { clip: 'Sword_Attack', sp: 1.0, rt: [1.0, 1.5], fade: 0.25, lunge: 7, tail: 0.3, after: iceFx }]);
function hpounceAtk(dt, d, toP) { // he goes down on his haunches, and is still; how long he is still is the thing you cannot know
  const B = boss, h = B.h, v = B.av;
  if (!v.go) { if (!v.c) { v.c = 1; v.T = rnd(0.45, 0.95) / (B.phase === 3 ? 1.25 : 1); play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.22 }); sfx.smp(['creature_monster_02', 'creature_monster_03'], 0.7, 0.8); }
    h.low = 1; B.yaw = turn(B.yaw, toP, 6 * dt); B.windup = clamp(B.at / v.T, 0, 1) * 0.5; B.atk.hit = true; if (B.at >= v.T) { v.go = 1; h.low = 0; } return; }
  return runString(dt, d, toP, v.steps || (v.steps = [{ clip: 'Sword_Attack', sp: 0.95, wind: 0.6, fade: 0.15, hop: 2.8, tail: 0.22, after: iceFx }]));
}
function hrushAtk(dt, d, toP) { // low and fast, not at you but round you, and the cut comes from where he ends up
  const B = boss, v = B.av;
  if (!v.go) { if (!v.c) { v.c = 1; v.sg = Math.random() < 0.5 ? 1 : -1; v.T = rnd(0.7, 1.1); play(B.A, 'Crouch_Fwd_Loop', { loop: true, fade: 0.2, speed: 3.0 }); sfx.smp(['creature_monster_02', 'creature_monster_03'], 0.6, 0.9); }
    const k = B.at / v.T; B.yaw = turn(B.yaw, toP + v.sg * 1.05 * (1 - k), 9 * dt); bMove(B.yaw, 10.5, dt); B.atk.hit = true; if (Math.random() < 0.5) snowBurst(B.pos, 2, 2); if (B.at >= v.T || (d < 3.6 && B.at > 0.3)) v.go = 1; return; }
  return runString(dt, d, toP, v.steps || (v.steps = [{ clip: 'Sword_Regular_B', sp: 1.0, wind: 0.7, fade: 0.15, lunge: 7, tail: 0.14 }, { clip: 'Zombie_Scratch', fist: true, sp: 1.05, rt: [0.7, 0.9], fade: 0.2, lunge: 4, tail: 0.14 }]));
}
function hcallAtk(dt, d, toP) { // head back; and from the bank one or two of them leave their places and come
  const B = boss, h = B.h, v = B.av; B.atk.hit = true; B.yaw = turn(B.yaw, toP, 2 * dt);
  if (!v.s) { v.s = 1; play(B.A, 'Sword_Idle', { loop: true, fade: 0.3, speed: 0.5 }); startRoar(1.7); hHowl(0.9); sfx.howl(0.5, 0.8); h.howlCd = 16; }
  if (!v.sp && B.at > 0.7) { v.sp = 1; packSend(B.phase === 3 || Math.random() < 0.45 ? 2 : 1); }
  if (B.at > 1.9) { B.cdBonus = 1.6; return true; } // and he lets them have their turn before he takes his
}
// ---- the white: the storm comes when he calls it, he is gone in it, and it goes when he is done
function hVanishFx() { const B = boss; snowBurst(B.pos, 46, 7, 2.2); for (let i = 0; i < 14 * Q.parts; i++) smoke.spawn(B.pos.x + rnd(-1, 1), rnd(0.5, 3.5), B.pos.z + rnd(-1, 1), rnd(-2, 2), rnd(0, 1.5), rnd(-2, 2), rnd(0.8, 1.5), rnd(1.2, 2.2), 0.85, 0.88, 0.95, 0.4, 0, 0.5, 1.5); sfx.whoosh(0.7, 200, 80, 0.5); }
function hvanishAtk(dt, d, toP) {
  const B = boss, P = player, h = B.h, v = B.av;
  if (!v.s) { v.s = 'gust'; v.n = 0; v.N = 2; h.stormT = 1; sfx.whoosh(0.9, 80, 420, 2.4); startRoar(1.0); hHowl(0.7, 0.9); play(B.A, 'Sword_Idle', { loop: true, fade: 0.3, speed: 0.5 }); }
  if (v.s === 'gust') { B.atk.hit = true; B.yaw = turn(B.yaw, toP, 2 * dt); if (B.at > 1.0) { v.s = 'gone'; v.w = rnd(0.9, 1.3); hVanishFx(); B.hidden = true; B.A.root.visible = false; } return; }
  if (v.s === 'gone') { B.atk.hit = true; v.w -= dt; if (v.w <= 0) { const last = v.n === v.N - 1; placeNear(P.yaw + rnd(0.6, 1.5) * (Math.random() < 0.5 ? 1 : -1), last ? 8 : 9.5); B.hidden = false; B.A.root.visible = true; B.cape.init = false; hVanishFx(); sfx.smp(['creature_monster_02', 'creature_monster_03'], 0.9, 0.75); // always somewhere you can see without turning round
      v.s = 'strike'; v.i = null; v.nc = 0; v.steps = last ? [{ clip: 'Sword_Attack', sp: 0.95, wind: 0.6, fade: 0.1, hop: 2.6, tail: 0.3, after: iceFx }] : [{ clip: 'Sword_Dash', sp: 1.0, wind: 0.55, fade: 0.1, through: true, tail: 0.08 }]; } return; }
  if (runString(dt, d, toP, v.steps) === true) { v.n++; if (v.n >= v.N) { h.stormT = 0; return true; } hVanishFx(); B.hidden = true; B.A.root.visible = false; v.s = 'gone'; v.w = rnd(0.9, 1.3); }
}
// ---- the ice.  It does not open under the axe: it stars, it ticks, it smokes, and a breath later it is water.
function hHoleOpens(q) { const p = tmp2.set(q.x, 0, q.z).clone(); sfx.splash(0.7); sfx.boom(0.6); sfx.smp(['stones_01', 'stones_03'], 0.9, 0.7); shake(0.5, p); snowBurst(p, 30, 5);
  for (let i = 0; i < 50 * Q.parts; i++) { const a = rnd(0, 6.28), r = rnd(0, q.r); fire.spawn(q.x + Math.sin(a) * r, 0.1, q.z + Math.cos(a) * r, Math.sin(a) * rnd(1, 4), rnd(4, 11), Math.cos(a) * rnd(1, 4), rnd(0.5, 1.0), rnd(0.03, 0.07), 0.9, 1.0, 1.2, 0.8, 16, 0.3); } }
function hBreak() {
  const B = boss, P = player, p = fwdOf(B.yaw, new V3()).multiplyScalar(3.1 * B.grow).add(B.pos); p.y = 0; iceFx(p); shake(0.7, p); sfx.iceCrack(0.9); sfx.smp(['stones_01', 'stones_03'], 1, 0.7);
  if (dist2(P.pos, p) < 3.0 && P.y < 1.2) hurtPlayer(15 * PH[B.phase].dmg, p, { unb: true, knock: true });
  const ok = (x, z) => world.holes.length < 4 && Math.hypot(x, z) < ARENA_R - 2.5 && !world.holes.some(q => Math.hypot(q.x - x, q.z - z) < 5.5);
  if (ok(p.x, p.z)) world.breakIce(p.x, p.z, 2.5, 1.9);
  if (ok(P.pos.x, P.pos.z)) world.breakIce(P.pos.x, P.pos.z, 2.3, 2.4); // and the crack runs to where you are standing: you have that long to be somewhere else
}
function hbreakAtk(dt, d, toP) { const v = boss.av; if (!v.w) { v.w = 1; warn(); } return runString(dt, d, toP, v.steps || (v.steps = [{ clip: 'Sword_Attack', sp: 0.78, wind: 0.36, fade: 0.3, lunge: 6, tail: 0.36, after: hBreak }])); }
// spikes of ice: they come up out of the sheet in a tenth of a second, stand, and fall back to pieces
let _spikeGeo = null, _spikeMat = null;
function hSpike(x, z, hgt, life = 0.8, rad = 1) { const h = boss.h;
  if (!_spikeGeo) { _spikeGeo = new THREE.ConeGeometry(0.3, 1, 5, 3).translate(0, 0.5, 0); { const q = _spikeGeo.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); if (y > 0.05 && y < 0.95) { q.setX(i, q.getX(i) * rnd(0.75, 1.35) + rnd(-0.03, 0.03)); q.setZ(i, q.getZ(i) * rnd(0.75, 1.35) + rnd(-0.03, 0.03)); } } _spikeGeo.computeVertexNormals(); } /* a shard, not a party hat */ _spikeMat = new THREE.MeshPhysicalMaterial({ color: 0x5f8aa6, roughness: 0.22, metalness: 0, envMapIntensity: 0.9, clearcoat: 1, clearcoatRoughness: 0.2, emissive: 0x0b2236, emissiveIntensity: 0.5, transparent: true, opacity: 0.86, flatShading: true }); }
  let q = h.spikes.find(o => !o.on); if (!q) { if (h.spikes.length >= 170) return; q = { m: new THREE.Mesh(_spikeGeo, _spikeMat) }; q.m.castShadow = true; scene.add(q.m); h.spikes.push(q); }
  q.on = true; q.t = 0; q.T = life; q.h = hgt; q.m.visible = true; q.m.position.set(x, 0, z); q.m.rotation.set(rnd(-0.28, 0.28), rnd(0, 6.28), rnd(-0.28, 0.28)); q.sx = rad * rnd(0.8, 1.3); q.m.scale.set(q.sx, 0.01, q.sx); }
function hSpikes(dt) { for (const q of boss.h.spikes) if (q.on) { q.t += dt; const up = Math.min(1, q.t / 0.09), dn = clamp((q.t - q.T) / 0.25, 0, 1); q.m.scale.y = Math.max(0.01, q.h * up * (1 + 0.2 * Math.sin(up * 3.14)) * (1 - dn)); if (dn >= 1) { q.on = false; q.m.visible = false; } } }
// ---- the leap that makes the whole lake ring: a wall of broken ice goes out from where he lands.  Through it, or over it.
function hQuake() { const B = boss, p = fwdOf(B.yaw, new V3()).multiplyScalar(2.2 * B.grow).add(B.pos); p.y = 0; iceFx(p); shake(0.8, p); sfx.boom(0.9); sfx.iceCrack(0.7); B.h.waves.push({ x: p.x, z: p.z, r: 1.4, R: 12.5, v: 9.5, next: 1.6, dmg: 15 * PH[B.phase].dmg }); rings.ring(p, 1.4, 12.5, 11.1 / 9.5, [1.3, 1.7, 2.3], 0.7); }
function hquakeAtk(dt, d, toP) {
  const B = boss, h = B.h, v = B.av;
  if (!v.go) { if (!v.c) { v.c = 1; v.T = rnd(0.55, 0.9); play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.22 }); sfx.smp(['creature_monster_02', 'creature_monster_03'], 0.7, 0.7); }
    h.low = 1; B.yaw = turn(B.yaw, toP, 5 * dt); B.windup = clamp(B.at / v.T, 0, 1) * 0.5; B.atk.hit = true; if (B.at >= v.T) { v.go = 1; h.low = 0; } return; }
  return runString(dt, d, toP, v.steps || (v.steps = [{ clip: 'Sword_Attack', sp: 0.8, wind: 0.55, fade: 0.15, hop: 4.4, tail: 0.42, after: hQuake }]));
}
function hWaves(dt) { const P = player, h = boss.h;
  for (let i = h.waves.length - 1; i >= 0; i--) { const w = h.waves[i]; w.r += w.v * dt; const k = 1 - (w.r - 1.4) / (w.R - 1.4);
    while (w.next < w.r) { const n = Math.round(6.283 * w.next / 2.5); for (let j = 0; j < n; j++) { const a = (j + rnd(-0.3, 0.3)) / n * 6.283, x = w.x + Math.sin(a) * w.next, z = w.z + Math.cos(a) * w.next; if (Math.hypot(x, z) < ARENA_R + 1.5) hSpike(x, z, rnd(0.45, 0.95) * (0.5 + 0.5 * k), 0.16, 0.8); } w.next += 1.15; }
    for (let j = 0; j < (4 + w.r) * Q.parts; j++) { const a = rnd(0, 6.283), x = w.x + Math.sin(a) * w.r, z = w.z + Math.cos(a) * w.r; if (w.soul) fire.spawn(x, rnd(0.1, 1.7), z, Math.sin(a) * 2.5, rnd(0.3, 2), Math.cos(a) * 2.5, rnd(0.3, 0.55), rnd(0.06, 0.13), 0.5, 1.1, 2.5, 0.85, 0, 0.5); else smoke.spawn(x, 0.2, z, Math.sin(a) * 3, rnd(1, 3.5), Math.cos(a) * 3, rnd(0.4, 0.8), rnd(0.4, 0.8), 0.85, 0.9, 0.97, 0.3, 0, 1.5, 1.5); }
    const dP = Math.hypot(P.pos.x - w.x, P.pos.z - w.z); if (!w.hit && Math.abs(dP - w.r) < 0.65 && P.y < 0.5 && hurtPlayer(w.dmg, tmp2.set(w.x, 0.6, w.z), {})) { w.hit = true; if (w.soul) useSt(35); }
    if (w.r >= w.R) h.waves.splice(i, 1); } }
// ---- the axe into the ice, and the ice answers along a line: three at first, and then two more through the gaps you ran to
function hSpikeLines(angles) { const B = boss, P = player, p = fwdOf(B.yaw, new V3()).multiplyScalar(2.9 * B.grow).add(B.pos), base = Math.atan2(P.pos.x - p.x, P.pos.z - p.z); sfx.iceCrack(0.8); sfx.smp(['stones_02', 'stones_03'], 0.7, 1.3);
  for (const a of angles) B.h.lines.push({ x: p.x, z: p.z, dx: Math.sin(base + a), dz: Math.cos(base + a), s: 0, S: 19, v: 14, next: 0.9, n: 0, dmg: 13 * PH[B.phase].dmg }); }
function hLines(dt) { const P = player, h = boss.h;
  for (let i = h.lines.length - 1; i >= 0; i--) { const l = h.lines[i]; l.s += l.v * dt;
    while (l.next < l.s) { const o = rnd(-0.22, 0.22), x = l.x + l.dx * l.next + l.dz * o, z = l.z + l.dz * l.next - l.dx * o; if (Math.hypot(x, z) < ARENA_R + 1) { hSpike(x, z, rnd(1.3, 2.3), 0.95, 1.2); snowBurst(tmp2.set(x, 0, z), 3, 2.5); if (l.n++ % 3 === 0) sfx.smp(['stones_01', 'stones_02', 'stones_03'], clamp(0.6 - Math.hypot(P.pos.x - x, P.pos.z - z) * 0.03, 0.15, 0.6), 1.8);
        if (!l.hit && Math.hypot(P.pos.x - x, P.pos.z - z) < 0.95 && P.y < 1.6 && hurtPlayer(l.dmg, tmp2.set(x, 0.8, z), {})) l.hit = true; } l.next += 0.85; }
    if (l.s >= l.S) h.lines.splice(i, 1); } }
function hspikesAtk(dt, d, toP) {
  const B = boss, v = B.av;
  if (!v.done) { if (runString(dt, d, toP, v.steps || (v.steps = [{ clip: 'Sword_Attack', sp: 0.85, wind: 0.5, fade: 0.3, tail: 0.3, after: () => { iceFx(); hSpikeLines([0, -0.42, 0.42]); v.t2 = 1.0; } }])) === true) v.done = 1; return; }
  B.atk.hit = true; B.trailOn = false; B.yaw = turn(B.yaw, toP, 1.5 * dt); v.t2 -= dt;
  if (!v.second && v.t2 <= 0) { v.second = 1; v.end = 0.8; shake(0.4, B.pos); hSpikeLines([-0.21, 0.21]); }
  if (v.second) { v.end -= dt; if (v.end <= 0) return true; }
}
// ---- he fills his chest, and what comes out of him is the winter.  Close under his chin, or behind him, it does not reach.
function hbreathAtk(dt, d, toP) {
  const B = boss, P = player, v = B.av, IN = 1.1, OUT = 1.7, L = 11.5, HA = 0.36; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.tick = 0; play(B.A, 'Sword_Idle', { loop: true, fade: 0.3, speed: 0.4 }); sfx.whoosh(0.7, 520, 130, IN); sfx.smp(['creature_monster_01', 'creature_monster_04'], 0.7, 0.6); }
  const head = B.A.bones.Head.getWorldPosition(new V3());
  if (B.at < IN) { B.yaw = turn(B.yaw, toP, 5 * dt); B.windup = B.at / IN; // the air and the snow go into him
    for (let i = 0; i < 3 * Q.parts; i++) { const a = B.yaw + rnd(-0.9, 0.9), r = rnd(3, 7); smoke.spawn(head.x + Math.sin(a) * r, head.y + rnd(-1.6, 0.4), head.z + Math.cos(a) * r, -Math.sin(a) * r * 2.3, rnd(-0.2, 0.6), -Math.cos(a) * r * 2.3, 0.42, rnd(0.2, 0.4), 0.85, 0.92, 1, 0.3, 0, 0, -0.5); } return; }
  if (!v.out) { v.out = 1; startRoar(OUT); hHowl(0.9, 0.7); sfx.fire(0.7, OUT); sfx.whoosh(0.8, 200, 900, OUT); }
  if (B.at > IN + OUT) { B.windup = 0; return B.at > IN + OUT + 0.6 ? true : undefined; }
  B.yaw = turn(B.yaw, toP, 0.8 * dt); B.windup = 1; const f = fwdOf(B.yaw, new V3());
  for (let i = 0; i < 9 * Q.parts; i++) { const a = B.yaw + rnd(-HA, HA) * 0.9, sp = rnd(13, 19), mist = i % 3 > 0; (mist ? smoke : fire).spawn(head.x + f.x * 0.6, head.y - 0.15, head.z + f.z * 0.6, Math.sin(a) * sp, -sp * head.y / rnd(6.5, 11), Math.cos(a) * sp, rnd(0.45, 0.7), mist ? rnd(0.5, 1.0) : rnd(0.05, 0.1), mist ? 0.82 : 0.6, mist ? 0.9 : 1.1, mist ? 1 : 2.2, mist ? 0.3 : 0.9, 0, 0.6, mist ? 2.4 : 0); }
  if (Math.random() < 0.3) { const r = rnd(4, L), a = B.yaw + rnd(-HA, HA); hSpike(B.pos.x + Math.sin(a) * r, B.pos.z + Math.cos(a) * r, rnd(0.25, 0.55), 1.4, 0.6); } // and where it has passed the ice stands up in rime
  v.tick -= dt; if (v.tick <= 0 && d > 2.0 && d < L && Math.abs(angDiff(B.yaw, toP)) < HA + 0.05 && P.y < 2) { v.tick = 0.3; if (hurtPlayer(B.atk.def.dmg * PH[B.phase].dmg, head, {})) useSt(30); }
}
// ---- the ones that are dead.  They are the same animals with the light coming through them, and they run straight.
function ghostGet(size) { const h = boss.h; let g = h.ghosts.find(x => !x.on && x.size === size); if (!g) { g = { W: new Wolf(scene, assets.hunt.wolf, size, true), size }; h.ghosts.push(g); } g.on = true; g.a = 0; g.t = 0; g.hit = false; g.bit = 0; g.W.show(true); g.W.fade(0); g.W.pos.y = 0; g.W.pitch = 0; return g; }
function ghostMist(p, n, s = 1) { for (let i = 0; i < n * Q.parts; i++) fire.spawn(p.x + rnd(-0.6, 0.6) * s, p.y + rnd(0.1, 1.2) * s, p.z + rnd(-0.6, 0.6) * s, rnd(-0.8, 0.8), rnd(0.3, 1.8), rnd(-0.8, 0.8), rnd(0.4, 0.9), rnd(0.05, 0.12) * Math.sqrt(s), 0.5, 1.0, 2.2, 0.8, 0, 0.5); }
function hspiritAtk(dt, d, toP) { // down on his haunches, his face to the ice, and he calls the ones that cannot come any other way
  const B = boss, v = B.av; B.atk.hit = true; B.yaw = turn(B.yaw, toP, 2.5 * dt);
  if (!v.s) { v.s = 1; const n = B.phase === 3 ? 3 : 2, gap = B.phase === 3 ? 0.62 : 0.78; play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.3 }); startRoar(1.5); hHowl(0.8, 1.25); sfx.howl(0.45, 1.4); sfx.smp(['spell_01', 'spell_02'], 0.6, 0.7);
    const f = fwdOf(B.yaw, new V3()), off = [[-4.8, 0.6], [4.8, 0.6], [0, -3.4]], order = [0, 1, 2].slice(0, n).sort(() => Math.random() - 0.5);
    for (let i = 0; i < n; i++) { const g = ghostGet(1.7); g.mode = 'runner'; g.st = 'form'; g.go = 1.3 + order[i] * gap; g.W.pos.set(B.pos.x + f.z * off[i][0] + f.x * off[i][1], 0, B.pos.z - f.x * off[i][0] + f.z * off[i][1]); g.W.yaw = B.yaw; g.W.play('idle_loop'); g.dmg = B.atk.def.dmg * PH[B.phase].dmg; ghostMist(g.W.pos, 20, 1.5); }
    v.T = 1.3 + (n - 1) * gap + 0.45; }
  if (B.at > v.T) return true;
}
function hgreatAtk(dt, d, toP) { // the first wolf he ever killed.  It stands up behind him as big as he is, and it comes down where you are
  const B = boss, v = B.av; B.atk.hit = true; B.yaw = turn(B.yaw, toP, 2 * dt);
  if (!v.s) { v.s = 1; warn(); play(B.A, 'Sword_Idle', { loop: true, fade: 0.3, speed: 0.45 }); startRoar(1.9); hHowl(1, 0.75); sfx.howl(0.6, 0.6); sfx.smp(['spell_01', 'spell_02'], 0.7, 0.5);
    const g = ghostGet(3.3), f = fwdOf(B.yaw, new V3()), sd = Math.random() < 0.5 ? 1 : -1; g.mode = 'great'; g.st = 'form'; g.W.pos.set(B.pos.x - f.x * 2.2 + f.z * 2.6 * sd, 0, B.pos.z - f.z * 2.2 - f.x * 2.6 * sd); g.W.yaw = B.yaw; g.W.play('idle_loop'); g.dmg = B.atk.def.dmg * PH[B.phase].dmg; ghostMist(g.W.pos, 40, 3); }
  if (B.at > 3.0) return true;
}
function hGhosts(dt) { const B = boss, P = player, h = B.h;
  for (const g of h.ghosts) { if (!g.on) continue; const W = g.W, p = W.pos, dx = P.pos.x - p.x, dz = P.pos.z - p.z, dW = Math.hypot(dx, dz), toP = Math.atan2(dx, dz); g.t += dt;
    if (g.st === 'fade') { g.a = Math.max(0, g.a - dt * 2.6); if (g.a <= 0) { g.on = false; W.show(false); } }
    else if (g.mode === 'runner') {
      if (g.st === 'form') { g.a = Math.min(0.5, g.a + dt * 1.2); W.yaw = turn(W.yaw, toP, 6 * dt); if (Math.random() < 0.3) ghostMist(p, 1, 1.2); if (g.t > g.go - 0.32) { g.st = 'set'; sfx.smp(['creature_monster_02', 'creature_monster_03'], 0.6, 2.2); ghostMist(p, 14, 1.5); } }
      else if (g.st === 'set') { g.a = Math.min(1, g.a + dt * 2.5); W.yaw = turn(W.yaw, Math.atan2(dx + h.pv.x * 0.2, dz + h.pv.z * 0.2), 12 * dt); p.x -= Math.sin(W.yaw) * 1.2 * dt; p.z -= Math.cos(W.yaw) * 1.2 * dt; // it sinks back and brightens: this is the warning
        if (g.t > g.go) { g.st = 'run'; g.run = 0; W.play('run_loop', { speed: 1.9 }); sfx.whoosh(0.5, 300, 1400, 0.5); } }
      else if (g.st === 'run') { const sp = 19; p.x += Math.sin(W.yaw) * sp * dt; p.z += Math.cos(W.yaw) * sp * dt; g.run += sp * dt; ghostMist(p, 2, 1.3);
        if (!g.hit && dW < 1.45 && P.y < 1.4 && hurtPlayer(g.dmg, tmp2.copy(p).setY(1), {})) g.hit = true;
        if (g.run > 30 || Math.hypot(p.x, p.z) > ARENA_R + 6) { g.st = 'fade'; g.t = 0; } } }
    else if (g.mode === 'great') {
      if (g.st === 'form') { g.a = Math.min(0.62, g.a + dt * 0.75); W.yaw = turn(W.yaw, toP, 3 * dt); if (Math.random() < 0.5) ghostMist(p, 2, 3);
        if (g.t > 1.15) { g.st = 'run'; g.t = 0; g.to = P.pos.clone().setY(0); const r = Math.hypot(g.to.x, g.to.z); if (r > ARENA_R) g.to.multiplyScalar(ARENA_R / r); g.runL = Math.max(0, Math.hypot(g.to.x - p.x, g.to.z - p.z) - 7.5); g.run = 0; g.sp = 3; W.play('run_loop', { speed: 0.9, fade: 0.25 }); sfx.smp(['creature_roar_02', 'creature_roar_03'], 0.8, 1.5); } }
      else if (g.st === 'run') { g.sp = Math.min(15, g.sp + 34 * dt); g.a = Math.min(0.85, g.a + dt); W.yaw = turn(W.yaw, Math.atan2(g.to.x - p.x, g.to.z - p.z), 7 * dt); p.x += Math.sin(W.yaw) * g.sp * dt; p.z += Math.cos(W.yaw) * g.sp * dt; g.run += g.sp * dt; if (W.cur) W.cur.timeScale = 0.7 + g.sp / 15 * 0.8; ghostMist(p, 2, 3); // two or three strides to get its legs under it
        if (g.run >= g.runL && g.t > 0.3) { g.st = 'leap'; g.t = 0; g.from = p.clone(); g.D = Math.hypot(g.to.x - p.x, g.to.z - p.z); g.T = clamp(g.D / 12.5, 0.5, 0.82); g.H = clamp(1.0 + g.D * 0.24, 1.4, 3.0); W.yaw = Math.atan2(g.to.x - p.x, g.to.z - p.z); if (W.cur) W.cur.timeScale = 0.42; sfx.whoosh(0.8, 120, 700, 0.9); } }
      else if (g.st === 'leap') { const k = Math.min(1, g.t / g.T); g.a = 0.85 + 0.15 * k; p.lerpVectors(g.from, g.to, k); p.y = Math.sin(k * Math.PI) * g.H; W.pitch = -Math.atan2(Math.cos(k * Math.PI) * Math.PI * g.H, g.D) * 0.95; ghostMist(p, 3, 3); // off its hind legs, stretched out in the air, and down on its forefeet
        if (!g.bit && k > 0.62) { g.bit = 1; W.play('bite', { loop: false, restart: true, speed: 1.3, fade: 0.14 }); }
        if (k >= 1) { p.y = 0; W.pitch = 0; g.bit = 0; g.st = 'fade'; g.t = 0; const c = g.to; iceFx(c.clone()); shake(0.9, c); sfx.boom(1); sfx.iceCrack(0.8); snowBurst(c, 50, 9, 1.6); rings.ring(c, 0.5, 4.2, 0.45, [1.2, 1.7, 2.6], 0.9); ghostMist(c, 80, 4); // it comes down, and where it comes down the lake stands up in knives
          for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + rnd(-0.2, 0.2), r = i % 2 ? rnd(2.6, 3.4) : rnd(1.2, 2.0); hSpike(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, rnd(1.4, 2.6), 1.1, 1.3); }
          if (Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < 3.7 && P.y < 1.6) hurtPlayer(g.dmg, c, { unb: true, knock: true }); } } }
    W.fade(g.a * (0.85 + 0.15 * Math.sin(G.time * 17 + g.size))); W.update(dt); } }
// ---- the pack.  They keep to the bank, all round the lake: they sit, they walk their bit of it, now and then one of them sings and another answers.
// They do not come onto the ice unless he calls them; one or two come, straight at you, once, and go back to their places.
function packInit() { const h = boss.h; if (h.pack) return; h.pack = []; const n = G.touch ? 5 : 8;
  for (let i = 0; i < n; i++) { const a0 = -2.35 + 4.7 * (i + 0.5) / n + rnd(-0.1, 0.1); h.pack.push({ W: new Wolf(scene, assets.hunt.wolf, rnd(0.98, 1.16)), a0, a: a0, r: rnd(21.9, 23.8), need: i % 3 === 1 ? 1 : i % 3 === 0 ? 2 : 3, dir: Math.random() < 0.5 ? 1 : -1 }); } packReset(); }
function packReset() { const h = boss.h; for (const w of h.pack) { w.a = w.a0; w.t = rnd(0, 4); w.T = rnd(3, 8); w.pace = Math.random() < 0.4; w.hw = rnd(5, 26); w.sub = ''; w.fast = 0; w.sang = 0; w.hwT = 0; const W = w.W, p = W.pos; p.set(Math.sin(w.a) * w.r, 0, Math.cos(w.a) * w.r); p.y = shoreH(p.x, p.z); W.yaw = w.a + Math.PI; W.howl = 0; if (w.need === 1) { w.st = 'post'; W.show(true); W.play('idle_loop'); } else { w.st = 'hide'; W.show(false); } } }
function packHowl(t0, t1) { for (const w of boss.h.pack) if (w.st === 'post') w.hw = rnd(t0, t1); }
function packSend(n) { const B = boss, P = player, h = B.h, toB = Math.atan2(B.pos.x - P.pos.x, B.pos.z - P.pos.z); // only ones you can see coming without turning your back on him
  const c = h.pack.filter(w => w.st === 'post' || w.st === 'howl').map(w => ({ w, k: angDiff(toB, Math.atan2(w.W.pos.x - P.pos.x, w.W.pos.z - P.pos.z)) })).filter(o => Math.abs(o.k) > 0.2 && Math.abs(o.k) < 1.5).sort((a, b) => Math.abs(a.k) - Math.abs(b.k));
  const pick = []; if (c.length) pick.push(c[0]); if (n > 1) { const o = c.find(q => q !== c[0] && Math.sign(q.k) !== Math.sign(c[0].k)) || c[1]; if (o) pick.push(o); }
  let delay = 0.25; for (const o of pick) { const w = o.w; w.st = 'hunt'; w.sub = 'wait'; w.t = 0; w.delay = delay; delay += rnd(1.6, 2.0); w.hitP = false; } }
function packYelp(w, from) { const p = w.W.pos; if (w.st !== 'hunt') return; tmp3.set(p.x - from.x, 0, p.z - from.z).normalize(); blood(tmp2.copy(p).setY(0.8).clone(), 14, tmp3); sfx.hit(0.6); sfx.smp(['creature_hurt_01', 'creature_hurt_02'], 0.6, 1.7); G.hitstop = Math.max(G.hitstop, 0.05); p.y = 0; w.st = 'come'; w.t = 0; w.W.yaw = Math.atan2(tmp3.x, tmp3.z); } // cut, it has had enough: back to the bank
function packTick(dt) {
  const B = boss, P = player, h = B.h, quiet = !!G.cine || B.state === 'sleep' || B.state === 'intro' || !B.alive;
  for (const w of h.pack) { if (w.st === 'gone') continue; const W = w.W, p = W.pos; w.t += dt;
    const go = (yaw, sp, tk = 6) => { W.yaw = turn(W.yaw, yaw, tk * dt); p.x += Math.sin(W.yaw) * sp * dt; p.z += Math.cos(W.yaw) * sp * dt; p.y = Math.hypot(p.x, p.z) > 19.8 ? shoreH(p.x, p.z) : 0; }, px = Math.sin(w.a) * w.r, pz = Math.cos(w.a) * w.r;
    if (w.st === 'intro') continue;
    if (w.st === 'hide') { if (B.alive && (B.phase >= w.need || (B.state === 'trans' && B.transTo >= w.need))) { w.st = 'come'; W.show(true); w.a = w.a0; p.set(Math.sin(w.a0) * (w.r + 11), 0, Math.cos(w.a0) * (w.r + 11)); W.yaw = w.a0 + Math.PI; } else continue; }
    let up = 0;
    if (w.st !== 'hunt') W.pitch = 0;
    if (w.st === 'come') { const dx = px - p.x, dz = pz - p.z, dd = Math.hypot(dx, dz), far = dd > 4.5; go(Math.atan2(dx, dz), far ? 8.5 : 2.6, 5); W.play(far ? 'run_loop' : 'walk_loop', { speed: far ? 1.2 : 1.05 }); if (dd < 0.5) { w.st = 'post'; w.t = 0; w.T = rnd(3, 8); w.pace = false; } }
    else if (w.st === 'post') {
      if (w.pace) { const ta = w.a0 + w.dir * 0.17, da = Math.sign(ta - w.a) * (1.15 / w.r) * dt; w.a += da; const nx = Math.sin(w.a) * w.r, nz = Math.cos(w.a) * w.r; W.yaw = turn(W.yaw, Math.atan2(nx - p.x, nz - p.z), 4 * dt); p.set(nx, shoreH(nx, nz), nz); W.play('walk_loop', { speed: 0.95 }); if (Math.abs(ta - w.a) < 0.012) w.dir *= -1; }
      else { W.yaw = turn(W.yaw, Math.atan2(P.pos.x - p.x, P.pos.z - p.z), 2 * dt); W.play('idle_loop'); } // they watch
      if (w.t > w.T) { w.t = 0; w.T = rnd(4, 9); w.pace = !w.pace; }
      if (!quiet) w.hw -= dt; if (w.hw <= 0) { w.st = 'howl'; w.t = 0; w.hw = rnd(16, 38); W.play('idle_loop'); sfx.howl(clamp(0.5 - Math.hypot(P.pos.x - p.x, P.pos.z - p.z) * 0.011, 0.1, 0.4), rnd(0.85, 1.25)); if (Math.random() < 0.6) { const o = h.pack[Math.random() * h.pack.length | 0]; if (o.st === 'post') o.hw = Math.min(o.hw, rnd(1.0, 2.2)); } } }
    else if (w.st === 'howl') { up = ease(w.t / 0.5) * ease((2.8 - w.t) / 0.6); if (w.t > 2.8) { w.st = 'post'; w.t = 0; w.T = rnd(2, 6); } }
    else if (w.st === 'hunt') { const dx = P.pos.x - p.x, dz = P.pos.z - p.z, dW = Math.hypot(dx, dz), toP = Math.atan2(dx, dz);
      if (!B.alive || P.state === 'dead' || G.cine) { w.st = 'come'; p.y = 0; }
      else if (w.sub === 'wait') { W.yaw = turn(W.yaw, toP, 5 * dt); W.play('idle_loop'); if (w.t > w.delay) { w.sub = 'run'; w.t = 0; sfx.smp(['creature_monster_02', 'creature_monster_03'], clamp(1 - dW * 0.03, 0.3, 0.8), 1.7); } }
      else if (w.sub === 'run') { go(toP, 10.5, 5); W.play('run_loop', { speed: 1.35 }); if (Math.random() < 0.5 && p.y === 0) snowBurst(p, 1, 1.5);
        if (dW < 6.2) { w.sub = 'lunge'; w.t = 0; w.go = 0; w.L = dW + 3.4; w.bit = 0; W.play('run_loop', { speed: 1.7 }); sfx.smp(['creature_monster_02', 'creature_monster_03'], 0.7, 2.0); } }
      else if (w.sub === 'lunge') { const sp = 14.5; p.x += Math.sin(W.yaw) * sp * dt; p.z += Math.cos(W.yaw) * sp * dt; w.go += sp * dt; { const kk = clamp(w.go / w.L, 0, 1); p.y = Math.sin(kk * Math.PI) * 0.8; W.pitch = -Math.atan2(Math.cos(kk * Math.PI) * Math.PI * 0.8, w.L) * 1.1; if (!w.bit && dW < 2.6) { w.bit = 1; W.play('bite', { loop: false, restart: true, speed: 1.5, fade: 0.12 }); } } if (Math.random() < 0.5) snowBurst(p, 1, 1.5);
        if (!w.hitP && dW < 1.35 && P.y < 1.0) { const par = G.stat.parry; if (hurtPlayer(10 * PH[B.phase].dmg, tmp2.copy(p).setY(0.9), {})) { w.hitP = true; if (G.stat.parry > par) packYelp(w, P.pos); } }
        if (w.st === 'hunt' && w.go >= w.L) { w.st = 'come'; w.t = 0; p.y = 0; } } }
    else if (w.st === 'mourn') { W.yaw = turn(W.yaw, Math.atan2(B.pos.x - p.x, B.pos.z - p.z), 3 * dt); W.play('idle_loop'); if (!w.hd && w.t > w.hT) { w.hd = 1; sfx.howl(clamp(0.5 - Math.hypot(P.pos.x - p.x, P.pos.z - p.z) * 0.011, 0.1, 0.4), rnd(0.7, 1.0)); } if (w.hd) up = ease((w.t - w.hT) / 0.5) * ease((w.hT + 2.8 - w.t) / 0.6); if (w.t > w.T) { w.st = 'leave'; w.t = 0; } }
    else if (w.st === 'leave') { go(Math.atan2(p.x, p.z), w.fast ? 9.5 : 2.4, 3); W.play(w.fast ? 'run_loop' : 'walk_loop', { speed: w.fast ? 1.3 : 1.0 }); if (Math.hypot(p.x, p.z) > w.r + 13) { w.st = 'gone'; W.show(false); } } // one by one they turn and go back into the trees
    W.howl += (up - W.howl) * Math.min(1, 10 * dt); W.update(dt); } }
function hBladeVsWolves() { const P = player, h = boss.h; if (!h.pack) return; const a = P.atk, set = a.wh || (a.wh = new Set());
  for (const w of h.pack) if (w.st === 'hunt' && w.sub !== 'wait' && !set.has(w)) { const pt = bladeTouch(P.A, { pos: w.W.pos }, 1.0, 1.5) || (dist2(P.pos, w.W.pos) < 1.9 && Math.abs(angDiff(P.yaw, Math.atan2(w.W.pos.x - P.pos.x, w.W.pos.z - P.pos.z))) < 1.0 ? w.W.pos : null); if (pt) { set.add(w); packYelp(w, P.pos); } } }
// ---- how he carries himself between blows
function huntIdle(dt, d, toP, ph) {
  const B = boss, P = player, h = B.h, feral = B.phase >= 2;
  if (h.axeAir) { bLoco('Crouch_Idle_Loop', 1); return; }
  B.reactCd = (B.reactCd || 0) - dt; B.farT = d > 14 ? (B.farT || 0) + dt : 0;
  if (B.reactCd <= 0) { const behind = Math.abs(angDiff(B.yaw, toP)) > 2.0;
    if (P.state === 'drink' && P.t < 0.5 && d < 22) { B.reactCd = 5; startBossAtk(d > 7 ? (feral ? BATK.haxe : BATK.hjav) : feral ? BATK.hclaw : BATK.hthrust); return; } // a drink is an invitation
    if (behind && d < 5) { B.reactCd = 3; startBossAtk(feral ? BATK.hcleave : BATK.hsweep); return; }
    if (B.farT > 2.4) { B.reactCd = 4; B.farT = 0; startBossAtk(feral ? (Math.random() < 0.5 ? BATK.hpounce : BATK.haxe) : Math.random() < 0.5 ? BATK.hjav3 : BATK.hjav); return; } } // distance is his, not yours
  if (B.cd <= 0) { const a = pickAtk(d); if (a) { startBossAtk(a); return; } }
  let stepping = false;
  if (!feral) { // the spear's length is the distance he likes: he closes if you leave, gives ground if you crowd him
    if (d > 6.6 || (B.loco === 'Walk_Loop' && !h.bk && d > 5.6)) { h.bk = false; bMove(B.yaw, ph.walk, dt); bLoco('Walk_Loop', ph.walk / 3.3); stepping = true; }
    else if (d < 3.0 || (h.bk && d < 4.2)) { if (!h.bk) { h.bk = true; B.loco = null; B.locoT = 0; } bMove(B.yaw + Math.PI, ph.walk * 0.85, dt); if (B.loco !== 'Walk_Loop') { B.loco = 'Walk_Loop'; B.locoT = 0.5; play(B.A, 'Walk_Loop', { loop: true, fade: 0.35, speed: -ph.walk * 0.85 / 3.3 }); } stepping = true; }
    else { h.bk = false; bLoco('Sword_Idle', 0.7); } }
  else { if (d > (B.loco === 'Crouch_Fwd_Loop' ? 3.4 : 4.4)) { bMove(B.yaw, ph.walk, dt); bLoco('Crouch_Fwd_Loop', ph.walk / 1.9); stepping = true; } else bLoco('Zombie_Idle_Loop', 1); }
  if (stepping) { B.stepT -= dt; if (B.stepT <= 0) { B.stepT = feral ? 0.4 : 0.6; sfx.step(clamp(0.45 - d * 0.02, 0.08, 0.45)); if (Math.random() < 0.6) snowBurst(B.pos, 2, 1.2); } }
}
// ---- every frame: what flies, what lies, what circles; the stoop he fights in; the rime on him; the storm
function huntTick(dt) {
  const B = boss, P = player, h = B.h; hInit();
  if (dt > 0) { tmp.subVectors(P.pos, h.pp).multiplyScalar(1 / dt); tmp.y = 0; if (tmp.lengthSq() < 400) h.pv.lerp(tmp, Math.min(1, 6 * dt)); h.pp.copy(P.pos); }
  const throwing = B.state === 'atk' && B.atk && B.atk.def.custom === hjavAtk;
  if (!throwing) { if (h.off) hOffhand(false); if (h.jh.visible) h.jh.visible = false; }
  if (h.lh && h.off) { h.lh.scale.copy(B.A.sword.group.scale); B.A.bones.LeftHand.getWorldQuaternion(_q2); h.lh.quaternion.copy(_q2).invert().multiply(_q1.setFromUnitVectors(tmp3.set(0, 1, 0), tmp2.set(Math.sin(B.yaw) * 0.16, 1, Math.cos(B.yaw) * 0.16).normalize())); }
  if (h.javT > 0) { h.javT -= dt; if (h.javT <= 0) for (const j of h.parts.jav) j.visible = true; }
  h.howlCd -= dt; hShots(dt); hTraps(dt); packTick(dt); hGhosts(dt); hSpikes(dt); hWaves(dt); hLines(dt); hOrbs(dt); hLances(dt); hCage(dt); hAura(dt);
  for (const q of world.holes) if (!q.isOpen && Math.random() < dt * 2.4) { sfx.iceCrack(clamp(0.5 - dist2(P.pos, q) * 0.02, 0.12, 0.45)); const a = rnd(0, 6.28), r = rnd(0, q.r); snowBurst(tmp2.set(q.x + Math.sin(a) * r, 0, q.z + Math.cos(a) * r), 3, 1.6); } // ice that is going: it ticks and smokes before it gives
  { const vn = B.alive && B.state === 'atk' && B.atk && B.atk.def.custom === hvanishAtk, tr = B.state === 'trans' && B.transTo === 3; if (!vn && !tr) h.stormT = 0; }
  if (!(B.state === 'atk' && B.atk && (B.atk.def.custom === hpounceAtk || B.atk.def.custom === hquakeAtk || B.atk.def.custom === hcageAtk))) h.low = 0;
  const hun = !B.alive || B.state === 'stun' || B.state === 'down' ? 0 : B.state === 'trans' ? (B.transTo === 2 ? (h.bow || 0) * 0.5 + (B.t > 12.6 ? 0.15 : 0) : 0.15) : B.phase >= 2 ? 0.15 + h.low * 0.5 : h.low * 0.6;
  B.hunch = (B.hunch || 0) + (hun - (B.hunch || 0)) * (1 - Math.exp(-6 * dt));
  { const up = B.alive && B.phase >= 2 && (B.state === 'idle' || B.state === 'atk') && !B.hidden ? 1 : 0; h.eye = (h.eye || 0) + (up - (h.eye || 0)) * (1 - Math.exp(-5 * dt)); if (h.eye > 0.01) { const ax = tmp3.set(1, 0, 0); B.A.bones.Neck.quaternion.multiply(_q1.setFromAxisAngle(ax, -0.24 * h.eye)); B.A.bones.Head.quaternion.multiply(_q1.setFromAxisAngle(ax, -0.3 * h.eye)); } } // bent low, but his eyes stay on you
  { const f = h.frost, F = h.parts.F, w = tmp3.set(0.86, 0.9, 0.96); F.lock.color.copy(h.col.lock).lerp(_hc.setRGB(w.x * 1.5, w.y * 1.5, w.z * 1.5), f * 0.6); F.mat.color.copy(h.col.mat).lerp(_hc.setRGB(1.5, 1.6, 1.75), f * 0.55); F.matD.color.copy(h.col.matD).lerp(_hc.setRGB(1.5, 1.6, 1.75), f * 0.55);
    const ft = B.alive && (B.phase === 3 || (B.state === 'trans' && B.transTo === 3 && B.t > 2)) ? 1 : 0; h.frost += (ft - h.frost) * (1 - Math.exp(-0.5 * dt)); }
  world.storm += (h.stormT - world.storm) * (1 - Math.exp(-(h.stormT > world.storm ? 2.4 : 0.9) * dt)); // the white comes in fast and goes out slower, and it never stays
  if (B.phase === 3 && B.alive && !B.hidden && Math.random() < 0.5 * Q.parts) { const b = B.A.bones[['Spine2', 'Head', 'LeftArm', 'RightArm'][Math.random() * 4 | 0]].getWorldPosition(tmp2); smoke.spawn(b.x + rnd(-0.3, 0.3), b.y + rnd(-0.2, 0.4), b.z + rnd(-0.3, 0.3), world.wind.x * 2.5, rnd(0.1, 0.6), world.wind.z * 2.5, rnd(0.6, 1.2), rnd(0.3, 0.6), 0.85, 0.9, 0.98, 0.22, 0, 0.3, 1.6); } // the storm tears the breath and the rime off him
  { const hl = world.inHole(P.pos.x, P.pos.z); h.wet -= dt; if (hl && P.y < 0.5 && !P.iframe && P.state !== 'dead' && h.wet <= 0) { h.wet = 0.8; P.hp -= 21; useSt(45); ctext('冰　水', 'bad'); sfx.splash(0.5); for (let i = 0; i < 16; i++) fire.spawn(P.pos.x + rnd(-0.4, 0.4), 0.1, P.pos.z + rnd(-0.4, 0.4), rnd(-1.5, 1.5), rnd(2, 5), rnd(-1.5, 1.5), rnd(0.4, 0.8), rnd(0.03, 0.06), 0.9, 1, 1.2, 0.8, 14, 0.3); if (P.hp <= 0) killPlayer(); } }
}
function huntClear() { const B = boss, h = B.h; if (!h || !h.ready) return; for (const s of h.shots) hShotGone(s); h.shots.length = 0; for (const t of h.traps) scene.remove(t.g); h.traps.length = 0; if (h.axeAir) { h.axeAir = false; if (B.alive) hSetWeapon('axe'); } h.waves.length = 0; h.lines.length = 0; h.cage = null; for (const o of h.orbs) { o.on = false; o.m.visible = false; } for (const q of h.lances) { q.on = false; q.m.visible = false; } for (const g of h.ghosts) if (g.on && g.st !== 'fade') { g.st = 'fade'; g.t = 0; } }
function huntReset() { const B = boss, h = B.h; hInit(); huntClear(); for (const s of h.stuck) hShotGone(s); h.stuck.length = 0; for (const p of h.props) scene.remove(p); h.props.length = 0; packReset(); for (const g of h.ghosts) { g.on = false; g.W.show(false); } for (const q of h.spikes) { q.on = false; q.m.visible = false; }
  world.clearHoles(); world.storm = 0; h.stormT = 0; h.frost = 0; h.drawn = false; h.howlCd = 0; h.gap = 0; h.low = 0; h.bk = false; B.hunch = 0; hOffhand(false); hSetWeapon('spear'); for (const j of h.parts.jav) j.visible = true; h.javT = 0; hSetForm(1); h.parts.skull.visible = true; h.story = null; h.gw = null; h.bow = 0; for (const k of ['alpha', 'alphaG']) if (h[k]) { h[k].show(false); h[k].root.scale.setScalar(1); } }
// ---- the changes.  The old wolf comes to him; and later the lake takes him and gives him back.
function hStoryWolf(real) { const h = boss.h, k = real ? 'alpha' : 'alphaG'; if (!h[k]) { h[k] = new Wolf(scene, assets.hunt.wolf, 1.38, !real); if (real) for (const m of h[k].mats) m.color.setRGB(1.25, 1.22, 1.2); } return h[k]; } // the old one: bigger than the rest, and grey about the muzzle
function hAura(dt) { const B = boss, h = B.h; if (!h.spirit || B.hidden || !B.alive) return; // what is in him now shows at his shoulders
  if (Math.random() < 14 * dt * Q.parts) { const b = B.A.bones[['LeftShoulder', 'RightShoulder', 'Spine2', 'Head', 'LeftForeArm', 'RightForeArm'][Math.random() * 6 | 0]].getWorldPosition(tmp2), ice = B.phase === 3; fire.spawn(b.x + rnd(-0.25, 0.25), b.y + rnd(-0.1, 0.3), b.z + rnd(-0.25, 0.25), rnd(-0.3, 0.3), rnd(0.8, 2.2), rnd(-0.3, 0.3), rnd(0.5, 1.0), rnd(0.04, 0.09), ice ? 1.2 : 0.4, ice ? 1.7 : 1.0, 2.4, 0.7, 0, 0.4); } }
function hSetForm(n) { const h = boss.h, P = h.parts; h.spirit = n >= 2; P.marks.visible = n >= 2; P.markMat.color.setRGB(0.5, 1.4, 3.0); for (const m of P.ice) { m.visible = n >= 3; m.scale.setScalar(1); } if (n >= 3) h.frost = 1; }
function huntTrans(dt, toP) {
  const B = boss, P = player, h = B.h, to = B.transTo, tl = HTL[to], t = B.t, fx = B.fxOnce, once = (key, at, fn) => { if (!fx[key] && t >= at) { fx[key] = 1; fn(); } };
  const S = h.story || (h.story = {}); if (!fx.init) { fx.init = 1; h.story = { f: fwdOf(toP, new V3()), c: B.pos.clone().setY(0) }; S.f = h.story.f; S.c = h.story.c; } const f = h.story.f, sd = tmp3.set(f.z, 0, -f.x).clone();
  if (to === 2) { // he calls, and every wolf round the lake gives him something of itself
    const hs = h.story, ch = B.A.bones.Spine2.getWorldPosition(new V3()); B.yaw = turn(B.yaw, toP, 0.6 * dt);
    once('rise', 0.8, () => { play(B.A, 'Sword_Attack', { fade: 0.7, speed: 0.6 }); sfx.smp(['giant_02', 'giant_04'], 0.8, 0.6); }); // he drives the spear into the ice and leaves it there
    once('plant', 0.8 + 0.5 / 0.6, () => { const sg = B.A.sword.spear.group; sg.updateWorldMatrix(true, true); const cl = sg.clone(true), ff = fwdOf(B.yaw, new V3()), sc = sg.getWorldScale(new V3()); cl.scale.copy(sc); cl.position.set(B.pos.x + ff.x * 2.2 * B.grow - ff.z * 1.6, 1.61 * sc.y - 0.45, B.pos.z + ff.z * 2.2 * B.grow + ff.x * 1.6); cl.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(-ff.x * 0.16, -1, -ff.z * 0.16).normalize()); scene.add(cl); h.props.push(cl); hSetWeapon('none'); iceFx(cl.position.clone()); });
    once('kneel', 2.6, () => { play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 1.2, speed: 0.5 }); sfx.smp(['giant_01', 'giant_03'], 0.6, 0.55); }); // down on the ice, slowly, his head hanging
    { const bow = ease((t - 2.9) / 1.7) * (1 - ease((t - 5.2) / 1.3)); B.headDown = bow; h.bow = bow * 0.7 + ease((t - 2.9) / 1.7) * 0.3 * (1 - ease((t - 12.6) / 1.5)); }
    once('call', 5.6, () => { startRoar(3.4); hHowl(0.9, 0.9); sfx.howl(0.6, 0.7); }); // then his head goes back, and he calls
    once('streams', 6.2, () => { const ws = h.pack.filter(w => w.st !== 'hide' && w.st !== 'gone').sort((a, b) => a.a0 - b.a0), n = ws.length; hs.streams = ws.map((w, i) => ({ w, t0: 6.6 + (n > 1 ? i * 4.2 / (n - 1) : 0) })); });
    if (hs.streams) for (const s of hs.streams) { if (t < s.t0) continue; const w = s.w, WW = w.W; // one after another they answer, and what leaves each of them crosses the ice to him
      if (!s.on) { s.on = 1; s.from = WW.pos.clone(); s.from.y += 0.9; if (w.st === 'post') { w.st = 'howl'; w.t = 0; WW.play('idle_loop'); } sfx.howl(clamp(0.5 - dist2(P.pos, WW.pos) * 0.011, 0.15, 0.4), rnd(0.8, 1.2)); ghostMist(s.from, 14, 1.2); }
      const k = (t - s.t0) / 1.8; if (k < 1) { const e = k * k * (3 - 2 * k), x = s.from.x + (ch.x - s.from.x) * e, y = s.from.y + (ch.y - s.from.y) * e + Math.sin(e * Math.PI) * 2.4, z = s.from.z + (ch.z - s.from.z) * e;
        for (let i = 0; i < 9 * Q.parts; i++) fire.spawn(x + rnd(-0.22, 0.22), y + rnd(-0.22, 0.22), z + rnd(-0.22, 0.22), rnd(-0.3, 0.3), rnd(-0.2, 0.4), rnd(-0.3, 0.3), rnd(0.9, 1.6), rnd(0.1, 0.2), 0.5, 1.2, 2.6, 0.9, 0, 0.3); fire.spawn(x, y, z, 0, 0, 0, 0.12, 0.55, 0.9, 1.8, 3.2, 0.95, 0, 0); }
      else if (!s.hit) { s.hit = 1; hs.got = (hs.got || 0) + 1; const q = hs.got / hs.streams.length, pp = h.parts; pp.marks.visible = true; pp.markMat.color.setRGB(0.5 * q, 1.4 * q, 3.0 * q); ghostMist(ch, 16, 1.2); rings.ring(B.pos, 0.4, 3 + 3 * q, 0.55, [0.5, 1.1, 2.4], 0.45); sfx.smp(['spell_01', 'spell_02'], 0.45, 0.8 + q * 0.5); hs.jolt = 0.4; h.spirit = true; } } // each one that reaches him lights the marks on the mask a little more
    hs.jolt = Math.max(0, (hs.jolt || 0) - dt); B.shakeX = Math.sin(t * 50) * 0.03 * hs.jolt / 0.4;
    once('in', 12.6, () => { hSetForm(2); sfx.boom(0.9); sfx.smp(['creature_roar_02', 'creature_roar_03'], 0.9, 0.8); shake(0.6); world.flare = 1; G.flash = 0.35; grade.uniforms.uFlash.value.set(0.4, 0.75, 1, 0); ghostMist(ch, 90, 3); rings.ring(B.pos, 0.5, 10, 0.8, [0.6, 1.3, 2.6], 0.8); snowBurst(B.pos, 50, 9); }); // and it is all in him
    once('reach', 13.3, () => { play(B.A, 'OverhandThrow', { fade: 0.7, speed: 0.44 }); sfx.smp(['cloth', 'chainmail'], 0.7, 0.7); });                 // his hand goes back over his shoulder
    once('draw', 14.15, () => { h.drawn = true; hSetWeapon('axe'); B.A.cur.timeScale = 0.25; sfx.smp(['metal_01', 'metal_03'], 0.7, 0.6); sfx.glint(); });        // and comes away with the axe
    once('low', 14.8, () => play(B.A, 'Zombie_Idle_Loop', { loop: true, fade: 1.1 }));                                                                                    // and when he stands, he does not stand like a man
    once('wolves', tl.roar + 1.3, () => packHowl(0.2, 2.0));
  } else {
    const hole = h.story.c;
    once('crack', 0.25, () => { h.story.hole = world.breakIce(hole.x, hole.z, 3.1, 2.15); sfx.iceCrack(1); play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.5, speed: 0.5 }); });
    if (t < 2.4) { B.yaw = turn(B.yaw, toP, 0.8 * dt); G.trauma = Math.max(G.trauma, 0.05 + 0.08 * t / 2.4); const dx = P.pos.x - hole.x, dz = P.pos.z - hole.z, dd = Math.hypot(dx, dz) || 1; if (dd < 5.2 && P.state !== 'dead') { P.pos.x += dx / dd * 3.2 * dt; P.pos.z += dz / dd * 3.2 * dt; } } /* the sheet tips, and you are slid back off it before it goes */
    once('sink', 2.4, () => { play(B.A, 'Hit_Chest', { fade: 0.2, speed: 0.25 }); sfx.splash(1); sfx.smp(['giant_02', 'giant_04'], 0.9, 0.5); }); // the lake opens under him, and he goes down into it without a sound worth the name
    if (t >= 2.4 && t < 4.1) { const k = (t - 2.4) / 1.7; B.pos.y = -5.6 * k * k; if (Math.random() < 0.6) fire.spawn(hole.x + rnd(-1.5, 1.5), 0.1, hole.z + rnd(-1.5, 1.5), rnd(-1, 1), rnd(2, 6), rnd(-1, 1), rnd(0.4, 0.8), rnd(0.03, 0.06), 0.9, 1, 1.2, 0.8, 14, 0.3); }
    once('gone', 4.1, () => { B.hidden = true; B.A.root.visible = false; packHowl(0.6, 2.6); sfx.whoosh(0.5, 60, 200, 4);
      const dP = Math.hypot(P.pos.x - hole.x, P.pos.z - hole.z), fit = q => { const r = Math.hypot(q.x, q.z); if (r > ARENA_R - 4) q.multiplyScalar((ARENA_R - 4) / r); return q; }, good = q => Math.hypot(q.x - P.pos.x, q.z - P.pos.z) > 4.6 && Math.hypot(q.x - hole.x, q.z - hole.z) > 6 && !world.holes.some(o => o !== h.story.hole && Math.hypot(o.x - q.x, o.z - q.z) < o.r + 3.4);
      const cs = [dP > 11 ? P.pos.clone().setY(0).addScaledVector(f, -5.6) : null, hole.clone().addScaledVector(sd, 7.5), hole.clone().addScaledVector(sd, -7.5), hole.clone().addScaledVector(f, -7.5), hole.clone().addScaledVector(sd, 7.5).addScaledVector(f, -4)].filter(Boolean).map(fit); h.story.e = cs.find(good) || cs[1]; });
    // for a few breaths there is only the wind, and the wolves; and then something pale moving under the ice
    if (t > 5.0 && t < 8.3 && h.story.e) { const k = ease((t - 5.0) / 3.1), x = hole.x + (h.story.e.x - hole.x) * k, z = hole.z + (h.story.e.z - hole.z) * k; for (let i = 0; i < 3; i++) fire.spawn(x + rnd(-0.7, 0.7), 0.05, z + rnd(-0.7, 0.7), 0, 0.02, 0, rnd(0.3, 0.55), rnd(0.5, 1.0), 0.25, 0.7, 1.6, 0.55, 0, 0);
      if (Math.random() < dt * 3) { sfx.iceCrack(0.3); snowBurst(tmp2.set(x, 0, z), 3, 1.5); } if (!fx.s1 && k > 0.4) { fx.s1 = 1; world.scar(x, z, 1.1); } if (!fx.s2 && k > 0.75) { fx.s2 = 1; world.scar(x, z, 1.3); } }
    once('wind', 7.6, () => { h.stormT = 1; world.setMood(3); sfx.whoosh(0.9, 60, 240, 4.5); });
    once('burst', 8.3, () => { const e = h.story.e; world.breakIce(e.x, e.z, 2.4, 0); shake(1, e); sfx.boom(1); sfx.smp(['creature_roar_01', 'creature_roar_03'], 1, 0.7); B.hidden = false; B.A.root.visible = true; B.cape.init = false; hSetForm(3);
      { const tp2 = Math.atan2(P.pos.x - e.x, P.pos.z - e.z), ok = q => Math.hypot(q.x, q.z) < ARENA_R - 2 && Math.hypot(q.x - P.pos.x, q.z - P.pos.z) > 3.5 && !world.holes.some(o => Math.hypot(o.x - q.x, o.z - q.z) < o.r + 1.8 && !(o.x === e.x && o.z === e.z)) && Math.hypot(q.x - hole.x, q.z - hole.z) > 5.2; let to2 = null; for (const da of [0.5, -0.5, 1.1, -1.1, 0, 1.8, -1.8, 2.6, 3.14]) { const q = e.clone().addScaledVector(fwdOf(tp2 + da, new V3()), 4.6); if (ok(q)) { to2 = q; break; } } h.story.to = to2 || e.clone().addScaledVector(fwdOf(tp2 + 0.5, new V3()), 4.6); }
      h.story.from = e.clone(); B.pos.copy(e); B.pos.y = -3; B.yaw = Math.atan2(h.story.to.x - e.x, h.story.to.z - e.z); play(B.A, 'Jump_Loop', { loop: true, fade: 0.05 }); for (let i = 0; i < 60 * Q.parts; i++) { const a = rnd(0, 6.28); fire.spawn(e.x + Math.sin(a) * rnd(0, 2), 0.2, e.z + Math.cos(a) * rnd(0, 2), Math.sin(a) * rnd(1, 5), rnd(6, 15), Math.cos(a) * rnd(1, 5), rnd(0.6, 1.2), rnd(0.04, 0.09), 0.9, 1.0, 1.3, 0.8, 16, 0.3); } }); // and he comes up through it where you are not looking
    if (t >= 8.3 && t < 9.35) { const k = (t - 8.3) / 1.05; B.pos.lerpVectors(h.story.from, h.story.to, k); B.pos.y = -3 * (1 - k) + Math.sin(k * Math.PI) * 4.6; if (Math.random() < 0.7) fire.spawn(B.pos.x + rnd(-0.6, 0.6), B.pos.y + rnd(0.5, 3), B.pos.z + rnd(-0.6, 0.6), rnd(-1, 1), rnd(-4, -1), rnd(-1, 1), rnd(0.4, 0.8), rnd(0.03, 0.06), 0.9, 1, 1.3, 0.8, 14, 0.3); } // the water coming off him as he comes down
    once('land', 9.35, () => { B.pos.copy(h.story.to); B.pos.y = 0; play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.12, speed: 0.5 }); iceFx(B.pos.clone()); world.scar(B.pos.x, B.pos.z, 2.8); shake(0.9, B.pos); sfx.boom(0.9); sfx.iceCrack(0.9); snowBurst(B.pos, 60, 10); });
    once('rise', 10.2, () => play(B.A, 'Zombie_Idle_Loop', { loop: true, fade: 0.9 }));
    if (t > 9.35) B.yaw = turn(B.yaw, toP, 1.2 * dt);
    once('wolves', tl.roar + 1.2, () => packHowl(0.2, 2.0));
  }
  if (!B.roared && t > tl.roar) {
    B.roared = true; B.phase = to; const np = PH[to]; B.maxHp = np.hp; B.hpFill = true; B.posture = 0; startRoar(2.8); hHowl(1, to === 3 ? 0.8 : 1); sfx.smp(to === 3 ? 'creature_roar_03' : 'creature_roar_01', 1, 0.6); sfx.boom(0.8); sfx.setPhase(to); world.setMood(to); world.flare = 1; h.howlCd = 20;
    shake(0.8); snowBurst(B.pos, 70, 11); for (const b of world.braziers) b.pop = 1;
    const pd = dist2(B.pos, P.pos); if (pd < 12 && P.state !== 'dead') { tmp.subVectors(P.pos, B.pos).setY(0).normalize(); P.imp.addScaledVector(tmp, 12); }
    $('bn').textContent = np.name; $('bsub').textContent = np.sub; updatePips(); banner(np.name, 'phase', np.sub, 3.6);
  }
  if (B.hpFill) B.hp = Math.min(B.maxHp, B.hp + B.maxHp * dt / 2);
  if (t > tl.dur) { B.hpFill = false; B.hp = B.maxHp; h.stormT = 0; h.bow = 0; B.headDown = 0; B.shakeX = 0; B.pos.y = 0; setMorphPhase(to); setB('idle'); faceOff(); }
}
// where the camera is for each beat of his two changes
function huntTransCam(to, t, tp, tq, f, sd) {
  const B = boss, h = B.h, S = h.story || {}, c = S.c || B.pos, hd = B.A.bones.Head.getWorldPosition(tmp3), cy = 3.1 * B.mv.grow, orbit = (t0) => { const a = Math.atan2(f.x, f.z) - 0.4 + (t - t0) * 0.2, r = 11.5 + (t - t0) * 0.5; tp.set(B.pos.x + Math.sin(a) * r, 3.4, B.pos.z + Math.cos(a) * r); tq.set(B.pos.x, 3.0, B.pos.z); return 'orbit'; };
  if (to === 2) { // three long takes, each one moving slowly
    if (t < 5.4) { const k = t / 5.4; tp.copy(c).addScaledVector(f, 10.5 - 3.2 * k).addScaledVector(sd, 3.4 - 0.8 * k); tp.y = 2.3 - 0.5 * k; tq.set(c.x, 2.3, c.z); return 'kneel'; }
    if (t < 12.4) { const a = Math.atan2(f.x, f.z) + 0.8 + (t - 5.4) * 0.075, r = 15.5 - (t - 5.4) * 0.5; tp.set(c.x + Math.sin(a) * r, 7.2 - (t - 5.4) * 0.35, c.z + Math.cos(a) * r); tq.set(c.x, 1.6, c.z); return 'lake'; } // high and wide: the whole ring of them, and the lights coming in across the ice
    if (t < 15.4) { tp.copy(c).addScaledVector(f, 7.6 - (t - 12.4) * 0.35).addScaledVector(sd, 2.2); tp.y = 1.5; tq.set(c.x, 2.9, c.z); return 'front'; }
    return orbit(15.4);
  }
  if (t < 2.6) { tp.copy(c).addScaledVector(f, 6.2).addScaledVector(sd, 2.2); tp.y = 6.4 - t * 0.5; tq.set(c.x, 0.9, c.z); return 'high'; } // from above: the star of cracks opening out under him
  if (t < 4.5) { tp.copy(c).addScaledVector(f, 5.8).addScaledVector(sd, -1.6); tp.y = 1.25; tq.set(c.x, 0.5, c.z); return 'sink'; }
  if (t < 8.15) { const k = ease((t - 4.5) / 3.5), e = S.e || c; tp.copy(c).addScaledVector(f, 12.5).addScaledVector(sd, -5.5 + (t - 4.5) * 1.1); tp.y = 3.4; tq.copy(c).lerp(e, k); tq.y = 0.2; return 'lake'; } // the empty lake; and the light under it
  if (t < 10.5) { const e = S.e || c; tp.copy(e).addScaledVector(f, 7.2).addScaledVector(sd, 3.2); tp.y = 1.3; tq.set(B.pos.x, Math.max(1.2, B.pos.y + 2.2), B.pos.z); return 'burst'; }
  if (t < 13.2) { tp.copy(hd).addScaledVector(f, 4.2 - (t - 10.5) * 0.15).addScaledVector(sd, 1.5); tp.y = hd.y + 0.1; tq.copy(hd); tq.y += 0.25; return 'chest'; } // the ice on the antlers, the frost on him, the eyes
  return orbit(13.2);
}
// He is beaten.  What was put into him on the ice will not lie down with him: it gets up out of what is left, looks at you once, and goes back to the trees - and the pack goes with it.
function huntDeath(t, dt, once) {
  const B = boss, P = player, h = B.h, S = h.story || (h.story = {});
  once('drop', 1.3, () => { if (h.axeAir) huntClear(); dropGlaive(); play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.9, speed: 0.5 }); sfx.smp(['giant_02', 'giant_04'], 0.8, 0.5); for (const w of h.pack) if (w.st !== 'hide' && w.st !== 'gone') { w.st = 'mourn'; w.t = 0; w.hd = 0; w.hT = rnd(1.9, 3.8); w.T = 99; w.W.pos.y = Math.hypot(w.W.pos.x, w.W.pos.z) > 19.6 ? w.W.pos.y : 0; } });
  once('howl', 3.0, () => { startRoar(2.2); hHowl(0.6, 0.85); });
  once('calm', 4.6, () => { h.stormT = 0; world.setMood(1); });
  once('fall', 5.3, () => { play(B.A, 'Death01', { fade: 0.5, speed: 0.55 }); });
  once('thud', 6.5, () => { snowBurst(B.pos, 40, 5); sfx.boom(0.5); shake(0.3); });
  once('mask', 8.3, () => { const sk = h.parts.skull, mk = h.parts.marks.visible; h.parts.marks.visible = false; sk.updateWorldMatrix(true, true); const cl = sk.clone(true); h.parts.marks.visible = mk; sk.matrixWorld.decompose(cl.position, cl.quaternion, cl.scale); cl.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.castShadow = true; } }); scene.add(cl); h.props.push(cl); sk.visible = false; // the mask stays where his head lay
    const a0 = Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z); S.at = (Math.abs(angDiff(a0 + Math.PI * 0.5, G.deathA ?? a0)) > Math.abs(angDiff(a0 - Math.PI * 0.5, G.deathA ?? a0)) ? [0.5, -0.5, 1, 0] : [-0.5, 0.5, 1, 0]).map(q => B.pos.clone().setY(0).addScaledVector(fwdOf(a0 + Math.PI * q, new V3()), 3.6)).find(q => !world.holes.some(o => Math.hypot(o.x - q.x, o.z - q.z) < o.r + 1.2) && Math.hypot(q.x, q.z) < ARENA_R - 1) || B.pos.clone().setY(0); sfx.smp(['spell_01', 'spell_02'], 0.7, 0.5); });
  if (t > 8.3 && t < 11.4 && S.at) for (let i = 0; i < 7 * Q.parts; i++) { const b = B.A.bones[['Head', 'Spine2', 'Spine', 'Hips', 'LeftArm', 'RightArm', 'LeftLeg', 'RightLeg'][Math.random() * 8 | 0]].getWorldPosition(tmp2), tx = S.at.x - b.x, tz = S.at.z - b.z; fire.spawn(b.x + rnd(-0.3, 0.3), b.y + rnd(0, 0.4), b.z + rnd(-0.3, 0.3), tx * 0.8 + rnd(-0.4, 0.4), rnd(0.8, 2.4), tz * 0.8 + rnd(-0.4, 0.4), rnd(0.8, 1.5), rnd(0.04, 0.09), 0.5, 1.2, 2.6, 0.9, -0.2, 0.3); } // the light goes up out of him and across
  once('wolf', 9.8, () => { const g = ghostGet(3.3); g.mode = 'story'; g.st = 'story'; g.W.pos.copy(S.at); g.W.yaw = Math.atan2(P.pos.x - S.at.x, P.pos.z - S.at.z) + 1.75; g.W.howl = 0; g.W.play('idle_loop'); S.gw = g; h.gw = g.W; ghostMist(S.at, 60, 3); sfx.howl(0.4, 0.6); });
  const g = S.gw; if (g) { const W = g.W, toP = Math.atan2(P.pos.x - W.pos.x, P.pos.z - W.pos.z);
    if (t < 16.8) { g.a = Math.min(1, g.a + dt * 0.55); if (t > 12.0 && !S.faced) { if (Math.abs(angDiff(W.yaw, toP)) > 0.1) { W.play('walk_loop', { speed: 0.75, fade: 0.5 }); W.yaw = turn(W.yaw, toP, 0.85 * dt); W.pos.x += Math.sin(W.yaw) * 0.8 * dt; W.pos.z += Math.cos(W.yaw) * 0.8 * dt; } else { S.faced = 1; W.play('idle_loop', { fade: 0.6 }); } } /* it does not spin on the spot: it steps round, the way a wolf turns */ if (Math.random() < 0.4) ghostMist(W.pos, 2, 3); // it stands up out of the light; and then it turns its head and looks at you
      once('sing', 14.5, () => { sfx.howl(0.8, 0.55); for (const w of h.pack) if (w.st === 'mourn') { w.hd = 0; w.hT = w.t + rnd(0.5, 1.6); } }); W.howl += ((t > 14.5 && t < 16.3 ? 1 : 0) - W.howl) * Math.min(1, 3 * dt); }
    else { once('go', 16.8, () => { S.sp = 1.4; W.play('walk_loop', { speed: 1.0, fade: 0.3 }); S.away = Math.atan2(W.pos.x - P.pos.x, W.pos.z - P.pos.z); if (Math.abs(angDiff(S.away, Math.PI)) < 0.5) S.away += 0.9; sfx.whoosh(0.5, 200, 700, 0.8); for (const w of h.pack) if (w.st === 'mourn') { w.st = 'leave'; w.t = 0; w.fast = 1; } }); W.howl = 0; S.sp = Math.min(11, S.sp + 6.5 * dt); if (S.sp > 3.2 && !S.gal) { S.gal = 1; W.play('run_loop', { speed: 0.8, fade: 0.35 }); } if (S.gal && W.cur) W.cur.timeScale = 0.6 + S.sp / 11 * 0.5; W.yaw = turn(W.yaw, S.away, 1.7 * dt); W.pos.x += Math.sin(W.yaw) * S.sp * dt; W.pos.z += Math.cos(W.yaw) * S.sp * dt; const r = Math.hypot(W.pos.x, W.pos.z); W.pos.y = r > 19.8 ? shoreH(W.pos.x, W.pos.z) : 0; ghostMist(W.pos, 3, 3); if (r > 24) g.a = Math.max(0, g.a - dt * 0.9); } } // and goes
  B.dg = t < 6.3 ? 1 : Math.max(0, 1 - (t - 6.3) / 2.4);
}
// ---- more of what is not steel.  Two to each of his shapes.
// (1) wolf-lights: they come up out of the ice beside him, hang over his shoulders, and then come looking for you one at a time
let _orbGeo = null;
function hOrbNew(i, n, go, dmg) { const B = boss, h = B.h; let o = h.orbs.find(q => !q.on);
  if (!o) { if (!_orbGeo) _orbGeo = new THREE.SphereGeometry(1, 12, 8); const g = new THREE.Group(), c = new THREE.Mesh(_orbGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.6, 4.2), fog: false })), s = new THREE.Mesh(_orbGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.7, 1.8), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); c.scale.setScalar(0.17); s.scale.setScalar(0.42); g.add(c, s); scene.add(g); o = { m: g, pos: new V3(), vel: new V3() }; h.orbs.push(o); }
  const f = fwdOf(B.yaw, new V3()), sx = (i - (n - 1) / 2) * 2.6; o.on = true; o.st = 'hang'; o.t = 0; o.go = go; o.dmg = dmg; o.pos.set(B.pos.x + f.z * sx + f.x * 0.8, 0.2, B.pos.z - f.x * sx + f.z * 0.8); o.top = 3.3 + (i % 2) * 0.8; o.m.visible = true; o.m.position.copy(o.pos); ghostMist(o.pos, 10, 1); }
function hOrbs(dt) { const P = player, h = boss.h;
  for (const o of h.orbs) { if (!o.on) continue; o.t += dt; const p = o.pos;
    if (o.st === 'hang') { p.y += (o.top - p.y) * Math.min(1, 3 * dt); if (o.t > o.go) { o.st = 'fly'; o.t = 0; o.vel.set(P.pos.x - p.x, P.y + 1.0 - p.y, P.pos.z - p.z).normalize().multiplyScalar(4); sfx.whoosh(0.4, 500, 1200, 0.5); sfx.smp(['spell_01', 'spell_02'], 0.4, 1.4); } }
    else { const sp = Math.min(10.5, 4 + o.t * 9), want = tmp.set(P.pos.x - p.x, P.y + 1.0 - p.y, P.pos.z - p.z).normalize().multiplyScalar(sp); o.vel.lerp(want, Math.min(1, (o.t < 1.5 ? 2.6 : 0.4) * dt)).setLength(sp); p.addScaledVector(o.vel, dt); // it follows, for a while; then it has made up its mind
      let end = p.y < 0.15 || o.t > 3.2 || Math.hypot(p.x, p.z) > 24;
      if (Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 0.85 && Math.abs(p.y - (P.y + 1)) < 1.2 && hurtPlayer(o.dmg, p.clone(), {})) end = true;
      if (end) { o.on = false; o.m.visible = false; ghostMist(tmp2.copy(p).setY(Math.max(0, p.y - 0.5)), 16, 1); continue; } }
    o.m.position.copy(p); o.m.scale.setScalar(1 + 0.15 * Math.sin(G.time * 14 + o.go * 9)); if (Math.random() < 0.8) fire.spawn(p.x + rnd(-0.12, 0.12), p.y + rnd(-0.12, 0.12), p.z + rnd(-0.12, 0.12), rnd(-0.3, 0.3), rnd(0.2, 1), rnd(-0.3, 0.3), rnd(0.3, 0.6), rnd(0.05, 0.1), 0.5, 1.1, 2.4, 0.8, 0, 0.5); } }
function hwispAtk(dt, d, toP) { // he stands the spear up and is quiet; the breath of what he has killed comes up through the ice beside him
  const B = boss, v = B.av, n = 3; B.atk.hit = true; B.yaw = turn(B.yaw, toP, 2.5 * dt);
  if (!v.s) { v.s = 1; play(B.A, 'Sword_Idle', { loop: true, fade: 0.3, speed: 0.45 }); startRoar(1.2); sfx.howl(0.4, 1.5); sfx.smp(['spell_01', 'spell_02'], 0.6, 0.8); for (let i = 0; i < n; i++) hOrbNew(i, n, 1.3 + i * 0.6, B.atk.def.dmg * PH[B.phase].dmg); }
  if (B.at > 1.3 + (n - 1) * 0.6 + 0.5) return true;
}
// (1) the call that is not for the wolves: he fills himself, the snow on the ice runs in to his feet, and the sound comes off him like a wall.  Through it, or over it.
function hroarAtk(dt, d, toP) {
  const B = boss, v = B.av, IN = 1.25; B.atk.hit = true;
  if (!v.s) { v.s = 1; play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.3, speed: 0.6 }); sfx.whoosh(0.7, 520, 130, IN); sfx.smp(['creature_monster_01', 'creature_monster_04'], 0.7, 0.6); }
  if (B.at < IN) { B.yaw = turn(B.yaw, toP, 4 * dt); B.windup = B.at / IN;
    for (let i = 0; i < 4 * Q.parts; i++) { const a = rnd(0, 6.283), r = rnd(4, 9); smoke.spawn(B.pos.x + Math.sin(a) * r, rnd(0.1, 0.5), B.pos.z + Math.cos(a) * r, -Math.sin(a) * r * 1.9, rnd(0, 0.6), -Math.cos(a) * r * 1.9, 0.5, rnd(0.3, 0.6), 0.85, 0.92, 1, 0.3, 0, 0, -0.5); } return; }
  if (!v.out) { v.out = 1; B.windup = 0; play(B.A, 'Sword_Idle', { loop: true, fade: 0.12, speed: 0.5 }); startRoar(1.5); hHowl(1, 0.9); sfx.howl(0.7, 0.75); sfx.boom(0.6); shake(0.6, B.pos); B.h.waves.push({ x: B.pos.x, z: B.pos.z, r: 1.2, R: 13, v: 10.5, next: 99, soul: 1, dmg: B.atk.def.dmg * PH[B.phase].dmg }); rings.ring(B.pos, 1.2, 13, 11.8 / 10.5, [0.6, 1.2, 2.6], 0.8); ghostMist(B.A.bones.Spine2.getWorldPosition(new V3()), 40, 2); }
  if (B.at > IN + 1.5) return true;
}
// (2) he does not look at you: he looks either side of you.  That is where they stand up.
function hflankAtk(dt, d, toP) {
  const B = boss, P = player, v = B.av; B.atk.hit = true; B.yaw = turn(B.yaw, toP, 2.5 * dt);
  if (!v.s) { v.s = 1; const n = B.phase === 3 ? 3 : 2, gap = 0.8; play(B.A, 'Sword_Idle', { loop: true, fade: 0.3, speed: 0.5 }); startRoar(1.3); hHowl(0.8, 1.15); sfx.howl(0.45, 1.2); sfx.smp(['spell_01', 'spell_02'], 0.6, 0.7);
    const f = fwdOf(toP, new V3()), sg = Math.random() < 0.5 ? 1 : -1, at = [[P.pos.x + f.z * 7.5 * sg, P.pos.z - f.x * 7.5 * sg], [P.pos.x - f.z * 7.5 * sg, P.pos.z + f.x * 7.5 * sg], [B.pos.x + f.z * 4.5 * sg, B.pos.z - f.x * 4.5 * sg]];
    for (let i = 0; i < n; i++) { const g = ghostGet(1.7); g.mode = 'runner'; g.st = 'form'; g.go = 1.35 + i * gap; let x = at[i][0], z = at[i][1]; const r = Math.hypot(x, z); if (r > ARENA_R + 1.5) { x *= (ARENA_R + 1.5) / r; z *= (ARENA_R + 1.5) / r; } g.W.pos.set(x, 0, z); g.W.yaw = Math.atan2(P.pos.x - x, P.pos.z - z); g.W.play('idle_loop'); g.dmg = B.atk.def.dmg * PH[B.phase].dmg; ghostMist(g.W.pos, 20, 1.5); }
    v.T = 1.35 + (n - 1) * gap + 0.45; }
  if (B.at > v.T) return true;
}
// (2) his empty hand, across and back.  What goes out from it is the old wolf's, not his: three abreast, and then two with the gap where you would not think to stand
function hrendAtk(dt, d, toP) {
  const B = boss, v = B.av, T = [1.0, 2.15], CL = ['Zombie_Scratch', 'Melee_Hook'], OFF = [[-0.5, 0, 0.5], [-0.27, 0.27]]; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.n = 0; v.w = -1; sfx.smp(['spell_01', 'spell_02'], 0.6, 0.9); }
  B.yaw = turn(B.yaw, toP, 4 * dt); { const hp = B.A.bones.LeftHand.getWorldPosition(tmp2); if (v.n < 2) ghostMist(hp, 1, 0.5); }
  for (let i = 0; i < 2; i++) if (v.w < i && B.at > T[i] - 0.55) { v.w = i; play(B.A, CL[i], { fade: 0.15, speed: 0.95 }); tell(0.5); sfx.smp(['creature_monster_02', 'creature_monster_03'], 0.7, 1.2); }
  while (v.n < 2 && B.at > T[v.n]) { const i = v.n++; for (const o of OFF[i]) { const yaw = toP + o, dir = fwdOf(yaw, new V3()), m = crescent(); m.material.uniforms.uC.value.setRGB(0.9, 2.2, 4.6); m.rotation.y = yaw; m.scale.set(0.8, 1.15, 1); scene.add(m); const pos = dir.clone().multiplyScalar(2.6).add(B.pos); pos.y = 0; projectiles.push({ m, pos, dir, speed: i ? 20 : 14.5, life: 2.2, hit: false }); }
    sfx.smp(['swing_01', 'swing_02', 'swing_03'], 1, 0.7); sfx.whoosh(0.6, 400, 1300, 0.4); shake(0.2, B.pos); }
  if (B.at > 2.8) return true;
}
// (3) the axe goes up over his head and stays there, and the air above you grows teeth.  Rime sifts down off each point before it falls: where the rime lands, the point will.
let _lanceGeo = null, _lanceMat = null;
function hLance(x, z, hang, dmg, quiet) { const h = boss.h; if (!_lanceGeo) { _lanceGeo = new THREE.ConeGeometry(0.2, 3.4, 6, 1).rotateX(Math.PI).translate(0, 1.7, 0); _lanceMat = new THREE.MeshPhysicalMaterial({ color: 0x9fd0ea, roughness: 0.12, envMapIntensity: 1.2, clearcoat: 1, emissive: 0x2a6aa0, emissiveIntensity: 1.3, transparent: true, opacity: 0.92, flatShading: true }); }
  let q = h.lances.find(o => !o.on); if (!q) { q = { m: new THREE.Mesh(_lanceGeo, _lanceMat) }; q.m.castShadow = true; scene.add(q.m); h.lances.push(q); }
  q.on = true; q.t = 0; q.T = hang; q.x = x; q.z = z; q.dmg = dmg; q.st = 'hang'; q.m.visible = true; q.m.position.set(x, 8.5, z); q.m.rotation.set(rnd(-0.06, 0.06), rnd(0, 6.28), rnd(-0.06, 0.06)); q.m.scale.setScalar(0.01); if (!quiet) sfx.smp(['spell_01', 'spell_02'], 0.3, 1.8); }
function hLances(dt) { const P = player, h = boss.h;
  for (const q of h.lances) { if (!q.on) continue; q.t += dt; const m = q.m;
    if (q.st === 'hang') { m.scale.setScalar(Math.min(1, q.t / 0.25)); m.position.y = 8.5 + Math.sin(q.t * 9) * 0.05; for (let i = 0; i < 2; i++) fire.spawn(q.x + rnd(-0.12, 0.12), 8.4, q.z + rnd(-0.12, 0.12), 0, -16, 0, 0.52, rnd(0.03, 0.055), 0.8, 1.3, 2.2, 0.85, 0, 0);
      if (q.t > q.T) { q.st = 'fall'; q.t = 0; sfx.whoosh(0.5, 900, 300, 0.2); } }
    else if (q.st === 'fall') { const k = Math.min(1, q.t / 0.17); m.position.y = 8.5 - 8.9 * k * k;
      if (k >= 1) { q.st = 'stuck'; q.t = 0; const c = new V3(q.x, 0, q.z); snowBurst(c, 14, 5); sparks(tmp2.copy(c).setY(0.15), 12, [1.5, 1.9, 2.6], 6); shake(0.3, c); sfx.smp(['stones_01', 'stones_02', 'stones_03'], 0.7, 1.7); sfx.iceCrack(0.4); for (let i = 0; i < 4; i++) { const a = rnd(0, 6.28), r = rnd(0.5, 1.1); hSpike(q.x + Math.sin(a) * r, q.z + Math.cos(a) * r, rnd(0.5, 1.0), 0.7, 0.7); }
        if (Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 1.45 && P.y < 2.2) hurtPlayer(q.dmg, c.setY(1.2), {}); } }
    else if (q.t > 0.9) { m.scale.y = Math.max(0.01, 1 - (q.t - 0.9) / 0.25); if (q.t > 1.15) { q.on = false; m.visible = false; } } } }
function hlanceAtk(dt, d, toP) {
  const B = boss, P = player, h = B.h, v = B.av, N = 5; B.atk.hit = true; B.yaw = turn(B.yaw, toP, 2 * dt);
  if (!v.s) { v.s = 1; v.n = 0; play(B.A, B.A.actions.Spell_Simple_Idle_Loop ? 'Spell_Simple_Idle_Loop' : 'Sword_Idle', { loop: true, fade: 0.3, speed: 0.6 }); startRoar(1.2); hHowl(0.7, 0.8); sfx.whoosh(0.6, 200, 900, 1.2); }
  while (v.n < N && B.at > 0.7 + v.n * 0.5) { const lead = v.n % 2 ? 0.55 : 0; let x = P.pos.x + h.pv.x * lead + rnd(-0.3, 0.3), z = P.pos.z + h.pv.z * lead + rnd(-0.3, 0.3); const r = Math.hypot(x, z); if (r > ARENA_R) { x *= ARENA_R / r; z *= ARENA_R / r; } hLance(x, z, 0.8, B.atk.def.dmg * PH[B.phase].dmg); v.n++; }
  if (B.at > 0.7 + N * 0.5 + 0.5) return true;
}
// (3) the axe-head down on the ice, and the ice comes up round you, not under you: a ring of it, low at first; then it is a wall, and he is coming in over the top
function hCage(dt) { const P = player, h = boss.h, c = h.cage; if (!c) return; c.t -= dt; c.cd -= dt; const dx = P.pos.x - c.x, dz = P.pos.z - c.z, dP = Math.hypot(dx, dz) || 0.01;
  if (Math.abs(dP - c.R) < 0.55 && P.y < 1.8 && c.cd <= 0 && P.state !== 'dead' && hurtPlayer(c.dmg, tmp2.set(c.x + dx / dP * c.R, 0.9, c.z + dz / dP * c.R).clone(), {})) c.cd = 0.7;
  if (c.t <= 0) h.cage = null; }
function hcageAtk(dt, d, toP) {
  const B = boss, P = player, h = B.h, v = B.av, R = 3.3;
  if (!v.go) { B.atk.hit = true;
    if (!v.s) { v.s = 1; v.ring = 0; v.c = P.pos.clone().setY(0); const r = Math.hypot(v.c.x, v.c.z); if (r > ARENA_R - 3.6) v.c.multiplyScalar((ARENA_R - 3.6) / r); play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.22 }); sfx.iceCrack(0.8); sfx.smp(['spell_01', 'spell_02'], 0.6, 0.6); sfx.smp(['creature_monster_02', 'creature_monster_03'], 0.7, 0.7); }
    h.low = 1; B.yaw = turn(B.yaw, toP, 6 * dt); B.windup = clamp(B.at / 1.4, 0, 1) * 0.5; const n = 18;
    while (v.ring < n && B.at > 0.08 + v.ring * 0.03) { const a = v.ring / n * 6.283; hSpike(v.c.x + Math.sin(a) * R, v.c.z + Math.cos(a) * R, rnd(0.3, 0.5), 0.72 - v.ring * 0.03, 0.8); snowBurst(tmp2.set(v.c.x + Math.sin(a) * R, 0, v.c.z + Math.cos(a) * R), 2, 1.5); v.ring++; }
    if (!v.up && B.at > 0.8) { v.up = 1; for (let i = 0; i < 22; i++) { const a = (i + rnd(-0.25, 0.25)) / 22 * 6.283, rr = R + rnd(-0.18, 0.18); hSpike(v.c.x + Math.sin(a) * rr, v.c.z + Math.cos(a) * rr, rnd(1.9, 2.8), 2.2, 1.35); } sfx.boom(0.7); sfx.iceCrack(1); sfx.smp(['stones_01', 'stones_02', 'stones_03'], 0.9, 1.2); shake(0.5, v.c); snowBurst(v.c, 30, 7); h.cage = { x: v.c.x, z: v.c.z, R, t: 2.3, cd: 0, dmg: 6 * PH[B.phase].dmg }; }
    if (B.at > 1.4) { v.go = 1; h.low = 0; } return; }
  return runString(dt, d, toP, v.steps || (v.steps = [{ clip: 'Sword_Attack', sp: 0.9, wind: 0.6, fade: 0.15, hop: 3.2, tail: 0.3, after: iceFx }]));
}
Object.assign(BATK, {
  hthrust: { who: 'h', custom: hthrustAtk, steel: true, dmg: 24, minD: 3, maxD: 10, w: 3.0, ph: [1] },
  hpoke: { who: 'h', custom: hpokeAtk, steel: true, dmg: 21, minD: 2.5, maxD: 8, w: 2.6, ph: [1] },
  hsweep: { who: 'h', custom: hsweepAtk, steel: true, dmg: 20, minD: 0, maxD: 6.5, w: 2.8, ph: [1] },
  hback: { who: 'h', custom: hbackAtk, steel: true, dmg: 24, minD: 0, maxD: 5, w: 2.4, ph: [1] },
  hbutt: { who: 'h', custom: hbuttAtk, steel: true, dmg: 22, minD: 0, maxD: 4, w: 2.4, ph: [1] },
  hjav: { who: 'h', custom: hjavAtk, dmg: 19, minD: 6.5, maxD: 30, w: 2.6, ph: [1] },
  hjav3: { who: 'h', custom: hjavAtk, n: 3, dmg: 16, minD: 8, maxD: 30, w: 1.8, ph: [1] },
  htrap: { who: 'h', custom: htrapAtk, dmg: 11, minD: 5, maxD: 30, w: 1.5, ph: [1, 2], ok: () => boss.h.traps.length < 3 },
  hchop: { who: 'h', custom: hchopAtk, steel: true, dmg: 24, minD: 0, maxD: 7, w: 3.0, ph: [2, 3] },
  hcleave: { who: 'h', custom: hcleaveAtk, steel: true, dmg: 23, minD: 0, maxD: 6.5, w: 2.8, ph: [2, 3] },
  hclaw: { who: 'h', custom: hclawAtk, steel: true, dmg: 17, minD: 0, maxD: 4.5, w: 2.8, ph: [2, 3] },
  hpounce: { who: 'h', custom: hpounceAtk, steel: true, dmg: 28, knock: true, minD: 4, maxD: 14, w: 2.8, ph: [2, 3] },
  hrush: { who: 'h', custom: hrushAtk, steel: true, dmg: 20, minD: 5, maxD: 16, w: 2.4, ph: [2, 3] },
  haxe: { who: 'h', custom: hjavAtk, axe: true, dmg: 17, minD: 6, maxD: 30, w: 2.0, ph: [2, 3], ok: () => !boss.h.axeAir },
  hcall: { who: 'h', custom: hcallAtk, dmg: 0, minD: 0, maxD: 40, w: 2.6, ph: [2, 3], ok: () => boss.h.howlCd <= 0 && !boss.h.pack.some(w => w.st === 'hunt') },
  hspirit: { who: 'h', custom: hspiritAtk, dmg: 15, minD: 0, maxD: 40, w: 2.6, ph: [2, 3], ok: () => !boss.h.ghosts.some(g => g.on) },
  hquake: { who: 'h', custom: hquakeAtk, steel: true, dmg: 27, knock: true, minD: 3, maxD: 13, w: 2.4, ph: [2, 3] },
  hfrenzy: { who: 'h', custom: hfrenzyAtk, steel: true, dmg: 20, minD: 0, maxD: 7, w: 2.4, ph: [3] },
  hbreak: { who: 'h', custom: hbreakAtk, steel: true, dmg: 30, unb: true, knock: true, minD: 0, maxD: 8, w: 2.2, ph: [3], ok: () => world.holes.length < 4 },
  hvanish: { who: 'h', custom: hvanishAtk, dmg: 25, minD: 0, maxD: 40, w: 2.2, ph: [3] },
  hbreath: { who: 'h', custom: hbreathAtk, dmg: 6, minD: 2.5, maxD: 12, w: 2.4, ph: [3] },
  hspikes: { who: 'h', custom: hspikesAtk, dmg: 22, minD: 2, maxD: 22, w: 2.6, ph: [3] },
  hgreat: { who: 'h', custom: hgreatAtk, dmg: 24, unb: true, minD: 0, maxD: 40, w: 2.0, ph: [3], ok: () => !boss.h.ghosts.some(g => g.on) },
  hwisp: { who: 'h', custom: hwispAtk, dmg: 9, minD: 4, maxD: 40, w: 2.4, ph: [1], ok: () => !boss.h.orbs.some(o => o.on) },
  hroar: { who: 'h', custom: hroarAtk, dmg: 14, minD: 0, maxD: 10, w: 2.2, ph: [1] },
  hflank: { who: 'h', custom: hflankAtk, dmg: 15, minD: 0, maxD: 40, w: 2.2, ph: [2, 3], ok: () => !boss.h.ghosts.some(g => g.on) },
  hrend: { who: 'h', custom: hrendAtk, dmg: 18, minD: 4, maxD: 22, w: 2.4, ph: [2] },
  hlance: { who: 'h', custom: hlanceAtk, dmg: 13, minD: 0, maxD: 40, w: 2.4, ph: [3], ok: () => !boss.h.lances.some(o => o.on) },
  hcage: { who: 'h', custom: hcageAtk, dmg: 26, knock: true, minD: 4, maxD: 16, w: 2.2, ph: [3], ok: () => !boss.h.cage }
});
Object.assign(MOVE, { hthrust: ['長矛突刺', 0], hpoke: ['刺　掃', 0], hsweep: ['橫掃二連', 0], hback: ['退步突刺', 0], hbutt: ['肘擊重劈', 0], hjav: ['投　矛', 0], hjav3: ['三連投矛', 0], htrap: ['佈置獸夾', 1], hchop: ['劈顱連環', 0], hcleave: ['橫　劈', 0], hclaw: ['爪擊連打', 0], hpounce: ['撲　擊', 0], hrush: ['繞背突襲', 0], haxe: ['迴旋飛斧', 0], hcall: ['喚狼突襲', 0], hspirit: ['獸靈奔襲', 0], hquake: ['震冰躍擊', 0], hfrenzy: ['狂亂連斬', 0], hbreak: ['碎　冰', 1], hvanish: ['風雪突襲', 0], hbreath: ['霜　息', 0], hspikes: ['冰棘裂地', 0], hgreat: ['巨靈狼・霜降', 1], hwisp: ['狼魂火', 0], hroar: ['懾魂嚎', 0], hflank: ['靈狼夾擊', 0], hrend: ['靈爪裂空', 0], hlance: ['冰矛雨', 0], hcage: ['冰　牢', 0] });

// He is at his fire with three of them when you come out of the trees.  They hear you first.  He stands, and calls, and they answer and go to their places;
// and he does not walk down to the lake - he runs, and jumps, and the ice stars under him where he lands.
function introCineHunt() {
  const B = boss, W = world, h = B.h, sz = W.seat.z; hInit(); W.setLitAll(1); W.candleLit = 1; setB('intro'); B.pos.set(0, 0, sz); B.yaw = 0; B.headDown = 0.7; play(B.A, 'Sitting_Idle_Loop', { loop: true, fade: 0 });
  B.A.root.position.copy(B.pos); B.A.root.rotation.y = 0; B.A.mixer.update(0); retarget(B.A); B.A.root.updateMatrixWorld(true);
  { const hip = B.A.bones.Hips.getWorldPosition(new V3()); B.pos.y = W.seat.y + 0.2 * B.A.scale - hip.y; B.pos.z += sz - 0.2 - hip.z; }
  const y0 = B.pos.y, z0 = B.pos.z, T_TALK = 4.8, T_HEAD = 7.4, T_UP = 9.0, T_HOWL = 10.9, T_RUN = 13.4, T_JUMP = 14.9, T_LAND = 16.0, T_RISE = 17.3, T_ROAR = 18.0, T_END = 21.0, LZ = -13, JZ = -20.6, ev = {}, once = (k, t, at, fn) => { if (!ev[k] && t >= at) { ev[k] = 1; fn(); } };
  // the three that are with him: one worrying at something by the fire, one at his knee, one that cannot keep still
  const pk = h.pack.filter(w => w.need === 1), spot = [[-3.0, sz + 2.6, 1.9], [2.5, sz + 1.5, -1.3], [3.9, sz + 4.2, -0.6]];
  pk.forEach((w, i) => { const s = spot[i % 3]; w.st = 'intro'; w.W.show(true); w.W.pos.set(s[0], shoreH(s[0], s[1]), s[1]); w.W.yaw = s[2]; w.W.howl = 0; w.W.play(i === 0 ? 'bite' : 'idle_loop', { speed: i === 0 ? 0.55 : 1 }); w.ix = s[0]; w.iz = s[1]; });
  const SHOTS = [[0, 4.4, [2.4, 2.4, 25], [1.6, 1.9, 15.5], [0, 2.6, sz], [0, 2.4, sz]], [4.4, 8.6, [-4.4, 1.5, sz + 8.6], [-3.6, 1.8, sz + 7.4], [0.4, 1.9, sz + 1.2], [0.4, 2.3, sz + 1.0]], [8.6, 10.9, [-3.4, 4.2, sz - 5.5], [-2.6, 4.6, sz - 4.6], [0.5, 1.6, sz + 12], [0.5, 1.6, sz + 12]],
    [10.9, 13.4, [3.0, 1.0, sz + 8.2], [2.2, 1.2, sz + 7.4], [0, 3.3, sz], [0, 3.6, sz]], [13.4, 17.3, [4.2, 0.7, -9.4], [3.4, 1.0, -8.2], null, null], [17.3, 99, [-2.6, 1.3, -6.6], [-1.6, 1.6, -5.4], null, null]];
  const mix = (a, b, k, o) => o.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k); let lt = 0;
  startCine(T_END, (t, p, l) => { const dt = clamp(t - lt, 0, 0.05); lt = t;
    let sh = SHOTS[0]; for (const q of SHOTS) if (t >= q[0]) sh = q; const k = clamp((t - sh[0]) / (Math.min(sh[1], T_END) - sh[0]), 0, 1); mix(sh[2], sh[3], k, p); if (sh[4]) mix(sh[4], sh[5], k, l); else l.set(B.pos.x, B.pos.y + (t < T_RISE ? 2.2 : 3.0), B.pos.z);
    once('far', t, 1.6, () => sfx.howl(0.2, 1.1)); once('far2', t, 3.2, () => sfx.howl(0.14, 1.3));
    once('talk', t, T_TALK, () => { play(B.A, 'Sitting_Talking_Loop', { loop: true, fade: 0.5, speed: 0.7 }); sfx.smp(['giant_01', 'giant_03'], 0.4, 0.55); }); // he says something to the one at his knee, the way a man talks to a dog
    if (t > T_TALK && t < T_HEAD && pk[1]) { const w = pk[1], tx = 1.55, dx = tx - w.W.pos.x; if (Math.abs(dx) > 0.05) { w.W.pos.x += Math.sign(dx) * 0.7 * dt; w.W.play('walk_loop', { speed: 0.7 }); } else w.W.play('idle_loop'); } // and it comes in closer
    B.headDown = 0.7 * (1 - ease((t - T_HEAD) / 0.9));
    once('head', t, T_HEAD, () => { play(B.A, 'Sitting_Idle_Loop', { loop: true, fade: 0.35 }); sfx.smp(['creature_monster_02', 'creature_monster_03'], 0.5, 1.6); for (const w of pk) w.W.play('idle_loop'); }); // they have heard you
    if (t > T_HEAD && t < T_RUN) for (const w of pk) w.W.yaw = turn(w.W.yaw, 0, 5 * dt);
    once('up', t, T_UP, () => { play(B.A, 'Sitting_Exit', { fade: 0.3, speed: 0.85 }); sfx.smp(['cloth', 'chainmail'], 0.7, 0.7); });
    if (t < T_RUN) { const u = ease((t - T_UP) / 1.4); B.pos.y = y0 * (1 - u) + Math.max(0, shoreH(0, z0)) * u; }
    once('howl', t, T_HOWL, () => { play(B.A, 'Sword_Idle', { loop: true, fade: 0.4, speed: 0.5 }); startRoar(2.3); hHowl(0.9, 1); pk.forEach((w, i) => { w.hwT = T_HOWL + 0.35 + i * 0.3; }); }); // he puts his head back and calls, and the three of them call with him
    for (const w of pk) { if (w.hwT && t > w.hwT && !w.sang) { w.sang = 1; sfx.howl(0.35, rnd(0.85, 1.2)); } const up = w.hwT ? ease((t - w.hwT) / 0.4) * (1 - ease((t - T_RUN + 0.5) / 0.4)) : 0; w.W.howl += (up - w.W.howl) * Math.min(1, 8 * dt); if (w.st === 'intro') w.W.update(dt); }
    once('scatter', t, T_RUN - 0.2, () => { for (const w of pk) { w.st = 'come'; w.sang = 0; w.hwT = 0; } sfx.smp(['creature_monster_02', 'creature_monster_03'], 0.6, 1.8); }); // and they go to their places on the bank
    once('run', t, T_RUN, () => play(B.A, 'Sprint_Loop', { loop: true, fade: 0.25, speed: 0.75 }));
    if (t >= T_RUN && t < T_JUMP) { const u = (t - T_RUN) / (T_JUMP - T_RUN); B.pos.z = z0 + (JZ - z0) * (u * (0.4 + 0.6 * u)); B.pos.y = Math.max(0, shoreH(0, B.pos.z)); B.stepT -= dt; if (B.stepT <= 0) { B.stepT = 0.3; sfx.step(0.6); shake(0.15); snowBurst(B.pos, 5, 2); } }
    once('jump', t, T_JUMP, () => { play(B.A, 'Jump_Loop', { loop: true, fade: 0.12 }); sfx.whoosh(0.9, 120, 600, 1.0); sfx.smp(['giant_02', 'giant_04'], 0.9, 0.7); snowBurst(B.pos, 20, 5); });
    if (t >= T_JUMP && t < T_LAND) { const u = (t - T_JUMP) / (T_LAND - T_JUMP), yj = Math.max(0, shoreH(0, JZ)); B.pos.z = JZ + (LZ - JZ) * u; B.pos.y = yj * (1 - u) + Math.sin(u * Math.PI) * 3.4; }
    once('land', t, T_LAND, () => { B.pos.set(0, 0, LZ); play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.1, speed: 0.5 }); const c = new V3(0, 0, LZ + 0.6); iceFx(c.clone()); world.scar(c.x, c.z, 3.4); shake(1, c); sfx.boom(1); sfx.iceCrack(1); snowBurst(c, 70, 11); rings.ring(c, 0.5, 7, 0.6, [1.2, 1.6, 2.2], 0.6); }); // four metres of him coming down on it: it stars from bank to bank, and holds
    once('rise', t, T_RISE, () => play(B.A, 'Sword_Idle', { loop: true, fade: 0.8, speed: 0.6 }));
    once('roar', t, T_ROAR, () => { startRoar(2.4); hHowl(1, 0.9); sfx.smp(['creature_roar_01', 'creature_roar_02'], 0.9, 0.7); shake(0.5); packHowl(0.6, 2.4); });
    once('wake', t, T_END - 0.5, () => finishIntro());
  }, 2.2, () => { for (const w of pk) if (w.st === 'intro') w.st = 'come'; if (!world.scars.length) world.scar(0, LZ + 0.6, 3.4); finishIntro(); });
}
const _trb = new THREE.Vector3();
function slamFx() { const B = boss, p = fwdOf(B.yaw, new V3()).multiplyScalar(3.4).add(B.pos); dustBurst(p, 26, 5); shake(0.4, p); sfx.boom(0.6); rings.ring(p, 0.5, 4, 0.5, B.glowC.map(x => x * 1.5), 0.7); if (B.phase >= 2) aoe(p, 3.3, 20, { fireFx: true, quiet: true }); }
function triwaveAtk(dt, d, toP) { // three cuts where he stands, and each throws a blade of fire along the floor: one wide to the left, one wide to the right, and the last, faster, straight at you
  const B = boss, v = B.av, T = [0.7, 1.25, 1.85], OFF = [-0.42, 0.42, 0], CL = ['Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C'];
  if (!v.s) { v.s = 1; v.n = 0; v.w = -1; sfx.whoosh(0.6, 80, 400, 0.6); }
  B.yaw = turn(B.yaw, toP, 4 * dt);
  for (let i = 0; i < 3; i++) if (v.w < i && B.at > T[i] - 0.34) { v.w = i; play(B.A, CL[i], { fade: 0.12, speed: 1.25 }); tell(0.34); }
  B.trailOn = B.at > T[Math.min(v.n, 2)] - 0.16 && v.n < 3;
  while (v.n < 3 && B.at > T[v.n]) { const i = v.n++, yaw = toP + OFF[i], dir = fwdOf(yaw, new V3()), m = crescent(), c = B.glowC; m.material.uniforms.uC.value.setRGB(c[0] * 2, c[1] * 2, c[2] * 2); m.rotation.y = yaw; if (i === 2) m.scale.multiplyScalar(1.25); scene.add(m);
    const pos = dir.clone().multiplyScalar(2.6).add(B.pos); pos.y = 0; projectiles.push({ m, pos, dir, speed: i === 2 ? 23 : 16, life: 2.4, hit: false });
    sfx.smp(['swing_01', 'swing_02', 'swing_03'], 1, 0.6); sfx.fire(0.45, 0.9); sfx.smp(['spell_fire_01', 'spell_fire_02'], 0.9, 0.85 + i * 0.1); shake(i === 2 ? 0.3 : 0.18, B.pos); vfx.burst(pos, 1.3, G.fxC(), 0, true); }
  if (B.at > 2.45) return true;
}
function strafeAtk(dt, d, toP) { // two passes the length of the hall, a man's height off the floor, laying a wall of fire under him each time
  const B = boss, P = player, v = B.av; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.pass = 0; play(B.A, 'NinjaJump_Start', { fade: 0.3, speed: 0.9 }); B.wingF = 1; warn(); }
  if (v.s === 1) { B.yaw = turn(B.yaw, toP, 4 * dt); if (B.at > 0.7) { v.s = 2; v.t = 0; B.flyTarget = 1; B.wphase = 0; play(B.A, 'NinjaJump_Idle_Loop', { loop: true, fade: 0.4, speed: 0.6 }); dustBurst(B.pos, 40, 9); sfx.whoosh(1, 60, 400, 0.9); } }
  else if (v.s === 2) { v.t += dt; B.pos.y = Math.min(2.3, B.pos.y + 3.4 * dt); B.yaw = turn(B.yaw, toP, 4.5 * dt); B.pitch = 0.15;
    if (v.t > 0.85) { v.s = 3; v.t = 0; v.yaw = B.yaw; v.hit = false; v.lastP = new V3(B.pos.x, 0, B.pos.z); B.pitch = 0.55; sfx.whoosh(1, 120, 700, 1.2); sfx.smp(['creature_roar_01', 'creature_roar_02'], 0.7, 0.7); } }
  else if (v.s === 3) { v.t += dt; B.yaw = v.yaw; B.pos.x += Math.sin(v.yaw) * 17 * dt; B.pos.z += Math.cos(v.yaw) * 17 * dt; B.trailOn = true;
    tmp.set(B.pos.x, 0, B.pos.z); if (dist2(tmp, v.lastP) > 4.5) { fireLine(v.lastP, tmp, 5.5); v.lastP.copy(tmp); }
    if (!v.hit && d < 2.7 && P.y < 1.6 && hurtPlayer(26 * PH[B.phase].dmg, B.pos, { unb: true, knock: true })) v.hit = true;
    if (Math.random() < 0.8) G.real.lick(B.pos.x + rnd(-1, 1), B.pos.y + rnd(0.2, 1.4), B.pos.z + rnd(-1, 1), 0, rnd(-3, -1), 0, rnd(1, 1.6), 0.5, G.real.tint(G.fxC()), { a: 0.5 });
    if (Math.hypot(B.pos.x, B.pos.z) > ARENA_R - 2.5 || v.t > 2.6) { const r = Math.hypot(B.pos.x, B.pos.z); if (r > ARENA_R - 2.5) { B.pos.x *= (ARENA_R - 2.5) / r; B.pos.z *= (ARENA_R - 2.5) / r; } B.pitch = 0; v.pass++; if (v.pass < 2) { v.s = 2; v.t = 0.15; } else { v.s = 4; v.t = 0; B.flyTarget = 0; } } }
  else { v.t += dt; B.yaw = turn(B.yaw, toP, 3 * dt); B.pos.y = Math.max(0, B.pos.y - 5 * dt); if (B.pos.y <= 0 && v.t > 1.0) { B.wingF = null; return true; } }
}
function whirlAtk(dt, d, toP) { // wings wrapped in fire, he turns on the spot faster and faster, dragging everything toward him - and then lets it all go
  const B = boss, P = player, v = B.av; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.spin = 0; play(B.A, 'Sword_Idle', { loop: true, fade: 0.3, speed: 0.5 }); B.wingF = 1; warn(); rings.disc(B.pos, 6.5, 2.0); sfx.whoosh(0.9, 60, 500, 2.0); sfx.smp(['giant_02', 'giant_05'], 0.7, 0.6); }
  if (B.at < 2.0) { v.spin = Math.min(11, v.spin + 8 * dt); B.yaw += v.spin * dt; const T = G.real.tint(G.fxC());
    if (d < 13 && d > 1.6 && P.state !== 'dead') { const pull = 3.6 * (1 - d / 13) + 0.9; P.pos.x += (B.pos.x - P.pos.x) / d * pull * dt; P.pos.z += (B.pos.z - P.pos.z) / d * pull * dt; }
    for (let i = 0; i < 2; i++) { const a = rnd(0, 6.283), r = rnd(1.4, 3.4); G.real.lick(B.pos.x + Math.sin(a) * r, rnd(0.5, 3.2), B.pos.z + Math.cos(a) * r, Math.cos(a) * 7, rnd(0, 2), -Math.sin(a) * 7, rnd(1, 1.7), 0.45, T, { a: 0.5 }); }
    if (Math.random() < 0.5) { const a = rnd(0, 6.283), r = rnd(6, 11); smoke.spawn(B.pos.x + Math.sin(a) * r, 0.2, B.pos.z + Math.cos(a) * r, -Math.sin(a) * 7, rnd(0.3, 1), -Math.cos(a) * 7, 0.8, 0.5, 0.06, 0.05, 0.05, 0.3, 0, 0.5, 1.5); } }
  else if (!v.boom) { v.boom = true; B.yaw = toP; B.wingBeat = 1; startRoar(1.2); aoe(B.pos.clone(), 6.5, 32); for (let i = 0; i < 3; i++) rings.ring(B.pos, 1, 12 + i * 4, 0.7 + i * 0.25, B.glowC.map(x => x * 1.6), 0.8); }
  if (B.at > 3.5) { B.wingF = null; return true; }
}
function firewallAtk(dt, d, toP) { // one blow into the floor and the hall is cut in two: a wall of fire from wall to wall, just behind you, for ten seconds
  const B = boss, P = player, v = B.av; B.atk.hit = true;
  if (!v.s) { v.s = 1; const sw = B.A.swing.Sword_Attack; play(B.A, 'Sword_Attack', { fade: 0.3, speed: sw.wins[0][0] / 1.15 }); warn(); sfx.smp(['giant_01', 'giant_04'], 0.8, 0.6); }
  if (B.at < 1.0) B.yaw = turn(B.yaw, toP, 3 * dt);
  if (!v.done && B.at > 1.15) { v.done = true; B.A.cur.timeScale = 0.9; const dir = fwdOf(B.yaw, new V3()), c = P.pos.clone().addScaledVector(dir, 7.5).setY(0), side = new V3(dir.z, 0, -dir.x), end = s => { const p = c.clone(); for (let k = 0; k < 60 && Math.hypot(p.x, p.z) < ARENA_R - 0.5; k++) p.addScaledVector(side, s); return p; };
    fwdOf(B.yaw, tmp).multiplyScalar(3.2).add(B.pos); const p0 = tmp.clone(); dustBurst(p0, 30, 6); shake(0.7, p0); sfx.boom(0.8); sfx.smp(['spell_fire_03', 'spell_fire_05'], 1, 0.7); G.real.explode(p0, 4, G.real.tint(G.fxC()), 1.2);
    fireLine(end(1), end(-1), 10, 1.2); }
  if (B.at > 2.7) return true;
}
// ---- the knight, last form
function clonesAtk(dt, d, toP) { // three shapes come at you one after another out of the dark.  Two are only shadow.  The one whose eyes are lit is him - and can be struck
  const B = boss, P = player, v = B.av; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.n = 0; v.real = Math.floor(Math.random() * 3); v.a0 = rnd(0, 6.283); v.t = 0; hideBoss(); }
  v.t += dt; const real = v.n === v.real;
  if (v.s === 1) { B.invuln = true; if (v.t > 0.42) { placeNear(v.a0 + v.n * 2.094 + rnd(-0.3, 0.3), 7.5); showBoss(); B.soul = real ? 1 : 0.03; play(B.A, 'Sword_Idle', { loop: true, fade: 0.05 }); if (real) sfx.glint(); v.s = 2; v.t = 0; v.hit = false; } }
  else if (v.s === 2) { B.invuln = !real; B.yaw = turn(B.yaw, toP, 6 * dt); if (v.t > (real ? 0.62 : 0.42)) { v.s = 3; v.t = 0; v.yaw = B.yaw; play(B.A, 'Sword_Dash', { fade: 0.08, speed: 1.3 }); sfx.smp(['swing_01', 'swing_02'], 1, 0.6); sfx.whoosh(0.7, 150, 900, 0.4); } }
  else if (v.s === 3) { B.invuln = !real; bMove(v.yaw, 19, dt); B.trailOn = real; if (Math.random() < 0.7) smoke.spawn(B.pos.x + rnd(-0.5, 0.5), rnd(0.5, 2.8), B.pos.z + rnd(-0.5, 0.5), 0, 0.4, 0, rnd(0.5, 0.9), rnd(0.6, 1.1), 0.015, 0, 0.01, 0.4, 0, 0.5, 1.6);
    if (real && !v.hit && d < 2.4 * B.grow && hurtPlayer(30 * PH[B.phase].dmg, B.pos, { melee: true, knock: true })) v.hit = true;
    if (v.t > 0.72) { v.n++; if (v.n < 3) { hideBoss(); v.s = 1; v.t = 0; } else { B.soul = 1; v.s = 4; v.t = 0; play(B.A, 'Sword_Idle', { loop: true, fade: 0.2 }); } } }
  else if (v.t > 0.9) return true;
}
function chainAtk(dt, d, toP) { // gone - a cut from one side - gone - a cut from the other, faster - gone - and the third, which he holds for as long as it takes you to flinch
  const B = boss, P = player, v = B.av, CL = ['Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C']; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.n = 0; v.t = 0; v.wait = [0.4, 0.3, Math.random() < 0.65 ? rnd(0.75, 1.1) : 0.32]; hideBoss(); }
  v.t += dt;
  if (v.s === 1) { B.invuln = true; if (v.t > (v.n ? 0.24 : 0.42)) { placeNear(P.yaw + Math.PI + rnd(-1.7, 1.7), 3.5); showBoss(); const sw = B.A.swing[CL[v.n]]; v.hitT = v.wait[v.n]; v.reach = sw.reach; play(B.A, CL[v.n], { fade: 0.05, speed: (sw.wins[0][0] + 0.6 * (sw.wins[0][1] - sw.wins[0][0])) / v.hitT }); /* timed so the blade is well into its cut, not just starting, at the moment the blow counts */ v.s = 2; v.t = 0; v.hit = false; v.gl = false; } }
  else if (v.s === 2) { if (v.t < v.hitT) B.yaw = turn(B.yaw, toP, 5 * dt); B.windup = clamp(v.t / v.hitT, 0, 1);
    if (!v.gl && v.t > v.hitT - 0.42) { v.gl = true; tell(v.hitT - v.t); }
    if (v.t >= v.hitT && v.t < v.hitT + 0.2) { B.trailOn = true; if (!v.sw) { v.sw = true; sfx.smp(['swing_01', 'swing_02', 'swing_03'], 1, 0.55); } if (!v.hit && d < v.reach * B.grow && Math.abs(angDiff(B.yaw, toP)) < 1.2 && hurtPlayer(24 * PH[B.phase].dmg, B.pos, { melee: true })) v.hit = true; }
    if (v.t > v.hitT + 0.32) { v.n++; v.sw = false; if (v.n < 3) { hideBoss(); v.s = 1; v.t = 0; } else { v.s = 3; v.t = 0; } } }
  else if (v.t > 0.85) return true;
}
// ---- the Saint
function buildSaintProps() { // the beam of the armillary, and the two pools of moonlight that are the only shelter from the black rain
  const add = THREE.AdditiveBlending, bm = G.beam = new THREE.Group(), g1 = new THREE.CylinderGeometry(0.13, 0.13, 1, 12, 1, true); g1.rotateX(Math.PI / 2); g1.translate(0, 0, 0.5);
  const core = new THREE.Mesh(g1, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: add, depthWrite: false })); core.material.color.setRGB(4.2, 3.4, 1.6);
  const glow = new THREE.Mesh(g1, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, blending: add, depthWrite: false, side: THREE.DoubleSide })); glow.material.color.setRGB(2.2, 1.4, 0.4); glow.scale.set(4.2, 4.2, 1);
  bm.add(core, glow); bm.visible = false; bm.renderOrder = 7; core.frustumCulled = glow.frustumCulled = false; scene.add(bm);
  { const pts = [[0.05, 1.5], [0.32, 1.42], [0.52, 1.1], [0.62, 0.6], [0.78, 0.18], [1.0, 0]].map(q => new THREE.Vector2(q[0], q[1])), bg = new THREE.Group(); // the bell itself, hung in the air over her: a shape of light, swinging
    const shell = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: add, depthWrite: false, side: THREE.DoubleSide })); shell.material.color.setRGB(1.2, 1.35, 2.0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: add, depthWrite: false })); rim.rotation.x = Math.PI / 2; rim.material.color.setRGB(2.4, 2.6, 3.6);
    const clap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), rim.material); clap.position.y = 0.25; const piv = new THREE.Group(); piv.add(shell, rim, clap); piv.position.y = -1.5; bg.add(piv); bg.scale.setScalar(1.7); bg.visible = false; bg.renderOrder = 7; scene.add(bg); G.bell = bg; bg.userData = { shell, rim }; }
  G.safe = [0, 1].map(() => { const g = new THREE.Group(), dg = new THREE.CircleGeometry(1, 40); dg.rotateX(-Math.PI / 2);
    const disc = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, blending: add, depthWrite: false })); disc.material.color.setRGB(0.5, 0.62, 1.0); disc.position.y = 0.09;
    const sg = new THREE.CylinderGeometry(0.75, 1, 1, 32, 1, true); sg.translate(0, 0.5, 0); const shaft = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.11, blending: add, depthWrite: false, side: THREE.DoubleSide })); shaft.material.color.setRGB(0.6, 0.72, 1.0); shaft.scale.set(1, 16, 1);
    g.add(disc, shaft); g.visible = false; g.renderOrder = 6; scene.add(g); return g; });
}
function mirrorAtk(dt, d, toP) { // she goes down into her own reflection; the water behind you begins to move; she comes up out of it with the glaive already levelled
  const B = boss, P = player, v = B.av; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.t = 0; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.25 }); sfx.whoosh(0.5, 300, 60, 0.8); }
  v.t += dt;
  if (v.s === 1) { if (world.ripple && Math.random() < 0.5) world.ripple(B.pos.x + rnd(-1, 1), B.pos.z + rnd(-1, 1), 1.3); if (v.t > 0.55) { waterBurst(B.pos, 1.4); hideBoss(); v.s = 2; v.t = 0; v.tx = P.pos.x; v.tz = P.pos.z; } }
  else if (v.s === 2) { B.invuln = true; const bx = P.pos.x - Math.sin(P.yaw) * 3.3, bz = P.pos.z - Math.cos(P.yaw) * 3.3; if (v.t < 1.15) { const k = v.t < 0.45 ? 1 : 1 - Math.exp(-5 * dt); v.tx += (bx - v.tx) * k; v.tz += (bz - v.tz) * k; }
    if (v.t > 0.45) { if (world.ripple && Math.random() < 0.5) world.ripple(v.tx + rnd(-0.7, 0.7), v.tz + rnd(-0.7, 0.7), 1.3); if (Math.random() < 0.7) fire.spawn(v.tx + rnd(-0.6, 0.6), 0.1, v.tz + rnd(-0.6, 0.6), 0, rnd(0.8, 2.4), 0, rnd(0.4, 0.8), rnd(0.03, 0.06), 1.2, 1.6, 2.6, 0.9, -0.2, 0.2); }
    if (v.t > 1.5) { B.pos.set(v.tx, 0, v.tz); const r = Math.hypot(v.tx, v.tz); if (r > ARENA_R - 1) B.pos.multiplyScalar((ARENA_R - 1) / r); B.yaw = Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z); showBoss(); waterBurst(B.pos, 1.7); const sw = B.A.swing.Sword_Dash; play(B.A, 'Sword_Dash', { fade: 0.05, speed: sw.wins[0][0] / 0.42 }); tell(0.47); v.s = 3; v.t = 0; } }
  else { if (v.t < 0.42) B.yaw = turn(B.yaw, toP, 4 * dt); if (v.t > 0.36 && v.t < 0.72) bMove(B.yaw, 9, dt); if (v.t > 0.47 && v.t < 0.74) { B.trailOn = true; if (!v.hit && d < 3.7 && Math.abs(angDiff(B.yaw, toP)) < 1.1 && hurtPlayer(28 * PH[B.phase].dmg, B.pos, { melee: true, knock: true })) v.hit = true; } if (v.t > 1.6) return true; }
}
function bellAtk(dt, d, toP) { // the bell of the cathedral tolls three times, never to the same count, and each stroke sends a ring out across the water from where she stands
  const B = boss, v = B.av; B.atk.hit = true;
  const bl = G.bell; if (bl) { const k = clamp(B.at / 0.9, 0, 1) * (v.n >= 3 ? clamp(1 - (B.at - v.times[2]) / 0.8, 0, 1) : 1); v.sw = Math.max(0, (v.sw || 0) - dt * 1.6); bl.visible = k > 0.01; bl.position.set(B.pos.x, B.pos.y + (B.hoverY || 0) + 9.4, B.pos.z); bl.rotation.z = Math.sin(B.at * 5.5) * (0.1 + 0.5 * v.sw); bl.userData.shell.material.opacity = (0.16 + 0.5 * v.sw) * k; bl.userData.rim.material.opacity = (0.5 + 0.5 * v.sw) * k; }
  if (!v.s) { v.s = 1; v.n = 0; v.g = 0; sfx.bell(0.3, 196); const a = 1.75, b = a + rnd(0.55, 1.25); v.times = [a, b, b + rnd(0.45, 1.05)]; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.3 }); warn(); }
  B.yaw = turn(B.yaw, toP, 2 * dt);
  if (v.g < 3 && B.at > v.times[v.g] - 0.38) { v.g++; tell(0.38); B.flash = 0.12; v.sw = 0.6; }
  if (v.n < 3 && B.at > v.times[v.n]) { sfx.bell(0.75, [98, 82, 110][v.n]); sfx.bell(0.4, [196, 164, 220][v.n]); v.n++; v.sw = 1; play(B.A, 'Spell_Simple_Shoot', { fade: 0.08 }); const w = G.tide && G.tide.wave(B.pos, 12.5, 27, { col: [0.6, 0.72, 1.0], ink: [0.1, 0.15, 0.3], hk: 0.55 }); if (w) w.dmg = 20; shake(0.35); waterBurst(B.pos, 1.2, true); }
  if (v.n >= 3 && B.at > v.times[2] + 1.7) { if (bl) bl.visible = false; return true; }
}
function beamAtk(dt, d, toP) { // the rings line up and a hand of light goes round the hall like the hand of a clock - once, all the way
  const B = boss, P = player, v = B.av, bm = G.beam; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.dir = Math.random() < 0.5 ? 1 : -1; v.ang = toP - v.dir * 2.3; v.w = 0; v.sw = 0; v.cd = 0; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.3 }); warn(); sfx.smp(['metal_01', 'metal_02'], 0.6, 1.5); B.haloSpin = 4; }
  if (v.s === 1) { bm.visible = true; bm.position.set(B.pos.x, 1.2, B.pos.z); bm.rotation.y = v.ang; B.yaw = turn(B.yaw, v.ang, 5 * dt);
    if (B.at < 1.05) bm.scale.set(0.22, 0.22, 27); // a thread first: where it will start
    else { v.w = Math.min(2.5, v.w + 2.6 * dt); v.ang += v.dir * v.w * dt; v.sw += v.w * dt; const fl = 1 + 0.12 * Math.sin(G.time * 40); bm.scale.set(fl, fl, 27); if (!v.snd) { v.snd = true; sfx.whoosh(1, 300, 1200, 2.6); sfx.smp(['spell_fire_03', 'spell_fire_05'], 0.8, 1.3); }
      const da = Math.abs(angDiff(v.ang, toP)), lat = Math.sin(Math.min(da, 1.5)) * d; v.cd -= dt;
      if (da < 1.2 && lat < 0.8 && d < 27 && P.y < 1.3 && v.cd <= 0) { if (hurtPlayer(24 * PH[B.phase].dmg, B.pos, { unb: true, knock: true })) v.cd = 1.2; else if (P.iframe) v.cd = 0.45; }
      for (let i = 0; i < 2; i++) { const r = rnd(2, 24), x = B.pos.x + Math.sin(v.ang) * r, z = B.pos.z + Math.cos(v.ang) * r; fire.spawn(x, rnd(0.9, 1.5), z, rnd(-1.5, 1.5), rnd(0.5, 3), rnd(-1.5, 1.5), rnd(0.3, 0.7), rnd(0.03, 0.07), 4, 3, 1, 1, 6, 0.5); if (world.ripple && Math.random() < 0.15) world.ripple(x, z, 1); }
      if (v.sw > 6.9) { bm.visible = false; v.s = 2; v.t = 0; B.haloSpin = 1; } } }
  else { v.t += dt; B.yaw = turn(B.yaw, toP, 3 * dt); if (v.t > 1.0) return true; }
}
function lancesAtk(dt) { // lances of light, drawn on the floor before they fall: an upright cross, and then - turned an eighth - a slanted one, on wherever you have run to
  const B = boss, P = player, v = B.av; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.n = 0; v.rot = rnd(0, 0.7); play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.3 }); warn(); sfx.glint(); }
  while (v.n < 2 && B.at > 0.4 + v.n * 1.3) { const base = v.rot + v.n * Math.PI / 4, c = P.pos.clone().setY(0), mk = p => { hazards.push({ pos: p, r: 1.5, t: 0, delay: 1.15, dmg: 22, lance: true }); rings.disc(p, 1.5, 1.15); };
    mk(c); for (let arm = 0; arm < 4; arm++) for (let k = 1; k <= 3; k++) { const a = base + arm * Math.PI / 2; mk(new V3(c.x + Math.sin(a) * k * 2.9, 0, c.z + Math.cos(a) * k * 2.9)); }
    play(B.A, 'Spell_Simple_Shoot', { fade: 0.1 }); v.n++; }
  if (B.at > 0.4 + 1.3 + 1.15 + 1.0) return true;
}
// a wave that comes from the far wall: it rises there, where you can see it, and crosses the whole hall toward you
function farWave(dir, speed, hk, dmg) { const R0 = 44.5, o = new V3(-Math.sin(dir) * (ARENA_R + 3 + R0), 0, -Math.cos(dir) * (ARENA_R + 3 + R0)), w = G.tide && G.tide.wave(o, speed, R0 + 2 * ARENA_R + 10, { r0: R0, hk }); if (w) w.dmg = dmg; return w; }
function swell(dir, k) { // the water piling up against the wall it will come from: spray, ripples, the floor trembling
  const cx = -Math.sin(dir) * (ARENA_R - 1), cz = -Math.cos(dir) * (ARENA_R - 1), sx = Math.cos(dir), sz = -Math.sin(dir);
  for (let n = 0; n < 3; n++) { const u = rnd(-13, 13), b = Math.abs(u) * Math.abs(u) / 26; G.real.mist(cx + sx * u + Math.sin(dir) * b, rnd(0.4, 1.2 + 2.6 * k), cz + sz * u + Math.cos(dir) * b, rnd(2.2, 3.8), rnd(0.8, 1.4), 0.22); if (world.ripple && Math.random() < 0.5) world.ripple(cx + sx * u + Math.sin(dir) * (b + rnd(0, 4)), cz + sz * u + Math.cos(dir) * (b + rnd(0, 4)), 1.6); }
  G.trauma = Math.max(G.trauma, 0.06 + 0.1 * k);
}
function tsunamiAtk(dt, d, toP) { // the whole pool leans back to the wall behind her and then comes down the hall as one wave, taller than a man, wall to wall
  const B = boss, v = B.av; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.dir = toP; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.3 }); warn(); sfx.whoosh(1, 30, 160, 2.4); sfx.bell(0.5, 55); sfx.boom(0.4); ctext('巨　浪　將　至', 'bad'); }
  B.yaw = turn(B.yaw, v.dir, 3 * dt);
  if (!v.done) { B.coc = Math.min(0.42, (B.coc || 0) + dt * 0.35); swell(v.dir, clamp(B.at / 1.5, 0, 1)); }
  if (!v.done && B.at > 1.5) { v.done = true; play(B.A, 'Spell_Simple_Shoot', { fade: 0.1 }); farWave(v.dir, 10.5, 1.75, 30); shake(0.6); sfx.boom(0.7); sfx.splash(0.6); sfx.whoosh(1, 40, 260, 3); }
  if (v.done) B.coc = Math.max(0, (B.coc || 0) - dt);
  if (B.at > 4.2) { B.coc = 0; return true; }
}
function blackRainAtk(dt, d, toP) { // it rains black, everywhere, and the rain eats at you.  Only where the moon still falls through is it dry - and the moon does not keep still
  const B = boss, P = player, v = B.av, S = G.safe, T0 = 1.4, T1 = 7.6; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.fl = 0; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.3 }); warn(); sfx.whoosh(0.8, 40, 200, 2.2);
    v.z = [0, 1].map(i => { const a = rnd(0, 6.283), r = i ? rnd(6, 11) : 4.2; return { x: clamp(P.pos.x + Math.sin(a) * r, -14, 14), z: clamp(P.pos.z + Math.cos(a) * r, -14, 14), a: rnd(0, 6.283) }; }); }
  B.yaw = turn(B.yaw, toP, 2 * dt); const on = B.at > T0 && B.at < T1, k = clamp(B.at / 0.8, 0, 1) * clamp((T1 + 0.6 - B.at) / 0.6, 0, 1);
  world.dim = 1 - 0.5 * k; let safe = false;
  v.z.forEach((z, i) => { z.a += rnd(-1, 1) * dt; z.x += Math.sin(z.a) * 1.5 * dt; z.z += Math.cos(z.a) * 1.5 * dt; if (Math.hypot(z.x, z.z) > ARENA_R - 5) z.a = Math.atan2(-z.x, -z.z);
    const g = S[i]; g.visible = k > 0.01; g.position.set(z.x, 0, z.z); g.scale.set(3.3, 1, 3.3); g.children[0].material.opacity = 0.5 * k; g.children[1].material.opacity = 0.055 * k; if (Math.hypot(P.pos.x - z.x, P.pos.z - z.z) < 3.2) safe = true; });
  if (B.at > 0.5 && B.at < T1) for (let i = 0; i < 40 * Q.parts * k; i++) { const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * 15, x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r; if (v.z.some(q => Math.hypot(x - q.x, z - q.z) < 3.1)) continue; { const y0 = rnd(4, 9); for (let q = 0; q < 3; q++) smoke.spawn(x, y0 + q * 0.22, z, 0.6, -22, 0, 0.42, 0.085 - q * 0.02, 0.004, 0.005, 0.014, 1, 0, 0, 1); } if (i % 9 === 0 && world.ripple) world.ripple(x, z, 0.5); }
  if (on && !safe && P.state !== 'dead' && !G.god) { P.hp -= 25.5 * PH[B.phase].dmg * dt; v.fl -= dt; if (v.fl <= 0) { v.fl = 0.7; G.flash = 0.18; grade.uniforms.uFlash.value.set(0.25, 0.1, 0.5, 0); ctext('黑雨侵蝕', 'bad'); } if (P.hp <= 0) killPlayer(); }
  if (B.at > T1 + 0.9) { for (const g of S) g.visible = false; world.dim = 1; return true; }
}
// =====================================================================
// how they end.  One slow take each, no cutting about, and nothing leaves the body but what the body itself turns into.
// =====================================================================
function dissolveStart() { // every surface of the body gets the same grain to break up along
  const B = boss, set = new Set(), add = o => o.traverse(x => { if (x.isMesh && x.material && !Array.isArray(x.material) && !x.material.isShaderMaterial) set.add(x.material); });
  add(B.A.root); if (B.q) { add(B.q.gown.mesh); if (B.q.gown.belt) add(B.q.gown.belt); for (const s of B.q.sleeves) add(s.mesh); }
  B.dz = [...set]; for (const mt of B.dz) { mt.userData.dz0 = [mt.alphaMap, mt.alphaTest]; mt.alphaMap = G.dzTex; mt.alphaTest = 0.02; mt.needsUpdate = true; }
}
function dissolveEnd() { const B = boss; if (!B.dz) return; for (const mt of B.dz) { const o = mt.userData.dz0; if (o) { mt.alphaMap = o[0]; mt.alphaTest = o[1]; mt.needsUpdate = true; } } B.dz = null; }
function plantSword() { // the greatsword, point down in the floor: the last thing of his that will be left standing
  const B = boss, sg = B.A.sword.group; sg.updateWorldMatrix(true, true); const cl = sg.clone(true), rm = []; cl.traverse(o => { if (o.isLight) rm.push(o); if (o.isMesh && o.material) { o.material = o.material.clone(); if (o.material.isMeshBasicMaterial) o.material.color.multiplyScalar(0.3); } }); rm.forEach(o => o.parent.remove(o));
  const ws = sg.getWorldScale(new V3()), ti = sg.children.indexOf(B.A.tip), tipL = ti >= 0 ? sg.children[ti].position.clone() : new V3(0, 1, 0), f = fwdOf(B.yaw, new V3());
  { const bi = sg.children.indexOf(B.A.base); if (ti >= 0 && bi >= 0) { const Lw = B.A.tip.getWorldPosition(new V3()).distanceTo(B.A.base.getWorldPosition(new V3())), Ll = tipL.distanceTo(sg.children[bi].position) || 1; ws.setScalar(Lw / Ll); } } // size it from the blade as it really stands in the world
  ws.multiplyScalar(0.6); /* in his last form the blade is six metres long: as a marker left standing it reads better at a little over half that */
  cl.scale.copy(ws); cl.quaternion.setFromUnitVectors(tipL.clone().normalize(), new V3(f.x * 0.07, -1, f.z * 0.07).normalize()); cl.position.set(B.pos.x + f.x * 1.15 * B.grow, tipL.length() * ws.y - 0.4, B.pos.z + f.z * 1.15 * B.grow);
  { const P = player, a = Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z) + 0.42, xw = new V3(1, 0, 0).applyQuaternion(cl.quaternion), cur = Math.atan2(xw.x, xw.z), want = Math.atan2(Math.cos(a), -Math.sin(a)); cl.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), want - cur)); } /* the flat of the blade toward where the camera will be */
  scene.add(cl); G.planted = cl; B.swordK = 0; sparks(tmp2.set(cl.position.x, 0.1, cl.position.z), 40, [3, 2, 1], 7); dustBurst(tmp2, 16, 3); sfx.smp(['metal_01', 'metal_03'], 0.9, 0.6); sfx.boom(0.4); shake(0.4);
}
function dropMask() { // what is left of the mask comes away whole and falls into the water
  const B = boss, pc = B.q.parts, src = pc.crackMesh; src.updateWorldMatrix(true, false); const mt = pc.porcelain.clone(); mt.alphaTest = 0.724;
  const m = new THREE.Mesh(src.geometry, mt); src.matrixWorld.decompose(m.position, m.quaternion, m.scale); scene.add(m); G.maskProp = { m, vy: 0.6, t: 0 }; B.maskOff = true;
  sfx.smp(['stones_01', 'stones_03'], 0.7, 2.0); sfx.glint();
}
function blowPiece(objs, big, bone) { // a piece of his armour bursts off him in fire: the piece is gone, burning scraps of it fly, and he reels
  const B = boss, list = (Array.isArray(objs) ? objs : [objs]).filter(o => o && o.visible !== false); if (!list.length && !bone) return;
  const p = (list[0] || B.A.bones[bone]).getWorldPosition(new V3()), T = G.real.tint(B.glowC), out = tmp2.subVectors(p, B.pos).setY(0); if (out.lengthSq() < 0.01) fwdOf(B.yaw + Math.PI, out); out.normalize();
  for (const o of list) { o.visible = false; (B.blown = B.blown || []).push(o); }
  G.real.explode(p, big ? 4.2 : 2.6, T, p.y); for (let i = 0; i < (big ? 5 : 3); i++) G.real.lick(p.x, p.y, p.z, out.x * rnd(2, 6) + rnd(-2, 2), rnd(1, 5), out.z * rnd(2, 6) + rnd(-2, 2), rnd(0.8, 1.4), rnd(0.5, 0.8), T, { a: 0.6 });
  sparks(p, big ? 90 : 50, [3.6, 2.0, 0.8], 11, out); G.real.soot(p.x, p.y + 0.4, p.z, big ? 2.4 : 1.6, 2.2, 0.35);
  for (let i = 0; i < (big ? 6 : 4); i++) { const m = new THREE.Mesh(G.debrisGeo, G.debrisMat); m.scale.set(rnd(0.12, 0.3), rnd(0.03, 0.07), rnd(0.12, 0.26)).multiplyScalar(B.grow); m.position.copy(p); m.castShadow = true; scene.add(m);
    G.debris.push({ m, v: new V3(out.x * rnd(2, 7) + rnd(-2.5, 2.5), rnd(3, 8), out.z * rnd(2, 7) + rnd(-2.5, 2.5)), w: new V3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), hot: 1 }); }
  B.spasm = 1; B.kb = big ? 3.2 : 1.8; B.kbYaw = Math.atan2(-out.x, -out.z); G.fl.color.setRGB(1, 0.6, 0.3); G.fl.position.copy(p); G.fl.intensity = big ? 90 : 55;
  sfx.boom(big ? 0.8 : 0.5); sfx.smp(['metal_01', 'metal_02', 'metal_03'], 0.9, rnd(0.6, 0.9)); sfx.smp(['spell_fire_03', 'spell_fire_05'], 0.7, 1.1); sfx.smp(['creature_hurt_01', 'creature_hurt_02'], 0.7, 0.5); shake(big ? 0.7 : 0.45);
}
function updateDebris(dt) { for (const d of G.debris) { if (d.rest) continue; d.v.y -= 20 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt;
    if (d.hot > 0 && Math.random() < 0.5) { d.hot -= dt * 0.5; fire.spawn(d.m.position.x, d.m.position.y, d.m.position.z, rnd(-0.3, 0.3), rnd(0.3, 1.2), rnd(-0.3, 0.3), rnd(0.3, 0.6), rnd(0.06, 0.14), 3.4, 1.4, 0.3, 0.8, 0, 0.6, -0.6); }
    if (d.m.position.y < 0.05) { d.m.position.y = 0.05; if (d.v.y < -4) { d.v.y *= -0.3; d.v.x *= 0.5; d.v.z *= 0.5; d.w.multiplyScalar(0.4); sparks(d.m.position, 6, [3, 1.8, 0.7], 3); sfx.smp(['metal_01', 'metal_02', 'metal_03'], 0.3, rnd(1.2, 1.6)); } else { d.rest = true; d.m.rotation.x = 0; d.m.rotation.z = 0; } } } }
function dropGlaive() { // she opens her hand and walks away from it: the glaive tips out of her fingers, falls, and lies in the water
  const B = boss, sg = B.A.sword.group; sg.updateWorldMatrix(true, true); const cl = sg.clone(true), rm = []; cl.traverse(o => { if (o.isLight) rm.push(o); if (o.isMesh && o.material) { o.material = o.material.clone(); if (o.material.isMeshBasicMaterial) o.material.color.multiplyScalar(0.3); } }); rm.forEach(o => o.parent.remove(o));
  sg.matrixWorld.decompose(cl.position, cl.quaternion, cl.scale); const piv = new THREE.Group(); scene.add(piv); piv.add(cl); cl.updateWorldMatrix(true, true); G.planted = piv;
  { const ax = new V3(0, 1, 0).applyQuaternion(cl.quaternion).normalize(), bc = new THREE.Box3().setFromObject(cl).getCenter(new V3()), c0 = cl.position.clone().addScaledVector(ax, bc.sub(cl.position).dot(ax)) /* the middle of the shaft itself */, flat = ax.clone().setY(0); if (flat.lengthSq() < 0.02) flat.copy(fwdOf(B.yaw + 1.2, new V3())); flat.normalize();
    G.glaiveFall = { t: 0, cl, c0, c1: new V3(c0.x + flat.x * 0.5, 0.09, c0.z + flat.z * 0.5), off: cl.position.clone().sub(c0), q0: cl.quaternion.clone(), qa: new THREE.Quaternion().setFromUnitVectors(ax, flat), done: false }; } B.swordK = 0; sfx.smp(['metal_01', 'metal_02'], 0.5, 1.3);
}
function bossDeath(dt, toP) {
  const B = boss, t = B.t, m = B.mv, fx = B.fxOnce, once = (key, at, fn) => { if (!fx[key] && t >= at) { fx[key] = 1; fn(); } }, c = B.glowC, Q2 = B.q;
  B.invuln = true; B.flyTarget = 0; B.pitch = 0; m.hover = Math.max(0, m.hover - dt * 1.4); m.halo = Math.max(0, m.halo - dt * 0.9); B.wingF = 0.25; B.coc = 0;
  if (B.pos.y > 0) B.pos.y = Math.max(0, B.pos.y - 6 * dt);
  const DS = B.h ? 8.6 : Q2 ? 10.4 : 9.2, DE = B.h ? 11.4 : Q2 ? 15.0 : 13.8, TG = B.h ? 20.4 : Q2 ? 16.6 : 15.6, bones = B.A.bones, BN = ['Head', 'Spine2', 'Spine', 'Hips', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftLeg', 'RightLeg', 'LeftHand', 'RightHand'];
  once('stagger', 0, () => { play(B.A, 'Hit_Chest', { fade: 0.1, speed: 0.3 }); B.kb = 4; B.kbYaw = B.yaw + Math.PI; });
  if (B.kb > 0.05) { bMove(B.kbYaw, B.kb, dt); B.kb *= Math.exp(-3.5 * dt); }
  updateDebris(dt);
  if (G.glaiveFall && !G.glaiveFall.done) { const gf = G.glaiveFall; gf.t += dt; const k0 = clamp((gf.t - 0.12) / 0.85, 0, 1), k = k0 * k0, q = _q1.identity().slerp(gf.qa, k), c = tmp.lerpVectors(gf.c0, gf.c1, k); // it leaves her hand slowly and lands fast
    gf.cl.position.copy(gf.off).applyQuaternion(q).add(c); gf.cl.quaternion.copy(q).multiply(gf.q0);
    if (k0 >= 1) { gf.done = true; waterBurst(gf.c1, 1.3); waterBurst(gf.c1, 0.7, true); if (world.ripple) world.ripple(gf.c1.x, gf.c1.z, 2.2); sfx.smp(['metal_01', 'metal_03'], 0.8, 0.8); sfx.clang(0.35, 0.7); } }
  if (B.h) huntDeath(t, dt, once);
  else if (!Q2) { // ---- the knight: the armour bursts off him plate by plate, each one staggering him; then the sword into the floor, down on one knee behind it, the last fire in him going out - and ash
    once('p1', 1.2, () => blowPiece(B.x2[1], false, 'LeftForeArm')); once('p2', 1.9, () => blowPiece(B.x2[2], false, 'RightForeArm'));
    once('p3', 2.7, () => blowPiece(B.pauld[0])); once('p4', 3.4, () => blowPiece(B.pauld[1]));
    once('p5', 4.2, () => blowPiece([...B.x3, B.back], false, 'Spine1'));
    once('p6', 5.0, () => { blowPiece([B.x2[0], B.rift], true); m.rift = 0; startRoar(1.3); sfx.roar(0.6, 1.4, 0.6); });
    once('p7', 5.9, () => blowPiece([B.headG, B.hipsG], true));
    if (t > 1.2 && t < 6.2 && Math.random() < 0.3) { const b = bones[BN[Math.random() * BN.length | 0]].getWorldPosition(tmp2); fire.spawn(b.x, b.y, b.z, rnd(-0.5, 0.5), rnd(0.5, 2), rnd(-0.5, 0.5), rnd(0.3, 0.7), rnd(0.2, 0.4), c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 0.6, 0, 0.6, -0.6); }
    once('kneel', 6.5, () => { play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 0.8, speed: 0.5 }); sfx.smp(['giant_02', 'giant_04'], 0.8, 0.5); });
    once('plant', 7.2, () => plantSword());
    if (t > 7.2) B.headDown = Math.min(1, (B.headDown || 0) + dt * 0.5);
    B.dg = t < 7.2 ? 1 : Math.max(0, 1 - (t - 7.2) / 2.2) * (0.72 + 0.28 * Math.sin(t * 11) * Math.sin(t * 6.7));
    B.crackI = Math.max(0, B.crackI - dt * 0.12);
    if (t > 5) { m.tatter = Math.min(1, m.tatter + dt * 0.45); m.dark = Math.max(0, m.dark - dt * 0.3); }
    once('relight', DE + 0.3, () => { world.setMood(1); for (const b of world.braziers) b.pop = 1; sfx.bell(0.5, 73); });
  } else { // ---- the Saint: she lets the glaive go, turns her back on you and goes toward the altar, kneels as she knelt when you found her - and the bell tolls three times: for the rings, for the mask, for her
    B.dg = 1; const al = world.altarRing ? world.altarRing.userData.home : tmp3.set(0, 0, -30), aA = Math.atan2(al.x - B.pos.x, al.z - B.pos.z), bl = G.bell;
    once('drop', 1.2, () => { dropGlaive(); play(B.A, 'Idle_Loop', { loop: true, fade: 0.8, speed: 0.5 }); });
    if (t > 1.8 && t < 5.2) { B.yaw = turn(B.yaw, aA, 1.5 * dt); if (t > 2.6 && Math.abs(angDiff(B.yaw, aA)) < 0.9) { bMove(B.yaw, 1.5, dt); if (world.ripple && Math.random() < 0.15) world.ripple(B.pos.x, B.pos.z, 1.1); } }
    if (t > 2) { m.pool = Math.max(0, m.pool - dt * 0.3); m.dark = Math.max(0, m.dark - dt * 0.22); }
    once('kneel', 5.2, () => { play(B.A, 'Crouch_Idle_Loop', { loop: true, fade: 1.0, speed: 0.4 }); waterBurst(B.pos, 0.9); });
    if (t > 5.2) B.headDown = Math.min(0.16, (B.headDown || 0) + dt * 0.3);
    if (bl) { const k = clamp((t - 5.8) / 0.8, 0, 1) * clamp((DE - t) / 1.2, 0, 1); B.bsw = Math.max(0, (B.bsw || 0) - dt * 1.3); bl.visible = k > 0.01; bl.position.set(B.pos.x, 9.6, B.pos.z); bl.rotation.z = Math.sin(t * 5.5) * (0.06 + 0.5 * B.bsw); bl.userData.shell.material.opacity = (0.2 + 0.5 * B.bsw) * k; bl.userData.rim.material.opacity = (0.5 + 0.5 * B.bsw) * k; }
    const toll = n => { B.bsw = 1; sfx.bell(0.8, [98, 82, 110][n]); sfx.bell(0.45, [196, 164, 220][n]); shake(0.3); if (G.tide) G.tide.wave(B.pos, 10, 22, { col: [0.6, 0.72, 1.0], ink: [0.1, 0.15, 0.3], hk: 0.4 }); G.flash = 0.3; grade.uniforms.uFlash.value.set(0.6, 0.7, 1, 0); };
    const motes = (p, n, r) => { for (let i = 0; i < n * Q.parts; i++) fire.spawn(p.x + rnd(-r, r), p.y + rnd(-r, r), p.z + rnd(-r, r), rnd(-0.5, 0.5), rnd(0.8, 3), rnd(-0.5, 0.5), rnd(1.4, 3), rnd(0.03, 0.07), 1.5, 1.8, 2.7, 0.9, -0.3, 0.15); };
    once('toll1', 6.8, () => { toll(0); world.setMood(1); world.dim = 1; motes(Q2.ecl.pos, 160, 2.4); });        // the first: the rings and the dark thing in front of the moon go up as light
    if (t > 6.8) { m.wing = Math.max(0, m.wing - dt * 1.2); m.spread = Math.max(0, m.spread - dt * 1.2); B.haloK = Math.max(0, B.haloK - dt * 0.9); }
    once('toll2', 8.5, () => { toll(1); B.maskOff = true; motes(Q2.head, 110, 0.3); sfx.glint(); });                 // the second: the mask
    if (B.maskOff && t < DE && Math.random() < 0.7) { const h = Q2.head; fire.spawn(h.x + rnd(-0.08, 0.08), h.y + 0.1 + rnd(-0.08, 0.08), h.z + rnd(-0.08, 0.08), rnd(-0.2, 0.2), rnd(0.1, 0.6), rnd(-0.2, 0.2), rnd(0.5, 1.0), rnd(0.05, 0.1), 1.6, 1.9, 2.8, 0.7, -0.1, 0.2); }
    once('toll3', 10.2, () => toll(2));                                                                              // the third: herself
    if (world.ripple && Math.random() < 0.05) world.ripple(B.pos.x + rnd(-1.5, 1.5), B.pos.z + rnd(-1.5, 1.5), 1);
  }
  once('dz', DS, () => { dissolveStart(); sfx.whoosh(0.6, 400, 120, 4); });
  if (t > DS && B.dz) { const k = clamp((t - DS) / (DE - DS), 0, 1); for (const mt of B.dz) mt.alphaTest = 0.02 + 1.02 * k; if (Q2) B.dg = 1 - k; else if (!B.h) m.wing = Math.max(0, 1 - k * 1.6);
    if (k < 1) for (let i = 0; i < 5 * Q.parts; i++) { const b = bones[BN[Math.random() * BN.length | 0]].getWorldPosition(tmp2);
      if (Q2) fire.spawn(b.x + rnd(-0.4, 0.4), b.y + rnd(-0.4, 0.5), b.z + rnd(-0.4, 0.4), rnd(-0.3, 0.3), rnd(1.2, 3.2), rnd(-0.3, 0.3) - 0.6, rnd(1.6, 3.2), rnd(0.03, 0.07), 1.5, 1.8, 2.7, 0.9, -0.3, 0.15);
      else if (!B.h) { const sn = 1; smoke.spawn(b.x + rnd(-0.4, 0.4), b.y + rnd(-0.4, 0.5), b.z + rnd(-0.4, 0.4), 1.6 + rnd(-0.4, 0.8), rnd(0.1, 0.9), rnd(-0.5, 0.5), rnd(1.4, 2.6), rnd(0.05, 0.16), 0.22 * sn, 0.2 * sn * 1.05, 0.19 * sn * 1.15, 0.8, 0.4, 0.3, 1.5); } } }
  once('won', TG, () => { B.won = true; victory(); });
}
// which way to look from: the first of a few bearings round the subject from which nothing in the hall stands between it and the lens
function clearBearing(c, a0, r, y, drift = 0) {
  if (!G.occ) { const skip = new Set(); for (const A of [player.A, boss.A]) A.root.traverse(o => skip.add(o)); G.occ = []; scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.frustumCulled && !skip.has(o) && o.material && !o.material.transparent && !o.material.isShaderMaterial && o.visible) G.occ.push(o); }); G.ray = new THREE.Raycaster(); }
  const from = new V3(c.x, 1.9, c.z), to = new V3(), d = new V3(), blocked = a => { let rr = r; to.set(c.x + Math.sin(a) * rr, y, c.z + Math.cos(a) * rr); const h = Math.hypot(to.x, to.z); if (h > 22) { to.x *= 22 / h; to.z *= 22 / h; } d.subVectors(to, from); const L = d.length(); if (L < 4) return true; G.ray.set(from, d.multiplyScalar(1 / L)); G.ray.far = L + 0.6; return G.ray.intersectObjects(G.occ, false).length > 0; };
  for (const da of [0.5, -0.5, 0.95, -0.95, 0.1, 1.5, -1.5, 2.2, -2.2, 3.0]) if (!blocked(a0 + da) && !blocked(a0 + da + drift) && !blocked(a0 + da + drift * 0.5)) return a0 + da;
  return a0 + 0.5;
}
const v9 = new THREE.Vector3();
function deathCine() { // one take, never a cut: it starts wide and comes slowly in, drifting a little to one side
  const B = boss, P = player, a0 = Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z), tp = new V3(), tq = new V3(), c = new V3().copy(B.pos), aK = B.q ? 0 : clearBearing(B.pos, a0, 10.4, 1.8, -0.36); G.deathA = aK; let first = true, aQ = null;
  startCine(B.q ? 17.6 : B.h ? 21.6 : 16.6, (t, p, l) => { c.lerp(B.pos, first ? 1 : 0.04); // follows her as she walks, without jolting when he is knocked about
    if (B.q) { const al = world.altarRing ? world.altarRing.userData.home : tq.set(0, 0, -30), aA = Math.atan2(al.x - c.x, al.z - c.z), k = ease(clamp((t - 1.5) / 4.5, 0, 1)), a = a0 + angDiff(a0, (aQ == null ? (aQ = clearBearing(tp.set(c.x + Math.sin(aA) * 3.4, 0, c.z + Math.cos(aA) * 3.4), aA + 0.4, 8, 1.7, -0.14)) : aQ)) * k - (t > 6 ? (t - 6) * 0.012 : 0), r = 9.6 - Math.min(t, 10) * 0.33, up = clamp((t - 11.2) / 5, 0, 1); // it comes round as she turns, so that when she kneels to the altar you are looking at her face, not her back
      tp.set(c.x + Math.sin(a) * r, 1.7 + up * 0.8, c.z + Math.cos(a) * r); tq.set(c.x, 1.7 + up * up * 8, c.z); }
    else { const a = aK - t * 0.022, gw = B.h && B.h.gw, kw = gw ? ease((t - 9.8) / 2.6) : 0, r = B.h ? 10.4 - Math.min(t, 8) * 0.4 + kw * 5.2 : 10.4 - Math.min(t, 11) * 0.4; tp.set(c.x + Math.sin(a) * r, 1.8 + kw * 0.5, c.z + Math.cos(a) * r); tq.set(c.x, 1.7, c.z); if (gw) { v9.set(gw.pos.x - c.x, 0, gw.pos.z - c.z); const L = v9.length(); if (L > 9) v9.multiplyScalar(9 / L); tq.addScaledVector(v9, kw * 0.7); tq.y += kw * 1.1; } } /* and when the thing stands up out of him, it is that we look at */
    const rr = Math.hypot(tp.x, tp.z); if (rr > 22) { tp.x *= 22 / rr; tp.z *= 22 / rr; } p.lerp(tp, first ? 1 : 0.06); l.lerp(tq, first ? 1 : 0.06); first = false;
  }, 0.2, () => { if (boss.won) victoryCine(); });
}
// ---- the Saint's answer to distance: not a dive, a sentence passed from above
function judgeAtk(dt, d, toP) { // she rises against the window, a black shape on the moon, and the moon comes down in shafts - each where you are - and the last one wide
  const B = boss, P = player, v = B.av, ALT = 7.5; B.atk.hit = true;
  if (!v.s) { v.s = 1; v.n = 0; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.4 }); warn(); sfx.bell(0.4, 98); sfx.whoosh(0.7, 60, 300, 1.6); }
  B.yaw = turn(B.yaw, toP, 2.5 * dt);
  if (v.s === 1) { B.pos.y = Math.min(ALT, B.pos.y + 4.4 * dt); if (world.ripple && Math.random() < 0.3) world.ripple(B.pos.x + rnd(-1, 1), B.pos.z + rnd(-1, 1), 1.2); if (B.pos.y >= ALT) { v.s = 2; v.t = 0; v.next = 0.3; } }
  else if (v.s === 2) { v.t += dt; B.pos.y = ALT + Math.sin(v.t * 1.6) * 0.25;
    if (v.n < 7 && v.t > v.next) { const last = v.n === 6, p = P.pos.clone().setY(0); if (!last) { p.x += rnd(-0.6, 0.6); p.z += rnd(-0.6, 0.6); } const r = last ? 4.3 : 2.0, dl = last ? 1.35 : 0.85;
      hazards.push({ pos: p, r, t: 0, delay: dl, dmg: last ? 34 : 22, lance: true, big: last }); rings.disc(p, r, dl); play(B.A, 'Spell_Simple_Shoot', { fade: 0.1 }); sfx.glint(); v.n++; v.next = v.t + (v.n === 6 ? 0.9 : 0.55); }
    if (v.n >= 7 && v.t > v.next + 1.5) { v.s = 3; v.t = 0; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.4 }); } }
  else { v.t += dt; B.pos.y = Math.max(0, B.pos.y - 3.4 * dt); if (B.pos.y <= 0 && !v.land) { v.land = v.t; waterBurst(B.pos, 1.0); } if (v.land && v.t > v.land + 1.3) return true; } // she comes down slowly, and is slow to gather herself: this is the opening
}
function tell(lead, unb) { // only a glint along the edge and the ring of the steel; the warning itself is in the body - see the coil in roarPose
  const t2 = boss.A.bt, c = unb ? [3.4, 0.3, 0.2] : [3, 2.7, 2.3]; fire.spawn(t2.x, t2.y, t2.z, 0, 0, 0, 0.14, 0.9, c[0], c[1], c[2], 0.9); sfx.glint();
}
function faceOff() { // the change is over: the two of them stand apart again, facing, and he gives you a breath before the first blow
  const B = boss, P = player, dir = tmp.subVectors(P.pos, B.pos).setY(0); if (dir.lengthSq() < 0.01) dir.set(0, 0, 1); dir.normalize();
  const to = new V3().copy(B.pos).addScaledVector(dir, 10).setY(0); if (Math.hypot(to.x, to.z) > ARENA_R - 2.5) { dir.copy(B.pos).setY(0).multiplyScalar(-1); if (dir.lengthSq() < 0.01) dir.set(0, 0, 1); dir.normalize(); to.copy(B.pos).addScaledVector(dir, 10).setY(0); }
  B.pos.y = 0; B.yaw = Math.atan2(dir.x, dir.z); B.cd = 2.8; B.reactCd = 3.2; B.farT = 0; B.cdBonus = 0; B.hitN = 0;
  if (P.state !== 'dead') { P.pos.copy(to); P.y = 0; P.imp.set(0, 0, 0); P.yaw = Math.atan2(-dir.x, -dir.z); P.inv = Math.max(P.inv, 1.8); P.st = P.maxSt; cam.yaw = P.yaw + Math.PI; cam.pitch = 0.16; }
  clearHazards(); clearBombs();
}
function skipTrans() { // run the rest of a transformation at once, in silence
  const B = boss; if (B.state !== 'trans' || !G.cine || B.t < 1.2) return false;
  const ms = sfx.master, vol = ms ? ms.gain.value : 0; if (ms) ms.gain.value = 0; const was = G.manual; G.manual = true; let n = 0;
  while (B.state === 'trans' && n++ < 4000) { G.fakeNow = (G.fakeNow || performance.now()) + 33; tick(1 / 30, G.fakeNow, true); }
  G.manual = was; G.hitstop = 0; G.slowT = 0; G.last = performance.now(); if (G.cine) G.cine.t = G.cine.dur; G.fade = 0.2; if (ms) setTimeout(() => { ms.gain.value = vol; }, 500); return true;
}
function tideAtk(dt, d, toP) { // she calls the black water in from the wall behind her: one wall of it crosses the floor, then another - go through it, not away from it
  const B = boss, v = B.av;
  if (!v.s) { v.s = 1; v.n = 0; v.dir = toP; play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.3 }); warn(); sfx.whoosh(0.7, 40, 200, 1.1); sfx.boom(0.3); ctext('黑　潮　將　至', 'bad'); }
  if (v.n < 2) { B.coc = Math.min(0.32, (B.coc || 0) + dt * 0.5); swell(v.dir, 0.5); } else B.coc = Math.max(0, (B.coc || 0) - dt * 1.5);
  while (v.n < 2 && B.at > 1.2 + v.n * 1.6) { v.n++; play(B.A, 'Spell_Simple_Shoot', { fade: 0.1 }); farWave(v.dir, 10, 1.0, 24); B.coc = 0.05; sfx.whoosh(1, 50, 300, 2.4); sfx.splash(0.5); shake(0.3); }
  if (B.at > 1.2 + 1.6 + 2.0) { B.coc = 0; return true; }
}
function maelAtk(dt) { // the water turns under your feet and drags you to the middle of it; then the middle comes up
  const B = boss, P = player, v = B.av;
  if (!v.s) { v.s = 1; v.c = P.pos.clone().setY(0); play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.3 }); warn(); rings.disc(v.c, 4.4, 2.4); sfx.whoosh(0.8, 40, 200, 2.2); }
  if (B.at < 2.4) { const dx = v.c.x - P.pos.x, dz = v.c.z - P.pos.z, d = Math.hypot(dx, dz); if (d < 7 && d > 0.3 && P.state !== 'dead') { const pull = 1.0 + 2.2 * (1 - d / 7); P.pos.x += dx / d * pull * dt; P.pos.z += dz / d * pull * dt; }
    if (world.ripple && Math.random() < 0.3) world.ripple(v.c.x + rnd(-3, 3), v.c.z + rnd(-3, 3), 1); }
  else if (!v.boom) { v.boom = true; play(B.A, 'Spell_Simple_Shoot', { fade: 0.1 }); aoe(v.c.clone(), 4.4, 34); }
  if (B.at > 3.6) return true;
}
function blinkAtk(dt) {
  const B = boss, P = player, v = B.av;
  if (!v.s) { v.s = 1; B.hidden = true;  smokePuff(B.pos, 40); sfx.whoosh(0.7, 80, 300, 0.6); }
  B.invuln = true;
  if (B.at > 0.6) {
    const a = P.yaw + Math.PI + rnd(-0.9, 0.9); B.pos.set(P.pos.x + Math.sin(a) * 4.0, 0, P.pos.z + Math.cos(a) * 4.0);
    const r = Math.hypot(B.pos.x, B.pos.z); if (r > ARENA_R - 1) B.pos.multiplyScalar((ARENA_R - 1) / r);
    B.yaw = Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z); B.hidden = false; B.A.root.visible = true; B.invuln = false; smokePuff(B.pos, 40); sfx.roar(0.4, 0.5, 1.5);
    startBossAtk(BATK.blinkSlash); return false;
  }
}
function clearHazards() { if (boss && boss.h) huntClear(); hazards.length = 0; clearBombs(); if (G.smolder) G.smolder.length = 0; for (const p of projectiles) { scene.remove(p.m); p.m.material.dispose(); p.m.geometry.dispose(); } projectiles.length = 0; rings.clear(); if (G.walls) { for (const w of G.walls) w.ctl.dead = true; G.walls.length = 0; } if (G.tide) G.tide.clear(); }
function updateHazards(dt) {
  const P = player, c = boss.glowC; updateBombs(dt); updateWalls(dt); vfx.water = !!(boss.q && boss.phase === 3);
  for (let i = G.smolder.length - 1; i >= 0; i--) { // ground heating up before it erupts: glow creeping outward, sparks jumping, smoke
    const m = G.smolder[i]; m.t += dt; const k = Math.min(1, m.t / m.dur), n = (0.5 + 2.2 * k * k) * m.r * Q.parts * dt * 60 * (vfx.water ? 0.5 : 0.14);
    for (let j = 0; j < n; j++) { const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * m.r * (0.35 + 0.65 * k);
      fire.spawn(m.pos.x + Math.sin(a) * r, 0.05, m.pos.z + Math.cos(a) * r, 0, rnd(0.2, 0.8 + 3 * k), 0, rnd(0.25, 0.6), rnd(0.12, 0.3), c[0] * (0.6 + k), c[1] * (0.6 + k), c[2] * (0.6 + k), 0.5 + 0.4 * k, 0, 1, -0.6);
      if (Math.random() < 0.25 * k) fire.spawn(m.pos.x + Math.sin(a) * r, 0.1, m.pos.z + Math.cos(a) * r, rnd(-1, 1), rnd(2, 5), rnd(-1, 1), rnd(0.3, 0.6), 0.05, c[0] * 2, c[1] * 2, c[2] * 2, 1, 12, 0.5); }
    if (Math.random() < 6 * dt) smoke.spawn(m.pos.x + rnd(-m.r, m.r) * 0.6, 0.2, m.pos.z + rnd(-m.r, m.r) * 0.6, 0, rnd(0.6, 1.4), 0, 1.2, 0.7, 0.03, 0.02, 0.02, 0.3, 0, 0.3, 2);
    if (k >= 1) G.smolder.splice(i, 1);
  }
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]; p.life -= dt; p.pos.addScaledVector(p.dir, p.speed * dt); p.m.position.copy(p.pos); p.m.material.opacity = Math.min(1, p.life * 2); if (p.m.material.uniforms) { p.m.material.uniforms.uO.value = Math.min(1, p.life * 2); p.m.material.uniforms.uT.value = G.time; }
    for (let j = 0; j < 4 * Q.parts; j++) { const u = rnd(-1.4, 1.4); fire.spawn(p.pos.x + p.dir.z * u, rnd(0, 1.4) * (1 - Math.abs(u) / 1.6), p.pos.z - p.dir.x * u, rnd(-0.5, 0.5), rnd(0, 2), rnd(-0.5, 0.5), 0.45, 0.4, c[0] * 1.5, c[1] * 1.5, c[2] * 1.5, 0.6, 0, 1, -0.6); }
    if (p.back) { if (boss.alive && !boss.invuln && !boss.hidden && dist2(p.pos, boss.pos) < 2.3 && boss.pos.y < 3) { hurtBoss(48, 22, p.pos.clone().setY(1.7), true); p.life = 0; } }
    else if (!p.hit && dist2(p.pos, P.pos) < 1.35 && P.y < 1) { if (hurtPlayer(18 * PH[boss.phase].dmg, tmp.copy(p.pos).addScaledVector(p.dir, -2), { proj: p })) p.hit = true; }
    if (p.life <= 0 || Math.hypot(p.pos.x, p.pos.z) > 24) { scene.remove(p.m); p.m.material.dispose(); p.m.geometry.dispose(); projectiles.splice(i, 1); }
  }
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i]; h.t += dt;
    if (h.t >= h.delay) {
      hazards.splice(i, 1); vfx.burst(h.pos, h.r, G.fxC(), 0, !!h.lance && !h.big); waterBurst(h.pos, 0.8, !!h.lance); if (h.lance) G.real.flames.add({ x: h.pos.x, y: 0, z: h.pos.z, w: h.big ? 3.4 : 1.1, h: h.big ? 16 : 12, up: 1, life: 0.5, fi: 0.03, fo: 0.35, a: 1.3, col: G.real.tint(G.fxC()) }); sfx.fire(0.35, 0.6); sfx.smp(['spell_fire_01', 'spell_fire_02', 'spell_fire_05'], 0.7, 1); shake(0.3, h.pos); rings.ring(h.pos, 0.3, h.r * 1.2, 0.4, [c[0] * 2, c[1] * 2, c[2] * 2], 1);
      for (let j = 0; j < 22 * Q.parts; j++) { const a = rnd(0, 6.28), r = rnd(0, h.r * 0.8); fire.spawn(h.pos.x + Math.sin(a) * r, rnd(0, 0.5), h.pos.z + Math.cos(a) * r, 0, rnd(5, 16), 0, rnd(0.3, 0.7), rnd(0.25, 0.6), c[0] * 1.4, c[1] * 1.4, c[2] * 1.4, 0.5, 0, 1.5, -0.6); }
      if (dist2(P.pos, h.pos) < h.r && P.y < 1.2) hurtPlayer(h.dmg * PH[boss.phase].dmg, h.pos, { unb: true });
    }
  }
}

// =====================================================================
// fx helpers
// =====================================================================
function shake(v, at) { if (at) v *= clamp(1.3 - dist2(at, player.pos) / 16, 0.25, 1); G.trauma = Math.min(1, Math.max(G.trauma, v)); }
function sparks(p, n, c, sp, dir) { // hot metal sparks: each one is a short streak that falls, bounces and cools
  n *= Q.parts;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.28), e = rnd(-0.5, 1.2), s = Math.pow(Math.random(), 1.6) * sp + sp * 0.15;
    let vx = Math.cos(a) * Math.cos(e) * s, vy = Math.sin(e) * s, vz = Math.sin(a) * Math.cos(e) * s;
    if (dir) { vx += dir.x * sp * 0.7; vz += dir.z * sp * 0.7; }
    const life = rnd(0.35, 1.1), size = rnd(0.022, 0.05), hot = rnd(0.7, 1.5);
    for (let k = 0; k < 4; k++) { const o = k * 0.011; fire.spawn(p.x - vx * o, p.y - vy * o, p.z - vz * o, vx, vy, vz, life, size * (1 - k * 0.2), c[0] * hot, c[1] * hot, c[2] * hot, 1 - k * 0.22, 15, 1.1); }
  }
  { const km = G.moon ? 0.35 : 1; fire.spawn(p.x, p.y, p.z, 0, 0, 0, 0.09, 1.15 * (G.moon ? 0.5 : 1), c[0] * km, c[1] * km, c[2] * km, 0.8); }
}
function impact(p, heavy, dir) { // light flash, lens kick, pressure ring, grit
  G.fl.color.setHex(0xffd6a0); G.fl.position.copy(p); G.fl.intensity = heavy ? 110 : 60; G.fovKick = Math.max(G.fovKick || 0, heavy ? 3.2 : 1.6);
  for (let i = 0; i < (heavy ? 10 : 5) * Q.parts; i++) smoke.spawn(p.x, p.y, p.z, rnd(-1.5, 1.5) + (dir ? dir.x * 2 : 0), rnd(-0.3, 1.5), rnd(-1.5, 1.5) + (dir ? dir.z * 2 : 0), rnd(0.4, 0.9), rnd(0.25, 0.5), 0.09, 0.085, 0.08, 0.35, 0, 2.5, 2.2);
  for (let i = 0; i < (heavy ? 16 : 6) * Q.parts; i++) smoke.spawn(p.x, p.y, p.z, rnd(-3, 3), rnd(0.5, 4.5), rnd(-3, 3), rnd(0.5, 1.1), rnd(0.025, 0.05), 0.03, 0.03, 0.03, 1, 13, 0.4);
  if (heavy) { tmp.copy(p); rings.ring(tmp, 0.2, 2.6, 0.28, [1.6, 1.3, 0.9], 0.55); dustBurst(p, 10, 3); }
}
function burst(p, n, c, sp, size) { n *= Q.parts; for (let i = 0; i < n; i++) { tmp3.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(0.2, 1) * sp); fire.spawn(p.x, p.y, p.z, tmp3.x, tmp3.y, tmp3.z, rnd(0.4, 1.1), size * rnd(0.6, 1.4), c[0], c[1], c[2], 1, 2, 1.5); } }
function blood(p, n, dir) { for (let i = 0; i < n; i++) smoke.spawn(p.x, p.y, p.z, dir.x * rnd(1, 5) + rnd(-1.5, 1.5), rnd(0, 3.5), dir.z * rnd(1, 5) + rnd(-1.5, 1.5), rnd(0.35, 0.8), rnd(0.05, 0.12), 0.32, 0.0, 0.0, 0.95, 12, 0.5); }
function dustBurst(p, n, sp) { if (world.snow) return snowBurst(p, n, sp); n *= Q.parts; for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(0.3, 1) * sp; smoke.spawn(p.x + Math.sin(a) * 0.4, 0.15, p.z + Math.cos(a) * 0.4, Math.sin(a) * s, rnd(0.3, 1.6), Math.cos(a) * s, rnd(0.8, 1.8), rnd(0.5, 1.1), 0.2, 0.19, 0.18, 0.3, 0, 2.2, 2.2); } }
function smokePuff(p, n) { for (let i = 0; i < n; i++) smoke.spawn(p.x + rnd(-0.7, 0.7), rnd(0.2, 3.2), p.z + rnd(-0.7, 0.7), rnd(-1.5, 1.5), rnd(-0.3, 1.2), rnd(-1.5, 1.5), rnd(0.6, 1.3), rnd(0.9, 1.6), 0.05, 0.0, 0.02, 0.75, 0, 1.5, 1.6); burst(tmp.copy(p).setY(1.6), 30, boss.glowC.map(v => v * 2), 5, 0.1); }
let bannerT = 0;
function banner(text, cls, sub, dur) { const b = $('banner'); b.className = cls; b.innerHTML = text + (sub ? '<small>' + sub + '</small>' : ''); b.style.opacity = 1; bannerT = dur; }
function updatePips() { [...$('pips').children].forEach((e, i) => e.classList.toggle('off', i < boss.phase - 1)); }

// =====================================================================
// game flow
// =====================================================================
function startCine(dur, camFn, blend = 1.1, onEnd) { G.cine = { t: 0, dur, cam: camFn, blend, onEnd, p: new V3(), l: new V3() }; document.body.classList.add('cine'); input.buf = null; }
function endCine() { const c = G.cine; if (!c) return; G.cine = null; document.body.classList.remove('cine'); if (c.onEnd) c.onEnd(); }
function path(keys, t, out) { // smooth camera rail through timed points [t, x, y, z]
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], k0 = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), k = k0 * k0 * (3 - 2 * k0);
  return out.set(a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k);
}
function wakeBoss() {
  const B = boss; if (B.state !== 'sleep') return;
  setB('wake'); G.lock = true; play(B.A, B.q ? 'Idle_Loop' : 'Sword_Idle', { loop: true, fade: 0.7, speed: 0.6 }); B.headDown = 0; if (!B.q) startRoar(2.3); sfx.roar(0.5, 2.2, 0.9); sfx.smp('creature_roar_02', 1, 0.5); sfx.bell(0.6, 73); shake(0.5); $('boss').classList.add('on'); sfx.musicVol(0.5, 3);
  if (!B.h) rings.ring(B.pos, 1, 14, 1.2, [0.5, 0.8, 1.6], 0.5); dustBurst(B.pos, 30, 6); banner(PH[1].name, 'phase', G.hunt ? HUNTER.intro : G.moon ? QUEEN.intro : '王座廳的守墓者', 3.4);
}
const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
function stepY(z) { return 1.36 * ease((-18.2 - z) / 1.9); } // height of the throne steps under a given z
function setAssemble(k) { // 0 = armour pieces lying scattered, 1 = locked onto the body
  const B = boss; B.asm = k;
  B.parts.forEach((p, i) => {
    const ki = ease(k * 1.7 - i * 0.14), o = p.userData;
    p.position.copy(o.home).addScaledVector(o.off, 1 - ki); p.quaternion.copy(o.hq); if (ki < 1) p.quaternion.multiply(_q1.setFromAxisAngle(o.ax, (1 - ki) * o.spin));
  });
}
function soulSmoke(dt, k) { // the dark spirit pouring down the moon shaft and winding into the husk
  const B = boss, n = (4 + 22 * k) * Q.parts * dt * 60 / 2;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), h = rnd(1, 16), r = 0.5 + h * 0.42 * (1.1 - k * 0.5), x = B.pos.x + Math.sin(a) * r, z = B.pos.z + Math.cos(a) * r, y = B.pos.y + h;
    const tx = -Math.cos(a), tz = Math.sin(a), vy = -(3 + h * 0.5);
    smoke.spawn(x, y, z, tx * 5 - Math.sin(a) * r * 0.9, vy, tz * 5 - Math.cos(a) * r * 0.9, rnd(0.6, 1.3), rnd(0.5, 1.2), 0.03, 0.0, 0.05, 0.5, 0, 0.4, 1.4);
    if (i % 4 === 0) fire.spawn(x, y, z, tx * 5 - Math.sin(a) * r, vy, tz * 5 - Math.cos(a) * r, rnd(0.5, 1), rnd(0.05, 0.11), 0.9, 0.25, 2.2, 1, 0, 0.3);
  }
}
function igniteBrazier(i) { const b = world.braziers[i]; if (!b || b.lit > 0.5) return; b.lit = 1; sfx.smp(['spell_fire_01', 'spell_fire_02'], 0.8, rnd(0.8, 1)); const f = world.fireNow || [3.6, 1.15, 0.22]; for (let k = 0; k < 90 * Q.parts; k++) fire.spawn(b.x + rnd(-0.35, 0.35), 2.1, b.z + rnd(-0.35, 0.35), rnd(-2, 2), rnd(3, 11), rnd(-2, 2), rnd(0.5, 1.2), rnd(0.5, 1.1), f[0] * 1.3, f[1] * 1.3, f[2] * 1.3, 0.9, 0, 1, -0.6); b.pop = 1; }
function enchantFx(dt, k) { // runes of light winding up around him while the cloak weaves itself
  const B = boss, n = (6 + 14 * k) * Q.parts * dt * 60 / 2, c = B.glowC;
  for (let i = 0; i < n; i++) {
    const a = G.time * 2.2 + rnd(0, 6.283) * (Math.random() < 0.5 ? 0.15 : 1), h = rnd(0, 5.2), r = 1.9 - h * 0.12;
    fire.spawn(B.pos.x + Math.sin(a) * r, h, B.pos.z + Math.cos(a) * r, Math.cos(a) * 2.4, rnd(0.8, 2.4), -Math.sin(a) * 2.4, rnd(0.6, 1.3), rnd(0.04, 0.09), c[0] * 2.2, c[1] * 2.2, c[2] * 2.2, 1, -0.3, 0.6);
  }
  // sparks racing along the hem as it forms, and light crawling up the blade
  B.A.bones.spine_03.getWorldPosition(tmp); const L = 3.5 * B.cape.reveal, sn = Math.sin(B.yaw), cs = Math.cos(B.yaw);
  for (let i = 0; i < 5 * Q.parts; i++) { const u = rnd(-1.2, 1.2); fire.spawn(tmp.x - sn * 0.6 + cs * u, Math.max(0.1, tmp.y - L + rnd(-0.1, 0.1)), tmp.z - cs * 0.6 - sn * u, rnd(-0.3, 0.3), rnd(-0.4, 0.6), rnd(-0.3, 0.3), rnd(0.3, 0.7), rnd(0.05, 0.1), 3.2, 2.6, 4.2, 1, 0, 0.5); }
  tmp.lerpVectors(B.A.bb, B.A.bt, Math.min(1, k * 1.2) * Math.random()); fire.spawn(tmp.x, tmp.y, tmp.z, rnd(-0.3, 0.3), rnd(0.2, 1), rnd(-0.3, 0.3), 0.5, 0.16, c[0] * 2.5, c[1] * 2.5, c[2] * 2.5, 0.9, 0, 0.5);
}
function finishIntro() {
  const B = boss; world.setLitAll(1); world.candleLit = 1; world.dim = 1; setAssemble(1); B.soul = 1; B.capeK = 1; B.ench = 1; B.swordK = 1; B.haloK = 1; B.headDown = 0; B.lift = 0; if (G.tide && B.state === 'intro') G.tide.clear(); B.pos.set(0, 0, -13); B.yaw = 0; G.fade = Math.max(G.fade, 0.99);
  if (B.state === 'intro') { setB('sleep'); wakeBoss(); }
}
// Opening: the hall is dark; fires catch one after another as you walk in, the last light finds an empty suit of
// armour slumped on the throne; a dark spirit pours into it, the scattered plates fly together, the king stands,
// walks down into the hall, and there his cloak and blade are woven out of light while the camera circles him.
function introCine() {
  const B = boss, order = world.braziers.map((b, i) => i).sort((a, b) => world.braziers[b].z - world.braziers[a].z);
  world.setLitAll(0); world.candleLit = 0; B.soul = 0; B.capeK = 0; B.ench = 0; B.swordK = 0; setB('intro'); B.pos.set(0, 0, world.seat.z); B.yaw = 0; play(B.A, 'Sitting_Idle_Loop', { loop: true, fade: 0 });
  B.A.root.position.copy(B.pos); B.A.root.rotation.y = 0; B.A.mixer.update(0); retarget(B.A); B.A.root.updateMatrixWorld(true);
  { const hip = B.A.bones.Hips.getWorldPosition(new V3()); B.pos.y = world.seat.y + 0.2 * B.A.scale - hip.y; B.pos.z += world.seat.z - 0.25 - hip.z; }
  B.A.root.position.copy(B.pos); retarget(B.A); B.A.root.updateMatrixWorld(true);
  { const kl = B.A.bones.LeftLeg.getWorldPosition(new V3()), kr = B.A.bones.RightLeg.getWorldPosition(new V3()); B.pos.z += world.seat.front + 0.38 - Math.max(kl.z, kr.z);
    const fy = Math.min(B.A.bones.LeftFoot.getWorldPosition(kl).y, B.A.bones.RightFoot.getWorldPosition(kr).y) - 0.12 * B.A.scale; if (fy < world.seat.plinth) B.pos.y += world.seat.plinth - fy; }
  const sitY = B.pos.y, sitZ = B.pos.z, endZ = -12.5; setAssemble(0);
  const SLOW = 1.55, T_RISE = 11.7, T_WALK = 13.9, T_STOP = 17.3, T_ENCH = 17.6, T_ROAR = 22.4, T_END = 24.2;
  const P = [[0, 0, 13.5, 25], [5.6, 0, 11, 21.5], [8.2, 1.2, 4.2, -10.5], [11.8, -2.8, 3.4, -15], [13.9, 3.2, 2.0, -15.2], [T_STOP, 4.6, 2.2, -6.6]];
  const L = [[0, 0, 0, 2], [5.6, 0, 1.5, -10], [8.2, 0, 4.6, -23], [11.8, 0, 4.4, -23], [13.9, 0, 4.6, -21.5], [T_STOP, 0, 3.2, endZ]];
  const walkLen = endZ - sitZ, walkDur = (T_STOP - T_WALK) * SLOW, walkRate = (walkLen / walkDur) / (1.42 * B.A.scale); // stride speed of the walk clip at this size -> no foot sliding
  const ev = {}; const once = (k, t, at, fn) => { if (!ev[k] && t >= at) { ev[k] = 1; fn(); } };
  startCine(T_END * SLOW, (tr, p, l) => {
    const t0 = tr / SLOW, t = t0 - 0.6;
    if (t0 <= T_WALK - 0.5) { path(P, t0, p); path(L, t0, l); }
    else if (t0 <= T_STOP) { // tracking shot ahead of him, chest height and above
      const kb = ease((t0 - (T_WALK - 0.5)) / 1.2), kz = ease((t0 - T_WALK) / (T_STOP - T_WALK));
      path(P, T_WALK - 0.5, p); path(L, T_WALK - 0.5, l);
      tmp.set(B.pos.x + 2.4 - 0.6 * kz, B.pos.y + 4.3, B.pos.z + 5.4 + 0.8 * kz); tmp2.set(B.pos.x, B.pos.y + 4.0, B.pos.z);
      p.lerp(tmp, kb); l.lerp(tmp2, kb);
    }
    else if (t0 > T_STOP) { // slow full circle around the king while the enchantment takes hold
      const k = ease((t0 - T_STOP) / (T_ROAR - T_STOP)), a = Math.atan2(4.6, endZ + 6.6 - endZ + 5.9) * 0 + 0.66 + k * Math.PI * 2, r = 7.4 - 1.2 * Math.sin(k * Math.PI), h = 2.2 + 1.5 * Math.sin(k * Math.PI);
      p.set(B.pos.x + Math.sin(a) * r, h, B.pos.z + Math.cos(a) * r); l.set(B.pos.x, 3.2, B.pos.z);
    }
    order.forEach((bi, n) => once('b' + n, t0, 1.0 + Math.floor(n / 2) * 1.15 + (n % 2) * 0.18, () => igniteBrazier(bi)));
    once('cand', t0, 5.9, () => { world.candleLit = 1; sfx.smp('spell_fire_02', 0.5, 1.4); sfx.bell(0.35, 110); });
    if (t > 7.2 && t < 11.6) { soulSmoke(1 / 60, ease((t - 7.2) / 3)); G.trauma = Math.max(G.trauma, 0.1 + 0.16 * ease((t - 7.2) / 3.5)); }
    once('soul', t, 7.2, () => { sfx.roar(0.5, 4.2, 0.45); sfx.smp('creature_roar_03', 0.5, 0.35); });
    if (t > 8.6 && t < 11.4) { const k = (t - 8.6) / 2.6; if (B.asm < 1) { setAssemble(ease(k)); if (Math.random() < 0.2) sfx.smp(['metal_01', 'metal_02', 'metal_03', 'chain_01'], 0.5, rnd(0.6, 1.1)); } }
    once('asm', t, 11.4, () => { setAssemble(1); sfx.clang(0.6, 0.6); shake(0.35); });
    B.soul = ease((t - 10.6) / 0.9);
    once('eyes', t, 10.6, () => { sfx.glint(); G.flash = 0.3; grade.uniforms.uFlash.value.set(0.4, 0.6, 1.2, 0); });
    // stands up where he sits - weight onto the feet first, nothing slides
    once('rise', t0, T_RISE, () => { const d = B.A.actions.Sitting_Exit.getClip().duration; play(B.A, 'Sitting_Exit', { fade: 0.5, speed: d / ((T_WALK - 0.25 - T_RISE) * SLOW) }); sfx.smp(['giant_02', 'giant_03'], 0.9, 0.55); sfx.smp('chainmail', 0.7, 0.6); });
    once('walk', t0, T_WALK, () => { play(B.A, 'Walk_Loop', { loop: true, fade: 0.55, speed: walkRate }); B.stepT = 0.5; });
    if (t0 > T_WALK && t0 <= T_STOP) { // walks off the plinth and down the steps at the pace his legs are actually moving
      const k0 = (t0 - T_WALK) / (T_STOP - T_WALK), a = 0.14, pk = k0 < a ? k0 * k0 / (2 * a) : k0 < 1 - a ? k0 - a / 2 : (1 - a) - (1 - k0) * (1 - k0) / (2 * a), kk = clamp(pk / (1 - a), 0, 1), gait = k0 < a ? k0 / a : k0 > 1 - a ? (1 - k0) / a : 1;
      B.pos.z = sitZ + walkLen * kk; B.pos.y = sitY * (1 - ease((B.pos.z - sitZ - 0.3) / 3.4));
      B.A.cur.timeScale = walkRate / (1 - a) * Math.max(0.12, gait);
      B.stepT -= 1 / 60 / SLOW; if (B.stepT <= 0 && k0 < 0.93) { B.stepT = 0.66 / Math.max(walkRate, 0.3); sfx.step(0.55); shake(0.2); }
    }
    once('stop', t0, T_STOP, () => { B.pos.set(0, 0, endZ); play(B.A, 'Sword_Idle', { loop: true, fade: 0.7, speed: 0.6 }); });
    if (t0 > T_ENCH && t0 < T_ROAR) { const k = (t0 - T_ENCH) / (T_ROAR - T_ENCH - 0.4); B.swordK = ease((t0 - T_ENCH) / 1.3); B.capeK = ease((k - 0.22) / 0.78); B.ench = ease((k - 0.12) * 1.3); enchantFx(1 / 60, clamp(k, 0, 1));
      if (B.swordK < 1) { const h = B.A.bones.RightHand.getWorldPosition(tmp); for (let i = 0; i < 6 * Q.parts; i++) fire.spawn(h.x + rnd(-0.5, 0.5), h.y + rnd(-0.3, 2.6) * B.swordK, h.z + rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(0.5, 2), rnd(-0.5, 0.5), rnd(0.3, 0.7), rnd(0.05, 0.1), 2.2, 2.8, 4.5, 1, 0, 0.6); } }
    once('ench', t0, T_ENCH, () => { sfx.smp(['metal_01', 'metal_02'], 0.6, 0.6); sfx.glint(); sfx.smp('spell_fire_05', 0.5, 1.5); sfx.bell(0.3, 147); sfx.bell(0.22, 220); });
    once('wake', t0, T_ROAR, () => finishIntro());
  }, 2.2, () => finishIntro());
}
// Opening of the second fight: a drowned nave in the dark, and one figure kneeling in the water under the rose window
// as still as the statues.  The candles round the walls catch one after another; the dead moon behind her head kindles
// and puts out its rays; the fires answer; she lifts her head, stands out of the water, and the blade and mantle come to her.
function introCineMoon() {
  const B = boss, W = world, order = W.braziers.map((b, i) => i).sort((a, b) => W.braziers[a].z - W.braziers[b].z);
  W.setLitAll(0); W.candleLit = 0; W.dim = 0.62; B.soul = 0; B.capeK = 0; B.ench = 0; B.swordK = 0; B.haloK = 0; B.headDown = 0.12; setB('intro'); B.pos.set(0, 0, -12.5); B.yaw = 0;
  play(B.A, 'Idle_Loop', { loop: true, fade: 0, speed: 0.4 }); B.lift = 0; B.q.gown.init = false; // she stands, straight-backed, from the first frame
  const SLOW = 1.35, T_CAND = 2.4, T_HALO = 6.6, T_FIRE = 9.4, T_RISE = 11.4, T_ENCH = 14.4, T_ROAR = 19.4, T_END = 21.2, bx = 0, bz = -12.5;
  // [from time, to time, camera from, camera to, look from, look to] - every move is linear: no easing in or out, no speeding up
  const SHOTS = [[0, 6.4, [1.0, 3.4, 28], [1.0, 2.8, 14.2], [0, 3.2, -12.5], [0, 3.0, -12.5]],          // down the nave toward a small bowed figure
    [6.4, 11.3, [-6.2, 1.5, -7.6], [-4.9, 1.8, -8.6], [0, 1.9, -12.5], [0, 2.3, -12.5]],                // beside her, low, as the moon behind her head takes light
    [11.3, 14.6, [3.6, 1.1, -6.6], [3.1, 1.5, -7.4], [0, 2.4, -12.5], [0, 3.6, -12.5]],                 // in front and below as she gets up off her knees
    [14.6, 99, null, null, [0, 3.7, -12.5], [0, 3.9, -12.5]]];                                          // a slow, even quarter-circle while the glaive is made
  const mix = (a, b, k, o) => o.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
  const ev = {}; const once = (k, t, at, fn) => { if (!ev[k] && t >= at) { ev[k] = 1; fn(); } };
  startCine(T_END * SLOW, (tr, p, l) => {
    const t = tr / SLOW;
    { let sh = SHOTS[0]; for (const q of SHOTS) if (t >= q[0]) sh = q; const k = clamp((t - sh[0]) / (Math.min(sh[1], T_END) - sh[0]), 0, 1);
      if (sh[2]) mix(sh[2], sh[3], k, p); else { const a = 0.62 - k * 1.25, r = 8.6 - 1.2 * k; p.set(bx + Math.sin(a) * r, 2.0 + 0.7 * k, bz + Math.cos(a) * r); }
      mix(sh[4], sh[5], k, l); }
    // candles round the walls
    W.candleLit = ease((t - T_CAND) / 3.2);
    once('cand', t, T_CAND, () => { sfx.smp('spell_fire_02', 0.4, 1.5); sfx.bell(0.3, 110); if (W.ripple) W.ripple(bx, bz, 1.2); });
    once('cand2', t, T_CAND + 1.6, () => sfx.smp('spell_fire_01', 0.3, 1.7));
    // the moon behind her head kindles, the rays come out one after another, and the light comes back into the hall
    B.soul = ease((t - T_HALO) / 1.6); B.haloK = ease((t - T_HALO - 0.3) / 2.8); W.dim = 0.62 + 0.38 * ease((t - T_HALO) / 4);
    once('halo', t, T_HALO, () => { sfx.glint(); sfx.bell(0.4, 147); sfx.bell(0.25, 220); G.flash = 0.25; grade.uniforms.uFlash.value.set(0.5, 0.6, 0.9, 0); });
    if (t > T_HALO && t < T_FIRE && Math.random() < 0.7) { const h = B.A.bones.Head.getWorldPosition(tmp), a = rnd(0, 6.283), r = rnd(1.4, 3); fire.spawn(h.x + Math.sin(a) * r, h.y + 0.6 + Math.cos(a) * r, h.z - 1.2, -Math.sin(a) * 1.4, -Math.cos(a) * 1.4, 0, rnd(0.6, 1.1), rnd(0.04, 0.08), 2.2, 2.6, 3.6, 1, 0, 0.3); }
    order.forEach((bi, n) => once('b' + n, t, T_FIRE + Math.floor(n / 2) * 0.5 + (n % 2) * 0.12, () => igniteBrazier(bi)));
    // she lifts her head and stands; water runs off the hem
    B.headDown = 0.12 * (1 - ease((t - T_RISE + 0.9) / 1.3)); B.lift = 0.55 * Math.sin(clamp((t - T_RISE - 0.6) / 4.2, 0, 1) * Math.PI);
    once('stir', t, T_HALO + 0.5, () => { if (W.ripple) W.ripple(bx, bz, 1.6); sfx.smp('cloth', 0.4, 0.8); });
    once('reach', t, T_ENCH - 0.7, () => play(B.A, 'Spell_Simple_Idle_Loop', { loop: true, fade: 0.7, speed: 0.6 }));
    once('cast', t, T_ENCH + 1.9, () => { play(B.A, 'Spell_Simple_Shoot', { fade: 0.12, speed: 0.8 }); if (G.tide) G.tide.wave(B.pos, 9, 24, { col: [0.6, 0.72, 1.0], ink: [0.1, 0.15, 0.3], hk: 0.45 }); waterBurst(B.pos, 1.3); W.flare = 1; sfx.bell(0.55, 98); sfx.bell(0.3, 196); G.trauma = Math.max(G.trauma, 0.25); });
    once('guard', t, T_ROAR - 1.7, () => play(B.A, 'Idle_Loop', { loop: true, fade: 1.1, speed: 0.5 })); /* she lowers her hand and simply stands, straight */
    once('rise', t, T_RISE, () => { sfx.smp('cloth', 0.8, 0.6); sfx.splash(0.7); if (W.ripple) W.ripple(bx, bz, 2.4); });
    if (t > T_RISE && t < T_RISE + 2.2) for (let i = 0; i < 5 * Q.parts; i++) { const a = rnd(0, 6.283), r = rnd(0.8, 2); fire.spawn(bx + Math.sin(a) * r, rnd(0.3, 2.2), bz + Math.cos(a) * r, rnd(-0.3, 0.3), rnd(-1.5, 0), rnd(-0.3, 0.3), rnd(0.4, 0.8), rnd(0.03, 0.05), 1.6, 2.0, 2.8, 0.8, 9, 0.2); }
    if (t > T_ENCH && t < T_ROAR) { const k = (t - T_ENCH) / (T_ROAR - T_ENCH - 0.4); B.swordK = ease((t - T_ENCH) / 1.3); B.capeK = ease((k - 0.22) / 0.78); B.ench = ease((k - 0.12) * 1.3); enchantFx(1 / 60, clamp(k, 0, 1));
      if (B.swordK < 1) { const h = B.A.bones.RightHand.getWorldPosition(tmp); for (let i = 0; i < 6 * Q.parts; i++) fire.spawn(h.x + rnd(-0.5, 0.5), h.y + rnd(-0.3, 2.8) * B.swordK, h.z + rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(0.5, 2), rnd(-0.5, 0.5), rnd(0.3, 0.7), rnd(0.05, 0.1), 2.4, 2.8, 4.2, 1, 0, 0.6); } }
    once('ench', t, T_ENCH, () => { sfx.smp(['metal_01', 'metal_02'], 0.6, 0.6); sfx.glint(); sfx.smp('spell_fire_05', 0.5, 1.5); sfx.bell(0.3, 147); sfx.bell(0.22, 220); });
    once('wake', t, T_ROAR, () => finishIntro());
  }, 2.2, () => finishIntro());
}
function transCine(to) {
  const B = boss, tl = B.h ? HTL[to] : mtl(to), a0 = Math.atan2(player.pos.x - B.pos.x, player.pos.z - B.pos.z), f = fwdOf(a0, new V3()), sd = new V3(f.z, 0, -f.x), tp = new V3(), tq = new V3();
  // where the camera goes for each beat of the change
  const shots = B.h ? [] : B.q ? (to === 2 ? [[0, 'qWide'], [3.3, 'qHoop'], [9.9, 'qHead'], [12.7, 'qHero'], [15.8, 'orbit']] : [[0, 'qWide'], [2.6, 'qFace'], [6.4, 'qHigh'], [10.4, 'qSide'], [15.2, 'qHero'], [17.6, 'orbit']])
    : to === 2 ? [[0, 'wide'], [2.0, 'head'], [4.2, 'backLow'], [8.0, 'backClose'], [12.7, 'backWide'], [14.9, 'frontWide'], [17.8, 'orbit']] : [[0, 'wide'], [2.2, 'chest'], [5.6, 'back'], [9.2, 'high'], [13.8, 'front'], [15.4, 'orbit']];
  let first = true, last = ''; const v1 = new V3(), v2 = new V3();
  startCine(tl.dur + 0.3, (tc, p, l) => {
    const t = B.state === 'trans' ? B.t : Math.max(tc, tl.dur); let kind = 'wide', t0 = 0; for (const sh of shots) if (t >= sh[0]) { kind = sh[1]; t0 = sh[0]; }
    const g = B.mv.grow, hd = B.A.bones.Head.getWorldPosition(tmp3), dt2 = t - t0, cy = B.pos.y + (B.hoverY || 0) + 3.1 * g;
    if (B.h) kind = huntTransCam(to, t, tp, tq, f, sd);
    else if (kind === 'wide') { tp.copy(B.pos).addScaledVector(f, 9.5).addScaledVector(sd, 2.6); tp.y = 2.6; tq.set(B.pos.x, B.pos.y + 2.6, B.pos.z); }
    else if (kind === 'head') { tp.copy(hd).addScaledVector(f, 3.4 - dt2 * 0.12).addScaledVector(sd, 1.2 - dt2 * 0.25); tp.y = hd.y + 0.25; tq.copy(hd); tq.y += 0.4; }
    else if (kind === 'chest') { tp.copy(B.pos).addScaledVector(f, 4.6 - dt2 * 0.2).addScaledVector(sd, 1.0 - dt2 * 0.3); tp.y = cy + 0.2; tq.set(B.pos.x, cy + 0.1, B.pos.z); }
    else if (kind === 'backLow') { tp.copy(B.pos).addScaledVector(f, -(7.4 - dt2 * 0.2)).addScaledVector(sd, 2.8 - dt2 * 0.45); tp.y = 2.0 + dt2 * 0.25; tq.set(B.pos.x, 2.0 + dt2 * 0.2, B.pos.z); } // follows the fire up the cloak
    else if (kind === 'back') { tp.copy(B.pos).addScaledVector(f, -(6.8 + dt2 * 0.55)).addScaledVector(sd, 1.8 - dt2 * 0.4); tp.y = cy + 1.4; tq.set(B.pos.x, cy + 0.6, B.pos.z); }
    else if (kind === 'high') { const a = a0 + 0.5 + dt2 * 0.22; tp.set(B.pos.x + Math.sin(a) * 9, cy + 2.6, B.pos.z + Math.cos(a) * 9); tq.set(B.pos.x, cy + 0.3, B.pos.z); }
    else if (kind === 'front') { tp.copy(B.pos).addScaledVector(f, 7.6).addScaledVector(sd, -2.6); tp.y = cy - 0.1; tq.set(B.pos.x, cy, B.pos.z); }
    else if (kind === 'frontWide') { tp.copy(B.pos).addScaledVector(f, 12.5 - dt2 * 0.3).addScaledVector(sd, 2.2); tp.y = 2.4; tq.set(B.pos.x, cy + 0.6, B.pos.z); } // far enough back to take in the whole wingspan
    else if (kind === 'backClose') { const sp = B.A.bones.Spine2.getWorldPosition(v1); tp.copy(sp).addScaledVector(f, -(4.4 - dt2 * 0.08)).addScaledVector(sd, 1.6 - dt2 * 0.5); tp.y = sp.y + 1.2 + dt2 * 0.12; tq.copy(sp); tq.y += 0.6; } // close on the bare back while the bones come through
    else if (kind === 'backWide') { tp.copy(B.pos).addScaledVector(f, -(9.5 + dt2 * 0.3)).addScaledVector(sd, 3.2 - dt2 * 0.5); tp.y = 4.2; tq.set(B.pos.x, 2.7, B.pos.z); } // stepped back to watch the skin web across the fingers
    else if (kind === 'qWide') { tp.copy(B.pos).addScaledVector(f, 10.5 - dt2 * 0.3).addScaledVector(sd, 2.2); tp.y = 1.6; tq.copy(hd); tq.y -= 0.7; }
    else if (kind === 'qHoop') { const hp = world.altarRing, ec = B.q.ecl.pos; v1.copy(B.pos); if (hp) v1.sub(hp.userData.home); v1.y = 0; if (v1.lengthSq() < 9) v1.copy(f); v1.normalize(); // from behind her, looking up the nave: she and the hoop coming down to her are in one frame
      tp.copy(B.pos).addScaledVector(v1, 9.5).addScaledVector(v2.set(v1.z, 0, -v1.x), 3.0); tp.y = 2.0; if (hp && hp.visible) tq.lerpVectors(hp.position, ec, 0.66); else tq.copy(ec); }
    else if (kind === 'qHead') { const ec = B.q.ecl.pos; tp.copy(ec).addScaledVector(f, 9.0 - dt2 * 0.3).addScaledVector(sd, 1.5); tp.y = ec.y - 1.2; tq.copy(ec); tq.y -= 0.5; }
    else if (kind === 'qHero') { tp.copy(B.pos).addScaledVector(f, 11 - dt2 * 0.4).addScaledVector(sd, -2.6); tp.y = 1.2; tq.copy(hd); tq.y -= 0.4; }
    else if (kind === 'qFace') { tp.copy(hd).addScaledVector(f, 1.75 - dt2 * 0.06).addScaledVector(sd, -0.42 + dt2 * 0.06); tp.y = hd.y + 0.12; tq.copy(hd); tq.y += 0.1; }
    else if (kind === 'qHigh') { const a = a0 + 0.6 + dt2 * 0.1; tp.set(B.pos.x + Math.sin(a) * 9.5, 8.6, B.pos.z + Math.cos(a) * 9.5); tq.set(B.pos.x, 1.0, B.pos.z); }
    else if (kind === 'qSide') { const a = a0 + 0.9 - dt2 * 0.08; tp.set(B.pos.x + Math.sin(a) * 12, 2.4, B.pos.z + Math.cos(a) * 12); tq.set(B.pos.x, 3.4, B.pos.z); }
    else { const a = a0 - 0.4 + dt2 * 0.2; tp.set(B.pos.x + Math.sin(a) * (11.5 + dt2 * 0.5), 3.4 + dt2 * 0.15, B.pos.z + Math.cos(a) * (11.5 + dt2 * 0.5)); tq.set(B.pos.x, B.pos.y + 3.3 * g, B.pos.z); }
    const r = Math.hypot(tp.x, tp.z); if (r > 22) { tp.x *= 22 / r; tp.z *= 22 / r; }
    const k = first || ((B.q || B.h) && kind !== last) ? 1 : (kind !== last ? 0.03 : 0.045); p.lerp(tp, k); l.lerp(tq, k * 1.4); first = false; last = kind;
  }, 1.8);
}
// ---- the dark spirit that leaves the body: a small hard core of violet light dragging a long tail of smoke
function buildSoul() {
  const mesh = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })); core.material.color.setRGB(1.6, 0.35, 3.4);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshBasicMaterial({ color: 0x05000a, transparent: true, opacity: 0.75 }));
  const eyes = [-1, 1].map(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); e.material.color.setRGB(5, 1.2, 1.2); e.position.set(s * 0.13, 0.06, 0.36); return e; });
  const light = boss.riftLight; mesh.add(shell, core, ...eyes); /* the soul borrows the light of the wound: one lamp fewer, and no shader is rebuilt when it appears */ mesh.visible = false; scene.add(mesh);
  G.soul = { mesh, light, eyes, pos: new V3(), prev: new V3(), on: false, t: 0, keys: null };
}
function anchorLight(light, parent) { const a = new THREE.Object3D(); a.position.copy(light.position); parent.add(a); light.position.set(0, -50, 0); light.userData.anchor = a; light.userData.d0 = light.distance; scene.add(light); (G.alights || (G.alights = [])).push(light); }
function syncLights() { if (!G.alights) return; for (const L of G.alights) { const so = G.soul && G.soul.on && L === G.soul.light, a = so ? G.soul.mesh : L.userData.anchor; let vis = true; for (let p = a; p; p = p.parent) if (!p.visible) { vis = false; break; }
    if (!vis) { L.intensity = 0; continue; } a.getWorldPosition(L.position); L.distance = so ? 22 : L.userData.d0; } }
function updateSoul(dt) {
  const S = G.soul; if (!S || !S.on) return; S.t += dt; S.prev.copy(S.pos); path(S.keys, S.t, S.pos);
  const wob = S.t < 3 ? 0.18 : 0.05; S.pos.x += Math.sin(S.t * 9) * wob * dt * 6; S.pos.y += Math.sin(S.t * 7.3) * wob * dt * 6;
  S.mesh.position.copy(S.pos); S.mesh.lookAt(S.t < 3.2 ? tmp.copy(player.pos).setY(1.6) : tmp.copy(S.pos).add(tmp2.subVectors(S.pos, S.prev)));
  const pulse = 0.8 + 0.2 * Math.sin(S.t * 14); S.light.color.setHex(0x9a3cff); S.light.intensity = 70 * pulse; S.mesh.scale.setScalar((S.t < 0.6 ? S.t / 0.6 : 1) * (1 + 0.12 * Math.sin(S.t * 11))); for (const e of S.eyes) e.visible = S.t > 1.2 && S.t < 3.6;
  const vx = (S.pos.x - S.prev.x) / Math.max(dt, 1e-4), vy = (S.pos.y - S.prev.y) / Math.max(dt, 1e-4), vz = (S.pos.z - S.prev.z) / Math.max(dt, 1e-4);
  for (let i = 0; i < 10 * Q.parts; i++) { const u = Math.random(); smoke.spawn(S.prev.x + (S.pos.x - S.prev.x) * u + rnd(-0.15, 0.15), S.prev.y + (S.pos.y - S.prev.y) * u + rnd(-0.15, 0.15), S.prev.z + (S.pos.z - S.prev.z) * u + rnd(-0.15, 0.15), -vx * 0.08 + rnd(-0.4, 0.4), -vy * 0.08 + rnd(-0.2, 0.5), -vz * 0.08 + rnd(-0.4, 0.4), rnd(0.9, 1.9), rnd(0.35, 0.8), 0.03, 0.0, 0.06, 0.55, 0, 0.6, 1.5);
    if (i % 2 === 0) fire.spawn(S.pos.x + rnd(-0.25, 0.25), S.pos.y + rnd(-0.25, 0.25), S.pos.z + rnd(-0.25, 0.25), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(0.4, 1), rnd(0.05, 0.1), 1.4, 0.3, 3, 1, 0, 0.8); }
  // fires shudder as it passes them
  for (const b of world.braziers) if (Math.hypot(b.x - S.pos.x, b.z - S.pos.z) < 5 && S.pos.y < 12) b.lit = Math.max(0.25, b.lit - dt * 4); else b.lit = Math.min(1, b.lit + dt * 0.8);
  if (S.t > S.keys[S.keys.length - 1][0]) { S.on = false; S.mesh.visible = false; S.light.intensity = 0; }
}
// ---- victory
function victory() {
  const P = player, st = G.stat, mm = Math.floor(st.time / 60), ss = Math.floor(st.time % 60);
  $('vstat').innerHTML = '<span>戰鬥時間</span><b>' + mm + ' 分 ' + (ss < 10 ? '0' : '') + ss + ' 秒</b><span>受到攻擊</span><b>' + st.hits + ' 次</b><span>彈反成功</span><b>' + st.parry + ' 次</b><span>飲用紅藥水</span><b>' + (4 - P.flasks) + ' 瓶</b>';
  { const v = $('victory'); let b = $('vbtns'); if (!b) { b = document.createElement('div'); b.id = 'vbtns'; b.style.cssText = 'display:flex;gap:18px;justify-content:center;flex-wrap:nowrap;pointer-events:auto;position:fixed;left:0;right:0;bottom:calc(14px + env(safe-area-inset-bottom, 0px));z-index:40'; /* pinned to the bottom of the screen: on a phone held sideways the tally is taller than the screen, and buttons below it could not be reached */
      const mk = (txt, fn) => { const e = document.createElement('button'); e.type = 'button'; e.textContent = txt; e.style.cssText = 'font:inherit;font-size:16px;letter-spacing:.3em;padding:12px 22px;color:#e2cf9c;background:rgba(0,0,0,.7);border:1px solid rgba(226,207,156,.6);cursor:pointer;min-width:150px;pointer-events:auto;touch-action:manipulation'; for (const ev of ['mousedown', 'touchstart', 'pointerdown']) e.addEventListener(ev, x => x.stopPropagation()); e.addEventListener('click', x => { x.stopPropagation(); fn(); }); b.appendChild(e); };
      mk('再　戰　一　次', () => { resetFight(); if (!G.noLock && !G.touch) lockPointer(); }); mk('回　主　選　單', () => location.reload()); document.body.appendChild(b); const ag = v.querySelector('.vagain'); if (ag) ag.style.display = 'none'; const vh = v.querySelector('.vhint'); if (vh) vh.textContent = G.hunt ? '風雪停了。狼群回到林子裡，營火還燒著。' : G.moon ? '鐘聲止息，月光重新照進聖堂。' : '火盆重新亮起，劍仍立在原地。'; }
    b.style.display = 'flex'; if (document.pointerLockElement) document.exitPointerLock(); }
  $('victory').classList.add('on'); $('boss').classList.remove('on'); sfx.victory(); G.deadT = 0; world.setMood(1); world.vglow = 1;
  play(P.A, 'Idle_Loop', { loop: true, fade: 1.6, speed: 0.8 }); P.loco = 'Idle_Loop';
  if (!G.cine) victoryCine();
}
function victoryCine() { // a slow circle round the one left standing, the fallen king behind him, light coming back into the hall
  const P = player, a0 = Math.atan2(boss.pos.x - P.pos.x, boss.pos.z - P.pos.z) + Math.PI - 0.5; let first = true; const tp = new V3(), tq = new V3();
  startCine(1e6, (t, p, l) => { const a = a0 + t * 0.09, r = 4.6 + 0.5 * Math.sin(t * 0.2); tp.set(P.pos.x + Math.sin(a) * r, 1.15 + 0.25 * Math.sin(t * 0.15), P.pos.z + Math.cos(a) * r); tq.set(P.pos.x, 1.45, P.pos.z); p.lerp(tp, first ? 1 : 0.03); l.lerp(tq, first ? 1 : 0.05); first = false;
    if (Math.random() < 0.5 * Q.parts) { const b = rnd(0, 6.283), rr = rnd(0.5, 6); fire.spawn(P.pos.x + Math.sin(b) * rr, rnd(0, 0.4), P.pos.z + Math.cos(b) * rr, rnd(-0.15, 0.15), rnd(0.4, 1.1), rnd(-0.15, 0.15), rnd(3, 6), rnd(0.03, 0.06), 2.6, 1.9, 0.8, 0.9, -0.05, 0.1); } }, 0.1);
  document.body.classList.add('vict');
}
function waterBurst(p, k, quiet) { // something heavy strikes the pool: a crown of spray, rings, the slap of it
  if (!world.ripple) return; world.ripple(p.x, p.z, 1.6 + k); if (!quiet) sfx.splash(Math.min(0.6, 0.3 + 0.12 * k));
  for (let i = 0; i < 26 * k * Q.parts; i++) { const a = rnd(0, 6.283), v = rnd(1.2, 3.6) * Math.sqrt(k), r = rnd(0.2, 1.4) * k; fire.spawn(p.x + Math.sin(a) * r, 0.08, p.z + Math.cos(a) * r, Math.sin(a) * v, rnd(3, 7.5) * Math.sqrt(k), Math.cos(a) * v, rnd(0.45, 0.85), rnd(0.025, 0.055), 0.9, 1.1, 1.5, 0.8, 11, 0.3); }
  for (let i = 0; i < 6 * k * Q.parts; i++) smoke.spawn(p.x + rnd(-1, 1) * k, 0.2, p.z + rnd(-1, 1) * k, rnd(-1, 1), rnd(0.8, 2), rnd(-1, 1), rnd(0.5, 1), rnd(0.5, 1), 0.55, 0.6, 0.7, 0.14, 1.2, 1.4, 1.6);
}
function waterFx(dt) { // the floor of the cathedral is a pool: anything that touches it leaves rings and throws a little spray
  const W = world; if (!W.ripple) return; const P = player, B = boss;
  const splash = (x, z, s, snd) => { W.ripple(x, z, s); const n = Math.round(7 * s * Q.parts);
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(0.6, 2.2) * s; fire.spawn(x + Math.sin(a) * 0.15, 0.08, z + Math.cos(a) * 0.15, Math.sin(a) * v, rnd(1.4, 3.4) * Math.sqrt(s), Math.cos(a) * v, rnd(0.3, 0.55), rnd(0.02, 0.045), 0.9, 1.1, 1.5, 0.75, 9.5, 0.4); }
    if (s > 0.9) for (let i = 0; i < 3 * Q.parts; i++) smoke.spawn(x + rnd(-0.3, 0.3), 0.15, z + rnd(-0.3, 0.3), rnd(-0.8, 0.8), rnd(0.4, 1.2), rnd(-0.8, 0.8), rnd(0.4, 0.8), rnd(0.3, 0.6), 0.5, 0.56, 0.66, 0.16, 1.5, 1.5, 1.6);
    if (snd) sfx.splash(snd); };
  const feet = (A, st, thr, s, snd) => { for (const n of ['LeftFoot', 'RightFoot']) { const y = A.bones[n].getWorldPosition(tmp).y; if (st[n] === undefined) st[n] = false; if (!st[n] && y < thr) { st[n] = true; splash(tmp.x, tmp.z, s, snd); } else if (st[n] && y > thr * 1.35) st[n] = false; } };
  G.wf = G.wf || { p: {}, b: {}, roll: 0, hem: 0, bp: new V3() };
  if (P.y < 0.3) feet(P.A, G.wf.p, 0.15, P.state === 'roll' ? 0.9 : 0.55, 0);
  if (P.state === 'roll' || P.state === 'down') { G.wf.roll -= dt; if (G.wf.roll <= 0) { G.wf.roll = 0.14; splash(P.pos.x, P.pos.z, 0.9, 0); G.wf.rollS = 1; } } else { G.wf.roll = 0; G.wf.rollS = 0; }
  if (!B.hidden && B.pos.y + (B.hoverY || 0) < 0.5) {
    if (B.q) { const sp = Math.hypot(B.pos.x - G.wf.bp.x, B.pos.z - G.wf.bp.z) / Math.max(dt, 1e-3); G.wf.hem -= dt * clamp(sp, 0, 6); if (G.wf.hem <= 0) { G.wf.hem = 1.3; const a = rnd(0, 6.283), h = B.q.gown.hem, r = B.q.gown.hemR * rnd(0.5, 1); splash(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r, 1.1, 0); } }
    else feet(B.A, G.wf.b, 0.36, 1.5, 0.45);
  }
  G.wf.bp.copy(B.pos);
}
function resetFight() {
  const P = player, B = boss; clearHazards(); G.stat = { time: 0, hits: 0, parry: 0 }; if (G.soul) { G.soul.on = false; G.soul.mesh.visible = false; G.soul.light.intensity = 0; } $('victory').classList.remove('on'); { const vb = $('vbtns'); if (vb) vb.style.display = 'none'; } document.body.classList.remove('vict'); world.vglow = 0; B.headDown = 0; B.shakeX = 0; B.dg = 1;
  P.lastBP = -9; P.noParry = false; P.blockWas = false; P.pos.set(0, 0, 11.5); P.yaw = Math.PI; P.hp = P.maxHp; P.st = P.maxSt; P.flasks = 4; P.imp.set(0, 0, 0); P.inv = 0; P.healLeft = 0; P.stDelay = 0; P.y = 0; P.ghost = 1; P.A.mixer.stopAllAction(); P.A.cur = null; setP('free'); P.trail.clear();
  endCine(); B.pos.set(0, 0, -12); B.yaw = 0; B.phase = 1; B.maxHp = PH[1].hp; B.hp = B.maxHp; B.posture = 0; B.postDelay = 0; B.alive = true; B.hidden = false; B.won = false; B.cd = 1; B.stepT = 0; B.flash = 0; B.flinch = 0; B.last = null; B.ghost = 1; B.grow = 1; B.windup = 0; B.cape.scale = 1; B.capeK = 1; B.ench = 1; B.swordK = 1; setMorphPhase(1); B.haloSpin = 1; B.roarT = 0; B.wingF = null; B.wf = 0; B.wb = 0; B.hoverY = 0; B.flyTarget = 0; B.flyS = 0; B.pitch = 0; B.pitchS = 0; B.wphase = 0; B.reactCd = 0; B.farT = 0; for (const g of B.halo.children) { g.userData.free = false; g.userData.s = 0; }
  B.A.root.visible = true; B.A.mixer.stopAllAction(); B.A.cur = null; setB('sleep'); play(B.A, B.q ? 'Idle_Loop' : 'Crouch_Idle_Loop', { loop: true, fade: 0 }); if (B.q) B.headDown = 0.5; B.trail.clear(); B.cape.init = false; P.cape.init = false;
  cam.yaw = 0; cam.pitch = 0.16; cam.pivot.set(0, 1.5, 11.5); G.time = 0; G.lock = false; G.desat = 0; G.slowT = 0; G.hitstop = 0; G.dmgT = 0; G.dmgSum = 0; G.fade = 0;
  world.setMood(1, false); sfx.setPhase(1); sfx.musicVol(0.22, 1); world.setLitAll(1); world.candleLit = 1; setAssemble(1); B.soul = 1;
  world.dim = 1; B.haloK = 1; B.lift = 0; B.hunch = 0; B.coc = 0; B.spasm = 0; B.shardN = 0; B.postureMax = 100; B.poiseT = 0; B.cdBonus = 0; dissolveEnd(); B.maskOff = false; B.bsw = 0; G.glaiveFall = null; if (B.blown) { for (const o of B.blown) o.visible = true; B.blown = null; } if (G.debris) { for (const d of G.debris) scene.remove(d.m); G.debris.length = 0; } if (G.planted) { scene.remove(G.planted); G.planted = null; } if (G.maskProp) { scene.remove(G.maskProp.m); G.maskProp = null; } if (G.bell) G.bell.visible = false; if (G.beam) G.beam.visible = false; if (G.safe) for (const s2 of G.safe) s2.visible = false; if (G.tide) G.tide.clear(); if (world.altarRing) { const hp = world.altarRing; hp.visible = true; hp.position.copy(hp.userData.home); hp.scale.setScalar(hp.userData.s); hp.rotation.set(0, 0, 0); } if (B.q) { B.q.gown.init = false; B.q.ecl.init = false; }
  if (B.h) huntReset();
  if (!G.noCine) (G.hunt ? introCineHunt : G.moon ? introCineMoon : introCine)();
  $('bn').textContent = PH[1].name; $('bsub').textContent = ''; $('boss').classList.remove('on'); $('banner').style.opacity = 0; bannerT = 0; updatePips();
}
G.reset = resetFight;
function bindInput() {
  const el = renderer.domElement, buf = t => { input.buf = { type: t, t: G.time }; };
  addEventListener('keydown', e => {
    if (e.repeat) return; input.keys[e.code] = true;
    if (G.cine && G.cine.t > 0.6 && boss.state === 'intro' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) { G.cine.t = G.cine.dur - G.cine.blend; finishIntro(); return; }
    if (boss && boss.state === 'trans' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') && !e.repeat && skipTrans()) { e.preventDefault(); return; }
    if (e.code === 'KeyH') $('keys2').classList.toggle('hide');
    if (e.code === 'Space') { if (!e.repeat) buf('roll'); e.preventDefault(); }
    if (!e.repeat) { if (e.code === 'KeyR') buf('heavy'); if (e.code === 'KeyF') buf('jump'); if (e.code === 'KeyE') buf('drink'); }
    if (e.code === 'Tab') { G.lock = !G.lock; e.preventDefault(); }
  });
  addEventListener('keyup', e => { input.keys[e.code] = false; });
  addEventListener('blur', () => { input.keys = {}; input.block = false; });
  addEventListener('mousedown', e => {
    if (e.target && e.target.id === 'god') return;
    if (G.touch) return; // touch has its own layer; ignore the mouse events browsers synthesise from taps
    if (!G.noLock) sfx.init();
    if (!G.noLock && document.pointerLockElement !== el) { const vb = $('vbtns'); if (!G.entered || (vb && vb.style.display === 'flex')) return; /* menus keep the cursor */ lockPointer(); return; }
    if (G.cine && G.cine.t > 0.6 && boss.state === 'intro') { G.cine.t = G.cine.dur - G.cine.blend; finishIntro(); return; }
    if (player.state === 'dead' && G.deadT > 2.5) { resetFight(); return; }
    if (e.button === 0) buf('light'); if (e.button === 2) { input.block = true; buf('block'); if (player.state === 'block' && player.t > 0.3) player.t = 0; } if (e.button === 1) { G.lock = !G.lock; e.preventDefault(); } /* pressing the wheel takes or drops the lock */
  });
  addEventListener('mouseup', e => { if (e.button === 2) input.block = false; });
  addEventListener('contextmenu', e => e.preventDefault());
  const held = () => G.lock && boss && boss.alive && !boss.hidden && boss.state !== 'sleep' && player.state !== 'dead'; // locked on: the camera is his, the mouse does not turn it
  addEventListener('mousemove', e => { if (document.pointerLockElement === el && !held()) { cam.yaw -= e.movementX * 0.0026; cam.pitch = clamp(cam.pitch + e.movementY * 0.0022, -0.5, 1.3); G.lookT = 1.6; } });
  if (G.touch) { // ---- on-screen controls: left thumb moves, right thumb looks, buttons act
    const layer = $('touch'), joy = $('joy'), knob = joy.firstElementChild; let jid = null, lid = null, jx0 = 0, jy0 = 0, lx = 0, ly = 0;
    const skipIntro = () => { if (boss.state === 'trans' && skipTrans()) return true; if (G.cine && G.cine.t > 0.6 && boss.state === 'intro') { G.cine.t = G.cine.dur - G.cine.blend; finishIntro(); return true; } return false; };
    const R = () => 52 * parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--b') || 1);
    const setKnob = (x, y) => { knob.style.transform = 'translate(' + (x * R()) + 'px,' + (y * R()) + 'px)'; };
    const endJoy = () => { jid = null; input.jx = input.jy = 0; joy.classList.remove('on'); joy.style.left = joy.style.top = joy.style.bottom = ''; setKnob(0, 0); };
    layer.addEventListener('pointerdown', e => {
      e.preventDefault(); if (!G.noLock) sfx.init(); if (e.target !== layer) return;
      if (player.state === 'dead' && G.deadT > 2.5) { resetFight(); return; }
      if (G.cine) return;
      if (e.clientX < innerWidth * 0.45 && jid === null) { jid = e.pointerId; jx0 = e.clientX; jy0 = e.clientY; const r = joy.offsetWidth / 2; joy.style.left = (jx0 - r) + 'px'; joy.style.top = (jy0 - r) + 'px'; joy.style.bottom = 'auto'; joy.classList.add('on'); }
      else if (lid === null) { lid = e.pointerId; lx = e.clientX; ly = e.clientY; }
    });
    addEventListener('pointermove', e => {
      if (e.pointerId === jid) { let x = (e.clientX - jx0) / R(), y = (e.clientY - jy0) / R(); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const dz = l < 0.18 ? 0 : 1; input.jx = x * dz; input.jy = y * dz; setKnob(x, y); }
      else if (e.pointerId === lid && G.lock && boss && boss.alive && !boss.hidden && boss.state !== 'sleep') { lx = e.clientX; ly = e.clientY; }
      else if (e.pointerId === lid) { const k = 900 / Math.max(innerWidth, 500); cam.yaw -= (e.clientX - lx) * 0.0052 * k; cam.pitch = clamp(cam.pitch + (e.clientY - ly) * 0.004 * k, -0.5, 1.3); lx = e.clientX; ly = e.clientY; G.lookT = 1.6; }
    });
    const up = e => { if (e.pointerId === jid) endJoy(); if (e.pointerId === lid) lid = null; };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    const btn = (id, down, rel) => { const el2 = $(id); let pid = null;
      el2.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (G.cine) return; if (player.state === 'dead' && G.deadT > 2.5) { resetFight(); return; } pid = e.pointerId; el2.classList.add('dn'); down(); });
      const r = e => { if (e.pointerId !== pid) return; pid = null; el2.classList.remove('dn'); if (rel) rel(); }; addEventListener('pointerup', r); addEventListener('pointercancel', r); };
    btn('tatk', () => buf('light')); btn('theavy', () => buf('heavy')); btn('tjump', () => buf('jump')); btn('tflask', () => buf('drink')); btn('tlock', () => { G.lock = !G.lock; });
    btn('troll', () => { buf('roll'); input.keys.ShiftLeft = true; }, () => { input.keys.ShiftLeft = false; });
    btn('tblock', () => { input.block = true; buf('block'); if (player.state === 'block' && player.t > 0.3) player.t = 0; }, () => { input.block = false; });
    { const setPause = on => { G.userPause = on; if (on) { endJoy(); lid = null; input.block = false; input.keys = {}; input.buf = null; } else G.last = performance.now(); $('pause').textContent = '已暫停　·　點擊畫面繼續'; }; // a phone has no Esc: its own button, and the game also stops by itself when the app is put away
      $('tpause').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (player.state !== 'dead' && !(boss && boss.won)) setPause(true); });
      $('pause').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (G.userPause) setPause(false); });
      document.addEventListener('visibilitychange', () => { if (document.hidden && G.entered && player.state !== 'dead' && !(boss && boss.won)) setPause(true); }); }
    $('skip').addEventListener('pointerdown', e => { e.preventDefault(); skipIntro(); });
    for (const ev of ['touchstart', 'touchmove', 'gesturestart', 'dblclick']) document.addEventListener(ev, e => { if (G.started) e.preventDefault(); }, { passive: false }); // no page zoom / scroll / rubber-banding while playing
    addEventListener('blur', endJoy); document.addEventListener('visibilitychange', () => { if (document.hidden) { endJoy(); lid = null; input.block = false; input.keys = {}; } else G.last = performance.now(); });
  }
  document.addEventListener('pointerlockerror', () => { /* browser needs ~1s after Esc before re-locking; the player just clicks again */ });
}
function updateCamera(dt) {
  const P = player, B = boss, up = B.alive && !B.hidden && B.state === 'atk' ? clamp(B.pos.y / 4, 0, 1) : 0, locked = (G.lock || up > 0.1) && B.alive && !B.hidden && P.state !== 'dead';
  const d = dist2(P.pos, B.pos); G.airK = (G.airK || 0) + (up - (G.airK || 0)) * (1 - Math.exp(-2.5 * dt)); const air = G.airK;
  G.lookT = (G.lookT || 0) - dt;
  if (locked && G.lookT <= 0) { const want = Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z); cam.yaw += angDiff(cam.yaw, want) * (1 - Math.exp(-5.5 * dt)); cam.pitch += (0.1 + clamp((7 - d) * 0.02, 0, 0.1) + air * 0.3 - cam.pitch) * (1 - Math.exp(-4 * dt)); }
  tmp.copy(P.pos); tmp.y = 1.5 + P.y * 0.6 + (B.alive && !B.hidden ? clamp((11 - d) / 8, 0, 1) * 0.9 : 0); cam.pivot.lerp(tmp, 1 - Math.exp(-13 * dt));
  const near = B.alive && !B.hidden ? clamp((11 - d) / 8, 0, 1) : 0, wantDist = 5.9 + near * 3.3 * (0.6 + 0.4 * B.grow) + air * 6; cam.dist += (wantDist - cam.dist) * (1 - Math.exp(-3 * dt));
  const cp = Math.cos(cam.pitch); tmp.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp);
  let dd = cam.dist; tmp3.set(Math.cos(cam.yaw) * 0.85, 0.25, -Math.sin(cam.yaw) * 0.85); tmp2.copy(cam.pivot).addScaledVector(tmp, dd).add(tmp3);
  if (Math.hypot(tmp2.x, tmp2.z) > 20.2) { let lo = 0, hi = 1; for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; tmp2.copy(cam.pivot).addScaledVector(tmp, dd * m).addScaledVector(tmp3, m); if (Math.hypot(tmp2.x, tmp2.z) > 20.2) hi = m; else lo = m; } tmp2.copy(cam.pivot).addScaledVector(tmp, dd * lo).addScaledVector(tmp3, lo); } // against the edge of the arena it comes in smoothly, not in steps
  tmp2.y = Math.max(0.35, tmp2.y);
  if (locked && G.lookT <= 0) { tmp.copy(B.pos); tmp.y += 2.9; tmp.lerp(cam.pivot, 0.62); } else tmp.copy(cam.pivot);
  if (air > 0.001) { tmp3.copy(cam.pivot).lerp(B.pos, 0.5); tmp3.y = 4.4; tmp.lerp(tmp3, air); } // far and high enough that the hero at the bottom and the king overhead are both in frame
  cam.look.lerp(tmp, 1 - Math.exp(-10 * dt));
  G.trauma = Math.max(0, G.trauma - dt * 1.7); const s = G.trauma * G.trauma, t = performance.now() * 0.001;
  camera.position.set(tmp2.x + Math.sin(t * 61) * s * 0.3, tmp2.y + Math.sin(t * 73 + 2) * s * 0.3, tmp2.z + Math.sin(t * 67 + 4) * s * 0.3);
  if (G.cine) { const c = G.cine; c.t += dt; c.cam(Math.min(c.t, c.dur), c.p, c.l); const left = c.dur - c.t, b0 = clamp(1 - left / c.blend, 0, 1), b = b0 * b0 * (3 - 2 * b0);
    camera.position.lerpVectors(c.p, tmp2.copy(camera.position), b); c.l.lerp(cam.look, b); camera.lookAt(c.l); if (c.t >= c.dur) endCine(); }
  else camera.lookAt(cam.look);
  camera.rotation.z += Math.sin(t * 57) * s * 0.04;
  G.fovKick = (G.fovKick || 0) * Math.exp(-9 * dt); camera.fov = 54 + 8 * (G.airK || 0) - G.fovKick; camera.updateProjectionMatrix(); G.fl.intensity *= Math.exp(-20 * dt); if (G.moon) G.fl.intensity = Math.min(G.fl.intensity, 12);
}
function hud(dt) {
  const P = player, B = boss, bar = (id, v) => { $(id).style.transform = 'scaleX(' + clamp(v, 0, 1) + ')'; };
  const ph = P.hp / P.maxHp, bh = B.hp / B.maxHp;
  P.ghost = ph > P.ghost ? ph : P.ghost + (ph - P.ghost) * (1 - Math.exp(-2.2 * dt)); B.ghost = bh > B.ghost ? bh : B.ghost + (bh - B.ghost) * (1 - Math.exp(-2.2 * dt));
  bar('php', ph); bar('phpG', P.ghost); bar('pst', P.st / P.maxSt); bar('bhp', bh); bar('bhpG', B.ghost); bar('bpo', B.posture / B.postureMax);
  { const sk2 = $('skip'), show = !!G.cine && (B.state === 'intro' || (B.state === 'trans' && B.t > 1.2)); sk2.style.transition = 'none'; sk2.style.visibility = show ? 'visible' : 'hidden'; sk2.style.opacity = show ? 0.95 : 0; sk2.style.pointerEvents = show && G.touch ? 'auto' : 'none'; } /* set outright, not left to a style rule and a fade */
  $('fn').textContent = P.flasks; $('hpn').textContent = Math.max(0, Math.ceil(P.hp)) + ' / ' + P.maxHp; $('stn').textContent = Math.ceil(P.st);
  G.stFlash = Math.max(0, (G.stFlash || 0) - dt); $('pst').parentElement.style.boxShadow = G.stFlash > 0 ? '0 0 12px 2px #ff3020' : ''; G.dodgeT = (G.dodgeT || 0) - dt;
  $('php').parentElement.style.boxShadow = P.healLeft > 0 ? '0 0 14px 3px #ff4a3a' : '';
  $('lockst').textContent = G.lock ? '鎖定中' : '未鎖定'; $('lockst').className = G.lock ? 'on' : '';
  $('kblock').className = P.state === 'block' ? 'act' : ''; $('kflask').textContent = '喝藥（剩 ' + P.flasks + '）';
  for (const e of $('ctexts').children) { if (!(e._life > 0)) continue; e._life -= dt; const age = 1.3 - e._life; tmp.copy(e._pos); tmp.y += age * 0.45; tmp.project(camera);
    if (e._life <= 0 || tmp.z > 1) { e.className = 'ct'; e._life = 0; continue; }
    e.style.left = ((tmp.x + 1) / 2 * innerWidth + e._dx) + 'px'; e.style.top = ((1 - tmp.y) / 2 * innerHeight) + 'px'; e.style.transform = 'translate(-50%,-50%) rotate(' + e._rot + 'deg)'; }
  if (G.moveT > 0) { G.moveT -= dt; if (G.moveT <= 0) $('bmove').className = ''; }
  G.dmgT -= dt; $('bdmg').style.opacity = G.dmgT > 0 ? 1 : 0; if (G.dmgT > 0) $('bdmg').textContent = Math.round(G.dmgSum);
  const lk = $('lock'); if (G.touch) $('tlock').classList.toggle('on', !!G.lock);
  if (G.lock && B.alive && !B.hidden && B.state !== 'sleep') { B.A.bones.spine_02.getWorldPosition(tmp).project(camera); lk.style.opacity = tmp.z < 1 ? 0.85 : 0; lk.style.left = ((tmp.x + 1) / 2 * innerWidth) + 'px'; lk.style.top = ((1 - tmp.y) / 2 * innerHeight) + 'px'; } else lk.style.opacity = 0;
  $('prompt').style.opacity = (B.state === 'stun' && dist2(P.pos, B.pos) < 4.6 && P.state !== 'atk') ? 1 : 0;
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').style.opacity = 0; }
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - G.last) / 1000, dtR = Math.min(0.05, raw); G.last = now; G.rawDt = Math.min(0.6, raw);
  if (G.manual) return;
  tick(dtR, now);
  // keep it smooth: drop / restore internal resolution based on the measured frame rate
  if (raw < 0.25 && !document.hidden) { G.fAcc = (G.fAcc || 0) + raw; G.fN = (G.fN || 0) + 1; }
  if (G.fAcc >= 1) {
    const fps = G.fN / G.fAcc; G.fps = fps; G.fAcc = 0; G.fN = 0;
    // two slow seconds in a row before giving up sharpness, so one heavy moment in a cutscene does not start the picture stepping down
    // first give up sparks and shadow refresh (hardly seen); only then sharpness, a little at a time and never below a floor that still looks crisp; and climb back quickly
    const floor = Q === QUAL.low ? 0.55 : Math.max(0.8, Q.pr * 0.78);
    if (fps < 50) { G.up = 0; G.low = (G.low || 0) + 1; if (G.low >= 2 || fps < 32) { G.low = 0;
        if (!G.lite) { G.lite = true; Q.parts *= 0.6; renderer.shadowMap.autoUpdate = false; }
        else if (G.pr > floor) { G.pr = Math.max(floor, G.pr - (fps < 32 ? 0.12 : 0.06)); if (G.rose) G.prCap = G.pr; /* that climb was too much: do not try it again, or the picture breathes */ G.rose = false; resize(); } } }
    else if (fps > 57 && G.pr < Math.min(Q.pr, G.prCap || 9)) { G.low = 0; G.up = (G.up || 0) + 1; if (G.up >= 3 && !G.cine) { G.pr = Math.min(Q.pr, G.prCap || 9, G.pr + 0.1); G.up = 0; G.rose = true; resize(); } }
    else { G.up = 0; G.low = 0; }
  }
}
G.step = (n = 1, dt = 1 / 60, nr = false) => { G.manual = true; for (let i = 0; i < n; i++) { G.fakeNow = (G.fakeNow || 0) + dt * 1000; tick(dt, G.fakeNow, nr || i < n - 1); } };
function tick(dtR, now, skipRender) {
  const paused = G.userPause ? !(boss && boss.won) : !G.noLock && !G.touch && document.pointerLockElement !== renderer.domElement && !(boss && boss.won); // the tally screen frees the mouse for its buttons: that is not a pause
  $('pause').style.display = paused ? 'flex' : 'none';
  if (!G.entered && !G.manual) return; // still on the loading page
  if (paused) { composer.render(); return; }
  let dt = dtR;
  if (G.hitstop > 0) { G.hitstop -= dtR; dt *= 0.04; } else if (G.slowT > 0) { G.slowT -= dtR; dt *= G.slowF; }
  G.time += dt; if (G.deadT !== undefined) G.deadT += dtR;
  const P = player, B = boss;
  playerLogic(dt); bossLogic(dt);
  // keep the two bodies apart
  if (B.alive && !B.hidden && B.pos.y < 1.5 && P.y < 1.2) { const dx = P.pos.x - B.pos.x, dz = P.pos.z - B.pos.z, d = Math.hypot(dx, dz) || 0.001, min = P.r + B.r; if (d < min) { const push = min - d; P.pos.x += dx / d * push; P.pos.z += dz / d * push; } }
  P.A.root.position.set(P.pos.x, P.y, P.pos.z); P.A.root.rotation.y = P.yaw;
  B.A.root.position.copy(B.pos); B.A.root.position.y += (B.hoverY || 0) - (B.hidden ? 400 : 0); B.A.root.position.x += B.shakeX || 0; B.A.root.rotation.order = 'YXZ'; B.A.root.rotation.y = B.yaw; B.pitchS = (B.pitchS || 0) + ((B.pitch || 0) + 0.1 * B.mv.hover - (B.pitchS || 0)) * Math.min(1, 6 * dt); B.A.root.rotation.x = B.pitchS;
  P.A.mixer.update(dt); B.A.mixer.update(dt); retarget(P.A); retarget(B.A); roarPose(dt);
  P.A.root.updateMatrixWorld(true); B.A.root.updateMatrixWorld(true);
  playerPost(dt); bossPost(dt); updateHazards(dt); updateSoul(dt); waterFx(dt);
  if (B.alive && !G.cine && !['sleep', 'intro', 'wake'].includes(B.state) && P.state !== 'dead') G.stat.time += dtR;
  world.update(dt, Q.parts); fire.update(dt); smoke.update(dt); rings.update(dt); vfx.update(dt);
  updateCamera(dtR); hud(dtR);
  // grade
  const u = grade.uniforms; u.uTime.value = now * 0.001; G.flash = Math.max(0, G.flash - dtR * 2.2); u.uFlash.value.w = G.flash * (G.moon ? 0.35 : 1);
  G.desat += ((P.state === 'dead' ? 0.85 : 0) - G.desat) * (1 - Math.exp(-1.5 * dtR)); u.uDesat.value = G.desat;
  u.uVig.value = 0.95 + (1 - P.hp / P.maxHp) * 0.5; u.uCA.value = 0.003 + G.trauma * 0.02;
  G.fade = Math.min(1, G.fade + (G.manual ? dtR : Math.max(dtR, G.rawDt || 0)) * 0.6); u.uFade.value = G.fade;
  if (G.debugCam) { const c = G.debugCam; camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); }
  for (const o of rings.list) if (o.follow) o.m.position.set(player.pos.x, 0.08, player.pos.z); syncLights(); if (G.lite) renderer.shadowMap.needsUpdate = ((G.fc = (G.fc || 0) + 1) & 1) === 0; if (!skipRender) composer.render();
}
