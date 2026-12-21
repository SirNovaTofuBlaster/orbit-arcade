"""Procedural space art for Orbit Estates: lit planets, moons, a star, and a nebula.
Usage: python3 space.py OUTDIR [names...]"""
import sys, os, math
import numpy as np
from PIL import Image

# ---------------- noise ----------------
class Noise:
    def __init__(self, seed):
        r = np.random.default_rng(seed)
        self.perm = np.concatenate([r.permutation(256)] * 2).astype(np.int32)
        self.vals = r.random(256).astype(np.float32)

    def n3(self, x, y, z):
        p = self.perm; v = self.vals
        xi = np.floor(x).astype(np.int32); yi = np.floor(y).astype(np.int32); zi = np.floor(z).astype(np.int32)
        xf = (x - xi).astype(np.float32); yf = (y - yi).astype(np.float32); zf = (z - zi).astype(np.float32)
        xi &= 255; yi &= 255; zi &= 255
        u = xf * xf * (3 - 2 * xf); w = yf * yf * (3 - 2 * yf); t = zf * zf * (3 - 2 * zf)
        def h(a, b, c):
            return v[p[p[p[a] + b] + c] & 255]
        x1 = (xi + 1) & 255; y1 = (yi + 1) & 255; z1 = (zi + 1) & 255
        c000 = h(xi, yi, zi); c100 = h(x1, yi, zi); c010 = h(xi, y1, zi); c110 = h(x1, y1, zi)
        c001 = h(xi, yi, z1); c101 = h(x1, yi, z1); c011 = h(xi, y1, z1); c111 = h(x1, y1, z1)
        a = c000 + u * (c100 - c000); b = c010 + u * (c110 - c010)
        c = c001 + u * (c101 - c001); d = c011 + u * (c111 - c011)
        e = a + w * (b - a); f = c + w * (d - c)
        return e + t * (f - e)

    def fbm(self, x, y, z, octaves=6, lac=2.03, gain=0.5, ridged=False):
        s = np.zeros_like(x, dtype=np.float32); amp = 0.5; norm = 0
        for o in range(octaves):
            n = self.n3(x + o * 17.3, y - o * 9.1, z + o * 5.7)
            if ridged:
                n = 1 - np.abs(n * 2 - 1); n = n * n
            s += amp * n; norm += amp
            x = x * lac; y = y * lac; z = z * lac; amp *= gain
        return s / norm

def ramp(v, stops):
    """stops: list of (pos, (r,g,b)) with rgb 0..255"""
    pos = [s[0] for s in stops]
    out = np.stack([np.interp(v, pos, [s[1][k] for s in stops]) for k in range(3)], -1)
    return out / 255.0

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

# ---------------- planet ----------------
LIGHT = np.array([-0.62, -0.48, 0.62]); LIGHT /= np.linalg.norm(LIGHT)

def rot_y(x, y, z, a):
    c, s = math.cos(a), math.sin(a)
    return c * x + s * z, y, -s * x + c * z

def rot_x(x, y, z, a):
    c, s = math.cos(a), math.sin(a)
    return x, c * y - s * z, s * y + c * z

