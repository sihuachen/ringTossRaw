#!/usr/bin/env python3
"""Generate CrazyGames cover art (landscape 1920x1080, portrait 800x1200, square 800x800)
and a 512x512 app icon with ImageMagick + the project's display fonts.

Usage: python3 scripts/make-covers.py
Requires: ImageMagick (convert), assets/fonts/ttf/*.ttf (downloaded by this script if missing).
"""
import math
import os
import subprocess
import sys
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'submission', 'crazygames')
FONT_DIR = '/tmp/ringtoss-coverfonts'
LILITA = os.path.join(FONT_DIR, 'LilitaOne-Regular.ttf')
BALOO = os.path.join(FONT_DIR, 'Baloo2.ttf')
FONT_URLS = {
    LILITA: 'https://raw.githubusercontent.com/google/fonts/main/ofl/lilitaone/LilitaOne-Regular.ttf',
    BALOO: 'https://raw.githubusercontent.com/google/fonts/main/ofl/baloo2/Baloo2%5Bwght%5D.ttf',
}

def ensure_fonts():
    os.makedirs(FONT_DIR, exist_ok=True)
    for path, url in FONT_URLS.items():
        if not os.path.exists(path):
            print('downloading', os.path.basename(path))
            urllib.request.urlretrieve(url, path)

def run(args):
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode != 0:
        sys.stderr.write(' '.join(args[:8]) + ' ...\n' + r.stderr + '\n')
        raise SystemExit(1)

def measure(text, font, size):
    r = subprocess.run(['convert', '-font', font, '-pointsize', str(size), 'label:' + text, '-format', '%w %h', 'info:'],
                       capture_output=True, text=True)
    w, h = r.stdout.strip().split()
    return int(w), int(h)

def resize_to_width(path, W, H, out):
    run(['convert', path, '-resize', f'{W}x{H}!', out])

def comp(base, layer, geom=None):
    outp = base + '.tmp.png'
    args = ['convert', base, layer]
    if geom:
        args += ['-gravity', 'NorthWest', '-geometry', geom]
    args += ['-composite', outp]
    run(args)
    os.replace(outp, base)

def vertical_gradient(W, H, colors, out):
    # Build a 4-stop gradient by stacking 1px rows and resizing with cubic interpolation.
    args = ['convert']
    for c in colors:
        args += ['xc:' + c]
    args += ['-append', '-filter', 'Cubic', '-resize', f'{W}x{H}!', out]
    run(args)

def draw_layer(W, H, ops, out, blur=None, size=None):
    args = ['convert', '-size', f'{size[0] if size else W}x{size[1] if size else H}', 'xc:none']
    args += ops
    if blur:
        args += ['-blur', f'0x{blur}']
    args += [out]
    run(args)

class MVG:
    def __init__(self):
        self.args = []
    def _set(self, fill=None, stroke=None, sw=None):
        if fill is not None:
            self.args += ['-fill', fill]
        if stroke is not None:
            self.args += ['-stroke', stroke]
        if sw is not None:
            self.args += ['-strokewidth', str(sw)]
    def ellipse(self, cx, cy, rx, ry, fill=None, stroke=None, sw=0, a1=0, a2=360):
        self._set(fill if fill is not None else 'none', stroke if stroke is not None else 'none', sw)
        self.args += ['-draw', f'ellipse {cx:.1f},{cy:.1f} {rx:.1f},{ry:.1f} {a1},{a2}']
    def circle(self, cx, cy, r, fill=None, stroke=None, sw=0):
        self.ellipse(cx, cy, r, r, fill, stroke, sw)
    def rect(self, x1, y1, x2, y2, fill=None, stroke=None, sw=0):
        self._set(fill if fill is not None else 'none', stroke if stroke is not None else 'none', sw)
        self.args += ['-draw', f'rectangle {x1:.1f},{y1:.1f} {x2:.1f},{y2:.1f}']
    def roundrect(self, x1, y1, x2, y2, r, fill=None, stroke=None, sw=0):
        self._set(fill if fill is not None else 'none', stroke if stroke is not None else 'none', sw)
        self.args += ['-draw', f'roundrectangle {x1:.1f},{y1:.1f} {x2:.1f},{y2:.1f} {r:.1f},{r:.1f}']
    def polygon(self, pts, fill=None, stroke=None, sw=0):
        self._set(fill if fill is not None else 'none', stroke if stroke is not None else 'none', sw)
        p = ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts)
        self.args += ['-draw', f'polygon {p}']
    def line(self, x1, y1, x2, y2, stroke, sw=2):
        self._set('none', stroke, sw)
        self.args += ['-draw', f'line {x1:.1f},{y1:.1f} {x2:.1f},{y2:.1f}']
    def polyline(self, pts, stroke, sw=2):
        self._set('none', stroke, sw)
        p = ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts)
        self.args += ['-draw', f'polyline {p}']
    def arc(self, cx, cy, rx, ry, a1, a2, stroke, sw):
        self.ellipse(cx, cy, rx, ry, None, stroke, sw, a1, a2)

