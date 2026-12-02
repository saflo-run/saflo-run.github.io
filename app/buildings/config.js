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
  fadeFrom: 13.0,          // 이 줌부터 서서히 나타나고
  fullAt: 14.3,            // 이 줌에서 실제 높이·진하기가 다 됨

  /* 지형(산·언덕) 높이 과장. 원래 앱은 1.3 (30% 과장). 1 = 실제 높이 */
  terrainExaggeration: 1.0,

  /* OSM 에 건물 색(colour)이 적혀 있으면 그 색을 쓸지 (랜드마크는 실제 색에 가까워지지만, 가끔 튀는 색이 있음) */
  useOsmColour: false,   // true 로 바꾸면 OSM 에 적힌 실제 건물 색 (가끔 아주 쨍한 파랑·빨강이 있어서 기본은 끔)

  /* 높이 구간: 낮은 건물(주택·상가) < low ≤ 중간(빌라·학교·아파트 저층) < high ≤ 고층(아파트 단지·오피스) */
  low: 12,
  high: 45,

  /* 지붕 두께(m): 지붕 위 난간·옥탑 느낌. 벽과 다른 색으로 위쪽 테두리가 생겨서 건물이 또렷해 보임 */
  roof: { low: 0.6, mid: 1.0, high: 1.6 },

  /* 바닥 그림자 (빛 반대 방향으로 살짝 밀린 어두운 바닥) */
  shadow: { offset: [5, 4], opacity: 0.28 },

  /* ---------- 가까이서 보는 상세 3D 모델 (detail3d.js) ---------- */
  detail: {
    enabled: true,
    fromZoom: 14.3,        // 이 줌부터 네모 블록 대신 상세 모델 (지역을 고르면 열리는 줌이 14.3)
    radius: 800,           // 화면 가운데에서 이 거리(m) 안의 건물만 상세 모델 (밖은 원래 블록)
    maxBuildings: 6000,    // 한 번에 만드는 최대 건물(조각) 수 (휴대폰이 느리면 줄이기)
    maxPartsPerFeature: 4000,   // 한 덩어리로 합쳐진 집이 이보다 많으면 그 덩어리는 원래 블록으로
    houseMaxArea: 260,     // 이보다 작은 낮은 건물 = 단독주택 (m²)
    pitchedShare: 0.45,    // 단독주택 중 경사 지붕 비율 (나머지는 평평한 옥상 + 옥탑방)
    litShare: 1 / 7,       // 밤(안심모드)에 불 켜진 창 비율 (1/7 = 7개 중 1개, 1/5 = 5개 중 1개)
    saturation: 0.6,       // 상세 건물 색의 선명도 (1 = 아래 팔레트 그대로, 0.6 = 차분하게, 0 = 흑백)
  },

  /* 실제 층수·용도 데이터 (floors.js · 브이월드 GIS건물통합정보)
   * 인증키는 vworld.kr → 오픈API → 인증키 관리에서 발급. 등록한 서비스 URL(이 사이트)에서만 동작해요.
   * 개발키는 6개월마다 연장(최대 3회), 정식 운영 때는 운영키(2년)로 바꿔 넣으세요. */
  vworld: {
    enabled: true,
    key: "2C547F76-BD12-4233-8EBA-5D359C8880E3",      // 개발키 (만료 2027-06-02)
    domain: "https://saflo-run.github.io/app/",        // 브이월드에 등록한 서비스 URL 과 같게
    cell: 0.004,                                       // 한 번에 받는 칸 크기 (도). 작게 하면 요청 수 ↑ · 한 번 크기 ↓
  },

  /* 상세 모델 색: 건물마다 목록에서 하나씩 골라요 */
  palette: {
    apt:      ["#f2efe8", "#ebe4d6", "#e4e8ec", "#f1e9de", "#e9e1cf"],   // 아파트 벽 (흰색·미색 계열)
    office:   ["#a7b5c1", "#97a7b3", "#adb4b9", "#93a2ab", "#b8c2c8"],   // 오피스 유리색
    shop:     ["#e6e0d5", "#d8d2c6", "#e3dcd0", "#cfd4d7", "#dcd0c0"],   // 상가·빌라 벽
    house:    ["#efe7da", "#e2d5c2", "#d9cdbd", "#e8e2d8", "#cdbba5"],   // 단독주택 벽
    mall:     ["#e4e2dd", "#d6d6d2", "#dfd8cc", "#cfd2d5"],              // 대형 건물 벽
    plain:    ["#cfd3d6", "#c3c7cb"],
    roofFlat: ["#6b7f71", "#728276", "#777f7a", "#7e8184", "#68776c"],   // 평평한 옥상 (초록 방수 페인트 느낌)
    roofTop:  ["#8e9399", "#9a9d9f", "#878c92"],                         // 고층 옥상
    roofTile: ["#7d5148", "#56636f", "#62666a", "#76594b", "#4d5f58"],   // 경사 지붕 기와색
    sign:     ["#c9786c", "#6f93b8", "#d1b36a", "#6f9e86", "#e9e9e9", "#9a86a8"],   // 1층 가게 간판 띠
  },

  /* 랜드마크: 장소 이름(POI)에 names 중 하나가 들어가면, 그 위치의 건물(또는 radius m 안 건물)을 style 로 만들어요.
   * exact: true 면 이름이 정확히 같을 때만 (예: "코엑스몰 ○○점" 같은 가게 이름은 제외)
   * at: [경도, 위도] = 이름 대신(또는 같이) 좌표로 위치 지정 (지도 타일에 장소 이름이 없을 때)
   * inArea: true = 그 위치를 품은 부지(캠퍼스·병원 등) 경계 안의 건물만 (경계가 없으면 radius m 안)
   * style: facade = apt | office | shop | house | mall | brick | store | blank,  tint = 벽 색(유리색),
   *        shape: "taper" = 위로 갈수록 좁아지는 타워 (taper: 좁아지는 정도 0~0.8),  band = 꼭대기 띠 색,  roof = 옥상 색
   * 새 랜드마크는 여기에 한 줄 추가하면 돼요. */
  landmarks: [
    { at: [129.2566, 35.5437], inArea: true, radius: 350,   // 울산대학교 (서울아산병원 쪽 "울산대학교 의과대학"과 헷갈리지 않게 좌표로 지정)
       style: { facade: "brick", tint: "#ffffff", roof: "#6d6f72" } },
    { names: ["코엑스 아쿠아리움", "COEX Aquarium", "코엑스몰"], radius: 300, minArea: 20000, style: { facade: "office", tint: "#b9cbd8", band: "#e9ecef", roof: "#9aa0a6" } },
    { names: ["AK플라자", "AK PLAZA", "AK Plaza"], radius: 90, minArea: 1500, style: { facade: "mall", tint: "#ece7df", band: "#9a5a5e" } },
    // 롯데월드타워는 OSM 에 층별 조각(위로 갈수록 좁아짐)이 이미 그려져 있어서 재질만 지정. 조각이 없는 타워라면 shape: "taper" 를 쓰면 돼요
    { names: ["롯데월드타워", "Lotte World Tower"], exact: true, radius: 70, minHeight: 100, style: { facade: "office", tint: "#c9d6df" } },
    { names: ["63스퀘어", "63빌딩", "63 Square"], radius: 70, minHeight: 150, style: { facade: "office", tint: "#cbb68a" } },
    { names: ["현대백화점", "신세계백화점", "롯데백화점"], radius: 90, minArea: 2000, style: { facade: "mall", tint: "#e8e3da", band: "#3c3f44" } },
  ],

  /* 낮 / 밤(안심모드) 색. 각 구간에서 색 4개 중 하나를 건물마다 골라 씀 */
  themes: {
    day: {
      wallLow:  ["#c9bcaa", "#bcab97", "#b9b2a7", "#ae9f8d"],   // 주택·상가: 따뜻한 벽돌·미장 톤
      wallMid:  ["#cbc6bc", "#bfb8ab", "#b8bcbf", "#d0cabe"],   // 빌라·아파트 저층: 밝은 미색·회색
      wallHigh: ["#bcc3cb", "#a9b6c2", "#c6c3bb", "#9eabb8"],   // 고층: 콘크리트·유리 느낌의 차가운 회색
      roofLow:  ["#6e7a71", "#6f7782", "#7a6e69", "#77787b"],   // 낮은 집 지붕: 차분한 초록·파랑·적갈·회색 (한국 옥상 방수 페인트 느낌)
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
