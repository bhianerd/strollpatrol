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
    "siamese": dict(fur="#f1e2c6", dark="#7a5232", muz="#e9d5b3", pattern="mask", ears="#7a5232"),
    "white": dict(fur="#fdfcf8", dark="#ddd8cc", muz="#fff"),
    "brown": dict(fur="#9a6b45", dark="#6e4a2c", muz="#e9cfa8", pattern="stripes"),
    "blue": dict(fur="#7c8fa6", dark="#5b6c82", muz="#dfe6ee", gold_eyes=True),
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

# ---------- props: small flat stickers drawn around (0, 0), about 60 units across ----------
def P(d, fill, sw=4): return f'<path d="{d}" fill="{fill}" stroke="{O}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"/>'
def C_(cx, cy, r, fill, sw=4): return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{O}" stroke-width="{sw}"/>'
def E_(cx, cy, rx, ry, fill, sw=4): return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{O}" stroke-width="{sw}"/>'
def R_(x, y, w, h, fill, rx=4, sw=4): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{O}" stroke-width="{sw}"/>'
def L_(d, c=O, sw=4): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"/>'
def T_(x, y, t, size=14, fill=O, anchor="middle"):
    return f'<text x="{x}" y="{y}" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="900" font-size="{size}" fill="{fill}" text-anchor="{anchor}">{t}</text>'
