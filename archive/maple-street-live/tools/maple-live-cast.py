#!/usr/bin/env python3
"""Authoring step for Maple Street Live.

Cuts every animated actor out of the approved drawing using the generated
plates in concepts/maple-live: an empty street, a second pose, an x-ray with foreground
roofs removed, the same x-ray without its vehicles, and a green silhouette
matte of the people in each pose and a street without the hatchback. Writes one
4K sprite atlas, concepts/maple-live/atlas.png, and its frame table,
scenes/maple-street-live/atlas.json. The Node build reads both, so building
the scene never needs Python.

Each plate is upscaled the way the 4K master was made, then aligned and color
matched to the master locally around each actor, because a regenerated plate
shifts by a pixel or two and drifts slightly in color.

  python3 tools/maple-live-cast.py            write the atlas
  python3 tools/maple-live-cast.py --debug d  also write review crops to d/
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
W4, H4 = 3840, 2160
DEBUG = Path(sys.argv[sys.argv.index('--debug') + 1]) if '--debug' in sys.argv else None

pack = json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e',
     "const {pack}=await import('./scenes/maple-street-live/pack.js');"
     "console.log(JSON.stringify({size:pack.size,cast:pack.cast,occluders:pack.occluders,plates:pack.plates,"
     "windows:pack.windows,source:pack.source,atlas:pack.atlas}))"], cwd=ROOT))
w, h = pack['size']
SX, SY = W4 / w, H4 / h


def load(path):
    return np.asarray(Image.open(ROOT / path).convert('RGB')).astype(np.float32)


def upscale(img):
    """Match the 4K master: Lanczos resample with light unsharp masking."""
    im = Image.fromarray(img.astype(np.uint8)).resize((W4, H4), Image.LANCZOS)
    return np.asarray(im.filter(ImageFilter.UnsharpMask(radius=.8, percent=40, threshold=0))).astype(np.float32)


O = load('concepts/maple-street.png')
O4 = load(pack['source'])
plates = {k: load(v) for k, v in pack['plates'].items()}
plates4 = {k: upscale(v) for k, v in plates.items()}


def box_blur(a, r):
    if r <= 0:
        return a
    out = a.astype(np.float32)
    for axis in (0, 1):
        p = np.pad(out, [(r + 1, r) if i == axis else (0, 0) for i in range(out.ndim)], mode='edge')
        c = np.cumsum(p, axis=axis)
        hi = np.take(c, np.arange(2 * r + 1, c.shape[axis]), axis=axis)
        lo = np.take(c, np.arange(0, c.shape[axis] - 2 * r - 1), axis=axis)
        out = (hi - lo) / (2 * r + 1)
    return out


def dilate(m, n=1):
    for _ in range(n):
        p = np.pad(m, 1)
        m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return m


def grow(seed, allowed):
    """Flood seed through allowed (4-connected)."""
    m = seed & allowed
    while True:
        n = dilate(m) & allowed
        if n.sum() == m.sum():
            return m
        m = n


def fill_holes(m):
    border = np.zeros_like(m)
    border[0], border[-1], border[:, 0], border[:, -1] = ~m[0], ~m[-1], ~m[:, 0], ~m[:, -1]
    return ~grow(border, ~m)


def largest(m):
    """Keep the biggest 4-connected component."""
    rest, best = m.copy(), np.zeros_like(m)
    while rest.any():
        y, x = np.argwhere(rest)[0]
        seed = np.zeros_like(m)
        seed[y, x] = True
        comp = grow(seed, rest)
        if comp.sum() > best.sum():
            best = comp
        rest &= ~comp
    return best


def rect4(box, margin=0):
    x0, y0, x1, y1 = box
    return (max(0, int(np.floor((x0 - margin) * SX))), max(0, int(np.floor((y0 - margin) * SY))),
            min(W4, int(np.ceil((x1 + margin) * SX))), min(H4, int(np.ceil((y1 + margin) * SY))))


def fit(plate, R, ignore=None, search=6):
    """Align a 4K plate to the master inside rectangle R and match its color.
    Returns the corrected plate pixels for R."""
    L, T, Rr, B = R
    ref = O4[T:B, L:Rr]
    best = None
    for dy in range(-search, search + 1):
        for dx in range(-search, search + 1):
            t, b, l, r = T + dy, B + dy, L + dx, Rr + dx
            if t < 0 or l < 0 or b > H4 or r > W4:
                continue
            d = np.abs(plate[t:b, l:r] - ref).mean(2)
            score = np.median(d if ignore is None else d[~ignore])
            if best is None or score < best[0]:
                best = (score, dx, dy)
    _, dx, dy = best
    p = plate[T + dy:B + dy, L + dx:Rr + dx].copy()
    d = np.abs(p - ref).max(2)
    bg = d < 28
    if ignore is not None:
        bg &= ~ignore
    if bg.sum() > 200:
        for c in range(3):
            x, y = p[..., c][bg], ref[..., c][bg]
            a = np.clip(np.cov(x, y)[0, 1] / max(np.var(x), 1e-3), .85, 1.15)
            p[..., c] = np.clip(a * p[..., c] + (y.mean() - a * x.mean()), 0, 255)
    return p


def cutout(a, b, lo=40, hi=90, single=True):
    """Pixels where a differs from b: hysteresis, holes filled."""
    d = box_blur(np.abs(a - b).max(2), 2)
    m = grow(d > hi, d > lo)
    if single and m.any():
        m = largest(m)
    return fill_holes(m)


def feather(m, grow_px=2, soft=2):
    if grow_px:
        m = dilate(m, grow_px)
    return np.clip(box_blur(box_blur(m.astype(np.float32), soft), soft), 0, 1)


# Silhouettes from the green matte plates.
def green(name):
    p = plates4[name]
    return (p[..., 1] - np.maximum(p[..., 0], p[..., 2]) - 50) / 90 > .55


def people(name, R, inner):
    m = MATTE[name][R[1]:R[3], R[0]:R[2]] & inner
    # Keep the figure and anything sizable it leads; drop slivers of others.
    out, rest, biggest = np.zeros_like(m), m.copy(), largest(m).sum()
    while rest.any():
        y, x = np.argwhere(rest)[0]
        seed = np.zeros_like(m)
        seed[y, x] = True
        comp = grow(seed, rest)
        rest &= ~comp
        if comp.sum() >= .06 * biggest:
            out |= comp
    return out


def grounded(rgb, alpha, R):
    """Put a soft contact shadow under a figure's feet."""
    ys, xs = np.nonzero(alpha > .5)
    low = ys > ys.max() - 9 * SY
    cx, cy = (xs[low].min() + xs[low].max()) / 2, ys.max() - 2.2 * SY
    rx, ry = (xs[low].max() - xs[low].min()) / 2 + 2 * SX, 3.4 * SY
    Y, X = np.mgrid[0:alpha.shape[0], 0:alpha.shape[1]]
    sh = .38 * np.clip(1.25 - np.sqrt(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2), 0, 1) ** .8
    a = alpha + sh * (1 - alpha)
    ink = np.array([38., 28., 34.])
    return (rgb * alpha[..., None] + ink * (sh * (1 - alpha))[..., None]) / np.maximum(a, 1e-6)[..., None], a


