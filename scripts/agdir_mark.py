"""Agdir-merket (to trekanter, fra agdir.no sin logo) tegnet med Pillow, med kantutjevning.
Brukes av scripts/icons.py (app-ikoner) og scripts/og.py (OG-bilder). Samme form som i src/components/Header.astro.
"""
from PIL import Image, ImageDraw

# viewBox 0 89.29 91.87 90.49 (agdir-mark-current.svg)
VB_X, VB_Y, VB_W, VB_H = 0.0, 89.29, 91.87, 90.49
TRIANGLES = [
    [(45.94, 89.29), (31.34, 118.04), (62.68, 179.78), (91.87, 179.78)],
    [(0.0, 179.78), (35.01, 179.78), (17.5, 145.3)],
]
SS = 4  # supersampling for glatte kanter


def mark(height, color=(255, 255, 255, 255)):
    """Merket som RGBA-bilde med gjennomsiktig bakgrunn, `height` piksler høyt."""
    h = round(height)
    w = round(h * VB_W / VB_H)
    big = Image.new('RGBA', (w * SS, h * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    s = h * SS / VB_H
    for t in TRIANGLES:
        d.polygon([((x - VB_X) * s, (y - VB_Y) * s) for x, y in t], fill=color)
    return big.resize((w, h), Image.LANCZOS)
