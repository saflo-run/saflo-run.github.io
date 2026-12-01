/* 건물 모양·색 설정 — 색이나 높이 느낌을 바꾸고 싶으면 이 파일만 고치면 돼요.
 * (실제 그리는 코드는 buildings.js)
 *
 * 건물 데이터: 배경지도와 같은 OpenFreeMap(OpenStreetMap) 타일의 building 층
 *   render_height     = 건물 높이(m). OSM 의 height 또는 층수(building:levels)로 계산된 값
 *   render_min_height = 바닥이 떠 있는 높이(m). 필로티·구름다리·위층만 튀어나온 부분
 *   colour            = OSM 에 적힌 건물 색 (있는 건물만)
 * 같은 건물이라도 아이디(id)에 따라 색을 조금씩 다르게 골라서, 똑같은 회색 블록이 반복되지 않게 해요.
 */
window.BUILDINGS_CONFIG = {
  /* 언제부터 보일지 (줌). 멀리서는 건물을 숨겨서 지도가 장난감처럼 울퉁불퉁해 보이지 않게 */
  fadeFrom: 14.2,          // 이 줌부터 서서히 나타나고
  fullAt: 15.4,            // 이 줌에서 실제 높이·진하기가 다 됨

  /* 지형(산·언덕) 높이 과장. 원래 앱은 1.3 (30% 과장). 1 = 실제 높이 */
  terrainExaggeration: 1.0,

  /* OSM 에 건물 색(colour)이 적혀 있으면 그 색을 쓸지 (랜드마크는 실제 색에 가까워지지만, 가끔 튀는 색이 있음) */
  useOsmColour: true,

  /* 높이 구간: 낮은 건물(주택·상가) < low ≤ 중간(빌라·학교·아파트 저층) < high ≤ 고층(아파트 단지·오피스) */
  low: 12,
  high: 45,

  /* 지붕 두께(m): 지붕 위 난간·옥탑 느낌. 벽과 다른 색으로 위쪽 테두리가 생겨서 건물이 또렷해 보임 */
  roof: { low: 0.6, mid: 1.0, high: 1.6 },

  /* 바닥 그림자 (빛 반대 방향으로 살짝 밀린 어두운 바닥) */
  shadow: { offset: [5, 4], opacity: 0.28 },

  /* 낮 / 밤(안심모드) 색. 각 구간에서 색 4개 중 하나를 건물마다 골라 씀 */
  themes: {
    day: {
      wallLow:  ["#c9bcaa", "#bcab97", "#b9b2a7", "#ae9f8d"],   // 주택·상가: 따뜻한 벽돌·미장 톤
      wallMid:  ["#cbc6bc", "#bfb8ab", "#b8bcbf", "#d0cabe"],   // 빌라·아파트 저층: 밝은 미색·회색
      wallHigh: ["#bcc3cb", "#a9b6c2", "#c6c3bb", "#9eabb8"],   // 고층: 콘크리트·유리 느낌의 차가운 회색
      roofLow:  ["#667a6c", "#69788a", "#7d6860", "#76777b"],   // 낮은 집 지붕: 차분한 초록·파랑·적갈·회색 (한국 옥상 방수 페인트 느낌)
      roofHigh: ["#8c9298", "#7f878f", "#959189", "#868d94"],
      shadow: "#1d2126",
      light: { color: "#fff7ea", intensity: 0.42, position: [1.2, 210, 40] },   // [거리, 방향(도), 높이각(도)]
    },
    night: {
      wallLow:  ["#3a3630", "#35312c", "#33343a", "#2f2c28"],
      wallMid:  ["#3b3a37", "#37373a", "#34383d", "#3d3b36"],
      wallHigh: ["#3a4049", "#343b44", "#3d3f44", "#30373f"],
      roofLow:  ["#27302b", "#272d36", "#302622", "#2a2a2d"],
      roofHigh: ["#2b2f34", "#282c31", "#2e2d2a", "#2a2e33"],
      shadow: "#050607",
      light: { color: "#b9c8ff", intensity: 0.25, position: [1.2, 210, 50] },
    },
  },
};
