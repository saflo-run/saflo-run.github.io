/* 캐릭터 상점 데이터 — 캐릭터를 늘리거나 가격을 바꾸려면 이 파일만 고치면 돼요.
 *
 * CHARACTERS 항목
 *   id       고유 이름 (구매·착용 기록에 쓰이니 한 번 정하면 바꾸지 마세요). 그림: img/chars/<id>_front|side|back.webp
 *   name     상점에 보이는 이름
 *   desc     카드 한 줄 설명
 *   cat      base(기본) · shop(일반 상점) · night(야행성, 밤에만) · region(지역 한정, 달려서 획득)
 *   price    코인 가격 (region 은 0)
 *   freeOnly true 면 무료 코인(달려서·후기로 받은 코인)으로만 살 수 있음. 충전 코인은 못 씀
 *   region   지역 한정: REGIONS 의 이름,  km: 그 지역에서 GPS로 달려야 하는 누적 거리
 *   motion   hop(통통 걷기) · swim(헤엄)
 *   fx       fireflies(반딧불) · sparkle(달린 길 뒤 반짝이)
 *   runImg   달릴 때 정면 그림을 바꿀 때 (예: 고양이 웃는 얼굴)
 *   rank     카드 테두리 등급: base · normal · night · region · legend
 */
export const CATEGORIES = [
  { id: "all", label: "전체" },
  { id: "shop", label: "일반" },
  { id: "night", label: "🌙 야행성" },
  { id: "region", label: "📍 지역 한정" },
];

export const RANK_LABEL = { base: "기본", normal: "일반", night: "야행성", region: "지역 한정", legend: "전설" };

/* 밤 = 저녁 6시 ~ 새벽 5시 (휴대폰 시계 기준) */
export const NIGHT = { from: 18, to: 5 };
export const isNight = (d = new Date()) => { const h = d.getHours(); return h >= NIGHT.from || h < NIGHT.to; };

/* 지역 한정 캐릭터: 시군구 이름이 이 글자로 시작하면 그 지역 (부산·울산·대전은 시 전체, 고양시는 3개 구 합산) */
export const REGIONS = {
  ulsan: { label: "울산", match: ["울산광역시"] },
  busan: { label: "부산", match: ["부산광역시"] },
  goyang: { label: "고양시", match: ["경기도 고양시"] },
  daejeon: { label: "대전", match: ["대전광역시"] },
};
export const regionOfLabel = (label = "") => Object.keys(REGIONS).find((k) => REGIONS[k].match.some((m) => label.startsWith(m))) || null;

export const DEFAULT_ID = "pigeon";

