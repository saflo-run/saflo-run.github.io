"""Tiny SDF ray-marcher that renders soft clay/felt objects with alpha.

World units: the accessory's slot reference width = 1.0; the image covers [-1, 1] on both axes
around the anchor point (so the CSS width of the image = 2 x anchor width).
Objects face +z (toward the viewer in the front view), +y is up, +x is viewer's right in front view.
"""
import numpy as np
from PIL import Image

def rot(ax=0.0, ay=0.0, az=0.0):
    """local->world rotation (degrees), applied z, then x, then y."""
    ax, ay, az = np.radians([ax, ay, az])
    cx, sx, cy, sy, cz, sz = np.cos(ax), np.sin(ax), np.cos(ay), np.sin(ay), np.cos(az), np.sin(az)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Ry @ Rx @ Rz

def _len(v): return np.sqrt((v * v).sum(-1))

# ---- 2D shapes (for extrusions) ----
def sd_circle2(p, r): return _len(p) - r
def sd_rbox2(p, b, r):
    q = np.abs(p) - (np.array(b) - r)
    return _len(np.maximum(q, 0)) + np.minimum(np.maximum(q[..., 0], q[..., 1]), 0) - r
def sd_heart2(p, s):
    # heart pointing down, roughly size s (width ~ 1.1 s)
    p = p / s
    x = np.abs(p[..., 0]); y = p[..., 1] + 0.55
    pp = np.stack([x, y], -1)
    a = pp - np.array([0.25, 0.75]); d1 = _len(a) - np.sqrt(2) / 4
    m = 0.5 * np.maximum(x + y, 0)
    b = np.stack([x - m, y - m], -1); d2 = _len(b)
    c = pp - np.array([0.0, 1.0]); d3 = _len(c)
    upper = (y + x) > 1.0
    d = np.where(upper, d1, np.minimum(d3, d2) * np.sign(x - y))
    return d * s
def sd_star2(p, r, n=5, m=2.3):
    # inigo quilez star
    an = np.pi / n; en = np.pi / m
    acs = np.array([np.cos(an), np.sin(an)]); ecs = np.array([np.cos(en), np.sin(en)])
    x, y = p[..., 0], p[..., 1]
    ang = np.arctan2(x, y)  # rotate so a point is up
    bn = np.mod(ang, 2 * an) - an
    l = np.sqrt(x * x + y * y)
    q = np.stack([l * np.cos(bn), l * np.abs(np.sin(bn))], -1)
    q = q - r * acs
    t = np.clip(-(q @ ecs), 0, r * acs[1] / ecs[1])
    q = q + ecs * t[..., None]
    return _len(q) * np.sign(q[..., 0])

# ---- 3D primitives (local space) ----
def P_sphere(p, r): return _len(p) - r
def P_ellip(p, r):
    r = np.array(r); k0 = _len(p / r); k1 = _len(p / (r * r))
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-6)
def P_capsule(p, a, b, r):
    a, b = np.array(a), np.array(b); pa = p - a; ba = b - a
    h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
    return _len(pa - ba * h[..., None]) - r
