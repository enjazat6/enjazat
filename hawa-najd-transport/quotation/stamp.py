"""Rotate the company stamp and flatten it so it looks right even in viewers that ignore transparency.

usage: python3 stamp.py <source.png> <angle_degrees> <out.png>
"""
import sys
from PIL import Image
import numpy as np

src, angle, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
im = Image.open(src).convert('RGBA')
# PIL rotates counter-clockwise for positive angles; callers pass clockwise degrees like Word does.
im = im.rotate(-angle, resample=Image.BICUBIC, expand=True)
im = im.crop(im.getbbox())
# Resize before flattening: PIL resizes RGBA premultiplied, which would turn transparent pixels black again.
im.thumbnail((800, 800), Image.LANCZOS)
a = np.array(im).astype(float)
alpha = a[..., 3:4] / 255.0
# Composite the colour over white but keep the alpha: transparent pixels become white, not black/blue.
a[..., :3] = a[..., :3] * alpha + 255 * (1 - alpha)
im = Image.fromarray(a.round().astype('uint8'), 'RGBA')
im.save(out)
