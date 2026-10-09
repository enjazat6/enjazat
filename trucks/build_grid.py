"""Build the 3x3 truck-types grid for the company profile.

Usage:
    python3 trucks/build_grid.py [--font-regular PATH] [--font-bold PATH]

Expects the chosen photo for each type at trucks/selected/NN_<slug>.jpg
(e.g. trucks/selected/01_dry_van.jpg). Writes:
    trucks/output/trucks_grid.png       - the final 3x3 composition
    trucks/output/singles/NN_<slug>.jpg - each photo after the uniform crop
Arabic is shaped and laid out RTL by Pillow's raqm layout engine.
"""
import argparse
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFont, ImageOps, features

ROOT = Path(__file__).resolve().parent

TYPES = [
    ("01_dry_van", "شاحنة نقل جاف مغلقة", "Dry Van Truck"),
    ("02_reefer", "شاحنة تبريد وتجميد", "Reefer Truck"),
    ("03_flatbed", "سطحة مكشوفة", "Flatbed Truck"),
    ("04_lowboy", "سطحة منخفضة للمعدات الثقيلة", "Lowboy Trailer"),
    ("05_curtainside", "شاحنة ستائر جانبية", "Curtainside Truck"),
    ("06_tanker", "شاحنة صهريج", "Tanker Truck"),
    ("07_car_carrier", "شاحنة نقل السيارات", "Car Carrier Truck"),
    ("08_container_chassis", "شاحنة نقل حاويات", "Container Chassis Truck"),
    ("09_box_truck", "شاحنة متوسطة / دينا", "Box Truck"),
]

# Layout (px) for a 3240 x 3030 canvas
COLS = ROWS = 3
TILE_W, TILE_H = 960, 640          # 3:2 crop for every photo
GAP = 90                           # equal gap between tiles and to the edges
LABEL_H = 250                      # space under each photo for the two labels
RADIUS = 28
BG = (246, 247, 249)
AR_COLOR = (33, 37, 41)
EN_COLOR = (108, 117, 125)

FONT_CANDIDATES = {
    "regular": [ROOT / "fonts/arial.ttf", Path("/usr/share/fonts/truetype/msttcorefonts/Arial.ttf"),
                Path("C:/Windows/Fonts/arial.ttf")],
    "bold": [ROOT / "fonts/arialbd.ttf", Path("/usr/share/fonts/truetype/msttcorefonts/Arial_Bold.ttf"),
             Path("C:/Windows/Fonts/arialbd.ttf")],
}


def find_font(kind, override):
    if override:
        return override
    for p in FONT_CANDIDATES[kind]:
        if p.exists():
            return str(p)
    raise SystemExit(f"Arial ({kind}) not found; put it in {ROOT / 'fonts'} or pass --font-{kind}")


def uniform_crop(img, focus=(0.5, 0.55)):
    """Cover-crop to TILE_W:TILE_H, centred on `focus` (fractions of width/height)."""
    img = ImageOps.exif_transpose(img).convert("RGB")
    return ImageOps.fit(img, (TILE_W * 2, TILE_H * 2), Image.LANCZOS, centering=focus)


def harmonise(img):
    """Gentle, identical tone adjustment so the nine photos sit together."""
    img = ImageOps.autocontrast(img, cutoff=0.5)
    img = ImageEnhance.Contrast(img).enhance(1.05)
    img = ImageEnhance.Color(img).enhance(0.95)
    return img


def rounded(img, radius):
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *img.size), radius=radius, fill=255)
    return img, mask


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--font-regular")
    ap.add_argument("--font-bold")
    ap.add_argument("--selected", default=str(ROOT / "selected"))
    ap.add_argument("--out", default=str(ROOT / "output"))
    args = ap.parse_args()

    if not features.check("raqm"):
        raise SystemExit("Pillow was built without raqm; Arabic would not be shaped correctly.")
    layout = ImageFont.Layout.RAQM
    ar_font = ImageFont.truetype(find_font("bold", args.font_bold), 64, layout_engine=layout)
    en_font = ImageFont.truetype(find_font("regular", args.font_regular), 44, layout_engine=layout)

    # Optional per-image crop focus, e.g. focus.txt line: "04_lowboy 0.45 0.6"
    focus = {}
    focus_file = Path(args.selected) / "focus.txt"
    if focus_file.exists():
        for line in focus_file.read_text().split("\n"):
            if line.strip():
                k, x, y = line.split()
                focus[k] = (float(x), float(y))

    out = Path(args.out)
    (out / "singles").mkdir(parents=True, exist_ok=True)

    W = COLS * TILE_W + (COLS + 1) * GAP
    H = ROWS * (TILE_H + LABEL_H) + (ROWS + 1) * GAP
    canvas = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(canvas)

    # Arabic reading order: first item at top-right
    for i, (slug, ar, en) in enumerate(TYPES):
        src = next(Path(args.selected).glob(f"{slug}.*"), None)
        if src is None:
            raise SystemExit(f"missing photo for {slug} in {args.selected}")
        photo = harmonise(uniform_crop(Image.open(src), focus.get(slug, (0.5, 0.55))))
        photo.save(out / "singles" / f"{slug}.jpg", quality=95, subsampling=0)

        r, c = divmod(i, COLS)
        c = COLS - 1 - c
        x = GAP + c * (TILE_W + GAP)
        y = GAP + r * (TILE_H + LABEL_H + GAP)
        tile, mask = rounded(photo.resize((TILE_W, TILE_H), Image.LANCZOS), RADIUS)
        canvas.paste(tile, (x, y), mask)

        cx = x + TILE_W / 2
        draw.text((cx, y + TILE_H + 45), ar, font=ar_font, fill=AR_COLOR, anchor="mt",
                  direction="rtl", language="ar")
        draw.text((cx, y + TILE_H + 145), en, font=en_font, fill=EN_COLOR, anchor="mt")

    canvas.save(out / "trucks_grid.png", optimize=True, dpi=(300, 300))
    print(f"wrote {out / 'trucks_grid.png'} ({W}x{H})")


if __name__ == "__main__":
    main()
