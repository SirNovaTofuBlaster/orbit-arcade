"""Cute cartoon building scenes for Nova Imperium. Rendered at 2x and downscaled.
python3 cute.py OUTDIR"""
import math, sys, os, numpy as np, cairocffi as cairo
from PIL import Image, ImageFilter

S = 2; W, H = 480 * S, 270 * S
INK = (34, 28, 66)

def rgba(c, a=1): return (c[0] / 255, c[1] / 255, c[2] / 255, a)
def mix(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
def dark(c, t=0.28): return mix(c, (30, 22, 60), t)
def lite(c, t=0.35): return mix(c, (255, 255, 255), t)

class Scene:
    def __init__(self, seed):
        self.s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); self.c = cairo.Context(self.s)
        self.g = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); self.gc = cairo.Context(self.g)
        self.rng = np.random.default_rng(seed)
        for c in (self.c, self.gc): c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND)

    # ---- drawing helpers ----
    def blob(self, path, col, shade=True, outline=True, lw=5, shade_dir=1, hi=True):
        c = self.c
        c.new_path(); path(c); x0, y0, x1, y1 = c.path_extents()
        c.save(); c.clip()
        c.set_source_rgba(*rgba(col)); c.paint()
        w = x1 - x0
        if shade:
            if shade_dir > 0: c.rectangle(x0 + w * 0.62, y0 - 5, w, y1 - y0 + 10)
            else: c.rectangle(x0 - 5, y0 - 5, w * 0.38, y1 - y0 + 10)
            c.set_source_rgba(*rgba(dark(col), 0.55)); c.fill()
        if hi:
            c.rectangle(x0 + w * (0.12 if shade_dir > 0 else 0.7), y0 + (y1 - y0) * 0.08, max(4, w * 0.08), (y1 - y0) * 0.55)
            c.set_source_rgba(1, 1, 1, 0.28); c.fill()
        c.restore()
        if outline:
            c.new_path(); path(c); c.set_source_rgba(*rgba(INK)); c.set_line_width(lw); c.stroke()

    def rrect(self, x, y, w, h, r):
        def p(c):
            r2 = min(r, w / 2, h / 2)
            c.new_sub_path(); c.arc(x + w - r2, y + r2, r2, -math.pi / 2, 0); c.arc(x + w - r2, y + h - r2, r2, 0, math.pi / 2)
            c.arc(x + r2, y + h - r2, r2, math.pi / 2, math.pi); c.arc(x + r2, y + r2, r2, math.pi, 1.5 * math.pi); c.close_path()
        return p

    def circ(self, x, y, r):
        return lambda c: c.arc(x, y, r, 0, 2 * math.pi)

    def ell(self, x, y, rx, ry):
        def p(c): c.save(); c.translate(x, y); c.scale(rx, ry); c.arc(0, 0, 1, 0, 2 * math.pi); c.restore()
        return p

    def poly(self, pts):
        def p(c):
            c.move_to(*pts[0])
            for q in pts[1:]: c.line_to(*q)
            c.close_path()
        return p

    def glow(self, x, y, r, col, a=1):
        self.gc.arc(x, y, r, 0, 2 * math.pi); self.gc.set_source_rgba(*rgba(col, a)); self.gc.fill()

    def window(self, x, y, r, col=(255, 214, 120)):
        self.blob(self.circ(x, y, r), lite(col, 0.2), shade=False, hi=False, lw=4)
        self.c.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, 2 * math.pi); self.c.set_source_rgba(1, 1, 1, .6); self.c.fill()
        self.glow(x, y, r * 1.1, col)

    def line(self, pts, col, lw, outline=True):
        c = self.c
        for pass_ in ((INK, lw + 6), (col, lw)) if outline else ((col, lw),):
            c.new_path(); c.move_to(*pts[0])
            for q in pts[1:]: c.line_to(*q)
            c.set_source_rgba(*rgba(pass_[0])); c.set_line_width(pass_[1]); c.stroke()

    # ---- scenery ----
    def sky(self, top, mid, low, planet_col, planet_xy=(800, 110)):
        c = self.c
        g = cairo.LinearGradient(0, 0, 0, H)
        for o, col in ((0, top), (0.55, mid), (1, low)): g.add_color_stop_rgb(o, *rgba(col)[:3])
        c.set_source(g); c.paint()
        for _ in range(90):
            x, y = self.rng.uniform(0, W), self.rng.uniform(0, H * 0.6); r = self.rng.uniform(1, 2.6)
            c.arc(x, y, r, 0, 2 * math.pi); c.set_source_rgba(1, 1, 1, self.rng.uniform(.35, .9)); c.fill()
        for _ in range(6):  # sparkles
            x, y = self.rng.uniform(40, W - 40), self.rng.uniform(20, H * 0.45); s = self.rng.uniform(6, 12)
            c.move_to(x, y - s); c.line_to(x + s * .22, y - s * .22); c.line_to(x + s, y); c.line_to(x + s * .22, y + s * .22)
            c.line_to(x, y + s); c.line_to(x - s * .22, y + s * .22); c.line_to(x - s, y); c.line_to(x - s * .22, y - s * .22); c.close_path()
            c.set_source_rgba(1, 1, 1, .9); c.fill(); self.glow(x, y, s * .8, (255, 255, 255), .5)
        px, py = planet_xy
        # ringed planet in the sky
        c.save(); c.translate(px, py); c.rotate(-0.35); c.scale(1, .28); c.arc(0, 0, 105, math.pi, 2 * math.pi); c.restore()
        c.set_source_rgba(*rgba(lite(planet_col, .45), .9)); c.set_line_width(9); c.stroke()
        self.blob(self.circ(px, py, 58), planet_col, lw=4)
        c.save(); c.arc(px, py, 58, 0, 2 * math.pi); c.clip()
        for k, dy in enumerate((-30, -8, 16, 34)):
            c.rectangle(px - 70, py + dy, 140, 7 + k % 2 * 4); c.set_source_rgba(*rgba(dark(planet_col, .15), .5)); c.fill()
        c.restore()
        c.save(); c.translate(px, py); c.rotate(-0.35); c.scale(1, .28); c.arc(0, 0, 105, 0, math.pi); c.restore()
        c.set_source_rgba(*rgba(lite(planet_col, .45), .95)); c.set_line_width(9); c.stroke()
        self.blob(self.circ(150, 80, 20), (226, 220, 245), lw=3)  # little moon
        self.glow(px, py, 70, planet_col, .25)

    def hills(self, back, front, y_back=360, y_front=410):
        c = self.c
        def back_p(cc):
            cc.move_to(0, H); cc.line_to(0, y_back + 20)
            cc.curve_to(W * .2, y_back - 40, W * .4, y_back + 30, W * .6, y_back - 10)
            cc.curve_to(W * .78, y_back - 40, W * .9, y_back + 10, W, y_back - 5); cc.line_to(W, H); cc.close_path()
        self.blob(back_p, back, shade=False, hi=False, lw=5)
        def front_p(cc):
            cc.move_to(0, H); cc.line_to(0, y_front + 10)
            cc.curve_to(W * .3, y_front - 25, W * .6, y_front + 25, W, y_front - 10); cc.line_to(W, H); cc.close_path()
        self.blob(front_p, front, shade=False, hi=False, lw=5)
        for _ in range(9):  # pebbles
            x = self.rng.uniform(20, W - 20); y = self.rng.uniform(y_front + 40, H - 15); r = self.rng.uniform(7, 16)
            self.blob(self.ell(x, y, r, r * .65), dark(front, .18), shade=False, hi=False, lw=3)

    def plant(self, x, y, h, col):
        self.line([(x, y), (x - 4, y - h * .5), (x + 3, y - h)], (110, 200, 150), 4)
        self.blob(self.circ(x + 3, y - h, 9), col, shade=False, lw=3)
        self.glow(x + 3, y - h, 12, col, .8)

    def crystal(self, x, y, s, col=(120, 220, 255), tilt=0):
        pts = [(x - s * .5, y), (x - s * .55 + tilt, y - s * 1.3), (x + tilt, y - s * 2), (x + s * .55 + tilt, y - s * 1.3), (x + s * .5, y)]
        self.blob(self.poly(pts), col, lw=4)
        self.glow(x + tilt * .5, y - s, s * .9, col, .55)

    def save(self, path):
        a = np.ndarray((H, W, 4), np.uint8, self.s.get_data()).copy()
        base = Image.fromarray(np.dstack([a[..., 2], a[..., 1], a[..., 0]]), 'RGB')
        b = np.ndarray((H, W, 4), np.uint8, self.g.get_data()).copy()
        glow = Image.fromarray(np.dstack([b[..., 2], b[..., 1], b[..., 0], b[..., 3]]), 'RGBA')
        g1 = np.asarray(glow.filter(ImageFilter.GaussianBlur(22))).astype(np.float32) / 255
        g2 = np.asarray(glow.filter(ImageFilter.GaussianBlur(6))).astype(np.float32) / 255
        o = np.asarray(base).astype(np.float32) / 255
        for g, k in ((g1, .9), (g2, .55)): o = np.clip(o + g[..., :3] * g[..., 3:4] * k, 0, 1)
        im = Image.fromarray((o * 255).astype(np.uint8)).resize((W // S, H // S), Image.LANCZOS)
        im.save(path + '.webp', quality=88); im.save(path + '.png')

# ---------------- the five buildings ----------------

def mine(out):
    sc = Scene(11); sc.sky((40, 28, 84), (120, 70, 150), (250, 160, 140), (250, 190, 120))
    sc.hills((214, 140, 96), (240, 178, 112))
    # rails and minecart full of crystals
    sc.line([(60, 470), (420, 470)], (120, 90, 80), 6); sc.line([(60, 488), (420, 488)], (120, 90, 80), 6)
    for x in range(80, 420, 34): sc.line([(x, 464), (x, 494)], (140, 100, 80), 5, outline=False)
    for x, s, col in ((150, 18, (130, 230, 255)), (178, 22, (170, 150, 255)), (205, 17, (120, 220, 255)), (165, 14, (255, 160, 220))):
        sc.crystal(x, 420, s, col, tilt=(x - 175) * .1)
    sc.blob(sc.poly([(115, 412), (245, 412), (232, 470), (128, 470)]), (150, 110, 225))
    for x in (148, 212): sc.blob(sc.circ(x, 474, 14), (90, 80, 120), lw=4)
    # mining hut
    sc.blob(sc.rrect(300, 300, 230, 160, 40), (96, 198, 206))
    sc.blob(lambda c: (c.arc(415, 305, 105, math.pi, 2 * math.pi), c.close_path()), (240, 112, 110))
    sc.window(360, 370, 24); sc.window(470, 370, 24)
    sc.blob(sc.rrect(392, 390, 48, 70, 20), (70, 140, 160))
    sc.line([(415, 200), (415, 160)], (200, 200, 220), 4); sc.blob(sc.poly([(417, 160), (460, 172), (417, 186)]), (255, 210, 90), lw=3)
    # drill
    sc.line([(530, 340), (640, 300)], (180, 190, 210), 14)
    sc.blob(sc.rrect(600, 250, 120, 90, 30), (255, 200, 90))
    def bit(c): c.move_to(615, 340); c.line_to(705, 340); c.line_to(660, 450); c.close_path()
    sc.blob(bit, (200, 205, 225))
    sc.c.save(); bit(sc.c); sc.c.clip()
    for k in range(4): sc.c.rectangle(600, 350 + k * 26, 120, 10); sc.c.set_source_rgba(*rgba(INK, .55)); sc.c.fill()
    sc.c.restore()
    sc.window(660, 290, 16, (140, 235, 255))
    for i in range(7):
        a = sc.rng.uniform(0, math.pi); sc.glow(660 + math.cos(a) * 40, 450 - math.sin(a) * 25, 5, (255, 220, 140))
    for x, s, col in ((780, 30, (130, 230, 255)), (830, 20, (170, 150, 255)), (880, 26, (120, 220, 255)), (60, 22, (255, 160, 220))):
        sc.crystal(x, 470 if x > 500 else 440, s, col)
    sc.plant(560, 470, 50, (255, 140, 210)); sc.plant(900, 500, 40, (140, 255, 200))
    sc.save(out + '/b-mine')

def hub(out):
    sc = Scene(22); sc.sky((30, 34, 90), (80, 80, 170), (130, 200, 220), (255, 170, 200), (150, 110))
    sc.hills((110, 190, 160), (150, 222, 178))
    # tower
    sc.blob(sc.rrect(410, 170, 140, 300, 50), (252, 238, 214))
    sc.blob(lambda c: (c.arc(480, 178, 72, math.pi, 2 * math.pi), c.close_path()), (240, 120, 130))
    sc.line([(480, 106), (480, 60)], (210, 210, 230), 5); sc.blob(sc.circ(480, 56, 11), (255, 220, 90), lw=4); sc.glow(480, 56, 16, (255, 220, 90))
    for i in range(3):
        for j in range(2): sc.window(450 + j * 60, 230 + i * 70, 17)
    # orbiting ring sign
    c = sc.c
    c.save(); c.translate(480, 300); c.scale(1, .22); c.arc(0, 0, 130, 0, math.pi); c.restore()
    c.set_source_rgba(*rgba(INK)); c.set_line_width(20); c.stroke()
    c.save(); c.translate(480, 300); c.scale(1, .22); c.arc(0, 0, 130, 0, math.pi); c.restore()
    c.set_source_rgba(*rgba((255, 214, 100))); c.set_line_width(12); c.stroke()
    for k in range(5): sc.glow(380 + k * 50, 316 - abs(k - 2) * 6, 6, (255, 230, 140))
    # market stalls with awnings
    for x0, cA in ((150, (240, 100, 110)), (650, (90, 160, 240))):
        sc.blob(sc.rrect(x0, 400, 170, 80, 14), (250, 230, 200))
        def awning(cc, x0=x0):
            cc.move_to(x0 - 12, 400)
            for k in range(6): cc.arc(x0 - 12 + k * 33 + 16.5, 400, 16.5, 0, math.pi)
            cc.line_to(x0 + 186, 360); cc.line_to(x0 - 12, 360); cc.close_path()
        sc.blob(awning, cA, shade=False)
        for k in range(3): sc.c.rectangle(x0 - 2 + k * 66, 362, 22, 36); sc.c.set_source_rgba(1, 1, 1, .85); sc.c.fill()
        for k in range(3): sc.blob(sc.rrect(x0 + 18 + k * 48, 432, 36, 30, 6), (210, 150, 100), lw=3)
    # parked shuttle
    sc.blob(sc.ell(850, 330, 70, 34), (240, 244, 252)); sc.blob(sc.ell(870, 318, 26, 16), (120, 200, 255), lw=4)
    sc.blob(sc.poly([(780, 330), (760, 300), (800, 318)]), (255, 150, 100), lw=4)
    sc.glow(780, 338, 14, (140, 230, 255))
    sc.blob(sc.rrect(800, 366, 100, 10, 5), (200, 200, 220), lw=3)
    # delivery drone with a crate
    sc.blob(sc.ell(280, 200, 34, 14), (200, 205, 230)); sc.line([(280, 214), (280, 236)], (140, 140, 170), 3)
    sc.blob(sc.rrect(262, 236, 36, 30, 6), (230, 170, 100), lw=3); sc.glow(260, 196, 6, (140, 230, 255)); sc.glow(300, 196, 6, (255, 120, 140))
    sc.plant(120, 500, 46, (255, 200, 120)); sc.plant(930, 495, 38, (255, 140, 210))
    sc.save(out + '/b-hub')

def fusion(out):
    sc = Scene(33); sc.sky((44, 24, 80), (130, 60, 140), (255, 150, 120), (170, 210, 255), (820, 120))
    sc.hills((170, 140, 220), (200, 176, 238))
    # cooling towers with puffs
    for x in (200, 760):
        def tower(cc, x=x):
            cc.move_to(x - 62, 470); cc.curve_to(x - 40, 400, x - 52, 360, x - 44, 300); cc.line_to(x + 44, 300)
            cc.curve_to(x + 52, 360, x + 40, 400, x + 62, 470); cc.close_path()
        sc.blob(tower, (160, 200, 250))
        sc.c.rectangle(x - 58, 380, 116, 14); sc.c.set_source_rgba(*rgba((255, 255, 255), .5)); sc.c.fill()
        for k, (dx, dy, r) in enumerate(((0, 270, 30), (-26, 248, 22), (24, 242, 24), (6, 214, 20))):
            sc.blob(sc.circ(x + dx, dy, r), (255, 255, 255), shade=False, lw=4)
    # the reactor capsule
    sc.blob(sc.rrect(380, 220, 200, 260, 90), (250, 246, 240))
    sc.blob(sc.circ(480, 330, 66), (60, 40, 90), shade=False)
    c = sc.c
    for k in range(3):  # swirl
        c.new_path(); c.arc(480, 330, 44 - k * 13, k * 1.3, k * 1.3 + 4.4)
        c.set_source_rgba(*rgba((255, 170, 70))); c.set_line_width(9); c.stroke()
    sc.glow(480, 330, 60, (255, 160, 60)); sc.glow(480, 330, 26, (255, 240, 180))
    c.new_path(); c.arc(480, 330, 66, 0, 2 * math.pi); c.set_source_rgba(*rgba(INK)); c.set_line_width(8); c.stroke()
    sc.blob(sc.rrect(400, 440, 160, 36, 16), (255, 200, 90))
    for k in range(4): sc.window(420 + k * 40, 458, 7, (140, 235, 255))
    # cables with glowing nodes
    sc.line([(380, 420), (300, 450), (262, 440)], (120, 110, 170), 8)
    sc.line([(580, 420), (660, 452), (700, 440)], (120, 110, 170), 8)
    for x, y in ((300, 450), (660, 452)): sc.blob(sc.circ(x, y, 10), (255, 210, 90), lw=3); sc.glow(x, y, 16, (255, 200, 90))
    for k in range(9):
        x, y = sc.rng.uniform(380, 580), sc.rng.uniform(170, 220); sc.glow(x, y, 4, (255, 220, 140))
    sc.plant(90, 500, 44, (140, 255, 220)); sc.plant(880, 505, 36, (255, 160, 220)); sc.plant(620, 505, 30, (255, 230, 140))
    sc.save(out + '/b-fusion')

def lab(out):
    sc = Scene(44); sc.sky((24, 30, 80), (60, 90, 160), (150, 220, 230), (255, 200, 150), (180, 120))
    sc.hills((100, 170, 200), (140, 200, 220))
    c = sc.c
    # telescope poking out of the dome
    sc.line([(470, 330), (600, 170)], (240, 120, 130), 34)
    sc.blob(sc.circ(600, 170, 24), (255, 220, 120), lw=5); sc.glow(606, 164, 18, (255, 240, 200))
    # glass dome with little trees inside
    for x, r, col in ((400, 34, (90, 200, 130)), (470, 44, (110, 220, 150)), (545, 30, (80, 190, 140))):
        sc.line([(x, 470), (x, 420)], (150, 110, 90), 8, outline=False); sc.blob(sc.circ(x, 412 - r * .4, r), col, lw=4)
    for x in (430, 510): sc.glow(x, 440, 8, (255, 240, 150))
    dome = lambda cc: (cc.arc(470, 470, 170, math.pi, 2 * math.pi), cc.close_path())
    c.new_path(); dome(c); c.set_source_rgba(.7, .95, 1, .28); c.fill()
    c.save(); c.new_path(); dome(c); c.clip()
    for k in range(1, 6):
        a = math.pi + k * math.pi / 6; c.move_to(470, 470); c.line_to(470 + 180 * math.cos(a), 470 + 180 * math.sin(a))
    for r in (70, 125): c.new_sub_path(); c.arc(470, 470, r, math.pi, 2 * math.pi)
    c.set_source_rgba(1, 1, 1, .35); c.set_line_width(3); c.stroke()
    c.new_path(); c.arc(470, 470, 145, math.pi * 1.15, math.pi * 1.45); c.set_source_rgba(1, 1, 1, .75); c.set_line_width(10); c.stroke()
    c.restore()
    c.new_path(); dome(c); c.set_source_rgba(*rgba(INK)); c.set_line_width(6); c.stroke()
    sc.blob(sc.rrect(280, 462, 380, 30, 14), (250, 236, 220))
    for k in range(6): sc.window(310 + k * 64, 477, 6, (140, 235, 255))
    # satellite dish
    sc.line([(780, 470), (780, 360)], (200, 200, 225), 8)
    def dish(cc): cc.save(); cc.translate(780, 340); cc.rotate(-0.6); cc.scale(1, .55); cc.arc(0, 0, 62, 0, math.pi); cc.restore(); cc.close_path()
    sc.blob(dish, (250, 250, 255))
    sc.line([(780, 352), (808, 300)], (180, 180, 210), 4); sc.blob(sc.circ(810, 296, 8), (255, 110, 120), lw=3); sc.glow(810, 296, 14, (255, 110, 120))
    # floating helper drone
    dx, dy = 130, 60
    sc.line([(190 + dx, 192 + dy), (172 + dx, 178 + dy)], (180, 180, 210), 4); sc.line([(230 + dx, 192 + dy), (248 + dx, 178 + dy)], (180, 180, 210), 4)
    sc.blob(sc.circ(210 + dx, 220 + dy, 30), (255, 214, 120)); sc.blob(sc.circ(214 + dx, 216 + dy, 13), (60, 50, 100), shade=False, lw=3)
    sc.glow(214 + dx, 216 + dy, 9, (140, 235, 255))
    sc.plant(110, 505, 42, (255, 160, 220)); sc.plant(890, 500, 46, (140, 255, 200))
    sc.save(out + '/b-lab')

def shipyard(out):
    sc = Scene(55); sc.sky((30, 26, 70), (90, 70, 150), (250, 170, 160), (140, 220, 200), (840, 100))
    sc.hills((140, 150, 200), (172, 180, 220))
    c = sc.c
    # hangar
    hang = lambda cc: (cc.move_to(80, 480), cc.line_to(80, 330), cc.curve_to(80, 210, 420, 210, 420, 330), cc.line_to(420, 480), cc.close_path())
    sc.blob(hang, (255, 196, 90))
    door = lambda cc: (cc.move_to(160, 480), cc.line_to(160, 360), cc.curve_to(160, 300, 340, 300, 340, 360), cc.line_to(340, 480), cc.close_path())
    sc.blob(door, (60, 48, 96), shade=False, hi=False)
    sc.blob(sc.ell(250, 440, 70, 32), (240, 244, 252), lw=4); sc.blob(sc.ell(270, 428, 22, 12), (120, 200, 255), lw=3)
    c.save(); hang(c); c.clip()
    for k in range(9):
        c.move_to(60 + k * 44, 260); c.line_to(90 + k * 44, 230); c.line_to(110 + k * 44, 230); c.line_to(80 + k * 44, 260); c.close_path()
        c.set_source_rgba(*rgba(INK, .8)); c.fill()
    c.restore()
    for k in range(4): sc.glow(180 + k * 46, 474, 5, (255, 220, 120))
    # crane holding a chubby ship
    sc.line([(700, 480), (700, 160)], (240, 110, 110), 22)
    sc.line([(700, 170), (540, 170)], (240, 110, 110), 18)
    sc.line([(560, 178), (560, 236)], (90, 90, 120), 4, outline=False)
    sc.blob(sc.rrect(668, 440, 64, 40, 10), (90, 90, 120))
    def ship(cc):
        cc.move_to(470, 300); cc.curve_to(470, 250, 600, 236, 660, 270); cc.curve_to(680, 282, 680, 300, 660, 312); cc.curve_to(600, 344, 470, 340, 470, 300); cc.close_path()
    sc.blob(ship, (244, 248, 255))
    sc.blob(sc.ell(600, 280, 30, 16), (110, 200, 255), lw=4)
    sc.blob(sc.poly([(500, 268), (470, 230), (530, 262)]), (255, 150, 100), lw=4)
    sc.blob(sc.poly([(500, 330), (470, 366), (530, 334)]), (255, 150, 100), lw=4)
    sc.glow(468, 300, 18, (140, 230, 255))
    for k in range(10):
        a = sc.rng.uniform(-1, 1); sc.glow(640 + a * 30, 330 + abs(a) * 30, 3.5, (255, 230, 140))
    sc.glow(700, 158, 9, (255, 100, 100))
    for x in (480, 860): sc.blob(sc.poly([(x - 14, 500), (x, 466), (x + 14, 500)]), (255, 150, 80), lw=3)
    sc.plant(900, 480, 40, (140, 255, 220)); sc.plant(40, 505, 36, (255, 160, 220))
    sc.save(out + '/b-shipyard')

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'cute'
    os.makedirs(out, exist_ok=True)
    for f in (mine, hub, fusion, lab, shipyard): f(out)
    print('ok')
