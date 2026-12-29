#!/usr/bin/env python3
"""Draws the postcard scene library into web/art/postcard-<id>.png.

Scenes hold the place, the title and the ranger only. The crew's own cats are added by the app on
top of the scene (web/app.js and the bubble card), so one scene works for any crew and any week.
The ground in the lower middle of each card is left open for them.

Run from the repo root: python3 art/postcards.py   (needs: pip install cairosvg)"""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(__file__))
import cairosvg
from mascots import O, place

OUT = os.path.join(os.path.dirname(__file__), "..", "web", "art")
S = f'stroke="{O}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"'
S3 = f'stroke="{O}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"'

def bands(rows):
    return "".join(f'<rect x="0" y="{y}" width="1000" height="{h}" fill="{c}"/>' for y, h, c in rows)

def pine(x, y, h, c="#3d6448"):
    w = h * 0.42
    return (f'<rect x="{x-4}" y="{y-6}" width="8" height="14" fill="#6b4426" {S}/>'
            f'<path d="M{x} {y-h} L{x+w*0.6} {y-h*0.55} L{x+w*0.35} {y-h*0.55} L{x+w} {y} L{x-w} {y} L{x-w*0.35} {y-h*0.55} L{x-w*0.6} {y-h*0.55} Z" fill="{c}" {S}/>')

def tree(x, y, r, c):
    return (f'<rect x="{x-7}" y="{y}" width="14" height="{r*1.4}" fill="#6b4426" {S}/>'
            f'<circle cx="{x-r*0.55}" cy="{y+r*0.1}" r="{r*0.7}" fill="{c}" {S}/><circle cx="{x+r*0.55}" cy="{y+r*0.1}" r="{r*0.7}" fill="{c}" {S}/>'
            f'<circle cx="{x}" cy="{y-r*0.45}" r="{r*0.85}" fill="{c}" {S}/>')

def birds(pts, c=O):
    return "".join(f'<path d="M{x-10} {y-4} Q{x-5} {y-8} {x} {y} Q{x+5} {y-8} {x+10} {y-4}" fill="none" stroke="{c}" stroke-width="3.5" stroke-linecap="round"/>' for x, y in pts)

def cloud(x, y, s=1, c="#fffaf0"):
    return (f'<g transform="translate({x} {y}) scale({s})"><path d="M0 30 a24 24 0 0 1 30 -26 a30 30 0 0 1 56 6 a22 22 0 0 1 24 20 Z" fill="{c}" {S}/></g>')

def title(lines, colors, shadow=O):
    out, y = [], 112
    for i, (t, c) in enumerate(zip(lines, colors)):
        fs = 54 if i == 0 else 80
        for dx, dy, fill, extra in ((5, 5, shadow, f'stroke="{shadow}" stroke-width="10" stroke-linejoin="round"'),
                                    (0, 0, shadow, f'stroke="{shadow}" stroke-width="10" stroke-linejoin="round"'),
                                    (0, 0, c, "")):
            out.append(f'<text x="{68+dx}" y="{y+dy}" font-family="Inter Display" font-weight="900" font-size="{fs}" fill="{fill}" {extra}>{t}</text>')
        y += 82 if i == 0 else 0
    return "".join(out)

def postmark(x, y, c="#4a2a14"):
    return (f'<g opacity=".55"><circle cx="{x}" cy="{y}" r="40" fill="none" stroke="{c}" stroke-width="4"/>'
            f'<text x="{x}" y="{y+8}" text-anchor="middle" font-family="Inter" font-weight="900" font-size="22" fill="{c}">SUN</text>'
            + "".join(f'<path d="M{x+44} {y-14+i*12} q12 -7 24 0 t24 0 t24 0" fill="none" stroke="{c}" stroke-width="4"/>' for i in range(3)) + '</g>')

