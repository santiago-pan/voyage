"""Generate the cover for Until the Sun Touches the Sea: a sun meeting a sea of starlight."""
from PIL import Image
import numpy as np

rng = np.random.default_rng(606)
h, w = 680, 1200
y, x = np.mgrid[:h, :w] / h            # y 0 at the top, 1 at the bottom; x 0 to 1.76

def rgb(v, c): return v[..., None] * np.array(c, dtype=float)

def cloud(wx, wy, octaves=7):
    out = 0
    for i in range(octaves):
        layer = Image.fromarray(rng.normal(size=(wy, wx)).astype('f')).resize((w, h), Image.Resampling.BICUBIC)
        out = out + np.asarray(layer) * .6 ** i
        wx, wy = wx * 2, wy * 2
    return out

def star(im, x0, y0, r, c, k=1):
    u, v = x - x0, y - y0
    d = np.hypot(u, v)
    im += rgb((np.exp(-d / r) * .44 + np.exp(-d / r * 6) * 1.5 + np.exp(-d / r * 20) * 1.6) * k, c)
    im += rgb((np.exp(-(abs(u) * .6 + abs(v) * 33) / r) * .46 + np.exp(-(abs(v) + abs(u) * 25) / r) * .42) * k, c)

sx, horizon, sr = 1.02, .6, .145        # the sun's centre sits a little below the horizon
sky, sea = y < horizon, y >= horizon

# Night above, warming towards the horizon, with coral clouds caught by the low sun.
im = np.zeros((h, w, 3)) + [5, 6, 20]
im += rgb(np.clip(.4 + cloud(7, 5) * .22, 0, 1), [16, 22, 58])
glow = np.exp(-np.hypot((x - sx) * .55, (y - horizon) * 1.6) * 3.2)
im += rgb(glow * .7, [255, 112, 72]) * sky[..., None]
im += rgb(np.exp(-abs(y - horizon) * 9) * np.exp(-abs(x - sx) * 1.1), [255, 150, 90]) * sky[..., None]
a, b = cloud(6, 4), cloud(28, 12)
band = np.exp(-abs(y - .4 + .07 * (x - sx) + .05 * a) * 15) * np.clip(.6 + .3 * a + .25 * b, 0, 2)
im += rgb(band * (.3 + glow * .8), [255, 125, 107]) * sky[..., None]
band2 = np.exp(-abs(y - .23 - .05 * (x - sx) + .04 * b) * 22) * np.clip(.5 + .3 * b, 0, 2)
im += rgb(band2 * (.2 + glow), [255, 191, 115]) * sky[..., None]
k = rng.random((h, w))
im += rgb(k ** 420 * rng.random((h, w)) * 210 * np.clip(1 - glow * 2.2, 0, 1), [.84, .9, 1]) * sky[..., None]
for i in range(60):
    xx, yy = rng.uniform(0, 1.76), rng.uniform(.02, horizon - .08)
    if abs(xx - sx) > .3: star(im, xx, yy, rng.uniform(.002, .009), [178, 210, 255])

# The sun: a bright disc cut by the horizon, a soft corona and a thin hot rim.
d = np.hypot(x - sx, y - horizon - .03)
disc = (d < sr) & sky
im[disc] = (rgb(1 - .35 * (d / sr) ** 3, [255, 214, 150]) + rgb((d / sr) ** 6, [255, 120, 60]))[disc]
im += rgb(np.exp(-abs(d - sr) * 90) * .5, [255, 240, 205]) * sky[..., None]
im += rgb(np.exp(-np.maximum(0, d - sr) * 14) * .4, [255, 150, 90]) * sky[..., None]

# The sea: dark teal water made of starlight, with the sun's path broken into glitter.
depth = np.maximum(y - horizon, 0)
im[sea] = (rgb(np.exp(-depth * 5), [24, 54, 74]) + [3, 6, 16])[sea]
ripple = cloud(10, 160, 5)
path = np.exp(-abs(x - sx) / (.03 + .5 * depth)) * np.exp(-depth * 1.5)
glitter = np.clip(ripple * 1.3 + .2, 0, None) ** 2.5
im += rgb(path * glitter * .95, [255, 172, 98]) * sea[..., None]
im += rgb(path * .32, [255, 120, 80]) * sea[..., None]
sparkle = (rng.random((h, w)) ** 260) * sea * np.clip(.2 + path * 2, 0, 1.6)
im += rgb(sparkle * 255, [1, .82, .58])
far = rng.random((h, w)) ** 380 * sea * np.exp(-depth * 3) * (1 - np.clip(path * 3, 0, 1))
im += rgb(far * 220, [.4, .86, .88])
for i in range(40):                     # starlight floating on the water, teal and gold
    xx, yy = rng.uniform(0, 1.76), horizon + .02 + rng.uniform(0, .38) ** 1.3
    star(im, xx, yy, .004 * rng.random() + .001, [88, 205, 210] if i % 3 else [255, 190, 115], .8)
im += rgb(np.exp(-abs(y - horizon) * 160) * (.35 + 1.2 * np.exp(-abs(x - sx) * 2.4)), [255, 205, 150])

# A crescent planet high over the water, catching the last light.
px, py, pr = .44, .2, .045
pd = np.hypot(x - px, y - py)
lit = np.clip(((x - px) * .9 + (y - py) * .3) / pr + .35, 0, 1) ** 1.6
im[pd < pr] = (rgb(lit, [255, 196, 150]) * .9 + [8, 10, 22])[pd < pr]
im += rgb(np.exp(-abs(pd - pr) * 220) * lit * .6, [255, 210, 170])

im += rng.normal(0, 1.8, (h, w, 1))
Image.fromarray(np.uint8(np.clip(im, 0, 255))).save('public/art/until-the-sun-touches-the-sea.webp', quality=94)
