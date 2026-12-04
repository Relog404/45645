#!/usr/bin/env python3
"""Generate every texture and sound the Godot build needs, straight into godot/assets/.

Pure stdlib (zlib/struct/wave/math) — no PIL, no numpy. Deterministic seeds so re-running
produces byte-identical files (keeps git diffs clean).

Run:  python3 tools/gen_assets.py
"""
import math
import os
import random
import struct
import wave
import zlib

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "godot", "assets")
TEX = os.path.join(ROOT, "textures")
AUD = os.path.join(ROOT, "audio")
SR = 44100


# ----------------------------------------------------------------------------- PNG writer
def write_png(path, w, h, rgba):
    """rgba: flat bytearray of w*h*4."""
    raw = bytearray()
    stride = w * 4
    for y in range(h):
        raw.append(0)                      # filter type 0
        raw.extend(rgba[y * stride:(y + 1) * stride])

    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)
    print("  tex", os.path.relpath(path, ROOT), f"{w}x{h}")


def buf(w, h):
    return bytearray(w * h * 4)


def put(b, w, x, y, r, g, bl, a=255):
    if 0 <= x < w and 0 <= y < (len(b) // (w * 4)):
        i = (y * w + x) * 4
        b[i] = max(0, min(255, int(r)))
        b[i + 1] = max(0, min(255, int(g)))
        b[i + 2] = max(0, min(255, int(bl)))
        b[i + 3] = max(0, min(255, int(a)))


def value_noise(w, h, seed, octaves=4, base=8):
    """Tileable-ish fractal value noise in 0..1."""
    rnd = random.Random(seed)
    n = base
    grids = []
    for o in range(octaves):
        grids.append([rnd.random() for _ in range(n * n)])
        n *= 2
    field = [0.0] * (w * h)
    amp = 1.0
    total = 0.0
    n = base
    for g in grids:
        step = w / n
        for y in range(h):
            fy = y / step
            y0 = int(fy) % n
            y1 = (y0 + 1) % n
            ty = fy - int(fy)
            ty = ty * ty * (3 - 2 * ty)
            row0 = y0 * n
            row1 = y1 * n
            for x in range(w):
                fx = x / step
                x0 = int(fx) % n
                x1 = (x0 + 1) % n
                tx = fx - int(fx)
                tx = tx * tx * (3 - 2 * tx)
                a = g[row0 + x0] * (1 - tx) + g[row0 + x1] * tx
                bb = g[row1 + x0] * (1 - tx) + g[row1 + x1] * tx
                field[y * w + x] += (a * (1 - ty) + bb * ty) * amp
        total += amp
        amp *= 0.5
        n *= 2
    return [v / total for v in field]


# ----------------------------------------------------------------------------- textures
def tex_asphalt():
    w = h = 256
    b = buf(w, h)
    f = value_noise(w, h, 11, 5, 8)
    g = value_noise(w, h, 12, 4, 16)
    for y in range(h):
        for x in range(w):
            i = y * w + x
            v = f[i] * 0.75 + g[i] * 0.25
            base = 26 + v * 34
            # gravel speckles
            rnd = random.Random(x * 7919 + y * 104729)
            if rnd.random() < 0.012:
                base += rnd.random() * 46
            put(b, w, x, y, base * 0.95, base, base * 1.08, 255)
    # a couple of tar seams
    for sy in (70, 196):
        for x in range(w):
            off = int(math.sin(x * 0.05) * 2)
            put(b, w, x, sy + off, 16, 16, 18)
            put(b, w, x, sy + off + 1, 20, 20, 22)
    write_png(os.path.join(TEX, "asphalt.png"), w, h, b)


def tex_stucco(name, rgb, seed):
    w = h = 256
    b = buf(w, h)
    f = value_noise(w, h, seed, 5, 10)
    for y in range(h):
        for x in range(w):
            i = y * w + x
            n = f[i]
            shade = 0.72 + n * 0.5
            # patchy plaster: darker damp spots
            if n < 0.3:
                shade *= 0.86
            d = 1.0 + (random.Random(x * 31 + y * 17 + seed).random() - 0.5) * 0.05
            put(b, w, x, y, rgb[0] * shade * d, rgb[1] * shade * d, rgb[2] * shade * d, 255)
    write_png(os.path.join(TEX, name), w, h, b)


def tex_brick():
    w = h = 256
    b = buf(w, h)
    rnd = random.Random(77)
    bw, bh, mortar = 64, 26, 3
    for y in range(h):
        row = y // bh
        off = (bw // 2) if row % 2 else 0
        for x in range(w):
            mx = (x + off) % bw
            my = y % bh
            if my < mortar or mx < mortar:
                v = 92 + rnd.randint(-12, 12)
                put(b, w, x, y, v, v * 0.96, v * 0.9, 255)
            else:
                k = 0.8 + 0.35 * ((math.sin(x * 0.21 + row) + 1) * 0.5)
                put(b, w, x, y, 118 * k, 52 * k, 44 * k, 255)
    write_png(os.path.join(TEX, "brick.png"), w, h, b)


def tex_tiles():
    w = h = 256
    b = buf(w, h)
    ts = 64
    for y in range(h):
        for x in range(w):
            tx, ty = x % ts, y % ts
            grout = 3
            if tx < grout or ty < grout:
                put(b, w, x, y, 52, 48, 44, 255)
            else:
                k = 0.85 + 0.25 * ((x * 13 + y * 7) % 23) / 23.0
                put(b, w, x, y, 138 * k, 128 * k, 116 * k, 255)
    write_png(os.path.join(TEX, "tiles.png"), w, h, b)


def tex_desert():
    w = h = 256
    b = buf(w, h)
    f = value_noise(w, h, 31, 5, 6)
    for y in range(h):
        for x in range(w):
            v = f[y * w + x]
            put(b, w, x, y, 150 + v * 70, 106 + v * 54, 68 + v * 36, 255)
    write_png(os.path.join(TEX, "desert.png"), w, h, b)


def tex_metal():
    w = h = 128
    b = buf(w, h)
    f = value_noise(w, h, 51, 4, 8)
    for y in range(h):
        for x in range(w):
            n = f[y * w + x]
            # brushed streaks
            streak = math.sin(y * 2.7 + n * 9.0) * 0.5 + 0.5
            v = 90 + n * 50 + streak * 22
            put(b, w, x, y, v, v * 1.02, v * 1.09, 255)
    # rivets
    for cx, cy in ((16, 16), (112, 16), (16, 112), (112, 112), (64, 64)):
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                if dx * dx + dy * dy <= 9:
                    put(b, w, cx + dx, cy + dy, 168, 172, 178, 255)
    write_png(os.path.join(TEX, "metal.png"), w, h, b)


def tex_wood():
    w = h = 128
    b = buf(w, h)
    f = value_noise(w, h, 61, 4, 4)
    for y in range(h):
        for x in range(w):
            n = f[y * w + x]
            rings = math.sin((x * 0.35 + n * 12.0)) * 0.5 + 0.5
            v = 0.7 + rings * 0.5
            put(b, w, x, y, 96 * v, 62 * v, 34 * v, 255)
    write_png(os.path.join(TEX, "wood.png"), w, h, b)


def tex_sea():
    w = h = 128
    b = buf(w, h)
    f = value_noise(w, h, 71, 5, 8)
    g = value_noise(w, h, 72, 4, 24)
    for y in range(h):
        for x in range(w):
            n = f[y * w + x] * 0.7 + g[y * w + x] * 0.3
            wave_v = math.sin(x * 0.13 + math.sin(y * 0.09) * 2.0) * 0.5 + 0.5
            v = n * 0.6 + wave_v * 0.4
            put(b, w, x, y, 12 + v * 26, 40 + v * 60, 62 + v * 70, 255)
    write_png(os.path.join(TEX, "sea.png"), w, h, b)


def tex_shield():
    """Scuffed riot/tower shield face with stencil lettering 'TESTUDO' and a vision slit."""
    w, h = 256, 384
    b = buf(w, h)
    f = value_noise(w, h, 81, 5, 8)
    for y in range(h):
        for x in range(w):
            n = f[y * w + x]
            v = 0.55 + n * 0.45
            # painted surface wear
            put(b, w, x, y, 40 * v, 46 * v, 53 * v, 255)
    # raised frame
    for x in range(w):
        for t in range(10):
            for yy in (t, h - 1 - t):
                put(b, w, x, yy, 120, 128, 136)
    for y in range(h):
        for t in range(10):
            for xx in (t, w - 1 - t):
                put(b, w, xx, y, 112, 120, 128)
    # vision slit
    for y in range(int(h * 0.20), int(h * 0.26)):
        for x in range(44, w - 44):
            put(b, w, x, y, 6, 8, 10)
    # stencil lettering (5x7 font, hand-rolled)
    font = {
        "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
        "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
        "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
        "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
        "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
        "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
        "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
        "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
        "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
        "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    }
    text = "TESTUDO"
    scale = 5
    cw = 6 * scale
    total = len(text) * cw - scale
    x0 = (w - total) // 2
    y0 = int(h * 0.52)
    for ci, ch in enumerate(text):
        glyph = font.get(ch)
        if not glyph:
            continue
        for gy in range(7):
            for gx in range(5):
                if glyph[gy][gx] == "1":
                    for sy in range(scale):
                        for sx in range(scale):
                            px = x0 + ci * cw + gx * scale + sx
                            py = y0 + gy * scale + sy
                            # worn stencil: skip a few pixels
                            if random.Random(px * 7 + py * 13).random() < 0.12:
                                continue
                            put(b, w, px, py, 196, 122, 40)
    # chevrons under the stencil
    for ci in range(3):
        cy = int(h * 0.72) + ci * 22
        for t in range(16):
            for sx in range(3):
                put(b, w, 96 + t + sx, cy + t // 2, 196, 122, 40)
                put(b, w, w - 1 - 96 - t - sx, cy + t // 2, 196, 122, 40)
                put(b, w, 96 + t + sx, cy + t // 2 + 1, 150, 92, 30)
                put(b, w, w - 1 - 96 - t - sx, cy + t // 2 + 1, 150, 92, 30)
    # scuffs
    for _ in range(90):
        rx, ry = random.Random(_ * 3 + 5).randint(20, w - 20), random.Random(_ * 5 + 1).randint(20, h - 20)
        for t in range(random.Random(_).randint(3, 10)):
            put(b, w, rx + t, ry + t // 2, 78, 84, 92)
    write_png(os.path.join(TEX, "shield.png"), w, h, b)


def tex_flash():
    """Radial muzzle-flash sprite, alpha faded."""
    w = h = 128
    b = buf(w, h)
    cx = cy = 64
    for y in range(h):
        for x in range(w):
            dx, dy = x - cx, y - cy
            d = math.sqrt(dx * dx + dy * dy) / 64.0
            if d > 1.0:
                put(b, w, x, y, 0, 0, 0, 0)
                continue
            core = max(0.0, 1.0 - d * 1.6)
            glow = max(0.0, 1.0 - d) ** 2
            r = 255
            g = 190 + 60 * core
            bl = 90 + 140 * core
            a = min(255, (core * 1.2 + glow * 0.85) * 255)
            put(b, w, x, y, r, g, bl, a)
    write_png(os.path.join(TEX, "flash.png"), w, h, b)


def tex_spark():
    w = h = 64
    b = buf(w, h)
    for y in range(h):
        for x in range(w):
            dx, dy = x - 32, y - 32
            d = math.sqrt(dx * dx + dy * dy) / 32.0
            a = max(0.0, 1.0 - d) ** 2 * 255
            put(b, w, x, y, 255, 210, 140, a)
    write_png(os.path.join(TEX, "spark.png"), w, h, b)


def tex_smoke():
    w = h = 128
    b = buf(w, h)
    f = value_noise(w, h, 91, 5, 4)
    for y in range(h):
        for x in range(w):
            dx, dy = (x - 64) / 64.0, (y - 64) / 64.0
            d = math.sqrt(dx * dx + dy * dy)
            fall = max(0.0, 1.0 - d)
            n = f[y * w + x]
            a = fall * fall * (0.55 + n * 0.7) * 255
            v = 40 + n * 40
            put(b, w, x, y, v, v * 0.96, v * 0.92, a)
    write_png(os.path.join(TEX, "smoke.png"), w, h, b)


def tex_scanlines():
    w = h = 64
    b = buf(w, h)
    for y in range(h):
        for x in range(w):
            a = 34 if y % 3 == 0 else 0
            put(b, w, x, y, 6, 10, 14, a)
    write_png(os.path.join(TEX, "scanlines.png"), w, h, b)


def tex_cross():
    """Reticle-less holo dot: a small glowing dot for the weapon optic decal."""
    w = h = 64
    b = buf(w, h)
    for y in range(h):
        for x in range(w):
            d = math.sqrt((x - 32) ** 2 + (y - 32) ** 2) / 32.0
            core = max(0.0, 1.0 - d * 6.0)
            halo = max(0.0, 1.0 - d) ** 3
            a = min(255, (core + halo * 0.5) * 255)
            put(b, w, x, y, 255, 70, 46, a)
    write_png(os.path.join(TEX, "holo_dot.png"), w, h, b)


# ----------------------------------------------------------------------------- audio
def write_wav(path, samples, channels=1):
    with wave.open(path, "wb") as w:
        w.setnchannels(channels)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = bytearray()
        for s in samples:
            v = int(max(-1.0, min(1.0, s)) * 32767)
            frames += struct.pack("<h", v)
        w.writeframes(bytes(frames))
    print("  snd", os.path.relpath(path, ROOT), f"{len(samples) / SR / channels:.2f}s")


class Rng:
    def __init__(self, seed):
        self.r = random.Random(seed)

    def noise(self):
        return self.r.random() * 2.0 - 1.0

    def n(self, lo, hi):
        return self.r.uniform(lo, hi)


def env(i, n, atk=0.005, dec=None, curve=2.0):
    t = i / SR
    a = min(1.0, t / atk) if atk > 0 else 1.0
    if dec is None:
        dec = n / SR - atk
    d = max(0.0, 1.0 - max(0.0, t - atk) / max(1e-5, dec)) ** curve
    return a * d


def snd_shot_ak():
    rng = Rng(1)
    n = int(SR * 0.28)
    out = []
    lp = 0.0
    for i in range(n):
        e = env(i, n, 0.001, 0.22, 2.6)
        # crack + body
        x = rng.noise()
        lp += (x - lp) * 0.35
        body = math.sin(2 * math.pi * 92 * i / SR) * math.exp(-i / SR * 26)
        mid = math.sin(2 * math.pi * 210 * i / SR) * math.exp(-i / SR * 40)
        out.append((x * 0.55 + lp * 0.5) * e * 0.95 + (body * 0.5 + mid * 0.22) * e)
    # convolution tail (street echo)
    tail = [0.0] * int(SR * 0.5)
    for d, g in ((0.055, 0.30), (0.11, 0.20), (0.19, 0.13), (0.29, 0.08)):
        off = int(d * SR)
        for i in range(min(len(out), len(tail) - off)):
            tail[off + i] += out[i] * g
    total = out + [0.0] * (len(tail) - len(out) if len(tail) > len(out) else 0)
    for i in range(len(tail)):
        if i < len(total):
            total[i] += tail[i]
        else:
            total.append(tail[i])
    # soft clip
    write_wav(os.path.join(AUD, "sfx_ak74_shot.wav"), [math.tanh(v * 1.2) for v in total])


def snd_shot_pistol():
    rng = Rng(2)
    n = int(SR * 0.2)
    out = []
    for i in range(n):
        e = env(i, n, 0.001, 0.15, 3.0)
        x = rng.noise()
        body = math.sin(2 * math.pi * 150 * i / SR) * math.exp(-i / SR * 44)
        out.append(x * 0.5 * e + body * 0.4 * e)
    write_wav(os.path.join(AUD, "sfx_pistol_shot.wav"), [math.tanh(v * 1.3) for v in out])


def snd_shot_enemy():
    rng = Rng(3)
    n = int(SR * 0.26)
    out = []
    lp = 0.0
    for i in range(n):
        t = i / SR
        e = env(i, n, 0.001, 0.2, 2.2)
        x = rng.noise()
        lp += (x - lp) * 0.22
        out.append(lp * e * 1.0 + math.sin(2 * math.pi * 120 * t) * math.exp(-t * 30) * 0.3)
    write_wav(os.path.join(AUD, "sfx_enemy_shot.wav"), [math.tanh(v * 1.4) for v in out])


def snd_impact():
    rng = Rng(4)
    n = int(SR * 0.13)
    out = []
    for i in range(n):
        t = i / SR
        e = env(i, n, 0.0005, 0.12, 3.2)
        out.append((rng.noise() * 0.7 + math.sin(2 * math.pi * 900 * t) * 0.4) * e)
    write_wav(os.path.join(AUD, "sfx_impact.wav"), out)


def snd_explosion():
    rng = Rng(5)
    n = int(SR * 1.5)
    out = []
    lp = 0.0
    for i in range(n):
        t = i / SR
        e = min(1.0, t / 0.004) * math.exp(-t * 2.4)
        x = rng.noise()
        lp += (x - lp) * 0.045
        low = math.sin(2 * math.pi * (48 - t * 12) * t) * math.exp(-t * 1.9)
        out.append((lp * 1.5 + low * 0.8) * e)
    write_wav(os.path.join(AUD, "sfx_explosion.wav"), [math.tanh(v * 1.6) for v in out])


def snd_missile():
    rng = Rng(6)
    n = int(SR * 2.0)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        f = 320 + 1500 * (1 - math.exp(-t * 5))
        ph += 2 * math.pi * f / SR
        e = min(1.0, t / 0.4) * (1.0 - max(0.0, t - 1.4) / 0.6)
        hiss = rng.noise() * 0.35
        out.append((math.sin(ph) * 0.4 + hiss) * e * 0.7)
    write_wav(os.path.join(AUD, "sfx_missile.wav"), out)


def snd_rotor(secs=6.0):
    """Loopable helicopter rotor: blade slap at ~11 Hz over turbine hiss, exact-length loop."""
    n = int(SR * secs)
    out = []
    rng = Rng(7)
    blade_hz = 11.0
    for i in range(n):
        t = i / SR
        # loop-safe: use whole cycles of blade_hz
        phase = (t * blade_hz) % 1.0
        slap = math.exp(-phase * 9.0) * math.sin(phase * math.pi)
        turbine = 0.25 + 0.05 * math.sin(2 * math.pi * 2 * t)
        hiss = rng.noise() * 0.12
        out.append(slap * 0.55 + hiss * turbine + math.sin(2 * math.pi * 58 * t) * 0.06)
    # tiny fade of 10 ms at head so the wrap doesn't click
    fade = int(SR * 0.01)
    for i in range(fade):
        k = i / fade
        out[i] *= k
        out[n - fade + i] *= 1.0 - k
    write_wav(os.path.join(AUD, "rotor_loop.wav"), out)


def snd_wind():
    rng = Rng(8)
    n = int(SR * 4.0)
    out = []
    lp1 = lp2 = 0.0
    for i in range(n):
        x = rng.noise()
        lp1 += (x - lp1) * 0.02
        lp2 += (lp1 - lp2) * 0.05
        mod = 0.6 + 0.4 * math.sin(2 * math.pi * 0.25 * i / SR)
        out.append(lp2 * 3.2 * mod)
    fade = int(SR * 0.05)
    for i in range(fade):
        k = i / fade
        out[i] *= k
        out[n - fade + i] *= 1.0 - k
    write_wav(os.path.join(AUD, "wind_loop.wav"), [math.tanh(v) for v in out])


def snd_mortar():
    rng = Rng(9)
    n = int(SR * 0.9)
    out = []
    for i in range(n):
        t = i / SR
        f = 140 - 95 * min(1.0, t / 0.5)
        e = math.exp(-t * 3.4) * min(1.0, t / 0.01)
        out.append((math.sin(2 * math.pi * f * t) * 0.7 + rng.noise() * 0.25) * e)
    write_wav(os.path.join(AUD, "sfx_mortar.wav"), out)


def snd_whistle():
    n = int(SR * 0.55)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        f = 2100 + 320 * math.sin(t * 26)
        ph += 2 * math.pi * f / SR
        e = min(1.0, t / 0.01) * (1 - t / 0.55) ** 1.4
        out.append(math.sin(ph) * e * 0.5)
    write_wav(os.path.join(AUD, "sfx_whistle.wav"), out)


def snd_buckle():
    """Metal seatbelt clack."""
    rng = Rng(10)
    n = int(SR * 0.18)
    out = []
    for i in range(n):
        t = i / SR
        out.append((rng.noise() * 0.5 * math.exp(-t * 90) +
                    math.sin(2 * math.pi * 2600 * t) * 0.3 * math.exp(-t * 55) +
                    math.sin(2 * math.pi * 640 * t) * 0.25 * math.exp(-t * 30)))
    write_wav(os.path.join(AUD, "sfx_buckle.wav"), out)


def snd_heartbeat():
    n = int(SR * 0.75)
    out = [0.0] * n
    for start, amp in ((0.0, 1.0), (0.22, 0.7)):
        s0 = int(start * SR)
        for i in range(int(SR * 0.18)):
            if s0 + i >= n:
                break
            t = i / SR
            out[s0 + i] += amp * math.sin(2 * math.pi * (58 - t * 90) * t) * math.exp(-t * 24)
    write_wav(os.path.join(AUD, "sfx_heartbeat.wav"), [math.tanh(v * 1.3) for v in out])


def snd_ui():
    n = int(SR * 0.09)
    out = []
    for i in range(n):
        t = i / SR
        out.append(math.sin(2 * math.pi * 1320 * t) * math.exp(-t * 46) * 0.35)
    write_wav(os.path.join(AUD, "sfx_ui.wav"), out)


def note(freq, t, dur, amp=0.2, kind="saw"):
    """Single voice with soft attack/release, used by the music generator."""
    if t < 0 or t > dur:
        return 0.0
    ph = 2 * math.pi * freq * t
    if kind == "saw":
        v = 2.0 * ((freq * t) % 1.0) - 1.0
    elif kind == "sq":
        v = 1.0 if (freq * t) % 1.0 < 0.5 else -1.0
    elif kind == "tri":
        v = 4.0 * abs(((freq * t) % 1.0) - 0.5) - 1.0
    else:
        v = math.sin(ph)
    e = min(1.0, t / 0.02) * min(1.0, (dur - t) / 0.06)
    return v * amp * e


def midi_hz(m):
    return 440.0 * (2 ** ((m - 69) / 12.0))


def music_track(name, secs, bpm, chords, bass_fn, lead_fn, pad_kind="saw", seed=0):
    n = int(SR * secs)
    beat = 60.0 / bpm
    out = [0.0] * n
    rng = Rng(seed)
    # pads: slow chord bed
    for ci, chord in enumerate(chords):
        start = ci * 8 * beat
        for m in chord:
            f = midi_hz(m)
            for i in range(int(SR * 8 * beat)):
                idx = int(start * SR) + i
                if idx >= n:
                    break
                t = i / SR
                # two slightly detuned voices
                v = note(f * 0.999, t, 8 * beat, 0.055, pad_kind) + note(f * 1.001, t, 8 * beat, 0.055, pad_kind)
                lfo = 0.7 + 0.3 * math.sin(2 * math.pi * 0.18 * (start + t))
                out[idx] += v * lfo
    # bass pulse
    for b in range(int(secs / beat)):
        t0 = b * beat
        f = bass_fn(b)
        if f is None:
            continue
        for i in range(int(SR * beat * 0.9)):
            idx = int(t0 * SR) + i
            if idx >= n:
                break
            out[idx] += note(f, i / SR, beat * 0.9, 0.13, "tri")
    # sparse lead / motif
    for s in range(int(secs / (beat * 2))):
        m = lead_fn(s)
        if m is None:
            continue
        t0 = s * beat * 2
        for i in range(int(SR * beat * 1.1)):
            idx = int(t0 * SR) + i
            if idx >= n:
                break
            out[idx] += note(midi_hz(m), i / SR, beat * 1.1, 0.075, "sq")
    # percussion: kick + tick
    for b in range(int(secs / beat)):
        t0 = b * beat
        for i in range(int(SR * 0.12)):
            idx = int(t0 * SR) + i
            if idx >= n:
                break
            t = i / SR
            out[idx] += math.sin(2 * math.pi * (70 - t * 120) * t) * math.exp(-t * 30) * 0.22
        if b % 2 == 1:
            for i in range(int(SR * 0.05)):
                idx = int(t0 * SR) + i
                if idx >= n:
                    break
                out[idx] += rng.noise() * math.exp(-(i / SR) * 90) * 0.09
    # gentle master fade in/out for looping safety
    fade = int(SR * 0.4)
    for i in range(fade):
        k = i / fade
        out[i] *= k
        out[n - 1 - i] *= k
    rms = math.sqrt(sum(v * v for v in out) / n) or 1.0
    gain = 0.30 / max(0.18, rms)
    write_wav(os.path.join(AUD, name), [math.tanh(v * gain) for v in out])


def music():
    # A minor brooding street theme
    street = [[45, 48, 52], [41, 45, 48], [43, 47, 50], [40, 44, 47]]
    bass = lambda b: [55.0, None, 55.0, None, 49.0, None, 55.0, None][b % 8]
    lead = lambda s: [69, None, 72, 71, None, 67, None, 64][s % 8]
    music_track("music_street.wav", 26.0, 74, street, bass, lead, "saw", 1)

    # tension / mortar: faster, dissonant
    tension = [[45, 46, 52], [45, 49, 51], [44, 48, 50], [46, 49, 53]]
    bass2 = lambda b: [55.0, 55.0, None, 54.0, None, 55.0, 58.0, None][b % 8]
    lead2 = lambda s: [None, 78, None, 76, 75, None, 73, None][s % 8]
    music_track("music_tension.wav", 22.0, 96, tension, bass2, lead2, "sq", 2)

    # heli panic
    panic = [[45, 51, 56], [43, 50, 55], [41, 48, 53], [40, 47, 52]]
    bass3 = lambda b: [55.0, None, 58.0, None, 55.0, 60.0, None, 58.0][b % 8]
    lead3 = lambda s: [84, 82, 79, 75, 72, 75, 79, 82][s % 8]
    music_track("music_panic.wav", 20.0, 118, panic, bass3, lead3, "saw", 3)

    # USA dawn epilogue: warm, slow, major
    dawn = [[53, 57, 60], [52, 55, 60], [50, 53, 58], [48, 52, 55]]
    bass4 = lambda b: [41.0, None, None, None, 40.0, None, None, None][b % 8]
    lead4 = lambda s: [72, None, 76, 79, None, 76, None, 72][s % 8]
    music_track("music_dawn.wav", 28.0, 58, dawn, bass4, lead4, "tri", 4)


def main():
    os.makedirs(TEX, exist_ok=True)
    os.makedirs(AUD, exist_ok=True)
    print("textures:")
    tex_asphalt()
    tex_stucco("stucco_ochre.png", (168, 118, 74), 101)
    tex_stucco("stucco_grey.png", (128, 126, 120), 102)
    tex_stucco("stucco_red.png", (150, 82, 60), 103)
    tex_brick()
    tex_tiles()
    tex_desert()
    tex_metal()
    tex_wood()
    tex_sea()
    tex_shield()
    tex_flash()
    tex_spark()
    tex_smoke()
    tex_scanlines()
    tex_cross()
    print("audio:")
    snd_shot_ak()
    snd_shot_pistol()
    snd_shot_enemy()
    snd_impact()
    snd_explosion()
    snd_missile()
    snd_rotor()
    snd_wind()
    snd_mortar()
    snd_whistle()
    snd_buckle()
    snd_heartbeat()
    snd_ui()
    music()
    print("done")


if __name__ == "__main__":
    main()
