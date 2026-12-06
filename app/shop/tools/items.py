"""All accessory models. Each builder returns a Scene in its slot frame.

Slot frames (anchor = image centre, slot width = 1 unit):
  eyes : midpoint between the eyes, width = glasses width.       occluder: head behind the face
  head : top of the head, width = head width.                     occluder: head sphere below
  neck : centre of the neck band, width = body width there.       occluder: neck/body column
  chest: centre of the badge on the left chest, width = badge size.
"""
import numpy as np
from clay import *
from clay import _len

def squash(fn, s):
    s = np.array(s, float)
    def f(p, **kw): return fn(p / s, **kw) * s.min()
    return f

def round_cone(p, a, b, r1, r2):
    a, b = np.array(a, float), np.array(b, float)
    ba = b - a; l2 = ba @ ba; rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1.0 / l2
    pa = p - a; y = pa @ ba; z = y - l2
    x2v = pa * l2 - np.outer(y, ba); x2 = (x2v * x2v).sum(-1)
    y2 = y * y * l2; z2 = z * z * l2
    k = np.sign(rr) * rr * rr * x2
    out = np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - r2,
          np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - r1,
                   (np.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1))
    return out

# ---------------- occluders ----------------
def occ_head_eyes(s):
    o = s.mat("#000000", occ=True)
    s.add(P_ellip, o, t=(0, 0.06, -0.62), r=(0.6, 0.62, 0.58))
def occ_head_top(s):
    o = s.mat("#000000", occ=True)
    s.add(P_ellip, o, t=(0, -0.52, -0.02), r=(0.5, 0.52, 0.48))
def occ_neck(s):
    o = s.mat("#000000", occ=True)
    s.add(P_ellip, o, t=(0, 0, -0.02), r=(0.5, 1.2, 0.44))

# ---------------- glasses / sunglasses ----------------
SHAPES = {
    "wayfarer": lambda q: sd_rbox2(q, (0.21, 0.155), 0.075),
    "horn": lambda q: sd_rbox2(q, (0.2, 0.16), 0.08),
    "round": lambda q: sd_circle2(q, 0.175),
    "square": lambda q: sd_rbox2(q, (0.2, 0.145), 0.035),
    "heart": lambda q: sd_heart2(q * np.array([1, 1]) + np.array([0, 0.02]), 0.34),
    "star": lambda q: sd_star2(q, 0.225, 5, 2.4),
}

def glasses(shape, frame, lens, thick=0.03, depth=0.035, lens_alpha=0.2, lens_gloss=0.55, frame_gloss=0.15, sun=False):
    s = Scene()
    fm = s.mat(frame, gloss=frame_gloss, fuzz=0.5)
    lm = s.mat(lens, gloss=lens_gloss, alpha=lens_alpha, fuzz=0.0)
    f2 = SHAPES[shape]
    for sx in (-1, 1):
        cx = 0.265 * sx
        tilt = 8 * sx if shape in ("heart", "star") else 0
        R = rot(0, -10 * sx, tilt)
        s.add(lambda p, f2=f2: P_ring2(p, f2, thick, depth, min(thick, depth) * 0.9), fm, t=(cx, 0, 0), R=R)
        s.add(lambda p, f2=f2: P_extrude(p, f2, 0.008, 0.006), lm, t=(cx, 0, -0.004), R=R)
        # arm
        s.add(P_capsule, fm, a=(0.47 * sx, 0.04, -0.03), b=(0.53 * sx, 0.03, -0.7), r=thick * 0.6)
        s.add(P_sphere, fm, t=(0.465 * sx, 0.04, -0.01), r=thick * 0.85)    # hinge
    # bridge
    xb = 0.265 - (0.2 if shape not in ("round",) else 0.175) - thick * 0.3
    for sx in (-1, 1):
        s.add(P_capsule, fm, a=(xb * sx, 0.04, 0.0), b=(0.035 * sx, 0.075, 0.01), r=thick * 0.62)
    s.add(P_capsule, fm, a=(-0.035, 0.075, 0.01), b=(0.035, 0.075, 0.01), r=thick * 0.62)
    if True:
        hlm = s.mat("#ffffff", gloss=0.0, alpha=0.75, fuzz=0)
        for sx in (-1, 1):
            s.add(P_ellip, hlm, t=(0.265 * sx - 0.07, 0.055, 0.012), R=rot(0, -10 * sx, 35), r=(0.05, 0.016, 0.004))
    occ_head_eyes(s)
    return s

