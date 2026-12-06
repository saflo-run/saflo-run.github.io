from items import *

# id, name, slot, cat, builder, views (besides thumb)
FACE = ["front", "side"]
ALL = ["front", "side", "back"]
CATALOG = [
    # 선글라스 (5)
    ("sun_black", "클래식 블랙", "eyes", "sunglasses", lambda: glasses("wayfarer", "#2b2b30", "#1d2430", thick=0.048, depth=0.05, lens_alpha=0.93, lens_gloss=0.7, frame_gloss=0.3, sun=True), FACE),
    ("sun_mint", "클래식 민트", "eyes", "sunglasses", lambda: glasses("wayfarer", "#8fd9c4", "#2c4d52", thick=0.048, depth=0.05, lens_alpha=0.92, lens_gloss=0.7), FACE),
    ("sun_heart_pink", "하트 핑크", "eyes", "sunglasses", lambda: glasses("heart", "#ff8fb6", "#b23a64", thick=0.045, depth=0.05, lens_alpha=0.88, lens_gloss=0.7), FACE),
    ("sun_heart_red", "하트 레드", "eyes", "sunglasses", lambda: glasses("heart", "#e8394d", "#5b1220", thick=0.045, depth=0.05, lens_alpha=0.9, lens_gloss=0.7), FACE),
    ("sun_star", "별 옐로", "eyes", "sunglasses", lambda: glasses("star", "#ffcf3f", "#d9661f", thick=0.045, depth=0.05, lens_alpha=0.88, lens_gloss=0.7), FACE),
    # 안경 (3)
    ("gl_horn", "뿔테 안경", "eyes", "glasses", lambda: glasses("horn", "#3a2a24", "#dff1ff", thick=0.05, depth=0.05, lens_alpha=0.16, frame_gloss=0.35), FACE),
    ("gl_round", "동그란 금테", "eyes", "glasses", lambda: glasses("round", "#d9a640", "#e6f4ff", thick=0.024, depth=0.026, lens_alpha=0.14, frame_gloss=0.6), FACE),
    ("gl_square", "사각 은테", "eyes", "glasses", lambda: glasses("square", "#b8bec6", "#e6f4ff", thick=0.024, depth=0.026, lens_alpha=0.14, frame_gloss=0.6), FACE),
    # 리본 (5)
    ("rb_pink", "파스텔 핑크", "head", "ribbon", lambda: ribbon("#ffb3c8"), ALL),
    ("rb_mint", "파스텔 민트", "head", "ribbon", lambda: ribbon("#a9e6cf"), ALL),
    ("rb_lavender", "파스텔 라벤더", "head", "ribbon", lambda: ribbon("#c9b6f2", dots="#ffffff"), ALL),
    ("rb_red", "비비드 레드", "head", "ribbon", lambda: ribbon("#e8303f", dots="#ffffff"), ALL),
    ("rb_blue", "비비드 블루", "head", "ribbon", lambda: ribbon("#2f6fe0"), ALL),
    # 화관 (5)
    ("fc_blossom", "파스텔 벚꽃", "head", "crown", lambda: crown(["#ffc1d3", "#ffffff", "#ffd9e4"]), ALL),
    ("fc_peach", "파스텔 피치", "head", "crown", lambda: crown(["#ffcfa8", "#fff2b3", "#ffffff"], core="#f7a54a"), ALL),
    ("fc_sky", "파스텔 하늘", "head", "crown", lambda: crown(["#bfe1ff", "#e3d4ff", "#ffffff"], core="#ffe27a"), ALL),
    ("fc_sunny", "비비드 선샤인", "head", "crown", lambda: crown(["#ff4d4d", "#ffc21a", "#ff8a1f"], core="#fff1a8"), ALL),
    ("fc_berry", "비비드 베리", "head", "crown", lambda: crown(["#e0389a", "#7b4be0", "#2e7de8"], core="#ffe066"), ALL),
    # 목도리 (5)
    ("sc_red", "레드 목도리", "neck", "scarf", lambda: scarf("#d93a3a"), ALL),
    ("sc_mustard", "머스타드 목도리", "neck", "scarf", lambda: scarf("#e3a933"), ALL),
    ("sc_navy", "네이비 목도리", "neck", "scarf", lambda: scarf("#2c3f73"), ALL),
    ("sc_green", "그린 목도리", "neck", "scarf", lambda: scarf("#3f8a5a"), ALL),
    ("sc_pink", "핑크 목도리", "neck", "scarf", lambda: scarf("#f39bb7"), ALL),
    # 머리 위 생쥐
    ("mouse", "머리 위 쥐", "head", "mouse", mouse, ALL),
    # 뱃지 (3)
    ("bd_wing", "날개 뱃지", "chest", "badge", lambda: badge("wing"), ["front"]),
    ("bd_heart", "하트 뱃지", "chest", "badge", lambda: badge("heart"), ["front"]),
    ("bd_paw", "발바닥 뱃지", "chest", "badge", lambda: badge("paw"), ["front"]),
]
