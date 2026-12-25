#!/usr/bin/env python3
"""Makes rubble/real/ground.webp: four height maps (tarmac, paving, earth, broken rock), 512 px each, side by side.

They stand for 3 m of ground and repeat without a seam. Nothing is downloaded: it is all worked out here.
Run:  python3 tools/surfaces/ground_heights.py   (needs numpy, scipy, Pillow)
"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

N = 512
R = np.random.default_rng(7)
yy, xx = np.mgrid[0:N, 0:N].astype(float)


def norm(a, lo=0.5, hi=99.5):
    p, q = np.percentile(a, [lo, hi])
    return np.clip((a - p) / (q - p), 0, 1)


def noise(first, octs, fall=0.5):
    """Smooth noise that wraps round."""
    out, amp = np.zeros((N, N)), 1.0
    for o in range(octs):
        n = first * 2 ** o
        g = R.random((n, n))
        out += amp * map_coordinates(g, [yy / N * n, xx / N * n], order=3, mode="grid-wrap")
        amp *= fall
    return out


def stones(n, warp=0.0, k=3):
    """Distance to the nearest points and which one, on a sheet that wraps."""
    p = R.random((n, 2)) * N
    x, y = xx.copy(), yy.copy()
    if warp:
        x += (noise(24, 3) - 0.9) * warp
        y += (noise(24, 3) - 0.9) * warp
    d, i = cKDTree(p, boxsize=N).query(np.stack([y % N, x % N], -1).reshape(-1, 2) % N, k=k)
    return d.reshape(N, N, k), i.reshape(N, N, k), p


def tarmac():
    d, i, _ = stones(9000, 2)
    high = R.random(9000)[i[..., 0]]
    r = 512 / np.sqrt(9000)
    chips = np.clip(1 - (d[..., 0] / (r * 0.62)) ** 2, 0, 1) * (0.45 + 0.55 * high)
    chips[high < 0.12] *= 0.1  # some have come out
    worn = norm(noise(4, 4))
    return norm(gaussian_filter(chips, 0.5, mode="wrap") * (0.55 + 0.45 * worn) + 0.35 * worn)


def paving():
    out, w, h, j = np.zeros((N, N)), N / 4, N / 6, 2.2
    wob = (noise(16, 3) - 0.9) * 1.6
    row = np.floor(yy / h).astype(int)
    x = (xx + (row % 2) * w / 2) % N
    col = np.floor(x / w).astype(int)
    u, v = x - col * w, yy - row * h
    e = np.minimum(np.minimum(u, w - u), np.minimum(v, h - v)) + wob
    lift, tx, ty = R.random((6, 4)), R.normal(0, 1, (6, 4)), R.normal(0, 1, (6, 4))
    top = 0.66 + 0.2 * lift[row, col] + 0.05 * tx[row, col] * (u / w - 0.5) * 2 + 0.05 * ty[row, col] * (v / h - 0.5) * 2
    corner = np.hypot(np.minimum(u, w - u), np.minimum(v, h - v))
    chip = (corner < 9 + 9 * R.random((6, 4))[row, col]) & (R.random((6, 4))[row, col] < 0.4)
    top = np.where(chip, top - 0.35, top)
    d, i, _ = stones(60, 14)
    crack = (d[..., 1] - d[..., 0] < 1.6) & (R.random((6, 4))[row, col] < 0.3)
    top = np.where(crack, top - 0.3, top)
    top += 0.07 * (noise(64, 2) - 0.75) + 0.05 * (noise(6, 3) - 0.9)
    out = top * np.clip((e - j) / 3.2, 0, 1) ** 0.6
    return np.clip(gaussian_filter(out, 0.6, mode="wrap"), 0, 1)


def earth():
    d, i, _ = stones(900, 8)
    r = 512 / np.sqrt(900)
    lumps = np.clip(1 - (d[..., 0] / (r * 0.75)) ** 2, 0, 1) * R.random(900)[i[..., 0]] ** 1.5
    d2, i2, _ = stones(4200, 3)
    grit = np.clip(1 - (d2[..., 0] / 5.0) ** 2, 0, 1) * R.random(4200)[i2[..., 0]] ** 3
    return norm(norm(noise(5, 6, 0.6)) + 0.45 * lumps + 0.4 * grit)


def rock():
    """Broken pieces lying on each other: flat faces, sharp edges, three sizes."""
    out = np.zeros((N, N))
    for n, size, keep in [(60, 1.0, 0.8), (260, 0.62, 0.6), (1300, 0.34, 0.55)]:
        d, i, p = stones(n, 60 / np.sqrt(n) * 3)
        a, b = R.normal(0, 1, n), R.normal(0, 1, n)
        k = i[..., 0]
        dy = (yy - p[k, 0] + N / 2) % N - N / 2
        dx = (xx - p[k, 1] + N / 2) % N - N / 2
        r = 512 / np.sqrt(n)
        face = 0.62 + 0.3 * (R.random(n) - 0.5)[k] + (a[k] * dx + b[k] * dy) / r * 0.3
        edge = np.clip((d[..., 1] - d[..., 0]) / (r * 0.16), 0, 1)
        lie = np.where(R.random(n)[k] < keep, np.clip(face, 0.1, 1) * edge ** 0.7 * size, 0)
        out = np.maximum(out, lie)
    return norm(gaussian_filter(out, 0.5, mode="wrap") + 0.12 * (noise(48, 3) - 0.9), 0.2, 99.8)


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    to = os.path.join(here, "..", "..", "rubble", "real", "ground.webp")
    sheet = np.concatenate([tarmac(), paving(), earth(), rock()], 1)
    Image.fromarray((sheet * 255).round().astype("uint8")).save(to, quality=58, method=6)
    print(to, os.path.getsize(to) // 1024, "KB")
