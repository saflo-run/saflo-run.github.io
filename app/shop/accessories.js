/* 소품(악세사리) 데이터 — 소품을 늘리거나 가격·위치를 바꾸려면 이 파일만 고치면 돼요.
 *
 * ACCESSORIES 항목
 *   id     고유 이름 (구매·착용 기록에 쓰이니 한 번 정하면 바꾸지 마세요)
 *          그림: img/acc/<id>_front|side|back.webp (캐릭터에 씌우는 그림), <id>_thumb.webp (상점 카드)
 *   slot   착용 자리: eyes(눈) · head(머리 위) · neck(목) · chest(왼쪽 가슴). 자리마다 하나씩 동시에 착용
 *   cat    상점 분류 탭 (ACC_CATS)
 *   views  그림이 있는 방향. 없는 방향에서는 안 보여요 (예: 안경은 뒷모습에서 안 보임)
 *   maxW   자리 너비 상한 (머리가 큰 캐릭터에서 쥐가 너무 커지지 않게)
 *
 * 그림은 3D 클레이 느낌으로 미리 만들어 둔 그림이에요 (만드는 도구: README 참고).
 */
export const ACC_CATS = [
  { id: "all", label: "전체" },
  { id: "sunglasses", label: "🕶 선글라스" },
  { id: "glasses", label: "👓 안경" },
  { id: "ribbon", label: "🎀 리본" },
  { id: "crown", label: "🌼 화관" },
  { id: "scarf", label: "🧣 목도리" },
  { id: "mouse", label: "🐭 머리 위 쥐" },
  { id: "badge", label: "📛 뱃지" },
];

export const SLOTS = ["chest", "neck", "eyes", "head"];          // 그리는 순서 (뒤에 있을수록 위에 겹쳐요)
export const SLOT_LABEL = { eyes: "눈", head: "머리", neck: "목", chest: "가슴" };

export const ACCESSORIES = [
  {id: "sun_black", name: "클래식 블랙", desc: "어디에나 어울리는 기본 선글라스", slot: "eyes", cat: "sunglasses", price: 800, views: ["front", "side"]},
  {id: "sun_mint", name: "클래식 민트", desc: "상큼한 민트 테 선글라스", slot: "eyes", cat: "sunglasses", price: 800, views: ["front", "side"]},
  {id: "sun_heart_pink", name: "하트 핑크", desc: "사랑스러운 하트 모양", slot: "eyes", cat: "sunglasses", price: 800, views: ["front", "side"]},
  {id: "sun_heart_red", name: "하트 레드", desc: "강렬한 빨간 하트", slot: "eyes", cat: "sunglasses", price: 800, views: ["front", "side"]},
  {id: "sun_star", name: "별 옐로", desc: "반짝반짝 별 모양 선글라스", slot: "eyes", cat: "sunglasses", price: 800, views: ["front", "side"]},
  {id: "gl_horn", name: "뿔테 안경", desc: "또렷한 인상의 검정 뿔테", slot: "eyes", cat: "glasses", price: 600, views: ["front", "side"]},
  {id: "gl_round", name: "동그란 금테", desc: "동글동글 얇은 금테", slot: "eyes", cat: "glasses", price: 600, views: ["front", "side"]},
  {id: "gl_square", name: "사각 은테", desc: "단정한 사각 은테", slot: "eyes", cat: "glasses", price: 600, views: ["front", "side"]},
  {id: "rb_pink", name: "파스텔 핑크", desc: "말랑한 분홍 리본", slot: "head", cat: "ribbon", price: 500, views: ["front", "side", "back"]},
  {id: "rb_mint", name: "파스텔 민트", desc: "산뜻한 민트 리본", slot: "head", cat: "ribbon", price: 500, views: ["front", "side", "back"]},
  {id: "rb_lavender", name: "파스텔 라벤더", desc: "흰 물방울 라벤더 리본", slot: "head", cat: "ribbon", price: 500, views: ["front", "side", "back"]},
  {id: "rb_red", name: "비비드 레드", desc: "흰 물방울 빨간 리본", slot: "head", cat: "ribbon", price: 500, views: ["front", "side", "back"]},
  {id: "rb_blue", name: "비비드 블루", desc: "선명한 파란 리본", slot: "head", cat: "ribbon", price: 500, views: ["front", "side", "back"]},
  {id: "fc_blossom", name: "파스텔 벚꽃", desc: "벚꽃빛 분홍·하양 꽃", slot: "head", cat: "crown", price: 1200, views: ["front", "side", "back"]},
  {id: "fc_peach", name: "파스텔 피치", desc: "복숭아·노랑 꽃", slot: "head", cat: "crown", price: 1200, views: ["front", "side", "back"]},
  {id: "fc_sky", name: "파스텔 하늘", desc: "하늘·연보라 꽃", slot: "head", cat: "crown", price: 1200, views: ["front", "side", "back"]},
  {id: "fc_sunny", name: "비비드 선샤인", desc: "빨강·주황·노랑 꽃", slot: "head", cat: "crown", price: 1200, views: ["front", "side", "back"]},
  {id: "fc_berry", name: "비비드 베리", desc: "자주·보라·파랑 꽃", slot: "head", cat: "crown", price: 1200, views: ["front", "side", "back"]},
  {id: "sc_red", name: "레드 목도리", desc: "포근한 빨간 니트", slot: "neck", cat: "scarf", price: 700, views: ["front", "side", "back"]},
  {id: "sc_mustard", name: "머스타드 목도리", desc: "따뜻한 겨자색 니트", slot: "neck", cat: "scarf", price: 700, views: ["front", "side", "back"]},
  {id: "sc_navy", name: "네이비 목도리", desc: "차분한 남색 니트", slot: "neck", cat: "scarf", price: 700, views: ["front", "side", "back"]},
  {id: "sc_green", name: "그린 목도리", desc: "숲빛 초록 니트", slot: "neck", cat: "scarf", price: 700, views: ["front", "side", "back"]},
  {id: "sc_pink", name: "핑크 목도리", desc: "보들보들 분홍 니트", slot: "neck", cat: "scarf", price: 700, views: ["front", "side", "back"]},
  {id: "mouse", name: "머리 위 쥐", desc: "머리 위에 올라타 같이 달리는 쥐 인형", slot: "head", cat: "mouse", price: 5000, views: ["front", "side", "back"], rank: "legend", maxW: 50},
  {id: "bd_wing", name: "날개 뱃지", desc: "가볍게 날아가는 날개", slot: "chest", cat: "badge", price: 300, views: ["front"]},
  {id: "bd_heart", name: "하트 뱃지", desc: "달리기를 사랑하는 마음", slot: "chest", cat: "badge", price: 300, views: ["front"]},
  {id: "bd_paw", name: "발바닥 뱃지", desc: "콩콩 발바닥 도장", slot: "chest", cat: "badge", price: 300, views: ["front"]},
];

