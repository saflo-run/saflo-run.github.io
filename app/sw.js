// 앱 화면은 항상 최신 버전을 먼저 받고(인터넷이 없으면 저장본),
// 러닝 데이터는 저장본을 바로 보여주면서 뒤에서 새 버전으로 갱신
const CACHE = "running-navi-v49";   // 새 캐릭터 상점 (비둘기·참새 등 15종)
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;   // 배경지도 등 외부는 그대로
  // 화면·코드(html, js, css)는 항상 최신을 먼저 받음 → 깃허브에 올리면 다음에 열 때 바로 반영됨
  const isPage = e.request.mode === "navigate" || /(\.html|\.js|\.css|\/)$/.test(url.pathname);
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(e.request);
    // 화면·코드는 매번 서버에 "바뀌었나요?" 확인 (GitHub Pages 의 10분 캐시 때문에 새 파일과 옛 파일이 섞이지 않게)
    const fresh = fetch(e.request, { cache: isPage ? "no-cache" : "default" }).then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; });
    if (isPage) return fresh.catch(() => cached);           // 화면·코드: 최신 우선 (인터넷 없으면 저장본)
    return cached || fresh.catch(() => cached);             // 데이터: 저장본 우선
  }));
});
// 워치·휴대폰에서 화장실 알림을 누르면 앱 화면으로 돌아감
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    const c = list.find((w) => w.url.includes("/app/") && !w.url.includes("/watch/"));
    return c ? c.focus() : self.clients.openWindow(e.notification.data?.url || "./");
  }));
});
