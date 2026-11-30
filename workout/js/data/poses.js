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