def bezier(p0, p1, p2, t):
    x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0]
    y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]
    return (x, y)

def text_layer(text, font, size, max_w, color=None, gradient=None, stroke='#2a0d20', sw_ratio=0.10, shadow=True):
    """Render one line of text as centered RGBA layer. Returns (path, width, height, size)."""
    w, h = measure(text, font, size)
    if w > max_w:
        size = int(size * max_w / w)
        w, h = measure(text, font, size)
    pad = int(size * 0.35)
    CW = w + pad * 2
    CH = h + pad * 2
    base = f'/tmp/cover_text_{abs(hash((text, font, size))) % 1000000}'
    # dark silhouette / outline
    args = ['convert', '-size', f'{CW}x{CH}', 'xc:none', '-font', font, '-pointsize', str(size),
            '-gravity', 'center', '-fill', stroke, '-stroke', stroke,
            '-strokewidth', str(max(2, int(size * sw_ratio))), '-annotate', '+0+0', text]
    if shadow:
        args += [base + '_outline.png']
        run(args)
        # blurred drop shadow
        run(['convert', base + '_outline.png', '-background', 'none', '-blur', '0x' + str(max(3, int(size * 0.06))),
             '-channel', 'RGBA', '-evaluate', 'multiply', '0.55', '+channel', base + '_shadow.png'])
    else:
        args += [base + '_outline.png']
        run(args)
    # gradient text fill
    if gradient:
        vertical_gradient(CW, CH, gradient, base + '_grad.png')
        mask = ['convert', '-size', f'{CW}x{CH}', 'xc:black', '-font', font, '-pointsize', str(size),
                '-gravity', 'center', '-fill', 'white', '-annotate', '+0+0', text, base + '_mask.png']
        run(mask)
        run(['convert', base + '_grad.png', base + '_mask.png', '-compose', 'CopyOpacity', '-composite', base + '_fill.png'])
    else:
        run(['convert', '-size', f'{CW}x{CH}', 'xc:none', '-font', font, '-pointsize', str(size),
             '-gravity', 'center', '-fill', color or '#ffe38a', '-annotate', '+0+0', text, base + '_fill.png'])
    # merge shadow + outline + fill
    run(['convert', base + '_outline.png', base + '_fill.png', '-composite', base + '_text.png'])
    if shadow:
        # combine into one layer: shadow behind outline+fill
        run(['convert', base + '_shadow.png', '(', base + '_outline.png', base + '_fill.png', '-composite', ')',
             '-composite', base + '_final.png'])
        return base + '_final.png', CW, CH
    return base + '_text.png', CW, CH