CREAM, RED, GOLD, LEAF, SKY, BARK, PINK, PURPLE = "#fffaf0", "#d9534f", "#f0b838", "#6f9551", "#9fc3d8", "#9a6a3c", "#f2a2a0", "#8e6bb8"
PROPS = {
    "cup": P("M-20 -26 l5 50 q15 7 30 0 l5 -50 Z", CREAM) + P("M-17 -10 l3 24 q14 6 28 0 l3 -24 Z", "#c98a52") + R_(-24, -34, 48, 11, LEAF, 5),
    "mug": P("M-18 -18 h32 v30 q0 10 -10 10 h-12 q-10 0 -10 -10 Z", "#f2a541") + L_("M14 -10 q14 0 12 12 q-2 8 -12 6") + L_("M-6 -28 q-4 -6 0 -12 M4 -28 q-4 -6 0 -12", CREAM, 4),
    "phone": R_(-15, -28, 30, 54, "#3d3638", 7) + R_(-10, -21, 20, 36, SKY, 3, 2.5) + C_(0, 20, 2.5, CREAM, 0),
    "book": P("M-28 -18 q14 -6 28 2 q14 -8 28 -2 v36 q-14 -6 -28 2 q-14 -8 -28 -2 Z", "#4a8fc0") + L_("M0 -16 v36") + L_("M-22 -8 q8 -3 16 1 M-22 0 q8 -3 16 1 M6 -7 q8 -4 16 -1", CREAM, 2.5),
    "tv": R_(-30, -22, 60, 40, "#6b4426", 8) + R_(-24, -16, 48, 28, "#9fd3e8", 4, 3) + L_("M-12 -22 l-10 -12 M12 -22 l10 -12") + L_("M-16 18 v6 M16 18 v6"),
    "headphones": L_("M-22 6 q0 -32 22 -32 q22 0 22 32", O, 7) + R_(-30, 0, 14, 22, RED, 6) + R_(16, 0, 14, 22, RED, 6),
    "camera": R_(-28, -16, 56, 36, "#5c6670", 7) + R_(-12, -24, 20, 10, "#5c6670", 3) + C_(0, 2, 12, SKY) + C_(0, 2, 5, "#2b3b5e", 0) + C_(18, -8, 3, GOLD, 0),
    "letter": R_(-30, -20, 60, 40, CREAM, 4) + L_("M-28 -18 L0 4 L28 -18") + C_(0, 4, 6, RED, 3),
    "heart": P("M0 18 C-26 2 -24 -20 -10 -20 C-4 -20 0 -14 0 -10 C0 -14 4 -20 10 -20 C24 -20 26 2 0 18 Z", "#ef6b7a"),
    "pan": E_(-6, 0, 24, 18, "#4a4446") + L_("M16 -4 l24 -10", O, 8) + E_(-6, 0, 12, 9, CREAM, 2.5) + C_(-4, 1, 5, GOLD, 0),
    "sun": "".join(L_(f"M{round(26*__import__('math').cos(a/8*6.283),1)} {round(26*__import__('math').sin(a/8*6.283),1)} L{round(36*__import__('math').cos(a/8*6.283),1)} {round(36*__import__('math').sin(a/8*6.283),1)}", "#e9a01d", 5) for a in range(8)) + C_(0, 0, 20, "#f6c453"),
    "cloud": P("M-28 10 q-8 -14 8 -16 q2 -14 18 -12 q10 -10 22 2 q14 0 12 14 q0 12 -12 12 h-40 q-10 0 -8 0 Z", CREAM),
    "map": P("M-30 -20 l20 6 l20 -6 l20 6 v38 l-20 -6 l-20 6 l-20 -6 Z", "#e9d5a8") + L_("M-10 -14 v38 M10 -20 v38", O, 2.5) + L_("M-22 10 q10 -12 18 -2 q8 8 18 -8", RED, 3),
    "pin": P("M0 26 C-16 6 -18 -4 -18 -10 a18 18 0 0 1 36 0 c0 6 -2 16 -18 36 Z", RED) + C_(0, -10, 7, CREAM, 3),
    "puzzle": P("M-22 -22 h14 q0 -10 8 -10 q8 0 8 10 h14 v14 q10 0 10 8 q0 8 -10 8 v16 h-44 Z", "#7fb26a"),
    "sprout": P("M-18 10 h36 l-5 18 h-26 Z", "#c96f26") + L_("M0 10 v-20", "#4f7a52", 5) + P("M0 -8 q-22 -2 -22 -18 q18 -2 22 18 Z", "#8cc06e") + P("M0 -12 q20 -4 22 -18 q-18 -2 -22 18 Z", "#8cc06e"),
    "clapper": R_(-28, -8, 56, 32, "#3d3638", 3) + P("M-28 -10 l52 -16 l4 12 l-52 16 Z", "#3d3638") + L_("M-16 -14 l8 10 M-2 -18 l8 10 M12 -22 l8 10", CREAM, 4) + L_("M-18 4 h36 M-18 12 h24", CREAM, 3),
    "bowl": P("M-30 -4 h60 q-4 28 -30 28 q-26 0 -30 -28 Z", RED) + L_("M-18 -6 q4 -14 10 -2 q4 -14 10 -2 q4 -14 10 -2", "#f6d48a", 4) + L_("M10 -6 l16 -30 M16 -4 l18 -28", BARK, 4),
    "palette": P("M0 -24 c22 0 32 14 28 26 c-3 10 -14 4 -18 10 c-4 8 4 14 -8 14 c-26 0 -32 -16 -32 -26 c0 -14 12 -24 30 -24 Z", "#f3dcb2") + C_(-12, -8, 5, RED, 2) + C_(2, -14, 5, GOLD, 2) + C_(16, -6, 5, "#4a8fc0", 2) + C_(-14, 8, 5, LEAF, 2),
    "polaroid": R_(-24, -28, 48, 56, CREAM, 3) + R_(-18, -22, 36, 34, SKY, 2, 2.5) + P("M-18 12 l10 -14 l8 8 l6 -6 l12 12 Z", "#7fb26a", 2.5) + C_(10, -14, 4, "#f6c453", 0),
    "juice": R_(-16, -20, 32, 44, "#f2a541", 3) + R_(-10, -4, 20, 18, CREAM, 3, 2.5) + L_("M6 -20 l6 -16 l8 2", O, 3) + C_(0, 5, 4, "#ef9a46", 0),
    "controller": P("M-30 4 q-2 -20 14 -20 h32 q16 0 14 20 q-2 18 -14 12 l-8 -6 h-16 l-8 6 q-12 6 -14 -12 Z", "#7c8fa6") + L_("M-18 -2 h10 M-13 -7 v10", O, 3.5) + C_(14, -6, 3, RED, 0) + C_(20, 0, 3, GOLD, 0),
    "megaphone": P("M-24 -8 l34 -18 v44 l-34 -18 Z", RED) + R_(-32, -9, 10, 16, CREAM, 3) + L_("M18 -14 q8 6 0 20 M24 -20 q12 12 0 32", O, 3),
    "card": R_(-18, -26, 36, 52, CREAM, 5) + T_(-10, -10, "A", 12, RED) + P("M0 12 C-12 4 -10 -6 -4 -6 C-2 -6 0 -4 0 -2 C0 -4 2 -6 4 -6 C10 -6 12 4 0 12 Z", RED, 2),
    "notepad": R_(-22, -26, 44, 52, "#fff6c8", 3) + L_("M-14 -12 h28 M-14 -2 h28 M-14 8 h20", "#c9b78a", 3) + L_("M-16 -26 v-6 M-4 -26 v-6 M8 -26 v-6", O, 3),
    "sign": R_(-5, -10, 10, 40, BARK, 2) + P("M-30 -26 h50 l10 10 l-10 10 h-50 Z", "#d9b07a"),
    "choco": R_(-24, -16, 48, 32, "#6b4426", 3) + L_("M-8 -16 v32 M8 -16 v32 M-24 0 h48", "#4a2a14", 3) + P("M6 -18 h20 v36 h-20 Z", RED),
    "mailbox": R_(-4, 6, 8, 30, BARK, 2) + P("M-26 8 v-18 a16 16 0 0 1 32 0 v18 Z", "#4a8fc0") + L_("M10 -6 v-18 h12 v8 h-12", RED, 4),
    "cupcake": P("M-18 0 h36 l-6 24 h-24 Z", "#f2a2a0") + P("M-22 2 q-4 -14 8 -16 q4 -14 14 -10 q10 -6 14 6 q12 2 8 20 Z", CREAM) + C_(0, -22, 5, RED, 3),
    "popcorn": P("M-20 -6 l6 34 h28 l6 -34 Z", CREAM) + L_("M-10 -6 l3 34 M2 -6 v34 M14 -6 l-3 34", RED, 4) + "".join(C_(x, y, 7, "#fff6c8", 3) for x, y in [(-14, -10), (-2, -14), (10, -10), (-8, -20), (6, -22)]),
    "trophy": P("M-17 -24 h34 v10 q0 26 -17 30 q-17 -4 -17 -30 Z", GOLD) + L_("M-17 -18 q-12 0 -10 12 q2 8 12 8 M17 -18 q12 0 10 12 q-2 8 -12 8") + R_(-5, 14, 10, 10, "#d99a1f", 2) + R_(-15, 22, 30, 9, BARK, 3),
    "gift": R_(-24, -10, 48, 34, RED, 3) + R_(-28, -18, 56, 12, RED, 3) + R_(-5, -18, 10, 42, GOLD, 0, 3) + P("M0 -18 q-20 -16 -18 -2 Z M0 -18 q20 -16 18 -2 Z", GOLD, 3),
    "plate": E_(0, 6, 32, 9, CREAM) + P("M-16 2 q14 -16 30 0 l10 -7 v14 l-10 -7 q-16 14 -30 0 Z", SKY, 3),
    "tent": P("M-34 24 L0 -26 L34 24 Z", "#ef9a46") + P("M0 -26 L-10 24 h20 Z", "#c96f26") + L_("M0 -26 l-6 -8 M0 -26 l6 -8"),
    "boot": P("M-16 -26 h20 v26 l16 6 q8 4 6 14 h-44 Z", "#9a6b45") + L_("M-16 -14 h20 M-16 -4 h20", CREAM, 3) + R_(-18, 18, 46, 8, "#4a2a14", 3, 2),
    "partyhat": P("M-16 22 L0 -26 L16 22 Z", "#4a8fc0") + L_("M-11 8 l20 -4 M-6 -6 l13 -3", GOLD, 4) + C_(0, -28, 5, RED, 3),
    "balloon": E_(0, -10, 16, 20, RED) + L_("M0 10 q-6 10 2 18 q6 8 -2 16", O, 2.5) + P("M-3 10 h6 l-3 4 Z", RED, 2),
    "lantern": R_(-14, -14, 28, 34, "#f6c453", 4) + R_(-18, -20, 36, 8, BARK, 3) + R_(-18, 18, 36, 8, BARK, 3) + L_("M-8 -20 q8 -14 16 0") + f'<circle cx="0" cy="2" r="26" fill="#f6c453" opacity=".18"/>',
    "fire": P("M-24 22 l48 -10 M-24 12 l48 10", "none", 7) + P("M0 -26 q20 18 10 34 q-10 8 -20 0 q-10 -16 10 -34 Z", "#f28c38") + P("M0 -4 q8 8 4 14 q-4 4 -8 0 q-4 -6 4 -14 Z", "#f6c453", 2),
    "bouquet": P("M-10 6 l10 26 l10 -26 Z", "#8cc06e") + "".join(C_(x, y, 9, c, 3) + C_(x, y, 3, GOLD, 0) for x, y, c in [(-14, -6, "#ef6b7a"), (0, -16, "#f2a2a0"), (14, -6, "#b48fd8"), (0, 2, "#fff6c8")]),
    "frame": R_(-26, -24, 52, 48, "#d9b07a", 4) + R_(-18, -16, 36, 32, "#f3ead8", 2, 2.5) + C_(0, -2, 8, "#ef9a46", 2.5) + P("M-6 -8 l-2 -6 l5 3 Z M6 -8 l2 -6 l-5 3 Z", "#ef9a46", 2),
    "drum": E_(0, -12, 26, 9, CREAM) + P("M-26 -12 v24 q26 14 52 0 v-24", RED) + L_("M-26 -12 l12 30 l14 -26 l14 26 l12 -30", CREAM, 3) + L_("M16 -26 l16 -16 M24 -22 l18 -10", BARK, 4),
    "mask": P("M-28 -20 q14 6 26 0 q2 24 -12 30 q-16 -4 -14 -30 Z", GOLD) + P("M2 -16 q14 6 26 0 q2 24 -12 30 q-16 -4 -14 -30 Z", SKY) + L_("M-20 -6 h4 M-10 -6 h4 M-20 6 q5 -4 10 0 M10 -2 h4 M20 -2 h4 M10 14 q5 4 10 0", O, 3),
    "scroll": R_(-18, -24, 36, 48, "#fff0c8", 2) + E_(0, -24, 22, 6, "#e9d5a8", 3) + E_(0, 24, 22, 6, "#e9d5a8", 3) + L_("M-10 -12 h20 M-10 -4 h20 M-10 4 h14 M-10 12 h18", "#c9b78a", 2.5),
    "bell": P("M-20 14 q2 -30 20 -32 q18 2 20 32 Z", GOLD) + R_(-24, 12, 48, 8, "#d99a1f", 4, 3) + C_(0, 24, 5, BARK, 3) + L_("M-28 -12 q-6 8 0 16 M28 -12 q6 8 0 16", O, 3),
    "sock": P("M-10 -28 h22 v30 q12 4 12 16 q0 12 -14 12 h-12 q-16 0 -14 -14 Z", "#7fb26a") + L_("M-10 -20 h22 M-10 -12 h22", CREAM, 4),
    "lemon": P("M-26 2 q0 -22 26 -24 q26 2 26 24 q0 20 -26 22 q-26 -2 -26 -22 Z", "#f6d84a") + L_("M-26 2 l-6 0 M26 2 l6 0") + C_(-8, -8, 3, "#fff6c8", 0),
    "box": P("M-28 -10 l28 -12 l28 12 v32 l-28 12 l-28 -12 Z", "#d9b07a") + L_("M-28 -10 l28 12 l28 -12 M0 2 v32") + L_("M-14 -16 l28 12", "#c79a5e", 5),
    "ticket": P("M-30 -16 h60 v10 q-8 6 0 12 v10 h-60 v-10 q8 -6 0 -12 Z", "#f2a541") + L_("M-12 -16 v32", O, 2.5) + T_(8, 5, "ADMIT", 9),
    "cake": R_(-26, -4, 52, 28, "#f2a2a0", 4) + P("M-26 -4 q6 8 13 0 q6 8 13 0 q6 8 13 0 q6 8 13 0 v-6 h-52 Z", CREAM, 3) + R_(-3, -26, 6, 18, "#4a8fc0", 2, 2.5) + P("M0 -36 q5 5 0 10 q-5 -5 0 -10 Z", GOLD, 2),
    "loaf": P("M-28 14 q-4 -34 28 -34 q32 0 28 34 Z", "#d9963e") + L_("M-12 -12 l-6 10 M0 -14 l-6 10 M12 -12 l-6 10", "#a8682a", 3),
    "calendar": R_(-26, -22, 52, 48, CREAM, 4) + R_(-26, -22, 52, 14, RED, 4) + L_("M-14 -28 v10 M14 -28 v10", O, 4) + "".join(C_(x, y, 3, "#c9b78a", 0) for x in (-14, 0, 14) for y in (2, 14)) + C_(0, 14, 7, "none", 3),
    "laptop": R_(-26, -24, 52, 34, "#5c6670", 4) + R_(-21, -19, 42, 24, SKY, 2, 2.5) + P("M-34 12 h68 l-6 10 h-56 Z", "#8e989f"),
    "bubble": P("M-28 -22 h56 q6 0 6 6 v24 q0 6 -6 6 h-30 l-12 12 v-12 h-14 q-6 0 -6 -6 v-24 q0 -6 6 -6 Z", CREAM),
    "noteR": '<g>' + L_("M0 0 v-22 l14 -5 v22", O, 4) + '<ellipse cx="-4" cy="1" rx="6" ry="4.5" fill="#4a2a14"/><ellipse cx="10" cy="-4" rx="6" ry="4.5" fill="#4a2a14"/></g>',
    "pinecone": R_(-3, 8, 6, 30, BARK, 3, 3) + E_(0, -4, 12, 16, BARK) + L_("M-8 -10 l8 4 M-6 -2 l8 4 M-4 6 l8 4", "#6b4426", 3),
    "ring": C_(0, 0, 14, "none", 6) + C_(0, 0, 14, "none", 0),
    "laurel": L_("M-20 20 q-14 -24 4 -40 M20 20 q14 -24 -4 -40", "#4f7a52", 4) + "".join(E_(x, y, 6, 3.5, "#8cc06e", 2) for x, y in [(-22, 6), (-24, -8), (-18, -20), (22, 6), (24, -8), (18, -20)]),
    "quest": T_(0, 12, "?", 40, "#4a8fc0"),
    "bang": T_(0, 12, "!", 40, RED),
    "zzz": T_(-6, 6, "z", 18, "#7c8fa6") + T_(6, -6, "z", 24, "#7c8fa6") + T_(20, -20, "Z", 30, "#7c8fa6"),
    "sparkle": P("M0 -18 Q0 0 18 0 Q0 0 0 18 Q0 0 -18 0 Q0 0 0 -18 Z", "#fff6c8", 2.5),
    "noodles": P("M-30 -4 h60 q-4 28 -30 28 q-26 0 -30 -28 Z", "#f2f2f2") + L_("M-20 -6 q6 -12 12 0 q6 -12 12 0 q6 -12 12 0", "#f6d48a", 4) + C_(14, -6, 6, "#f28c38", 2.5) + L_("M10 -8 l18 -30 M16 -6 l20 -26", BARK, 4),
    "flag": L_("M-12 30 v-60", BARK, 5) + P("M-12 -30 h34 l-8 10 l8 10 h-34 Z", RED),
    "toast": R_(-24, -20, 48, 40, "#e7b66a", 10) + R_(-18, -14, 36, 28, "#f6dca4", 7, 3),
    "dice": R_(-18, -18, 36, 36, CREAM, 7) + "".join(C_(x, y, 3.5, O, 0) for x, y in [(-8, -8), (0, 0), (8, 8)]),
    "glasses": C_(-12, 0, 10, "none", 4) + C_(12, 0, 10, "none", 4) + L_("M-2 0 h4"),
    "hourglass": P("M-14 -24 h28 l-12 24 l12 24 h-28 l12 -24 Z", "#cfe7f2") + P("M-8 16 h16 l-8 -10 Z", GOLD, 0) + R_(-18, -28, 36, 6, BARK, 2, 3) + R_(-18, 22, 36, 6, BARK, 2, 3),
    "suitcase": R_(-28, -14, 56, 38, "#4a8fc0", 6) + R_(-10, -24, 20, 12, "none", 4) + L_("M-14 -14 v38 M14 -14 v38", "#2f6a96", 4),
    "rope": L_("M-30 0 q10 -14 20 0 q10 14 20 0 q10 -14 20 0", "#d9b07a", 6),
}
def prop(name, x, y, s=1.0, rot=0):
    return f'<g transform="translate({x} {y}) rotate({rot}) scale({s})">{PROPS[name]}</g>'

