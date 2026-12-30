"""Draws the three-lane icon as PNGs with only the standard library.  python tools/build_icons.py"""
import struct, zlib
from pathlib import Path
out = Path(__file__).parent.parent / "static"
BG, WATER = (17, 41, 58), (38, 70, 90)
LANES = [((240, 113, 90), .80), ((242, 187, 60), .58), ((60, 181, 173), .68)]
def draw(n):
    px = bytearray()
    for y in range(n):
        px.append(0)
        for x in range(n):
            u, v, c = x / n, y / n, BG
            for i, (col, end) in enumerate(LANES):
                top = .25 + i * .18
                if .2 <= u < .8 and top <= v < top + .13: c = col if u < end else WATER
            px += bytes(c)
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(bytes(px), 9)) + chunk(b"IEND", b"")
for name, n in (("icon-192", 192), ("icon-512", 512), ("apple-touch-icon", 180)):
    (out / f"{name}.png").write_bytes(draw(n))
