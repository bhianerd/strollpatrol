"""The mascots as SVG (from the mascots work in project files), for the postcard generator.
Importing this writes nothing; use place(name, x, y, scale) inside a scene."""
import os, sys
O = "#4a2a14"  # outline
W = 6          # outline width

def el(tag, sil=False, fill="none", stroke=O, sw=W, **a):
    return dict(tag=tag, sil=sil, fill=fill, stroke=stroke, sw=sw, a=a)

def attrs(a):
    return " ".join(f'{k.replace("_","-")}="{v}"' for k, v in a.items())

def render(parts, vb="0 0 240 260", pad=0):
    out = []
    # sticker border: grey hairline then white
    for color, extra in (("#d6cfc2", 30), ("#ffffff", 26)):
        for p in parts:
            if not p["sil"]:
                continue
            tw = (p["sw"] if p["fill"] == "none" else 0) + extra
            out.append(f'<{p["tag"]} {attrs(p["a"])} fill="{color if p["fill"]!="none" else "none"}" stroke="{color}" stroke-width="{tw}" stroke-linejoin="round" stroke-linecap="round"/>')
    for p in parts:
        if p["fill"] == "none" and p["sil"]:  # stroked tails: outline then colour
            out.append(f'<{p["tag"]} {attrs(p["a"])} fill="none" stroke="{O}" stroke-width="{p["sw"]+2*W}" stroke-linecap="round"/>')
            out.append(f'<{p["tag"]} {attrs(p["a"])} fill="none" stroke="{p["stroke"]}" stroke-width="{p["sw"]}" stroke-linecap="round"/>')
            continue
        st = f'stroke="{p["stroke"]}" stroke-width="{p["sw"]}"' if p["stroke"] != "none" else 'stroke="none"'
        out.append(f'<{p["tag"]} {attrs(p["a"])} fill="{p["fill"]}" {st} stroke-linejoin="round" stroke-linecap="round"/>')
    return "\n".join(out)

BODY = "M120 52 C172 52 198 84 198 134 C198 194 186 226 120 226 C54 226 42 194 42 134 C42 84 68 52 120 52 Z"

def eyes(c=O):
    return [el("circle", fill=c, stroke="none", cx=93, cy=110, r=6.5), el("circle", fill=c, stroke="none", cx=147, cy=110, r=6.5),
            el("circle", fill="#fff", stroke="none", cx=95.5, cy=107.5, r=2), el("circle", fill="#fff", stroke="none", cx=149.5, cy=107.5, r=2)]

def mouth(c=O, y=134):
    return [el("path", stroke=c, sw=4.5, d=f"M120 {y-8} L120 {y}"),
            el("path", stroke=c, sw=4.5, d=f"M106 {y+2} Q113 {y+10} 120 {y} Q127 {y+10} 134 {y+2}")]

def ranger_hat(orange=False):
    p = [el("path", sil=True, fill="#6f9551", d="M72 76 C72 40 90 20 120 20 C150 20 168 40 168 76 Z"),
         el("path", fill="#f0b838", sw=5, d="M73 46 Q120 56 167 46 L168 62 Q120 72 72 62 Z"),
         el("ellipse", sil=True, fill="#6f9551", cx=120, cy=78, rx=74, ry=13)]
    if orange:
        p += [el("path", sil=True, fill="#7aa35a", sw=4, d="M128 10 Q140 -2 150 4 Q140 14 128 10 Z"),
              el("circle", sil=True, fill="#f2a541", cx=124, cy=16, r=11)]
    return p

def capybara(kind="plain"):
    fur, dark, muz = "#b8743e", "#8a5228", "#f8e6c8"
    p = [el("circle", sil=True, fill=fur, cx=54, cy=96, r=14), el("circle", sil=True, fill=fur, cx=186, cy=96, r=14),
         el("circle", fill=dark, stroke="none", cx=54, cy=96, r=6), el("circle", fill=dark, stroke="none", cx=186, cy=96, r=6),
         el("ellipse", sil=True, fill=fur, cx=90, cy=228, rx=24, ry=12), el("ellipse", sil=True, fill=fur, cx=150, cy=228, rx=24, ry=12),
         el("path", sil=True, fill=fur, d=BODY),
         el("ellipse", fill=muz, cx=120, cy=138, rx=37, ry=27),
         el("ellipse", fill=O, stroke="none", cx=120, cy=129, rx=10, ry=6.5)] + mouth(O, 140) + eyes()
    if kind == "postcard":
        p += [el("g", fill="none", stroke="none")]  # spacer
        card = [el("rect", sil=True, fill="#fff6e4", x=86, y=160, width=68, height=46, rx=5, transform="rotate(-6 120 183)"),
                el("path", sw=3.5, d="M90 166 L120 186 L150 160", transform="rotate(-6 120 183)"),
                el("rect", fill="#f0b838", sw=3, x=136, y=165, width=13, height=13, rx=2, transform="rotate(-6 120 183)"),
                el("ellipse", fill=dark, cx=86, cy=190, rx=13, ry=11), el("ellipse", fill=dark, cx=154, cy=184, rx=13, ry=11)]
        p += card
    elif kind == "lantern":
        p += [el("ellipse", fill=dark, cx=172, cy=176, rx=13, ry=17, transform="rotate(-15 172 176)"),
              el("circle", sil=True, fill="none", stroke="#5a3a20", sw=5, cx=62, cy=160, r=10),
              el("rect", sil=True, fill="#5d8a4a", x=44, y=170, width=36, height=50, rx=8),
              el("rect", fill="#fbe7a8", sw=4, x=52, y=180, width=20, height=28, rx=4),
              el("circle", fill="#f0b838", stroke="none", cx=62, cy=194, r=6),
              el("rect", fill="#4a6e3b", x=42, y=214, width=40, height=10, rx=4),
              el("ellipse", fill=dark, cx=62, cy=166, rx=12, ry=10)]
    else:
        p += [el("ellipse", fill=dark, cx=68, cy=176, rx=13, ry=17, transform="rotate(15 68 176)"),
              el("ellipse", fill=dark, cx=172, cy=176, rx=13, ry=17, transform="rotate(-15 172 176)")]
    return p + ranger_hat(orange=(kind == "lantern"))