def bridge_fix(s): return s

# ---------------- ribbon (bow) ----------------
def ribbon(color, knot=None, dots=None):
    s = Scene()
    stripes = None
    if dots:
        dc = np.array([int(dots[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0
        def stripes(P, base, dc=dc):
            q = (P - np.array([0.2, 0.0, 0.1])) * 15
            g = np.abs(q - np.round(q))
            m = _len(g[:, :2]) < 0.19
            base = base.copy(); base[m] = dc ** 2.2; return base
    m = s.mat(color, gloss=0.12, stripes=stripes)
    k = s.mat(knot or color, gloss=0.12)
    C = np.array([0.24, -0.1, 0.16]); R = rot(-10, 0, -22); K = 1.3
    def add(fn, mat, t, Rl=None, **kw):
        g = lambda p, fn=fn, kw=kw: fn(p / K, **kw) * K
        s.add(g, mat, t=C + R @ np.array(t, float) * K, R=R @ (np.eye(3) if Rl is None else Rl))
    for sx in (-1, 1):
        add(squash(round_cone, (1, 1, 0.55)), m, (0, 0.0, 0), a=(0.04 * sx, 0, 0), b=(0.2 * sx, 0.05, 0), r1=0.05, r2=0.105)
        add(squash(round_cone, (1, 1, 0.5)), m, (0, 0, -0.005), a=(0.03 * sx, -0.02, 0), b=(0.12 * sx, -0.19, 0), r1=0.04, r2=0.05)
    add(P_ellip, k, (0, 0, 0.015), r=(0.062, 0.07, 0.06))
    occ_head_top(s)
    return s

# ---------------- flower crown ----------------
def flower(s, center, normal, up, petal, core, r=0.07, n=5, rot0=0.0):
    nrm = np.array(normal, float); nrm /= np.linalg.norm(nrm)
    u = np.cross(up, nrm); u /= np.linalg.norm(u); v = np.cross(nrm, u)
    B = np.stack([u, v, nrm], 1)          # local->world
    for i in range(n):
        a = rot0 + 2 * np.pi * i / n
        d = np.array([np.cos(a), np.sin(a), 0])
        Rl = B @ rot(0, 0, np.degrees(a))
        s.add(P_ellip, petal, t=np.array(center) + B @ (d * r * 0.62), R=Rl, r=(r * 0.62, r * 0.42, r * 0.22))
    s.add(P_sphere, core, t=np.array(center) + nrm * 0.012, r=r * 0.33)

def crown(colors, core="#ffd45e", leaf="#7cbf6a"):
    s = Scene()
    vine = s.mat("#6fae5c", gloss=0.08)
    lf = s.mat(leaf, gloss=0.08)
    cm = s.mat(core, gloss=0.1)
    pm = [s.mat(c, gloss=0.1) for c in colors]
    T = rot(-12, 0, 0); C = np.array([0, -0.2, 0.0]); Rr = 0.41
    s.add(lambda p: P_torus(p, Rr, 0.032), vine, t=C, R=T)
    n = 9
    for i in range(n):
        a = 2 * np.pi * i / n + 0.15
        loc = np.array([np.sin(a) * Rr, 0.0, np.cos(a) * Rr])
        out = np.array([np.sin(a), 0.75, np.cos(a)])
        c = C + T @ loc
        flower(s, c + T @ (out * 0.03), T @ out, T @ np.array([0, 1, 0.0]) if abs(out[1]) < 0.9 else np.array([1, 0, 0]),
               pm[i % len(pm)], cm, r=0.125 if i % 2 == 0 else 0.105, rot0=i * 0.7)
        # leaf between flowers
        b = a + np.pi / n
        ll = C + T @ np.array([np.sin(b) * (Rr + 0.03), 0.0, np.cos(b) * (Rr + 0.03)])
        s.add(P_ellip, lf, t=ll, R=T @ rot(0, np.degrees(b) + 90, 25), r=(0.07, 0.024, 0.034))
    occ_head_top(s)
    return s

# ---------------- scarf ----------------
def scarf(color, band="#fff6ea"):
    s = Scene()
    c = np.array([int(color[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0
    bc = np.array([int(band[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0
    def ribs(P, base):
        a = np.arctan2(P[:, 0], P[:, 2])
        k = 0.92 + 0.08 * np.cos(a * 46)
        return base * k[:, None]
    def tail_ribs(P, base):
        base = base * (0.93 + 0.07 * np.cos(P[:, 0] * 90))[:, None]
        y = P[:, 1]
        m = ((y < -0.33) & (y > -0.37)) | ((y < -0.41) & (y > -0.45))
        base = base.copy(); base[m] = bc ** 2.2
        return base
    m = s.mat(color, gloss=0.05, fuzz=1.4, stripes=ribs)
    tm = s.mat(color, gloss=0.05, fuzz=1.4, stripes=tail_ribs)
    s.add(lambda p: P_torus(p, 0.5, 0.062, sy=1.35), m, t=(0, 0, -0.02), R=np.diag([1, 1, 0.9]) @ np.eye(3))
    # knot + two hanging ends at the front right
    s.add(P_ellip, m, t=(-0.2, -0.03, 0.45), r=(0.085, 0.08, 0.07))
    s.add(P_rbox, tm, t=(-0.25, -0.27, 0.44), R=rot(-12, 0, -6), b=(0.085, 0.2, 0.035), r=0.03)
    s.add(P_rbox, tm, t=(-0.13, -0.24, 0.47), R=rot(-14, 0, 10), b=(0.08, 0.18, 0.035), r=0.03)
    fr = s.mat(color, gloss=0.04, fuzz=1.4)
    for x in (-0.05, -0.017, 0.017, 0.05):
        s.add(P_capsule, fr, a=(-0.25 + x, -0.47, 0.42), b=(-0.25 + x * 1.2, -0.52, 0.4), r=0.013)
    occ_neck(s)
    return s

# ---------------- mouse plush (머리 위 생쥐) ----------------
def mouse():
    s = Scene()
    fur = s.mat("#e6cba6", gloss=0.04, fuzz=1.5)
    belly = s.mat("#fbf1e2", gloss=0.04, fuzz=1.5)
    pink = s.mat("#f2b0b4", gloss=0.08)
    nose = s.mat("#e98f96", gloss=0.2)
    eye = s.mat("#2a2220", gloss=0.7, fuzz=0)
    tail = s.mat("#efb7b4", gloss=0.08, fuzz=0.6)
    K = 1.4; Y = -0.07
    _add = s.add
    def add(fn, mat, t=(0, 0, 0), R=None, **kw):
        g = lambda p, fn=fn, kw=kw: fn(p / K, **kw) * K
        _add(g, mat, t=np.array(t, float) * K, R=R)
    add(P_ellip, fur, t=(0, Y + 0.13, -0.02), r=(0.17, 0.16, 0.16))          # body (sitting)
    add(P_ellip, belly, t=(0, Y + 0.11, 0.07), r=(0.12, 0.12, 0.1))
    add(P_ellip, fur, t=(0, Y + 0.33, 0.03), r=(0.15, 0.13, 0.13))           # head
    add(P_ellip, belly, t=(0, Y + 0.29, 0.13), r=(0.08, 0.06, 0.05))         # muzzle
    for sx in (-1, 1):
        add(P_ellip, fur, t=(0.15 * sx, Y + 0.46, 0.0), R=rot(0, 0, -25 * sx), r=(0.1, 0.1, 0.03))     # round ears
        add(P_ellip, pink, t=(0.15 * sx, Y + 0.46, 0.018), R=rot(0, 0, -25 * sx), r=(0.068, 0.068, 0.02))
        add(P_sphere, eye, t=(0.06 * sx, Y + 0.35, 0.14), r=0.024)
        add(P_ellip, pink, t=(0.1 * sx, Y + 0.29, 0.12), r=(0.03, 0.018, 0.015))                       # blush
        add(P_ellip, belly, t=(0.045 * sx, Y + 0.17, 0.15), r=(0.032, 0.03, 0.028))                    # paws together
        add(P_ellip, belly, t=(0.09 * sx, Y + 0.0, 0.1), r=(0.045, 0.025, 0.06))                       # feet
    add(P_sphere, nose, t=(0, Y + 0.305, 0.18), r=0.02)
    # tail curling round the side and back
    pts = [(0.0, Y + 0.03, -0.16), (0.12, Y + 0.0, -0.2), (0.22, Y + 0.02, -0.12), (0.26, Y + 0.08, 0.0), (0.22, Y + 0.14, 0.08)]
    for a, b in zip(pts, pts[1:]):
        add(P_capsule, tail, a=a, b=b, r=0.018)
    occ_head_top(s)
    return s

# ---------------- badges ----------------
def badge(kind):
    s = Scene()
    gold = s.mat("#e7b84b", gloss=0.45, fuzz=0.3)
    if kind == "heart":
        f = lambda q: sd_heart2(q + np.array([0, 0.03]), 0.78)
        front = s.mat("#ef5a6f", gloss=0.25, fuzz=0.4)
        s.add(lambda p: P_extrude(p, lambda q: f(q) - 0.06, 0.05, 0.035), gold)
        s.add(lambda p: P_extrude(p, f, 0.08, 0.05), front, t=(0, 0, 0.02))
        hl = s.mat("#ffd0d6", gloss=0.3, fuzz=0.2)
        s.add(P_ellip, hl, t=(-0.17, 0.12, 0.09), R=rot(0, 0, 35), r=(0.07, 0.04, 0.02))
    elif kind == "wing":
        white = s.mat("#ffffff", gloss=0.2, fuzz=0.6)
        sky = s.mat("#bfe3f7", gloss=0.2, fuzz=0.6)
        def wing2(q):
            d = 1e9
            for i, (L, a, w) in enumerate([(0.62, 18, 0.11), (0.56, 2, 0.1), (0.46, -14, 0.095), (0.34, -30, 0.085)]):
                ar = np.radians(a)
                a0 = np.array([-0.28, 0.12 - i * 0.02]); a1 = a0 + L * np.array([np.cos(ar), np.sin(ar)])
                pa = q - a0; ba = a1 - a0
                h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
                d = np.minimum(d, _len(pa - ba * h[:, None]) - w * (1 - 0.25 * h))
            d = np.minimum(d, _len(q - np.array([-0.26, 0.1])) - 0.17)
            return d
        s.add(lambda p: P_extrude(p, lambda q: wing2(q) - 0.05, 0.05, 0.035), gold)
        def wing_col(P, base):
            # feather lines
            ang = np.arctan2(P[:, 1] - 0.1, P[:, 0] + 0.28)
            k = np.cos(ang * 18) > 0.85
            base = base.copy(); base[k] = (np.array([0.75, 0.88, 0.96])) ** 2.2
            return base
        wm = s.mat("#ffffff", gloss=0.2, fuzz=0.5, stripes=wing_col)
        s.add(lambda p: P_extrude(p, wing2, 0.075, 0.05), wm, t=(0, 0, 0.02))
    elif kind == "paw":
        base = s.mat("#fff3e2", gloss=0.2, fuzz=0.6)
        pad = s.mat("#8a5a44", gloss=0.2, fuzz=0.6)
        s.add(lambda p: P_cyl(p, 0.46, 0.05, 0.035), gold, R=rot(90, 0, 0))
        s.add(lambda p: P_cyl(p, 0.4, 0.07, 0.05), base, t=(0, 0, 0.02), R=rot(90, 0, 0))
        s.add(P_ellip, pad, t=(0, -0.1, 0.09), r=(0.17, 0.13, 0.05))
        for x, y, r in [(-0.2, 0.08, 0.065), (-0.075, 0.18, 0.07), (0.075, 0.18, 0.07), (0.2, 0.08, 0.065)]:
            s.add(P_ellip, pad, t=(x, y, 0.09), r=(r, r * 1.15, 0.045))
    return s