# ---------- backgrounds (300 x 200; the card shows x 25 to 275) ----------
def bg(kind):
    if kind == "day":
        return sky("#cfe8f4", "#eef7fb", "b") + pine(40, 150, 64) + pine(262, 146, 56) + hill("M-5 152 Q100 132 190 146 T305 140 V205 H-5 Z", "#9dbb84")
    if kind == "morning":
        return sky("#f7dfa6", "#fbeccb", "b") + pine(36, 146, 66) + pine(268, 140, 54, "#4f7a52") + hill("M-5 150 Q90 128 160 142 T305 136 V205 H-5 Z", "#9dbb84")
    if kind == "peaks":
        return (sky("#bfe0f2", "#e7f3fa", "b") + hill("M-5 120 L50 70 L95 112 L150 60 L215 118 L260 82 L305 116 V205 H-5 Z", "#a9c4d6")
                + hill("M-5 152 Q100 130 180 146 T305 140 V205 H-5 Z", "#9dbb84"))
    if kind == "dusk":
        return sky("#f4a582", "#f7dfa6", "b") + pine(30, 150, 70, "#4f6a4a") + pine(272, 150, 60, "#4f6a4a") + hill("M-5 156 Q120 138 305 152 V205 H-5 Z", "#7da463")
    if kind == "night":
        st_ = "".join(star(x, y, r) for x, y, r in [(40, 26, 4.5), (80, 50, 3), (130, 20, 3.5), (210, 30, 4.5), (250, 58, 3), (175, 48, 2.5)])
        return (sky("#1f2d4a", "#3c4f78", "b") + st_ + f'<circle cx="236" cy="40" r="17" fill="#fff6c8"/><circle cx="243" cy="35" r="14" fill="#2b3b5e"/>'
                + pine(22, 160, 86, "#2c4a3a") + pine(282, 164, 76, "#2c4a3a") + hill("M-5 166 Q150 150 305 164 V205 H-5 Z", "#4f7a52"))
    if kind == "cabin":  # inside the ranger cabin: plank wall, a window, a rug
        planks = "".join(f'<path d="M-5 {y} H305" stroke="#b5874f" stroke-width="2.5"/>' for y in (30, 62, 94, 126))
        return (f'<rect width="300" height="200" fill="#d9b07a"/>' + planks
                + R_(196, 26, 62, 50, SKY, 4) + L_("M227 26 v50 M196 51 h62", O, 3) + pine(214, 72, 26, "#4f7a52")
                + f'<rect y="152" width="300" height="50" fill="#a87a4a"/>' + E_(150, 170, 110, 16, "#d9534f", 3) + E_(150, 170, 90, 10, "#e98a6f", 0))
    if kind == "purple":
        return (sky("#3b2150", "#b8577a", "d") + "".join(star(x, y, r) for x, y, r in [(34, 22, 4), (74, 44, 3), (150, 18, 3.5), (214, 34, 2.5)])
                + hill("M-5 160 Q120 140 305 158 V205 H-5 Z", "#4f6a4a"))
    raise KeyError(kind)

