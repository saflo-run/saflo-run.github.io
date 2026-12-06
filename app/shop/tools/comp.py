"""캐릭터에 소품을 씌운 모습 확인 (앱과 같은 방식으로 겹침)
  python3 comp.py pigeon,cat "sun_heart_pink+sc_red" "mouse"   → check.png"""
import json, sys
from PIL import Image, ImageDraw
import os
HERE = os.path.dirname(os.path.abspath(__file__))
CH = os.path.join(HERE, "..", "img", "chars")
OUT = os.path.join(HERE, "..", "img", "acc")
A = json.load(open(os.path.join(HERE, "anchors.json")))
SLOT = {"eyes": "e", "head": "h", "neck": "n", "chest": "c"}
ORDER = ["chest", "neck", "eyes", "head"]
from catalog import CATALOG
META = {c[0]: (c[2], c[3], c[5]) for c in CATALOG}

def compose(char, view, items, S=320):
    PAD = int(S * 0.3)
    base = Image.new("RGBA", (S, S + PAD), (0, 0, 0, 0))
    base.paste(Image.open(f"{CH}/{char}_{view}.webp").convert("RGBA").resize((S, S)), (0, PAD))
    for slot in ORDER:
        for it in items:
            sl, cat, views = META[it]
            if sl != slot or view not in views: continue
            key = "t" if cat == "mouse" and "t" in A[char][view] else SLOT[slot]
            a = A[char][view].get(key)
            if not a: continue
            x, y, w = a[:3]
            if cat == 'mouse': w = min(w, 50)
            size = 2 * w / 100 * S
            im = Image.open(f"{OUT}/{it}_{view}.webp").convert("RGBA").resize((max(1, round(size)),) * 2, Image.LANCZOS)
            base.alpha_composite(im, (round(x / 100 * S - size / 2), round(y / 100 * S - size / 2))) if False else None
            # alpha_composite needs in-bounds dest; paste via temp canvas
            tmp = Image.new("RGBA", base.size, (0, 0, 0, 0))
            tmp.paste(im, (round(x / 100 * S - size / 2), PAD + round(y / 100 * S - size / 2)), im)
            base = Image.alpha_composite(base, tmp)
    return base

if __name__ == "__main__":
    chars = sys.argv[1].split(",") if len(sys.argv) > 1 and sys.argv[1] != "all" else list(A)
    sets = [s.split("+") for s in (sys.argv[2:] or ["sun_heart_pink+sc_red+bd_heart", "gl_horn+fc_blossom", "rb_red", "mouse"])]
    S = 220
    H = int(S * 1.3)
    sheet = Image.new("RGBA", (S * 3 * len(sets), H * len(chars)), (64, 68, 78, 255))
    for i, c in enumerate(chars):
        for k, st in enumerate(sets):
            for j, v in enumerate(["front", "side", "back"]):
                sheet.alpha_composite(compose(c, v, st, S), ((k * 3 + j) * S, i * H))
    d = ImageDraw.Draw(sheet)
    for k in range(1, len(sets)): d.line([(k * 3 * S, 0), (k * 3 * S, sheet.height)], fill=(255, 255, 0, 255), width=2)
    sheet.save("check.png"); print("check.png 저장")
