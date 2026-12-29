"""Makes the two tiny fonts that let the iPhone's widget move (iphone/Widget/Moving.swift). Needs `pip install fonttools`.
In FiniTickOn an even number is a solid square and everything else is empty. In FiniTickOff it is the odd ones."""
import pathlib
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

out = pathlib.Path(__file__).parent.parent / "iphone" / "Fonts"
names = {str(n): "digit%d" % n for n in range(10)} | {":": "colon", " ": "space", ".": "period", ",": "comma", "-": "hyphen"}
for font, solid in (("FiniTickOn", "02468"), ("FiniTickOff", "13579")):
    b = FontBuilder(1000, isTTF=True)
    b.setupGlyphOrder([".notdef", *names.values()])
    b.setupCharacterMap({ord(c): g for c, g in names.items()})
    glyphs = {}
    for c, g in [("", ".notdef"), *names.items()]:
        pen = TTGlyphPen(None)
        if c and c in solid:
            pen.moveTo((0, 0)); pen.lineTo((0, 1000)); pen.lineTo((1000, 1000)); pen.lineTo((1000, 0)); pen.closePath()
        glyphs[g] = pen.glyph()
    b.setupGlyf(glyphs)
    b.setupHorizontalMetrics({g: (1000, 0) for g in glyphs})
    b.setupHorizontalHeader(ascent=1000, descent=0)
    b.setupNameTable({"familyName": font, "styleName": "Regular", "psName": font, "fullName": font, "uniqueFontIdentifier": font})
    b.setupOS2(sTypoAscender=1000, sTypoDescender=0, sTypoLineGap=0, usWinAscent=1000, usWinDescent=0)
    b.setupPost()
    b.save(out / (font + ".ttf"))
