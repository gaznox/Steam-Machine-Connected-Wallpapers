"""Match the color statistics of an image to a reference (Reinhard transfer in CIE Lab)."""
import sys
import numpy as np
from PIL import Image

M = np.array([[0.4124564, 0.3575761, 0.1804375],
              [0.2126729, 0.7151522, 0.0721750],
              [0.0193339, 0.1191920, 0.9503041]])
WHITE = np.array([0.95047, 1.0, 1.08883])


def to_lab(rgb):
    c = rgb / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    xyz = c @ M.T / WHITE
    f = np.where(xyz > 216 / 24389, np.cbrt(xyz), (24389 / 27 * xyz + 16) / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def to_rgb(lab):
    fy = (lab[..., 0] + 16) / 116
    f = np.stack([fy + lab[..., 1] / 500, fy, fy - lab[..., 2] / 200], -1)
    xyz = np.where(f ** 3 > 216 / 24389, f ** 3, (116 * f - 16) / (24389 / 27)) * WHITE
    c = xyz @ np.linalg.inv(M).T
    c = np.clip(c, 0, 1)
    c = np.where(c <= 0.0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - 0.055)
    return np.clip(np.round(c * 255), 0, 255).astype(np.uint8)


src_path, ref_path, out_path = sys.argv[1:4]
strength = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
src = to_lab(np.asarray(Image.open(src_path).convert("RGB"), dtype=np.float64))
ref = to_lab(np.asarray(Image.open(ref_path).convert("RGB"), dtype=np.float64))
out = src.copy()
for ch in range(3):
    s, r = src[..., ch], ref[..., ch]
    matched = (s - s.mean()) / s.std() * r.std() + r.mean()
    out[..., ch] = s + strength * (matched - s)
Image.fromarray(to_rgb(out)).save(out_path)