def planet(size, kind, seed, pad=0.22, ring=None, tilt=0.35, spin=0.0, light=LIGHT):
    N = Noise(seed); N2 = Noise(seed + 101)
    R = size / 2 / (1 + pad)
    ys, xs = np.mgrid[0:size, 0:size].astype(np.float32)
    # 2x2 supersample of the disc edge by computing at center and using analytic AA
    X = (xs + 0.5 - size / 2) / R; Y = (ys + 0.5 - size / 2) / R
    r2 = X * X + Y * Y; r = np.sqrt(r2)
    inside = r2 <= 1
    Z = np.sqrt(np.clip(1 - r2, 0, 1))
    # normals in view space (y down), rotate into planet space for texturing
    px, py, pz = rot_x(X, Y, Z, tilt)
    px, py, pz = rot_y(px, py, pz, spin)
    ndl = X * light[0] + Y * light[1] + Z * light[2]
    lit = smooth(-0.18, 0.42, ndl)
    col = np.zeros((size, size, 3), np.float32)
    atmo = None; atmo_k = 0; clouds = 0; spec = 0; night = None; bump = None; bump_k = 0.04

    if kind == 'rust':  # Scrapyard: rocky, rusty, cratered
        h = N.fbm(px * 2.2, py * 2.2, pz * 2.2, 7)
        cr = N2.fbm(px * 5, py * 5, pz * 5, 5, ridged=True)
        bump = h * 0.8 + cr * 0.5
        col = ramp(h * 0.8 + cr * 0.35, [(0.2, (60, 34, 24)), (0.42, (122, 72, 45)), (0.55, (168, 104, 62)), (0.7, (196, 140, 96)), (0.9, (226, 190, 150))])
        atmo = (210, 140, 90); atmo_k = 0.35
    elif kind == 'ocean':  # Hydroponics: water world with green islands and clouds
        h = N.fbm(px * 1.8, py * 1.8, pz * 1.8, 7)
        land = smooth(0.54, 0.58, h)
        sea = ramp(h, [(0.2, (6, 32, 70)), (0.45, (14, 74, 128)), (0.56, (40, 140, 170))])
        ground = ramp(h, [(0.56, (60, 120, 70)), (0.66, (40, 96, 52)), (0.8, (120, 130, 90))])
        col = sea * (1 - land[..., None]) + ground * land[..., None]
        spec = (1 - land) * 0.9
        clouds = smooth(0.52, 0.7, N2.fbm(px * 2.6 + 3, py * 4.5, pz * 2.6, 6))
        atmo = (110, 190, 255); atmo_k = 1.0
    elif kind == 'city':  # Neon Quarter: dark ecumenopolis with neon lights on the night side
        h = N.fbm(px * 3, py * 3, pz * 3, 6)
        col = ramp(h, [(0.3, (26, 22, 40)), (0.6, (58, 50, 78)), (0.8, (96, 86, 116))])
        grid = N2.fbm(px * 34, py * 34, pz * 34, 3)
        streets = N2.fbm(px * 9, py * 9, pz * 9, 3, ridged=True)
        night = (smooth(0.64, 0.72, grid) * 0.7 + smooth(0.9, 0.97, streets) * 0.8) * smooth(0.35, 0.6, h)
        night_col = np.array([1.0, 0.36, 0.78])
        atmo = (240, 120, 210); atmo_k = 0.8
    elif kind == 'gas':  # Freight Yards: orange banded gas giant
        warp = N.fbm(px * 2.2, py * 6, pz * 2.2, 5)
        b = py * 6 + warp * 1.1
        streak = N2.fbm(px * 1.2, py * 22, pz * 1.2, 5)
        bands = 0.5 + 0.35 * np.sin(b * 2.4) + (streak - 0.5) * 0.9
        col = ramp(bands, [(0.0, (120, 52, 20)), (0.3, (196, 106, 44)), (0.5, (236, 168, 98)), (0.7, (250, 214, 160)), (1.0, (180, 90, 40))])
        atmo = (255, 190, 120); atmo_k = 0.7
    elif kind == 'icegiant':  # Zero-G Lounge: pale teal ice giant
        warp = N.fbm(px * 2, py * 5, pz * 2, 4)
        b = py * 4 + warp * 0.8
        streak = N2.fbm(px * 1.2, py * 16, pz * 1.2, 4)
        bands = 0.5 + 0.22 * np.sin(b * 2.0) + (streak - 0.5) * 0.6
        col = ramp(bands, [(0.0, (40, 110, 140)), (0.4, (100, 190, 200)), (0.6, (170, 225, 225)), (1.0, (220, 246, 240))])
        atmo = (150, 230, 240); atmo_k = 0.9
    elif kind == 'lava':  # Sunward Side: scorched world, glowing cracks
        h = N.fbm(px * 2.4, py * 2.4, pz * 2.4, 7)
        cracks = N2.fbm(px * 4, py * 4, pz * 4, 5, ridged=True)
        bump = h * 0.6 + cracks * 0.5
        col = ramp(h, [(0.3, (36, 18, 16)), (0.55, (80, 34, 26)), (0.8, (130, 70, 50))])
        glow = smooth(0.62, 0.86, cracks)
        night = glow; night_col = np.array([1.0, 0.42, 0.12])
        col = col + glow[..., None] * np.array([0.9, 0.25, 0.05]) * 0.6
        atmo = (255, 110, 60); atmo_k = 0.6
    elif kind == 'desert':  # Gold Belt: golden desert world
        h = N.fbm(px * 2, py * 2, pz * 2, 7)
        dunes = N2.fbm(px * 6, py * 9, pz * 6, 4)
        bump = h * 0.6 + dunes * 0.4
        col = ramp(h * 0.8 + dunes * 0.3, [(0.25, (120, 82, 30)), (0.45, (196, 146, 60)), (0.6, (232, 192, 104)), (0.8, (248, 226, 170))])
        atmo = (255, 220, 140); atmo_k = 0.6
    elif kind == 'jungle':  # Biodomes: lush green world
        h = N.fbm(px * 2, py * 2, pz * 2, 7)
        land = smooth(0.42, 0.46, h)
        sea = ramp(h, [(0.2, (8, 40, 50)), (0.44, (20, 90, 96))])
        ground = ramp(h, [(0.46, (30, 96, 46)), (0.6, (52, 132, 60)), (0.75, (96, 150, 80)), (0.9, (180, 190, 150))])
        col = sea * (1 - land[..., None]) + ground * land[..., None]
        spec = (1 - land) * 0.6
        clouds = smooth(0.55, 0.72, N2.fbm(px * 3, py * 3, pz * 3, 6)) * 0.9
        atmo = (140, 230, 180); atmo_k = 0.9
    elif kind == 'ice':  # Command Deck: icy blue world
        h = N.fbm(px * 2.2, py * 2.2, pz * 2.2, 7)
        fr = N2.fbm(px * 6, py * 6, pz * 6, 5, ridged=True)
        bump = h * 0.5 + fr * 0.5; bump_k = 0.022
        col = ramp(h * 0.7 + fr * 0.3, [(0.25, (40, 70, 140)), (0.45, (90, 130, 200)), (0.6, (170, 200, 240)), (0.8, (236, 244, 255))])
        spec = 0.4
        atmo = (140, 170, 255); atmo_k = 0.9
    elif kind == 'moon':  # Airlock: dark grey cratered moon
        h = N.fbm(px * 2.5, py * 2.5, pz * 2.5, 7)
        cr = N2.fbm(px * 6, py * 6, pz * 6, 5, ridged=True)
        bump = h * 0.7 + cr * 0.6; bump_k = 0.03
        col = ramp(h * 0.7 + cr * 0.4, [(0.3, (40, 42, 48)), (0.55, (90, 92, 100)), (0.8, (150, 152, 160))])
        atmo = None
    elif kind == 'rock':  # Docks: pale moon
        h = N.fbm(px * 3, py * 3, pz * 3, 7)
        cr = N2.fbm(px * 7, py * 7, pz * 7, 4, ridged=True)
        bump = h * 0.6 + cr * 0.6; bump_k = 0.028
        col = ramp(h * 0.6 + cr * 0.4, [(0.3, (92, 96, 104)), (0.6, (150, 154, 162)), (0.85, (210, 212, 216))])
    else:
        raise ValueError(kind)

    if bump is not None:
        gy, gx = np.gradient(bump * R * bump_k)
        relief = 1 - (gx * light[0] + gy * light[1]) * 2.2
        lit = np.clip(lit * np.clip(relief, 0.35, 1.6), 0, 1.3)
    shade = lit[..., None]
    out = col * (0.04 + 0.96 * shade)
    if np.any(spec):
        hv = light + np.array([0, 0, 1.0]); hv /= np.linalg.norm(hv)
        ndh = np.clip(X * hv[0] + Y * hv[1] + Z * hv[2], 0, 1)
        out += (np.power(ndh, 40) * spec * lit)[..., None] * 0.7
    if np.any(clouds):
        c = clouds[..., None]
        out = out * (1 - c * 0.85) + c * 0.95 * (0.05 + 0.95 * shade)
    if night is not None:
        dark = 1 - smooth(-0.25, 0.15, ndl)
        out += (night * np.clip(dark + (0.25 if kind == 'lava' else 0), 0, 1))[..., None] * night_col * 0.95
    if atmo is not None:
        a = np.array(atmo) / 255.0
        rim = np.power(np.clip(1 - Z, 0, 1), 2.4) * smooth(-0.35, 0.5, ndl)
        out = out * (1 - rim[..., None] * 0.6 * atmo_k) + rim[..., None] * a * atmo_k
    # antialiased disc
    aa = np.clip((1 - r) * R + 0.5, 0, 1)
    alpha = aa
    rgb = out
    # outer halo
    if atmo is not None:
        a = np.array(atmo) / 255.0
        # halo brightness follows the light direction around the limb
        ang_l = np.clip((X * light[0] + Y * light[1]) / np.maximum(r, 1e-4) * 0.8 + 0.45, 0, 1.2)
        halo = np.exp(-np.maximum(r - 1, 0) * 22) * (r > 1) * ang_l * atmo_k * 0.9
        rgb = rgb * alpha[..., None] + a * halo[..., None] * (1 - alpha[..., None])
        alpha = np.clip(alpha + halo * (1 - alpha), 0, 1)
        rgb = np.where(alpha[..., None] > 0, rgb / np.maximum(alpha[..., None], 1e-4), 0)
    # rings
    if ring:
        rgb, alpha = add_ring(rgb, alpha, X, Y, Z, inside, ring, N, ndl)
    rgb = np.clip(rgb, 0, 1)
    img = np.dstack([rgb * 255, alpha * 255]).astype(np.uint8)
    return Image.fromarray(img, 'RGBA')

