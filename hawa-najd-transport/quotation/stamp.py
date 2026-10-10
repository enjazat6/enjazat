"""Turn the flat stamp artwork into a realistic-looking ink impression for one letter.

Every run gives a different impression: uneven ink pressure, one side pressed lighter,
fine paper grain and a few dry spots, then the tilt. The result is flattened onto white
so it also looks right in viewers that ignore transparency.

usage: python3 stamp.py <source.png> <angle_degrees> <out.png> [seed]
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

src, angle, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
rng = np.random.default_rng(int(sys.argv[4]) if len(sys.argv) > 4 else None)

im = Image.open(src).convert('RGBA')
im.thumbnail((1200, 1200), Image.LANCZOS)
a = np.array(im).astype(float)
h, w = a.shape[:2]
ink = a[..., 3] / 255.0


def noise(scale):
    """Smooth random field in 0..1; larger scale = bigger blotches."""
    n = Image.fromarray((rng.random((h, w)) * 255).astype('uint8'))
    n = np.array(n.filter(ImageFilter.GaussianBlur(scale))).astype(float)
    return (n - n.min()) / (n.max() - n.min() + 1e-6)


# 1. Uneven pressure: big soft blotches, from faint to full ink.
pressure = 0.5 + 0.6 * noise(w / 12) ** 0.8 + 0.15 * noise(w / 40)

# 2. The stamp is rocked slightly, so one side prints lighter.
theta = rng.uniform(0, 2 * np.pi)
yy, xx = np.mgrid[0:h, 0:w]
ramp = ((xx - w / 2) * np.cos(theta) + (yy - h / 2) * np.sin(theta)) / (w / 2)
pressure *= np.clip(1 - 0.35 * (ramp + 1) / 2, 0, 1)

# 3. Paper grain and dry spots where the ink did not take.
grain = 0.65 + 0.35 * noise(0.8)
dry = noise(w / 45) < rng.uniform(0.16, 0.22)
alpha = np.clip(ink * pressure * grain * 1.5, 0, 1)
alpha[dry] *= 0.15

# 4. Slightly ragged edges: soften, then let the grain eat into the rim.
alpha_img = Image.fromarray((np.clip(alpha, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.9))
alpha = np.array(alpha_img).astype(float) / 255
alpha = np.where(alpha < 0.18 * noise(1.5), 0, alpha)

# Ink colour: the stamp's blue, a touch darker where the ink pooled.
base = np.array([30, 58, 168], float)
shade = (1.05 - 0.2 * np.clip(pressure, 0, 1))[..., None]
rgb = np.clip(base * shade, 0, 255)

stamp = np.dstack([rgb, np.clip(alpha, 0, 1) * 255]).astype('uint8')
im = Image.fromarray(stamp, 'RGBA')

# PIL rotates counter-clockwise for positive angles; callers pass clockwise degrees like Word does.
im = im.rotate(-angle, resample=Image.BICUBIC, expand=True)
im = im.crop(im.getbbox())
# Resize before flattening: PIL resizes RGBA premultiplied, which would turn transparent pixels black again.
im.thumbnail((800, 800), Image.LANCZOS)
a = np.array(im).astype(float)
al = a[..., 3:4] / 255.0
# Composite the colour over white but keep the alpha: transparent pixels become white, not black.
a[..., :3] = a[..., :3] * al + 255 * (1 - al)
Image.fromarray(a.round().astype('uint8'), 'RGBA').save(out)