def cat(kind):
    C = {"orange": ("#ef9a46", "#c96f26", "#fbe9cf"),
         "black": ("#3d3638", "#262022", "#5f5658"),
         "tux": ("#8e989f", "#6b757c", "#ffffff")}[kind]
    fur, dark, muz = C
    line = "#f3e6d6" if kind == "black" else O
    p = [el("path", sil=True, fill="none", stroke=fur, sw=16, d="M176 206 C214 200 214 150 196 132"),
         el("path", sil=True, fill=fur, d="M56 92 L60 24 L108 58 Z"), el("path", sil=True, fill=fur, d="M184 92 L180 24 L132 58 Z"),
         el("path", fill="#f2a2a0", stroke="none", d="M67 72 L68 40 L94 58 Z"), el("path", fill="#f2a2a0", stroke="none", d="M173 72 L172 40 L146 58 Z"),
         el("ellipse", sil=True, fill=fur, cx=90, cy=228, rx=22, ry=12), el("ellipse", sil=True, fill=fur, cx=150, cy=228, rx=22, ry=12)]
    if kind == "black":
        p += [el("rect", sil=True, fill="#f0b838", x=168, y=118, width=40, height=72, rx=13),
              el("rect", fill="#d99a1f", sw=4, x=176, y=150, width=24, height=22, rx=5)]
    p += [el("path", sil=True, fill=fur, d=BODY)]
    if kind == "tux":
        p += [el("path", fill="#fff", stroke="none", d="M88 160 Q120 150 152 160 Q158 206 120 214 Q82 206 88 160 Z")]
    if kind == "orange":
        p += [el("path", stroke=dark, sw=6, d="M120 62 L120 80"), el("path", stroke=dark, sw=6, d="M102 66 L106 82"),
              el("path", stroke=dark, sw=6, d="M138 66 L134 82")]
    p += [el("ellipse", fill=muz, stroke="none" if kind != "orange" else O, sw=5, cx=120, cy=134, rx=28, ry=20),
          el("path", fill="#e9837a", stroke=line if kind=="black" else O, sw=3.5, d="M112 123 L128 123 L120 131 Z")] + mouth(line, 136)
    if kind == "black":
        p += [el("circle", fill="#f5c84c", stroke="none", cx=93, cy=108, r=10), el("circle", fill="#f5c84c", stroke="none", cx=147, cy=108, r=10),
              el("ellipse", fill="#1a1314", stroke="none", cx=93, cy=108, rx=4, ry=7), el("ellipse", fill="#1a1314", stroke="none", cx=147, cy=108, rx=4, ry=7)]
    else:
        p += eyes()
    for s in (-1, 1):
        x0 = 120 + s * 40
        p += [el("path", stroke=line, sw=3.5, d=f"M{x0} 130 L{x0 + s*24} 126"), el("path", stroke=line, sw=3.5, d=f"M{x0} 138 L{x0 + s*24} 140")]
    if kind == "orange":
        p += [el("path", sil=True, fill="#d9534f", d="M66 156 Q120 176 174 156 L120 204 Z"),
              el("circle", fill="#fff", stroke="none", cx=104, cy=172, r=3.5), el("circle", fill="#fff", stroke="none", cx=134, cy=174, r=3.5),
              el("circle", fill="#fff", stroke="none", cx=120, cy=188, r=3.5)]
    if kind == "black":
        p += [el("path", stroke="#f0b838", sw=9, d="M78 156 Q76 180 82 204"), el("path", stroke="#f0b838", sw=9, d="M162 156 Q164 180 158 204")]
    if kind == "tux":
        p += [el("path", stroke=O, sw=4, d="M92 152 Q120 172 148 152"),
              el("rect", fill="#4b4f55", x=102, y=168, width=36, height=26, rx=6), el("circle", fill="#cfd8de", sw=4, cx=120, cy=181, r=8),
              el("rect", fill="#f0b838", stroke="none", x=128, y=171, width=6, height=4, rx=1)]
    p += [el("ellipse", fill=dark, cx=68, cy=180, rx=13, ry=16, transform="rotate(15 68 180)"),
          el("ellipse", fill=dark, cx=172, cy=180, rx=13, ry=16, transform="rotate(-15 172 180)")]
    return p

def svg(inner, vb="0 0 240 260", w=240, h=260):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{w}" height="{h}">{inner}</svg>'

chars = {"capy-plain": capybara("plain"), "capy-postcard-svg": capybara("postcard"), "capy-lantern-svg": capybara("lantern")}
inner = {name: render(parts) for name, parts in chars.items()}

def place(name, x, y, s, flip=False):
    t = f"translate({x} {y}) scale({-s if flip else s} {s})" + (" translate(-240 0)" if flip else "")
    return f'<g transform="{t}">{inner[name]}</g>'
