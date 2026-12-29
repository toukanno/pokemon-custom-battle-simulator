"""Draws the battle backgrounds in client/public/battle, except coastal-arena.

Everything is made up here from noise and simple shapes; no picture is read.
Each scene is painted at 192 x 128 and enlarged five times, so that it has the
same coarse pixels as coastal-arena. Needs numpy and Pillow:

    python3 scripts/draw_arenas.py client/public/battle
"""
import sys
import numpy as np
from PIL import Image

W, H, SCALE = 192, 128, 5
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16


def rgb(text):
    return np.array([int(text[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.uint8)


class Scene:
    def __init__(self, seed):
        self.px = np.zeros((H, W, 3), dtype=np.uint8)
        self.rnd = np.random.default_rng(seed)

    def put(self, x, y, color):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < W and 0 <= y < H:
            self.px[y, x] = rgb(color)

    def rect(self, x, y, w, h, color):
        x0, y0 = max(0, int(x)), max(0, int(y))
        self.px[y0:max(y0, int(y + h)), x0:max(x0, int(x + w))] = rgb(color)

    def noise(self, sx, sy, h=H, w=W):
        """Smooth noise from 0 to 1, stretched by sx and sy."""
        gh, gw = int(h / sy) + 3, int(w / sx) + 3
        grid = self.rnd.random((gh, gw))
        y, x = np.arange(h) / sy, np.arange(w) / sx
        yi, xi = y.astype(int), x.astype(int)
        fy, fx = (y - yi)[:, None], (x - xi)[None, :]
        fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
        a, b = grid[yi][:, xi], grid[yi][:, xi + 1]
        c, d = grid[yi + 1][:, xi], grid[yi + 1][:, xi + 1]
        return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

    def sky(self, colors, bottom, spread=0.35):
        """Bands of colour, with a little dither where two of them meet."""
        table = np.array([rgb(c) for c in colors])
        for y in range(bottom):
            at = y / bottom * (len(colors) - 1)
            row = np.clip(np.floor(at + 0.5 + (BAYER[y % 4][np.arange(W) % 4] - 0.5) * spread), 0, len(colors) - 1).astype(int)
            self.px[y] = table[row]

    def ridge(self, base, height, rough, color, light=None, shade=None, bottom=None):
        """A line of hills. Returns its height at every column."""
        line = np.full(W, float(base))
        for wave, share in ((64, 1), (27, 0.45), (11, 0.2), (5, 0.08 * rough)):
            line -= (self.noise(wave, 1, 1)[0] - 0.35) * height * share
        for x in range(W):
            top = int(line[x])
            self.rect(x, top, 1, (bottom or H) - top, color)
            slope = line[min(W - 1, x + 2)] - line[max(0, x - 2)]
            if light and slope < 0.3:
                self.rect(x, top, 1, 1 + int(self.rnd.random() * 3), light)
            if shade and slope > 0.6:
                self.rect(x, top + 1, 1, 2 + int(self.rnd.random() * 5), shade)
        return line

    def ground(self, top, colors, edge=1.5, stretch=1.0):
        """Flat ground. Patches are wide and thin far away, and grow towards the viewer."""
        table = np.array([rgb(c) for c in colors])
        depth = H - top
        layers = [self.noise(26 * stretch, 2.2), self.noise(15 * stretch, 3.4), self.noise(9 * stretch, 1.3)]
        line = top + np.round((self.noise(9, 1, 1)[0] - 0.5) * edge * 2)
        for y in range(int(top - edge) - 1, H):
            t = max(0, (y - top) / depth)
            value = (layers[0][y] * (1 - t * 0.5) + layers[1][y] * (0.4 + t * 0.6)) / 1.4 + (layers[2][y] - 0.5) * 0.3
            index = np.clip(((value - 0.28) / 0.44 * len(colors) + (BAYER[y % 4][np.arange(W) % 4] - 0.5) * 0.25), 0, len(colors) - 1).astype(int)
            visible = y >= line
            self.px[y][visible] = table[index][visible]
        return line

    def tufts(self, top, count, colors, size=1.0):
        for _ in range(count):
            y = top + (H - top) * self.rnd.random() ** 0.8
            near = (y - top) / (H - top)
            x, wide = self.rnd.random() * W, (3 + near * 9) * size
            for i in np.arange(-wide / 2, wide / 2):
                tall = (1 + near * 3.2) * size * (1 - abs(i) / wide) * (0.5 + self.rnd.random())
                for j in range(int(tall) + 1):
                    self.put(x + i, y - j, colors[1] if j >= tall - 1 else colors[0])

    def rock(self, x, y, w, h, light, base, dark):
        for i in range(int(w)):
            at = (i + 0.5) / w
            tall = h * (1 - abs(at * 2 - 1) ** 2.4) * (0.85 + self.rnd.random() * 0.2)
            for j in range(int(round(tall))):
                self.put(x + i, y - j, light if j > tall * 0.62 and at < 0.7 else dark if at > 0.66 or j < tall * 0.2 else base)

    def pine(self, x, y, h, dark, base, light, snow=None):
        for j in range(int(h)):
            at = j / h
            wide = (1 - at) * h * 0.3 * (0.65 + 0.35 * ((h - j) % max(3, h / 5)) / max(3, h / 5)) + 0.6
            for i in range(-int(round(wide)), int(round(wide)) + 1):
                color = light if i < -wide * 0.35 else dark if i > wide * 0.25 else base
                if snow and ((h - j) % max(3, int(h / 5)) == 0 or j > h - 2) and i < wide * 0.6:
                    color = snow
                self.put(x + i, y - j, color)

    def blob(self, x, y, r, colors, squash=0.8, rough=0.45):
        """A round crown of leaves, light from the upper left."""
        for j in range(-int(r) - 1, int(r) + 2):
            for i in range(-int(r) - 1, int(r) + 2):
                d = np.hypot(i, j / squash) / r + (self.rnd.random() - 0.5) * rough
                if d < 1:
                    lit = (-i * 0.6 - j) / r + (self.rnd.random() - 0.5) * 0.7
                    self.put(x + i, y + j, colors[0] if lit > 0.45 else colors[1] if lit > -0.25 else colors[2])

    def save(self, path):
        big = self.px.repeat(SCALE, 0).repeat(SCALE, 1)
        Image.fromarray(big).save(path, lossless=True, quality=100, method=6)


def snowfield():
    s = Scene(11)
    s.sky(['#141a45', '#1a2352', '#22305f', '#2d4270', '#3d5a83', '#5b7f9e'], 60)
    for _ in range(70):
        s.put(s.rnd.random() * W, s.rnd.random() ** 1.4 * 42, s.rnd.choice(['#cfdcff', '#8fa3d8', '#ffffff']))
    # Northern lights: curtains hanging from two waving lines.
    for start, amp, colors in ((9, 5, ['#8ff5c8', '#4fcfa6', '#2f8f94']), (17, 4, ['#c9a7ff', '#7f7fe0', '#4a5cab'])):
        phase = s.rnd.random() * 6
        for x in range(W):
            y = start + np.sin(x / 23 + phase) * amp + np.sin(x / 9 + phase * 2) * 1.6
            tall = 9 + 6 * np.sin(x / 13 + phase) + s.rnd.random() * 4
            for j in range(int(max(3, tall))):
                fade = j / max(3, tall)
                if BAYER[int(y + j) % 4][x % 4] > fade * 0.95 - 0.1:
                    s.put(x, y + j, colors[min(2, int(fade * 3))])
    s.ridge(50, 24, 1.5, '#5a7199', '#dbe9f7', '#435881', 62)
    s.ridge(57, 11, 1, '#7f9abb', '#eaf4fb', '#647fa5', 66)
    for _ in range(46):
        x = s.rnd.random() * W
        s.pine(x, 63 + s.rnd.random() * 2, 6 + s.rnd.random() * 7, '#1f3850', '#2a4a60', '#3b6175', '#cfe2ef')
    s.ground(62, ['#a9c4dc', '#b9d2e6', '#c9deec', '#d8e8f3', '#e3eef7'])
    for x, y, h in ((6, 78, 36), (17, 74, 22), (186, 76, 34), (175, 71, 18), (29, 70, 13)):
        s.rect(x - 1, y - 1, 2, 3, '#3a3140')
        s.pine(x, y - 1, h, '#1b3248', '#28495d', '#3e6b7d', '#eaf5fb')
    for x, y, w in ((44, 74, 11), (150, 72, 9), (4, 121, 26), (168, 124, 24)):
        s.rock(x, y, w, w * 0.45, '#f1f8fc', '#8297b3', '#5d7394')
    s.tufts(70, 26, ['#87a8c8', '#9dbbd5'], 0.7)
    return s


def desert():
    s = Scene(23)
    s.sky(['#5b3a78', '#8a4683', '#bd5a7c', '#e67a66', '#f59f5c', '#fcc56c', '#ffe08c'], 62)
    for y in range(H):
        for x in range(W):
            if np.hypot(x - 128, y - 47) < 11.5:
                s.px[y, x] = rgb('#fff3b8' if np.hypot(x - 128, y - 47) < 10 else '#ffe08c')
    for x, y, w in ((18, 14, 40), (70, 23, 30), (140, 17, 38), (100, 31, 26), (8, 34, 24)):
        for i in range(w):
            tall = 1 + int(2.4 * np.sin(np.pi * i / w) * s.rnd.random())
            s.rect(x + i, y - tall, 1, tall, '#ffb98a' if y > 20 else '#d9788f')
    s.ridge(58, 9, 1, '#9a4f6d', '#b86271', None, 66)
    # Flat-topped rocks with bands of colour.
    for x, w, top, side in ((8, 34, 34, 1), (50, 15, 45, 1), (88, 20, 48, 1), (150, 36, 38, 1), (182, 14, 47, 1)):
        for i in range(-3, w + 3):
            edge = min(i, w - 1 - i)
            start = top + (0 if edge >= 2 else (2 - edge) * 4 + int(s.rnd.random() * 2))
            for y in range(start, 65):
                band = ((y + int(s.rnd.random() * 1.3)) // 4) % 3
                color = ['#b9563f', '#a4473d', '#c96a48'][band]
                if i > w * 0.62:
                    color = ['#7d3440', '#6d2c3c', '#8a3d43'][band]
                if y < start + 2:
                    color = '#e08a58' if i < w * 0.62 else '#9c4a4a'
                s.put(x + i, y, color)
    s.ground(64, ['#b9673f', '#c47246', '#cf7e4e', '#d88b58', '#df9963'], stretch=1.3)
    for _ in range(26):
        # Cracks in the dry ground.
        x, y = s.rnd.random() * W, 74 + s.rnd.random() * 52
        near = (y - 64) / 64
        for _ in range(int(5 + near * 16)):
            s.put(x, y, '#8f4838')
            x += s.rnd.choice([-1, 1, 1, 1])
            y += s.rnd.choice([0, 0, 0, 1, -1]) * (near > 0.25)
    for x, y, w in ((30, 72, 9), (160, 70, 8), (0, 118, 24), (170, 122, 26), (112, 68, 6)):
        s.rock(x, y, w, w * 0.6, '#eda673', '#b4623f', '#7a3a3a')
    s.tufts(68, 20, ['#8d6b3a', '#c49a4e'], 0.8)
    for x, y, r in ((12, 76, 6), (183, 78, 7), (145, 71, 3)):
        for _ in range(int(r * 9)):
            a, d = s.rnd.random() * np.pi, r * (0.3 + 0.7 * s.rnd.random())
            s.put(x + np.cos(a) * d, y - np.sin(a) * d * 0.9, s.rnd.choice(['#7c5a34', '#a98343', '#5f4530']))
    return s


def cavern():
    s = Scene(37)
    s.sky(['#0d0b20', '#141230', '#1b1a40', '#23254e', '#2a3259'], 66, 0.8)
    wall = s.noise(9, 7)
    for y in range(66):
        for x in range(W):
            if wall[y, x] > 0.62:
                s.put(x, y, '#1f2046')
            elif wall[y, x] < 0.28:
                s.put(x, y, '#100e28')
    # An opening far behind, with a lake that takes its light.
    for y in range(26, 66):
        for x in range(W):
            d = np.hypot((x - 104) / 58, (y - 62) / 32) + (s.rnd.random() - 0.5) * 0.06
            if d < 1:
                s.put(x, y, '#5fd6d8' if d < 0.3 else '#3fa9bd' if d < 0.52 else '#2f7fa3' if d < 0.74 else '#275f88')
    s.rect(0, 0, W, 3, '#0a0819')
    for _ in range(34):
        x, tall, wide = s.rnd.random() * W, 7 + s.rnd.random() ** 2 * 24, 2 + s.rnd.random() * 3.4
        for j in range(int(tall)):
            half = wide * (1 - j / tall)
            for i in range(-int(half), int(half) + 1):
                s.put(x + i, j, '#2e2c5c' if i < 0 else '#0f0d24')
    s.rect(0, 58, W, 8, '#2f7fa3')
    for _ in range(70):
        x, y = s.rnd.random() * W, 58 + s.rnd.random() * 7
        s.rect(x, y, 2 + s.rnd.random() * 9, 1, s.rnd.choice(['#5fd6d8', '#3fa9bd', '#275f88', '#9ff2e6']))
    s.ground(65, ['#33345f', '#3b3d6c', '#434778', '#4b5183', '#545b8c'], 2)

    def crystal(x, y, h, lean, colors):
        wide = h * 0.24
        for j in range(int(h)):
            half = wide * min(1, (1 - j / h) * 3)
            for i in range(-int(round(half)), int(round(half)) + 1):
                s.put(x + i + lean * j, y - j, colors[0] if i < -half * 0.3 else colors[1] if i < half * 0.4 else colors[2])

    def cluster(x, y, size, colors):
        for lean, share in ((-0.5, 0.6), (0.5, 0.7), (-0.2, 0.85), (0.22, 0.55), (0.02, 1)):
            crystal(x + lean * size * 0.35, y, size * share, lean, colors)
        for _ in range(int(size)):
            s.put(x + (s.rnd.random() - 0.5) * size * 2.4, y + s.rnd.random() * size * 0.22, colors[2])
    violet, aqua, rose = ['#f1d9ff', '#b88af0', '#7146b8'], ['#dcfffa', '#6fe0e6', '#2f8fb4'], ['#ffdcec', '#f08ac0', '#a8458c']
    for x, y, size, colors in ((12, 78, 25, violet), (33, 71, 12, aqua), (180, 77, 28, aqua), (158, 70, 11, rose), (70, 67, 7, violet), (128, 67, 6, aqua), (3, 124, 22, rose), (188, 126, 24, violet)):
        cluster(x, y, size, colors)
    for x, y, w in ((48, 73, 9), (140, 72, 8), (22, 124, 14), (160, 126, 15)):
        s.rock(x, y, w, w * 0.5, '#6f78ad', '#454a80', '#26264c')
    for _ in range(46):
        s.put(s.rnd.random() * W, 8 + s.rnd.random() * 60, s.rnd.choice(['#8ff0e8', '#d7b4ff', '#4f8fb4']))
    return s


def blossom():
    s = Scene(41)
    s.sky(['#8fc7ee', '#a5d4f2', '#bfe1f4', '#d8ecf2', '#f3efe6', '#fbe6e0'], 60)
    for x, y, w in ((26, 12, 34), (92, 20, 42), (150, 10, 28), (60, 30, 26)):
        for i in range(w):
            tall = 1 + int(4 * np.sin(np.pi * i / w) * (0.4 + s.rnd.random() * 0.6))
            s.rect(x + i, y - tall, 1, tall, '#ffffff')
            s.put(x + i, y, '#e4eef5')
    s.ridge(52, 14, 0.6, '#9db7cf', '#b2c8da', None, 64)
    s.ridge(57, 9, 0.8, '#86b093', '#9cc3a0', '#729c84', 66)
    pink = ['#ffe9f2', '#f8bcd4', '#dd8bb0']
    for _ in range(34):
        x = s.rnd.random() * W
        s.blob(x, 58 + s.rnd.random() * 3, 3 + s.rnd.random() * 4, ['#fbd6e4', '#eeacc8', '#cf87aa'])
    s.ground(62, ['#7cb069', '#86b970', '#91c277', '#9dca7f', '#a8d188'])
    # A river winds across, with a low red bridge far away.
    for y in range(63, 73):
        left = 60 + (y - 63) * 3 + np.sin(y / 2) * 2
        for x in range(W):
            if x > left:
                s.put(x, y, '#8fd0e8' if (x + y * 7) % 23 > 5 else '#d4f0f7')
            elif x > left - 2:
                s.put(x, y, '#e9dcb8')
    for x in range(W):
        if x > 88 + np.sin(x / 11) * 2:
            s.rect(x, 73, 1, 1, '#5b8f5a')
    for i in range(34):
        y = 66 - np.sin(np.pi * i / 33) * 6
        s.rect(118 + i, y, 1, 2, '#c4473f')
        s.put(118 + i, y - 3, '#e2685a')
        if i % 5 == 0:
            s.rect(118 + i, y - 3, 1, 4, '#a5352f')
    for x, y, r, trunk in ((9, 80, 17, 30), (184, 82, 19, 32), (34, 72, 9, 14), (166, 71, 8, 12)):
        for j in range(trunk):
            wide = 1 + r * 0.09 * (1 + 0.7 * (j < 3))
            for i in range(-int(wide), int(wide) + 1):
                s.put(x + i + np.sin(j / 5) * 1.2, y - j, '#8a5f55' if i < 0 else '#5f3d3d')
        for dx, dy, share in ((-0.7, 0.05, 0.62), (0.75, 0.1, 0.6), (-0.25, -0.35, 0.75), (0.35, -0.3, 0.7), (0, 0.1, 0.7)):
            s.blob(x + dx * r, y - trunk + dy * r, r * share, pink)
    s.tufts(76, 40, ['#5c9658', '#77ad66'], 0.8)
    for _ in range(150):
        y = 76 + s.rnd.random() ** 0.8 * 52
        s.rect(s.rnd.random() * W, y, 1 + (y > 104), 1, s.rnd.choice(['#ffd9e8', '#f8bcd4', '#ffffff']))
    for _ in range(34):
        s.put(s.rnd.random() * W, 14 + s.rnd.random() * 60, '#ffd3e4')
    return s


def rooftop():
    s = Scene(59)
    s.sky(['#0c1030', '#141a42', '#212453', '#372f66', '#573c75', '#7d4b7d', '#a85f7e'], 66)
    for _ in range(40):
        s.put(s.rnd.random() * W, s.rnd.random() ** 1.3 * 34, s.rnd.choice(['#e8ecff', '#8c98d6']))
    for y in range(H):
        for x in range(W):
            d = np.hypot(x - 40, y - 15)
            if d < 7:
                s.px[y, x] = rgb('#fff4cf' if (x * 3 + y * 5) % 17 > 2 else '#ecdca8')
    # Two rows of buildings with lit windows.
    for low, high, body, side, lights, step in ((30, 52, '#2a2b5c', '#23244f', ['#c98a6a', '#8f6f8c'], 1), (18, 46, '#171a40', '#101331', ['#ffd77a', '#ffb25c', '#8fe3f0', '#f3efff'], 1)):
        x = -3
        while x < W:
            w = int(8 + s.rnd.random() * 15)
            top = int(low + s.rnd.random() ** 0.7 * (high - low)) + (0 if abs(x - 96) > 34 else 9)
            s.rect(x, top, w, 70 - top, body)
            s.rect(x + w * 0.7, top, w * 0.3 + 1, 70 - top, side)
            for wy in range(top + 2, 66, 3):
                for wx in range(int(x) + 1, int(x + w) - 1, 2):
                    if s.rnd.random() < 0.36:
                        s.put(wx, wy, s.rnd.choice(lights))
            if s.rnd.random() < 0.4:
                s.rect(x + w // 2, top - 5, 1, 5, side)
                s.put(x + w // 2, top - 6, '#ff6a6a')
            x += w + int(s.rnd.random() * 2)
    # The roof: tiles in perspective, a railing, and a painted ring to fight in.
    top = 66
    s.ground(top, ['#4a4f72', '#535a7e', '#5b6388', '#636c92'], 0, 1.6)
    for k in range(1, 9):
        y = top + (H - top) * (k / 9) ** 1.7
        s.rect(0, y, W, 1, '#434869')
    for k in range(-14, 15):
        for y in range(top, H):
            t = (y - top) / (H - top)
            s.put(96 + k * (9 + 26 * t), y, '#434869')
    for a in np.linspace(0, 2 * np.pi, 900):
        for r, color in ((1, '#f0c25e'), (0.965, '#c4954a')):
            s.put(96 + np.cos(a) * 78 * r, 97 + np.sin(a) * 23 * r, color)
    s.rect(0, 56, W, 1, '#aab4d8')
    s.rect(0, 61, W, 1, '#7680aa')
    for x in range(2, W, 12):
        s.rect(x, 56, 1, 11, '#8e98c2')
    s.rect(0, 66, W, 1, '#2f3354')
    for x, y, w, h in ((3, 80, 24, 17), (170, 78, 20, 13)):
        s.rect(x, y - h, w, h, '#7a84ab')
        s.rect(x + w * 0.7, y - h, w * 0.3, h, '#565f87')
        s.rect(x, y - h, w, 1, '#a9b3d6')
        for j in range(3, h - 2, 2):
            s.rect(x + 2, y - h + j, w * 0.6, 1, '#4a5279')
    for x in (30, 163):
        s.rect(x, 50, 1, 22, '#5d668f')
        s.rect(x - 1, 48, 3, 3, '#fff3c0')
        for y, wide in ((70, 5), (71, 8), (72, 9), (73, 8), (74, 5)):
            s.rect(x - wide, y, wide * 2 + 1, 1, '#7d7f94')
        s.rect(x, 66, 1, 6, '#5d668f')
    return s


SCENES = {'snow-arena': snowfield, 'desert-arena': desert, 'cavern-arena': cavern, 'blossom-arena': blossom, 'rooftop-arena': rooftop}

if __name__ == '__main__':
    for name, draw in SCENES.items():
        draw().save(f'{sys.argv[1]}/{name}.webp')