def draw_scene(W, H, layout):
    """Draw the night-market key art. layout: dict with tuned proportions."""
    L = layout
    tmp = '/tmp/cover_build'
    os.makedirs(tmp, exist_ok=True)

    # 1. Sky 4-stop gradient
    vertical_gradient(W, H, ['#080420', '#1b0a3e', '#4a1560', '#c0404f'], tmp + '/sky.png')
    base = tmp + '/base.png'
    run(['cp', tmp + '/sky.png', base])

    # 2. Horizon + moon glows (blurred layer)
    g = MVG()
    g.ellipse(W * 0.5, H * 0.68, W * 0.52, H * 0.30, fill='rgba(255,150,90,0.50)')
    g.ellipse(W * 0.84, H * 0.13, W * 0.16, W * 0.16, fill='rgba(255,236,180,0.30)')
    draw_layer(W, H, g.args, tmp + '/glow.png', blur=int(min(W, H) * 0.055))
    comp(base, tmp + '/glow.png')

    # 3. Crisp background: stars, moon, skyline, lights, awning, bunting, lanterns
    s = MVG()
    import random
    rnd = random.Random(20261223)
    horizon = H * 0.64
    for _ in range(int(W * H / 22000)):
        x = rnd.uniform(0, W)
        y = rnd.uniform(0, horizon * 0.92)
        r = rnd.uniform(1.5, 4.2) * (W / 1920 + 0.35)
        a = rnd.uniform(0.35, 0.95)
        s.circle(x, y, r, fill=f'rgba(255,246,216,{a:.2f})')
    # moon
    mx, my, mr = W * 0.84, H * 0.13, min(W, H) * 0.052
    s.circle(mx, my, mr, fill='#fff0c4')
    s.circle(mx - mr * 0.3, my - mr * 0.25, mr * 0.2, fill='rgba(235,215,160,0.55)')
    s.circle(mx + mr * 0.25, my + mr * 0.3, mr * 0.26, fill='rgba(235,215,160,0.45)')
    s.circle(mx + mr * 0.1, my - mr * 0.45, mr * 0.13, fill='rgba(235,215,160,0.45)')
    # skyline
    x = -20
    while x < W + 20:
        bw = rnd.uniform(W * 0.035, W * 0.075)
        bh = rnd.uniform(H * 0.06, H * 0.18)
        s.rect(x, horizon - bh, x + bw, horizon + 6, fill='#140a2c')
        for _ in range(5):
            wx = x + rnd.uniform(6, max(8, bw - 10))
            wy = horizon - bh + rnd.uniform(10, max(12, bh - 12))
            s.rect(wx, wy, wx + 4, wy + 6, fill='rgba(255,214,120,0.6)')
        x += bw - 2
    s.rect(0, horizon, W, horizon + H * 0.006, fill='rgba(255,170,100,0.3)')

    # string lights
    bulbs = ['#ffd166', '#ff7aa8', '#5eead4', '#ffa45c', '#c4a1ff']
    for ci, (y0, ym, y1, n) in enumerate([(H * 0.075, H * 0.21, H * 0.055, 12), (-H * 0.01, H * 0.13, -H * 0.02, 9)]):
        p0, p1, p2 = (-W * 0.02, y0), (W * 0.5, ym), (W * 1.02, y1)
        pts = [bezier(p0, p1, p2, i / 30) for i in range(31)]
        s.polyline(pts, '#140a24', max(3, int(W * 0.0018)))
        for i in range(1, n):
            u = i / n
            bx, by = bezier(p0, p1, p2, u)
            col = bulbs[(i + ci) % len(bulbs)]
            s.line(bx, by, bx, by + H * 0.016, '#140a24', max(2, int(W * 0.0012)))
            s.circle(bx, by + H * 0.028, min(W, H) * 0.013, fill=col)
            s.circle(bx - min(W, H) * 0.004, by + H * 0.024, min(W, H) * 0.004, fill='rgba(255,255,255,0.7)')

    # awning
    ax0, ax1 = W * L['awning_x0'], W * L['awning_x1']
    atop, abot = H * L['awning_top'], H * L['awning_bot']
    stripes = 11
    sw = (ax1 - ax0) / stripes
    cols = ['#e94b59', '#ffe7cc']
    # posts
    for px in (ax0 + W * 0.025, ax1 - W * 0.025 - W * 0.014):
        s.rect(px, abot - 10, px + W * 0.014, H, fill='#6a3522')
        s.rect(px, abot - 10, px + W * 0.004, H, fill='#a3663c')
    for i in range(stripes):
        x1 = ax0 + i * sw
        x2 = x1 + sw
        pts = [(x1 + sw * 0.04, atop), (x2 + sw * 0.04, atop), (x2, abot), (x1, abot)]
        s.polygon(pts, fill=cols[i % 2], stroke='rgba(42,23,48,0.8)', sw=max(2, W * 0.0016))
        s.ellipse((x1 + x2) / 2, abot, sw / 2, sw * 0.42, fill=cols[i % 2], stroke='rgba(42,23,48,0.8)', sw=max(2, W * 0.0016))
    # awning highlight strip
    s.polygon([(ax0 + sw * 0.04, atop), (ax1 + sw * 0.04, atop), (ax1, atop + H * 0.035), (ax0, atop + H * 0.035)],
              fill='rgba(255,255,255,0.10)')
    # bunting below awning
    by0 = abot + sw * 0.42
    b0, b1, b2 = (ax0 + W * 0.03, by0), (W * 0.5, by0 + H * L['bunting_sag']), (ax1 - W * 0.03, by0)
    bpts = [bezier(b0, b1, b2, i / 30) for i in range(31)]
    s.polyline(bpts, '#140a24', max(3, int(W * 0.0016)))
    nflags = 13
    for i in range(nflags):
        u = (i + 0.5) / nflags
        fx, fy = bezier(b0, b1, b2, u)
        fw = (ax1 - ax0) / nflags * 0.24
        fh = fw * 1.9
        col = bulbs[i % 4]
        s.polygon([(fx - fw, fy), (fx + fw, fy), (fx, fy + fh)], fill=col, stroke='rgba(30,14,32,0.65)', sw=max(2, W * 0.0012))

    # lanterns hanging from awning ends
    for lx, ly, lr in [(ax0 + W * 0.035, abot + H * L['lantern_dy'], min(W, H) * 0.052),
                       (ax1 - W * 0.035, abot + H * L['lantern_dy'], min(W, H) * 0.048)]:
        s.line(lx, abot - 10, lx, ly - lr, '#2a1730', max(3, W * 0.0016))
        s.ellipse(lx, ly, lr * 0.94, lr, fill='#e23b3f', stroke='#4a1520', sw=max(2, W * 0.0014))
        s.ellipse(lx, ly, lr * 0.68, lr, fill=None, stroke='rgba(255,200,130,0.45)', sw=max(2, W * 0.0012))
        s.roundrect(lx - lr * 0.42, ly - lr - 8, lx + lr * 0.42, ly - lr + 4, 3, fill='#ffcf66', stroke='#5a3418', sw=2)
        s.roundrect(lx - lr * 0.42, ly + lr - 4, lx + lr * 0.42, ly + lr + 8, 3, fill='#ffcf66', stroke='#5a3418', sw=2)
        for k in range(-2, 3):
            s.line(lx + k * lr * 0.12, ly + lr + 8, lx + k * lr * 0.16, ly + lr * 2.0, '#ffcf66', max(2, W * 0.0014))
        s.ellipse(lx - lr * 0.3, ly - lr * 0.3, lr * 0.16, lr * 0.26, fill='rgba(255,255,255,0.35)')

    # 4. Table
    tbackY, tfrontY = H * L['table_top'], H + 10
    bx0, bx1 = W * L['table_back_x0'], W * L['table_back_x1']
    fx0, fx1 = -W * 0.04, W * 1.04
    s.polygon([(bx0, tbackY), (bx1, tbackY), (fx1, tfrontY), (fx0, tfrontY)], fill='#8d2b3d')
    s.polygon([(bx0 + (bx1 - bx0) * 0.08, tbackY + H * 0.012), (bx1 - (bx1 - bx0) * 0.08, tbackY + H * 0.012),
               (fx1 - W * 0.10, tfrontY), (fx0 + W * 0.10, tfrontY)], fill='#a93a49')
    # grid lines
    for k in range(1, 7):
        u = k / 7
        yy = tbackY + (tfrontY - tbackY) * u
        left = bx0 + (fx0 - bx0) * u
        right = bx1 + (fx1 - bx1) * u
        s.line(left + W * 0.05, yy, right - W * 0.05, yy, 'rgba(255,214,140,0.14)', max(2, W * 0.0016))
    for k in range(-3, 4):
        u0 = k / 4
        s.line(W * 0.5 + u0 * (bx1 - bx0) / 2, tbackY, W * 0.5 + u0 * (fx1 - fx0) / 2, tfrontY, 'rgba(255,214,140,0.12)', max(2, W * 0.0016))
    # gold trim
    s.line(bx0, tbackY, fx0, tfrontY, '#ffcf66', max(4, W * 0.003))
    s.line(bx1, tbackY, fx1, tfrontY, '#ffcf66', max(4, W * 0.003))
    s.line(bx0, tbackY, bx1, tbackY, '#ffcf66', max(4, W * 0.003))

    # target spotlight + crown
    cx, cy, cs = W * L['crown_x'], H * L['crown_y'], H * L['crown_s']
    # target zone ellipse
    s.ellipse(cx, cy + cs * 0.95, cs * 1.85, cs * 0.55, fill='rgba(255,236,176,0.24)', stroke='#ffe2a0', sw=max(3, W * 0.0026))
    # crown shadow
    s.ellipse(cx, cy + cs * 0.88, cs * 1.05, cs * 0.28, fill='rgba(20,6,18,0.45)')
    # crown body
    crown_pts = [(cx - cs * 1.02, cy + cs * 0.62), (cx - cs * 1.08, cy - cs * 0.42), (cx - cs * 0.46, cy + cs * 0.06),
                 (cx, cy - cs * 0.78), (cx + cs * 0.46, cy + cs * 0.06), (cx + cs * 1.08, cy - cs * 0.42),
                 (cx + cs * 1.02, cy + cs * 0.62)]
    s.polygon(crown_pts, fill='#ffd23f', stroke='#3a1520', sw=max(4, W * 0.0042))
    s.roundrect(cx - cs * 1.04, cy + cs * 0.44, cx + cs * 1.04, cy + cs * 0.74, cs * 0.10, fill='#f5b81e', stroke='#3a1520', sw=max(4, W * 0.0042))
    # gems
    for gx, gy, gr, gc in [(cx - cs * 1.06, cy - cs * 0.44, cs * 0.2, '#ff5d73'), (cx, cy - cs * 0.82, cs * 0.24, '#5eead4'),
                           (cx + cs * 1.06, cy - cs * 0.44, cs * 0.2, '#7aa2ff'), (cx - cs * 0.56, cy + cs * 0.59, cs * 0.13, '#5eead4'),
                           (cx, cy + cs * 0.59, cs * 0.16, '#ff5d73'), (cx + cs * 0.56, cy + cs * 0.59, cs * 0.13, '#7aa2ff')]:
        s.circle(gx, gy, gr, fill=gc, stroke='#3a1520', sw=max(2, W * 0.0022))
        s.circle(gx - gr * 0.3, gy - gr * 0.35, gr * 0.3, fill='rgba(255,255,255,0.65)')
    s.ellipse(cx - cs * 0.28, cy - cs * 0.16, cs * 0.18, cs * 0.08, fill='rgba(255,255,255,0.35)')
    # downward chevrons over the crown
    for k in range(2):
        yy = cy - cs * 1.55 - k * cs * 0.24
        pts = [(cx - cs * 0.42, yy), (cx, yy + cs * 0.26), (cx + cs * 0.42, yy)]
        s.polyline(pts, '#3a1520', max(12, W * 0.011))
        s.polyline(pts, '#fff3c4' if k == 0 else '#ffcf66', max(6, W * 0.006))

    # 5. Flying golden ring + motion trail
    p0 = (W * L['launch_x'], H * L['launch_y'])
    ring_t = L['ring_t']
    p1 = (W * L['ctrl_x'], H * L['ctrl_y'])
    p2 = (cx - cs * 0.1, cy + cs * 0.2)
    rx, ry = bezier(p0, p1, p2, ring_t)
    for k in range(1, 9):
        u = ring_t - k * 0.055
        if u <= 0.02:
            continue
        tx, ty = bezier(p0, p1, p2, u)
        r = min(W, H) * 0.016 * (1 - k * 0.06)
        a = max(0.12, 0.62 - k * 0.06)
        s.circle(tx, ty, r, fill=f'rgba(255,228,150,{a:.2f})')
        s.circle(tx, ty, r * 0.45, fill=f'rgba(255,255,255,{a * 0.8:.2f})')
    R = H * L['ring_r']
    # ring shadow on table
    s.ellipse(rx + R * 0.15, ry + R * 1.35, R * 1.0, R * 0.34, fill='rgba(20,6,18,0.30)')
    # ring shape (with rotation approximated by ellipse)
    s.ellipse(rx, ry, R, R * 0.46, fill='none', stroke='#5c3110', sw=R * 0.46)
    s.ellipse(rx, ry, R, R * 0.46, fill='none', stroke='#ffd35c', sw=R * 0.31)
    s.ellipse(rx, ry, R, R * 0.46, fill='none', stroke='#ffe38a', sw=R * 0.12)
    s.arc(rx, ry, R, R * 0.46, 200, 300, 'rgba(255,255,255,0.75)', max(4, R * 0.06))
    # sparkles around ring
    for dx, dy, sz in [(-R * 1.2, -R * 0.5, 0.05), (R * 1.15, -R * 0.55, 0.04), (R * 0.9, R * 0.5, 0.03), (-R * 0.9, R * 0.55, 0.03)]:
        sx, sy = rx + dx, ry + dy
        s.line(sx - sz * W, sy, sx + sz * W, sy, '#fff6c8', max(3, W * 0.0022))
        s.line(sx, sy - sz * W, sx, sy + sz * W, '#fff6c8', max(3, W * 0.0022))

    # confetti dots for extra colour
    cc = ['#ff8fb8', '#5eead4', '#ffd166', '#b79cff', '#ffa45c']
    for i in range(26):
        fx = rnd.uniform(W * 0.05, W * 0.95)
        fy = rnd.uniform(H * L['confetti_y0'], H * L['confetti_y1'])
        s.circle(fx, fy, min(W, H) * rnd.uniform(0.004, 0.009), fill=cc[i % len(cc)])

    # 6. Soft glows behind ring/crown (composited before the crisp scene art)
    g2 = MVG()
    g2.circle(rx, ry, R * 1.9, fill='rgba(255,210,110,0.42)')
    g2.circle(cx, cy, cs * 2.6, fill='rgba(255,214,120,0.45)')
    draw_layer(W, H, g2.args, tmp + '/glow2.png', blur=int(min(W, H) * 0.045))
    comp(base, tmp + '/glow2.png')

    draw_layer(W, H, s.args, tmp + '/scene.png')
    comp(base, tmp + '/scene.png')

    # 7. Title
    t1 = L['title1']
    t2 = L['title2']
    p1_path, w1, h1 = text_layer('NIGHT MARKET', LILITA, t1['size'], W * t1['maxw'], gradient=['#fff6d8', '#ffe9a8', '#ffd166'],
                                 stroke='#2f0f22', sw_ratio=0.11 if t1['size'] < 200 else 0.09)
    p2_path, w2, h2 = text_layer('RING TOSS', LILITA, t2['size'], W * t2['maxw'],
                                 gradient=['#fffbe8', '#ffe38a', '#ffb347', '#ff6b5c'],
                                 stroke='#2f0f22', sw_ratio=0.085)
    def place(path, x, y, align='left', W_canvas=W, H_canvas=H):
        comp(base, path, f'+{int(x)}+{int(y)}')
    if t1.get('center'):
        place(p1_path, W / 2 - w1 / 2, H * t1['y'])
    else:
        place(p1_path, W * t1['x'], H * t1['y'])
    if t2.get('center'):
        place(p2_path, W / 2 - w2 / 2, H * t2['y'])
    else:
        place(p2_path, W * t2['x'], H * t2['y'])

    return base