def P_rbox(p, b, r):
    q = np.abs(p) - (np.array(b) - r)
    return _len(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def P_torus(p, R, r, sy=1.0):
    q = np.stack([_len(p[..., [0, 2]]) - R, p[..., 1] / sy], -1)
    return (_len(q) - r) * min(1.0, sy)
def P_cyl(p, r, h, rr=0.0):
    d = np.stack([_len(p[..., [0, 2]]) - r + rr, np.abs(p[..., 1]) - h + rr], -1)
    return np.minimum(d.max(-1), 0) + _len(np.maximum(d, 0)) - rr
def P_extrude(p, f2, h, r):
    d2 = f2(p[..., :2])
    w = np.stack([d2 + r, np.abs(p[..., 2]) - h + r], -1)
    return np.minimum(w.max(-1), 0) + _len(np.maximum(w, 0)) - r
def P_ring2(p, f2, thick, h, r):
    """outline of a 2D shape (frame): |d2| - thick, extruded."""
    return P_extrude(p, lambda q: np.abs(f2(q)) - thick, h, r)


class Scene:
    def __init__(self):
        self.objs = []      # (fn, R, t, mat)
        self.mats = []
    def mat(self, color, gloss=0.08, alpha=1.0, occ=False, fuzz=1.0, stripes=None):
        c = np.array([int(color[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0 if isinstance(color, str) else np.array(color)
        self.mats.append(dict(c=c ** 2.2, gloss=gloss, alpha=alpha, occ=occ, fuzz=fuzz, stripes=stripes))
        return len(self.mats) - 1
    def add(self, fn, mat, t=(0, 0, 0), R=None, **kw):
        self.objs.append((lambda q, fn=fn, kw=kw: fn(q, **kw), np.eye(3) if R is None else R, np.array(t, float), mat))
    def sdf(self, P, want_mat=False, skip_occ=False):
        best = np.full(P.shape[0], 1e9); mid = np.zeros(P.shape[0], int)
        for fn, R, t, m in self.objs:
            if skip_occ and self.mats[m]["occ"]: continue
            d = fn((P - t) @ R)
            if want_mat:
                better = d < best; mid[better] = m
            best = np.minimum(best, d)
        return (best, mid) if want_mat else best


def hash3(p):
    p = np.floor(p).astype(np.int64)
    h = (p[..., 0] * 73856093) ^ (p[..., 1] * 19349663) ^ (p[..., 2] * 83492791)
    h = (h ^ (h >> 13)) * 1274126177
    return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0
def vnoise(p):
    i = np.floor(p); f = p - i; f = f * f * (3 - 2 * f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out = out + w * hash3(i + np.array([dx, dy, dz]))
    return out


VIEWS = {   # (yaw degrees: camera goes around +y; 0 = front; 90 = camera on +x side), elevation degrees
    "front": (0, 6), "side": (90, 6), "back": (180, 6), "thumb": (-28, 16),
}

def render(scene, view="front", size=256, ss=2, span=1.0, center=(0, 0), out=None, no_occ=False, key=(-0.45, 0.75, 0.6)):
    yaw, el = VIEWS[view] if isinstance(view, str) else view
    yr, er = np.radians(yaw), np.radians(el)
    fwd = -np.array([np.sin(yr) * np.cos(er), np.sin(er), np.cos(yr) * np.cos(er)])
    right = np.cross(fwd, [0, 1, 0]); right /= np.linalg.norm(right)
    up = np.cross(right, fwd)
    N = size * ss
    u = (np.arange(N) + 0.5) / N * 2 - 1
    U, V = np.meshgrid(u, -u)
    U = U * span + center[0]; V = V * span + center[1]
    O = (U.reshape(-1, 1) * right + V.reshape(-1, 1) * up) - fwd * 3.0
    D = np.broadcast_to(fwd, O.shape)
    t = np.zeros(O.shape[0]); hit = np.zeros(O.shape[0], bool); alive = np.ones(O.shape[0], bool)
    idx = np.arange(O.shape[0])
    for _ in range(220):
        a = idx[alive]
        if a.size == 0: break
        d = scene.sdf(O[a] + D[a] * t[a, None], skip_occ=no_occ)
        t[a] += d * 0.85
        h = d < 0.0008; hit[a[h]] = True
        dead = h | (t[a] > 6.0); alive[a[dead]] = False
    rgba = np.zeros((O.shape[0], 4))
    hi = idx[hit]
    P = O[hi] + D[hi] * t[hi, None]
    _, mid = scene.sdf(P, want_mat=True, skip_occ=no_occ)
    e = 0.0015
    n = np.stack([scene.sdf(P + np.array(v) * e, skip_occ=no_occ) - scene.sdf(P - np.array(v) * e, skip_occ=no_occ)
                  for v in ([1, 0, 0], [0, 1, 0], [0, 0, 1])], -1)
    n /= np.maximum(_len(n)[:, None], 1e-9)
    # felt grain: jitter normal a little
    fz = np.array([scene.mats[m]["fuzz"] for m in mid])
    jit = np.stack([vnoise(P * 140 + k * 17.3) - 0.5 for k in range(3)], -1)
    n = n + jit * 0.22 * fz[:, None]; n /= _len(n)[:, None]
    # ambient occlusion
    ao = np.ones(len(P))
    for i, h in enumerate([0.012, 0.03, 0.06, 0.1, 0.16]):
        ao -= (h - scene.sdf(P + n * h, skip_occ=no_occ)).clip(0) * (0.75 ** i) * 3.2
    ao = ao.clip(0.25, 1)
    L = key[0] * right + key[1] * up - key[2] * fwd; L = L / np.linalg.norm(L)
    ndl = n @ L
    diff = ((ndl + 0.35) / 1.35).clip(0, 1) ** 1.3                # wrapped diffuse (soft clay)
    FL = 0.6 * right + 0.1 * up - 0.8 * fwd; FL = FL / np.linalg.norm(FL)
    fill = ((n @ FL + 0.5) / 1.5).clip(0, 1) * 0.28
    sky = (0.5 + 0.5 * n[:, 1]) * 0.32 + 0.12
    vdir = -fwd
    rim = (1 - (n @ vdir).clip(0, 1)) ** 3 * 0.18
    base = np.stack([scene.mats[m]["c"] for m in mid])
    # stripes (knit ribs / colour bands): function of local position
    for k, m in enumerate(scene.mats):
        if m["stripes"] is None: continue
        sel = mid == k
        if sel.any(): base[sel] = m["stripes"](P[sel], base[sel])
    gnoise = (vnoise(P * 90) - 0.5) * 0.10 * fz
    base = (base * (1 + gnoise[:, None])).clip(0, 1)
    col = base * (diff[:, None] * 1.05 + fill[:, None] + sky[:, None]) * ao[:, None] + rim[:, None] * base
    gl = np.array([scene.mats[m]["gloss"] for m in mid])
    hv = L + vdir; hv /= np.linalg.norm(hv)
    spec = (n @ hv).clip(0, 1) ** (12 + 200 * gl) * gl * 2.2
    col = col + spec[:, None] * ao[:, None]
    alpha = np.array([scene.mats[m]["alpha"] for m in mid])
    alpha = np.maximum(alpha, spec.clip(0, 1) * 0.9 * (alpha < 1))
    occ = np.array([scene.mats[m]["occ"] for m in mid])
    alpha[occ] = 0
    col = col.clip(0, 1) ** (1 / 2.2)
    rgba[hi, :3] = col; rgba[hi, 3] = alpha
    img = rgba.reshape(N, N, 4)
    # premultiplied downsample
    pm = img.copy(); pm[..., :3] *= pm[..., 3:4]
    pm = pm.reshape(size, ss, size, ss, 4).mean((1, 3))
    a = pm[..., 3:4]
    rgb = np.where(a > 1e-4, pm[..., :3] / np.maximum(a, 1e-4), 0)
    im = Image.fromarray((np.concatenate([rgb, a], -1) * 255).round().clip(0, 255).astype(np.uint8), "RGBA")
    if out: im.save(out, quality=90, method=6) if out.endswith(".webp") else im.save(out)
    return im
