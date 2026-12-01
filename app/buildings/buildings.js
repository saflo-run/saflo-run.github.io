/* 실제에 가까운 3D 건물
 * index.html: <script src="buildings/config.js"></script><script src="buildings/buildings.js"></script>
 *             + 지도 load 끝에 window.Buildings?.init(map)   (없어도 앱 동작: 원래 회색 건물 그대로)
 *
 * 하는 일
 *  1. 배경지도(liberty)의 단색 회색 건물을 끄고
 *  2. 실제 높이·바닥 모양(OSM)으로 건물을 다시 세움: 벽(높이 구간별 색) + 지붕(다른 색, 난간 두께) + 바닥 그림자
 *  3. 멀리서는 숨기고, 가까이 갈수록 실제 높이로 자라나게 (지도가 장난감처럼 울퉁불퉁해 보이지 않게)
 *  4. 해 방향 조명, 지형 과장 줄이기 (1.3 → 1.0)
 *  5. 낮/밤(안심모드) 테마를 따라 색이 바뀜
 *  6. 가까이 가면 detail3d.js 가 실제 건물에 가까운 모양(창문·지붕·옥탑)으로 바꿔 그림
 * 색·높이 설정은 config.js 에 있어요.
 */
window.Buildings = (() => {
  const TILES = "https://tiles.openfreemap.org/planet";
  const SRC = "sf-bldg";                 // 이름이 sf- 로 시작해야 앱의 낮/밤 바꾸기가 이 층 색을 덮어쓰지 않음
  const IDS = { shadow: "sf-bldg-shadow", walls: "sf-bldg-walls", roof: "sf-bldg-roof" };
  const C = () => window.BUILDINGS_CONFIG || {};

  let MAP = null, srcId = SRC, theme = "day", hidden = [];

  /* ---------- 식(expression) 도우미 ---------- */
  const H = ["coalesce", ["get", "render_height"], 6];
  const MIN = ["coalesce", ["get", "render_min_height"], 0];
  // 건물 아이디로 4가지 색 중 하나. (타일 아이디는 OSM 번호 × 10 이라 10으로 나눈 뒤 고름)
  // 참고: 줌 14 타일에서는 붙어 있는 작은 집들이 한 덩어리로 합쳐져 있어서, 한 블록이 같은 색이 될 수 있어요.
  const pick = (list) => ["match", ["%", ["floor", ["/", ["coalesce", ["to-number", ["id"]], 0], 10]], 4],
    0, list[0], 1, list[1], 2, list[2], list[3]];
  // 줌에 따라 자라나는 높이: fadeFrom 에서 0 → fullAt 에서 실제 높이
  // 상세 3D 모델(detail3d.js)이 대신 그리는 건물은 높이 0 (feature-state d = true)
  const DET = ["boolean", ["feature-state", "d"], false];
  const grow = (v) => ["interpolate", ["linear"], ["zoom"], C().fadeFrom, 0, C().fullAt, ["case", DET, 0, v]];
  const fade = (to) => ["interpolate", ["linear"], ["zoom"], C().fadeFrom, 0, C().fullAt, to];

  function wallColor(T) {
    const byHeight = ["case", [">", H, C().high], pick(T.wallHigh), [">", H, C().low], pick(T.wallMid), pick(T.wallLow)];
    if (!C().useOsmColour || theme === "night") return byHeight;            // 밤에는 원래 색 대신 어두운 톤으로 통일
    return ["case", ["has", "colour"], ["to-color", ["get", "colour"], byHeight], byHeight];
  }
  const roofColor = (T) => ["case", [">", H, C().low], pick(T.roofHigh), pick(T.roofLow)];
  const roofTop = () => ["+", H, ["case", [">", H, C().high], C().roof.high, [">", H, C().low], C().roof.mid, C().roof.low]];
  const SHOW = ["!=", ["get", "hide_3d"], true];                             // 지붕만 있는 구조물(주유소 캐노피 등) 제외

  /* ---------- 층 만들기 ---------- */
  function addLayers(map) {
    const T = C().themes[theme];
    const before = (map.getStyle().layers.find((l) => l.type === "symbol") || {}).id;   // 글자·아이콘보다 아래에
    const base = { source: srcId, "source-layer": "building", minzoom: C().fadeFrom };
    map.addLayer({ ...base, id: IDS.shadow, type: "fill", filter: SHOW,
      paint: { "fill-color": T.shadow, "fill-opacity": fade(C().shadow.opacity),
               "fill-translate": C().shadow.offset, "fill-translate-anchor": "map", "fill-antialias": false } }, before);
    map.addLayer({ ...base, id: IDS.walls, type: "fill-extrusion", filter: SHOW,
      paint: { "fill-extrusion-color": wallColor(T), "fill-extrusion-height": grow(H), "fill-extrusion-base": grow(MIN),
               "fill-extrusion-opacity": fade(0.96), "fill-extrusion-vertical-gradient": true } }, before);
    map.addLayer({ ...base, id: IDS.roof, type: "fill-extrusion", filter: SHOW,
      paint: { "fill-extrusion-color": roofColor(T), "fill-extrusion-height": grow(roofTop()), "fill-extrusion-base": grow(H),
               "fill-extrusion-opacity": fade(0.96), "fill-extrusion-vertical-gradient": false } }, before);
  }

  function applyColors() {
    const map = MAP; if (!map || !map.getLayer(IDS.walls)) return;
    const T = C().themes[theme];
    map.setPaintProperty(IDS.walls, "fill-extrusion-color", wallColor(T));
    map.setPaintProperty(IDS.roof, "fill-extrusion-color", roofColor(T));
    map.setPaintProperty(IDS.shadow, "fill-color", T.shadow);
    try { map.setLight({ anchor: "map", ...T.light }); } catch (e) {}
  }

  /* ---------- 시작 ---------- */
  function init(map) {
    if (!map || MAP) return;
    MAP = map;
    try { if (localStorage.getItem("runnavi-safety") === "1") theme = "night"; } catch (e) {}

    // 배경지도의 원래 회색 건물 끄기
    for (const l of map.getStyle().layers) {
      if (l.type === "fill-extrusion" && !String(l.id).startsWith("sf-")) {
        map.setLayoutProperty(l.id, "visibility", "none"); hidden.push(l.id);
      }
    }
    // 타일: 랜드마크가 이미 같은 타일을 불러왔으면 같이 씀 (두 번 받지 않게)
    if (map.getSource("sf-lm-omt")) srcId = "sf-lm-omt";
    else if (!map.getSource(SRC)) map.addSource(SRC, { type: "vector", url: TILES });

    try { addLayers(map); } catch (e) { console.warn("건물 층을 만들지 못해 원래 건물로 돌려요", e); restore(); return; }
    applyColors();

    // 가까이서 보는 상세 3D 모델 (detail3d.js 가 있으면)
    try { window.BuildingDetail?.init(map, { srcId, theme }); } catch (e) { console.warn("상세 3D 건물", e); }

    // 지형 과장 줄이기
    try { const t = map.getTerrain?.(); if (t) map.setTerrain({ ...t, exaggeration: C().terrainExaggeration ?? 1 }); } catch (e) {}

    // 앱의 낮/밤 바꾸기에 같이 따라가기
    if (!window.runnaviTheme?.__bldg) {
      const orig = window.runnaviTheme;
      window.runnaviTheme = Object.assign((name) => { orig?.(name); setTheme(name); }, { __bldg: true });
    }
  }

  function setTheme(name) {
    if (!C().themes?.[name] || name === theme) return;
    theme = name; applyColors();
    window.BuildingDetail?.setTheme(name);
  }

  /* 원래 건물로 되돌리기 (문제가 생겼을 때 · 비교해 볼 때: 콘솔에서 Buildings.restore()) */
  function restore() {
    const map = MAP; if (!map) return;
    window.BuildingDetail?.setEnabled(false);
    for (const id of Object.values(IDS)) if (map.getLayer(id)) map.removeLayer(id);
    for (const id of hidden) map.setLayoutProperty(id, "visibility", "visible");
    hidden = [];
    MAP = null;
  }

  function setVisible(on) {
    if (!MAP) return;
    for (const id of Object.values(IDS)) if (MAP.getLayer(id)) MAP.setLayoutProperty(id, "visibility", on ? "visible" : "none");
  }

  return { init, setTheme, setVisible, restore };
})();
