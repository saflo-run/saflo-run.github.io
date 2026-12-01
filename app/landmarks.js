/* 랜드마크 라벨 (위치 파악용) — 3D 건물 사이에서도 지금 어디쯤인지 알 수 있게
 * index.html: <script src="landmarks.js"></script> + 지도 load 끝에 LandmarkLayer.init(map)  (없어도 앱 동작)
 *
 * 10종류: 필수 6 (역 · 강/하천 · 다리 · 공원 · 큰 병원 · 대학교/시청·구청) + 선택 4 (경기장 · 명소/박물관 · 산 · 백화점/쇼핑몰)
 * 데이터: 배경지도와 같은 OpenFreeMap(OpenStreetMap) 타일 + 다리 위치 파일(../safety/bridges.geojson, OSM)
 * 모양: 종류별 색 동그라미 배지(흰 그림) + 은은한 색 글씨. 덜 중요한 곳은 아이콘만 먼저, 이름은 확대하면. 낮/밤 테마가 바뀌어도 그대로 (소스 이름을 sf- 로 시작해 테마 변경에서 제외됨)
 */
window.LandmarkLayer = (() => {
  const TILES = "https://tiles.openfreemap.org/planet";
  const BRIDGES = "../safety/bridges.geojson";
  const FONT = ["Noto Sans Bold"];
  const NAME = ["coalesce", ["get", "name:ko"], ["get", "name"]];
  const has = (word) => ["in", word, ["coalesce", ["get", "name"], ""]];
  const any = (...words) => ["any", ...words.map(has)];

  // 아이콘: [색, 흰 그림(SVG path, 24칸 기준)] — 이모지 대신 작고 단정한 동그라미 배지
  const ICONS = {
    station:  ["#3b82f6", "M8 4h8a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3l1.5 2.5h-2L14 17h-4l-1.5 2.5h-2L8 17a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zm-1 4v3h10V8zm1.5 5.2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm7 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"],
    river:    ["#38bdf8", "M3 10c2 0 2-1.6 4.5-1.6S10 10 12 10s2.5-1.6 4.5-1.6S19 10 21 10v2.4c-2 0-2-1.6-4.5-1.6S14 12.4 12 12.4s-2.5-1.6-4.5-1.6S5 12.4 3 12.4zm0 4.6c2 0 2-1.6 4.5-1.6S10 15 12 15s2.5-1.6 4.5-1.6S19 15 21 15v2.4c-2 0-2-1.6-4.5-1.6S14 17.4 12 17.4s-2.5-1.6-4.5-1.6S5 17.4 3 17.4z"],
    bridge:   ["#94a3b8", "M2 15h2v-2.2A8 8 0 0 1 12 6a8 8 0 0 1 8 6.8V15h2v2H2zm4 0h12v-1.6a6 6 0 0 0-12 0z"],
    park:     ["#22c55e", "M12 3a5 5 0 0 1 4.9 6A4 4 0 0 1 15 16.5h-2V21h-2v-4.5H9A4 4 0 0 1 7.1 9 5 5 0 0 1 12 3z"],
    hospital: ["#ef4444", "M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"],
    college:  ["#a855f7", "M12 4l10 5-10 5-8-4v5H2V9zm-5 8.2l5 2.5 5-2.5V16c0 1.7-2.2 3-5 3s-5-1.3-5-3z"],
    townhall: ["#eab308", "M12 3l9 4.5V9H3V7.5zM5 10.5h2.2v6H5zm5.9 0h2.2v6h-2.2zm5.9 0H19v6h-2.2zM3 18h18v2.5H3z"],
    stadium:  ["#f97316", "M12 6c5 0 9 2.2 9 5v2c0 2.8-4 5-9 5s-9-2.2-9-5v-2c0-2.8 4-5 9-5zm0 2.2c-3.9 0-6.8 1.5-6.8 2.8s2.9 2.8 6.8 2.8 6.8-1.5 6.8-2.8-2.9-2.8-6.8-2.8z"],
    sight:    ["#ec4899", "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"],
    peak:     ["#84cc16", "M9.5 6l4 6.5 1.8-2.6L21 19H3z"],
    mall:     ["#f59e0b", "M7 8V7a5 5 0 0 1 10 0v1h3l-1 12H5L4 8zm2 0h6V7a3 3 0 0 0-6 0z"],
  };
  // 이름 글자 색: 흰색 대신 종류 색을 살짝 섞은 밝은 색 (덜 번쩍이게)
  const TEXT = { station: "#dbe8ff", river: "#bfe9ff", bridge: "#d5dce5", park: "#c9f0d2", hospital: "#ffd1d1",
                 college: "#ead6ff", townhall: "#fbefc0", stadium: "#ffdcc2", sight: "#ffd2e8", peak: "#e0f5bd", mall: "#ffe6b8" };
  // 덜 중요한 것은 아이콘만 먼저, 이름은 더 확대했을 때 (도심에서 글자가 빽빽해지지 않게)
  const TEXT_FROM = { park: 16, hospital: 15.5, college: 15.5, mall: 16.5, sight: 16.5, stadium: 15.5, bridge: 15, peak: 13, townhall: 14 };

  // 겹칠 때 아래쪽(먼저 넣는 것)일수록 덜 중요 → 중요도가 낮은 것부터 넣음
  const LAYERS = [
    { id: "mall", min: 15, src: "omt", sl: "poi",
      filter: ["all", ["has", "name"], ["any", ["==", ["get", "subclass"], "department_store"],
                      ["all", ["==", ["get", "subclass"], "mall"], any("백화점", "아울렛", "쇼핑", "몰")]]] },
    { id: "peak", min: 12, src: "omt", sl: "mountain_peak", filter: ["has", "name"] },
    // 명소: 궁·성(castle)은 중간 줌부터, 박물관·기념물 등은 많이 확대했을 때만 (도심에서 너무 빽빽해지지 않게)
    { id: "sight", min: 14, src: "omt", sl: "poi",
      filter: ["all", ["has", "name"], ["any", ["==", ["get", "class"], "castle"],
                      ["all", [">=", ["zoom"], 16], ["in", ["get", "class"], ["literal", ["attraction", "museum", "monument"]]]]]] },
    { id: "stadium", min: 14, src: "omt", sl: "poi",
      filter: ["all", ["has", "name"], ["any", ["==", ["get", "class"], "stadium"],
                                             ["in", ["get", "subclass"], ["literal", ["stadium", "sports_centre"]]]],
                      any("경기장", "운동장", "체육관", "체육센터", "스타디움", "야구장", "축구장", "돔", "체육공원")] },
    { id: "townhall", min: 13, src: "omt", sl: "poi",
      filter: ["all", ["in", ["get", "class"], ["literal", ["town_hall", "office"]]],
                      any("시청", "구청", "군청", "도청"), ["!", any("주민센터", "민원", "별관", "보건", "청사")]] },
    { id: "college", min: 14, src: "omt", sl: "poi",
      // 대학 본체만: '○○대학교'·'○○대학교 ○○캠퍼스'. 건물(○○관)·조형물·동아리·부속학교는 제외
      filter: ["all", ["==", ["get", "class"], "college"], ["==", ["get", "subclass"], "university"], any("대학교", "캠퍼스"),
                      ["!", any("부속", "조형물", "OB", "동아리", "학회", "기숙사", "주차장")],
                      ["!=", ["slice", ["get", "name"], ["-", ["length", ["get", "name"]], 1]], "관"]] },
    { id: "hospital", min: 14, src: "omt", sl: "poi",
      filter: ["all", ["==", ["get", "class"], "hospital"], any("병원", "의료원"),
                      ["!", any("성형", "한방", "한의", "요양", "치과", "동물", "피부", "의원")]] },
    { id: "park", min: 14, src: "omt", sl: "poi",
      filter: ["all", ["==", ["get", "class"], "park"], ["has", "name"], ["!", any("어린이공원", "소공원", "쌈지", "놀이터")]] },
    { id: "river", min: 11, src: "omt", sl: "waterway", line: true,
      filter: ["all", ["has", "name"], ["any", ["in", ["get", "class"], ["literal", ["river", "canal"]]],
                                             ["all", [">=", ["zoom"], 14], ["==", ["get", "class"], "stream"]]]] },
    { id: "bridge", min: 12, src: "bridges",
      filter: ["any", ["==", ["get", "major"], true], [">=", ["zoom"], 15]] },
    { id: "station", min: 13, src: "omt", sl: "poi",
      filter: ["all", ["has", "name"], ["in", ["get", "class"], ["literal", ["railway", "rail"]]],
                      ["in", ["get", "subclass"], ["literal", ["subway", "station", "halt", "train_station"]]]],
      // '노량진' → '노량진역' (이름에 '역'이 없으면 붙임)
      text: ["case", ["in", "역", NAME], NAME, ["concat", NAME, "역"]] },
  ];

  function addIcons(map) {
    for (const [k, [color, d]] of Object.entries(ICONS)) {
      const size = 20, pr = 2, c = document.createElement("canvas");
      c.width = c.height = (size + 4) * pr;
      const g = c.getContext("2d"); g.scale(pr, pr); g.translate(2, 2);
      g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 3; g.shadowOffsetY = 1;          // 지도 위에 살짝 떠 보이게
      g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); g.fillStyle = color; g.fill();
      g.shadowColor = "transparent";
      g.lineWidth = 1.5; g.strokeStyle = "rgba(255,255,255,.9)"; g.stroke();
      g.save(); const sc = 12 / 24; g.translate(size / 2 - 6, size / 2 - 6); g.scale(sc, sc);
      g.fillStyle = "#fff"; g.fill(new Path2D(d), "evenodd"); g.restore();
      if (!map.hasImage(`lm-${k}`)) map.addImage(`lm-${k}`, g.getImageData(0, 0, c.width, c.height), { pixelRatio: pr });
    }
  }

  let MAP = null;
  function init(map) {
    if (!map || map.getSource("sf-lm-omt")) return;
    MAP = map;
    addIcons(map);
    map.addSource("sf-lm-omt", { type: "vector", url: TILES });                 // 배경지도와 같은 타일 (브라우저 캐시 공유)
    map.addSource("sf-lm-bridges", { type: "geojson", data: BRIDGES });
    for (const L of LAYERS) {
      const layer = {
        id: `lm-${L.id}`, type: "symbol", minzoom: L.min,
        source: L.src === "bridges" ? "sf-lm-bridges" : "sf-lm-omt",
        filter: L.filter,
        layout: {
          "icon-image": `lm-${L.id}`,
          "icon-size": ["interpolate", ["linear"], ["zoom"], 12, .7, 17, .95],
          "text-field": TEXT_FROM[L.id] ? ["step", ["zoom"], "", TEXT_FROM[L.id], L.text || NAME] : (L.text || NAME),
          "text-font": L.id === "station" || L.id === "river" ? FONT : ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10.5, 16, 12, 18, 13.5],
          "text-anchor": "left", "text-offset": [.95, 0], "text-max-width": 8, "text-letter-spacing": -.01,
          "text-padding": 8, "icon-padding": 4, "text-optional": true,
        },
        paint: { "text-color": TEXT[L.id] || "#e9ecef", "text-halo-color": "rgba(14,15,17,.85)", "text-halo-width": 1.3, "text-halo-blur": .6,
                 "icon-opacity": ["interpolate", ["linear"], ["zoom"], L.min, 0, L.min + .4, 1],
                 "text-opacity": ["interpolate", ["linear"], ["zoom"], L.min, 0, L.min + .4, 1] },
      };
      if (L.sl) layer["source-layer"] = L.sl;
      if (L.line) {                                    // 강·하천: 물길을 따라 이름, 아이콘은 똑바로
        Object.assign(layer.layout, { "symbol-placement": "line", "symbol-spacing": 450, "text-anchor": "center",
          "text-offset": [0, 0], "icon-rotation-alignment": "viewport", "text-rotation-alignment": "map", "icon-offset": [-22, 0] });
        delete layer.layout["text-max-width"];
      }
      try { map.addLayer(layer); } catch (e) { console.warn("랜드마크 층", L.id, e); }
    }
  }

  function setVisible(on) {                         // 다른 파일(예: 시설 켜고 끄기)에서 쓸 수 있게
    const map = MAP;
    if (!map) return;
    for (const L of LAYERS) map.getLayer(`lm-${L.id}`) && map.setLayoutProperty(`lm-${L.id}`, "visibility", on ? "visible" : "none");
  }
  return { init, setVisible, types: LAYERS.map((l) => l.id) };
})();
