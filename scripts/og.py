#!/usr/bin/env python3
"""OG-bilder for hver by: public/img/og/<slug>.jpg (1200×630), utsnitt for denne timen.

Data fra scripts/og-data.ts (stdin): årstidens landskap (dag, natt eller skumring mellom dem), himmel etter solhøyde
og skydekke, bynavn og været akkurat nå. Bygget gjør dette hver time:
  bun scripts/og-data.ts | python3 scripts/og.py
Uten data (python3 scripts/og.py < /dev/null) brukes dagslandskapet uten tekst: slik lages reservebildene i
repoet når data ikke er tilgjengelig under bygget. Alltid også public/img/og.jpg (nettstedets kort: Oslo-landskap og "vaer.agdir.no").
Logo nede i venstre hjørne: Agdir-merket (scripts/agdir_mark.py), «Været» og en liten oransje «fra Agdir» under.
"""
import glob, json, os, random, re, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from agdir_mark import mark  # noqa: E402

W, H = 1200, 630
OUT = os.environ.get('OG_OUT', 'public/img/og')
# Adressen som står på bildene (SITE som i deploy.yml; standard vaer.agdir.no).
HOST = os.environ.get('SITE', 'https://vaer.agdir.no').removeprefix('https://')
FONT = os.path.join(os.path.dirname(__file__), 'fonts', 'BricolageGrotesque.ttf')
os.makedirs(OUT, exist_ok=True)


def font(size, weight, width=100):
    f = ImageFont.truetype(FONT, size)
    f.set_variation_by_axes([min(96, size), weight, width])
    return f


def sky(zenith, horizon):
    g = Image.new('RGB', (1, H))
    for y in range(H):
        k = (y / (H - 1)) ** 1.3
        g.putpixel((0, y), tuple(round(a + (b - a) * k) for a, b in zip(zenith, horizon)))
    return g.resize((W, H))


def stars(bg, amount):
    if amount <= 0:
        return
    rnd = random.Random(7)
    d = ImageDraw.Draw(bg, 'RGBA')
    for _ in range(140):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H * 0.55)
        r = rnd.choice((0.8, 1, 1, 1.3, 1.8))
        a = round(255 * amount * rnd.uniform(0.35, 1) * (1 - y / (H * 0.6)))
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 240, a))


def land(path):
    im = Image.open(path).convert('RGBA')
    s = W / im.width
    im = im.resize((W, round(im.height * s)), Image.LANCZOS)
    # Tom (gjennomsiktig) himmel øverst, gress nederst: tar et bånd nærmere toppen, slik at byen havner i midten og det
    # blir plass til tekst over den.
    top = round((im.height - H) * 0.2)
    return im.crop((0, top, W, top + H)) if im.height >= H else im


def text(bg, name, line, url, brand=True):
    big, small = font(96, 760), font(48, 520)
    # Myk skygge under bokstavene, slik at teksten er lesbar både mot lys himmel og mot bygninger.
    shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(shade)
    d.text((64, 52), name, font=big, fill=(4, 12, 18, 200))
    if line:
        d.text((68, 168), line, font=small, fill=(4, 12, 18, 200))
    bg.alpha_composite(shade.filter(ImageFilter.GaussianBlur(14)))
    d = ImageDraw.Draw(bg)
    d.text((64, 52), name, font=big, fill=(255, 255, 255))
    if line:
        d.text((68, 168), line, font=small, fill=(255, 240, 214))
    f = font(30, 640)
    tw = d.textlength(url, font=f)
    d.rounded_rectangle((W - tw - 84, 44, W - 44, 96), 26, fill=(6, 14, 20, 150))
    d.text((W - tw - 64, 52), url, font=f, fill=(255, 255, 255))
    if brand:
        logo(bg)


BRAND = 'Været'
BY = 'fra Agdir'
ORANGE = (240, 138, 36)


