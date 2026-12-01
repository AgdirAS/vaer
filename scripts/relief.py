"""Norge «fra verdensrommet»: farget relieff-tegning til kartet på forsiden (fastlandet + Svalbard i innfelt).

Høyde fra AWS Terrain Tiles (Terrarium, zoom 7; kilder SRTM, GMTED2010, EU-DEM, ArcticDEM, ETOPO1 m.fl., se
https://github.com/tilezen/joerd/blob/master/docs/attribution.md), kystlinje, innsjøer og isbreer fra Natural Earth 10m
(public domain). Projeksjonen er den samme som i kartet (konstantene leses fra src/data/map-projection.ts), derfor
treffer bypunktene nøyaktig.

  python3 scripts/relief.py <flismappe> <natural earth-mappe>   → public/img/map-no.webp (+ -900)
Manglende fliser lastes ned automatisk fra https://s3.amazonaws.com/elevation-tiles-prod/terrarium/7/{x}/{y}.png.
Natural Earth: ne_10m_admin_0_countries, ne_10m_lakes, ne_10m_lakes_europe, ne_10m_glaciated_areas (.geojson).
Krever Pillow, numpy, scipy.
"""
import json
import math
import os
import re
import sys
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

TILES, NE = sys.argv[1], sys.argv[2]
Z = 7
S = 2  # piksler per kartenhet

# Projeksjonskonstanter fra src/data/map-projection.ts (én kilde).
src = open('src/data/map-projection.ts').read()
C = {k: float(v) for k, v in re.findall(r'\b([A-Z][A-Z0-9]*)\s*=\s*(-?[\d.]+)\b', src.split('export')[0])}
R, K = C['R'], C['K']
X0, X1, Y0, Y1 = C['X0'], C['X1'], C['Y0'], C['Y1']
SS, SX0, SX1, SY0, SY1, IX, IY = C['S'], C['SX0'], C['SX1'], C['SY0'], C['SY1'], C['IX'], C['IY']
W, H = round((X1 - X0) * K), round((Y1 - Y0) * K)
IW, IH = round((SX1 - SX0) * K * SS), round((SY1 - SY0) * K * SS)
OW, OH = W * S, H * S
INSET_LAT = 73.5


def tm(lat, lon, l0):
    p, l = np.radians(lat), np.radians(np.asarray(lon) - l0)
    return R * np.arctanh(np.cos(p) * np.sin(l)), R * np.arctan2(np.tan(p), np.cos(l))


def itm(x, y, l0):
    xr, yr = x / R, y / R
    return np.degrees(np.arcsin(np.sin(yr) / np.cosh(xr))), l0 + np.degrees(np.arctan2(np.sinh(xr), np.cos(yr)))


def proj_main(lon, lat):
    x, y = tm(lat, lon, 15)
    return (x - X0) * K * S, (Y1 - y) * K * S


def proj_inset(lon, lat):
    x, y = tm(lat, lon, 20)
    return (IX + (x - SX0) * K * SS) * S, (IY + (SY1 - y) * K * SS) * S


# Geografiske koordinater for hver piksel (i innfeltet brukes Svalbard-projeksjonen).
px, py = np.meshgrid(np.arange(OW) + 0.5, np.arange(OH) + 0.5)
mx, my = px / S, py / S
inset = (mx >= IX) & (mx <= IX + IW) & (my >= IY) & (my <= IY + IH)
lat_m, lon_m = itm(mx / K + X0, Y1 - my / K, 15)
lat_s, lon_s = itm((mx - IX) / (K * SS) + SX0, SY1 - (my - IY) / (K * SS), 20)
lat = np.where(inset, lat_s, lat_m)
lon = np.where(inset, lon_s, lon_m)


def tile(t):
    x, y = t
    f = f'{TILES}/{Z}-{x}-{y}.png'
    if not os.path.exists(f):
        os.makedirs(TILES, exist_ok=True)
        urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', f)
    a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


# Høyde: hvert område (fastland, innfelt) har sitt eget flismosaikk.
n = 2 ** Z
tx = (lon + 180) / 360 * n
ty = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
elev = np.zeros((OH, OW), np.float32)
for part in (~inset, inset):
    x0, x1 = int(tx[part].min()), int(tx[part].max())
    y0, y1 = int(ty[part].min()), int(ty[part].max())
    mosaic = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    for j, yy in enumerate(range(y0, y1 + 1)):
        for i, xx in enumerate(range(x0, x1 + 1)):
            mosaic[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256] = tile((xx, yy))
    elev[part] = ndimage.map_coordinates(mosaic, [(ty[part] - y0) * 256, (tx[part] - x0) * 256], order=1, mode='nearest')
elev = ndimage.gaussian_filter(elev, 0.8)