def cat(kind, x, y, s=0.42, f=None, acc=None, hat=False, flip=False): return at(kitty(kind, f, acc, hat), x, y, s, flip)
def capy_(x, y, s=0.42, f=None, flip=False): return at(capy(f), x, y, s, flip)
def ground_stump(x=150, y=150, w=80): return stump(x - w / 2, y, w, 28)
def scene(b, *parts): return svg(bg(b) + "".join(parts))
PROPS["owl"] = (L_("M-22 20 h44", "#6b4426", 7) + E_(0, 0, 16, 20, "#a9825a") + P("M-14 -16 l4 8 l6 -6 M14 -16 l-4 8 l-6 -6", "#a9825a")
                + C_(-6, -4, 6, CREAM, 3) + C_(6, -4, 6, CREAM, 3) + C_(-6, -4, 2.5, O, 0) + C_(6, -4, 2.5, O, 0) + P("M-2 4 l2 4 l2 -4 Z", GOLD, 2))
PROPS["candle"] = (R_(-4, -10, 8, 24, CREAM, 2, 3) + P("M0 -24 q7 8 0 14 q-7 -6 0 -14 Z", "#f6c453", 2) + '<circle cx="0" cy="-16" r="16" fill="#f6c453" opacity=".2"/>')
PROPS["table"] = (R_(-110, -8, 220, 16, CREAM, 4) + "".join(f'<rect x="{-110+i*20}" y="-8" width="10" height="16" fill="#d9534f" opacity=".85"/>' for i in range(11))
                  + R_(-110, -8, 220, 16, "none", 4) + R_(-90, 8, 10, 30, BARK, 2, 3) + R_(80, 8, 10, 30, BARK, 2, 3))
PROPS["dots"] = "".join(C_(x, 0, 3.5, O, 0) for x in (-10, 0, 10))
PROPS["fish"] = P("M-18 0 q14 -14 28 0 l10 -8 v16 l-10 -8 q-14 14 -28 0 Z", SKY, 3) + C_(-8, -2, 2, O, 0)
PROPS["oops"] = PROPS["bubble"] + T_(0, 2, "oops", 16, RED)
PROPS["fact"] = PROPS["scroll"] + T_(0, -10, "FACT", 9, RED)
PROPS["pun"] = T_(0, 0, "ba dum tss", 16, "#ffd6ea")
PROPS["face"] = R_(-26, -24, 52, 48, "#d9b07a", 4) + R_(-18, -16, 36, 32, "#f3ead8", 2, 2.5) + C_(0, 0, 10, GOLD, 2.5) + L_("M-4 -2 l3 3 M4 -2 l-3 3 M-5 5 q5 4 10 0", O, 2)

