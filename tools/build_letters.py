"""Letter outlines for the big words, straight from the variable font (Anybody, OFL). Points of the same letter match up between widths, so the page
can slide between them. Writes public/letters.json. Run: tools/.venv/Scripts/python.exe tools/build_letters.py"""
import json, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import decomposeQuadraticSegment
SRC = "node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2"
f = TTFont(SRC); print({a.axisTag: (a.minValue, a.defaultValue, a.maxValue) for a in f["fvar"].axes}, "avar" in f, f["head"].unitsPerEm, "glyf" in f)
WID = [50, 75, 100, 125, 150]; N = 11
def flat(font, ch):
    gs, name = font.getGlyphSet(), font.getBestCmap()[ord(ch)]; pen = DecomposingRecordingPen(gs); gs[name].draw(pen); cs = []; cur = None
    for op, a in pen.value:
        if op == "moveTo": cur = a[0]; c = [cur]; cs.append(c)
        elif op == "lineTo": cur = a[0]; c.append(cur)
        elif op == "qCurveTo":
            for q, e in decomposeQuadraticSegment(a) if a[-1] is not None else []:
                for k in range(1, N + 1):
                    t = k / N; c.append(((1-t)**2*cur[0]+2*t*(1-t)*q[0]+t*t*e[0], (1-t)**2*cur[1]+2*t*(1-t)*q[1]+t*t*e[1]))
                cur = e
        elif op == "curveTo":
            p1, p2, e = a
            for k in range(1, N + 1):
                t = k / N; c.append(tuple((1-t)**3*cur[i]+3*t*(1-t)**2*p1[i]+3*t*t*(1-t)*p2[i]+t**3*e[i] for i in (0, 1)))
            cur = e
    return cs, font["hmtx"][name][0]
# the narrow cut is lighter: at full weight its holes close up when a word is pulled tight, and a stretched thing gets thinner anyway
WEIGHT = {50: 660, 75: 780, 100: 900, 125: 900, 150: 900}
fonts = {w: instantiateVariableFont(TTFont(SRC), {"wdth": w, "wght": WEIGHT[w]}) for w in WID}
cap = fonts[100]["OS/2"].sCapHeight; out = {"cap": cap, "widths": WID, "g": {}}
for ch in sys.argv[1] if len(sys.argv) > 1 else "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
    r = {w: flat(fonts[w], ch) for w in WID}; shape = [len(c) for c in r[100][0]]
    assert all([len(c) for c in r[w][0]] == shape for w in WID), ch
    # how far is a straight mix of 50/100/150 from the real 75 and 125?
    off = max(abs((a[i] + b[i]) / 2 - m[i]) for lo, mid, hi in ((50, 75, 100), (100, 125, 150)) for ca, cm, cb in zip(r[lo][0], r[mid][0], r[hi][0]) for a, m, b in zip(ca, cm, cb) for i in (0, 1))
    out["g"][ch] = {"a": [r[w][1] for w in (50, 100, 150)], "c": [[[round(v) for p in r[w][0][k] for v in p] for w in (50, 100, 150)] for k in range(len(shape))]}
    print(ch, "advance", out["g"][ch]["a"], "points", sum(shape), "mix error", round(off, 1))
out["widths"] = [50, 100, 150]; json.dump(out, open("public/letters.json", "w"), separators=(",", ":")); print("cap", cap)