def frame(scene, name, colors, shadow=O, sub="#fffaf0", pm="#4a2a14"):
    clip = '<clipPath id="c"><rect x="34" y="34" width="932" height="592" rx="12"/></clipPath>'
    return (f'<defs>{clip}</defs><rect x="8" y="8" width="984" height="644" rx="24" fill="#fffaf0" stroke="{O}" stroke-width="6"/>'
            f'<g clip-path="url(#c)">{scene}</g>'
            f'<rect x="34" y="34" width="932" height="592" rx="12" fill="none" stroke="{O}" stroke-width="5"/>'
            f'<rect x="46" y="46" width="908" height="568" rx="8" fill="none" stroke="#fffaf0" stroke-width="3" stroke-dasharray="2 9" opacity=".8"/>'
            + title(["Greetings from", name], colors, shadow)
            + f'<text x="72" y="238" font-family="Inter" font-weight="800" font-size="22" fill="{sub}" stroke="{shadow}" stroke-width="5" stroke-linejoin="round">Stroll Patrol</text>'
            f'<text x="72" y="238" font-family="Inter" font-weight="800" font-size="22" fill="{sub}">Stroll Patrol</text>'
            + postmark(860, 110, pm))

cards = {}

# 1. Whisker Peak: sunrise over mountains and a lake
rays = "".join(f'<path d="M640 360 L{640+700*math.cos(a)} {360-700*math.sin(a)} L{640+700*math.cos(a+0.09)} {360-700*math.sin(a+0.09)} Z" fill="#fff4d2" opacity=".35"/>' for a in [0.25 + i * 0.32 for i in range(8)])
cards["whisker-peak"] = (frame(
    bands([(0, 140, "#f4a67f"), (140, 90, "#f6bb86"), (230, 90, "#f8cf95"), (320, 120, "#fae2ad")]) + rays
    + f'<circle cx="640" cy="360" r="92" fill="#fff0c2" {S}/>'
    + f'<path d="M0 330 L120 240 L200 290 L330 170 L450 300 L560 210 L700 320 L820 190 L940 280 L1000 250 V420 H0Z" fill="#b8a1c7" {S}/>'
    + f'<path d="M330 170 L300 205 L318 200 L333 214 L350 198 L370 210 Z" fill="#fff" {S}/><path d="M820 190 L792 222 L810 218 L824 232 L840 216 L858 226 Z" fill="#fff" {S}/>'
    + f'<path d="M0 380 L90 320 L190 360 L300 290 L420 370 L520 330 L640 380 L760 310 L880 370 L1000 330 V440 H0Z" fill="#7f9fc2" {S}/>'
    + f'<rect x="0" y="430" width="1000" height="90" fill="#8cc3cc" {S}/>'
    + "".join(f'<path d="M{x} {y} h{w}" stroke="#e8f6f4" stroke-width="5" stroke-linecap="round"/>' for x, y, w in [(560, 450, 160), (600, 470, 90), (180, 462, 70), (820, 486, 80)])
    + "".join(pine(x, 436, h) for x, h in [(40, 70), (80, 92), (118, 64), (870, 84), (912, 108), (956, 74)])
    + f'<path d="M0 520 Q200 490 420 515 Q640 540 1000 505 V700 H0Z" fill="#b39a7c" {S}/>'
    + birds([(420, 260), (450, 248), (480, 268)]) + place("capy-plain", 830, 448, 0.5),
    "Whisker Peak", ["#fffaf0", "#fff0c2"]), "Switchback Stairs")

