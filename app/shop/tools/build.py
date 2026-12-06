"""소품 그림 다시 만들기:  python3 build.py            (전부)
                         python3 build.py ribbon rb_red   (분류나 id 만)
필요: python3, numpy, pillow"""
import sys, os, numpy as np
from PIL import Image
from clay import render
from catalog import CATALOG
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "img", "acc"); os.makedirs(OUT, exist_ok=True)
only = set(sys.argv[1:])
for id, name, slot, cat, b, views in CATALOG:
    if only and id not in only and cat not in only: continue
    sc = b()
    for v in views:
        render(sc, v, size=256, ss=2, out=f"{OUT}/{id}_{v}.webp")
    # card thumbnail: 3/4 view without occluders, cropped tight
    im = render(sc, "thumb", size=320, ss=2, no_occ=True)
    bb = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2; half = max(bb[2] - bb[0], bb[3] - bb[1]) / 2 * 1.12
    im = im.crop((int(cx - half), int(cy - half), int(cx + half), int(cy + half))).resize((200, 200), Image.LANCZOS)
    im.save(f"{OUT}/{id}_thumb.webp", quality=90, method=6)
    print(id, flush=True)