HOST = lambda: capy_(206, 96, 0.36, "smirk")  # the dare host: a capybara ranger who is enjoying this
N = lambda x, y, s=1, c=O: note(x, y, s, c)
DN = lambda x, y, s=1: note(x, y, s, "#ffd6ea")
SCENES = {
 "card-1": scene("day", cat("orange", 70, 50, f="happy"), prop("headphones", 120, 74, 1.35), N(206, 80), N(232, 110, .8), N(44, 92, .8)),
 "card-2": scene("dusk", cat("tux", 50, 52, f="shock"), prop("phone", 138, 112, .8, -10), capy_(166, 50, 0.42, "happy"), prop("bang", 150, 50, .7)),
 "card-3": scene("night", cat("black", 40, 52, f="happy"), prop("fire", 150, 140, 1.1), capy_(172, 52, 0.4, "shock"), prop("bubble", 108, 40, .8), prop("dots", 108, 38, .8)),
 "card-4": scene("day", cat("tux", 96, 50, acc="camera", f="happy"), prop("polaroid", 56, 120, .8, -14), prop("polaroid", 236, 116, .8, 12), prop("polaroid", 216, 70, .7, -6)),
 "card-5": scene("peaks", cat("siamese", 50, 52, acc="binoculars"), capy_(170, 58, 0.36, "smirk"), prop("sparkle", 160, 50, .8), prop("sparkle", 258, 66, .6)),
 "card-6": scene("morning", cat("calico", 46, 52, f="happy"), prop("heart", 150, 92, 1.1), capy_(166, 52, 0.42, "happy"), prop("heart", 152, 52, .5)),
 "card-7": scene("cabin", cat("blue", 92, 56, f="happy"), prop("book", 142, 128, 1.1), prop("glasses", 142, 98, .8)),
 "card-8": scene("cabin", prop("tv", 236, 118, 1.2), cat("white", 34, 64, 0.38, f="shock"), cat("orange", 104, 64, 0.38, f="smirk"), prop("bang", 74, 58, .6)),
 "card-9": scene("day", prop("sign", 228, 120, 1), cat("brown", 74, 50, acc="stick", f="happy"), prop("headphones", 124, 74, 1.35), N(206, 74, .8)),
 "card-10": scene("cabin", cat("orange", 54, 56, f="happy"), prop("pan", 182, 118, 1.2), L_("M168 94 q-6 -8 0 -16 q6 -8 0 -16 M184 94 q-6 -8 0 -16 q6 -8 0 -16", CREAM, 4)),
 "card-11": scene("dusk", prop("sun", 214, 92, 1.1), cat("siamese", 56, 52, acc="camera", f="happy"), prop("sparkle", 252, 52, .6)),
 "card-12": scene("peaks", cat("blue", 40, 52, f="shock"), prop("quest", 140, 70, .9), capy_(160, 52, 0.4, "smirk"), prop("fact", 250, 120, .8, 8)),
 "card-13": scene("morning", prop("sun", 226, 70, .9), cat("white", 70, 58, 0.4, f="sleep"), prop("zzz", 150, 60, .9), prop("phone", 176, 130, .7, 70)),
 "card-14": scene("day", prop("sign", 64, 120, .9), prop("sign", 236, 120, .9), cat("black", 100, 52, f="shock"), prop("quest", 86, 52, .7), prop("quest", 214, 52, .7)),
 "card-15": scene("peaks", cat("brown", 50, 52, acc="map", f="happy"), prop("pin", 200, 96, 1.1), L_("M160 160 q30 -20 40 -34", "#c96f26", 4), prop("flag", 250, 108, .8)),
 "card-16": scene("cabin", cat("tux", 30, 64, 0.38, f="smirk"), cat("calico", 170, 64, 0.38, f="shock"), prop("puzzle", 150, 150, .9, 10), prop("puzzle", 122, 146, .7, -20)),
 "card-17": scene("morning", ground_stump(196, 146, 70), prop("sprout", 196, 120, 1), cat("orange", 44, 52, f="happy"), prop("sparkle", 230, 70, .7), prop("sparkle", 168, 62, .5)),
 "card-18": scene("dusk", prop("clapper", 210, 116, 1.1), cat("white", 60, 52, f="shock"), prop("popcorn", 236, 64, .7)),
 "card-19": scene("cabin", cat("siamese", 46, 56, f="happy"), prop("noodles", 196, 126, 1.2), prop("sparkle", 234, 70, .6)),
 "card-20": scene("day", cat("calico", 44, 52, acc="sunhat", f="happy"), prop("palette", 176, 132, .9), prop("frame", 220, 82, 1)),
 "card-21": scene("cabin", prop("frame", 120, 48, 1), cat("tux", 40, 66, 0.38, f="happy"), cat("orange", 150, 66, 0.38, f="happy"), prop("heart", 222, 36, .5)),
 "card-22": scene("day", capy_(60, 52, 0.42, "happy"), prop("juice", 196, 120, 1), prop("choco", 236, 132, .8, -10), prop("sparkle", 214, 72, .6)),
 "card-23": scene("peaks", cat("blue", 50, 52, acc="binoculars", f="happy"), prop("pin", 216, 94, 1.1), prop("map", 214, 146, .8)),
 "card-24": scene("cabin", cat("black", 30, 64, 0.38, f="smirk"), prop("controller", 150, 140, .9), cat("white", 170, 64, 0.38, f="shock")),
 "card-25": scene("day", cat("orange", 60, 52, f="sing"), prop("megaphone", 190, 96, 1.1, -10), prop("sparkle", 240, 62, .7), prop("sparkle", 238, 120, .5)),
 "card-26": scene("dusk", cat("black", 40, 52, f="smirk"), capy_(158, 52, 0.42, "happy"), prop("bubble", 140, 40, .7), prop("dots", 140, 38, .7)),
 "card-27": scene("morning", cat("calico", 50, 52, f="happy"), prop("notepad", 196, 112, 1, 8), prop("heart", 236, 64, .6)),
 "card-28": scene("day", prop("sign", 236, 120, .9), cat("brown", 64, 52, acc="stick", f="happy"), prop("phone", 120, 100, .6, -12), prop("bubble", 196, 60, .6), prop("dots", 196, 58, .6)),
 "card-29": scene("morning", ground_stump(216, 150, 70), prop("cup", 216, 112, 1), cat("orange", 58, 54, 0.5, f="flat", acc="stick", hat=True)),
 "card-30": scene("day", ground_stump(150, 152, 74), prop("choco", 150, 136, .8), cat("tux", 26, 58, 0.38, f="happy"), cat("calico", 176, 58, 0.38, f="happy", flip=False)),
 "card-31": scene("morning", prop("mailbox", 214, 116, 1.2), prop("letter", 160, 124, .7, -12), cat("tux", 44, 52, f="happy")),
 "card-32": scene("day", capy_(54, 52, 0.42, "happy"), prop("box", 196, 136, 1), prop("cup", 196, 98, .7), prop("sparkle", 240, 70, .6)),
 "card-33": scene("night", prop("lantern", 150, 74, .8), cat("black", 34, 60, 0.4, f="smirk"), prop("controller", 150, 140, .8), cat("siamese", 170, 60, 0.4, f="shock")),
 "card-34": scene("cabin", prop("tv", 150, 44, .9), cat("white", 30, 70, 0.36, f="happy"), capy_(110, 70, 0.36, "happy"), cat("orange", 188, 70, 0.36, f="shock"), prop("popcorn", 150, 156, .6)),
 "card-35": scene("dusk", cat("siamese", 56, 52, f="sing"), prop("headphones", 106, 76, 1.35), N(200, 76), N(234, 108, .8), N(214, 136, .7), prop("phone", 40, 140, .6, -16)),
 "card-36": scene("day", cat("blue", 60, 52, f="shock"), prop("phone", 196, 104, 1.1, 14), prop("bang", 234, 60, .8)),
 "card-37": scene("cabin", cat("orange", 40, 56, f="happy"), prop("box", 196, 136, 1), prop("choco", 196, 98, .6, -14), prop("lemon", 228, 104, .5)),
 "card-38": scene("dusk", prop("ticket", 150, 52, .8, -8), cat("white", 34, 60, 0.4, f="flat"), prop("popcorn", 150, 132, .8), capy_(168, 60, 0.4, "smirk")),
 "card-39": scene("peaks", ground_stump(165, 144, 90), prop("trophy", 210, 92, 1), capy_(96, 34, 0.48, "happy"), cat("black", 4, 92, 0.38, f="shock"),
                  T_(64, 84, "?!", 30, RED).replace('<text', '<text stroke="#fffaf0" stroke-width="5" paint-order="stroke" transform="rotate(12 64 84)"')),
 "card-40": scene("cabin", cat("blue", 40, 56, f="happy"), prop("gift", 196, 134, 1), prop("book", 196, 96, .7, -8)),
 "card-41": scene("morning", prop("mailbox", 214, 116, 1.2), prop("gift", 166, 150, .6, 10), cat("calico", 44, 52, f="shock"), prop("bang", 150, 60, .6)),
 "card-42": scene("cabin", prop("pan", 150, 70, .8), prop("plate", 150, 150, 1), cat("tux", 26, 64, 0.38, f="happy"), cat("siamese", 178, 64, 0.38, f="happy")),
 "card-43": scene("day", prop("calendar", 150, 108, 1.1), capy_(10, 58, 0.4, "happy"), cat("calico", 186, 58, 0.4, f="happy"), prop("heart", 150, 54, .5)),
 "card-44": scene("cabin", cat("white", 40, 56, f="happy"), prop("loaf", 186, 140, 1), prop("cupcake", 236, 136, .8), L_("M176 104 q-6 -8 0 -16 M192 104 q-6 -8 0 -16", CREAM, 4)),
 "card-45": scene("morning", prop("box", 150, 140, 1.1), prop("bouquet", 150, 96, .9), cat("orange", 30, 60, 0.38, f="happy"), cat("tux", 184, 60, 0.38, f="happy"), prop("heart", 236, 46, .5)),
 "card-46": scene("night", prop("laptop", 150, 136, 1.1), cat("calico", 100, 34, 0.4, f="sing"), prop("partyhat", 150, 30, .8), prop("balloon", 56, 80, 1), prop("balloon", 248, 84, .9), prop("sparkle", 80, 40, .6)),
 "card-47": svg(sky("#1f2d4a", "#3c4f78", "b") + "".join(star(x, y, r) for x, y, r in [(30, 26, 5), (70, 50, 3.5), (120, 22, 4), (230, 30, 5), (270, 60, 3.5), (180, 52, 3)])
                + f'<circle cx="250" cy="44" r="20" fill="#fff6c8"/><circle cx="258" cy="38" r="17" fill="#2b3b5e"/>' + pine(18, 160, 90, "#2c4a3a") + pine(286, 166, 80, "#2c4a3a")
                + hill("M-5 168 Q150 150 305 166 V205 H-5 Z", "#4f7a52") + cat("tux", 52, 46, f="happy") + cat("calico", 152, 44, f="happy", acc="sunhat")
                + prop("table", 150, 140) + prop("plate", 98, 130, .8) + prop("plate", 202, 130, .8) + prop("candle", 150, 118)),
 "card-48": scene("peaks", capy_(116, 44, 0.42, "flat"), prop("box", 236, 136, .9), prop("box", 236, 100, .7, 6), cat("orange", 26, 64, 0.38, f="happy"), prop("heart", 110, 50, .5)),
 "card-49": scene("peaks", prop("sun", 236, 46, .7), cat("black", 30, 56, 0.4, acc="backpack", f="happy"), capy_(140, 56, 0.4, "happy"), prop("boot", 252, 150, .7), prop("map", 120, 160, .6, -8)),
 "card-50": scene("dusk", prop("tent", 214, 126, 1.2), prop("suitcase", 120, 154, .7), cat("white", 26, 56, 0.38, f="happy"), prop("flag", 270, 104, .7), prop("fire", 124, 118, .6)),
 # Legendary alt arts: the same card, a rarer picture
 "card-45b": scene("night", prop("lantern", 232, 60, .8), capy_(36, 54, 0.42, "happy"), prop("box", 186, 140, 1.1), prop("bouquet", 186, 96, .9), prop("heart", 150, 50, .5), prop("heart", 264, 104, .4)),
 "card-46b": scene("cabin", prop("cake", 150, 140, 1.1), cat("white", 40, 60, 0.38, f="sing"), capy_(170, 60, 0.38, "happy"), prop("partyhat", 82, 54, .6, -10), prop("partyhat", 214, 54, .6, 10), prop("balloon", 236, 46, .7)),
 "card-47b": scene("dusk", prop("lantern", 60, 40, .6), prop("lantern", 240, 40, .6), capy_(98, 34, 0.4, "happy"), prop("table", 150, 146), prop("fish", 104, 134, .8), prop("fish", 196, 134, .8), prop("candle", 150, 124)),
 "card-48b": scene("night", prop("tent", 196, 132, 1.1), capy_(40, 54, 0.42, "flat"), prop("rope", 150, 158, 1.2), prop("lantern", 258, 60, .6), prop("sparkle", 150, 60, .6)),
 "card-49b": scene("dusk", prop("fire", 150, 140, 1.1), cat("brown", 30, 60, 0.38, acc="stick", f="happy"), cat("blue", 184, 60, 0.38, acc="map", f="happy"), prop("boot", 150, 70, .6, 10)),
 "card-50b": scene("night", prop("tent", 150, 128, 1.3), prop("lantern", 150, 120, .5), cat("tux", 10, 64, 0.38, f="sleep"), cat("calico", 194, 64, 0.38, f="sleep"), prop("zzz", 74, 54, .6), prop("zzz", 254, 54, .6)),
 # Dares: dusk purple, and the capybara ranger who loves a dare
 "dare-1": svg(bg("purple") + f'<path d="M120 0 L60 200 H230 L170 0 Z" fill="#ffe7f3" opacity=".22"/>' + stump(92, 156, 106, 26)
               + cat("black", 85, 46, 0.46, f="sing") + prop("pinecone", 184, 112, 1, 20) + DN(54, 70, 1.1) + DN(30, 112, .9) + HOST() + prop("owl", 262, 40)),
 "dare-2": scene("purple", prop("face", 120, 84, 1.3), cat("tux", 20, 64, 0.38, f="shock"), HOST()),
 "dare-3": scene("purple", prop("drum", 110, 132, 1.1), cat("orange", 20, 60, 0.38, f="flat"), prop("pun", 130, 60, 1), HOST()),
 "dare-4": scene("purple", ground_stump(124, 152, 64), prop("cup", 124, 116, .9), cat("white", 20, 60, 0.38, f="flat"), HOST()),
 "dare-5": scene("purple", cat("siamese", 30, 54, 0.42, f="sing"), prop("scroll", 154, 112, .9, -8), prop("mask", 154, 52, .7), HOST()),
 "dare-6": scene("purple", cat("calico", 30, 54, 0.42, f="shock"), prop("phone", 150, 108, 1, -10), prop("sparkle", 160, 60, .6), HOST()),
 "dare-7": scene("purple", cat("orange", 30, 54, 0.42, f="sing"), prop("megaphone", 160, 100, 1, -10), prop("sparkle", 170, 50, .6), HOST()),
 "dare-8": scene("purple", cat("blue", 30, 54, 0.42, f="happy"), prop("heart", 150, 70, .7), prop("heart", 176, 110, .6), prop("heart", 140, 140, .5), HOST()),
 "dare-9": scene("purple", cat("brown", 30, 54, 0.42, f="flat"), prop("scroll", 156, 110, 1, 6), prop("quest", 150, 50, .6), HOST()),
 "dare-10": scene("purple", prop("tv", 140, 112, 1), cat("white", 20, 64, 0.36, f="flat"), HOST()),
 "dare-11": scene("purple", cat("black", 30, 54, 0.42, f="shock"), prop("bell", 156, 104, 1, 14), DN(150, 60, .8), HOST()),
 "dare-12": scene("purple", cat("tux", 40, 56, 0.42, f="flat"), prop("partyhat", 92, 54, .7, -12), prop("sock", 160, 120, .9, 12), HOST()),
 "dare-13": scene("purple", cat("calico", 30, 54, 0.42, f="shock"), prop("lemon", 156, 112, 1), prop("bang", 150, 56, .6), HOST()),
 "dare-14": scene("purple", cat("orange", 54, 50, 0.42, f="happy", flip=True), DN(36, 70, .9), DN(166, 64, .8), prop("sparkle", 160, 120, .6), HOST()),
 "dare-15": scene("purple", cat("blue", 30, 54, 0.42, f="flat"), prop("oops", 150, 66, .9), HOST()),
}

