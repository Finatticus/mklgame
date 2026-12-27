/* Service worker：快取 App 外殼，API 一律走網路 */
const CACHE = 'workout-v2.22.2';
const SHELL = [
  './', './index.html', './css/app.css', './css/v2.css', './css/compact.css', './css/tone.css', './css/chat.css',
  './js/config.js', './js/schema.js', './js/seed.js', './js/data/exercises.js', './js/data/energy.js', './js/data/poses.js', './js/data/foods.js', './js/api.js', './js/charts.js',
  './js/core.js', './js/inbody.js', './js/weight.js', './js/rest.js', './js/training.js', './js/routine.js', './js/food.js', './js/review.js', './js/home.js', './js/assistant.js', './js/main.js',
  './js/kb.js', './js/data/kb/kb-01.js', './js/data/kb/kb-02.js', './js/data/kb/kb-03.js', './js/data/kb/kb-04.js', './js/data/kb/kb-05.js', './js/data/kb/kb-06.js', './js/data/kb/kb-07.js', './js/data/kb/kb-08.js', './js/data/kb/kb-09.js', './js/data/kb/kb-10.js', './js/data/kb/kb-11.js', './js/data/kb/kb-12.js', './js/data/kb/kb-13.js', './js/data/kb/kb-14.js', './js/data/kb/kb-15.js', './js/data/kb/kb-16.js', './js/data/kb/kb-17.js', './js/data/kb/kb-18.js', './js/data/kb/kb-19.js', './js/data/kb/kb-20.js', './js/data/kb/kb-21.js', 
  './manifest.webmanifest', './icons/icon.svg', './icons/apple-touch-icon.png', './icons/icon-192.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(async (keys) => {
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
      // v2.22.1 以前的頁面不會自己更新：換上這版時幫它重新載入一次（正在填表的頁面除外）
      if (!keys.some((k) => /^workout-v2\.(\d|1\d|2[01]|22\.[01])(\.|$)/.test(k))) return;
      const list = await self.clients.matchAll({ type: 'window' });
      list.forEach((c) => {
        const u = new URL(c.url);
        if (/\/(new|e\/|edit|scan)/.test(u.hash)) return;
        u.searchParams.set('v', CACHE.slice(9)); // 網址只差 # 時不會真的重新載入，所以加參數
        c.navigate(u.href).catch(() => {});
      });
    })
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== location.origin) {
    // Google Fonts：快取優先
    if (/fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
      e.respondWith(caches.open(CACHE).then(async (c) => {
        const hit = await c.match(e.request);
        if (hit) return hit;
        const res = await fetch(e.request);
        c.put(e.request, res.clone());
        return res;
      }));
    }
    return;
  }
  // 同源：網路優先，離線時用快取。
  // no-cache = 每次都跟伺服器確認有沒有新版；GitHub Pages 會讓檔案在手機暫存 10 分鐘，不確認就會一直拿到舊檔
  e.respondWith(
    fetch(e.request, e.request.cache === 'no-store' ? {} : { cache: 'no-cache' }).then((res) => {
      if (res.ok && e.request.cache !== 'no-store') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      // 交給頁面的檔案也標成要確認，否則重新載入時瀏覽器會直接用記憶體裡的舊檔、不經過這裡
      const headers = new Headers(res.headers);
      headers.set('Cache-Control', 'no-cache');
      return res.ok && !res.redirected ? new Response(res.body, { status: res.status, statusText: res.statusText, headers }) : res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});

/* 用餐提醒推播：後端只在「這餐還沒記錄」時送出（無內容），這裡依台灣時間決定是哪一餐 */
self.addEventListener('push', (e) => {
  const now = new Date();
  const h = +new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Taipei' }).format(now);
  const wd = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Asia/Taipei' }).format(now);
  // 週日 20 點後的推播 = 每週回顧
  if (wd === 'Sun' && h >= 20) {
    e.waitUntil(self.registration.showNotification('本週回顧出爐了', {
      body: '體重變化、訓練次數、蛋白質達標天數，一頁看完，還能存成圖片。',
      icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'weekly-review',
      data: { url: './#/review' },
    }));
    return;
  }
  const meal = h < 11 ? '早餐' : h < 16 ? '午餐' : '晚餐';
  e.waitUntil(self.registration.showNotification(`記得記錄${meal}`, {
    body: `今天的${meal}還沒記錄，點這裡快速新增。`,
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: 'meal-' + meal,
    data: { url: './#/food/new?meal=' + encodeURIComponent(meal) },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './#/food', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});