def add_ring(rgb, alpha, X, Y, Z, inside, ring, N, ndl):
    inner, outer, color, tiltr = ring
    # ring plane tilted: ellipse; compute ring-plane coords
    c, s = math.cos(-0.32), math.sin(-0.32)
    rx = c * X - s * Y; ry = (s * X + c * Y) / tiltr
    rr = np.sqrt(rx * rx + ry * ry)
    band = smooth(inner, inner + 0.04, rr) * (1 - smooth(outer - 0.06, outer, rr))
    tex = 0.3 + 0.75 * N.fbm(rr * 28, np.full_like(rr, 0.5), np.full_like(rr, 0.2), 4)
    gap = 1 - (smooth(0.0, 0.02, np.abs(rr - (inner + (outer - inner) * 0.62))) < 0.5) * 0.8
    ra = np.clip(band * tex * gap, 0, 1) * 0.95
    front = ry > 0  # lower half of ellipse is in front of the planet
    behind = inside & ~front
    ra = np.where(behind, 0, ra)
    # planet shadow on ring (rough): darken ring parts opposite the light
    shadow = smooth(0.0, 0.25, (rx * 0.6 + 1.2))
    rc = np.array(color) / 255.0
    ring_rgb = rc * (0.35 + 0.65 * shadow[..., None])
    out_a = ra + alpha * (1 - ra)
    out_rgb = (ring_rgb * ra[..., None] + rgb * alpha[..., None] * (1 - ra[..., None])) / np.maximum(out_a[..., None], 1e-4)
    return out_rgb, out_a

