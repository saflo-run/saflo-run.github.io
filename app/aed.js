/* 자동심장충격기(AED) 위치 (담당: 공공데이터 / 러닝 중 심정지 대비)
 *   - 데이터: data/aed_<번호>.json + data/aed_index.json (국립중앙의료원 전국 자동심장충격기 정보 조회 서비스, 2026-12 기준)
 *     각 항목 [설치장소, 경도, 위도, 설치기관, 요일별시간]  요일별시간: 월~일·공휴일 8칸 "0900-1800"을 '|'로, 매일 같으면 한 칸
 *     구급차·차량에 실린 AED는 위치가 고정이 아니라 뺐음
 *   - aed_index.json 의 시도별 범위를 보고, 지금 화면에 걸친 시도 파일만 불러옴 (줌 13 이상)
 *   - 누르면 설치 위치 · 기관 · 오늘 이용 시간 · 지금 이용 가능한지
 *   - 홈 화면 시설 칩(❤️ AED)으로 켜고 끔 → poi_filter.js 가 'aed' 층을 보이기/숨기기
 * index.html 은 init(map) 만 부른다   (이 파일이 없어도 앱은 그대로 동작)
 */
window.AedLayer = (() => {
  const BASE = "data/";
  const MIN_ZOOM = 13;
  const S = { map: null, index: null, loaded: new Map(), pending: new Set() };
  const DAY = ["일", "월", "화", "수", "목", "금", "토"];

  function icon(map) {
    const size = 28, pr = 2, c = document.createElement("canvas");
    c.width = c.height = size * pr;
    const g = c.getContext("2d"); g.scale(pr, pr);
    g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 2.5, 0, Math.PI * 2);
    g.fillStyle = "#17191c"; g.fill(); g.lineWidth = 2.5; g.strokeStyle = "#ff4d5e"; g.stroke();
    g.font = `bold ${Math.round(size * .3)}px sans-serif`; g.fillStyle = "#ff4d5e";
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("AED", size / 2, size / 2 + .5);
    map.addImage("poi-aed", g.getImageData(0, 0, c.width, c.height), { pixelRatio: pr });
  }

  function features() {
    const out = [];
    for (const pts of S.loaded.values())
      for (const [p, x, y, o, h] of pts)
        out.push({ type: "Feature", properties: { p, o, h }, geometry: { type: "Point", coordinates: [x, y] } });
    return { type: "FeatureCollection", features: out };
  }

  async function loadVisible() {
    const map = S.map;
    if (!S.index || map.getZoom() < MIN_ZOOM) return;
    const b = map.getBounds();
    const todo = Object.entries(S.index).filter(([c, [x0, y0, x1, y1]]) =>
      !(x1 < b.getWest() || x0 > b.getEast() || y1 < b.getSouth() || y0 > b.getNorth()))
      .map(([c]) => c).filter((c) => !S.loaded.has(c) && !S.pending.has(c));
    if (!todo.length) return;
    todo.forEach((c) => S.pending.add(c));
    await Promise.all(todo.map(async (c) => {
      try { const r = await fetch(`${BASE}aed_${c}.json`); if (r.ok) S.loaded.set(c, await r.json()); } catch (e) { /* 다음 이동 때 다시 */ }
      S.pending.delete(c);
    }));
    map.getSource("aed")?.setData(features());
  }

  // 오늘 이용 시간 "0900-1800" (없으면 "")
  function todayHours(h, d = new Date()) {
    const all = String(h || "").split("|");
    if (all.length === 1) return all[0];
    return all[(d.getDay() + 6) % 7] || "";           // 월=0 … 일=6
  }
  function openNow(hr, d = new Date()) {
    if (!/^\d{4}-\d{4}$/.test(hr)) return null;
    const [s, e] = hr.split("-").map(Number), now = d.getHours() * 100 + d.getMinutes();
    return e <= s ? (now >= s || now < e) : (now >= s && now < e);   // 밤을 넘기는 시간도 처리
  }
  const fmt = (hr) => hr === "0000-2400" ? "24시간" : hr.replace(/(\d\d)(\d\d)-(\d\d)(\d\d)/, "$1:$2~$3:$4");

  function popup(p) {
    const d = new Date(), hr = todayHours(p.h, d), on = openNow(hr, d);
    const box = document.createElement("div");
    box.innerHTML = `<b style="color:#ff4d5e">❤️ 자동심장충격기(AED)</b><br><b class="p"></b>
      <div style="margin-top:6px;font-size:12px;line-height:1.6"><span class="o" style="color:#9aa1a8"></span><br><span class="h"></span></div>`;
    box.querySelector(".p").textContent = p.p || "설치 위치 정보 없음";
    box.querySelector(".o").textContent = p.o || "";
    box.querySelector(".h").textContent = hr
      ? `오늘(${DAY[d.getDay()]}) ${fmt(hr)} · ${on ? "지금 이용 가능" : "지금은 이용 시간 아님"}`
      : "이용 시간 정보 없음";
    return box;
  }

  async function init(map) {
    S.map = map;
    try { const r = await fetch(BASE + "aed_index.json"); if (!r.ok) return; S.index = await r.json(); } catch (e) { return; }
    icon(map);
    map.addSource("aed", { type: "geojson", data: features() });
    const hidden = window.PoiFilter?.hidden?.() || [];
    map.addLayer({ id: "aed", type: "symbol", source: "aed", minzoom: MIN_ZOOM,
      layout: { "icon-image": "poi-aed", "icon-allow-overlap": true, "visibility": hidden.includes("aed") ? "none" : "visible",
        "icon-size": ["interpolate", ["linear"], ["zoom"], 13, .6, 17, .95] } }, map.getLayer("poi-other") ? "poi-other" : undefined);
    map.on("click", "aed", (e) => {
      new maplibregl.Popup({ closeButton: false, offset: 14 }).setLngLat(e.features[0].geometry.coordinates)
        .setDOMContent(popup(e.features[0].properties)).addTo(map);
    });
    map.on("mouseenter", "aed", () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", "aed", () => { map.getCanvas().style.cursor = ""; });
    map.on("moveend", loadVisible);
    loadVisible();
  }

  return { init, todayHours, openNow };
})();
