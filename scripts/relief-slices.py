"""Norges relieff i snitt: ~70 parallelle profiler fra vest mot øst, ordnet fra nord (bakerst) til
sør (fremst), hver hevet etter høyde. Flaten til de fremste snittene dekker de bakre, og det gir 3D-inntrykk.
Bare fastlandet (uten Svalbard).

Data og projeksjon er de samme som i scripts/relief.py (AWS Terrain Tiles z7, Natural Earth 10m-grense).
  python3 scripts/relief-slices.py <flismappe> <natural earth-mappe>   → public/img/relief-slices.svg
Flisene må allerede være lastet ned med scripts/relief.py.
"""
import json
import math
import re
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

TILES, NE = sys.argv[1], sys.argv[2]
OUT = 'public/img/relief-slices.svg'
src = open('src/data/map-projection.ts').read()
C = {k: float(v) for k, v in re.findall(r'\b([A-Z][A-Z0-9]*)\s*=\s*(-?[\d.]+)\b', src.split('export')[0])}
R, K, X0, X1, Y0, Y1 = C['R'], C['K'], C['X0'], C['X1'], C['Y0'], C['Y1']
W, H = round((X1 - X0) * K), round((Y1 - Y0) * K)
Z = 7

ROWS = 70          # antall snitt
STEP = 3           # punkter for hver 3. kartenhet
TILT = 0.5         # kartet er tippet: nord-sør er sammenpresset
EXAG = 0.045       # px per meter (2469 m → ~110 px)
SMOOTH = 1.2       # utjevning av mosaikken (piksler)
PAD = 40           # marg på sidene, slik at navnene ikke går utenfor
TOP = 70           # plass øverst til de høyeste fjellene
NIGHT = '#0B1A1F'
# Linjefarge etter høyden på stedet: lavland matt hvitt, fjell stadig mer gyllent (overlegg over terskelverdiene).
BANDS = [(0, 'rgba(255,255,255,0.42)'), (700, 'rgba(240,214,160,0.75)'), (1300, 'rgba(237,182,83,0.95)'), (1800, '#FFD27A')]
PEAK = ('Galdhøpiggen 2469 m', 61.6365, 8.3125)
LABELS = [('Oslo', 59.9133, 10.7389), ('Bergen', 60.3913, 5.3221), ('Stavanger', 58.97, 5.7331),
          ('Trondheim', 63.4305, 10.3951), ('Bodø', 67.2804, 14.4049), ('Tromsø', 69.6492, 18.9553), ('Kirkenes', 69.7271, 30.045)]


def tm(lat, lon):
    p, l = np.radians(lat), np.radians(np.asarray(lon) - 15)
    return R * np.arctanh(np.cos(p) * np.sin(l)), R * np.arctan2(np.tan(p), np.cos(l))


def itm(x, y):
    xr, yr = x / R, y / R
    return np.degrees(np.arcsin(np.sin(yr) / np.cosh(xr))), 15 + np.degrees(np.arctan2(np.sinh(xr), np.cos(yr)))


def proj(lon, lat):
    x, y = tm(lat, lon)
    return (x - X0) * K, (Y1 - y) * K


