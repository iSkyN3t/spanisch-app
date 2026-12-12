# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Erzeugt die App-Icons (schlichtes 'Es' auf dunkelrotem Grund)."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

out = Path(sys.argv[1])
FONTS = ["/System/Library/Fonts/Supplemental/Georgia Bold.ttf", "/System/Library/Fonts/Supplemental/Georgia.ttf"]

def icon(size: int) -> Image.Image:
    img = Image.new("RGB", (size, size), "#8b1e2d")
    d = ImageDraw.Draw(img)
    font = next((ImageFont.truetype(f, int(size * 0.5)) for f in FONTS if Path(f).exists()), ImageFont.load_default())
    d.text((size / 2, size / 2), "Es", fill="#f6f5f2", font=font, anchor="mm")
    d.rectangle([size * 0.3, size * 0.78, size * 0.7, size * 0.8], fill="#e8b84a")
    return img

for name, size in [("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)]:
    icon(size).save(out / name)
print("ok")