export const accById = (id) => ACCESSORIES.find((a) => a.id === id);

/* 캐릭터마다 소품이 놓일 자리 (그림 320×320 기준 %):  [가로 위치, 세로 위치, 자리 너비]
 *   e = 두 눈 가운데 (너비 = 안경 너비)   h = 머리 꼭대기 (너비 = 머리 너비)
 *   t = 모자 위 (머리 위 쥐 자리, 모자 쓴 캐릭터 등)   n = 목도리 자리 (너비 = 몸 너비)   c = 왼쪽 가슴 뱃지
 * 소품 그림은 이 점을 가운데로 두고, 가로·세로 = 자리 너비 × 2 로 그려져요.
 * 캐릭터 그림을 바꾸면 이 숫자도 다시 맞춰야 해요. 고양이는 달릴 때 그림(cat_run)도 같은 자리를 써요. */
export const ANCHORS = {
  pigeon: { front: { e: [50, 19, 32], h: [50, 4, 38], n: [50, 50, 40], c: [60, 66, 13] }, side: { e: [24, 21, 32], h: [40, 4, 36], n: [40, 51, 44] }, back: { h: [50, 4, 38], n: [50, 50, 40] } },
  sparrow: { front: { e: [50, 33, 44], h: [50, 7, 56], n: [50, 46, 62], c: [64, 62, 14] }, side: { e: [17, 34, 44], h: [42, 8, 56], n: [42, 46, 60] }, back: { h: [50, 8, 56], n: [50, 46, 62] } },
  magpie: { front: { e: [50, 23, 40], h: [50, 5, 46], n: [50, 42, 46], c: [60, 60, 13] }, side: { e: [20, 33, 40], h: [36, 21, 42], n: [33, 50, 36] }, back: { h: [50, 5, 46], n: [50, 42, 46] } },
  eagle: { front: { e: [50, 24, 40], h: [50, 5, 56], n: [50, 47, 64], c: [62, 62, 14] }, side: { e: [31, 24, 40], h: [48, 6, 50], n: [52, 47, 54] }, back: { h: [50, 5, 56], n: [50, 46, 66] } },
  parrot: { front: { e: [51, 40, 38], h: [50, 25, 44], n: [50, 61, 46], c: [58, 70, 12], t: [50, 14, 40] }, side: { e: [33, 40, 38], h: [40, 27, 38], n: [45, 60, 40], t: [42, 12, 38] }, back: { h: [50, 27, 44], n: [50, 60, 44], t: [50, 12, 40] } },
  bushtit: { front: { e: [50, 38, 40], h: [50, 9, 60], n: [50, 52, 64], c: [64, 64, 13] }, side: { e: [18, 42, 40], h: [45, 10, 56], n: [42, 52, 60] }, back: { h: [50, 9, 60], n: [50, 52, 64] } },
  unicorn: { front: { e: [50, 46, 46], h: [50, 20, 52], n: [50, 63, 40], c: [58, 72, 12] }, side: { e: [18, 44, 46], h: [40, 20, 46], n: [36, 62, 36] }, back: { h: [50, 20, 52], n: [50, 62, 40] } },
  eagleowl: { front: { e: [53, 33, 40], h: [50, 10, 64], n: [50, 52, 64], c: [62, 66, 13] }, side: { e: [25, 35, 40], h: [45, 10, 56], n: [45, 52, 56] }, back: { h: [50, 8, 64], n: [50, 52, 66] } },
  owl: { front: { e: [50, 38, 50], h: [50, 7, 68], n: [50, 56, 66], c: [64, 68, 13] }, side: { e: [19, 38, 50], h: [45, 8, 62], n: [45, 56, 62] }, back: { h: [50, 7, 68], n: [50, 56, 66] } },
  whale: { front: { e: [51, 57, 70], h: [50, 33, 74], t: [47, 7, 48], n: [50, 70, 78], c: [66, 80, 12] }, side: { e: [18, 66, 50], h: [36, 42, 40], t: [35, 32, 40], n: [30, 70, 50] }, back: { h: [50, 32, 74], t: [50, 6, 48], n: [50, 70, 78] } },
  seagull: { front: { e: [50, 37, 38], h: [50, 20, 40], t: [52, 6, 40], n: [50, 50, 44], c: [62, 60, 12] }, side: { e: [28, 37, 38], h: [46, 21, 38], t: [48, 6, 40], n: [45, 52, 44] }, back: { h: [50, 20, 40], t: [50, 6, 40], n: [50, 50, 44] } },
  shark: { front: { e: [50, 52, 54], h: [50, 34, 66], t: [50, 30, 48], n: [50, 74, 74], c: [68, 80, 12] }, side: { e: [12, 59, 50], h: [35, 45, 44], n: [25, 76, 44], t: [33, 40, 40] }, back: { h: [50, 34, 66], n: [50, 74, 74], t: [50, 30, 48] } },
  cat: { front: { e: [43, 41, 46], h: [43, 12, 64], n: [44, 68, 48], c: [55, 78, 10], t: [43, 12, 46] }, side: { e: [9, 47, 46], h: [30, 16, 50], n: [34, 66, 40], t: [30, 16, 40] }, back: { h: [50, 10, 64], n: [50, 66, 50], t: [50, 10, 46] } },
  goose: { front: { e: [50, 24, 18], h: [50, 17, 24], t: [48, 3, 30], n: [50, 40, 16], c: [57, 60, 10] }, side: { e: [35, 24, 18], h: [42, 16, 22], t: [44, 3, 30], n: [38, 40, 16] }, back: { h: [50, 17, 24], t: [50, 3, 30], n: [50, 40, 16] } },
};

const KEY_OF = { eyes: "e", head: "h", neck: "n", chest: "c" };
/* 캐릭터 · 방향 · 소품 → { x, y, w } (없으면 null = 그 방향에선 안 보임) */
export function placeOf(charId, view, acc) {
  if (!acc || !acc.views.includes(view)) return null;
  const a = ANCHORS[charId]?.[view];
  if (!a) return null;
  const p = (acc.cat === "mouse" && a.t) || a[KEY_OF[acc.slot]];
  if (!p) return null;
  return { x: p[0], y: p[1], w: acc.maxW ? Math.min(p[2], acc.maxW) : p[2] };
}
