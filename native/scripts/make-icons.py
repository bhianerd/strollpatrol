#!/usr/bin/env python3
"""Makes the app icon and the iMessage icon set from assets/icon.png (the ranger capybara).
Run from the repo root: python3 native/scripts/make-icons.py"""
import json, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
src = Image.open(os.path.join(ROOT, "assets", "icon.png")).convert("RGB")

def write(folder, contents):
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, "Contents.json"), "w") as f:
        json.dump(contents, f, indent=2)

info = {"author": "xcode", "version": 1}
app = os.path.join(ROOT, "native", "Playground", "Assets.xcassets")
# The guide app that ships (MessagesApp) needs the same app icon, or App Store Connect refuses it.
for cat in (app, os.path.join(ROOT, "native", "MessagesApp", "Assets.xcassets")):
    write(cat, {"info": info})
    write(os.path.join(cat, "AppIcon.appiconset"), {"images": [{"filename": "AppIcon-1024.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}], "info": info})
    src.save(os.path.join(cat, "AppIcon.appiconset", "AppIcon-1024.png"))
write(os.path.join(app, "LaunchCream.colorset"), {"colors": [{"idiom": "universal", "color": {"color-space": "srgb", "components": {"red": "0.984", "green": "0.953", "blue": "0.886", "alpha": "1.000"}}}], "info": info})

# iMessage icons are 4:3. Crop the square art around the capybara.
wide = src.crop((0, 200, 1024, 968))
ext = os.path.join(ROOT, "native", "MessagesExtension", "Assets.xcassets")
write(ext, {"info": info})
sizes = [
    ("29x29", "iphone", "2x", None), ("29x29", "iphone", "3x", None), ("60x45", "iphone", "2x", None), ("60x45", "iphone", "3x", None),
    ("29x29", "ipad", "2x", None), ("67x50", "ipad", "2x", None), ("74x55", "ipad", "2x", None),
    ("1024x1024", "ios-marketing", "1x", None),
    ("27x20", "universal", "2x", "ios"), ("27x20", "universal", "3x", "ios"), ("32x24", "universal", "2x", "ios"), ("32x24", "universal", "3x", "ios"),
    ("1024x768", "ios-marketing", "1x", "ios"),
]
images = []
folder = os.path.join(ext, "iMessage App Icon.stickersiconset")
os.makedirs(folder, exist_ok=True)
for size, idiom, scale, platform in sizes:
    w, h = (int(x) for x in size.split("x")); k = int(scale[0])
    name = f"icon-{idiom}-{size}@{scale}.png"
    (src if w == h else wide).resize((w * k, h * k), Image.LANCZOS).save(os.path.join(folder, name))
    entry = {"size": size, "idiom": idiom, "filename": name, "scale": scale}
    if platform: entry["platform"] = platform
    images.append(entry)
write(folder, {"images": images, "info": info})
print("icons written")