# 2. Lantern Lake: night, canoe on the shore, fireflies, ranger on the dock
random.seed(4)
cards["lantern-lake"] = (frame(
    '<rect width="1000" height="660" fill="#1f3456"/><rect y="200" width="1000" height="200" fill="#2a4469"/>'
    + "".join(f'<circle cx="{random.randint(40,960)}" cy="{random.randint(250,330)}" r="{random.choice([2,2,3,4])}" fill="#fdf3c8"/>' for _ in range(40))
    + '<circle cx="610" cy="300" r="40" fill="#fbecb4"/><circle cx="628" cy="286" r="35" fill="#2a4469"/>'
    + f'<path d="M0 380 Q160 300 330 360 T700 340 T1000 360 V460 H0Z" fill="#2f5068" {S}/>'
    + "".join(pine(x, 400, h, "#1e3b3f") for x, h in [(60, 90), (110, 120), (160, 80), (780, 100), (830, 130), (880, 96)])
    + f'<rect x="0" y="396" width="1000" height="110" fill="#2b5b7c" {S}/>'
    + f'<path d="M0 500 Q300 480 520 500 T1000 492 V660 H0Z" fill="#3b4f3a" {S}/>'
    + f'<path d="M60 560 Q180 600 300 560 Q290 600 180 604 Q70 600 60 560 Z" fill="#d9534f" {S}/>'
    + "".join(f'<circle cx="{x}" cy="{y}" r="11" fill="#f6d55c" opacity=".25"/><circle cx="{x}" cy="{y}" r="4" fill="#fbe98a"/>' for x, y in [(200, 430), (300, 380), (420, 450), (720, 400), (880, 360), (520, 360)])
    + f'<path d="M760 500 L1000 486 V530 L770 540 Z" fill="#8a5a35" {S}/>' + place("capy-lantern-svg", 830, 360, 0.55),
    "Lantern Lake", ["#fdf3c8", "#f6d55c"], sub="#fdf3c8", pm="#fdf3c8"), "Knee-Deep Bog")

# 3. Maple Hollow: autumn woods, creek and a little bridge off to the side
cards["maple-hollow"] = (frame(
    '<rect width="1000" height="660" fill="#f5dca6"/><rect y="250" width="1000" height="200" fill="#f1cd8f"/>'
    + "".join(tree(x, y, r, c) for x, y, r, c in [(90, 330, 70, "#d9653b"), (220, 300, 60, "#e9a03b"), (820, 310, 74, "#b8452f"), (930, 340, 58, "#e9a03b"), (560, 300, 44, "#d9653b"), (680, 320, 52, "#c9572f")])
    + f'<path d="M0 420 Q250 380 500 410 T1000 400 V660 H0Z" fill="#a8b66a" {S}/>'
    + f'<path d="M700 660 C740 600 820 560 1010 540 V600 C860 610 800 640 790 660 Z" fill="#7fc0cf" {S}/>'
    + f'<path d="M760 610 Q850 560 940 590 L940 606 Q850 580 770 626 Z" fill="#b07a46" {S}/>'
    + "".join(f'<path d="M{x} {y} q8 -10 16 0 q-8 10 -16 0 Z" fill="{c}" {S3} transform="rotate({r} {x} {y})"/>' for x, y, c, r in
              [(380, 280, "#d9653b", 20), (470, 330, "#e9a03b", -30), (690, 250, "#b8452f", 40), (130, 470, "#e9a03b", 10), (600, 380, "#c9572f", 60)])
    + f'<path d="M60 560 Q120 500 200 560 Z" fill="#d9653b" {S}/>' + place("capy-postcard-svg", 820, 400, 0.48),
    "Maple Hollow", ["#fffaf0", "#f6b04a"]), "Sketchy Bridge")

# 4. Cactus Mesa: desert dusk and a campfire for the crew
def saguaro(x, y, h):
    return (f'<path d="M{x-12} {y} V{y-h+12} a12 12 0 0 1 24 0 V{y}Z" fill="#5d8a4a" {S}/>'
            f'<path d="M{x-12} {y-h*0.45} h-18 a10 10 0 0 1 -10 -10 v-{h*0.25} a9 9 0 0 1 18 0 v{h*0.16} h10" fill="#5d8a4a" {S}/>'
            f'<path d="M{x+12} {y-h*0.6} h16 a10 10 0 0 0 10 -10 v-{h*0.18} a9 9 0 0 0 -18 0 v{h*0.1} h-8" fill="#5d8a4a" {S}/>')