# ---------------- star ----------------
def star(size, seed, core=(255, 244, 214), mid=(255, 186, 90), edge=(255, 110, 40)):
    N = Noise(seed)
    ys, xs = np.mgrid[0:size, 0:size].astype(np.float32)
    X = (xs - size / 2) / (size / 2); Y = (ys - size / 2) / (size / 2)
    r = np.sqrt(X * X + Y * Y); ang = np.arctan2(Y, X)
    Rs = 0.42
    disc = np.clip((Rs - r) * size / 2 + 0.5, 0, 1)
    gran = N.fbm(X * 9, Y * 9, np.full_like(X, 0.3), 5)
    surf = ramp(np.clip(1 - r / Rs, 0, 1) * 0.8 + gran * 0.35, [(0.0, edge), (0.35, mid), (0.75, core), (1.0, (255, 255, 250))])
    rays = N.fbm(np.cos(ang) * 3, np.sin(ang) * 3, r * 2.5, 5)
    corona = np.exp(-np.maximum(r - Rs, 0) * (7 - rays * 4)) * (r > Rs * 0.98)
    cc = np.array(mid) / 255.0
    a = np.clip(disc + corona * 0.9, 0, 1)
    rgb = (surf * disc[..., None] + cc * corona[..., None] * (1 - disc[..., None])) / np.maximum(a[..., None], 1e-4)
    img = np.dstack([np.clip(rgb, 0, 1) * 255, a * 255]).astype(np.uint8)
    return Image.fromarray(img, 'RGBA')