def logo(bg, x=64, y=H - 112, size=66):
    """Agdir-merket, «Været» og liten oransje «fra Agdir» under, nede i venstre hjørne."""
    f, fb = font(48, 760), font(24, 700)
    d = ImageDraw.Draw(bg)
    m = mark(size)
    gap = 14
    tw = m.width + gap + max(d.textlength(BRAND, font=f), d.textlength(BY, font=fb))
    # Skygge, slik at det er lesbart også mot lyst gress/snø.
    shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shade).rounded_rectangle((x - 16, y - 12, x + tw + 16, y + size + 12), 22, fill=(4, 12, 18, 150))
    bg.alpha_composite(shade.filter(ImageFilter.GaussianBlur(10)))
    bg.alpha_composite(m, (x, y))
    tx = x + m.width + gap
    d.text((tx, y - 2), BRAND, font=f, fill=(255, 255, 255), anchor='lt')
    d.text((tx + 2, y + size + 2), BY, font=fb, fill=ORANGE, anchor='ld')


def qr_code(bg, q, box=150, pad=10):
    """QR-kode (modulmatrise fra og-data.ts) på et hvitt kort nede i høyre hjørne."""
    if not q:
        return
    n = q['size']
    cell = (box - 2 * pad) / n
    x0, y0 = W - 44 - box, H - 44 - box
    d = ImageDraw.Draw(bg)
    d.rounded_rectangle((x0, y0, x0 + box, y0 + box), 14, fill=(255, 255, 255))
    bits = q['bits']
    for r in range(n):
        for c in range(n):
            if bits[r * n + c] == '1':
                x, y = x0 + pad + c * cell, y0 + pad + r * cell
                d.rectangle((round(x), round(y), round(x + cell) - 1, round(y + cell) - 1), fill=(0, 0, 0))


def fish_shape(d, x, y, w, on):
    """Fiskesilhuett (som sideikonet): kropp og hale, øye."""
    h = w * 0.58
    col = (159, 227, 207, 255) if on else (78, 96, 104, 255)
    d.ellipse((x, y, x + w * 0.72, y + h), fill=col)
    d.polygon([(x + w * 0.62, y + h / 2), (x + w, y + h * 0.05), (x + w, y + h * 0.95)], fill=col)
    if on:
        r = w * 0.045
        d.ellipse((x + w * 0.17 - r, y + h * 0.42 - r, x + w * 0.17 + r, y + h * 0.42 + r), fill=(11, 24, 32, 255))


def fish_card(bg, title, f, url, sub=None, q=None):
    """Fiskekort: mørkere venstre side, tittel, fisker, vurdering, dato og beste tid."""
    shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(shade)
    for i in range(W):
        a = round(190 * max(0.0, 1 - i / (W * 0.85)))
        d.line((i, 0, i, H), fill=(5, 14, 20, a))
    bg.alpha_composite(shade)
    d = ImageDraw.Draw(bg, 'RGBA')
    d.text((64, 50), title, font=font(78, 760), fill=(255, 255, 255))
    for i in range(4):
        fish_shape(d, 66 + i * 104, 168, 88, i < f['score'])
    d.text((64, 248), f['word'][0].upper() + f['word'][1:], font=font(64, 720), fill=(159, 227, 207))
    lines = [f"{f['date']}"]
    if sub:
        lines.append(sub)
    elif f.get('best'):
        lines.append(f"beste tid {f['best']}")
    for j, ln in enumerate(lines):
        d.text((66, 340 + j * 54), ln, font=font(42, 540), fill=(255, 240, 214))
    ft = font(30, 640)
    tw = d.textlength(url, font=ft)
    d.rounded_rectangle((W - tw - 84, 44, W - 44, 96), 26, fill=(6, 14, 20, 170))
    d.text((W - tw - 64, 52), url, font=ft, fill=(255, 255, 255))
    logo(bg)
    qr_code(bg, q)


