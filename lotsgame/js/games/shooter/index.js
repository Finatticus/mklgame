// 蒼穹戰機：寫實 3D 縱向射擊，五個關卡。不需下注，依分數與過關數發放遊戲幣；
// 另外累積「戰功」在機庫購買戰機與永久強化。
import * as store from '../../store.js';
import * as audio from '../../audio.js';
import { h, fmt, toast, modal } from '../../ui.js';
import { segmented, hero } from '../shared/setup.js';
import { STAGES, STAGE_BONUS } from './stages.js';
import { PLANES, PLANE_ORDER, UPGRADES } from './planes.js';

const ID = 'shooter', NAME = '蒼穹戰機';
const MAX_CONTINUES = 2;
const DIFFS = { normal: { label: '普通', rate: 1, desc: '敵彈較慢，適合熟悉關卡' }, hard: { label: '困難', rate: 1.5, desc: '敵彈更快更密，獎勵 1.5 倍' } };
const meritOf = (score, cleared, diff) => Math.round((Math.floor(score / 40) + cleared * 300) * DIFFS[diff].rate);

export const RULES = `
<h4>目標</h4>
<p>駕駛戰機飛越海岸、山谷、沙漠、雪原與敵軍要塞五個關卡，擊落敵機、摧毀地面部隊，打倒每關最後的頭目。</p>
<h4>操作</h4>
<ul>
<li><strong>手指在畫面任何地方拖曳</strong>，戰機會跟著移動（移動量放大 1.25 倍，手指不會擋住機身）。射擊是自動的。</li>
<li>右下角圓鈕施放<strong>炸彈</strong>：清除畫面上所有敵彈、重創敵人，並短暫無敵。</li>
<li>電腦可用方向鍵或 WASD 移動，空白鍵或 X 放炸彈。</li>
<li>只有機身中央一小點碰到子彈才算中彈，機翼擦過不算。</li>
</ul>
<h4>道具</h4>
<table>
<tr><td>V／L</td><td>武器徽章會在紅色 V（機砲，散射範圍廣）與藍色 L（雷射，集中貫穿）之間變換。撿到相同武器提升火力，不同武器則切換。火力最高 8 級。</td></tr>
<tr><td>P</td><td>目前武器火力提升一級。</td></tr>
<tr><td>M</td><td>追蹤飛彈加一級（鷹擊最高 6 級，其他 4 級）。</td></tr>
<tr><td>B</td><td>炸彈加一，最多 6 顆。</td></tr>
<tr><td>金勳章</td><td>加分，連續撿取分數越來越高。</td></tr>
</table>
<p>道具通常由沙色的運輸直升機或卡車攜帶。中彈會失去一架戰機，火力下降兩級。每次出擊的敵機路線、運輸機攜帶的道具會有些變化。</p>
<h4>機庫</h4>
<p>每次出擊依分數與過關數獲得<strong>戰功</strong>（每 40 分 1 點、每過一關 300 點，困難模式 1.5 倍），可在機庫購買：</p>
<table>
${PLANE_ORDER.map((k) => `<tr><td>${PLANES[k].name}</td><td>${PLANES[k].desc}${PLANES[k].price ? '（' + fmt(PLANES[k].price) + ' 戰功）' : '（初始機體）'}</td></tr>`).join('')}
${Object.values(UPGRADES).map((u) => `<tr><td>${u.name}</td><td>${u.desc}，最多 ${u.max} 級</td></tr>`).join('')}
</table>
<h4>勝負與接關</h4>
<ul>
<li>開局 3 架備用機，分數達到 10 萬與 30 萬各再加一架；全部用完即遊戲結束。可以接關 ${MAX_CONTINUES} 次，接關後分數歸零重新計算，但保留已過的關卡。</li>
<li>每次進入新關卡會自動存檔，離開後可從該關開頭接著玩。</li>
</ul>
<h4>遊戲幣</h4>
<p>不需下注。結束時依分數與過關數發放：</p>
<table>
<tr><th>項目</th><th>獎勵</th></tr>
<tr><td>分數</td><td>每 100 分 1 枚</td></tr>
${STAGE_BONUS.map((b, i) => `<tr><td>通過第 ${i + 1} 關</td><td>${fmt(b)}</td></tr>`).join('')}
<tr><td>困難模式</td><td>以上全部 × 1.5</td></tr>
</table>
<p class="credit">戰機、直升機、戰車、艦艇模型：manilov.ap、Muhamad Mirza Arrafi、SB-129、SIpriv、Brout、Savy、Lemper_Studio（Sketchfab，CC-BY 4.0）。地形航照、樹木與屋頂：Poly Haven（CC0）。</p>`;

