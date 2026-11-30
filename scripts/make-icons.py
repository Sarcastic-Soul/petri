#!/usr/bin/env python3
"""Draw Petri's mark (the culture dish: a pale dish with a magenta ring that is
most of the way round) and write src/app/favicon.ico (16, 32, 48 px) and
src/app/apple-icon.png (180 px). Pure Python: no image libraries needed.

    python3 scripts/make-icons.py
"""

import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INK = (20, 20, 19)
DISH = (233, 233, 228)
ACCENT = (184, 13, 98)
SHARE = 0.78  # how much of the ring is filled


def pixel(x, y, n):
    """Colour and alpha at the centre of pixel (x, y) in an n-by-n icon, 4x4 supersampled."""
    acc = [0.0, 0.0, 0.0, 0.0]
    for sy in range(4):
        for sx in range(4):
            px = (x + (sx + 0.5) / 4) / n * 2 - 1
            py = (y + (sy + 0.5) / 4) / n * 2 - 1
            r = math.hypot(px, py)
            if r > 1:
                continue
            col = DISH
            if 0.58 <= r <= 0.9:
                # Angle from 12 o'clock, clockwise, 0..1.
                a = (math.atan2(px, -py) / (2 * math.pi)) % 1
                col = ACCENT if a <= SHARE else (205, 205, 198)
            if r < 0.16:
                col = INK
            for i in range(3):
                acc[i] += col[i]
            acc[3] += 255
    hit = acc[3] / 255
    if not hit:
        return (0, 0, 0, 0)
    return (
        round(acc[0] / hit),
        round(acc[1] / hit),
        round(acc[2] / hit),
        round(acc[3] / 16),
    )


def png(n):
    rows = b""
    for y in range(n):
        rows += b"\x00" + b"".join(bytes(pixel(x, y, n)) for x in range(n))

    def chunk(kind, data):
        return (
            struct.pack(">I", len(data))
            + kind
            + data
            + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
        )

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(rows, 9))
        + chunk(b"IEND", b"")
    )


def ico(sizes):
    images = [png(n) for n in sizes]
    head = struct.pack("<HHH", 0, 1, len(images))
    offset = 6 + 16 * len(images)
    entries = b""
    for n, data in zip(sizes, images):
        entries += struct.pack(
            "<BBBBHHII", n % 256, n % 256, 0, 0, 1, 32, len(data), offset
        )
        offset += len(data)
    return head + entries + b"".join(images)


(ROOT / "src/app/favicon.ico").write_bytes(ico([16, 32, 48]))
(ROOT / "src/app/apple-icon.png").write_bytes(png(180))
print("wrote src/app/favicon.ico and src/app/apple-icon.png")