cards["cactus-mesa"] = (frame(
    bands([(0, 120, "#7d5a9e"), (120, 80, "#c46a8a"), (200, 80, "#ee8a63"), (280, 80, "#f5a96b"), (360, 300, "#f8c98b")])
    + "".join(f'<circle cx="{x}" cy="{y}" r="3" fill="#fdf3c8"/>' for x, y in [(80, 260), (300, 290), (420, 250), (960, 270), (520, 280)])
    + f'<circle cx="560" cy="380" r="80" fill="#fde3a0" {S}/>'
    + f'<path d="M0 380 L60 380 L80 300 L230 300 L250 380 L420 380 V460 H0Z" fill="#b6583b" {S}/><path d="M640 380 L690 380 L712 280 L880 280 L900 380 L1000 380 V460 H640Z" fill="#a84d34" {S}/>'
    + f'<path d="M0 420 Q300 400 520 420 T1000 410 V660 H0Z" fill="#e2b077" {S}/>'
    + saguaro(90, 560, 150) + saguaro(910, 540, 130)
    + f'<path d="M780 620 l80 -20 M780 600 l80 20" stroke="#6b4426" stroke-width="16" stroke-linecap="round"/>'
    + f'<path d="M820 606 C790 580 808 550 820 530 C826 556 844 558 842 536 C864 562 854 598 820 606 Z" fill="#f2a541" {S}/>'
    + place("capy-postcard-svg", 620, 420, 0.45),
    "Cactus Mesa", ["#fdf3c8", "#fde3a0"], sub="#fdf3c8"), "Dusty Shortcut")

