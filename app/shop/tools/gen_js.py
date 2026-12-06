"""anchors.json · catalog.py → ../accessories.js 다시 만들기 (가격·설명은 이 파일 위쪽)"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
import json
from catalog import CATALOG
A = json.load(open(os.path.join(HERE, "anchors.json")))
PRICE = {"sunglasses": 800, "glasses": 600, "ribbon": 500, "crown": 1200, "scarf": 700, "mouse": 5000, "badge": 300}
DESC = {
 "sun_black": "어디에나 어울리는 기본 선글라스", "sun_mint": "상큼한 민트 테 선글라스", "sun_heart_pink": "사랑스러운 하트 모양",
 "sun_heart_red": "강렬한 빨간 하트", "sun_star": "반짝반짝 별 모양 선글라스",
 "gl_horn": "또렷한 인상의 검정 뿔테", "gl_round": "동글동글 얇은 금테", "gl_square": "단정한 사각 은테",
 "rb_pink": "말랑한 분홍 리본", "rb_mint": "산뜻한 민트 리본", "rb_lavender": "흰 물방울 라벤더 리본",
 "rb_red": "흰 물방울 빨간 리본", "rb_blue": "선명한 파란 리본",
 "fc_blossom": "벚꽃빛 분홍·하양 꽃", "fc_peach": "복숭아·노랑 꽃", "fc_sky": "하늘·연보라 꽃",
 "fc_sunny": "빨강·주황·노랑 꽃", "fc_berry": "자주·보라·파랑 꽃",
 "sc_red": "포근한 빨간 니트", "sc_mustard": "따뜻한 겨자색 니트", "sc_navy": "차분한 남색 니트",
 "sc_green": "숲빛 초록 니트", "sc_pink": "보들보들 분홍 니트",
 "mouse": "머리 위에 올라타 같이 달리는 쥐 인형",
 "bd_wing": "가볍게 날아가는 날개", "bd_heart": "달리기를 사랑하는 마음", "bd_paw": "콩콩 발바닥 도장",
}
items = []
for id, name, slot, cat, b, views in CATALOG:
    it = {"id": id, "name": name, "desc": DESC[id], "slot": slot, "cat": cat, "price": PRICE[cat], "views": views}
    if cat == "mouse": it["rank"] = "legend"; it["maxW"] = 50
    items.append(it)
def jsobj(o): return json.dumps(o, ensure_ascii=False, separators=(", ", ": ")).replace('"id"', 'id').replace('"name"', 'name').replace('"desc"', 'desc').replace('"slot"', 'slot').replace('"cat"', 'cat').replace('"price"', 'price').replace('"views"', 'views').replace('"rank"', 'rank').replace('"maxW"', 'maxW')
lines = ",\n".join("  " + jsobj(i) for i in items)
anc = ",\n".join(f"  {c}: {{ " + ", ".join(f"{v}: {{ " + ", ".join(f"{k}: [{', '.join(str(n) for n in val)}]" for k, val in A[c][v].items()) + " }" for v in ("front", "side", "back")) + " }" for c in A)
js = f'''/* 소품(악세사리) 데이터 — 소품을 늘리거나 가격·위치를 바꾸려면 이 파일만 고치면 돼요.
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
  {{ id: "all", label: "전체" }},
  {{ id: "sunglasses", label: "🕶 선글라스" }},
  {{ id: "glasses", label: "👓 안경" }},
  {{ id: "ribbon", label: "🎀 리본" }},
  {{ id: "crown", label: "🌼 화관" }},
  {{ id: "scarf", label: "🧣 목도리" }},
  {{ id: "mouse", label: "🐭 머리 위 쥐" }},
  {{ id: "badge", label: "📛 뱃지" }},
];

export const SLOTS = ["chest", "neck", "eyes", "head"];          // 그리는 순서 (뒤에 있을수록 위에 겹쳐요)
export const SLOT_LABEL = {{ eyes: "눈", head: "머리", neck: "목", chest: "가슴" }};

export const ACCESSORIES = [
{lines},
];

export const accById = (id) => ACCESSORIES.find((a) => a.id === id);

/* 캐릭터마다 소품이 놓일 자리 (그림 320×320 기준 %):  [가로 위치, 세로 위치, 자리 너비]
 *   e = 두 눈 가운데 (너비 = 안경 너비)   h = 머리 꼭대기 (너비 = 머리 너비)
 *   t = 모자 위 (머리 위 쥐 자리, 모자 쓴 캐릭터 등)   n = 목도리 자리 (너비 = 몸 너비)   c = 왼쪽 가슴 뱃지
 * 소품 그림은 이 점을 가운데로 두고, 가로·세로 = 자리 너비 × 2 로 그려져요.
 * 캐릭터 그림을 바꾸면 이 숫자도 다시 맞춰야 해요. 고양이는 달릴 때 그림(cat_run)도 같은 자리를 써요. */
export const ANCHORS = {{
{anc},
}};

const KEY_OF = {{ eyes: "e", head: "h", neck: "n", chest: "c" }};
/* 캐릭터 · 방향 · 소품 → {{ x, y, w }} (없으면 null = 그 방향에선 안 보임) */
export function placeOf(charId, view, acc) {{
  if (!acc || !acc.views.includes(view)) return null;
  const a = ANCHORS[charId]?.[view];
  if (!a) return null;
  const p = (acc.cat === "mouse" && a.t) || a[KEY_OF[acc.slot]];
  if (!p) return null;
  return {{ x: p[0], y: p[1], w: acc.maxW ? Math.min(p[2], acc.maxW) : p[2] }};
}}
'''
open(os.path.join(HERE, "..", "accessories.js"), "w").write(js)
