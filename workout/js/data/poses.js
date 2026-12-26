/* 動作示意圖：火柴人（側面或正面）＋器材，A→B 來回動畫。
 * 角度單位為度：0 = 往右（人面向右），90 = 往下，180 = 往左，-90 = 往上。
 * 姿勢欄位：x,y 髖部位置；t 軀幹（髖→肩）；ua/fa 上臂/前臂；th/sh 大腿/小腿；
 *          ua2/fa2/th2/sh2 另一側（側面時畫在後面、顏色較淡）；ft 腳掌方向。
 * 正面（v:'f'）：ua/fa/th/sh 指觀看者右手邊那側，左側自動鏡像；sU/sF/sT/sS 縮短（表示朝向觀看者）；
 *          shr 聳肩位移。
 * 動作層級：pin 固定某個關節位置（例如腳踩地、手抓槓）；rel 手臂角度相對軀幹；rot 整體旋轉。 */
(function () {
  const RAD = Math.PI / 180;
  const add = (p, a, l) => [p[0] + Math.cos(a * RAD) * l, p[1] + Math.sin(a * RAD) * l];
  const LEN = { t: 26, neck: 8.5, head: 5.5, ua: 13, fa: 12, th: 17, sh: 17, foot: 5.5 };
  const pick = (v, d) => (v === undefined ? d : v);

  function sidePts(p, ex) {
    const H = [p.x, p.y];
    const S = add(H, p.t, LEN.t);
    const C = add(S, p.t, LEN.neck);
    const r = ex.rel ? p.t : 0;
    const E = add(S, p.ua + r, LEN.ua * pick(p.sU, 1));
    const W = add(E, p.fa + r, LEN.fa * pick(p.sF, 1));
    const E2 = add(S, pick(p.ua2, p.ua) + r, LEN.ua * pick(p.sU2, pick(p.sU, 1)));
    const W2 = add(E2, pick(p.fa2, p.fa) + r, LEN.fa * pick(p.sF2, pick(p.sF, 1)));
    const K = add(H, p.th, LEN.th);
    const F = add(K, p.sh, LEN.sh);
    const T = add(F, pick(p.ft, p.sh - 90), LEN.foot);
    const th2 = pick(p.th2, p.th), sh2 = pick(p.sh2, p.sh);
    const K2 = add(H, th2, LEN.th);
    const F2 = add(K2, sh2, LEN.sh);
    const T2 = add(F2, pick(p.ft2, sh2 - 90), LEN.foot);
    return {
      hip: H, shoulder: S, head: C, elbow: E, hand: W, elbow2: E2, hand2: W2,
      knee: K, foot: F, toe: T, knee2: K2, foot2: F2, toe2: T2,
      back: [[S, E2, W2], [H, K2, F2, T2]], front: [[H, K, F, T], [S, E, W]], torso: [H, S],
    };
  }

  function frontPts(p) {
    const cx = p.x, hy = p.y, shr = p.shr || 0;
    const mir = (a) => 180 - a;
    const neck = [cx, hy - LEN.t];
    const C = [cx, hy - LEN.t - LEN.neck];
    const Sr = [cx + 9, hy - 24 + shr], Sl = [cx - 9, hy - 24 + shr];
    const Hr = [cx + 5, hy], Hl = [cx - 5, hy];
    const E = add(Sr, p.ua, LEN.ua * pick(p.sU, 1));
    const W = add(E, p.fa, LEN.fa * pick(p.sF, 1));
    const E2 = add(Sl, mir(pick(p.ua2, p.ua)), LEN.ua * pick(p.sU2, pick(p.sU, 1)));
    const W2 = add(E2, mir(pick(p.fa2, p.fa)), LEN.fa * pick(p.sF2, pick(p.sF, 1)));
    const K = add(Hr, p.th, LEN.th * pick(p.sT, 1));
    const F = add(K, p.sh, LEN.sh * pick(p.sS, 1));
    const T = [F[0] + 3.5, F[1]];
    const K2 = add(Hl, mir(pick(p.th2, p.th)), LEN.th * pick(p.sT2, pick(p.sT, 1)));
    const F2 = add(K2, mir(pick(p.sh2, p.sh)), LEN.sh * pick(p.sS2, pick(p.sS, 1)));
    const T2 = [F2[0] - 3.5, F2[1]];
    return {
      hip: [cx, hy], shoulder: Sr, shoulder2: Sl, head: C, elbow: E, hand: W, elbow2: E2, hand2: W2,
      knee: K, foot: F, toe: T, knee2: K2, foot2: F2, toe2: T2,
      back: [], front: [[Hr, K, F, T], [Hl, K2, F2, T2], [Sr, E, W], [Sl, E2, W2]],
      torso: [[cx, hy], neck], shoulders: [Sl, Sr], hips: [Hl, Hr],
    };
  }

  function framePts(ex, pose) {
    const P = ex.v === 'f' ? frontPts(pose) : sidePts(pose, ex);
    const all = (f) => {
      Object.keys(P).forEach((k) => {
        const v = P[k];
        if (!Array.isArray(v)) return;
        if (typeof v[0] === 'number') P[k] = f(v);
        else P[k] = v.map((x) => (typeof x[0] === 'number' ? f(x) : x.map(f)));
      });
    };
    if (ex.rot) {
      const o = P.hip.slice(), c = Math.cos(ex.rot * RAD), s = Math.sin(ex.rot * RAD);
      all((q) => [o[0] + (q[0] - o[0]) * c - (q[1] - o[1]) * s, o[1] + (q[0] - o[0]) * s + (q[1] - o[1]) * c]);
    }
    if (ex.pin) {
      const [j, x, y] = ex.pin, q = P[j];
      const dx = x - q[0], dy = y - q[1];
      all((v) => [v[0] + dx, v[1] + dy]);
    }
    return P;
  }

  /* 依動作產生關鍵影格（每格是一組關節座標） */
  function frames(ex) {
    const A = ex.a;
    if (ex.seq) {
      const N = 24;
      return { loop: true, list: Array.from({ length: N }, (_, i) => framePts(ex, Object.assign({}, A, ex.seq(i / N)))) };
    }
    if (!ex.b) return { list: [framePts(ex, A)] };
    const B = Object.assign({}, A, ex.b);
    const N = 14;
    const list = [];
    for (let i = 0; i <= N; i++) {
      const k = (1 - Math.cos((i / N) * Math.PI)) / 2;
      const p = {};
      Object.keys(B).forEach((key) => {
        const a = pick(A[key], B[key]), b = B[key];
        p[key] = typeof a === 'number' && typeof b === 'number' ? a + (b - a) * k : b;
      });
      list.push(framePts(ex, p));
    }
    return { list };
  }

  const f1 = (v) => Math.round(v * 10) / 10;
  const pathOf = (pts) => 'M' + pts.map((q) => f1(q[0]) + ' ' + f1(q[1])).join('L');

  /* 每個圖元：[標籤, 屬性產生函式(frame)→{attr:value}, class]；
   * 動畫時把各影格屬性串成 values。 */
  function elements(ex, fr) {
    const els = [];
    const P0 = fr.list[0];
    const front = ex.v === 'f';
    // 後側肢體
    P0.back.forEach((_, i) => els.push(['path', (P) => ({ d: pathOf(P.back[i]) }), 'lb']));
    // 軀幹
    if (front) {
      els.push(['path', (P) => ({ d: pathOf(P.hips) }), 'tr2']);
      els.push(['path', (P) => ({ d: pathOf(P.shoulders) }), 'tr2']);
    }
    els.push(['path', (P) => ({ d: pathOf(P.torso) }), 'tr']);
    els.push(['circle', (P) => ({ cx: f1(P.head[0]), cy: f1(P.head[1]), r: LEN.head }), 'hd']);
    P0.front.forEach((_, i) => els.push(['path', (P) => ({ d: pathOf(P.front[i]) }), 'lf']));
    return els;
  }

  function propEls(ex, fr) {
    const out = { under: [], over: [] };
    const front = ex.v === 'f';
    (ex.props || []).forEach((pr) => {
      const at = pr.at || 'hand';
      const both = front && at && /hand|elbow|knee|foot/.test(at) && !/2$/.test(at) && pr.both !== false;
      const pts = (P) => (both ? [P[at], P[at + '2']] : [P[at]]);
      switch (pr.k) {
        case 'line': out.under.push(['path', () => ({ d: pathOf(chunk(pr.p)) }), pr.c || 'eq', pr.w]); break;
        case 'rect': out.under.push(['rect', () => ({ x: pr.p[0], y: pr.p[1], width: pr.p[2], height: pr.p[3], rx: 1.5 }), pr.c || 'eqf']); break;
        case 'floor': out.under.push(['floor', pr.y]); break;
        case 'bb':
          if (front) out.over.push(['path', (P) => ({ d: pathOf([[P.hand2[0] - 9, P.hand2[1]], [P.hand[0] + 9, P.hand[1]]]) }), 'bar']),
          out.over.push(['rect', (P) => ({ x: f1(P.hand[0] + 6), y: f1(P.hand[1] - 6), width: 3, height: 12, rx: 1 }), 'plt']),
          out.over.push(['rect', (P) => ({ x: f1(P.hand2[0] - 9), y: f1(P.hand2[1] - 6), width: 3, height: 12, rx: 1 }), 'plt']);
          else out.over.push(['circle', (P) => { const q = off(P[at || 'hand'], pr.o); return { cx: f1(q[0]), cy: f1(q[1]), r: pr.r || 7 }; }, 'plt']);
          break;
        case 'db':
          pts(fr.list[0]).forEach((_, i) => {
            if (front) out.over.push(['rect', (P) => { const q = pts(P)[i]; return { x: f1(q[0] - 2), y: f1(q[1] - 4.5), width: 4, height: 9, rx: 1.5 }; }, 'plt']);
            else if (pr.vert) out.over.push(['rect', (P) => { const q = pts(P)[i]; return { x: f1(q[0] - 2), y: f1(q[1] - 5), width: 4, height: 10, rx: 1.5 }; }, 'plt']);
            else out.over.push(['circle', (P) => { const q = pts(P)[i]; return { cx: f1(q[0]), cy: f1(q[1]), r: 3.6 }; }, 'plt']);
          });
          break;
        case 'grip': case 'pad': case 'wheel':
          pts(fr.list[0]).forEach((_, i) => out.over.push(['circle', (P) => { const q = off(pts(P)[i], pr.o); return { cx: f1(q[0]), cy: f1(q[1]), r: pr.r || (pr.k === 'grip' ? 2.3 : pr.k === 'wheel' ? 3.6 : 3) }; }, pr.k === 'grip' ? 'grp' : 'plt']));
          break;
        case 'cable': {
          const to = pr.to;
          out.under.push(['circle', () => ({ cx: to[0], cy: to[1], r: 2.2 }), 'eqf']);
          if (front && pr.mirror !== false) out.under.push(['circle', () => ({ cx: 2 * ex.a.x - to[0], cy: to[1], r: 2.2 }), 'eqf']);
          pts(fr.list[0]).forEach((_, i) => {
            const tgt = front && i === 1 && pr.mirror !== false ? [2 * ex.a.x - to[0], to[1]] : to;
            out.under.push(['path', (P) => ({ d: pathOf([pts(P)[i], tgt]) }), 'cab']);
          });
          break;
        }
        case 'link': // 從關節連到固定點的槓桿（T 槓、機器臂）
          out.under.push(['path', (P) => ({ d: pathOf([P[at], pr.to]) }), 'eq', pr.w || 2.5]);
          break;
        case 'plat': // 腿推踏板
          out.over.push(['path', (P) => { const q = P[at]; const a = pr.a * RAD; const u = [Math.cos(a) * 7, Math.sin(a) * 7]; const o = pr.o || [0, 0]; return { d: pathOf([[q[0] + o[0] - u[0], q[1] + o[1] - u[1]], [q[0] + o[0] + u[0], q[1] + o[1] + u[1]]]) }; }, 'eq', 3]);
          break;
        case 'rope': { // 跳繩：兩手之間的弧線，控制點上下繞
          out.under.push(['path', (P) => ({ d: `M${f1(P.hand2[0])} ${f1(P.hand2[1])}Q${f1(P.hip[0])} ${f1(P.rope)} ${f1(P.hand[0])} ${f1(P.hand[1])}` }), 'cab']);
          break;
        }
        case 'pedal': { // 飛輪/滑步機的軌跡
          out.under.push(['ellipse', () => ({ cx: pr.c[0], cy: pr.c[1], rx: pr.rx, ry: pr.ry || pr.rx }), 'trk']);
          break;
        }
      }
    });
    return out;
  }
  const chunk = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  const off = (q, o) => (o ? [q[0] + o[0], q[1] + o[1]] : q);

  function bounds(ex, fr) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const grow = (q, r = 0) => { x0 = Math.min(x0, q[0] - r); y0 = Math.min(y0, q[1] - r); x1 = Math.max(x1, q[0] + r); y1 = Math.max(y1, q[1] + r); };
    fr.list.forEach((P) => {
      ['hip', 'shoulder', 'elbow', 'hand', 'elbow2', 'hand2', 'knee', 'foot', 'toe', 'knee2', 'foot2', 'toe2'].forEach((k) => P[k] && grow(P[k], 2.5));
      grow(P.head, LEN.head + 1.5);
    });
    (ex.props || []).forEach((pr) => {
      if (pr.k === 'line') chunk(pr.p).forEach((q) => grow(q, 1.5));
      if (pr.k === 'rect') { grow([pr.p[0], pr.p[1]]); grow([pr.p[0] + pr.p[2], pr.p[1] + pr.p[3]]); }
      if (pr.k === 'cable' || pr.k === 'link') grow(pr.to, 2.5);
      if (pr.k === 'bb' && ex.v !== 'f') fr.list.forEach((P) => grow(off(P[pr.at || 'hand'], pr.o), pr.r || 7));
      if (pr.k === 'pedal') { grow([pr.c[0] - pr.rx, pr.c[1] - (pr.ry || pr.rx)]); grow([pr.c[0] + pr.rx, pr.c[1] + (pr.ry || pr.rx)]); }
      if (pr.k === 'floor') grow([x0, pr.y + 1]);
    });
    const pad = 4;
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    // 固定 5:4 比例
    let w = x1 - x0, h = y1 - y0;
    const R = 1.25;
    if (w / h < R) { const nw = h * R; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / R; y0 -= (nh - h) / 2; h = nh; }
    return [x0, y0, w, h];
  }

  function attrs(o) { return Object.keys(o).map((k) => `${k}="${o[k]}"`).join(' '); }

  /* ---------------- 常用姿勢與器材 ---------------- */
  const STAND = { x: 50, y: 40, t: -90, th: 90, sh: 90, ua: 90, fa: 90 }; // 腳在 y=74
  const SIT = { x: 45, y: 52, t: -90, th: 0, sh: 90, ua: 90, fa: 90 }; // 腳在 y=69
  const SUP = { x: 62, y: 52, t: 180, th: 35, sh: 95, ua: -88, fa: -90 }; // 平躺臥推椅，腳在 y≈78.7
  const FSTAND = { v: 'f', x: 50, y: 40, th: 92, sh: 90, ua: 84, fa: 88 };
  const FSIT = { x: 50, y: 48, th: 88, sh: 90, sT: 0.35, ua: 84, fa: 88 };
  const S = (o) => Object.assign({}, STAND, o);
  const seatP = (back) => [
    { k: 'line', p: [32, 55.5, 56, 55.5], w: 4 }, { k: 'line', p: [44, 55.5, 44, 71] },
    ...(back ? [{ k: 'line', p: [39.5, 55, 37.5, 20], w: 4 }] : []), { k: 'floor', y: 71 },
  ];
  const benchP = [{ k: 'line', p: [20, 55.5, 66, 55.5], w: 4 }, { k: 'line', p: [26, 55.5, 26, 80.5, 62, 55.5, 62, 80.5] }, { k: 'floor', y: 80.5 }];
  const fSeatP = [{ k: 'rect', p: [38, 44, 24, 6] }, { k: 'rect', p: [41, 12, 18, 33], c: 'eqb' }, { k: 'floor', y: 71 }];
  const FL = { k: 'floor', y: 76 };

  /* ---------------- 動作資料 ---------------- */
  const D = {
    // 胸
    '槓鈴臥推': { a: SUP, b: { ua: 25, fa: -92 }, props: [...benchP, { k: 'bb' }], m: '胸大肌、三頭肌、前三角', tip: '平躺握槓略寬於肩，槓放到胸口再推起' },
    '啞鈴臥推': { a: SUP, b: { ua: 25, fa: -92 }, props: [...benchP, { k: 'db' }], m: '胸大肌、三頭肌、前三角', tip: '雙手各拿啞鈴，從胸口兩側往上推' },
    '上斜槓鈴臥推': { a: Object.assign({}, SUP, { t: 210, ua: -78, fa: -82 }), b: { ua: 40, fa: -78 }, props: [{ k: 'line', p: [64, 55.5, 34, 37.5], w: 4 }, { k: 'line', p: [64, 55.5, 64, 80.5, 40, 47, 40, 80.5] }, { k: 'floor', y: 80.5 }, { k: 'bb' }], m: '上胸、前三角、三頭肌', tip: '椅背調 30–45°，槓放到鎖骨下方再推起' },
    '上斜啞鈴臥推': { a: Object.assign({}, SUP, { t: 210, ua: -78, fa: -82 }), b: { ua: 40, fa: -78 }, props: [{ k: 'line', p: [64, 55.5, 34, 37.5], w: 4 }, { k: 'line', p: [64, 55.5, 64, 80.5, 40, 47, 40, 80.5] }, { k: 'floor', y: 80.5 }, { k: 'db' }], m: '上胸、前三角、三頭肌', tip: '椅背調 30–45°，啞鈴從上胸兩側往上推' },
    '下斜臥推': { a: Object.assign({}, SUP, { t: 166, th: 15, sh: 110 }), b: { ua: 12, fa: -96 }, props: [{ k: 'line', p: [66, 54, 22, 64], w: 4 }, { k: 'line', p: [60, 55.5, 60, 82, 28, 62.5, 28, 82] }, { k: 'floor', y: 82 }, { k: 'bb' }], m: '下胸、三頭肌', tip: '頭低腳高，槓放到下胸再推起' },
    '史密斯臥推': { a: SUP, b: { ua: 25, fa: -92 }, props: [{ k: 'line', p: [41, 10, 41, 80.5], c: 'eqb' }, ...benchP, { k: 'bb' }], m: '胸大肌、三頭肌', tip: '槓走固定軌道，轉手腕解開掛鉤再推' },
    '坐姿機械胸推': { a: Object.assign({}, SIT, { t: -95, ua: 168, fa: -5 }), b: { ua: 0, fa: 0 }, props: [...seatP(true), { k: 'grip' }], m: '胸大肌、三頭肌', tip: '背貼椅背，握把對齊胸口往前推' },
    '上斜機械胸推': { a: Object.assign({}, SIT, { t: -95, ua: 172, fa: -38 }), b: { ua: -35, fa: -35 }, props: [...seatP(true), { k: 'grip' }], m: '上胸、前三角', tip: '背貼椅背，握把往前上方推' },
    '蝴蝶機夾胸': { v: 'f', a: Object.assign({}, FSIT, { ua: 0, fa: 2 }), b: { ua: 180, fa: 180, sU: 0.32, sF: 0.32 }, props: [...fSeatP, { k: 'grip' }], m: '胸大肌（中間）', tip: '手肘微彎，雙手在胸前合攏，像抱一棵大樹' },
    '繩索夾胸': { v: 'f', a: Object.assign({}, FSTAND, { ua: -12, fa: -6 }), b: { ua: 160, fa: 160, sU: 0.38, sF: 0.38 }, props: [{ k: 'cable', at: 'hand', to: [84, -6] }, { k: 'grip' }, FL], m: '胸大肌', tip: '滑輪調高，身體微前傾，雙手往前下方合攏' },
    '啞鈴飛鳥': { v: 'f', a: Object.assign({}, FSTAND, { ua: 0, fa: 0, sU: 0.15, sF: 0.15 }), b: { ua: 8, fa: 15, sU: 1, sF: 1 }, props: [{ k: 'rect', p: [43, 2, 14, 66], c: 'eqb' }, { k: 'db' }], m: '胸大肌', tip: '平躺在凳上（此圖從上往下看），手肘微彎往兩側打開再合回' },
    '伏地挺身': { pin: ['foot', 20, 74], a: { x: 50, y: 50, t: -24, th: 156, sh: 156, ua: 100, fa: 95 }, b: { t: -7, th: 173, sh: 173, ua: 200, fa: 80 }, props: [{ k: 'floor', y: 76.5 }], m: '胸大肌、三頭肌、核心', tip: '身體從頭到腳成一直線，胸口下到接近地面再推起' },
    '雙槓撐體': { pin: ['hand', 50, 44], a: { x: 50, y: 40, t: -80, th: 100, sh: 150, ua: 95, fa: 90 }, b: { ua: 175, fa: 80 }, props: [{ k: 'line', p: [36, 46, 66, 46], w: 3.5 }, { k: 'line', p: [62, 46, 62, 84] }, { k: 'floor', y: 84 }], m: '下胸、三頭肌', tip: '雙手撐槓，身體微前傾往下到上臂約水平再撐起' },
    // 背
    '引體向上': { v: 'f', pin: ['hand', 69, 6], a: Object.assign({}, FSTAND, { ua: -72, fa: -76, th: 90, sh: 96 }), b: { ua: 30, fa: -100 }, props: [{ k: 'line', p: [22, 6, 78, 6], w: 3.5 }], m: '背闊肌、二頭肌', tip: '握槓略寬於肩，把胸口拉向槓' },
    '輔助引體向上': { v: 'f', pin: ['hand', 69, 6], a: Object.assign({}, FSTAND, { ua: -72, fa: -76, th: 90, sh: 90, sS: 0.35 }), b: { ua: 30, fa: -100 }, props: [{ k: 'line', p: [22, 6, 78, 6], w: 3.5 }, { k: 'pad', at: 'knee', o: [0, 3], r: 3.2 }], m: '背闊肌、二頭肌', tip: '跪在輔助墊上，配重越重越輕鬆，把胸口拉向槓' },
    '滑輪下拉': { v: 'f', a: Object.assign({}, FSIT, { ua: -70, fa: -72 }), b: { ua: 30, fa: -100 }, props: [{ k: 'cable', at: 'hand', to: [50, -26], mirror: false, both: false }, ...fSeatP.filter((p) => p.c !== 'eqb'), { k: 'bb' }], m: '背闊肌', tip: '握把略寬於肩，往下拉到上胸，手肘往下往後' },
    '窄握滑輪下拉': { a: Object.assign({}, SIT, { t: -100, ua: -80, fa: -80 }), b: { ua: 110, fa: -50 }, props: [...seatP(false), { k: 'cable', at: 'hand', to: [44, -4] }, { k: 'grip' }], m: '背闊肌、中背', tip: '用 V 型握把，往下拉到胸口，背微後仰' },
    '坐姿划船': { a: { x: 40, y: 60, t: -88, th: -15, sh: 15, ua: 4, fa: 4 }, b: { ua: 160, fa: 5 }, props: [{ k: 'line', p: [26, 63.5, 80, 63.5], w: 4 }, { k: 'line', p: [72, 50, 72, 66], w: 3 }, { k: 'cable', at: 'hand', to: [92, 44] }, { k: 'grip' }, { k: 'floor', y: 70 }], m: '中背、背闊肌、後三角', tip: '背打直，把握把拉到肚子，夾緊肩胛' },
    '機械划船': { a: Object.assign({}, SIT, { t: -86, ua: 2, fa: 2 }), b: { ua: 165, fa: 2 }, props: [...seatP(false), { k: 'rect', p: [50, 26, 4, 16], c: 'eqf' }, { k: 'grip' }], m: '中背、背闊肌', tip: '座椅調到手和肩膀同高、胸口靠墊，把握把往後拉到手肘在身體兩側' },
    '槓鈴划船': { pin: ['foot', 52, 74], a: S({ t: -22, th: 78, sh: 102, ua: 90, fa: 90 }), b: { ua: 160, fa: 70 }, props: [FL, { k: 'bb' }], m: '中背、背闊肌', tip: '上身前傾約 45°，背打直把槓拉向肚子' },
    '單臂啞鈴划船': { a: { x: 50, y: 45, t: -16, th: 100, sh: 90, th2: 80, sh2: 180, ua: 90, fa: 90, ua2: 90, fa2: 92 }, b: { ua: 160, fa: 72 }, props: [{ k: 'line', p: [30, 64, 82, 64], w: 4 }, { k: 'line', p: [36, 64, 36, 80.5, 76, 64, 76, 80.5] }, { k: 'floor', y: 80.5 }, { k: 'db' }], m: '背闊肌、中背', tip: '一手一膝撐在凳上，把啞鈴拉向腰側' },
    'T 槓划船': { pin: ['foot', 52, 74], a: S({ t: -30, th: 75, sh: 105, ua: 90, fa: 90 }), b: { ua: 155, fa: 72 }, props: [FL, { k: 'link', at: 'hand', to: [8, 74], w: 3 }, { k: 'bb', r: 6 }], m: '中背、背闊肌', tip: '跨站在槓上，背打直把槓頭拉向胸口' },
    '直臂下拉': { a: S({ t: -76, ua: -45, fa: -45 }), b: { ua: 98, fa: 98 }, props: [FL, { k: 'cable', at: 'hand', to: [80, -2] }, { k: 'grip' }], m: '背闊肌', tip: '手臂打直，從頭前方往下壓到大腿' },
    '硬舉': { pin: ['foot', 54, 70], a: { x: 44, y: 52, t: -40, th: 10, sh: 115, ua: 92, fa: 90 }, b: { t: -90, th: 90, sh: 90, ua: 92, fa: 90 }, props: [{ k: 'floor', y: 72 }, { k: 'bb' }], m: '臀、腿後側、下背', tip: '槓貼著小腿，背打直用臀腿把槓拉起' },
    '背部伸展': { pin: ['hip', 50, 40], a: { x: 50, y: 40, t: 70, th: 145, sh: 145, ua: 30, fa: 200 }, b: { t: -35, ua: -60, fa: 140 }, props: [{ k: 'line', p: [44, 44, 56, 44], w: 4 }, { k: 'line', p: [50, 44, 26, 74], w: 2.5 }, { k: 'floor', y: 74 }], m: '下背、臀', tip: '髖部靠墊，身體往下彎再抬到與腿成一直線' },
    // 肩
    '槓鈴肩推': { a: S({ ua: 70, fa: -95 }), b: { ua: -88, fa: -90 }, props: [FL, { k: 'bb' }], m: '前三角、三頭肌', tip: '槓從鎖骨往上推到頭頂正上方' },
    '啞鈴肩推': { v: 'f', a: Object.assign({}, FSIT, { ua: 18, fa: -92 }), b: { ua: -62, fa: -80 }, props: [...fSeatP, { k: 'db' }], m: '前三角、側三角、三頭肌', tip: '坐姿背靠椅背，啞鈴從耳朵兩側往上推' },
    '機械肩推': { v: 'f', a: Object.assign({}, FSIT, { ua: 18, fa: -92 }), b: { ua: -62, fa: -80 }, props: [...fSeatP, { k: 'grip' }], m: '前三角、三頭肌', tip: '握把對齊肩膀，往上推到手臂接近伸直' },
    '啞鈴側平舉': { v: 'f', a: Object.assign({}, FSTAND, { ua: 80, fa: 84 }), b: { ua: 5, fa: 0 }, props: [FL, { k: 'db' }], m: '側三角', tip: '手肘微彎，往兩側舉到與肩同高' },
    '繩索側平舉': { v: 'f', a: Object.assign({}, FSTAND, { ua: 106, fa: 100, ua2: 84, fa2: 86 }), b: { ua: 5, fa: 0 }, props: [FL, { k: 'cable', at: 'hand', to: [22, 72], mirror: false, both: false }, { k: 'grip', both: false }], m: '側三角', tip: '單手握低位滑輪，從身體前方往外舉到肩高' },
    '機械側平舉': { v: 'f', a: Object.assign({}, FSIT, { ua: 78, fa: 80 }), b: { ua: 2, fa: 0 }, props: [...fSeatP, { k: 'pad', at: 'elbow', o: [0, 2.5] }], m: '側三角', tip: '手臂靠著墊子，往兩側抬到與肩同高' },
    '前平舉': { a: S({}), b: { ua: 0, fa: 0 }, props: [FL, { k: 'db' }], m: '前三角', tip: '手臂打直往前舉到與肩同高' },
    '反向飛鳥': { v: 'f', a: Object.assign({}, FSTAND, { ua: 160, fa: 160, sU: 0.4, sF: 0.4 }), b: { ua: 2, fa: 6, sU: 1, sF: 1 }, props: [FL, { k: 'db' }], m: '後三角、上背', tip: '上身前傾接近水平，手臂往兩側打開，夾緊肩胛' },
    '反向蝴蝶機': { v: 'f', a: Object.assign({}, FSIT, { ua: 180, fa: 180, sU: 0.32, sF: 0.32 }), b: { ua: 0, fa: 2, sU: 1, sF: 1 }, props: [...fSeatP, { k: 'grip' }], m: '後三角、上背', tip: '面向機器坐，雙手往後打開到身體兩側' },
    '臉拉': { a: S({ ua: -15, fa: -15 }), b: { ua: -170, fa: -30 }, props: [FL, { k: 'cable', at: 'hand', to: [94, 6] }, { k: 'grip' }], m: '後三角、上背', tip: '滑輪調到臉的高度，把繩子拉向額頭，手肘往外打開' },
    '聳肩': { v: 'f', a: Object.assign({}, FSTAND, { ua: 88, fa: 90 }), b: { shr: -4 }, props: [FL, { k: 'db' }], m: '斜方肌', tip: '手臂放鬆，只把肩膀往耳朵方向聳起' },
    // 腿
    '槓鈴深蹲': { pin: ['foot', 52, 74], a: S({ t: -88, ua: 122, fa: -45 }), b: { t: -50, th: 10, sh: 112, ua: 162, fa: -5 }, props: [FL, { k: 'bb', at: 'shoulder', o: [-1, -2] }], m: '股四頭、臀、核心', tip: '槓放上背，蹲到大腿約水平，膝蓋對著腳尖' },
    '高腳杯深蹲': { pin: ['foot', 52, 74], a: S({ t: -88, ua: 80, fa: -60 }), b: { t: -55, th: 10, sh: 112, ua: 115, fa: -25 }, props: [FL, { k: 'db', vert: true }], m: '股四頭、臀', tip: '啞鈴抱在胸前，蹲到大腿約水平再站起' },
    '史密斯深蹲': { pin: ['foot', 54, 74], a: S({ t: -88, ua: 122, fa: -45 }), b: { t: -55, th: 8, sh: 108, ua: 157, fa: -8 }, props: [{ k: 'line', p: [44, -6, 44, 76], c: 'eqb' }, FL, { k: 'bb', at: 'shoulder', o: [-1, -2] }], m: '股四頭、臀', tip: '槓走固定軌道，腳可以站稍前面一點' },
    '腿推機': { a: { x: 40, y: 60, t: 215, th: -80, sh: 10, ua: 60, fa: 10 }, b: { th: -40, sh: -40 }, props: [{ k: 'line', p: [44, 63, 16, 44], w: 4 }, { k: 'line', p: [30, 63, 30, 76], w: 2.5 }, { k: 'line', p: [44, 76, 94, 26], c: 'eqb' }, { k: 'floor', y: 76 }, { k: 'plat', at: 'foot', a: 45, o: [1.5, -1.5] }], m: '股四頭、臀', tip: '腳踩踏板與肩同寬，膝蓋彎到約 90° 再推回' },
    '哈克深蹲': { pin: ['foot', 56, 74], a: S({ t: -76, th: 86, sh: 92, ua: 110, fa: -60 }), b: { t: -62, th: -2, sh: 108, ua: 120, fa: -48 }, props: [{ k: 'line', p: [14, 76, 50, -6], c: 'eqb' }, FL, { k: 'pad', at: 'shoulder', o: [0, -2.5], r: 3.2 }], m: '股四頭、臀', tip: '背靠斜板、肩膀頂住墊子，往下蹲再推起' },
    '保加利亞分腿蹲': { pin: ['foot', 60, 74], a: S({ t: -85, th: 95, sh: 90, th2: 110, sh2: 200 }), b: { t: -80, th: 20, sh: 100, th2: 110, sh2: 265 }, props: [{ k: 'line', p: [20, 52.5, 45, 52.5], w: 4 }, { k: 'line', p: [26, 52.5, 26, 76, 40, 52.5, 40, 76] }, FL, { k: 'db' }], m: '股四頭、臀', tip: '後腳背放在凳上，前腳往下蹲到大腿約水平' },
    '弓箭步': { pin: ['foot', 62, 74], a: S({ t: -88, th: 60, sh: 61, th2: 119, sh2: 120 }), b: { t: -85, th: 10, sh: 100, th2: 100, sh2: 175 }, props: [FL, { k: 'db' }], m: '股四頭、臀', tip: '前後腳分開，往下蹲到兩膝約 90°' },
    '腿伸展': { a: Object.assign({}, SIT, { t: -94, ua: 95, fa: 70 }), b: { sh: 0 }, props: [...seatP(true), { k: 'pad', at: 'foot', o: [1, -1.5] }], m: '股四頭', tip: '背靠椅背，把小腿往上踢直再慢慢放下' },
    '坐姿腿彎舉': { a: Object.assign({}, SIT, { t: -94, sh: 5, ua: 95, fa: 70 }), b: { sh: 100 }, props: [...seatP(true), { k: 'pad', at: 'knee', o: [-3, -4] }, { k: 'pad', at: 'foot', o: [0, 2.5] }], m: '腿後側', tip: '小腿壓著滾筒往下往後彎' },
    '俯臥腿彎舉': { a: { x: 45, y: 50, t: 0, th: 180, sh: 180, ua: 60, fa: 0 }, b: { sh: 300 }, props: [{ k: 'line', p: [10, 53.5, 76, 53.5], w: 4 }, { k: 'line', p: [20, 53.5, 20, 72, 66, 53.5, 66, 72] }, { k: 'floor', y: 72 }, { k: 'pad', at: 'foot', o: [0, -2.5] }, { k: 'grip' }], m: '腿後側', tip: '趴在機器上，把腳跟往屁股方向勾' },
    '羅馬尼亞硬舉': { pin: ['foot', 52, 74], a: S({}), b: { t: -20, th: 80, sh: 95 }, props: [FL, { k: 'bb' }], m: '腿後側、臀', tip: '膝蓋微彎、臀部往後推，槓沿大腿滑到膝蓋下' },
    '小腿上提': { pin: ['toe', 60, 70], a: S({ ft: 0 }), b: { ft: 38 }, props: [{ k: 'rect', p: [52, 70.5, 26, 6], c: 'eqf' }, { k: 'floor', y: 76.5 }, { k: 'db' }], m: '小腿', tip: '前腳掌踩在邊緣，腳跟往下再墊到最高' },
    '徒手深蹲': { pin: ['foot', 52, 74], a: S({ t: -88, ua: 0, fa: 0 }), b: { t: -50, th: 10, sh: 112, ua: 0, fa: 0 }, props: [FL], m: '股四頭、臀', tip: '雙手往前平舉保持平衡，蹲到大腿約水平' },
    // 臀
    '槓鈴臀推': { pin: ['foot', 70, 74], a: { x: 52, y: 71, t: 205, th: -49, sh: 67, ua: 25, fa: 25 }, b: { t: 180, th: -10, sh: 95, ua: 0, fa: 0 }, props: [{ k: 'line', p: [8, 63.5, 34, 63.5], w: 4 }, { k: 'line', p: [12, 63.5, 12, 76, 30, 63.5, 30, 76] }, FL, { k: 'bb', at: 'hip', o: [1, -6] }], m: '臀大肌', tip: '上背靠凳、槓放髖部，把臀部往上推到身體成一直線' },
    '機械臀推': { pin: ['foot', 70, 74], a: { x: 52, y: 71, t: 205, th: -49, sh: 67, ua: 25, fa: 25 }, b: { t: 180, th: -10, sh: 95, ua: 0, fa: 0 }, props: [{ k: 'line', p: [8, 63.5, 34, 63.5], w: 4 }, { k: 'line', p: [12, 63.5, 12, 76, 30, 63.5, 30, 76] }, FL, { k: 'pad', at: 'hip', o: [1, -4.5], r: 3.5 }], m: '臀大肌', tip: '上背靠墊、髖部頂住墊子，把臀部往上推' },
    '臀橋': { pin: ['foot', 70, 74], a: { x: 45, y: 71, t: 180, th: -35, sh: 49, ua: 0, fa: 0 }, b: { t: 155, th: 2, sh: 52 }, props: [{ k: 'floor', y: 76 }], m: '臀大肌', tip: '躺地屈膝，腳跟出力把臀部抬起' },
    '髖外展機': { v: 'f', a: Object.assign({}, FSIT, { th: 90, sT: 0.35, ua: 95, fa: 90 }), b: { th: 35, sT: 0.6 }, props: [...fSeatP, { k: 'pad', at: 'knee', o: [3, 0] }], m: '臀中肌', tip: '坐著把雙腿往外推開，再慢慢收回' },
    '髖內收機': { v: 'f', a: Object.assign({}, FSIT, { th: 35, sT: 0.6, ua: 95, fa: 90 }), b: { th: 90, sT: 0.35 }, props: [...fSeatP, { k: 'pad', at: 'knee', o: [-3, 0] }], m: '大腿內側', tip: '雙腿從打開的位置往內夾' },
    '繩索後踢': { a: { x: 50, y: 40, t: -70, th: 95, sh: 90, th2: 90, sh2: 90, ua: 10, fa: 30 }, b: { th: 150, sh: 150 }, props: [FL, { k: 'cable', at: 'foot', to: [82, 72] }, { k: 'line', p: [84, 10, 84, 76], c: 'eqb' }, { k: 'grip' }], m: '臀大肌', tip: '腳踝綁上滑輪，身體微前傾，腿往後上方踢' },
    '登階': { pin: ['foot', 60, 62], a: S({ t: -80, th: 20, sh: 105, th2: 95, sh2: 95 }), b: { th: 88, sh: 90, th2: 95, sh2: 140 }, props: [{ k: 'rect', p: [52, 62.5, 28, 13.5], c: 'eqf' }, FL, { k: 'db' }], m: '股四頭、臀', tip: '一腳踩上箱子，用前腳出力把身體撐上去' },
    // 手臂
    '槓鈴彎舉': { a: S({ ua: 92, fa: 88 }), b: { ua: 88, fa: -60 }, props: [FL, { k: 'bb' }], m: '二頭肌', tip: '上臂貼著身體不動，把槓彎舉到胸前' },
    '啞鈴彎舉': { a: S({ ua: 92, fa: 88 }), b: { ua: 88, fa: -60 }, props: [FL, { k: 'db' }], m: '二頭肌', tip: '上臂貼著身體不動，掌心朝上往上彎舉' },
    '錘式彎舉': { a: S({ ua: 92, fa: 88 }), b: { ua: 88, fa: -60 }, props: [FL, { k: 'db', vert: true }], m: '二頭肌、肱橈肌', tip: '掌心相對（像拿鐵鎚）往上彎舉' },
    '牧師椅彎舉': { a: Object.assign({}, SIT, { t: -80, ua: 50, fa: 48 }), b: { fa: -78 }, props: [...seatP(false), { k: 'line', p: [50, 25, 63, 41], w: 4 }, { k: 'bb', r: 5 }], m: '二頭肌', tip: '上臂靠在斜墊上，把槓彎舉到肩膀前' },
    '繩索彎舉': { a: S({ ua: 92, fa: 80 }), b: { ua: 86, fa: -60 }, props: [FL, { k: 'cable', at: 'hand', to: [74, 74] }, { k: 'grip' }], m: '二頭肌', tip: '面向低位滑輪，上臂固定往上彎舉' },
    '繩索三頭下壓': { a: S({ t: -82, ua: 94, fa: -65 }), b: { fa: 92 }, props: [FL, { k: 'cable', at: 'hand', to: [64, 0] }, { k: 'grip' }], m: '三頭肌', tip: '上臂夾緊身體，把繩子往下壓到手臂打直' },
    '過頭三頭伸展': { a: S({ ua: -98, fa: 140 }), b: { fa: -92 }, props: [FL, { k: 'db', vert: true }], m: '三頭肌（長頭）', tip: '雙手拿啞鈴在頭後，上臂不動往上伸直' },
    '仰臥三頭伸展': { a: Object.assign({}, SUP, { ua: -100, fa: 140 }), b: { fa: -98 }, props: [...benchP, { k: 'bb', r: 5.5 }], m: '三頭肌', tip: '上臂固定，把槓往額頭方向放下再伸直' },
    '窄握臥推': { a: SUP, b: { ua: 50, fa: -80 }, props: [...benchP, { k: 'bb' }], m: '三頭肌、胸', tip: '握距與肩同寬，手肘貼近身體放到下胸' },
    '板凳撐體': { pin: ['hand', 40, 56], a: { x: 50, y: 50, t: -88, th: 15, sh: 40, ua: 100, fa: 100 }, b: { th: -15, sh: 50, ua: 150, fa: 70 }, props: [{ k: 'line', p: [18, 57.5, 42, 57.5], w: 4 }, { k: 'line', p: [22, 57.5, 22, 76, 38, 57.5, 38, 76] }, FL], m: '三頭肌', tip: '雙手撐在凳緣，彎手肘讓身體往下再撐起' },
    '坐姿三頭撐體機': { a: Object.assign({}, SIT, { ua: 160, fa: 72 }), b: { ua: 95, fa: 95 }, props: [...seatP(false), { k: 'grip' }, { k: 'link', at: 'hand', to: [6, 44], w: 2.5 }], m: '三頭肌、下胸', tip: '坐好握把手，手肘往後夾緊，把握把往下推到手臂打直' },
    // 核心
    '棒式': { pin: ['foot', 20, 74], a: { x: 50, y: 50, t: -12.5, th: 167.5, sh: 167.5, ua: 90, fa: 0 }, props: [{ k: 'floor', y: 76.5 }], m: '核心', tip: '手肘在肩膀正下方，身體從頭到腳成一直線' },
    '側棒式': { v: 'f', rot: 77, pin: ['elbow', 70, 72], a: Object.assign({}, FSTAND, { th: 90, sh: 90, ua: 0, fa: 0, sF: 0.3, ua2: 120, fa2: 60 }), props: [{ k: 'floor', y: 76 }], m: '腹斜肌、核心', tip: '側躺用手肘撐起，身體成一直線' },
    '捲腹': { rel: true, a: { x: 50, y: 70, t: 180, th: -50, sh: 60, ua: 160, fa: 20 }, b: { t: 212 }, props: [{ k: 'floor', y: 76 }], m: '腹直肌', tip: '躺地屈膝，用腹部把上背捲起離地' },
    '懸吊舉腿': { pin: ['hand', 50, 4], a: { x: 50, y: 40, t: -90, th: 90, sh: 90, ua: -90, fa: -90 }, b: { th: -8, sh: 75 }, props: [{ k: 'line', p: [36, 4, 64, 4], w: 3.5 }], m: '下腹、髖屈肌', tip: '雙手吊槓，膝蓋往上抬到胸前' },
    '健腹輪': { pin: ['knee', 30, 74], a: { x: 50, y: 50, t: -17, th: 95, sh: 180, ua: 70, fa: 76 }, b: { t: -5, th: 155, ua: 15, fa: 15 }, props: [{ k: 'floor', y: 76.5 }, { k: 'wheel' }], m: '腹直肌、核心', tip: '跪姿雙手推滾輪往前，腹部出力再拉回' },
    '俄羅斯轉體': { v: 'f', a: Object.assign({}, FSIT, { y: 56, th: 70, sT: 0.55, sh: 110, ua: 150, fa: 160, sU: 0.8, ua2: 30, fa2: 20 }), b: { ua: 30, fa: 20, ua2: 150, fa2: 160 }, props: [{ k: 'floor', y: 72 }, { k: 'db', both: false }], m: '腹斜肌', tip: '坐姿上身後傾，雙手拿重物左右轉' },
    '死蟲': { a: { x: 50, y: 68, t: 180, th: -90, sh: 0, ua: -90, fa: -90 }, b: { ua: 178, fa: 178, th2: 2, sh2: 2 }, props: [{ k: 'floor', y: 71.5 }], m: '核心', tip: '仰躺手腳舉起，對側的手腳慢慢伸直放低' },
    '繩索捲腹': { rel: true, pin: ['knee', 46, 74], a: { x: 50, y: 50, t: -78, th: 90, sh: 180, ua: 70, fa: 200 }, b: { t: 30 }, props: [{ k: 'floor', y: 76.5 }, { k: 'cable', at: 'hand', to: [60, 10] }, { k: 'grip' }], m: '腹直肌', tip: '跪姿把繩子固定在頭旁，用腹部往下捲' },
    '農夫走路': { a: S({ th: 70, sh: 90, th2: 110, sh2: 95 }), b: { th: 110, sh: 95, th2: 70, sh2: 90 }, props: [FL, { k: 'db', vert: true }], m: '握力、斜方肌、核心', tip: '雙手提重物，挺胸慢慢走' },
    // 有氧
    '跑步機': { a: S({ th: 68, sh: 98, th2: 112, sh2: 120, ua: 110, fa: 50, ua2: 70, fa2: 20 }), b: { th: 112, sh: 120, th2: 68, sh2: 98, ua: 70, fa: 20, ua2: 110, fa2: 50 }, dur: 1.2, props: [{ k: 'line', p: [20, 77, 84, 73], w: 4 }, { k: 'line', p: [80, 73, 84, 24, 72, 24], w: 3 }], m: '心肺、腿', tip: '坡度和速度依體能調整，盡量不要抓扶手' },
    '飛輪': { a: { x: 40, y: 40, t: -58, ua: 20, fa: 25, th: 0, sh: 90 }, seq: (p) => pedal(p, [40, 40], [54, 62], 8, 8), props: [{ k: 'pedal', c: [54, 62], rx: 8 }, { k: 'line', p: [34, 42, 46, 42], w: 4 }, { k: 'line', p: [40, 42, 52, 62, 70, 26], w: 3 }, { k: 'line', p: [70, 26, 74, 24], w: 3.5 }, { k: 'floor', y: 76 }], m: '心肺、股四頭', tip: '坐墊高度約到髖部，阻力依「累的程度」調整' },
    '滑步機': { a: { x: 46, y: 36, t: -86, ua: 30, fa: -40, th: 80, sh: 95 }, seq: (p) => Object.assign(pedal(p, [46, 36], [52, 68], 11, 3), { ua: 30 + 25 * Math.cos(2 * Math.PI * p), ua2: 30 - 25 * Math.cos(2 * Math.PI * p), fa: -40, fa2: -40 }), props: [{ k: 'pedal', c: [52, 68], rx: 11, ry: 3 }, { k: 'line', p: [30, 74, 80, 74, 80, 20], w: 3 }, { k: 'floor', y: 76 }], m: '心肺、全身', tip: '手腳一起推拉，身體保持直立' },
    '划船機': { pin: ['foot', 76, 66], a: { x: 50, y: 64, t: -58, th: -40, sh: 50, ua: 4, fa: 4 }, b: { t: -112, th: 3, sh: 5, ua: 140, fa: -12 }, props: [{ k: 'line', p: [14, 70, 90, 70], w: 3 }, { k: 'line', p: [78, 58, 78, 70], w: 3 }, { k: 'cable', at: 'hand', to: [88, 58] }, { k: 'grip' }, { k: 'floor', y: 76 }], m: '心肺、背、腿', tip: '先推腿、再後仰、最後拉手；回去順序相反' },
    '樓梯機': { a: S({ t: -82, th: 40, sh: 110, th2: 95, sh2: 92, ua: 60, fa: 0 }), b: { th: 95, sh: 92, th2: 40, sh2: 110 }, dur: 1.4, props: [{ k: 'line', p: [46, 76, 46, 66, 60, 66, 60, 56, 74, 56], w: 3 }, { k: 'floor', y: 76 }], m: '心肺、臀、腿', tip: '整個腳掌踩實，身體不要趴在扶手上' },
    '戶外跑步': { a: S({ t: -80, th: 45, sh: 100, th2: 125, sh2: 165, ua: 125, fa: 45, ua2: 55, fa2: -40 }), b: { th: 125, sh: 165, th2: 45, sh2: 100, ua: 55, fa: -40, ua2: 125, fa2: 45 }, dur: 0.9, props: [FL], m: '心肺、腿', tip: '有距離就填 km，消耗會用速度公式算' },
    '游泳': { a: { x: 50, y: 40, t: 0, th: 180, sh: 180, ua: 0, fa: 0 }, seq: (p) => ({ ua: -90 + 360 * p, fa: -90 + 360 * p, ua2: 90 + 360 * p, fa2: 90 + 360 * p, th: 180 + 8 * Math.sin(4 * Math.PI * p), sh: 180 + 14 * Math.sin(4 * Math.PI * p), th2: 180 - 8 * Math.sin(4 * Math.PI * p), sh2: 180 - 14 * Math.sin(4 * Math.PI * p) }), dur: 2.2, props: [{ k: 'line', p: [-4, 38, 104, 38], c: 'wat' }], m: '心肺、全身', tip: '依游的方式與速度選「累的程度」' },
    '跳繩': { v: 'f', a: Object.assign({}, FSTAND, { ua: 60, fa: 20 }), seq: (p) => ({ y: 40 - 4 * Math.max(0, -Math.cos(2 * Math.PI * p)), rope: 0 }), dur: 0.7, props: [{ k: 'rope' }, { k: 'floor', y: 76 }], m: '心肺、小腿', tip: '用手腕轉繩，前腳掌輕輕跳' },
    '快走': { a: S({ th: 72, sh: 96, th2: 108, sh2: 112, ua: 105, fa: 60, ua2: 75, fa2: 40 }), b: { th: 108, sh: 112, th2: 72, sh2: 96, ua: 75, fa: 40, ua2: 105, fa2: 60 }, dur: 1.3, props: [FL], m: '心肺', tip: '步伐加大、手臂擺動，維持能講話但喘的速度' },
    // 健身工廠常見機台（補充）
    '機械二頭彎舉': { a: Object.assign({}, SIT, { t: -80, ua: 50, fa: 48 }), b: { fa: -78 }, props: [...seatP(false), { k: 'line', p: [50, 25, 63, 41], w: 4 }, { k: 'grip' }], m: '二頭肌', tip: '座椅調到手肘對準轉軸，上臂貼墊把握把彎到肩前' },
    '機械三頭伸展': { a: Object.assign({}, SIT, { t: -80, ua: 50, fa: -78 }), b: { fa: 48 }, props: [...seatP(false), { k: 'line', p: [50, 25, 63, 41], w: 4 }, { k: 'grip' }], m: '三頭肌', tip: '手肘對準轉軸、上臂貼墊，只動前臂把握把往下壓直' },
    '機械捲腹': { rel: true, a: Object.assign({}, SIT, { t: -96, ua: 125, fa: -15 }), b: { t: -58 }, props: [...seatP(false), { k: 'pad', at: 'foot', o: [2, -2] }, { k: 'grip' }], m: '腹直肌', tip: '握把放肩旁、腳勾住滾筒，用腹部把上身往前捲' },
    '機械背伸展': { rel: true, a: Object.assign({}, SIT, { t: -45, ua: 160, fa: 10 }), b: { t: -108 }, props: [...seatP(false), { k: 'pad', at: 'shoulder', o: [-3.5, 1] }], m: '下背、臀', tip: '上背靠墊、雙手抱胸，用下背把墊子往後推到身體打直' },
    '轉體機': { v: 'f', a: Object.assign({}, FSIT, { ua: 150, fa: 160, sU: 0.8, ua2: 30, fa2: 20 }), b: { ua: 30, fa: 20, ua2: 150, fa2: 160 }, props: [...fSeatP, { k: 'grip' }], m: '腹斜肌', tip: '下半身固定，用腰腹慢慢往一側轉，再換邊' },
    '坐姿小腿上提': { a: Object.assign({}, SIT, { ua: 62, fa: 15, ft: -20 }), b: { th: -12, ft: 25 }, props: [...seatP(false), { k: 'rect', p: [61, 68.5, 12, 2.5], c: 'eqf' }, { k: 'pad', at: 'knee', o: [0, -3] }], m: '小腿（比目魚肌）', tip: '膝蓋頂住墊子、前腳掌踩邊緣，腳跟往下再墊到最高' },
    '高位划船機': { a: Object.assign({}, SIT, { t: -86, ua: -38, fa: -38 }), b: { ua: 125, fa: -25 }, props: [...seatP(false), { k: 'rect', p: [50, 26, 4, 16], c: 'eqf' }, { k: 'grip' }], m: '背闊肌、中背', tip: '胸口靠墊，從前上方往下往後拉，手肘拉到身體兩側' },
    '輔助撐體': { pin: ['hand', 50, 44], a: { x: 50, y: 40, t: -80, th: 100, sh: 150, ua: 95, fa: 90 }, b: { ua: 175, fa: 80 }, props: [{ k: 'line', p: [36, 46, 66, 46], w: 3.5 }, { k: 'line', p: [62, 46, 62, 84] }, { k: 'floor', y: 84 }, { k: 'pad', at: 'knee', o: [0, 3], r: 3.2 }], m: '下胸、三頭肌', tip: '跪在輔助墊上，配重越重越輕鬆，往下到上臂約水平再撐起' },
    '機械拉背': { a: Object.assign({}, SIT, { t: -88, ua: -105, fa: -95 }), b: { ua: 80, fa: 70 }, props: [...seatP(true), { k: 'pad', at: 'elbow', o: [1.5, 0] }], m: '背闊肌', tip: '手肘靠墊，用手肘把墊子從頭上方往下壓到身體前面' },
    '機械後踢': { a: { x: 50, y: 40, t: -60, th: 95, sh: 90, th2: 90, sh2: 90, ua: 10, fa: 30 }, b: { th: 155, sh: 150 }, props: [FL, { k: 'line', p: [76, 14, 76, 76], c: 'eqb' }, { k: 'line', p: [62, 22, 68, 30], w: 4 }, { k: 'pad', at: 'foot', o: [-2, -3] }, { k: 'grip' }], m: '臀大肌', tip: '胸口靠墊、雙手扶把，腳往後上方推，不要拱腰' },
    '臥式腳踏車': { a: { x: 40, y: 54, t: -115, ua: 75, fa: 15, th: 0, sh: 90 }, seq: (p) => pedal(p, [40, 54], [63, 57], 8, 8), props: [{ k: 'pedal', c: [63, 57], rx: 8 }, { k: 'line', p: [30, 57.5, 48, 57.5], w: 4 }, { k: 'line', p: [32, 57, 23, 32], w: 4 }, { k: 'line', p: [40, 58, 40, 74, 63, 74, 63, 57], w: 3 }, { k: 'floor', y: 76 }], m: '心肺、股四頭', tip: '有靠背比較不累腰，適合暖身或膝蓋不舒服的時候' },
    '斜板仰臥起坐': { rel: true, a: { x: 50, y: 50, t: 195, th: -20, sh: 60, ua: 160, fa: 10 }, b: { t: 285 }, props: [{ k: 'line', p: [22, 61, 68, 48.7], w: 4 }, { k: 'line', p: [40, 58.1, 40, 78, 64, 49.8, 64, 78] }, { k: 'floor', y: 78 }, { k: 'pad', at: 'foot', o: [0, -3] }], m: '腹直肌', tip: '腳勾住滾筒，頭低腳高，用腹部把上身捲起' },
  };

  /* ---------------- 補充動作：動作路徑相同的沿用現有姿勢，其他另外畫 ---------------- */
  const like = (base, m, tip, o) => Object.assign({}, D[base], { m, tip }, o);
  const inclineP = D['上斜啞鈴臥推'].props.filter((p) => p.k !== 'db');
  const PLATE = '重量填兩邊槓片加總';
  const QUAD = { x: 45, y: 55, t: -18, th: 90, sh: 180, ua: 90, fa: 90 }; // 四足跪姿
  const GF = { k: 'floor', y: 75.5 };
  Object.assign(D, {
    // 胸
    '下斜機械胸推': { a: Object.assign({}, SIT, { t: -95, ua: 160, fa: 15 }), b: { ua: 32, fa: 32 }, props: [...seatP(true), { k: 'grip' }], m: '下胸、三頭肌', tip: '背貼椅背，握把往前下方推' },
    '掛片胸推機': like('坐姿機械胸推', '胸大肌、三頭肌', '握把對齊胸口往前推，左右可以分開出力。' + PLATE),
    '掛片上斜胸推機': like('上斜機械胸推', '上胸、前三角', '背貼椅背往前上方推。' + PLATE),
    '史密斯上斜臥推': like('上斜槓鈴臥推', '上胸、前三角、三頭肌', '椅背調 30–45°，槓放到鎖骨下方再推起', { props: [{ k: 'line', p: [38, 0, 38, 80.5], c: 'eqb' }, ...D['上斜槓鈴臥推'].props] }),
    '下斜啞鈴臥推': like('下斜臥推', '下胸、三頭肌', '頭低腳高，啞鈴放到下胸兩側再推起', { props: D['下斜臥推'].props.map((p) => (p.k === 'bb' ? { k: 'db' } : p)) }),
    '上斜啞鈴飛鳥': like('啞鈴飛鳥', '上胸', '椅背調 30–45°，手肘微彎往兩側打開再合攏（此圖從上往下看）'),
    '低位繩索夾胸': { v: 'f', a: Object.assign({}, FSTAND, { ua: 50, fa: 45 }), b: { ua: 190, fa: 195, sU: 0.45, sF: 0.45 }, props: [{ k: 'cable', at: 'hand', to: [88, 72] }, { k: 'grip' }, FL], m: '上胸', tip: '滑輪調到最低，雙手由下往上、往中間合攏到胸前' },
    '繩索胸推': { a: S({ t: -80, ua: 165, fa: -5, th: 78, sh: 88, th2: 108, sh2: 100 }), b: { ua: 0, fa: 0 }, props: [FL, { k: 'cable', at: 'hand', to: [6, 18] }, { k: 'grip' }], m: '胸大肌、三頭肌', tip: '背對滑輪、前後腳站穩，雙手往前推到手臂接近伸直。重量填單邊' },
    '啞鈴胸上拉': { a: SUP, b: { ua: -172, fa: -176 }, props: [...benchP, { k: 'db', vert: true }], m: '胸大肌、背闊肌', tip: '雙手捧一個啞鈴，手肘微彎往頭後方放下，再拉回胸口上方' },
    '地板臥推': { a: { x: 62, y: 72, t: 180, th: -45, sh: 60, ua: -88, fa: -90 }, b: { ua: 8, fa: -90 }, props: [{ k: 'floor', y: 76 }, { k: 'bb' }], m: '胸大肌、三頭肌', tip: '躺在地板上，手肘碰到地面就推起，肩膀壓力較小' },
    '上斜伏地挺身': { pin: ['foot', 16, 74], a: { x: 50, y: 50, t: -42, th: 138, sh: 138, ua: 80, fa: 75 }, b: { t: -30, th: 150, sh: 150, ua: 185, fa: 60 }, props: [{ k: 'line', p: [62, 55, 86, 55], w: 4 }, { k: 'line', p: [74, 55, 74, 76] }, { k: 'floor', y: 76.5 }], m: '胸大肌、三頭肌', tip: '手撐在椅子或槓上，手越高越輕鬆，適合當作標準伏地挺身的前一步' },
    '跪姿伏地挺身': { pin: ['knee', 34, 74], a: { x: 50, y: 60, t: -28, th: 152, sh: 200, ua: 98, fa: 94 }, b: { t: -8, th: 172, sh: 205, ua: 200, fa: 80 }, props: [{ k: 'floor', y: 76.5 }], m: '胸大肌、三頭肌', tip: '膝蓋著地，膝蓋到頭成一直線，胸口下到接近地面' },
    // 背
    '反手引體向上': like('引體向上', '背闊肌、二頭肌', '掌心朝自己、握距與肩同寬，把胸口拉向槓', { pin: ['hand', 61, 6], a: Object.assign({}, FSTAND, { ua: -86, fa: -90, th: 90, sh: 96 }), b: { ua: 60, fa: -98 } }),
    '反握滑輪下拉': like('窄握滑輪下拉', '背闊肌、二頭肌', '掌心朝自己、握距與肩同寬，往下拉到上胸'),
    '單臂滑輪下拉': like('窄握滑輪下拉', '背闊肌', '一次拉一邊，手肘往下拉到身體側面。次數填單邊', { a: Object.assign({}, SIT, { t: -95, ua: -80, fa: -80, ua2: 80, fa2: 40 }), b: { ua: 110, fa: -50, ua2: 80, fa2: 40 } }),
    '機械下拉': like('窄握滑輪下拉', '背闊肌、中背', '大腿卡住墊子，握把沿固定軌道往下拉到肩膀旁', { props: [...seatP(false), { k: 'link', at: 'hand', to: [78, 0], w: 3 }, { k: 'grip' }] }),
    '掛片下拉機': like('窄握滑輪下拉', '背闊肌、中背', '胸口挺起，把握把往下拉到肩膀旁，左右可以分開拉。' + PLATE, { props: [...seatP(false), { k: 'link', at: 'hand', to: [78, 0], w: 3 }, { k: 'grip' }] }),
    '掛片划船機': like('機械划船', '中背、背闊肌', '胸口靠墊，手肘貼著身體往後拉，夾緊肩胛。' + PLATE),
    '胸靠 T 槓划船': { pin: ['foot', 34, 74], a: S({ t: -42, th: 100, sh: 92, ua: 90, fa: 90 }), b: { ua: 172, fa: 72 }, props: [FL, { k: 'line', p: [38, 44, 58, 26], w: 4.5 }, { k: 'line', p: [44, 40, 44, 76] }, { k: 'link', at: 'hand', to: [92, 74], w: 3 }, { k: 'bb', r: 5 }], m: '中背、背闊肌', tip: '胸口趴在斜墊上，下背不用出力，把握把拉向胸口' },
    '上斜啞鈴划船': { a: { x: 40, y: 50, t: -40, th: 112, sh: 108, ua: 90, fa: 90 }, b: { ua: 172, fa: 80 }, props: [{ k: 'line', p: [42, 56, 64, 37], w: 4.5 }, { k: 'line', p: [52, 48, 52, 82] }, { k: 'floor', y: 83 }, { k: 'db' }], m: '中背、背闊肌', tip: '趴在約 30–45° 的斜椅上，手肘往後拉、夾緊肩胛' },
    '單臂繩索划船': like('坐姿划船', '中背、背闊肌', '一次拉一邊，手肘貼著身體往後拉，身體不要跟著轉。次數填單邊', { b: { ua: 160, fa: 5, ua2: 60, fa2: 30 } }),
    '反握槓鈴划船': like('槓鈴划船', '背闊肌、中背、二頭肌', '掌心朝前握槓，背打直把槓拉向肚臍'),
    '史密斯划船': like('槓鈴划船', '中背、背闊肌', '槓走固定軌道，背打直把槓拉向肚子', { props: [{ k: 'line', p: [70, 4, 70, 76], c: 'eqb' }, FL, { k: 'bb' }] }),
    '反式划船': { pin: ['foot', 88, 74], a: { x: 50, y: 60, t: 192, th: 12, sh: 12, ua: -90, fa: -90, ft: -70 }, b: { t: 202, th: 22, sh: 22, ua: -185, fa: -62 }, props: [{ k: 'floor', y: 76 }, { k: 'grip', r: 3 }], m: '中背、背闊肌、二頭肌', tip: '身體在槓下方成一直線，把胸口拉向槓；身體越平越難' },
    '相撲硬舉': { v: 'f', pin: ['foot', 72, 74], a: Object.assign({}, FSTAND, { th: 12, sT: 0.95, sh: 86, ua: 100, fa: 96 }), b: { th: 66, sT: 1, sh: 70, ua: 98, fa: 94 }, props: [FL, { k: 'bb' }], m: '臀、大腿內側、下背', tip: '站距加寬、腳尖朝外，手在兩腳中間握槓，胸口挺起往上站' },
    '六角槓硬舉': like('硬舉', '臀、股四頭、下背', '站在六角槓中間，手握兩側握把，挺胸往上站', { b: { t: -90, th: 90, sh: 90, ua: 90, fa: 90 } }),
    '架上拉': { pin: ['foot', 54, 70], a: { x: 44, y: 45, t: -48, th: 62, sh: 102, ua: 92, fa: 90 }, b: { t: -90, th: 90, sh: 90, ua: 92, fa: 90 }, props: [{ k: 'floor', y: 72 }, { k: 'line', p: [44, 46, 70, 46], w: 3 }, { k: 'line', p: [70, 46, 70, 72] }, { k: 'bb' }], m: '下背、臀、斜方肌', tip: '槓放在膝蓋高度的架子上開始拉，背打直站直' },
    '早安運動': { rel: true, pin: ['foot', 50, 74], a: S({ t: -88, ua: 210, fa: 43 }), b: { t: -16, th: 74, sh: 98 }, props: [FL, { k: 'bb', at: 'shoulder', o: [-1, -2] }], m: '腿後側、下背、臀', tip: '槓放上背，膝蓋微彎、臀部往後推，上身前傾再站直。先用很輕的重量' },
    '超人式': { a: { x: 46, y: 71, t: 0, th: 180, sh: 180, ua: 0, fa: 0 }, b: { t: -15, th: 193, sh: 193, ua: -20, fa: -20 }, props: [{ k: 'floor', y: 75 }], m: '下背、臀', tip: '趴在地上，手腳同時離地撐 1–2 秒再放下' },
    '懸吊': { a: D['懸吊舉腿'].a, pin: ['hand', 50, 4], props: D['懸吊舉腿'].props, m: '握力、背闊肌、肩膀伸展', tip: '雙手吊槓，肩膀微微往下壓，不要完全鬆掉' },
    // 肩
    '史密斯肩推': like('槓鈴肩推', '前三角、三頭肌', '坐姿或站姿，槓從下巴前方沿軌道往上推', { props: [{ k: 'line', p: [60, -14, 60, 76], c: 'eqb' }, FL, { k: 'bb' }] }),
    '掛片肩推機': like('機械肩推', '前三角、三頭肌', '背貼椅背往上推，左右可以分開出力。' + PLATE),
    '阿諾肩推': like('啞鈴肩推', '前三角、側三角、三頭肌', '從掌心朝自己開始，邊往上推邊把手掌轉向前方', { a: Object.assign({}, FSIT, { ua: 65, fa: -95 }) }),
    '借力推舉': { pin: ['foot', 50, 74], a: S({ t: -86, th: 65, sh: 112, ua: 65, fa: -95 }), b: { t: -90, th: 90, sh: 90, ua: -88, fa: -90 }, props: [FL, { k: 'bb' }], m: '肩膀、三頭肌、腿', tip: '膝蓋微蹲後用腿的力量把槓往上帶，再推到頭頂' },
    '地雷管肩推': { a: S({ t: -80, ua: 70, fa: -70, ua2: 85, fa2: 80, th: 78, sh: 90, th2: 106, sh2: 98 }), b: { ua: -42, fa: -45 }, props: [FL, { k: 'link', at: 'hand', to: [104, 74], w: 3 }, { k: 'grip', r: 3 }], m: '前三角、上胸', tip: '槓的一端固定在地上，單手把槓頭從肩膀往前上方推。次數填單邊' },
    '繩索前平舉': like('前平舉', '前三角', '背對低位滑輪，手臂打直往前舉到與肩同高', { props: [FL, { k: 'cable', at: 'hand', to: [22, 72] }, { k: 'grip' }] }),
    '槓片前平舉': like('前平舉', '前三角', '雙手握住一片槓片，往前舉到與肩同高', { props: [FL, { k: 'bb', r: 5.5 }] }),
    '繩索反向飛鳥': { v: 'f', a: Object.assign({}, FSTAND, { ua: 180, fa: 180, sU: 0.4, sF: 0.4 }), b: { ua: 0, fa: 2, sU: 1, sF: 1 }, props: [FL, { k: 'cable', at: 'hand', to: [10, 14] }, { k: 'grip' }], m: '後三角、上背', tip: '左手拉右邊、右手拉左邊的繩索，雙手往兩側打開。重量填單邊' },
    '直立划船': { v: 'f', a: Object.assign({}, FSTAND, { ua: 98, fa: 98 }), b: { ua: -8, fa: 150 }, props: [FL, { k: 'bb' }], m: '側三角、斜方肌', tip: '手肘帶頭往上拉到肩膀高度就好，肩膀會夾痛就換側平舉' },
    '槓鈴聳肩': like('聳肩', '斜方肌', '雙手握槓，只把肩膀往耳朵方向聳起再放下', { props: [FL, { k: 'bb' }] }),
    '繩索外旋': { v: 'f', a: Object.assign({}, FSTAND, { ua: 88, fa: 172, sF: 0.75, ua2: 84, fa2: 88 }), b: { fa: 6, sF: 0.95 }, props: [FL, { k: 'cable', at: 'hand', to: [12, 30], mirror: false, both: false }, { k: 'grip', both: false }], m: '旋轉肌袖（肩膀深層）', tip: '手肘夾緊身體彎 90°，前臂往外轉。用很輕的重量，次數填單邊' },
    // 腿
    '前蹲舉': { pin: ['foot', 52, 74], a: S({ t: -90, ua: 5, fa: -150 }), b: { t: -68, th: 6, sh: 116, ua: 5, fa: -150 }, props: [FL, { k: 'bb', at: 'shoulder', o: [4, -1] }], m: '股四頭、核心、臀', tip: '槓放在鎖骨和前肩，手肘抬高，上身保持直立往下蹲' },
    '相撲深蹲': { v: 'f', pin: ['foot', 72, 74], a: Object.assign({}, FSTAND, { th: 66, sh: 70, ua: 112, fa: 108 }), b: { th: 12, sT: 0.95, sh: 86 }, props: [FL, { k: 'db', both: false }], m: '臀、大腿內側、股四頭', tip: '站距加寬、腳尖朝外，雙手提啞鈴或壺鈴，膝蓋對著腳尖往下蹲' },
    'V 型深蹲機': like('哈克深蹲', '股四頭、臀', '肩膀頂住墊子、背貼靠墊，沿軌道往下蹲。' + PLATE),
    '鐘擺深蹲機': like('哈克深蹲', '股四頭', '背貼靠墊，機器沿弧線往下，可以蹲得比較深。' + PLATE),
    '腰帶深蹲機': { pin: ['foot', 52, 74], a: S({ t: -88, ua: 20, fa: -10 }), b: { t: -72, th: 8, sh: 112, ua: 20, fa: -20 }, props: [FL, { k: 'link', at: 'hip', to: [52, 80], w: 2 }, { k: 'pad', at: 'hip', r: 3.2 }], m: '股四頭、臀', tip: '重量掛在腰帶上，下背沒有負擔，蹲到大腿約水平' },
    '水平腿推機': { a: { x: 40, y: 58, t: -112, th: -62, sh: 42, ua: 62, fa: 20 }, b: { th: -10, sh: 0 }, props: [{ k: 'line', p: [32, 62, 52, 62], w: 4 }, { k: 'line', p: [34, 61, 24, 32], w: 4 }, { k: 'line', p: [42, 62, 42, 76] }, { k: 'floor', y: 76 }, { k: 'plat', at: 'foot', a: 90, o: [2, 0] }], m: '股四頭、臀', tip: '坐著把踏板往前推，膝蓋不要完全鎖死' },
    '單腿腿推': like('腿推機', '股四頭、臀', '一次推一腳，另一腳放旁邊，屁股不要離開椅墊。次數填單邊', { a: Object.assign({}, D['腿推機'].a, { th2: 20, sh2: 80 }), b: { th: -40, sh: -40, th2: 20, sh2: 80 } }),
    '分腿蹲': like('弓箭步', '股四頭、臀', '前後腳站定不動，直上直下蹲。重量填單支、次數填單邊'),
    '行走弓箭步': like('弓箭步', '股四頭、臀', '每一步往前跨出去蹲，再換另一腳。重量填單支、次數填單邊'),
    '後跨弓箭步': like('弓箭步', '臀、股四頭', '一腳往後跨再蹲下，膝蓋壓力比往前跨小。次數填單邊'),
    '側弓步': { v: 'f', pin: ['foot2', 22, 74], a: Object.assign({}, FSTAND, { th: 62, sh: 64, ua: 110, fa: 100 }), b: { th: 22, sT: 0.95, sh: 84, th2: 38, sh2: 40 }, props: [FL], m: '大腿內側、臀、股四頭', tip: '往側面跨一大步，彎曲那一腳往後坐，另一腳打直。次數填單邊' },
    '史密斯弓箭步': like('弓箭步', '股四頭、臀', '槓放上背走固定軌道，前後腳站定直上直下。次數填單邊', { a: Object.assign({}, D['弓箭步'].a, { ua: 122, fa: -45 }), b: Object.assign({}, D['弓箭步'].b, { ua: 125, fa: -42 }), props: [{ k: 'line', p: [44, -10, 44, 76], c: 'eqb' }, FL, { k: 'bb', at: 'shoulder', o: [-1, -2] }] }),
    '手槍深蹲': { pin: ['foot', 50, 74], a: S({ t: -88, ua: 0, fa: 0, th2: 60, sh2: 60 }), b: { t: -48, th: -2, sh: 118, th2: -4, sh2: -2, ua: 0, fa: 0 }, props: [FL], m: '股四頭、臀、平衡', tip: '單腳站，另一腳往前伸直往下蹲；可以扶著東西練。次數填單邊' },
    '站姿腿彎舉': { a: S({ t: -80, th: 92, sh: 90, th2: 90, sh2: 90, ua: 55, fa: 0 }), b: { sh: 190 }, props: [FL, { k: 'line', p: [76, 16, 76, 76], c: 'eqb' }, { k: 'pad', at: 'foot', o: [-1, -2.5] }, { k: 'grip' }], m: '腿後側', tip: '一次練一腳，大腿貼墊不動，把腳跟勾向屁股。次數填單邊' },
    '北歐腿彎舉': { pin: ['knee', 36, 72], a: { x: 36, y: 55, t: -90, th: 90, sh: 180, ua: 60, fa: -20 }, b: { t: -42, th: 138 }, props: [{ k: 'floor', y: 75 }, { k: 'pad', at: 'foot', o: [1, -3] }], m: '腿後側', tip: '腳踝固定，身體打直慢慢往前倒，用腿後側撐住；可以用手推地幫忙回來' },
    '啞鈴羅馬尼亞硬舉': like('羅馬尼亞硬舉', '腿後側、臀', '膝蓋微彎、臀部往後推，啞鈴貼著大腿往下滑到膝蓋下', { props: [FL, { k: 'db' }] }),
    '直腿硬舉': like('羅馬尼亞硬舉', '腿後側、下背', '膝蓋幾乎打直，槓往下到小腿中段，背全程打直'),
    '單腿羅馬尼亞硬舉': { pin: ['foot', 52, 74], a: S({ th2: 100, sh2: 110 }), b: { t: -14, th: 86, sh: 94, th2: 176, sh2: 178 }, props: [FL, { k: 'db' }], m: '腿後側、臀、平衡', tip: '單腳站，身體往前倒、另一腳往後伸直成一直線。次數填單邊' },
    '機械小腿上提': like('小腿上提', '小腿', '肩膀頂住墊子、前腳掌踩邊緣，腳跟往下再墊到最高', { a: S({ ft: 0, ua: 60, fa: -75 }), b: { ft: 38 }, props: [{ k: 'rect', p: [52, 70.5, 26, 6], c: 'eqf' }, { k: 'floor', y: 76.5 }, { k: 'pad', at: 'shoulder', o: [0, -3], r: 3.2 }] }),
    '腿推機小腿推': { a: { x: 40, y: 60, t: 215, th: -42, sh: -40, ua: 60, fa: 10, ft: -150 }, b: { ft: -85 }, props: [{ k: 'line', p: [44, 63, 16, 44], w: 4 }, { k: 'line', p: [30, 63, 30, 76], w: 2.5 }, { k: 'floor', y: 76 }, { k: 'plat', at: 'toe', a: 45 }], m: '小腿', tip: '腿接近伸直，只用前腳掌踩踏板下緣，腳尖往前推' },
    '靠牆深蹲': { pin: ['foot', 52, 74], a: S({ t: -90, th: 0, sh: 90, ua: 70, fa: 20 }), props: [{ k: 'line', p: [30.5, 2, 30.5, 76], w: 3 }, FL], m: '股四頭', tip: '背貼牆、大腿和地面平行，撐住不動' },
    '跳躍深蹲': { a: { x: 42, y: 55.3, t: -50, th: 10, sh: 112, ua: 130, fa: 100 }, b: { x: 50, y: 32, t: -90, th: 90, sh: 92, ua: -60, fa: -70, ft: 45 }, dur: 1.6, props: [FL], m: '股四頭、臀、心肺', tip: '蹲下後往上跳，落地時膝蓋彎曲緩衝。體重較重或膝蓋不適先不要做' },
    '跳箱': { a: { x: 32, y: 55.3, t: -50, th: 10, sh: 112, ua: 130, fa: 100 }, b: { x: 74, y: 24, t: -88, th: 86, sh: 94, ua: 40, fa: 0, ft: 0 }, dur: 1.8, props: [{ k: 'rect', p: [62, 58.5, 26, 17], c: 'eqf' }, FL], m: '股四頭、臀、爆發力', tip: '雙腳跳上箱子站直，再用走的下來。先從矮箱開始' },
    // 臀
    '史密斯臀推': like('槓鈴臀推', '臀大肌', '上背靠椅、槓放髖部走固定軌道，臀部往上推到身體成一直線'),
    '單腿臀橋': like('臀橋', '臀大肌', '一腳踩地、另一腳抬起，用踩地那側把臀部推高。次數填單邊', { a: Object.assign({}, D['臀橋'].a, { th2: -35, sh2: -30 }), b: Object.assign({}, D['臀橋'].b, { th2: -20, sh2: -20 }) }),
    '壺鈴擺盪': { pin: ['foot', 50, 74], a: S({ t: -24, th: 64, sh: 106, ua: 122, fa: 126 }), b: { t: -90, th: 90, sh: 90, ua: 2, fa: 2 }, dur: 1.6, props: [FL, { k: 'pad', at: 'hand', r: 4.2 }], m: '臀、腿後側、核心、心肺', tip: '臀部往後推再快速往前頂，壺鈴是被臀部甩起來的，手只負責抓著' },
    '繩索胯下拉': { pin: ['foot', 54, 74], a: S({ t: -24, th: 66, sh: 104, ua: 122, fa: 126 }), b: { t: -90, th: 90, sh: 90, ua: 80, fa: 78 }, props: [FL, { k: 'cable', at: 'hand', to: [4, 64] }, { k: 'grip' }], m: '臀、腿後側', tip: '背對低位滑輪、繩子從兩腿間穿過，臀部往前頂到站直' },
    '反向背伸展': { a: { x: 46, y: 44, t: 0, th: 100, sh: 92, ua: 70, fa: 20 }, b: { th: 180, sh: 180 }, props: [{ k: 'line', p: [44, 47.5, 80, 47.5], w: 4 }, { k: 'line', p: [64, 47.5, 64, 82] }, { k: 'floor', y: 82 }], m: '臀、下背、腿後側', tip: '上身趴在墊子上，用臀部把雙腿往後抬到和身體成一直線' },
    '站姿髖外展機': { v: 'f', a: Object.assign({}, FSTAND, { ua: 60, fa: 110, th2: 92, sh2: 90 }), b: { th: 48, sh: 48 }, props: [FL, { k: 'pad', at: 'knee', both: false, o: [3, 0] }], m: '臀中肌', tip: '站直扶好，把腿往外側推開，身體不要歪。次數填單邊' },
    '繩索髖外展': { v: 'f', a: Object.assign({}, FSTAND, { ua: 60, fa: 110, th2: 92, sh2: 90 }), b: { th: 50, sh: 50 }, props: [FL, { k: 'cable', at: 'foot', to: [14, 72], mirror: false, both: false }], m: '臀中肌', tip: '腳踝綁上低位滑輪，把外側那隻腳往外抬。次數填單邊' },
    '跪姿後踢': { a: Object.assign({}, QUAD, { th2: 90, sh2: 180 }), b: { th: 182, sh: 262 }, props: [GF], m: '臀大肌', tip: '四足跪姿，膝蓋保持彎曲把腳跟往天花板踢，腰不要塌。次數填單邊' },
    '側躺抬腿': { v: 'f', rot: -90, a: Object.assign({}, FSTAND, { th: 91, sh: 90, ua: 80, fa: 85, ua2: -80, fa2: -85, th2: 90, sh2: 90 }), b: { th: 58, sh: 58 }, props: [{ k: 'floor', y: 57 }], m: '臀中肌', tip: '側躺，上面那隻腳打直往上抬，腳尖朝前。次數填單邊' },
    '蚌殼式': { v: 'f', rot: -90, a: Object.assign({}, FSTAND, { th: 92, sh: 92, sT: 0.7, sS: 0.6, ua: 80, fa: 85, ua2: -80, fa2: -85, th2: 90, sh2: 90 }), b: { th: 48, sh: 128 }, props: [{ k: 'floor', y: 57 }], m: '臀中肌', tip: '側躺屈膝、腳跟相碰，像蚌殼一樣把上面的膝蓋打開。次數填單邊' },
    '彈力帶側走': { v: 'f', a: Object.assign({}, FSTAND, { y: 43, th: 76, sh: 98, ua: 60, fa: 150, sF: 0.7 }), b: { th: 52, sh: 84, th2: 76, sh2: 98 }, dur: 1.6, props: [{ k: 'floor', y: 77.5 }], m: '臀中肌', tip: '彈力帶套在膝蓋上方，微蹲往側面走，膝蓋不要往內夾' },
    // 手臂
    'W 槓彎舉': like('槓鈴彎舉', '二頭肌', '握 W 槓的斜面，手腕比直槓舒服；上臂不動往上彎舉'),
    '上斜啞鈴彎舉': { a: Object.assign({}, SIT, { t: -122, ua: 92, fa: 90 }), b: { fa: -62 }, props: [...seatP(false), { k: 'line', p: [39, 55, 22, 27], w: 4 }, { k: 'db' }], m: '二頭肌（長頭）', tip: '躺在約 60° 的斜椅上，手臂自然垂下再彎舉，伸展比較大' },
    '集中彎舉': { a: Object.assign({}, SIT, { t: -52, ua: 88, fa: 86, ua2: 60, fa2: 100 }), b: { fa: -62 }, props: [...seatP(false), { k: 'db' }], m: '二頭肌', tip: '坐著，手肘抵住大腿內側，慢慢彎舉到底。次數填單邊' },
    '蜘蛛彎舉': { a: { x: 40, y: 50, t: -40, th: 112, sh: 108, ua: 90, fa: 88 }, b: { fa: -42 }, props: [{ k: 'line', p: [42, 56, 62, 39], w: 4.5 }, { k: 'line', p: [50, 50, 50, 82] }, { k: 'floor', y: 83 }, { k: 'bb', r: 5 }], m: '二頭肌（短頭）', tip: '胸口趴在斜椅上，上臂垂直向下不動，把槓彎舉上來' },
    '反握彎舉': like('槓鈴彎舉', '前臂（肱橈肌）、二頭肌', '掌心朝下握槓往上彎舉，重量要比一般彎舉輕'),
    '繩索錘式彎舉': like('繩索彎舉', '二頭肌、肱橈肌', '低位滑輪接繩索，掌心相對往上彎舉'),
    '繩索過頭三頭伸展': { a: S({ t: -72, ua: -62, fa: 195, th: 76, sh: 90, th2: 108, sh2: 100 }), b: { fa: 318 }, props: [FL, { k: 'cable', at: 'hand', to: [2, 12] }, { k: 'grip' }], m: '三頭肌（長頭）', tip: '背對滑輪，手肘固定在頭旁邊，把繩子往前上方伸直' },
    '單臂三頭下壓': like('繩索三頭下壓', '三頭肌', '一次練一手，上臂夾緊身體往下壓到打直。次數填單邊', { a: S({ t: -84, ua: 94, fa: -65, ua2: 80, fa2: 60 }), b: { fa: 92, ua2: 80, fa2: 60 } }),
    '啞鈴仰臥三頭伸展': like('仰臥三頭伸展', '三頭肌', '雙手各拿啞鈴，上臂固定，往耳朵兩側放下再伸直', { props: [...benchP, { k: 'db' }] }),
    '啞鈴三頭後伸': { pin: ['foot', 50, 74], a: S({ t: -24, th: 78, sh: 102, ua: 158, fa: 88 }), b: { fa: 162 }, props: [FL, { k: 'db' }], m: '三頭肌', tip: '上身前傾、上臂貼著身體不動，把前臂往後伸直' },
    '窄距伏地挺身': like('伏地挺身', '三頭肌、胸', '雙手放在胸口正下方靠近，手肘貼著身體往下'),
    // 核心
    '仰臥起坐': like('捲腹', '腹直肌、髖屈肌', '躺地屈膝，用腹部把上身整個帶起來；下背不舒服就改做捲腹', { b: { t: 262 } }),
    '仰臥抬腿': { a: { x: 50, y: 71, t: 180, th: 2, sh: 2, ua: 5, fa: 3 }, b: { th: -86, sh: -88 }, props: [{ k: 'floor', y: 75 }], m: '下腹、髖屈肌', tip: '平躺，腿打直往上抬到垂直再慢慢放下，下背貼地' },
    '反向捲腹': { a: { x: 50, y: 71, t: 180, th: -70, sh: 20, ua: 5, fa: 3 }, b: { y: 67, t: 172, th: -140, sh: -45 }, props: [{ k: 'floor', y: 75 }], m: '下腹', tip: '屈膝，用腹部把膝蓋帶向胸口、屁股微微離地' },
    '單車式捲腹': { rel: true, a: { x: 50, y: 70, t: 204, ua: 160, fa: 20, th: -75, sh: 25, th2: -8, sh2: -8 }, b: { th: -8, sh: -8, th2: -75, sh2: 25 }, dur: 2, props: [{ k: 'floor', y: 75 }], m: '腹直肌、腹斜肌', tip: '上背離地，手肘輪流碰對側膝蓋，慢慢做。左右各算一下' },
    'V 字捲腹': { a: { x: 50, y: 71, t: 182, th: 0, sh: 0, ua: 180, fa: 180 }, b: { t: 232, th: -48, sh: -48, ua: 342, fa: 345 }, props: [{ k: 'floor', y: 75 }], m: '腹直肌、髖屈肌', tip: '手腳同時往上抬，手去碰腳尖' },
    '懸吊抬膝': like('懸吊舉腿', '下腹、髖屈肌', '吊槓或用手肘撐在抬腿架上，把膝蓋抬到腰部以上，不要晃'),
    '登山者': { pin: ['hand', 76, 74], a: { x: 50, y: 50, t: -24, th: 156, sh: 156, ua: 95, fa: 92, th2: 62, sh2: 150 }, b: { th: 62, sh: 150, th2: 156, sh2: 156 }, dur: 1, props: [{ k: 'floor', y: 76.5 }], m: '核心、髖屈肌、心肺', tip: '伏地挺身預備姿勢，膝蓋輪流往胸口帶。左右各算一下' },
    '鳥狗式': { a: Object.assign({}, QUAD, { th2: 90, sh2: 180 }), b: { th: 176, sh: 178, ua2: -8, fa2: -8 }, props: [GF], m: '核心、下背、臀', tip: '四足跪姿，對側的手和腳慢慢伸直，身體不要晃。左右各算一下' },
    '摸腳踝': like('捲腹', '腹斜肌', '上背微微離地，左右輪流用手去摸同側腳踝', { b: { t: 200 } }),
    '帕洛夫推': { a: S({ ua: 150, fa: -12 }), b: { ua: 4, fa: 0 }, props: [FL, { k: 'grip' }], m: '核心（抗旋轉）', tip: '滑輪在身體側面，雙手從胸口往前推直，撐住不要被拉過去。次數填單邊' },
    '繩索伐木': { v: 'f', a: Object.assign({}, FSTAND, { ua: -48, fa: -48, ua2: 236, fa2: 232 }), b: { ua: 118, fa: 122, ua2: 52, fa2: 56 }, props: [FL, { k: 'cable', at: 'hand', to: [96, -10], mirror: false, both: false }, { k: 'grip' }], m: '腹斜肌、核心', tip: '雙手握高位滑輪，轉動上半身斜斜往下拉到另一側。次數填單邊' },
    '單邊農夫走路': like('農夫走路', '腹斜肌、握力', '只有一手提重物，身體保持直立不要歪向一邊'),
    '中空支撐': { a: { x: 50, y: 70, t: 200, th: -16, sh: -16, ua: 196, fa: 194 }, props: [{ k: 'floor', y: 74 }], m: '核心', tip: '平躺，下背貼地，手腳同時微微離地撐住' },
    // 全身
    '波比跳': { a: { x: 42, y: 60, t: -20, th: 157, sh: 157, ua: 95, fa: 92 }, b: { x: 50, y: 32, t: -90, th: 90, sh: 92, ua: -84, fa: -88, ft: 45 }, dur: 2.2, props: [FL], m: '全身、心肺', tip: '趴下做伏地挺身姿勢，收腿站起再往上跳。可以改成不跳、不做伏地挺身' },
    '槓鈴上搏': { pin: ['foot', 54, 70], a: { x: 44, y: 52, t: -40, th: 10, sh: 115, ua: 92, fa: 90 }, b: { t: -88, th: 84, sh: 96, ua: 40, fa: -140 }, dur: 2.2, props: [{ k: 'floor', y: 72 }, { k: 'bb' }], m: '臀、腿、上背、肩', tip: '從地面用腿和臀把槓快速帶到肩膀前方。技術動作，建議先請教練教' },
    '挺舉': { pin: ['foot', 54, 70], a: { x: 44, y: 52, t: -40, th: 10, sh: 115, ua: 92, fa: 90 }, b: { t: -90, th: 90, sh: 90, ua: -88, fa: -90 }, dur: 2.4, props: [{ k: 'floor', y: 72 }, { k: 'bb' }], m: '全身爆發力', tip: '先把槓上搏到肩膀，再用腿帶力推到頭頂。技術動作，建議先請教練教' },
    '推進式': { pin: ['foot', 52, 74], a: S({ t: -68, th: 6, sh: 116, ua: 40, fa: -120 }), b: { t: -90, th: 90, sh: 90, ua: -88, fa: -90 }, props: [FL, { k: 'bb' }], m: '腿、臀、肩、三頭肌', tip: '重量放在肩膀前蹲下，站起來時順勢推到頭頂' },
    '土耳其起立': { a: { x: 40, y: 70, t: 180, th: -45, sh: 60, ua: -90, fa: -90, ua2: 25, fa2: 20, th2: 0, sh2: 0 }, b: { x: 52, y: 40, t: 270, th: 90, sh: 90, th2: 90, sh2: 90, ua2: 90, fa2: 90 }, dur: 4, props: [FL, { k: 'pad', at: 'hand', r: 4 }], m: '核心、肩膀穩定、臀腿', tip: '單手把重量舉在頭頂上方，從躺姿慢慢站起來再躺回去。次數填單邊' },
    // 有氧
    '風扇車': like('飛輪', '心肺、腿、手臂', '手腳一起推拉，越用力阻力越大'),
    '滑雪機': { pin: ['foot', 44, 74], a: S({ t: -80, ua: -58, fa: -66 }), b: { t: -34, th: 62, sh: 104, ua: 112, fa: 122 }, dur: 1.6, props: [FL, { k: 'line', p: [84, -10, 84, 76], c: 'eqb' }, { k: 'cable', at: 'hand', to: [82, -8] }, { k: 'grip' }], m: '心肺、背闊肌、核心', tip: '雙手從上往下拉，同時彎腰屈膝用身體帶力' },
    '踏步機': like('樓梯機', '心肺、臀、腿', '左右腳輪流往下踩，身體挺直不要趴在扶手上'),
    '爬梯機': like('樓梯機', '心肺、全身', '手腳交替往上爬，速度跟著自己調整'),
    '戰繩': { a: S({ t: -72, th: 62, sh: 108, y: 44, ua: 20, fa: -30, ua2: 75, fa2: 30 }), b: { ua: 75, fa: 30, ua2: 20, fa2: -30 }, dur: 0.8, props: [{ k: 'floor', y: 76 }, { k: 'cable', at: 'hand', to: [112, 73] }, { k: 'cable', at: 'hand2', to: [112, 73] }], m: '心肺、肩、核心', tip: '微蹲、核心收緊，雙手輪流快速甩繩' },
    '推雪橇': { a: { x: 38, y: 46, t: -32, th: 30, sh: 116, th2: 128, sh2: 132, ua: 12, fa: -4 }, b: { th: 128, sh: 132, th2: 30, sh2: 116 }, dur: 1.2, props: [{ k: 'floor', y: 74 }, { k: 'line', p: [85, 16, 85, 71], w: 3.5 }, { k: 'line', p: [80, 71.5, 106, 71.5], w: 4 }], m: '腿、臀、心肺', tip: '身體前傾、手臂撐直，一步一步用腿把雪橇往前推' },
  });
  // 這幾個沿用上面剛補的姿勢
  Object.assign(D, {
    '掛片下斜胸推機': like('下斜機械胸推', '下胸、三頭肌', '背貼椅背往前下方推。' + PLATE),
    '抓舉': like('挺舉', '全身爆發力', '寬握，一口氣把槓從地面拉到頭頂。技術動作，建議先請教練教'),
    '牆球': like('推進式', '腿、臀、肩、心肺', '抱球在胸前深蹲，站起時把球往牆上高處拋，接住再蹲', { props: [FL, { k: 'pad', at: 'hand', r: 6 }] }),
    '藥球砸地': { pin: ['foot', 50, 74], a: S({ ua: -80, fa: -95 }), b: { t: -28, th: 48, sh: 112, ua: 60, fa: 70 }, dur: 1.6, props: [FL, { k: 'pad', at: 'hand', r: 5.5 }], m: '核心、背闊肌、心肺', tip: '把球舉過頭，用腹部和背的力量往地上砸' },
  });

  /* 兩段式 IK：給髖部與腳的目標，算大腿/小腿角度（膝蓋朝前） */
  function ik(H, F) {
    const dx = F[0] - H[0], dy = F[1] - H[1];
    const dist = Math.min(Math.hypot(dx, dy), LEN.th + LEN.sh - 0.01);
    const base = Math.atan2(dy, dx) / RAD;
    const ang = Math.acos((LEN.th * LEN.th + dist * dist - LEN.sh * LEN.sh) / (2 * LEN.th * dist)) / RAD;
    const th = base - ang; // 膝蓋往前（逆時針）
    const K = add(H, th, LEN.th);
    const sh = Math.atan2(F[1] - K[1], F[0] - K[0]) / RAD;
    return [th, sh];
  }
  function pedal(p, H, c, rx, ry) {
    const a = 2 * Math.PI * p;
    const F1 = [c[0] + rx * Math.cos(a), c[1] + ry * Math.sin(a)];
    const F2 = [c[0] - rx * Math.cos(a), c[1] - ry * Math.sin(a)];
    const [th, sh] = ik(H, F1), [th2, sh2] = ik(H, F2);
    return { th, sh, th2, sh2, ft: 0, ft2: 0 };
  }

  // 跳繩：繩子控制點跟著時間上下繞
  const _framePts = framePts;
  function framePtsRope(ex, pose) {
    const P = _framePts(ex, pose);
    if (ex.props && ex.props.some((p) => p.k === 'rope')) {
      const tt = pose._p || 0;
      P.rope = P.hip[1] - 10 + 52 * Math.cos(2 * Math.PI * tt);
    }
    return P;
  }
  // 讓 seq 能把進度傳給 rope
  const _frames = frames;
  function framesWrap(ex) {
    if (ex.seq && ex.props && ex.props.some((p) => p.k === 'rope')) {
      const N = 24;
      return { loop: true, list: Array.from({ length: N }, (_, i) => framePtsRope(ex, Object.assign({}, ex.a, ex.seq(i / N), { _p: i / N }))) };
    }
    return _frames(ex);
  }

  const cache = {};
  function svg(name, opt = {}) {
    const ex = D[name];
    if (!ex) return '';
    const key = name + (opt.anim ? '|a' : '|s') + (opt.cls || '');
    if (!cache[key]) {
      const e = Object.assign({}, ex, { a: Object.assign({ v: ex.v }, ex.a) });
      if (ex.v === 'f') e.a.v = 'f';
      cache[key] = renderWith(e, opt);
    }
    return cache[key];
  }
  function renderWith(ex, opt) {
    return renderFrom(ex, opt, framesWrap(ex));
  }
  function renderFrom(ex, opt, fr) {
    const vb = bounds(ex, fr);
    const anim = opt.anim && fr.list.length > 1;
    const dur = ex.dur || (fr.loop ? 1.6 : 2.8);
    const last = fr.loop ? fr.list[Math.floor(fr.list.length / 2)] : fr.list[fr.list.length - 1];
    const draw = ([tag, fn, cls, w], ghost) => {
      if (tag === 'floor') return `<path class="flr" d="M${f1(vb[0])} ${fn}H${f1(vb[0] + vb[2])}"/>`;
      const st = w ? ` style="stroke-width:${w}"` : '';
      if (anim) {
        const seqs = (fr.loop ? fr.list.concat([fr.list[0]]) : fr.list.concat(fr.list.slice(0, -1).reverse())).map(fn);
        const base = seqs[0];
        const an = Object.keys(base).filter((k) => seqs.some((s) => s[k] !== base[k]))
          .map((k) => `<animate attributeName="${k}" dur="${dur}s" repeatCount="indefinite" values="${seqs.map((s) => s[k]).join(';')}"/>`).join('');
        return `<${tag} class="${cls}" ${attrs(base)}${st}>${an}</${tag}>`;
      }
      return `<${tag} class="${cls}" ${attrs(fn(ghost ? fr.list[0] : last))}${st}/>`;
    };
    const body = elements(ex, fr), props = propEls(ex, fr);
    const isStatic = (e) => e[0] === 'floor' || e[1].length === 0;
    const moving = props.under.filter((e) => !isStatic(e)).concat(body, props.over);
    let out = props.under.filter(isStatic).map((e) => draw(e)).join('');
    if (!anim && fr.list.length > 1) out += `<g class="ghost">${moving.map((e) => draw(e, true)).join('')}</g>`;
    out += moving.map((e) => draw(e)).join('');
    return `<svg class="exfig${opt.cls ? ' ' + opt.cls : ''}" viewBox="${vb.map(f1).join(' ')}" aria-hidden="true">${out}</svg>`;
  }

  window.EXFIG = {
    has: (name) => !!D[name],
    svg,
    info: (name) => (D[name] ? { m: D[name].m, tip: D[name].tip } : null),
    names: () => Object.keys(D),
  };
})();