# Høydemosaikk (fliser fra relief.py).
n = 2 ** Z
tlat, tlon = itm(np.array([X0, X1, X0, X1, (X0 + X1) / 2]), np.array([Y0, Y0, Y1, Y1, Y1]))
tx = lambda lon: (lon + 180) / 360 * n
ty = lambda lat: (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
xs = range(int(tx(tlon.min())), int(tx(tlon.max())) + 1)
ys = range(int(ty(tlat.max())), int(ty(tlat.min())) + 1)
mosaic = np.zeros((len(ys) * 256, len(xs) * 256), np.float32)
for j, yy in enumerate(ys):
    for i, xx in enumerate(xs):
        a = np.asarray(Image.open(f'{TILES}/{Z}-{xx}-{yy}.png').convert('RGB')).astype(np.float32)
        mosaic[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
mosaic = ndimage.gaussian_filter(mosaic, SMOOTH)


def elev(lat, lon):
    return np.maximum(ndimage.map_coordinates(mosaic, [(ty(lat) - ys[0]) * 256, (tx(lon) - xs[0]) * 256], order=1), 0)


# Maske for Norge (fastlandet) i kartkoordinater.
im = Image.new('L', (W, H), 0)
d = ImageDraw.Draw(im)
for f in json.load(open(f'{NE}/ne_10m_admin_0_countries.geojson'))['features']:
    if f['properties']['ADM0_A3'] != 'NOR':
        continue
    for poly in f['geometry']['coordinates']:
        r = np.array([p[:2] for p in poly[0]])
        if not (r[:, 0].mean() > 2 and 55 < r[:, 1].mean() < 72):
            continue
        px_, py_ = proj(r[:, 0], r[:, 1])
        d.polygon(list(zip(px_.tolist(), py_.tolist())), fill=255)
mask = np.asarray(im) > 127

rows_y = np.where(mask.any(axis=1))[0]
y0, y1 = rows_y.min(), rows_y.max()
xs_pt = np.arange(0, W, STEP)
screen_y = lambda my, e: TOP + (my - y0) * TILT - e * EXAG


def segments(pts, e, lo):
    """Linjestykker der høyden ≥ lo (hvert med minst 2 punkter)."""
    seg, cur = [], []
    for p, h in zip(pts, e):
        if h >= lo:
            cur.append(p)
            continue
        if len(cur) > 1:
            seg.append(cur)
        cur = []
    return seg + ([cur] if len(cur) > 1 else [])


def runs(m):
    """Sammenhengende stykker der raden ligger i Norge (indekser i xs_pt)."""
    idx = np.where(m)[0]
    if len(idx) == 0:
        return []
    cuts = np.where(np.diff(idx) > 1)[0]
    return [(s[0], s[-1]) for s in np.split(idx, cuts + 1) if len(s) > 2]


out = []
for my in np.linspace(y0, y1, ROWS):
    r = int(round(my))
    lat, lon = itm(xs_pt / K + X0, np.full(len(xs_pt), Y1 - my / K))
    e = elev(lat, lon)
    for a, b in runs(mask[r, xs_pt]):
        pts = [(xs_pt[i], screen_y(my, e[i])) for i in range(a, b + 1)]
        base = screen_y(my, 0)
        line = ' '.join(f'{x:.0f},{y:.1f}' for x, y in pts)
        out.append(f'<polygon points="{pts[0][0]:.0f},{base:.1f} {line} {pts[-1][0]:.0f},{base:.1f}" fill="{NIGHT}"/>')
        for lo, col in BANDS:
            for sg in segments(pts, e[a:b + 1], lo):
                out.append(f'<polyline points="{" ".join(f"{x:.0f},{y:.1f}" for x, y in sg)}" stroke="{col}"/>')

# Byer: punkt på bakken, navn over.
lab = []
for name, lat, lon in LABELS + [PEAK]:
    x, my = proj(np.array(lon), np.array(lat))
    y = screen_y(my, float(elev(np.array([lat]), np.array([lon]))[0]))
    anc = 'end' if x > W - 80 else 'middle'
    lab.append(f'<circle cx="{x:.0f}" cy="{y:.1f}" r="2.6" fill="#fff"/><text x="{x:.0f}" y="{y - 8:.1f}" text-anchor="{anc}">{name}</text>')

height = round(TOP + (y1 - y0) * TILT + 20)
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-PAD} 0 {W + 2 * PAD} {height}" font-family="system-ui,sans-serif" font-size="15" font-weight="600" fill="#fff">'
       f'<style>polyline{{fill:none;stroke-width:1.1;stroke-linejoin:round}}text{{paint-order:stroke;stroke:{NIGHT};stroke-width:4px}}</style>'
       f'<rect x="{-PAD}" width="{W + 2 * PAD}" height="100%" fill="{NIGHT}"/>' + ''.join(out) + ''.join(lab) + '</svg>\n')
open(OUT, 'w').write(svg)
print(OUT, len(svg) // 1024, 'KB', file=sys.stderr)
