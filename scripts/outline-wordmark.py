# One-off: outlines "Lucid" (600) + "Tab" (300) from Onest and stores the paths for build-brand.mjs.
# Needs: python -m pip install fonttools brotli
import json
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

SRC = 'node_modules/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2'
x = 0
out = []
TRACK = -34
for text, w in (('Lucid', 610), ('Tab', 330)):
    f = instantiateVariableFont(TTFont(SRC), {'wght': w})
    gs, cmap = f.getGlyphSet(), f.getBestCmap()
    upm = f['head'].unitsPerEm
    d = []
    if w == 330:
        x += 26  # optical: the heavy d needs air before the thin T
    for ch in text:
        g = cmap[ord(ch)]
        p = SVGPathPen(gs, ntos=lambda v: ('%.1f' % v).rstrip('0').rstrip('.'))
        k = -46 if ch == 'a' else 0  # T over a
        x += k
        gs[g].draw(TransformPen(p, (1, 0, 0, -1, x, 0)))
        x += gs[g].width + TRACK
        d.append(p.getCommands())
    out.append(''.join(d))
json.dump({'upm': upm, 'width': round(x - TRACK), 'cap': TTFont(SRC)['OS/2'].sCapHeight, 'lucid': out[0], 'tab': out[1]},
          open('assets/brand/wordmark.json', 'w'), indent=1)
print(upm, x)