export async function mount(root, ctx) {
  let alive = true, game = null, run = null, V = null, tab = 'sortie';
  const P = () => {
    const p = Object.assign({ diff: 'normal', plane: 'f22', merit: 0, owned: ['f22'], upg: {} }, store.getData().settings.shooter || {});
    p.upg = p.upg || {}; if (!p.owned || !p.owned.length) p.owned = ['f22'];
    if (!p.owned.includes(p.plane)) p.plane = 'f22';
    return p;
  };
  const save = (p) => store.setSetting('shooter', p);
  const best = () => (store.getData().settings.shooterBest || 0);

  function payoutOf(r) {
    const bonus = r.cleared.reduce((a, i) => a + STAGE_BONUS[i], 0);
    return Math.round((Math.floor(r.bankScore / 100) + bonus) * DIFFS[r.diff].rate);
  }

  // ---------------- 選單 ----------------
  function showSetup() {
    teardown();
    const body = h('div');
    const tabs = segmented({ label: '', value: tab, options: [{ value: 'sortie', label: '出擊' }, { value: 'hangar', label: '機庫' }], onChange: (v) => { tab = v; draw(); } });
    const draw = () => body.replaceChildren(tab === 'sortie' ? sortieView() : hangarView());
    draw();
    root.replaceChildren(h('div', { class: 'setup' }, hero(ID, NAME, '寫實 3D 縱向射擊 · 五個關卡'), tabs, body));
  }
  function sortieView() {
    const p = P();
    const saved = store.loadGame(ID);
    const diffOpt = segmented({ label: '難度', hint: DIFFS[p.diff].desc, value: p.diff, options: Object.entries(DIFFS).map(([k, d]) => ({ value: k, label: d.label })), onChange: (v) => { const q = P(); q.diff = v; save(q); diffOpt.setHint(DIFFS[v].desc); } });
    const planeOpt = segmented({ label: '機體', hint: PLANES[p.plane].desc, value: p.plane, options: p.owned.map((k) => ({ value: k, label: PLANES[k].name })), onChange: (v) => { const q = P(); q.plane = v; save(q); planeOpt.setHint(PLANES[v].desc); } });
    const stages = h('div', { class: 'sh-stages' }, ...STAGES.map((s, i) => h('div', { class: 'sh-stagechip' }, h('b', null, String(i + 1)), h('span', null, s.title.split(' · ')[1]))));
    return h('div', null, stages, planeOpt, diffOpt,
      h('div', { class: 'stake-summary' }, h('div', null, h('small', null, '最高分'), h('b', null, fmt(best()))), h('div', null, h('small', null, '戰功'), h('b', { class: 'num' }, fmt(p.merit)))),
      h('button', { class: 'btn btn-gold btn-block', onClick: () => begin(null) }, '出擊'),
      saved && saved.run ? h('button', { class: 'btn btn-block', style: 'margin-top:10px', onClick: () => begin(saved.run) }, '從第 ' + (saved.run.stage + 1) + ' 關繼續') : null,
      h('p', { class: 'login-note', style: 'text-align:center' }, '不需下注。每 100 分得 1 枚遊戲幣，另有過關獎勵。'));
  }
  function hangarView() {
    const p = P();
    const wrap = h('div', { class: 'rc-list' });
    const draw = () => {
      const q = P();
      wrap.replaceChildren(
        h('div', { class: 'rc-credits' }, h('span', null, '戰功'), h('b', { class: 'num' }, fmt(q.merit))),
        ...PLANE_ORDER.map((k) => {
          const c = PLANES[k], own = q.owned.includes(k);
          return h('div', { class: 'rc-car' + (own ? ' own' : '') },
            h('div', { class: 'rc-car-head' }, h('b', null, c.name), h('span', null, own ? (q.plane === k ? '出擊中' : '已擁有') : fmt(c.price) + ' 戰功')),
            h('p', { class: 'sh-desc' }, c.desc),
            own ? (q.plane === k ? null : h('button', { class: 'btn btn-block', onClick: () => { const r = P(); r.plane = k; save(r); draw(); } }, '選用'))
              : h('button', { class: 'btn btn-gold btn-block', disabled: q.merit < c.price, onClick: () => { const r = P(); r.merit -= c.price; r.owned.push(k); r.plane = k; save(r); audio.chime('win'); toast('購入 ' + c.name); draw(); } }, '購買'));
        }),
        h('div', { class: 'rc-car own' },
          h('div', { class: 'rc-car-head' }, h('b', null, '永久強化'), h('span', null, '所有機體共用')),
          h('div', { class: 'rc-ups' }, ...Object.entries(UPGRADES).map(([k, u]) => {
            const lv = q.upg[k] || 0, max = lv >= u.max, cost = max ? 0 : u.cost[lv];
            return h('button', { class: 'btn btn-sm' + (max ? '' : ' btn-gold'), disabled: max || q.merit < cost, title: u.desc, onClick: () => { const r = P(); r.merit -= cost; r.upg[k] = lv + 1; save(r); audio.play('power', { volume: 0.3 }); draw(); } }, u.name + ' ' + lv + '/' + u.max + (max ? '' : ' · ' + fmt(cost)));
          }))));
    };
    draw(); void p;
    return wrap;
  }

  // ---------------- 遊戲畫面 ----------------
  async function begin(savedRun) {
    const p = P();
    const up = p.upg;
    run = savedRun ? { ...savedRun } : { diff: p.diff, plane: p.plane, stage: 0, score: 0, bankScore: 0, cleared: [], continues: 0, lives: 3 + (up.lives || 0), bombs: 3 + (up.bombs || 0), weapon: 'V', lv: 1 + (up.power || 0), mis: PLANES[p.plane].misStart, seed: Date.now() % 1e9 };
    run.plane = run.plane || 'f22';
    const cv = h('canvas', { class: 'sh-cv' });
    const bombBtn = h('button', { class: 'sh-bomb', onClick: () => game && game.bomb() }, h('span', null, 'B'), h('small', null, String(run.bombs)));
    const pauseBtn = h('button', { class: 'sh-pause', onClick: () => pause(true), 'aria-label': '暫停' }, h('i'), h('i'));
    const panel = h('div', { class: 'sh-panel' });
    const hudRoot = h('div', { class: 'sh-hudroot' });
    const loadBar = h('i');
    const loading = h('div', { class: 'wf-loading' }, h('b', null, NAME), h('div', { class: 'wf-loadbar' }, loadBar), h('small', null, '正在載入地形與機體'));
    const stage = h('div', { class: 'sh-stage' }, cv, hudRoot, pauseBtn, bombBtn, panel, loading);
    root.replaceChildren(h('div', { class: 'sh' }, stage));
    V = { cv, bombBtn, pauseBtn, panel };
    audio.preload('boom', 'bigboom', 'hitm', 'power', 'laser', 'missile');
    try {
      const { createGame } = await import('./game.js');
      game = await createGame(cv, { difficulty: run.diff, loadout: { plane: run.plane, magnet: up.magnet || 0 }, seed: run.seed + run.stage * 7919, hud: hudRoot, onEvent, onHud, onProgress: (k) => { loadBar.style.transform = `scaleX(${k.toFixed(3)})`; } });
    } catch (e) { console.error(e); toast('載入失敗，請確認網路後再試'); showSetup(); return; }
    if (!alive) return game.destroy();
    loading.classList.add('done'); setTimeout(() => loading.remove(), 600);
    if (location.hostname === 'localhost') window.__shooter = game; // 本機測試用
    game.start(run.stage, { score: run.score, lives: run.lives, bombs: run.bombs, weapon: run.weapon, lv: run.lv, mis: run.mis });
    saveCheckpoint();
  }
  function saveCheckpoint() { const s = game.snapshot(); Object.assign(run, s); store.saveGame(ID, { run }); }

  function onHud(s) {
    if (!V) return;
    V.bombBtn.querySelector('small').textContent = s.bombs;
    V.bombBtn.disabled = s.bombs <= 0;
  }

  function onEvent(type, snap) {
    if (!alive || !game) return;
    if (type === 'clear') {
      run.cleared = [...new Set(run.cleared.concat(snap.stage))];
      run.score = snap.score;
      const last = snap.stage === STAGES.length - 1;
      audio.chime('win');
      if (last) { finish(true); return; }
      panelShow(h('div', null,
        h('b', { class: 'sh-title' }, STAGES[snap.stage].title.split(' · ')[0] + ' 完成'),
        h('div', { class: 'sh-lines' }, h('div', null, h('span', null, '分數'), h('b', { class: 'num' }, fmt(snap.score))), h('div', null, h('span', null, '過關獎勵'), h('b', { class: 'num pos' }, '+' + fmt(Math.round(STAGE_BONUS[snap.stage] * DIFFS[run.diff].rate))))),
        h('button', { class: 'btn btn-gold btn-block', onClick: nextStage }, '前往' + STAGES[snap.stage + 1].title.split(' · ')[0])));
      setTimeout(() => { if (alive && game && game.G.state === 'clear' && V && V.panel.classList.contains('show')) nextStage(); }, 6000);
    }
    if (type === 'over') {
      run.score = snap.score;
      const left = MAX_CONTINUES - run.continues;
      panelShow(h('div', null,
        h('b', { class: 'sh-title' }, '戰機全毀'),
        h('div', { class: 'sh-lines' }, h('div', null, h('span', null, '分數'), h('b', { class: 'num' }, fmt(snap.score))), h('div', null, h('span', null, '已通過'), h('b', null, run.cleared.length + ' 關'))),
        left > 0 ? h('button', { class: 'btn btn-gold btn-block', onClick: cont }, '接關（剩 ' + left + ' 次，分數歸零）') : null,
        h('button', { class: 'btn btn-block', onClick: () => finish(false) }, '結束並結算')));
    }
  }
  function nextStage() {
    if (!game || game.G.state !== 'clear') return;
    panelHide();
    game.next();
    saveCheckpoint();
  }
  function cont() {
    run.bankScore += game.G.score;
    run.continues++;
    game.G.score = 0;
    panelHide();
    game.continueGame();
    saveCheckpoint();
  }
  function pause(v) {
    if (!game) return;
    if (v && (game.G.state === 'clear' || game.G.state === 'over')) return;
    game.pause(v);
    if (v) panelShow(h('div', null,
      h('b', { class: 'sh-title' }, '暫停'),
      h('div', { class: 'sh-lines' }, h('div', null, h('span', null, '目前分數'), h('b', { class: 'num' }, fmt(game.G.score))), h('div', null, h('span', null, '關卡'), h('b', null, STAGES[game.G.stageIdx].title))),
      h('button', { class: 'btn btn-gold btn-block', onClick: () => pause(false) }, '繼續'),
      h('button', { class: 'btn btn-block', onClick: () => finish(false) }, '結束並結算')));
    else panelHide();
  }
  function panelShow(content) { V.panel.replaceChildren(content); V.panel.classList.add('show'); }
  function panelHide() { V && V.panel.classList.remove('show'); }

  function finish(allClear) {
    if (!run || !game) return;
    run.bankScore += game.G.score;
    const total = run.bankScore;
    const payout = payoutOf(run);
    const merit = meritOf(total, run.cleared.length, run.diff);
    const st = store.getData().settings;
    if (total > (st.shooterBest || 0)) store.setSetting('shooterBest', total);
    const q = P(); q.merit += merit; save(q);
    const ev = store.settle(ID, {
      gameName: NAME, mode: DIFFS[run.diff].label + ' · ' + PLANES[run.plane].name, result: allClear ? 'win' : run.cleared.length ? 'draw' : 'lose', payout,
      note: '分數 ' + fmt(total) + ' · 通過 ' + run.cleared.length + ' 關' + (run.continues ? ' · 接關 ' + run.continues + ' 次' : ''),
      marks: allClear ? { shooterAllClear: 1 } : null,
    });
    store.clearGame(ID);
    const cleared = run.cleared.length;
    teardown();
    showSetup();
    modal({
      title: allClear ? '全破' : '出擊結算', center: true,
      body: h('div', null, h('div', { class: 'result-figure pos' }, '+' + fmt(ev.delta)),
        h('div', { class: 'result-lines' },
          h('div', null, h('span', null, '總分'), h('span', null, fmt(total))),
          h('div', null, h('span', null, '通過關卡'), h('span', null, cleared + ' / ' + STAGES.length)),
          h('div', null, h('span', null, '獲得戰功'), h('span', null, '+' + fmt(merit))),
          h('div', null, h('span', null, '結算後餘額'), h('span', null, fmt(ev.balance))))),
      actions: [{ label: '好', value: true, kind: 'gold' }],
    });
  }

  function teardown() { if (game) { game.destroy(); game = null; } V = null; ctx && ctx.setGuard && ctx.setGuard(null); }

  const onVis = () => { if (document.hidden && game && !game.G.paused) pause(true); };
  document.addEventListener('visibilitychange', onVis);

  showSetup();
  return () => { alive = false; document.removeEventListener('visibilitychange', onVis); teardown(); };
}