export const CHARACTERS = [
  { id: "pigeon", name: "비둘기", desc: "어디서나 함께 달리는 기본 친구", cat: "base", price: 0, rank: "base", motion: "hop" },

  { id: "sparrow", name: "참새", desc: "작지만 부지런한 아침 러너", cat: "shop", price: 1000, rank: "normal", motion: "hop" },
  { id: "magpie", name: "까치", desc: "좋은 소식을 물고 오는 러너", cat: "shop", price: 3000, rank: "normal", motion: "hop" },
  { id: "eagle", name: "독수리", desc: "멀리 내다보는 장거리 러너", cat: "shop", price: 3000, rank: "normal", motion: "hop" },
  { id: "parrot", name: "앵무새", desc: "알록달록 수다쟁이 러너", cat: "shop", price: 5000, rank: "normal", motion: "hop" },
  { id: "bushtit", name: "뱁새", desc: "동글동글 폭신한 꼬마 러너", cat: "shop", price: 10000, rank: "normal", motion: "hop" },
  { id: "unicorn", name: "유니콘", desc: "달린 길마다 반짝이가 남는 전설의 러너", cat: "shop", price: 30000, rank: "legend", motion: "hop",
    freeOnly: true, fx: "sparkle" },

  { id: "eagleowl", name: "부엉이", desc: "밤길을 지키는 듬직한 러너", cat: "night", price: 5000, rank: "night", motion: "hop", fx: "fireflies" },
  { id: "owl", name: "올빼미", desc: "반딧불과 함께 달리는 밤 러너", cat: "night", price: 10000, rank: "night", motion: "hop", fx: "fireflies" },

  { id: "whale", name: "고래", desc: "울산 바다에서 온 친구", cat: "region", price: 0, rank: "region", motion: "swim", region: "ulsan", km: 15 },
  { id: "seagull", name: "갈매기", desc: "부산 바닷바람을 가르는 친구", cat: "region", price: 0, rank: "region", motion: "hop", region: "busan", km: 15 },
  { id: "shark", name: "상어", desc: "부산을 더 멀리 달려야 만나는 친구", cat: "region", price: 0, rank: "region", motion: "swim", region: "busan", km: 30 },
  { id: "cat", name: "고양이", desc: "고양시 골목을 누비는 친구", cat: "region", price: 0, rank: "region", motion: "hop", region: "goyang", km: 15,
    runImg: "cat_run" },
  { id: "goose", name: "거위", desc: "대전에서 학사모를 쓴 친구", cat: "region", price: 0, rank: "region", motion: "hop", region: "daejeon", km: 15 },
];

export const charById = (id) => CHARACTERS.find((c) => c.id === id);

/* 실제 동물 크기에 따라 화면 크기를 다르게 (보통 = 비둘기 = 지도에서 78px 칸)
 * - 작게: 비둘기의 약 85% → 몸이 50px 정도라 점처럼 작아지지 않아요
 * - 크게: 칸이 96px 정도에서 멈춰요 → 캐릭터가 길과 움직임을 가리지 않게 */
export const SIZES = { small: 0.85, normal: 1, plus: 1.1, big: 1.19, huge: 1.28 };
const SIZE_OF = {
  bushtit: "small", sparrow: "small",
  eagle: "plus", cat: "plus",
  unicorn: "big",
  whale: "huge", shark: "huge",
};                                                     // 나머지(까치·비둘기·앵무새·올빼미·부엉이·갈매기·거위)는 보통
/* 그림 보정: 그림마다 몸이 칸을 채우는 정도가 달라서(동글한 참새는 꽉 차고, 홀쭉한 거위는 가늘어요)
 * 실제 그려진 몸 넓이(투명하지 않은 부분)를 재서 비둘기와 같은 크기로 먼저 맞춰요. 그림을 바꾸면 다시 재야 해요 */
const FIT = {
  pigeon: 1, sparrow: 0.805, bushtit: 0.84, magpie: 0.985, eagle: 0.94, parrot: 1.02, unicorn: 0.957,
  eagleowl: 0.87, owl: 0.87, whale: 0.892, seagull: 1.06, shark: 0.962, cat: 0.85, goose: 1.2,
};
export const sizeOf = (id) => +((FIT[id] || 1) * SIZES[SIZE_OF[id] || "normal"]).toFixed(3);
export const MAX_SIZE = Math.max(...CHARACTERS.map((c) => sizeOf(c.id)));

/* 받침에 맞는 조사: josa("유니콘", "은", "는") → "유니콘은",  josa("참새", "으로", "로") → "참새로" */
export function josa(word, withB, withoutB) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return word + withoutB;
  const jong = code % 28;
  const b = withB === "으로" ? jong !== 0 && jong !== 8 : jong !== 0;   // 'ㄹ' 받침은 '로'
  return word + (b ? withB : withoutB);
}

/* 러닝코인 충전 (데모 가격: 코인 × 10원). 충전 코인은 유니콘(무료 코인 전용)에는 못 써요 */
export const COIN_PACKS = [
  { coins: 100, won: 1000 },
  { coins: 1000, won: 10000 },
  { coins: 10000, won: 100000 },
];
