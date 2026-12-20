# Rebuilds assets/fonts from Google Fonts variable Noto fonts (OFL):
#   pip install fonttools && python3 scripts/build-fonts.py <dir with downloaded variable TTFs> assets/fonts
# Static instances (fixed weight) subset to Latin + Hangul/KS X 1001, kana/JIS X 0208, GB2312.
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset

src, out = sys.argv[1], sys.argv[2]

def chars_in(enc, lo, hi):
    out = []
    for cp in range(lo, hi + 1):
        try:
            chr(cp).encode(enc); out.append(cp)
        except UnicodeEncodeError:
            pass
    return out

latin = list(range(0x20, 0x7F)) + list(range(0xA0, 0x180)) + list(range(0x2010, 0x2070)) + [0x20AC, 0x2122, 0x2190, 0x2191, 0x2192, 0x2193, 0x2103]
cjk_punct = list(range(0x3000, 0x3040)) + list(range(0xFF01, 0xFF5F)) + [0x30FB]
sets = {
    "latin": latin,
    "ko": latin + cjk_punct + list(range(0xAC00, 0xD7A4)) + list(range(0x3131, 0x318F)) + chars_in("euc_kr", 0x4E00, 0x9FFF),
    "ja": latin + cjk_punct + list(range(0x3040, 0x3100)) + list(range(0x31F0, 0x3200)) + chars_in("shift_jis", 0x4E00, 0x9FFF),
    "sc": latin + cjk_punct + chars_in("gb2312", 0x4E00, 0x9FFF),
}

jobs = [
    ("NotoSans.ttf", {"wght": 400, "wdth": 100}, "latin", "NotoSans-Regular.ttf"),
    ("NotoSans.ttf", {"wght": 700, "wdth": 100}, "latin", "NotoSans-Bold.ttf"),
    ("NotoSansMono.ttf", {"wght": 500, "wdth": 100}, "latin", "NotoSansMono-Medium.ttf"),
    ("NotoSansKR.ttf", {"wght": 700}, "ko", "NotoSansKR-Bold.ttf"),
    ("NotoSansJP.ttf", {"wght": 700}, "ja", "NotoSansJP-Bold.ttf"),
    ("NotoSansSC.ttf", {"wght": 700}, "sc", "NotoSansSC-Bold.ttf"),
]
for name, axes, charset, outname in jobs:
    f = TTFont(f"{src}/{name}")
    f = instantiateVariableFont(f, axes)
    opts = subset.Options()
    # No GSUB features: pdf-lib/fontkit would apply them (e.g. vertical forms) and its subsetter drops substituted glyphs.
    opts.layout_features = ["kern"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.hinting = False
    s = subset.Subsetter(opts)
    s.populate(unicodes=sets[charset])
    s.subset(f)
    # fontkit (used by pdf-lib's subsetter) mis-reads glyphs unless each is padded to 4 bytes.
    f["glyf"].padding = 4
    for gname in f["glyf"].keys():
        g = f["glyf"][gname]
        if g.numberOfContours > 0:
            g.flags[0] &= ~0x40  # OVERLAP_SIMPLE set by the instancer; not needed for static fonts
    f.save(f"{out}/{outname}")
    print(outname)
