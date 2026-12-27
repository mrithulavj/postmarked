"""Builds letters.js and CREDITS.md, and crops card art into img/.
Usage: python3 tools/build_letters.py [folder with downloaded originals]
Without a folder it only rewrites letters.js and CREDITS.md from cards.json and the art already in img/."""
import colorsys, json, os, sys
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else None
cards = json.load(open(f'{ROOT}/tools/cards.json', encoding='utf8'))
hexa = lambda c: '#%02x%02x%02x' % tuple(int(max(0, min(1, x)) * 255) for x in c)

def lum(h):
    f = lambda v: v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    r, g, b = (f(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))
    return .2126 * r + .7152 * g + .0722 * b

def envelope(path):
    """The picture's most characterful colour, softened into an envelope."""
    q = Image.open(path).convert('RGB').resize((90, 60)).quantize(10)
    pal, best = q.getpalette(), None
    for n, i in q.getcolors():
        h, l, s = colorsys.rgb_to_hls(*(v / 255 for v in pal[i * 3:i * 3 + 3]))
        score = s * (1 - abs(l - .5) * 1.6) * n ** .35
        if best is None or score > best[0]: best = (score, h, l, s)
    _, h, l, s = best
    l, s = (.74 if l > .42 else .3), min(max(s, .25), .48)
    return hexa(colorsys.hls_to_rgb(h, l, s)), hexa(colorsys.hls_to_rgb(h, l - .07, s))

out, credits = {}, []
for c in cards:
    key, art = c['key'], f"{ROOT}/img/{c['key']}.jpg"
    if SRC and c.get('src'):
        im = Image.open(f"{SRC}/{c['src']}.jpg").convert('RGB')
        l, t, r, b = c.get('crop', [.012, .012, .988, .955])
        im = im.crop((int(im.width * l), int(im.height * t), int(im.width * r), int(im.height * b)))
        if im.width / im.height < 1.5:   # keep every card close to postcard shape
            h = int(im.width / 1.5); y = int((im.height - h) * c.get('focus', .5)); im = im.crop((0, y, im.width, y + h))
        im.resize((960, round(960 * im.height / im.width)), Image.LANCZOS).save(art, quality=82, optimize=True)
    d = {k: c[k] for k in ('country', 'region', 'map', 'at', 'wonder', 'retired', 'near', 'name', 'year', 'paper', 'print', 'env', 'env2', 'text', 'wax', 'head', 'note', 'edge', 'foot') if k in c}
    if 'env' not in d: d['env'], d['env2'] = envelope(art)
    if 'env2' not in d: d['env2'] = hexa([int(d['env'][i:i + 2], 16) / 255 * .9 for i in (1, 3, 5)])
    d.setdefault('text', '#1f2c2c' if lum(d['env']) > .22 else '#fbf1de')
    if 'word' in c:
        d['head'] = f"<b class=\"{c['type']}\">{c['word']}</b>"
        d['edge'], d['foot'] = c['year'], c['name']
    if c.get('credit'): d['credit'] = c['credit']
    out[key] = d
    if c.get('credit'): credits.append(f"| {c['country']} | {c['name']}{' (retired)' if c.get('retired') else ''} | {c['credit']} |")
with open(f'{ROOT}/letters.js', 'w', encoding='utf8') as f:
    f.write('// Made by tools/build_letters.py from tools/cards.json. Edit those, then run the script.\nself.POSTMARKED_CARDS = {\n')
    for k, d in out.items(): f.write(f'  {k}: {json.dumps(d, ensure_ascii=False)},\n')
    f.write('};\n')
with open(f'{ROOT}/CREDITS.md', 'w', encoding='utf8') as f:
    f.write('# Picture credits\n\nThese pictures come from Wikimedia Commons and the Library of Congress, under the names below. Photographs marked CC BY or CC BY-SA were cropped and lightly tinted; the cropped versions are shared under the same licence as the original.\n\n| Country | Card | Source |\n|---|---|---|\n' + '\n'.join(credits) + '\n\nThe globe uses [d3-geo](https://github.com/d3/d3-geo), [topojson-client](https://github.com/topojson/topojson-client) and [world-atlas](https://github.com/topojson/world-atlas) (ISC licence, Mike Bostock), with map data from Natural Earth (public domain).\n')
live = [d for d in out.values() if not d.get('retired')]
print(len(live), 'letters,', len({d['country'] for d in live}), 'countries,', len(out) - len(live), 'retired')
