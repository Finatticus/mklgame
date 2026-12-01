/* 知識庫：健身／減脂／飲食問答。資料在 js/data/kb/kb-XX.js，進到這頁才載入 */
(function () {
  const { $, $$, esc, icon, LS } = W;
  const FILES = 21;
  const CATS = [
    ['減脂基礎', 'flame'], ['熱量與營養素', 'target'], ['飲食法與策略', 'calendar'], ['外食與超商', 'food'], ['食物百科', 'list'], ['飲料與酒精', 'sparkle'],
    ['重訓基礎與課表', 'dumbbell'], ['增肌', 'trophy'], ['動作技術', 'body'], ['各部位訓練', 'user'], ['有氧與心肺', 'refresh'], ['健身房實用', 'whistle'],
    ['體重體脂與InBody', 'scale'], ['補充品', 'plus'], ['恢復與睡眠', 'clock'], ['傷痛與預防', 'warn'], ['特殊狀況與族群', 'note'], ['心態與習慣', 'check'],
    ['迷思破解', 'close'], ['名詞解釋', 'search'], ['身體運作原理', 'chart'],
  ];
  const FAV = 'wo.kbFav';
  let DATA = null, loading = null;
  let q = '', cat = '', limit = 40, open = null;

  function load() {
    if (DATA) return Promise.resolve(DATA);
    if (loading) return loading;
    const v = (window.APP_CONFIG && window.APP_CONFIG.VERSION) || '';
    const one = (i) => new Promise((res) => {
      const s = document.createElement('script');
      s.src = `js/data/kb/kb-${String(i).padStart(2, '0')}.js?v=${v}`;
      s.onload = s.onerror = () => res();
      document.head.appendChild(s);
    });
    loading = Promise.all(Array.from({ length: FILES }, (_, i) => one(i + 1))).then(() => {
      const order = CATS.map((c) => c[0]);
      DATA = (window.KB_DATA || []).filter((e) => e && e.q && e.a).map((e, i) => {
        const c = order.includes(e.c) ? e.c : '其他';
        return { id: i, c, q: String(e.q), a: String(e.a), k: String(e.k || ''), _q: String(e.q).toLowerCase(), _k: (String(e.k || '') + ' ' + c).toLowerCase(), _a: String(e.a).toLowerCase() };
      });
      return DATA;
    });
    return loading;
  }

  const favs = () => LS.get(FAV, []);
  const isFav = (e) => favs().includes(e.q);
  function toggleFav(e) {
    const f = favs();
    LS.set(FAV, f.includes(e.q) ? f.filter((x) => x !== e.q) : f.concat([e.q]));
  }

  /** 搜尋：空白分隔的每個詞都要出現；出現在問題 > 關鍵字 > 答案 */
  function search(text, c) {
    const terms = text.toLowerCase().split(/[\s,，、]+/).filter(Boolean);
    let list = DATA;
    if (c === '★') list = list.filter(isFav);
    else if (c) list = list.filter((e) => e.c === c);
    if (!terms.length) return list;
    const out = [];
    list.forEach((e) => {
      let score = 0;
      for (const t of terms) {
        if (e._q.includes(t)) score += 5;
        else if (e._k.includes(t)) score += 3;
        else if (e._a.includes(t)) score += 1;
        else return;
      }
      if (e._q.includes(text.trim().toLowerCase())) score += 3;
      if (e._q.startsWith(terms[0])) score += 2;
      out.push([score, e]);
    });
    // 同分時，短的問題通常是基本題，排前面
    return out.sort((a, b) => b[0] - a[0] || a[1].q.length - b[1].q.length || a[1].id - b[1].id).map((x) => x[1]);
  }

  function mark(text, terms) {
    let h = esc(text);
    terms.forEach((t) => {
      const et = esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (et) h = h.replace(new RegExp(et, 'gi'), (m) => `<mark>${m}</mark>`);
    });
    return h;
  }

  function answerHtml(a) {
    let html = '', inList = false;
    a.split('\n').forEach((line) => {
      const t = line.trim();
      if (!t) return;
      if (/^[・•\-]/.test(t)) {
        if (!inList) { html += '<ul>'; inList = true; }
        html += `<li>${esc(t.replace(/^[・•\-]\s*/, ''))}</li>`;
      } else {
        if (inList) { html += '</ul>'; inList = false; }
        html += `<p>${esc(t)}</p>`;
      }
    });
    return html + (inList ? '</ul>' : '');
  }

  function viewKb() {
    const p = W.query();
    if (p.q != null) { q = p.q; cat = ''; }
    if (p.c != null) cat = p.c;
    return W.pageHead('知識庫', '健身・減脂・飲食問答', { back: '#/home' }) + `
      <div class="kb tone-inbody">
        <div class="search kb-search">${icon('search')}<input id="kbq" value="${esc(q)}" placeholder="搜尋：例如 停滯期、便當、肌酸、膝蓋痛" autocomplete="off" enterkeyhint="search"><button type="button" class="kb-clear" id="kbClear" aria-label="清除" ${q ? '' : 'hidden'}>${icon('close')}</button></div>
        <div class="chips" id="kbCats"></div>
        <div id="kbBody"><div class="card empty-mini">載入中…</div></div>
        <p class="hint kb-note">這裡是一般性的健身與營養知識，不能取代醫師、營養師或物理治療師的個別建議。有疾病、用藥、懷孕或持續疼痛，請先詢問專業人員。</p>
      </div><div class="foot-space"></div>`;
  }

  viewKb.mount = (v) => {
    const body = $('#kbBody', v), chips = $('#kbCats', v), inp = $('#kbq', v), clr = $('#kbClear', v);
    const drawChips = () => {
      const nFav = DATA ? DATA.filter(isFav).length : 0;
      chips.innerHTML = `<button class="chip sm ${!cat ? 'on' : ''}" data-c="">全部</button>` +
        (nFav ? `<button class="chip sm ${cat === '★' ? 'on' : ''}" data-c="★">★ 收藏 ${nFav}</button>` : '') +
        CATS.map(([c]) => `<button class="chip sm ${cat === c ? 'on' : ''}" data-c="${c}">${c}</button>`).join('');
      const on = $('.chip.on', chips);
      if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    };
    const item = (e, terms) => `<div class="kb-item ${open === e.id ? 'open' : ''}" data-id="${e.id}">
        <button type="button" class="kb-q"><span>${mark(e.q, terms)}</span>${icon('chevron')}</button>
        ${open === e.id ? `<div class="kb-a">${answerHtml(e.a)}
          <div class="kb-meta"><button type="button" class="chip sm" data-cat="${esc(e.c)}">${esc(e.c)}</button>
          <button type="button" class="kb-fav ${isFav(e) ? 'on' : ''}" data-fav="${e.id}">${isFav(e) ? '★ 已收藏' : '☆ 收藏'}</button></div></div>` : ''}
      </div>`;
    const draw = () => {
      if (!DATA) return;
      clr.hidden = !q;
      const terms = q.toLowerCase().split(/[\s,，、]+/).filter(Boolean);
      if (!q.trim() && !cat) {
        // 首頁：分類格子
        const count = {};
        DATA.forEach((e) => { count[e.c] = (count[e.c] || 0) + 1; });
        body.innerHTML = `<div class="kb-total">共 <b>${DATA.length.toLocaleString()}</b> 題，${CATS.length} 個分類</div>
          <div class="kb-grid">${CATS.map(([c, ic]) => `<button type="button" class="kb-cat" data-cat="${c}"><span class="kb-ic">${icon(ic)}</span><b>${c}</b><em>${count[c] || 0} 題</em></button>`).join('')}</div>`;
        return;
      }
      const list = search(q, cat);
      if (!list.length) {
        body.innerHTML = `<div class="card empty-mini">找不到「${esc(q.trim())}」${cat ? `（在「${esc(cat === '★' ? '收藏' : cat)}」裡）` : ''}。<br>試試更短的關鍵字，例如「蛋白質」「膝蓋」「便當」${cat ? '，或<button type="button" class="link" id="kbAll">改搜全部分類</button>' : ''}。</div>`;
        const all = $('#kbAll', body);
        if (all) all.onclick = () => { cat = ''; drawChips(); draw(); };
        return;
      }
      body.innerHTML = `<div class="kb-total">${q.trim() ? `找到 <b>${list.length}</b> 題` : `<b>${list.length}</b> 題`}</div>
        <div class="card kb-list">${list.slice(0, limit).map((e) => item(e, terms)).join('')}</div>
        ${list.length > limit ? `<button type="button" class="btn ghost block" id="kbMore">再顯示 ${Math.min(40, list.length - limit)} 題</button>` : ''}`;
      const more = $('#kbMore', body);
      if (more) more.onclick = () => { limit += 40; draw(); };
    };
    let timer = 0;
    inp.addEventListener('input', () => { q = inp.value; limit = 40; open = null; clearTimeout(timer); timer = setTimeout(draw, 120); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
    clr.onclick = () => { q = ''; inp.value = ''; limit = 40; draw(); inp.focus(); };
    chips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-c]');
      if (!b) return;
      cat = b.dataset.c; limit = 40; open = null; drawChips(); draw();
    });
    body.addEventListener('click', (e) => {
      const c = e.target.closest('[data-cat]');
      if (c) { cat = c.dataset.cat; q = ''; inp.value = ''; limit = 40; open = null; drawChips(); draw(); window.scrollTo(0, 0); return; }
      const f = e.target.closest('[data-fav]');
      if (f) { toggleFav(DATA[+f.dataset.fav]); drawChips(); draw(); return; }
      const it = e.target.closest('.kb-q');
      if (it) { const id = +it.parentNode.dataset.id; open = open === id ? null : id; draw(); }
    });
    drawChips();
    load().then(() => { if (document.body.contains(body)) { drawChips(); draw(); } });
  };

  W.route(/^#\/kb$/, viewKb, { tab: 'home' });
})();
