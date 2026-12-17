"""Trading-card art for the trail deck: a small funny patrol scene per card, built from the mascot
generator's cats and capybara (flat sticker style). Writes web/art/cards/card-<n>.svg and dare-<n>.svg.
Run: python3 native/scripts/art/cards.py <mascots dir with gen.py and cats8.py> <out dir> [--png]"""
import sys, os
MASC, OUT = sys.argv[1], sys.argv[2]
PNG = "--png" in sys.argv
os.makedirs(OUT, exist_ok=True)
g = {"__name__": "gen"}
sys.argv = ["gen.py", "/tmp/sp-gen-out"]; os.makedirs("/tmp/sp-gen-out", exist_ok=True)
exec(open(os.path.join(MASC, "gen.py")).read(), g)
src = open(os.path.join(MASC, "cats8.py")).read()
src = src[src.index("def cat8"):src.index("specs = [")]
exec(src, g)
el, render, cat, capybara, cat8, ranger_hat, O = g["el"], g["render"], g["cat"], g["capybara"], g["cat8"], g["ranger_hat"], g["O"]
S = f'stroke="{O}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"'

def _is_eye(p):
    a = p["a"]
    return p["tag"] in ("circle", "ellipse") and a.get("cx") in (93, 95.5, 147, 149.5) and 100 <= a.get("cy", 0) <= 112
def _is_mouth(p):
    return p["tag"] == "path" and str(p["a"].get("d", "")).startswith(("M120 12", "M120 13", "M106 13", "M106 14"))
def face(parts, f, line=O, my=136):
    out = [p for p in parts if not _is_eye(p) and not (f in ("shock", "sing", "smirk") and _is_mouth(p))]
    if f == "sleep":
        out += [el("path", stroke=line, sw=4.5, d=f"M{x-8} 108 Q{x} 116 {x+8} 108") for x in (93, 147)]
    elif f in ("happy", "sing"):
        out += [el("path", stroke=line, sw=4.5, d=f"M{x-8} 113 Q{x} 102 {x+8} 113") for x in (93, 147)]
    elif f == "flat":
        out += [el("path", stroke=line, sw=5, d=f"M{x-9} 110 L{x+9} 110") for x in (93, 147)]
    elif f == "smirk":
        out += [el("path", stroke=line, sw=5, d=f"M{x-9} 111 Q{x} 106 {x+9} 111") for x in (93, 147)]
        out += [el("path", stroke=line, sw=4.5, d="M136 94 L158 88"), el("path", stroke=line, sw=4.5, d="M84 98 L104 98"),
                el("path", stroke=line, sw=4.5, d="M120 124 L120 132"), el("path", stroke=line, sw=4.5, d="M104 140 Q122 146 140 132")]
    elif f == "shock":
        for x in (93, 147):
            out += [el("circle", fill="#fff", sw=4, cx=x, cy=106, r=12), el("circle", fill="#1a1314", stroke="none", cx=x, cy=107, r=5)]
    if f in ("shock", "sing"):
        out += [el("ellipse", fill="#7a2e2a", sw=4, stroke=O, cx=120, cy=my + 8, rx=8, ry=11)]
    return out

# The crew's cats (the same eight as the cat picker), by look.
CATS = {
    "orange": dict(fur="#ef9a46", dark="#c96f26", muz="#fbe9cf", pattern="stripes"),
    "black": dict(fur="#3d3638", dark="#262022", muz="#5f5658", line="#f3e6d6", gold_eyes=True),
    "tux": dict(fur="#8e989f", dark="#6b757c", muz="#ffffff", pattern="bib"),
    "calico": dict(fur="#fbf4e8", dark="#d9cbb5", muz="#fff", pattern="calico"),
}
def kitty(kind, f=None, acc=None, hat=False):
    kw = dict(CATS[kind]); line = kw.get("line", O)
    parts = cat8_parts(kw, acc)
    if f: parts = face(parts, f, line)
    if hat: parts += ranger_hat()
    return render(parts)
def cat8_parts(kw, acc):
    # cat8 returns rendered SVG with a name tag; rebuild its parts without the tag by capturing render's input.
    cap = {}
    real = g["render"]
    g["render"] = lambda parts, *a, **k: cap.setdefault("p", parts) and ""
    try: cat8(acc=acc, **kw)
    finally: g["render"] = real
    return [p for p in cap["p"] if not (p["tag"] == "circle" and p["a"].get("cx") == 50 and p["a"].get("cy") == 196)]
def capy(f=None, kind="plain"):
    parts = capybara(kind)
    return render(face(parts, f) if f else parts)

def at(inner, x, y, s, flip=False):
    t = f"translate({x} {y}) scale({-s if flip else s} {s})" + (" translate(-240 0)" if flip else "")
    return f'<g transform="{t}">{inner}</g>'
