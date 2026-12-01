"""App-ikoner med Agdir-merket: public/img/icon-192.png, icon-512.png, icon-maskable-512.png og public/apple-touch-icon.png.
Hvitt merke på nettstedets mørke bakgrunn (#0B1A1F, samme som theme-color). Maskable: merket innenfor den sikre sonen
(midtre 80 %), fordi Android kan skjære ikonet til sirkel eller dråpe. Kjøres sjelden: python3 scripts/icons.py (krever Pillow).
"""
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from agdir_mark import mark  # noqa: E402

BG = (11, 26, 31, 255)


def icon(size, share, path):
    """`share` = merkets høyde som share av ikonet."""
    im = Image.new('RGBA', (size, size), BG)
    m = mark(size * share)
    # Optisk midt: trekantene er tyngst nederst, så merket løftes litt.
    im.alpha_composite(m, ((size - m.width) // 2, round((size - m.height) / 2 - size * 0.02)))
    im.convert('RGB').save(path, optimize=True)
    print(path, os.path.getsize(path) // 1024, 'KB')


icon(192, 0.56, 'public/img/icon-192.png')
icon(512, 0.56, 'public/img/icon-512.png')
icon(512, 0.44, 'public/img/icon-maskable-512.png')
icon(180, 0.56, 'public/apple-touch-icon.png')