def finish(base, W, H, out):
    # Light vignette: darken edges slightly using radial mask
    run(['convert', base, '-quality', '95', out])

LANDSCAPE = dict(
    awning_x0=0.05, awning_x1=0.95, awning_top=0.405, awning_bot=0.520, bunting_sag=0.035,
    lantern_dy=0.085,
    table_top=0.64, table_back_x0=0.25, table_back_x1=0.75,
    crown_x=0.705, crown_y=0.795, crown_s=0.145,
    launch_x=0.16, launch_y=0.97, ctrl_x=0.46, ctrl_y=0.42,
    ring_t=0.62, ring_r=0.088, balloon_x=0.515, balloon_y=0.72,
    confetti_y0=0.25, confetti_y1=0.95,
    title1=dict(size=118, maxw=0.50, x=0.055, y=0.055, center=False),
    title2=dict(size=300, maxw=0.68, x=0.045, y=0.155, center=False),
)
PORTRAIT = dict(
    awning_x0=0.04, awning_x1=0.96, awning_top=0.405, awning_bot=0.505, bunting_sag=0.040,
    lantern_dy=0.075,
    table_top=0.615, table_back_x0=0.22, table_back_x1=0.78,
    crown_x=0.50, crown_y=0.775, crown_s=0.155,
    launch_x=0.18, launch_y=0.965, ctrl_x=0.40, ctrl_y=0.47,
    ring_t=0.56, ring_r=0.10, balloon_x=0.18, balloon_y=0.66,
    confetti_y0=0.22, confetti_y1=0.95,
    title1=dict(size=72, maxw=0.86, y=0.040, center=True),
    title2=dict(size=180, maxw=0.92, y=0.105, center=True),
)
SQUARE = dict(
    awning_x0=0.04, awning_x1=0.96, awning_top=0.395, awning_bot=0.505, bunting_sag=0.045,
    lantern_dy=0.08,
    table_top=0.625, table_back_x0=0.22, table_back_x1=0.78,
    crown_x=0.53, crown_y=0.775, crown_s=0.16,
    launch_x=0.15, launch_y=0.965, ctrl_x=0.38, ctrl_y=0.50,
    ring_t=0.56, ring_r=0.105, balloon_x=0.17, balloon_y=0.64,
    confetti_y0=0.22, confetti_y1=0.95,
    title1=dict(size=58, maxw=0.84, y=0.035, center=True),
    title2=dict(size=142, maxw=0.90, y=0.095, center=True),
)