def sky(a, b, id_):
    return (f'<defs><linearGradient id="{id_}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient></defs>'
            f'<rect width="300" height="200" fill="url(#{id_})"/>')
def pine(x, y, h, c="#3d6448"):
    w = h * 0.42
    return (f'<rect x="{x-3}" y="{y-5}" width="6" height="10" fill="#6b4426" {S}/>'
            f'<path d="M{x} {y-h} L{x+w*0.6} {y-h*0.55} L{x+w*0.35} {y-h*0.55} L{x+w} {y} L{x-w} {y} L{x-w*0.35} {y-h*0.55} L{x-w*0.6} {y-h*0.55} Z" fill="{c}" {S}/>')
def hill(d, c): return f'<path d="{d}" fill="{c}" {S}/>'
def stump(x, y, w=70, h=34):
    return (f'<path d="M{x} {y} v{h} q{w/2} 10 {w} 0 v{-h} Z" fill="#9a6a3c" {S}/>'
            f'<ellipse cx="{x+w/2}" cy="{y}" rx="{w/2}" ry="9" fill="#d9b07a" {S}/>'
            f'<ellipse cx="{x+w/2}" cy="{y}" rx="{w/4}" ry="4.5" fill="none" stroke="#b5874f" stroke-width="2.5"/>')
def note(x, y, s=1, c=O):
    return (f'<g transform="translate({x} {y}) scale({s})"><path d="M0 0 v-22 l14 -5 v22" fill="none" stroke="{c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<ellipse cx="-4" cy="1" rx="6" ry="4.5" fill="{c}"/><ellipse cx="10" cy="-4" rx="6" ry="4.5" fill="{c}"/></g>')
def star(x, y, r, c="#fff6c8"):
    return f'<path d="M{x} {y-r} Q{x} {y} {x+r} {y} Q{x} {y} {x} {y+r} Q{x} {y} {x-r} {y} Q{x} {y} {x} {y-r} Z" fill="{c}"/>'
def svg(body): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200">{body}</svg>'

ART = {}

# 29 Coffee: a ranger cat on serious guard duty over one latte.
cup = (f'<path d="M196 92 l6 58 q14 8 28 0 l6 -58 Z" fill="#fffaf0" {S}/>'
       f'<path d="M198 108 l3 28 q15 7 30 0 l3 -28 Z" fill="#c98a52" {S}/>'
       f'<rect x="192" y="84" width="48" height="12" rx="5" fill="#6f9551" {S}/>'
       + "".join(f'<path d="M{x} 76 q-6 -8 0 -16 q6 -8 0 -16" fill="none" stroke="#fffaf0" stroke-width="5" stroke-linecap="round"/>' for x in (206, 222)))
ART["card-29"] = svg(sky("#f7dfa6", "#fbeccb", "s29")
    + pine(36, 140, 70) + pine(270, 132, 58) + pine(250, 146, 46, "#4f7a52")
    + hill("M-5 150 Q90 126 160 142 T305 136 V205 H-5 Z", "#9dbb84")
    + stump(181, 150, 70, 30) + cup
    + at(kitty("orange", "flat", acc="stick", hat=True), 58, 54, 0.5)
    + f'<path d="M150 70 l8 -8 M154 82 l10 -2" stroke="{O}" stroke-width="3.5" stroke-linecap="round"/>')

# 39 One argument: the capybara has ruled, with trophy. A black cat cannot believe it.
trophy = (f'<path d="M170 64 h34 v10 q0 26 -17 30 q-17 -4 -17 -30 Z" fill="#f0b838" {S}/>'
          f'<path d="M170 70 q-12 0 -10 12 q2 8 12 8 M204 70 q12 0 10 12 q-2 8 -12 8" fill="none" {S}/>'
          f'<rect x="182" y="102" width="10" height="10" fill="#d99a1f" {S}/><rect x="172" y="110" width="30" height="9" rx="3" fill="#9a6a3c" {S}/>'
          + star(187, 82, 6, "#fff6c8"))
ART["card-39"] = svg(sky("#bfe0f2", "#e7f3fa", "s39")
    + hill("M-5 120 L50 70 L95 112 L150 60 L215 118 L260 82 L305 116 V205 H-5 Z", "#a9c4d6")
    + hill("M-5 152 Q100 130 180 146 T305 140 V205 H-5 Z", "#9dbb84")
    + stump(120, 144, 90, 40) + trophy
    + at(capy("happy"), 96, 34, 0.48)
    + at(kitty("black", "shock"), 4, 92, 0.38)
    + f'<text x="64" y="84" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="900" font-size="30" fill="#d9534f" stroke="#fffaf0" stroke-width="5" paint-order="stroke" transform="rotate(12 64 84)">?!</text>')

