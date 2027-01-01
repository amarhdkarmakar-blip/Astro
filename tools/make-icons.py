#!/usr/bin/env python3
"""Generate legacy launcher PNGs (mipmap-mdpi..xxxhdpi) for API < 26.

Only stdlib is used (no Pillow): pixels are rendered with 4x4 supersampling and
written with zlib. The artwork mirrors res/drawable/ic_launcher_foreground.xml.
"""
import os
import struct
import zlib

SIZES = {
    'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192,
}
OUT = os.path.join(os.path.dirname(__file__), '..', 'android', 'app', 'src', 'main', 'res')

BG_TOP = (0x4A, 0x17, 0x1F)
BG_BOTTOM = (0x1D, 0x07, 0x0C)
GOLD = (0xE4, 0xB0, 0x4A)
GOLD_LIGHT = (0xF6, 0xCE, 0x78)
FLAME = (0xF2, 0xA3, 0x3C)
FLAME_DEEP = (0xC0, 0x39, 0x2B)


def blend(dst, src, a):
    return tuple(int(round(d * (1 - a) + s * a)) for d, s in zip(dst, src))


def dist_seg(px, py, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    L2 = dx * dx + dy * dy
    t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / L2))
    cx, cy = x1 + t * dx, y1 + t * dy
    return ((px - cx) ** 2 + (py - cy) ** 2) ** 0.5


def render(size):
    """Two interlocked squares (the classic yantra star) with a flame orb, on maroon."""
    S = size
    u = S / 108.0
    cx = cy = 54 * u
    ring_r, ring_w = 27 * u, 1.4 * u
    star = 33 * u
    star_w = 2.6 * u
    orb = 8.0 * u
    corners = 22 * u
    px = bytearray()
    SS = 4

    def square_edge(dx, dy, k):
        # outline of an axis-aligned square of half-size k
        outer = max(abs(dx), abs(dy))
        return abs(outer - k) <= star_w

    def diamond_edge(dx, dy, k):
        # outline of a square rotated 45 degrees
        outer = max(abs(dx + dy), abs(dx - dy)) / 1.4142
        return abs(outer - k) <= star_w

    for y in range(S):
        px.append(0)
        for x in range(S):
            r = g = b = 0
            for sy in range(SS):
                for sx in range(SS):
                    fx = x + (sx + 0.5) / SS
                    fy = y + (sy + 0.5) / SS
                    qx = min(max(fx, corners), S - corners)
                    qy = min(max(fy, corners), S - corners)
                    if (fx - qx) ** 2 + (fy - qy) ** 2 > corners ** 2:
                        col = (0, 0, 0)
                    else:
                        t = fy / S
                        col = tuple(int(BG_TOP[i] * (1 - t) + BG_BOTTOM[i] * t) for i in range(3))
                        dx, dy = fx - cx, fy - cy
                        d = (dx * dx + dy * dy) ** 0.5
                        if abs(d - ring_r) <= ring_w / 2:
                            col = GOLD
                        if max(abs(dx), abs(dy)) <= star and square_edge(dx, dy, star):
                            col = GOLD_LIGHT
                        if diamond_edge(dx, dy, star):
                            col = GOLD_LIGHT
                        if d <= orb:
                            col = FLAME if d < orb * 0.6 else FLAME_DEEP
                    r += col[0]; g += col[1]; b += col[2]
            n = SS * SS
            px += bytes((r // n, g // n, b // n, 255))
    return bytes(px)


def write_png(path, size, raw):
    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)
    hdr = struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', hdr) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


for density, size in SIZES.items():
    folder = os.path.join(OUT, 'mipmap-' + density)
    os.makedirs(folder, exist_ok=True)
    write_png(os.path.join(folder, 'ic_launcher.png'), size, render(size))
    print('wrote', os.path.join(folder, 'ic_launcher.png'), size)

# PWA / home-screen icons: Chrome installability needs real 192 + 512 PNGs
# (an SVG-only manifest is not installable), and iOS wants a 180px touch icon.
WWW = os.path.join(os.path.dirname(__file__), '..', 'www')
for size in (180, 192, 512):
    path = os.path.join(WWW, 'icon-%d.png' % size)
    write_png(path, size, render(size))
    print('wrote', path, size)
