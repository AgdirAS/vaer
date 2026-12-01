"""Klargjør landskapene til værsidene: PNG fra scripts/gen-landscape.ts (design/src/<slug>-<årstid>-day|night.png)
-> stedets mappe src/data/places/<slug>/<årstid>-day|night.webp (1536 px) og -960.webp (mobil), hver også som .avif
(AVIF q60 er ~60 % mindre enn WebP q80 med samme kvalitet; WebP er reserve for nettlesere uten AVIF).

Nattbildet er redigert fra dagbildet, men modellen klipper av og til bort bunnen. Komposisjonen er den samme,
derfor brukes dagbildets alfakanal for natt, og der nattbildet er gjennomsiktig settes et mørklagt dagbilde inn.

Bruk: python3 scripts/landscape-finish.py   (krever Pillow ≥ 11.2 for AVIF)
"""
import glob
import os

from PIL import Image, ImageEnhance

SRC = 'design/src'
PLACES = 'src/data/places'
SCENES = 'src/data/scenes'  # felles scener: design/src/scene-<id>-<årstid>-*.png → src/data/scenes/<id>/


def save(im, base, dn):
    # base = '<slug>-<årstid>' → src/data/places/<slug>/<årstid>-<dn>.webp (scene-<id>-<årstid> → src/data/scenes/<id>/)
    slug, season = base.rsplit('-', 1)
    scene = slug.startswith('scene-')
    out_dir = f'{SCENES}/{slug[6:]}' if scene else f'{PLACES}/{slug}'
    os.makedirs(out_dir, exist_ok=True)
    if not scene and not os.path.exists(f'{out_dir}/index.ts'):
        print(f'NB: {out_dir}/index.ts mangler; bildet vises først når stedet har en fil (se CONTRIBUTING.md)')
    name = f'{season}-{dn}'
    for width in (1536, 960):
        # Premultiplied alfa (RGBa), slik at fargen på gjennomsiktige piksler ikke flyter ut i kantene.
        out = im if width == im.width else im.convert('RGBa').resize((width, round(im.height * width / im.width)), Image.LANCZOS).convert('RGBA')
        file = f'{out_dir}/{name}{"" if width == 1536 else f"-{width}"}'
        out.save(f'{file}.webp', 'WEBP', quality=80, method=6)
        out.save(f'{file}.avif', 'AVIF', quality=60, speed=4)
    print(slug, name, os.path.getsize(f'{out_dir}/{name}.webp') // 1024, 'KB webp,', os.path.getsize(f'{out_dir}/{name}.avif') // 1024, 'KB avif')


import sys
ONLY = sys.argv[1:]  # python3 scripts/landscape-finish.py ref winter → bare de som har et av ordene i navnet
for path in sorted(glob.glob(f'{SRC}/*-day.png')):
    base = os.path.basename(path)[:-len('-day.png')]
    # Treff på hele slug-en (mo-i-rana, scene-fjord) eller på et av ordene (winter).
    if ONLY and not any(o == base.rsplit('-', 1)[0] or o in base.split('-') for o in ONLY):
        continue
    day = Image.open(path).convert('RGBA')
    save(day, base, 'day')
    npath = f'{SRC}/{base}-night.png'
    if not os.path.exists(npath):
        continue
    night = Image.open(npath).convert('RGBA').resize(day.size)
    na = night.split()[3]
    if min(na.crop((0, int(day.height * 0.8), day.width, day.height)).getextrema()) > 250:
        save(night, base, 'night')  # nattbildet har allerede riktig alfakanal
        continue
    dark = ImageEnhance.Brightness(day.convert('RGB')).enhance(0.16)
    dark = Image.blend(dark, Image.new('RGB', day.size, (8, 16, 34)), 0.35).convert('RGBA')
    # Der natten mangler piksler, brukes det mørklagte dagbildet.
    fill = dark.copy()
    fill.paste(night, (0, 0), night.split()[3])
    fill.putalpha(day.split()[3])
    save(fill, base, 'night')