# 47 Dinner: a candlelit picnic under the stars, fish for everyone.
stars = "".join(star(x, y, r) for x, y, r in [(30, 26, 5), (70, 50, 3.5), (120, 22, 4), (230, 30, 5), (270, 60, 3.5), (180, 52, 3), (150, 40, 2.5)])
table = (f'<rect x="40" y="132" width="220" height="16" rx="4" fill="#fffaf0" {S}/>'
         + "".join(f'<rect x="{40+i*20}" y="132" width="10" height="16" fill="#d9534f" opacity=".85"/>' for i in range(11))
         + f'<rect x="40" y="132" width="220" height="16" rx="4" fill="none" {S}/>'
         + f'<rect x="60" y="148" width="10" height="36" fill="#9a6a3c" {S}/><rect x="230" y="148" width="10" height="36" fill="#9a6a3c" {S}/>')
plate = lambda x: (f'<ellipse cx="{x}" cy="130" rx="26" ry="7" fill="#fffaf0" {S}/>'
                   f'<path d="M{x-14} 126 q10 -10 22 0 l8 -6 v12 l-8 -6 q-12 10 -22 0 Z" fill="#9fc3d8" {S}/>')
candle = lambda x: (f'<rect x="{x-4}" y="104" width="8" height="24" rx="2" fill="#fffaf0" {S}/>'
                    f'<path d="M{x} 90 q7 8 0 14 q-7 -6 0 -14 Z" fill="#f6c453" stroke="#d99a1f" stroke-width="2"/>'
                    f'<circle cx="{x}" cy="98" r="16" fill="#f6c453" opacity=".18"/>')
ART["card-47"] = svg(sky("#1f2d4a", "#3c4f78", "s47") + stars
    + f'<circle cx="250" cy="44" r="20" fill="#fff6c8"/><circle cx="258" cy="38" r="17" fill="#2b3b5e"/>'
    + pine(18, 160, 90, "#2c4a3a") + pine(286, 166, 80, "#2c4a3a")
    + hill("M-5 168 Q150 150 305 166 V205 H-5 Z", "#4f7a52")
    + at(kitty("tux", "happy"), 52, 46, 0.42) + at(kitty("calico", "happy", acc="sunhat"), 152, 44, 0.42)
    + table + plate(98) + plate(202) + candle(150))

# Dare 1 Karaoke memo: a black cat belts out a ballad into a pinecone. The owl would like it to stop.
mic = (f'<rect x="176" y="118" width="6" height="30" rx="3" fill="#9a6a3c" {S} transform="rotate(20 179 133)"/>'
       f'<ellipse cx="184" cy="112" rx="12" ry="16" fill="#9a6a3c" {S} transform="rotate(20 184 112)"/>'
       + "".join(f'<path d="M{176+dx} {104+dy} l8 4" stroke="#6b4426" stroke-width="3" stroke-linecap="round"/>' for dx, dy in [(0, 0), (2, 8), (4, 16), (6, -6)]))
owl = (f'<path d="M240 60 h60" stroke="#6b4426" stroke-width="7" stroke-linecap="round"/>'
       f'<ellipse cx="262" cy="40" rx="16" ry="20" fill="#a9825a" {S}/>'
       f'<path d="M248 24 l4 8 l6 -6 M276 24 l-4 8 l-6 -6" fill="#a9825a" {S}/>'
       f'<circle cx="256" cy="36" r="6" fill="#fffaf0" {S}/><circle cx="268" cy="36" r="6" fill="#fffaf0" {S}/>'
       f'<path d="M252 36 h8 M264 36 h8" stroke="{O}" stroke-width="3" stroke-linecap="round"/>'
       f'<path d="M260 44 l2 4 l2 -4 Z" fill="#f0b838" stroke="{O}" stroke-width="2"/>')
ART["dare-1"] = svg(sky("#3b2150", "#b8577a", "d1")
    + "".join(star(x, y, r) for x, y, r in [(24, 22, 4), (64, 40, 3), (150, 18, 3.5), (200, 34, 2.5)])
    + f'<path d="M120 0 L60 200 H230 L170 0 Z" fill="#ffe7f3" opacity=".22"/>'
    + hill("M-5 160 Q120 140 305 158 V205 H-5 Z", "#4f6a4a")
    + stump(92, 156, 106, 26)
    + at(kitty("black", "sing"), 85, 46, 0.46) + mic
    + note(54, 70, 1.1, "#ffd6ea") + note(30, 112, .9, "#ffd6ea")
    + at(capy("smirk"), 206, 96, 0.36)
    + owl)

for name, s in ART.items():
    open(os.path.join(OUT, name + ".svg"), "w").write(s)
    if PNG:
        import cairosvg
        cairosvg.svg2png(bytestring=s.encode(), write_to=os.path.join(OUT, name + ".png"), output_width=600)
print("wrote", len(ART))
