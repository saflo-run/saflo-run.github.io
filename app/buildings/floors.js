/* 실제 층수·용도 데이터 (국토교통부 GIS건물통합정보, 브이월드 2D데이터 API)
 * 상세 3D 모델(detail3d.js)이 이 데이터로 건물 높이와 종류를 정해요.
 *   BuildingFloors.ensure(경도, 위도, 반경m)  → 그 주변 데이터를 받아옴 (Promise, 받은 칸 수)
 *   BuildingFloors.match(경도, 위도)          → 그 위치 건물의 { floors, under, height, use, name } 또는 null
 * 설정: config.js 의 vworld (인증키·도메인·칸 크기)
 *
 * - 지도를 약 400m 칸으로 나눠서, 필요한 칸만 받아오고 한 번 받은 칸은 기억해요 (앱을 다시 열면 다시 받음).
 * - 브라우저에서 바로 부를 수 없어서(CORS) JSONP 방식(스크립트로 불러오기)을 써요.
 * - 인증키는 브이월드에 등록한 사이트 주소(saflo-run.github.io)에서만 동작해요.
 */
window.BuildingFloors = (() => {
  const API = "https://api.vworld.kr/req/data";
  const V = () => (window.BUILDINGS_CONFIG || {}).vworld || {};
  const CELL = () => V().cell || 0.004;              // 칸 크기 (도). 0.004° ≈ 서울에서 가로 350m · 세로 440m
  const cells = new Map();                          // "x:y" → { state: "loading"|"done"|"error", items: [...] }
  const bins = new Map();                           // 빠른 찾기용 50m 격자: "bx:by" → [item]
  const BIN = 0.0005;
  let active = 0; const queue = [];

  /* ---------- JSONP ---------- */
  let seq = 0;
  function jsonp(url, ms = 15000) {
    return new Promise((resolve, reject) => {
      const cb = "__vwFloors" + (++seq) + "_" + Date.now().toString(36);
      const s = document.createElement("script");
      const done = (fn, v) => { clearTimeout(t); try { delete window[cb]; } catch (e) { window[cb] = undefined; } s.remove(); fn(v); };
      const t = setTimeout(() => done(reject, new Error("timeout")), ms);
      window[cb] = (d) => done(resolve, d);
      s.onerror = () => done(reject, new Error("load error"));
      s.src = url + "&callback=" + cb;
      document.head.appendChild(s);
    });
  }
  // 동시에 3개까지만 요청 (휴대폰·서버 부담 줄이기)
  function limited(fn) {
    return new Promise((res, rej) => {
      const run = () => { active++; fn().then(res, rej).finally(() => { active--; queue.shift()?.(); }); };
      active < 3 ? run() : queue.push(run);
    });
  }

  /* ---------- 한 칸 받기 ---------- */
  function url(box, page) {
    const v = V();
    const q = new URLSearchParams({
      service: "data", version: "2.0", request: "GetFeature", format: "json", crs: "EPSG:4326",
      key: v.key, domain: v.domain || location.origin + "/",
      data: "LT_C_BLDGINFO", geomFilter: `BOX(${box.join(",")})`,
      size: "1000", page: String(page), geometry: "true", attribute: "true",
      columns: "grnd_flr,ugrnd_flr,usability,height,bld_nm,ag_geom",
    });
    return API + "?" + q.toString();
  }
  function addItem(f) {
    const p = f.properties || {}, g = f.geometry;
    const poly = g?.type === "MultiPolygon" ? g.coordinates[0] : g?.type === "Polygon" ? g.coordinates : null;
    if (!poly) return;
    const ring = poly[0];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of ring) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const item = {
      ring, x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2,
      floors: parseInt(p.grnd_flr, 10) || 0, under: parseInt(p.ugrnd_flr, 10) || 0,
      height: parseFloat(p.height) || 0, use: p.usability || "", name: p.bld_nm || "",
    };
    for (let bx = Math.floor(x0 / BIN); bx <= Math.floor(x1 / BIN); bx++)
      for (let by = Math.floor(y0 / BIN); by <= Math.floor(y1 / BIN); by++) {
        const k = bx + ":" + by; (bins.get(k) || bins.set(k, []).get(k)).push(item);
      }
  }
  async function loadCell(cx, cy) {
    const k = cx + ":" + cy; if (cells.has(k)) return cells.get(k).p;
    const c = CELL(), box = [cx * c, cy * c, (cx + 1) * c, (cy + 1) * c];
    const entry = { state: "loading" };
    entry.p = (async () => {
      let page = 1, pages = 1, n = 0;
      do {
        const d = await limited(() => jsonp(url(box, page)));
        const r = d?.response;
        if (!r || r.status === "ERROR") throw new Error(r?.error?.text || "응답 오류");
        if (r.status === "NOT_FOUND") break;
        for (const f of r.result?.featureCollection?.features || []) { addItem(f); n++; }
        pages = parseInt(r.page?.total, 10) || 1;
        page++;
      } while (page <= pages && page <= 10);
      entry.state = "done"; entry.n = n;
      return n;
    })().catch((e) => { entry.state = "error"; cells.delete(k); console.warn("건물 층수 데이터를 못 받았어요", e.message); return 0; });
    cells.set(k, entry);
    return entry.p;
  }

  /* ---------- 공개 함수 ---------- */
  // 주변 칸을 가운데부터 받아옴. 다 받으면 새로 받은 건물 수를 돌려줌
  async function ensure(lng, lat, radiusM = 800) {
    if (!V().key || V().enabled === false) return 0;
    const c = CELL(), dLat = radiusM / 111000, dLng = radiusM / (111000 * Math.cos((lat * Math.PI) / 180));
    const x0 = Math.floor((lng - dLng) / c), x1 = Math.floor((lng + dLng) / c), y0 = Math.floor((lat - dLat) / c), y1 = Math.floor((lat + dLat) / c);
    const want = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (!cells.has(x + ":" + y)) want.push([x, y, Math.hypot((x + 0.5) * c - lng, (y + 0.5) * c - lat)]);
    want.sort((a, b) => a[2] - b[2]);
    const got = await Promise.all(want.map(([x, y]) => loadCell(x, y)));
    return got.reduce((s, n) => s + n, 0);
  }
  const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  // 그 위치를 품은 건물 (없으면 6m 안의 가장 가까운 건물)
  function match(lng, lat) {
    const list = bins.get(Math.floor(lng / BIN) + ":" + Math.floor(lat / BIN));
    if (!list) return null;
    let best = null, bd = Infinity;
    for (const it of list) {
      if (lng < it.x0 || lng > it.x1 || lat < it.y0 || lat > it.y1) {
        const d = Math.hypot((lng - it.cx) * 88000, (lat - it.cy) * 111000); if (d < 6 && d < bd) { bd = d; best = it; } continue;
      }
      if (inside(lng, lat, it.ring)) return it;
      const d = Math.hypot((lng - it.cx) * 88000, (lat - it.cy) * 111000); if (d < bd) { bd = d; best = it; }
    }
    return bd < 6 ? best : null;
  }
  const ready = () => [...cells.values()].some((c) => c.state === "done");
  return { ensure, match, ready, _cells: cells };
})();
