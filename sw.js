/* 앱 화면을 기기에 넣어 두어 인터넷 없이도 열리게 한다. 버전마다 새 상자에 다 받은 뒤에만 바꾼다.
   책 그림과 기록은 여기가 아니라 js/home.js가 IndexedDB에 둔다. */
const V = '27.01.01-2929f', FILES = ["./","app.css","data/calc.js","data/cards-1.js","data/cards-2.js","data/cards-3.js","data/figs.js","data/gen.js","data/plan.js","data/terms.js","home.css","icon-180.png","icon-192.png","icon-512.png","icon-mask.png","js/calc.js","js/core.js","js/home.js","js/main.js","js/more.js","js/pen.js","js/setup.js","js/solve.js","js/theory.js","js/today.js","manifest.webmanifest","vendor/claude.js","vendor/fonts/KaTeX_AMS-Regular.woff2","vendor/fonts/KaTeX_Caligraphic-Bold.woff2","vendor/fonts/KaTeX_Caligraphic-Regular.woff2","vendor/fonts/KaTeX_Fraktur-Bold.woff2","vendor/fonts/KaTeX_Fraktur-Regular.woff2","vendor/fonts/KaTeX_Main-Bold.woff2","vendor/fonts/KaTeX_Main-BoldItalic.woff2","vendor/fonts/KaTeX_Main-Italic.woff2","vendor/fonts/KaTeX_Main-Regular.woff2","vendor/fonts/KaTeX_Math-BoldItalic.woff2","vendor/fonts/KaTeX_Math-Italic.woff2","vendor/fonts/KaTeX_SansSerif-Bold.woff2","vendor/fonts/KaTeX_SansSerif-Italic.woff2","vendor/fonts/KaTeX_SansSerif-Regular.woff2","vendor/fonts/KaTeX_Script-Regular.woff2","vendor/fonts/KaTeX_Size1-Regular.woff2","vendor/fonts/KaTeX_Size2-Regular.woff2","vendor/fonts/KaTeX_Size3-Regular.woff2","vendor/fonts/KaTeX_Size4-Regular.woff2","vendor/fonts/KaTeX_Typewriter-Regular.woff2","vendor/katex.min.css","vendor/katex.min.js"];
const BOX = 'kse-' + V, FONTS = 'kse-fonts';

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(BOX);
  try { await Promise.all(FILES.map(async f => { const r = await fetch(`${f}?v=${V}`, { cache: 'reload' }); if (!r.ok) throw new Error(f); await c.put(f, r); })); }
  catch (e) { await caches.delete(BOX); throw e; }             // 덜 받은 상자는 버리고 옛 버전을 그대로 쓴다
  await self.skipWaiting();
})()));

/* 같은 주소에 있는 다른 앱의 상자는 건드리지 않는다 */
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('kse-') && k !== BOX && k !== FONTS) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.href.startsWith(self.registration.scope)) e.respondWith(kept(BOX, r.mode === 'navigate' ? './' : u.origin + u.pathname, r));
  else if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') e.respondWith(kept(FONTS, r.url, new Request(r.url, { mode: 'cors', credentials: 'omit' })));
});

/* 상자에 있으면 그것을, 없으면(다른 앱이 상자를 비웠을 때도) 인터넷에서 받아 다시 넣는다 */
async function kept(box, key, r) {
  const c = await caches.open(box), hit = await c.match(key); if (hit) return hit;
  const got = await fetch(r); if (got.ok) c.put(key, got.clone()).catch(() => {}); return got;
}