PROPS["boat"] = P("M-26 4 h52 l-10 14 h-32 Z", "#fffaf0") + P("M-2 2 v-30 l22 26 Z", "#fffaf0") + L_("M-2 2 v-30")
# Cards 51 to 100 (the four trail packs): their own scenes, so no card repeats another's picture.
SCENES.update({
 # Trail Mail and Twin Trails (remote)
 "card-51": scene("dusk", prop("sun", 150, 120, 1), cat("tux", 16, 60, 0.38, f="happy"), cat("orange", 184, 60, 0.38, f="happy"), prop("polaroid", 112, 70, .7, -12), prop("polaroid", 188, 70, .7, 10)),
 "card-52": scene("day", prop("owl", 222, 70, 1.1), cat("blue", 40, 52, f="shock"), prop("phone", 170, 132, .7, 12), N(196, 104, .7), prop("quest", 252, 120, .6)),
 "card-53": scene("cabin", cat("calico", 30, 60, 0.4, f="happy"), prop("laptop", 196, 136, 1), prop("frame", 226, 50, .7), T_(196, 140, ":-)", 14, O)),
 "card-54": scene("cabin", cat("siamese", 40, 58, 0.4, f="sing"), prop("megaphone", 150, 116, .8, -10), prop("cloud", 222, 44, .5), prop("sun", 244, 52, .35)),
 "card-55": scene("night", cat("black", 40, 52, f="smirk"), prop("phone", 196, 120, 1), prop("clapper", 230, 58, .6, 8), prop("bubble", 150, 44, .7)),
 "card-56": scene("morning", prop("mailbox", 226, 116, 1.1), prop("letter", 168, 128, .7, 10), prop("map", 150, 60, .6, -8), cat("brown", 30, 52, f="happy")),
 "card-57": scene("day", prop("hourglass", 222, 104, 1), cat("tux", 40, 52, acc="camera", f="shock"), prop("juice", 252, 150, .6), prop("bang", 182, 60, .6)),
 "card-58": scene("peaks", prop("polaroid", 210, 106, 1.1, 8), prop("glasses", 210, 98, .6), cat("calico", 30, 52, f="shock"), prop("quest", 262, 56, .6)),
 "card-59": scene("cabin", cat("orange", 36, 56, f="shock"), prop("bell", 206, 120, 1, -12), prop("headphones", 150, 150, .6, -10), prop("quest", 252, 120, .6)),
 "card-60": scene("morning", prop("sun", 150, 54, .8), cat("white", 16, 62, 0.38, f="sleep"), cat("siamese", 184, 62, 0.38, f="happy"), prop("mug", 92, 150, .6), prop("polaroid", 212, 150, .6, 10)),
 "card-61": scene("night", prop("sign", 226, 126, .9), cat("brown", 40, 52, acc="stick", f="shock"), prop("phone", 184, 70, .6, 14), prop("quest", 120, 40, .6)),
 "card-62": scene("peaks", cat("blue", 30, 52, acc="binoculars", f="happy"), prop("phone", 196, 112, .9, -8), prop("palette", 240, 150, .7), prop("sparkle", 250, 60, .6)),
 "card-63": scene("night", prop("fire", 150, 146, .9), cat("calico", 16, 54, 0.4, f="sing"), capy_(170, 54, 0.4, "happy"), prop("phone", 150, 70, .6), prop("bubble", 150, 36, .5)),
 "card-64": scene("cabin", prop("tv", 150, 52, .7), prop("clapper", 150, 140, .8, 8), cat("white", 20, 62, 0.38, f="flat"), capy_(176, 70, 0.36, "smirk")),
 "card-65": scene("cabin", cat("orange", 30, 56, f="shock"), prop("laptop", 220, 148, .8), prop("box", 168, 150, .6), prop("box", 168, 122, .55, 6), prop("box", 168, 98, .5, -6)),
 "card-66": scene("night", prop("owl", 232, 64, .9), cat("black", 30, 52, f="sing"), prop("headphones", 80, 76, 1.2), prop("megaphone", 196, 128, .8, -12), N(160, 70, .7)),
 "card-67": scene("dusk", cat("siamese", 30, 52, f="smirk"), prop("laptop", 206, 140, .9), prop("quest", 196, 56, .8), prop("trophy", 256, 90, .6)),
 "card-68": scene("peaks", cat("tux", 26, 52, acc="camera", f="happy"), prop("polaroid", 176, 104, .6, -10), prop("polaroid", 216, 112, .6, 4), prop("polaroid", 256, 100, .6, 12), prop("palette", 216, 160, .5)),
 "card-69": scene("morning", cat("calico", 30, 52, acc="sunhat", f="happy"), prop("notepad", 200, 118, 1, -6), prop("sprout", 254, 140, .6), prop("palette", 238, 64, .5)),
 "card-70": scene("night", prop("fire", 150, 150, .8), cat("white", 16, 62, 0.38, f="sleep"), capy_(176, 62, 0.38, "happy"), prop("book", 150, 96, .7), prop("zzz", 80, 50, .6)),
 "card-71": scene("dusk", prop("laptop", 196, 134, 1.1), prop("popcorn", 250, 140, .6), prop("ticket", 196, 60, .7, -8), cat("brown", 26, 52, f="happy")),
 "card-72": scene("day", cat("blue", 30, 52, acc="backpack", f="happy"), prop("phone", 186, 112, .8, 10), prop("pin", 240, 80, .8), prop("map", 236, 150, .7)),
 "card-73": scene("night", prop("laptop", 150, 146, 1), prop("trophy", 150, 70, .8), cat("tux", 4, 64, 0.36, f="happy"), capy_(188, 64, 0.36, "happy"), prop("partyhat", 52, 54, .5, -10), prop("sparkle", 250, 50, .6)),
 "card-74": scene("cabin", prop("pan", 150, 140, .9), prop("laptop", 150, 76, .7), cat("tux", 4, 64, 0.38, f="happy"), cat("orange", 196, 64, 0.38, f="smirk"), prop("bowl", 250, 50, .5)),
 "card-75": scene("morning", prop("calendar", 150, 104, 1), cat("siamese", 6, 60, 0.38, f="happy"), capy_(190, 64, 0.36, "happy"), prop("polaroid", 120, 164, .5, -10), prop("polaroid", 180, 164, .5, 8)),
 # Pinecone Parade and Lantern Legends (in person)
 "card-76": scene("day", cat("orange", 30, 52, acc="stick", f="happy"), prop("map", 200, 104, 1, -6), prop("pin", 232, 80, .6), prop("plate", 214, 156, .7)),
 "card-77": scene("day", prop("sign", 150, 120, .8), cat("tux", 6, 60, 0.38, f="happy"), cat("white", 190, 60, 0.38, f="shock"), prop("glasses", 150, 56, .6)),
 "card-78": scene("dusk", ground_stump(206, 150, 90), prop("scroll", 206, 112, .8, 8), cat("siamese", 26, 52, f="sing"), prop("sparkle", 254, 60, .6)),
 "card-79": scene("day", cat("calico", 26, 52, f="happy"), prop("palette", 200, 76, .8), prop("bouquet", 214, 138, .8), prop("sprout", 258, 150, .6)),
 "card-80": scene("cabin", prop("cup", 116, 150, .6), prop("mug", 184, 150, .6), prop("notepad", 150, 66, .7, -8), cat("tux", 0, 64, 0.38, f="happy"), cat("white", 196, 64, 0.38, f="smirk")),
 "card-81": scene("peaks", cat("blue", 16, 58, 0.4, f="flat"), capy_(176, 58, 0.4, "flat"), prop("dots", 150, 50, .8), prop("notepad", 150, 152, .6, 6)),
 "card-82": scene("morning", cat("orange", 30, 52, f="shock"), prop("box", 210, 142, 1), prop("lemon", 196, 112, .5, -20), prop("juice", 236, 112, .5), prop("bang", 160, 60, .6)),
 "card-83": scene("day", prop("sign", 196, 120, 1), prop("sign", 248, 128, .7, -14), cat("brown", 26, 52, acc="map", f="shock"), prop("quest", 220, 50, .6)),
 "card-84": scene("night", prop("lantern", 46, 70, .7), cat("black", 74, 56, 0.4, f="smirk"), capy_(176, 70, 0.36, "shock"), f'<path d="M190 176 q30 -20 60 0 Z" fill="#1a1314" opacity=".35"/>'),
 "card-85": scene("day", prop("puzzle", 200, 148, .9, 10), prop("palette", 240, 86, .6), cat("white", 30, 52, f="happy"), prop("sparkle", 160, 70, .5)),
 "card-86": scene("morning", prop("plate", 196, 150, 1.1), prop("lemon", 182, 140, .4), prop("face", 232, 76, .6), cat("siamese", 30, 52, f="happy"), prop("cup", 120, 154, .5)),
 "card-87": scene("day", E_(196, 150, 66, 18, SKY), prop("boat", 176, 136, .7, -6), prop("boat", 222, 140, .6, 8), prop("flag", 256, 108, .6), cat("tux", 26, 52, f="shock")),
 "card-88": scene("cabin", prop("book", 200, 140, 1), prop("book", 208, 104, .7, -10), prop("glasses", 200, 70, .6), cat("blue", 30, 56, f="happy")),
 "card-89": scene("day", prop("frame", 150, 58, .8), cat("orange", 6, 62, 0.38, f="sing"), cat("calico", 190, 62, 0.38, f="sing", flip=True), prop("palette", 150, 156, .6)),
 "card-90": scene("cabin", prop("box", 206, 144, 1), prop("sock", 200, 98, .6, 14), prop("quest", 250, 70, .6), cat("calico", 30, 56, f="shock")),
 "card-91": scene("morning", cat("orange", 26, 52, f="happy", hat=True), prop("pan", 196, 92, .8), prop("plate", 200, 150, .9), prop("juice", 256, 140, .5), T_(196, 98, "A", 12, "#c96f26")),
 "card-92": scene("day", cat("siamese", 26, 52, acc="sunhat", f="happy"), prop("sprout", 196, 120, 1), prop("notepad", 252, 130, .6, 10), prop("sparkle", 240, 60, .5)),
 "card-93": scene("cabin", prop("table", 150, 150, .9), prop("frame", 110, 120, .6), prop("trophy", 190, 118, .6), prop("ticket", 150, 60, .6, -8), cat("white", 196, 26, 0.36, f="happy")),
 "card-94": scene("night", prop("lantern", 160, 70, .6), prop("lantern", 210, 56, .6), prop("lantern", 260, 76, .6), cat("tux", 20, 52, acc="camera", f="happy")),
 "card-95": scene("cabin", prop("trophy", 150, 70, .9), prop("dice", 150, 150, .7, 12), cat("black", 0, 64, 0.38, f="smirk"), cat("white", 196, 64, 0.38, f="shock")),
 "card-96": scene("peaks", prop("map", 210, 126, 1.1), prop("pin", 186, 104, .45), prop("pin", 214, 96, .45), prop("pin", 240, 110, .45), cat("brown", 20, 52, acc="backpack", f="happy"), prop("quest", 250, 50, .6)),
 "card-97": scene("night", prop("table", 150, 146), prop("candle", 150, 122), prop("scroll", 150, 60, .6), prop("plate", 100, 138, .6), prop("plate", 200, 138, .6), cat("calico", 10, 64, 0.34, f="happy"), cat("tux", 196, 64, 0.34, f="happy")),
 "card-98": scene("peaks", prop("flag", 150, 60, .9), prop("dice", 150, 156, .6, -10), cat("orange", 0, 66, 0.36, f="happy"), capy_(104, 70, 0.34, "happy"), cat("black", 196, 66, 0.36, f="sing")),
 "card-99": scene("night", prop("tent", 80, 140, .9), prop("tent", 220, 140, .9), prop("tv", 150, 70, .6), prop("popcorn", 150, 156, .5), cat("white", 110, 100, 0.3, f="sleep"), prop("zzz", 250, 70, .5)),
 "card-100": scene("cabin", prop("book", 150, 146, 1), prop("polaroid", 118, 70, .6, -12), prop("polaroid", 182, 70, .6, 10), cat("calico", 4, 66, 0.36, f="happy"), cat("tux", 196, 66, 0.36, f="happy"), prop("heart", 150, 46, .5)),
})

if __name__ == "__main__" or True:
    import re
    for name, s in SCENES.items():
        # Unique gradient ids per picture, so several can sit inline in one page; round long decimals.
        uid = name.replace("-", "")
        s = re.sub(r'id="(\w+)"', lambda m: f'id="{m.group(1)}{uid}"', s)
        s = re.sub(r'url\(#(\w+)\)', lambda m: f'url(#{m.group(1)}{uid})', s)
        s = re.sub(r'(\d+\.\d{2})\d+', r'\1', s)
        open(os.path.join(OUT, name + ".svg"), "w").write(s)
        if PNG:
            import cairosvg
            cairosvg.svg2png(bytestring=s.encode(), write_to=os.path.join(OUT, name + ".png"), output_width=300)
    print("wrote", len(SCENES))