raw = sys.stdin.read().strip() if not sys.stdin.isatty() else ''
items = json.loads(raw) if raw else []
if not items:
    # Uten data: dagslandskap for hver by som har eget bilde (én årstid per by; vinter først).
    seen = set()
    for f in sorted(glob.glob('src/data/places/*/*-day.webp'), key=lambda x: ('/winter-' not in x, x)):
        m = re.match(r'(winter|spring|summer|autumn)-day\.webp$', os.path.basename(f))
        slug = os.path.basename(os.path.dirname(f))
        if not m or slug in seen:
            continue
        seen.add(slug)
        items.append({'slug': slug, 'name': None, 'day': f, 'night': None, 'alt': 30,
                      'zenith': (74, 132, 186), 'horizon': (196, 216, 228), 'temp': None, 'what': None})

for it in items:
    bg = sky(it['zenith'], it['horizon']).convert('RGBA')
    alt = it['alt']
    stars(bg, max(0.0, min(1.0, (-alt - 7) / 8)))
    day = land(it['day'])
    # Landskap: dag over +2°, natt under −6°, mellom dem går det over i hverandre (skumring).
    night_k = max(0.0, min(1.0, (2 - alt) / 8)) if it['night'] else 0.0
    if night_k >= 1:
        layer = land(it['night'])
    elif night_k > 0:
        layer = Image.blend(day, land(it['night']), night_k)
    else:
        layer = day
    bg.alpha_composite(layer, (0, H - layer.height))
    # <slug>-landscape.jpg uten tekst: for stedssider som låner utsnittet til nærmeste by.
    bg.convert('RGB').save(f"{OUT}/{it['slug']}-landscape.jpg", quality=84, optimize=True, progressive=True)
    # Fiskekort: <slug>-fishing.jpg for byens fiskeside, fishing.jpg for den felles /fiske-siden (bare det, uten værkort).
    if it.get('fish'):
        fb = bg.copy()
        if it.get('best'):
            fish_card(fb, 'Fiskekalender', it['fish'], f'{HOST}/fiske', 'best i dag: ' + ', '.join(it['best']), it.get('qrFish'))
            fb.convert('RGB').save(f"{OUT}/fishing.jpg", quality=84, optimize=True, progressive=True)
            continue
        fish_card(fb, f"Fiske: {it['name']}", it['fish'], f"{HOST}/{it['slug']}/fiske", None, it.get('qrFish'))
        fb.convert('RGB').save(f"{OUT}/{it['slug']}-fishing.jpg", quality=84, optimize=True, progressive=True)
    line = ' · '.join(x for x in (it.get('temp'), it.get('what')) if x)
    if it.get('name'):
        text(bg, it['name'], line, f"{HOST}/{it['slug']}")
        qr_code(bg, it.get('qr'))
    bg.convert('RGB').save(f"{OUT}/{it['slug']}.jpg", quality=84, optimize=True, progressive=True)
# Uten data: reservebildet for fiskesidene er samme landskap uten tekst (ellers ville FB stått uten bilde).
if not raw:
    import shutil
    for it in items:
        shutil.copyfile(f"{OUT}/{it['slug']}-landscape.jpg", f"{OUT}/{it['slug']}-fishing.jpg")
    if os.path.exists(f"{OUT}/oslo-landscape.jpg"):
        shutil.copyfile(f"{OUT}/oslo-landscape.jpg", f"{OUT}/fishing.jpg")

# Nettstedskort public/img/og.jpg (standard i Base.astro): Oslos dagslandskap, «Været i Norge» og logoen nede til venstre.
site = next((f for f in sorted(glob.glob('src/data/places/oslo/*-day.webp'), key=lambda x: '/winter-' not in x)), None)
if site:
    bg = sky((74, 132, 186), (196, 216, 228)).convert('RGBA')
    layer = land(site)
    bg.alpha_composite(layer, (0, H - layer.height))
    text(bg, 'Været i Norge', 'som et levende landskap', HOST)
    bg.convert('RGB').save(os.path.join(os.path.dirname(OUT.rstrip('/')), 'og.jpg'), quality=84, optimize=True, progressive=True)
print(f'og: {len(items)}', file=sys.stderr)