# Rasterize polygons at 4K.
def poly_mask(points, R):
    L, T, Rr, B = R
    im = Image.new('L', (Rr - L, B - T), 0)
    ImageDraw.Draw(im).polygon([(x * SX - L, y * SY - T) for x, y in points], fill=255)
    return np.asarray(im) > 127


MATTE = {k: green(k) for k in ('matteA', 'matteB')}
frames, sprites = {}, []
home = np.zeros((H4, W4), bool)          # traveler pixels at their painted spot
under = []                                # clean plate patches for the live base


def add(key, rgb, alpha, R):
    L, T, Rr, B = R
    ys, xs = np.nonzero(alpha > .004)
    if not len(ys):
        raise SystemExit(key + ': empty frame')
    t, b, l, r = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.dstack([rgb[t:b, l:r], alpha[t:b, l:r] * 255]).astype(np.uint8)
    sprites.append((key, rgba, [int(L + l), int(T + t)]))


def wins(R):
    m = np.zeros((R[3] - R[1], R[2] - R[0]), bool)
    for x0, y0, x1, y1 in pack['windows']:
        a = rect4([x0, y0, x1, y1])
        l, t, r, b = max(a[0], R[0]), max(a[1], R[1]), min(a[2], R[2]), min(a[3], R[3])
        if l < r and t < b:
            m[t - R[1]:b - R[1], l - R[0]:r - R[0]] = True
    return m