def polys_of(f):
    g = f['geometry']
    return [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []


def raster(features, where='main', pick=lambda f: True):
    """where: 'main' (fastlandsprojeksjon, ringer under 73,5° N) eller 'inset' (Svalbard)."""
    im = Image.new('L', (OW, OH), 0)
    d = ImageDraw.Draw(im)
    pr = proj_main if where == 'main' else proj_inset
    for f in features:
        if not pick(f):
            continue
        for poly in polys_of(f):
            ring = np.array([p[:2] for p in poly[0]])
            north = ring[:, 1].mean() >= INSET_LAT
            if (where == 'inset') != north or (where == 'inset' and ring[:, 0].mean() < 0):
                continue
            xs, ys = pr(ring[:, 0], ring[:, 1])
            if where == 'main' and (xs.max() < -50 or xs.min() > OW + 50 or ys.max() < -50 or ys.min() > OH + 50):
                continue
            d.polygon(list(zip(xs.tolist(), ys.tolist())), fill=255)
            for hole in poly[1:]:
                h = np.array([p[:2] for p in hole])
                hx, hy = pr(h[:, 0], h[:, 1])
                d.polygon(list(zip(hx.tolist(), hy.tolist())), fill=0)
    return np.asarray(im) > 127


countries = json.load(open(f'{NE}/ne_10m_admin_0_countries.geojson'))['features']
is_nor = lambda f: f['properties']['ADM0_A3'] == 'NOR'
nor = np.where(inset, raster(countries, 'inset', is_nor), raster(countries, 'main', is_nor))
land = np.where(inset, raster(countries, 'inset'), raster(countries, 'main'))
lake_f = json.load(open(f'{NE}/ne_10m_lakes.geojson'))['features'] + json.load(open(f'{NE}/ne_10m_lakes_europe.geojson'))['features']
lakes = raster(lake_f, 'main') & ~inset
glac_f = json.load(open(f'{NE}/ne_10m_glaciated_areas.geojson'))['features']
glacier = np.where(inset, raster(glac_f, 'inset'), raster(glac_f, 'main'))

# Relieffskygge: lys fra nordvest, 45°; norske fjell er høye, så overdrivelsen er liten.
cell = 1000 / (K * S)  # m per piksel på fastlandet (i innfeltet er skyggene litt sterkere, og det passer der)
gy, gx = np.gradient(elev * 2.2, cell)
slope = np.arctan(np.hypot(gx, gy))
aspect = np.arctan2(-gx, gy)
az, alt = math.radians(315), math.radians(42)
shade = np.clip(np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect), 0, 1)

# Hypsometri (m → farge): kyst og daler grønnaktige, skog mørkere, høyere opp brunt, bare fjell grå, topper snødekte.
stops = [(-5, (64, 88, 60)), (100, (74, 96, 62)), (300, (88, 100, 64)), (600, (110, 104, 70)), (900, (124, 110, 86)),
         (1200, (138, 132, 124)), (1500, (172, 172, 172)), (1800, (214, 218, 224)), (2300, (238, 241, 246))]
e = np.clip(elev, stops[0][0], stops[-1][0])
col = np.zeros((OH, OW, 3), np.float32)
for (e0, c0), (e1, c1) in zip(stops, stops[1:]):
    m = (e >= e0) & (e <= e1)
    t = ((e - e0) / (e1 - e0))[m][:, None]
    col[m] = np.array(c0) * (1 - t) + np.array(c1) * t
# På Svalbard (tundra, is) er lavlandet gråere.
col = np.where(inset[..., None], col * 0.55 + np.array((150, 146, 136)) * 0.45, col)

# Malerisk tekstur og skog i lavlandet.
rng = np.random.default_rng(7)
noise = sum(ndimage.zoom(rng.random((OH // f + 2, OW // f + 2)), f, order=1)[:OH, :OW] * w for f, w in ((64, 0.45), (16, 0.3), (4, 0.25)))
forest = np.clip((ndimage.zoom(rng.random((OH // 24 + 2, OW // 24 + 2)), 24, order=1)[:OH, :OW] - 0.5) * 4, 0, 1)
forest *= np.clip((700 - elev) / 400, 0, 1) * ~inset
col = col * (1 - 0.35 * forest[..., None]) + np.array((36, 58, 40)) * 0.35 * forest[..., None]
# Isbreer: lyst blåhvite.
gl = ndimage.gaussian_filter(glacier.astype(np.float32), 1.2)[..., None]
col = col * (1 - 0.8 * gl) + np.array((226, 236, 242)) * 0.8 * gl
col *= (0.88 + 0.24 * noise)[..., None]
col *= (0.38 + 0.95 * shade)[..., None]

sea = np.array((22, 52, 62), np.float32)
dist = ndimage.distance_transform_edt(~land) / S
seacol = sea[None, None, :] * (1 + 0.35 * np.exp(-dist / 14))[..., None]
out = np.where(land[..., None], col, seacol)
# Naboland: samme toner, men mattere og mørkere.
grey = out.mean(-1, keepdims=True)
out = np.where((land & ~nor)[..., None], (out * 0.35 + grey * 0.65) * 0.55, out)
out = np.where((lakes & land)[..., None], np.array((28, 62, 74), np.float32), out)

# Kantene tones ut til gjennomsiktig; Norge er ugjennomsiktig; innfeltet har eget hav og en tynn ramme.
edge = np.minimum.reduce([px, OW - px, py, OH - py]) / (0.08 * min(OW, OH))
alpha = np.clip(edge, 0, 1) ** 1.5 * 0.92
alpha = np.where(nor, 1.0, alpha)
alpha = np.maximum(alpha, ndimage.gaussian_filter(nor.astype(np.float32), 5) * 0.98)
alpha = np.where(inset, np.maximum(alpha, 0.94), alpha)
rgba = np.dstack([np.clip(out, 0, 255), alpha * 255]).astype(np.uint8)
img = Image.fromarray(rgba).filter(ImageFilter.SMOOTH)
os.makedirs('public/img', exist_ok=True)
img.save('public/img/map-no.webp', 'WEBP', quality=80, method=6)
img.resize((W, H), Image.LANCZOS).save(f'public/img/map-no-{W}.webp', 'WEBP', quality=80, method=6)
print('public/img/map-no.webp', img.size, f'map-no-{W}.webp', f'høyde {elev[nor].min():.0f}…{elev[nor].max():.0f} m')