def make_icon():
    S = 512
    tmp = '/tmp/cover_build'
    os.makedirs(tmp, exist_ok=True)
    # rounded square background
    vertical_gradient(S, S, ['#160a33', '#3b1660', '#b03a4f'], tmp + '/icon_sky.png')
    mask = MVG()
    mask.roundrect(0, 0, S, S, 96, fill='white')
    draw_layer(S, S, mask.args, tmp + '/icon_mask.png')
    run(['convert', tmp + '/icon_sky.png', tmp + '/icon_mask.png', '-compose', 'DstIn', '-composite', tmp + '/icon_bg.png'])
    s = MVG()
    # glow
    s.circle(S * 0.5, S * 0.56, S * 0.40, fill='rgba(255,210,110,0.35)')
    # table band bottom
    s.polygon([(0, S * 0.74), (S, S * 0.74), (S, S), (0, S)], fill='#8d2b3d')
    s.line(0, S * 0.74, S, S * 0.74, '#ffcf66', 10)
    # small crown
    cx, cy, cs = S * 0.5, S * 0.66, S * 0.145
    s.ellipse(cx, cy + cs * 0.95, cs * 1.75, cs * 0.5, fill='rgba(255,236,176,0.25)', stroke='#ffe2a0', sw=5)
    crown_pts = [(cx - cs, cy + cs * 0.6), (cx - cs * 1.06, cy - cs * 0.42), (cx - cs * 0.45, cy + cs * 0.05),
                 (cx, cy - cs * 0.78), (cx + cs * 0.45, cy + cs * 0.05), (cx + cs * 1.06, cy - cs * 0.42), (cx + cs, cy + cs * 0.6)]
    s.polygon(crown_pts, fill='#ffd23f', stroke='#3a1520', sw=9)
    s.roundrect(cx - cs * 1.02, cy + cs * 0.44, cx + cs * 1.02, cy + cs * 0.74, cs * 0.1, fill='#f5b81e', stroke='#3a1520', sw=9)
    for gx, gy, gr, gc in [(cx - cs * 1.04, cy - cs * 0.44, cs * 0.19, '#ff5d73'), (cx, cy - cs * 0.82, cs * 0.22, '#5eead4'),
                           (cx + cs * 1.04, cy - cs * 0.44, cs * 0.19, '#7aa2ff'), (cx, cy + cs * 0.59, cs * 0.15, '#ff5d73')]:
        s.circle(gx, gy, gr, fill=gc, stroke='#3a1520', sw=5)
    # big ring
    R = S * 0.255
    rx, ry = S * 0.5, S * 0.39
    s.ellipse(rx, ry, R, R * 0.62, fill='none', stroke='#5c3110', sw=R * 0.44)
    s.ellipse(rx, ry, R, R * 0.62, fill='none', stroke='#ffd35c', sw=R * 0.30)
    s.ellipse(rx, ry, R, R * 0.62, fill='none', stroke='#ffe38a', sw=R * 0.11)
    s.arc(rx, ry, R, R * 0.62, 200, 300, 'rgba(255,255,255,0.75)', 8)
    # sparkles
    for dx, dy, sz in [(-0.36, -0.26, 0.05), (0.36, -0.22, 0.04), (0.32, 0.34, 0.03)]:
        sx, sy = S * (0.5 + dx), S * (0.5 + dy)
        s.line(sx - sz * S, sy, sx + sz * S, sy, '#fff6c8', 6)
        s.line(sx, sy - sz * S, sx, sy + sz * S, '#fff6c8', 6)
    draw_layer(S, S, s.args, tmp + '/icon_art.png')
    run(['convert', tmp + '/icon_bg.png', tmp + '/icon_art.png', '-composite', tmp + '/icon_final.png'])
    out = os.path.join(OUT, 'icon-512.png')
    run(['convert', tmp + '/icon_final.png', out])
    print('wrote', out)

def main():
    ensure_fonts()
    os.makedirs(OUT, exist_ok=True)
    os.makedirs('/tmp/cover_build', exist_ok=True)
    for name, W, H, layout in [('cover-landscape-1920x1080.png', 1920, 1080, LANDSCAPE),
                               ('cover-portrait-800x1200.png', 800, 1200, PORTRAIT),
                               ('cover-square-800x800.png', 800, 800, SQUARE)]:
        base = draw_scene(W, H, layout)
        out = os.path.join(OUT, name)
        run(['convert', base, out])
        print('wrote', out)
    make_icon()

if __name__ == '__main__':
    main()