report = []
# Travelers first so poses never repaint a person who walks away.
for actor in [a for a in pack['cast'] if a['kind'] in ('drive', 'walk')]:
    k = actor['id']
    R = rect4(actor['box'], 4)
    inner = np.zeros((R[3] - R[1], R[2] - R[0]), bool)
    b0 = rect4(actor['box'])
    inner[b0[1] - R[1]:b0[3] - R[1], b0[0] - R[0]:b0[2] - R[0]] = True
    ref = O4[R[1]:R[3], R[0]:R[2]]
    street = plates4[actor.get('street', 'clean')]
    before = home[R[1]:R[3], R[0]:R[2]].copy()
    clean = fit(street, R)
    seen = cutout(ref, clean) & inner
    clean = fit(street, R, ignore=dilate(seen, 6))
    seen = cutout(ref, clean) & inner
    cover = seen
    if actor.get('hull'):
        shape = poly_mask(actor['hull'], R)
        # The sprite follows the outline; the street patch also takes the
        # shadow around it, but never a bystander.
        cover = cutout(ref, clean, lo=24, hi=60, single=False) & dilate(shape, 16)
        cover &= ~dilate(MATTE['matteA'][R[1]:R[3], R[0]:R[2]], 3)
        inner &= shape
        seen &= inner
        cover |= seen
    home[R[1]:R[3], R[0]:R[2]] |= seen
    rgb, body = ref, seen
    if actor.get('xray'):
        xray = fit(plates4['xray'], R, ignore=dilate(seen, 6))
        xclean = fit(plates4['xclean'], R, ignore=dilate(seen, 6))
        whole = cutout(xray, xclean) & inner
        body = fill_holes(whole | seen)
        # Where the drawing differs strongly from the x-ray, a roof or lamp is
        # in front of the vehicle: take those pixels from the x-ray.
        hidden = dilate(cutout(ref, xray, single=False), 1) & body
        rgb = np.where(hidden[..., None], xray, ref)
    alpha = feather(largest(body), 1, 1)
    figure = MATTE['matteA'][R[1]:R[3], R[0]:R[2]] & inner
    if figure.sum() > .1 * inner.sum():
        figure = people('matteA', R, inner)
        if actor.get('fill'):
            figure |= poly_mask(actor['fill'], R)
        seen = seen | dilate(figure, 2)
        cover = cover | seen
        home[R[1]:R[3], R[0]:R[2]] |= seen
        alpha = feather(figure, 0, 1)
        rgb, shown = grounded(rgb, alpha, R)
        alpha0, alpha = alpha, shown
    elif actor.get('hull'):
        # A soft shadow on the road, cast a little below the vehicle.
        drop = np.roll(alpha > .5, (int(3.5 * SY), int(1.5 * SX)), (0, 1))
        sh = .55 * box_blur(box_blur(drop.astype(np.float32), 4), 4) * (1 - alpha)
        shown = alpha + sh
        rgb = (rgb * alpha[..., None] + np.array([30., 24., 32.]) * sh[..., None]) / np.maximum(shown, 1e-6)[..., None]
        alpha = shown
    add(k + ':a', rgb, alpha, R)
    # A plate that keeps its neighbors must not paint them back.
    patch = feather(cover, 4, 2) * (~dilate(before, 4) if actor.get('street') else 1)
    under.append((k, clean, patch, R))
    if actor.get('stride') and (actor.get('waist') or actor.get('every')):
        pose = fit(plates4['pose'], R, ignore=dilate(seen, 6))
        step = feather(people('matteB', R, inner), 0, 1)
        if actor.get('waist'):
            # Only the legs (and a dog) change between strides. Keeping the
            # painted upper body stops faces and bags from flickering.
            ys = np.arange(R[1], R[3])[:, None] / SY
            t = np.clip((ys - actor['waist']) / 2 + .5, 0, 1)
            mixed = alpha0 * (1 - t) + step * t
            pose = (ref * (alpha0 * (1 - t))[..., None] + pose * (step * t)[..., None]) / np.maximum(mixed, 1e-6)[..., None]
            step = mixed
        pose, step = grounded(pose, step, R)
        add(k + ':b', pose, step, R)
    report.append((k, int(seen.sum()), int(body.sum())))