# 5. Mossy Falls: a waterfall into a green pool
cards["mossy-falls"] = (frame(
    bands([(0, 300, "#bfe3d6"), (300, 360, "#a9d6c4")])
    + f'<path d="M0 260 L180 200 L300 250 L300 520 L0 520 Z" fill="#6f8f6a" {S}/><path d="M700 250 L820 190 L1000 240 V520 H700 Z" fill="#6f8f6a" {S}/>'
    + f'<rect x="300" y="250" width="400" height="270" fill="#8fd0e0" {S}/>'
    + "".join(f'<path d="M{x} 260 v240" stroke="#e8f8fb" stroke-width="{w}" stroke-linecap="round" opacity=".8"/>' for x, w in [(340, 8), (390, 5), (450, 10), (520, 6), (590, 9), (650, 5)])
    + f'<path d="M290 250 h420" {S}/>' + "".join(f'<ellipse cx="{x}" cy="248" rx="38" ry="14" fill="#7fae5e" {S}/>' for x in (330, 420, 520, 620, 690))
    + "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fffaf0" opacity=".8"/>' for x, y, r in [(320, 520, 22), (380, 530, 16), (620, 525, 24), (680, 515, 14), (500, 535, 18)])
    + f'<path d="M0 520 Q250 500 500 530 T1000 515 V660 H0Z" fill="#7fae5e" {S}/>'
    + "".join(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="20" fill="#9a9a8e" {S}/>' for x, y, rx in [(90, 560, 50), (160, 590, 34), (900, 570, 46)])
    + "".join(f'<path d="M{x} {y} q-10 -30 0 -50 q10 20 0 50" fill="#4f7d45" {S3}/>' for x, y in [(60, 540), (950, 545), (220, 560)])
    + place("capy-plain", 830, 420, 0.42),
    "Mossy Falls", ["#fffaf0", "#d6f0c2"], shadow="#2f4a36"), "Slippery Stones")

# 6. Pinecone Ridge: a ridge of pines and a lookout tower
cards["pinecone-ridge"] = (frame(
    bands([(0, 240, "#cfe6f2"), (240, 140, "#e3eff2")]) + cloud(720, 170, 1) + cloud(420, 270, 0.8)
    + f'<path d="M0 360 Q250 280 520 330 T1000 300 V460 H0Z" fill="#8fae8a" {S}/>'
    + "".join(pine(x, 380 + (x % 3) * 8, h, "#4b7552") for x, h in [(40, 110), (100, 140), (170, 100), (760, 120), (820, 150), (890, 110), (950, 130)])
    + f'<rect x="250" y="200" width="70" height="20" fill="#9a6a3c" {S}/><path d="M240 200 L285 160 L330 200 Z" fill="#b6583b" {S}/>'
    + f'<path d="M258 220 L240 420 M312 220 L330 420 M250 300 L320 360 M320 300 L250 360" {S}/>'
    + f'<path d="M0 470 Q300 430 560 460 T1000 445 V660 H0Z" fill="#a7c27c" {S}/>'
    + "".join(f'<g transform="translate({x} {y})"><ellipse rx="12" ry="18" fill="#8a5a35" {S3}/><path d="M-10 -4 h20 M-11 6 h22 M-8 -12 h16" {S3}/></g>' for x, y in [(130, 600), (900, 610), (210, 640)])
    + place("capy-plain", 800, 440, 0.45),
    "Pinecone Ridge", ["#fffaf0", "#c9e6a8"], shadow="#2f4a36"), "Root Staircase")

# 7. Sunflower Meadow
def sunflower(x, y, h):
    petals = "".join(f'<ellipse cx="{x+16*math.cos(a)}" cy="{y-h+16*math.sin(a)}" rx="10" ry="6" fill="#f6c453" {S3} transform="rotate({math.degrees(a)} {x+16*math.cos(a)} {y-h+16*math.sin(a)})"/>' for a in [i * math.pi / 5 for i in range(10)])
    return f'<path d="M{x} {y} V{y-h}" stroke="#4f7d45" stroke-width="6"/>{petals}<circle cx="{x}" cy="{y-h}" r="11" fill="#7a4a22" {S3}/>'
cards["sunflower-meadow"] = (frame(
    bands([(0, 330, "#9fd3ec"), (330, 330, "#b9e1ef")]) + cloud(560, 262, 0.9) + cloud(300, 286, 0.6)
    + f'<circle cx="910" cy="270" r="44" fill="#fde3a0" {S}/>'
    + f'<path d="M0 380 Q300 330 620 370 T1000 360 V660 H0Z" fill="#a7c76a" {S}/>'
    + "".join(sunflower(x, 420 + (i % 2) * 16, 70 + (i % 3) * 14) for i, x in enumerate(range(30, 1000, 46)))
    + f'<path d="M0 470 Q300 440 560 470 T1000 460 V660 H0Z" fill="#8fbf58" {S}/>'
    + "".join(sunflower(x, 660, 120 + (x % 4) * 10) for x in (60, 130, 880, 950))
    + birds([(300, 280), (330, 268)]) + place("capy-postcard-svg", 760, 440, 0.45),
    "Sunflower Meadow", ["#fffaf0", "#fde27a"], shadow="#5a3a14"), "Tall Grass Tunnel")

# 8. Snowdrift Pass: winter
random.seed(8)
cards["snowdrift-pass"] = (frame(
    bands([(0, 300, "#bcd2e8"), (300, 360, "#d4e3f0")])
    + f'<path d="M0 340 L160 210 L280 300 L420 170 L560 320 L700 200 L860 310 L1000 230 V460 H0Z" fill="#e9f1f8" {S}/>'
    + "".join(pine(x, 420, h, "#3d6448") + f'<path d="M{x-h*0.25} {420-h*0.62} L{x} {420-h} L{x+h*0.25} {420-h*0.62} Z" fill="#fff" {S3}/>' for x, h in [(60, 110), (130, 90), (860, 120), (930, 96)])
    + f'<path d="M0 440 Q300 400 520 440 T1000 430 V660 H0Z" fill="#f7fbff" {S}/>'
    + "".join(f'<circle cx="{random.randint(40,960)}" cy="{random.randint(60,620)}" r="{random.choice([3,4,5])}" fill="#fff" opacity=".9"/>' for _ in range(70))
    + f'<circle cx="160" cy="600" r="34" fill="#fff" {S}/><circle cx="160" cy="548" r="24" fill="#fff" {S}/><path d="M160 548 l18 4 l-18 4 Z" fill="#f2a541" {S3}/>'
    + place("capy-plain", 790, 430, 0.45),
    "Snowdrift Pass", ["#fffaf0", "#d8ecff"], shadow="#2c4766"), "Icy Ledge")

# 9. Mushroom Grove
def shroom(x, y, w, c):
    return (f'<rect x="{x-w*0.15}" y="{y-w*0.6}" width="{w*0.3}" height="{w*0.6}" fill="#fff6e4" {S}/>'
            f'<path d="M{x-w/2} {y-w*0.55} Q{x} {y-w*1.3} {x+w/2} {y-w*0.55} Z" fill="{c}" {S}/>'
            f'<circle cx="{x-w*0.15}" cy="{y-w*0.8}" r="{w*0.07}" fill="#fff6e4"/><circle cx="{x+w*0.15}" cy="{y-w*0.9}" r="{w*0.06}" fill="#fff6e4"/>')
cards["mushroom-grove"] = (frame(
    bands([(0, 330, "#c9d9b0"), (330, 330, "#b3c995")])
    + "".join(tree(x, y, r, c) for x, y, r, c in [(80, 320, 70, "#5f8f55"), (930, 330, 64, "#4f7d45"), (200, 300, 50, "#6f9f5e"), (800, 300, 54, "#5f8f55")])
    + f'<path d="M0 430 Q300 400 560 430 T1000 420 V660 H0Z" fill="#7d9c5b" {S}/>'
    + shroom(150, 620, 110, "#d9534f") + shroom(260, 600, 60, "#e9a03b") + shroom(880, 630, 130, "#b8452f") + shroom(760, 600, 56, "#d9534f")
    + "".join(f'<circle cx="{x}" cy="{y}" r="9" fill="#f6d55c" opacity=".35"/><circle cx="{x}" cy="{y}" r="3" fill="#fbe98a"/>' for x, y in [(330, 380), (640, 360), (520, 300)])
    + place("capy-postcard-svg", 640, 430, 0.42),
    "Mushroom Grove", ["#fffaf0", "#ffd2c4"], shadow="#4a2a14"), "Toadstool Hop")

# 10. Blossom Orchard: spring
random.seed(10)
cards["blossom-orchard"] = (frame(
    bands([(0, 330, "#cfe8f6"), (330, 330, "#e4f2f6")]) + cloud(480, 262, 0.9)
    + f'<path d="M0 390 Q300 350 600 380 T1000 370 V660 H0Z" fill="#b5d88a" {S}/>'
    + "".join(tree(x, y, r, c) for x, y, r, c in [(90, 340, 74, "#f6b6c8"), (240, 320, 56, "#f9cad6"), (780, 320, 64, "#f6b6c8"), (920, 350, 70, "#f9cad6")])
    + f'<path d="M0 470 Q300 450 560 470 T1000 462 V660 H0Z" fill="#a3cc72" {S}/>'
    + "".join(f'<path d="M{x} {y} q6 -8 12 0 q-6 8 -12 0 Z" fill="#f6b6c8" {S3}/>' for x, y in [(random.randint(60, 940), random.randint(300, 640)) for _ in range(22)])
    + f'<path d="M120 620 h60 l-8 30 h-44 Z" fill="#c99a62" {S}/>' + "".join(f'<circle cx="{x}" cy="612" r="10" fill="#d9534f" {S3}/>' for x in (138, 160))
    + place("capy-plain", 800, 450, 0.44),
    "Blossom Orchard", ["#fffaf0", "#ffc9d6"], shadow="#6b2f45"), "Petal Path")

# 11. Driftwood Cove: seaside
cards["driftwood-cove"] = (frame(
    bands([(0, 300, "#a9dcef"), (300, 80, "#c3e8f2")]) + cloud(420, 270, 0.8)
    + f'<path d="M700 330 L760 230 L880 210 L1000 250 V400 H700 Z" fill="#c9a77a" {S}/><path d="M780 260 h70 M760 300 h120" {S}/>'
    + f'<rect x="0" y="360" width="1000" height="120" fill="#4fa3c4" {S}/>'
    + "".join(f'<path d="M{x} {y} q15 -10 30 0 t30 0" fill="none" stroke="#e8f8fb" stroke-width="5" stroke-linecap="round"/>' for x, y in [(120, 400), (420, 390), (600, 430), (260, 450)])
    + f'<path d="M0 480 Q260 450 520 480 T1000 470 V660 H0Z" fill="#f2dcac" {S}/>'
    + f'<path d="M80 600 l180 -20 l6 14 l-180 22 Z" fill="#b5916a" {S}/>'
    + f'<g transform="translate(880 600)"><path d="M-30 0 q30 -60 60 0 Z" fill="#f6b6c8" {S}/><path d="M-20 -8 l10 -30 M0 -10 v-34 M20 -8 l-10 -30" {S3}/></g>'
    + birds([(300, 200), (330, 186), (360, 204)]) + place("capy-postcard-svg", 820, 330, 0.42),
    "Driftwood Cove", ["#fffaf0", "#c9f0ff"], shadow="#1f4a63"), "Tide Pool Detour")

# 12. Lighthouse Point
cards["lighthouse-point"] = (frame(
    bands([(0, 140, "#f4b183"), (140, 120, "#f7c896"), (260, 140, "#f9dcae")])
    + f'<rect x="0" y="380" width="1000" height="110" fill="#5a9bbd" {S}/>'
    + "".join(f'<path d="M{x} {y} q15 -10 30 0 t30 0" fill="none" stroke="#eaf6fb" stroke-width="5" stroke-linecap="round"/>' for x, y in [(80, 420), (300, 440), (500, 410)])
    + f'<path d="M560 420 Q700 380 1000 390 V660 H560 Z" fill="#8a8f7a" {S}/>'
    + '<g transform="translate(300 140) scale(.75)">' + f'<path d="M640 400 L700 150 L780 150 L840 400 Z" fill="#fffaf0" {S}/>'
    + "".join(f'<path d="M{700-(y-150)*0.24+2} {y} H{780+(y-150)*0.24-2} V{y+40} H{700-(y+40-150)*0.24+2} Z" fill="#d9534f"/>' for y in (190, 290))
    + f'<path d="M640 400 L700 150 L780 150 L840 400 Z" fill="none" {S}/><rect x="696" y="110" width="88" height="40" fill="#f6d55c" {S}/><path d="M688 110 L740 70 L792 110 Z" fill="#d9534f" {S}/>'
    + f'<path d="M784 128 L1000 90 V170 Z" fill="#fff4c2" opacity=".55"/></g>'
    + f'<path d="M0 490 Q260 470 520 500 T1000 490 V660 H0Z" fill="#c2b28a" {S}/>'
    + f'<path d="M120 560 h300" stroke="#8a5a35" stroke-width="10" stroke-linecap="round"/>' + "".join(f'<rect x="{x}" y="560" width="10" height="60" fill="#6b4426" {S3}/>' for x in (140, 270, 400))
    + place("capy-lantern-svg", 860, 420, 0.42),
    "Lighthouse Point", ["#fffaf0", "#ffe08a"], shadow="#4a2a14"), "Creaky Boardwalk")

if __name__ == "__main__":
    only = sys.argv[1:]
    for pid, (inner, _path) in cards.items():
        if only and pid not in only: continue
        s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 660" width="1000" height="660">{inner}</svg>'
        cairosvg.svg2png(bytestring=s.encode(), write_to=os.path.join(OUT, f"postcard-{pid}.png"), output_width=1200)
    print("\n".join(f'{pid}: via {p}' for pid, (_, p) in cards.items()))