# ---------------- nebula ----------------
def nebula(w, h, seed):
    N = Noise(seed); N2 = Noise(seed + 7)
    s = 2  # compute clouds at half size, then upscale
    ys, xs = np.mgrid[0:h // s, 0:w // s].astype(np.float32)
    X = xs / (w // s) * 3.2; Y = ys / (w // s) * 3.2; Zc = np.zeros_like(X)
    q1 = N.fbm(X, Y, Zc, 5); q2 = N.fbm(X + 5.2, Y + 1.3, Zc, 5)
    v = N.fbm(X + 2.2 * q1, Y + 2.2 * q2, Zc + 0.5, 6)
    dust = N2.fbm(X * 1.7 + q2, Y * 1.7, Zc, 6)
    base = np.array([6, 10, 20]) / 255.0
    purple = np.array([96, 52, 150]) / 255.0
    teal = np.array([30, 140, 150]) / 255.0
    rose = np.array([190, 70, 120]) / 255.0
    c1 = smooth(0.38, 0.78, v)[..., None]
    c2 = smooth(0.42, 0.68, q1)[..., None] * c1
    c3 = smooth(0.58, 0.8, q2)[..., None] * c1
    col = base + purple * c1 * 0.7 + teal * c2 * 0.75 + rose * c3 * 0.45
    col = col * (1 - smooth(0.55, 0.75, dust)[..., None] * 0.7)
    img = Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    arr = np.asarray(img).astype(np.float32) / 255.0
    rng = np.random.default_rng(seed)
    n = int(w * h / 900)
    sx = rng.integers(0, w, n); sy = rng.integers(0, h, n)
    br = rng.power(6, n) ** 4
    tint = rng.choice([[1, 1, 1], [0.8, 0.88, 1], [1, 0.9, 0.75]], n)
    for x, y, b, t in zip(sx, sy, br, tint):
        arr[y, x] = np.minimum(1, arr[y, x] + t * (0.25 + b))
    for _ in range(14):  # a few bright stars with glow
        x, y = rng.integers(20, w - 20), rng.integers(20, h - 20)
        rad = rng.integers(6, 14)
        yy, xx = np.mgrid[-rad * 3:rad * 3 + 1, -rad * 3:rad * 3 + 1]
        d = np.sqrt(xx * xx + yy * yy)
        g = np.exp(-d / rad * 2.5) + np.exp(-np.abs(yy) * 1.2) * np.exp(-np.abs(xx) / (rad * 1.4)) * 0.35 + np.exp(-np.abs(xx) * 1.2) * np.exp(-np.abs(yy) / (rad * 1.4)) * 0.35
        y0, y1 = max(0, y - rad * 3), min(h, y + rad * 3 + 1); x0, x1 = max(0, x - rad * 3), min(w, x + rad * 3 + 1)
        gy0 = y0 - (y - rad * 3); gx0 = x0 - (x - rad * 3)
        arr[y0:y1, x0:x1] = np.minimum(1, arr[y0:y1, x0:x1] + g[gy0:gy0 + (y1 - y0), gx0:gx0 + (x1 - x0), None] * np.array([0.9, 0.93, 1.0]) * 0.8)
    return Image.fromarray((arr * 255).astype(np.uint8))

# ---------------- catalogue ----------------
CAT = {
    'scrapyard': lambda s: planet(s, 'rust', 11, tilt=0.3),
    'hydroponics': lambda s: planet(s, 'ocean', 22, tilt=0.4),
    'neon': lambda s: planet(s, 'city', 33, tilt=0.2, light=np.array([0.80, -0.30, 0.12]) / np.linalg.norm([0.80, -0.30, 0.12])),
    'freight': lambda s: planet(s, 'gas', 44, tilt=0.15, pad=1.0, ring=(1.35, 1.9, (230, 200, 160), 0.32)),
    'sunward': lambda s: planet(s, 'lava', 55, tilt=0.35),
    'gold': lambda s: planet(s, 'desert', 66, tilt=0.3),
    'biodomes': lambda s: planet(s, 'jungle', 77, tilt=0.45),
    'command': lambda s: planet(s, 'ice', 88, tilt=0.3),
    'launch': lambda s: star(s, 99),
    'airlock': lambda s: planet(s, 'moon', 111, tilt=0.2),
    'lounge': lambda s: planet(s, 'icegiant', 122, tilt=-0.1, spin=1.2, pad=1.05, ring=(1.3, 1.95, (190, 220, 240), 0.3)),
    'breach': lambda s: star(s, 144, core=(255, 214, 196), mid=(240, 84, 60), edge=(150, 24, 24)),
    'dock': lambda s: planet(s, 'rock', 133, tilt=0.1, pad=0.5),
}

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    names = sys.argv[2:] or list(CAT) + ['nebula']
    for n in names:
        if n == 'nebula':
            img = nebula(1600, 1000, 5)
        else:
            size = 512 if n not in ('lounge', 'freight') else 640
            img = CAT[n](size)
        img.save(os.path.join(out, f'{n}.webp'), quality=88, method=4)
        img.save(os.path.join(out, f'{n}.png'))
        print('rendered', n, img.size)