home_d = dilate(home, 4)
for actor in [a for a in pack['cast'] if a['kind'] == 'still']:
    R = rect4(actor['box'], 4)
    ref = O4[R[1]:R[3], R[0]:R[2]]
    m = (MATTE['matteA'][R[1]:R[3], R[0]:R[2]] if not actor.get('hull') else cutout(ref, fit(plates4['clean'], R), single=False)) & poly_mask(
        actor.get('hull') or [(x, y) for x, y in zip(np.array(actor['box'])[[0, 2, 2, 0]], np.array(actor['box'])[[1, 1, 3, 3]])], R)
    add(actor['id'] + ':a', ref, feather(m, 1, 1), R)

for actor in [a for a in pack['cast'] if a['kind'] == 'pose']:
    k = actor['id']
    R = rect4(actor['box'], 4)
    inner = np.zeros((R[3] - R[1], R[2] - R[0]), bool)
    b0 = rect4(actor['box'])
    inner[b0[1] - R[1]:b0[3] - R[1], b0[0] - R[0]:b0[2] - R[0]] = True
    ref = O4[R[1]:R[3], R[0]:R[2]]
    keep = ~home_d[R[1]:R[3], R[0]:R[2]]
    soft = np.clip(box_blur(box_blur(inner.astype(np.float32), 4), 4) * 2 - 1, 0, 1)
    figures = (MATTE['matteA'] | MATTE['matteB'])[R[1]:R[3], R[0]:R[2]]
    keep = keep & (~wins(R) | figures)
    pose = fit(plates4['pose'], R)
    moved = cutout(ref, pose, lo=34, hi=70, single=False) & inner
    pose = fit(plates4['pose'], R, ignore=dilate(moved, 6))
    moved = cutout(ref, pose, lo=34, hi=70, single=False) & inner
    if not actor.get('loose'):
        # Repaint only the silhouettes: the second pose where the figure is
        # now, the empty street where it no longer is.
        a0, b0 = (MATTE[n][R[1]:R[3], R[0]:R[2]] & inner for n in ('matteA', 'matteB'))
        clean = fit(plates4['clean'], R, ignore=dilate(a0 | b0 | moved, 4))
        if min(a0.sum(), b0.sum()) < .08 * inner.sum():
            # Not in the matte: whoever the empty street does not have.
            a0, b0 = cutout(ref, clean, single=False) & inner, cutout(pose, clean, single=False) & inner
            print('  no matte:', k)
        moved = dilate(a0 | b0, 3) & inner
        t = feather(b0, 2, 1)[..., None]
        pose = pose * t + clean * (1 - t)
    alpha = feather(moved, 1 if not actor.get('loose') else 2, 2) * soft * keep
    add(k + ':b', pose, alpha, R)
    # The painted pose as a sprite too, so a walker passing behind is covered.
    clean = fit(plates4['clean'], R, ignore=dilate(moved, 6))
    body = (cutout(ref, clean, single=False) | moved) & inner
    add(k + ':a', ref, feather(body, 1, 1) * keep, R)
    report.append((k, int(moved.sum()), 0))


