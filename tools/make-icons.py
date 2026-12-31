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

BG = (0x0B, 0x10, 0x20)
GOLD = (0xE8, 0xB8, 0x5C)
TEAL = (0x5F, 0xD3, 0xB4)


def blend(dst, src, a):
    return tuple(int(round(d * (1 - a) + s * a)) for d, s in zip(dst, src))


def dist_seg(px, py, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    L2 = dx * dx + dy * dy
    t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / L2))
    cx, cy = x1 + t * dx, y1 + t * dy
    return ((px - cx) ** 2 + (py - cy) ** 2) ** 0.5


def render(size):
    S = size
    u = S / 108.0  # design grid is 108 x 108 (matches the vector drawable)
    strokes = [
        # (x1, y1, x2, y2, width) in 108-grid units, centred on x=54
        (54, 34, 54, 88, 4.6),        # spine
        (32, 46, 76, 46, 4.6),        # crossbar
        (40, 46, 30, 64, 3.6), (40, 46, 50, 64, 3.6),
        (68, 46, 58, 64, 3.6), (68, 46, 78, 64, 3.6),
        (44, 88, 64, 88, 4.0),        # base
    ]
    ring = (54, 60, 40, 2.4)      # cx, cy, r, width
    dot = (54, 30, 5.0)
    corners = 22 * u
    px = bytearray()
    SS = 4
    for y in range(S):
        px.append(0)  # PNG filter type 0
        for x in range(S):
            r = g = b = 0
            for sy in range(SS):
                for sx in range(SS):
                    fx = x + (sx + 0.5) / SS
                    fy = y + (sy + 0.5) / SS
                    # rounded-square background mask
                    cx = min(max(fx, corners), S - corners)
                    cy = min(max(fy, corners), S - corners)
                    outside = (fx - cx) ** 2 + (fy - cy) ** 2 > corners ** 2
                    col = (0, 0, 0)
                    if not outside:
                        col = BG
                        # ring
                        d = ((fx - ring[0] * u) ** 2 + (fy - ring[1] * u) ** 2) ** 0.5
                        if abs(d - ring[2] * u) <= ring[3] * u / 2:
                            col = GOLD
                        for (x1, y1, x2, y2, w) in strokes:
                            if dist_seg(fx, fy, x1 * u, y1 * u, x2 * u, y2 * u) <= (w * u) / 2:
                                col = GOLD
                        if ((fx - dot[0] * u) ** 2 + (fy - dot[1] * u) ** 2) ** 0.5 <= dot[2] * u:
                            col = TEAL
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