def lab(a):
    a = a / 255
    a = np.where(a > .04045, ((a + .055) / 1.055) ** 2.4, a / 12.92)
    M = np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]])
    xyz = a @ M.T / np.array([.9505, 1, 1.089])
    f = np.where(xyz > .008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


# Occluders are alpha masks. A runtime copy of the composed street through the
# mask is drawn over any actor listed in `over`.
for occ in pack['occluders']:
    pts = occ['solid'] + occ.get('edge', [])
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    R = rect4([min(xs), min(ys), max(xs), max(ys)], 2)
    m = poly_mask(occ['solid'], R)
    if occ.get('edge'):
        # Classify the empty street so cars and people never count as building.
        street4 = plates4['clean']
        ref = street4[R[1]:R[3], R[0]:R[2]]
        samples = np.concatenate([lab(street4[slice(*rect4(r)[1::2]), slice(*rect4(r)[0::2])]).reshape(-1, 3)
                                  for r in occ['road']])
        med = np.median(samples, 0)
        mad = np.median(np.abs(samples - med), 0) * 1.4826 + 1
        z = np.sqrt((((lab(box_blur(ref, 1)) - med) / mad) ** 2).sum(-1))
        band = poly_mask(occ['edge'], R) & ~m
        road = z < 3.2
        # Street pixels reachable from outside the building stay visible.
        outside = ~poly_mask(occ['edge'], R)
        street = grow(dilate(outside) & road, (road & band) | outside) & band
        # Keep only building pixels attached to the solid part, which drops
        # lane markings and leaves lying on the street.
        part = band & ~street
        part = dilate(~dilate(~part, 1), 1) if part.any() else part
        m |= grow(dilate(m) & part, part)
    add('occ:' + occ['id'], O4[R[1]:R[3], R[0]:R[2]], np.clip(box_blur(m.astype(np.float32), 1), 0, 1), R)

# Under patches: clean street behind each traveler, baked into the live base.
for k, clean, alpha, R in under:
    add(k + ':under', clean, alpha, R)

# Shelf-pack the frames into one atlas.
sprites.sort(key=lambda s: -s[1].shape[0])
width, x, y, row, placed = 4096, 0, 0, 0, []
for key, rgba, at in sprites:
    hh, ww = rgba.shape[:2]
    if x + ww > width:
        x, y, row = 0, y + row + 2, 0
    placed.append((key, rgba, at, x, y))
    x, row = x + ww + 2, max(row, hh)
height = y + row
atlas = np.zeros((height, width, 4), np.uint8)
for key, rgba, at, x, y in placed:
    hh, ww = rgba.shape[:2]
    atlas[y:y + hh, x:x + ww] = rgba
    frames[key] = {'x': x, 'y': y, 'w': ww, 'h': hh, 'at': at}
Image.fromarray(atlas).save(ROOT / pack['atlas'], optimize=True)
(ROOT / 'scenes/maple-street-live/atlas.json').write_text(json.dumps(dict(sorted(frames.items()))) + '\n')
print(f'{len(frames)} frames, atlas {width} x {height}')
for k, a, b in report:
    print(f'  {k:12s} {a:7d} {b:7d}')

if DEBUG:
    DEBUG.mkdir(parents=True, exist_ok=True)
    for key, rgba, at, x, y in placed:
        hh, ww = rgba.shape[:2]
        bg = np.zeros((hh, ww, 3)) + [255, 0, 255]
        a = rgba[..., 3:4] / 255
        img = rgba[..., :3] * a + bg * (1 - a)
        Image.fromarray(img.astype(np.uint8)).save(DEBUG / (key.replace(':', '-') + '.png'))
