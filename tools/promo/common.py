"""What the three social videos share (docs/PROMO.md): the recordings of the game (rec.mjs) and the state of the game
at each of their frames, the words in the game's font (texts.mjs), a camera over the game's picture, the sound,
ffmpeg. 1080×1920, 30 frames per second, H.264 + AAC at -14 LUFS (the level the social networks play at)."""
import argparse, glob, json, os, subprocess, wave
import numpy as np
from PIL import Image

FPS, W, H, SR = 30, 1080, 1920, 48000


def args(name):
    """The command line every video takes: --lang, --work (the make.sh folder), --sheet, --audio, --out."""
    p = argparse.ArgumentParser(description=f'Edits the video « {name} » (docs/PROMO.md).')
    p.add_argument('--lang', default='fr')
    p.add_argument('--work', default='promo-out', help='where make.sh put the recordings and the texts')
    p.add_argument('--out', help='the video (default: <work>/out/<name>-<lang>.mp4)')
    p.add_argument('--sheet', action='store_true', help='a contact sheet in <work>/chk/ instead of the video')
    p.add_argument('--audio', action='store_true', help='mix the sound again only (the picture is already rendered)')
    a = p.parse_args()
    a.out = a.out or f'{a.work}/out/{name}-{a.lang}.mp4'
    a.tmp = f'{a.work}/out/_{name}-{a.lang}'
    os.makedirs(f'{a.work}/out', exist_ok=True)
    os.makedirs(f'{a.work}/chk', exist_ok=True)
    return a


# ---------------------------------------------------------------- recordings
class Rec:
    """A recording: frames stamped with the audio clock (times.json), the game's state at each one (states.json)."""
    def __init__(self, d):
        self.d = d
        self.times = json.load(open(f'{d}/times.json'))
        self.files = sorted(glob.glob(f'{d}/frames/f*.png'))
        states = json.load(open(f'{d}/states.json')) if os.path.exists(f'{d}/states.json') else []
        self.states = [s if isinstance(s, dict) else {} for s in states] + [{}] * (len(self.times) - len(states))
        self.cache = {}

    def index(self, t):
        ts = self.times
        if t <= ts[0]: return 0
        if t >= ts[-1]: return len(ts) - 1
        lo, hi = 0, len(ts) - 1
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if ts[mid] <= t: lo = mid
            else: hi = mid - 1
        return lo

    def at(self, t):
        i = self.index(t)
        if i not in self.cache:
            if len(self.cache) > 400: self.cache.clear()
            self.cache[i] = Image.open(self.files[i]).convert('RGB')
        return self.cache[i]

    def state(self, t):
        return self.states[self.index(t)]

    def first(self, pred, after=-1.0):
        """The time of the first frame (after `after`) whose state matches."""
        for t, s in zip(self.times, self.states):
            if t > after and pred(s): return t
        raise LookupError(f'{self.d}: no frame matches')

    def clock(self, scene, t0=0):
        """When a scene's own clock (its `t`, 60 per second) read `t0`, on this recording's clock: the median over
        all its frames, the capture of a frame being a little late now and then."""
        v = [t - (s['t'] - t0) / 60 for t, s in zip(self.times, self.states) if s.get('scene') == scene and isinstance(s.get('t'), (int, float))]
        if not v: raise LookupError(f'{self.d}: no {scene}')
        return float(np.median(v))

    def wav(self):
        return load_wav(f'{self.d}/audio.wav')


# ---------------------------------------------------------------- words, in the game's font
class Texts:
    """The words rendered by texts.mjs: index.json, an image per line, and for typed lines one per character."""
    def __init__(self, d):
        self.d = d
        self.index = json.load(open(f'{d}/index.json'))
        self.by_text = {v['text']: k for k, v in self.index.items()}
        self.lines = {k: v['lines'] for k, v in self.index.items()}
        self.typed = {l['img']: l['typed'] for v in self.index.values() for l in v['lines']}
        self._img, self._big = {}, {}

    def __getitem__(self, name):
        """The lines of a text, by name or by the words it says (a line of the dialogue, as the probe saw it)."""
        if name in self.lines: return self.lines[name]
        return self.lines[self.by_text[name]]

    def has(self, name):
        return name in self.lines or name in self.by_text

    def img(self, img):
        if img not in self._img: self._img[img] = Image.open(f'{self.d}/{img}.png').convert('RGBA')
        return self._img[img]

    def big(self, img, s):
        """×s, nearest neighbour, and its shadow (one scaled pixel down and right, black)."""
        k = (img, s)
        if k not in self._big:
            im = self.img(img)
            b = im.resize((im.width * s, im.height * s), Image.NEAREST)
            sh = Image.new('RGBA', b.size, (0, 0, 0, 0)); sh.putalpha(b.getchannel('A'))
            self._big[k] = (b, sh)
        return self._big[k]

    def put(self, c, img, y, s, x=None, alpha=1.0, shadow=True):
        """An image of a line, centred unless x is given."""
        b, sh = self.big(img, s)
        if alpha <= 0: return
        if alpha < 1:
            a = b.getchannel('A').point(lambda v: int(v * alpha))
            b = b.copy(); b.putalpha(a); sh = sh.copy(); sh.putalpha(a)
        x = (W - b.width) // 2 if x is None else x
        if shadow: c.paste(sh, (x + s, y + s), sh)
        c.paste(b, (x, y), b)

    def line(self, name, i=0):
        return self[name][i]['img']

    def typed_img(self, img, n):
        """The image of a line with its first n characters typed (None before the first)."""
        total = self.typed.get(img, 0)
        if n <= 0: return None
        if total == 0: return img
        return f'{img}_{min(n, total) - 1:03d}'

    def type_lines(self, c, name, n, y, s, gap, alpha=1.0):
        """The lines of a text typed one after the other: n characters in all (one more for each line break)."""
        if n <= 0: return
        for l in self[name]:
            im = self.typed_img(l['img'], n)
            if im: self.put(c, im, y, s, alpha=alpha)
            n -= max(l['typed'], 1) + 1
            y += gap
            if n <= 0: break

    def chars(self, name):
        """How many characters typing a text takes (the line breaks count one)."""
        ls = self[name]
        return sum(max(l['typed'], 1) for l in ls) + len(ls) - 1


# ---------------------------------------------------------------- the camera
K = 8


def view(c, img, cx, cy, z, box, base=240):
    """The game's frame seen by a camera centred on (cx, cy) game pixels at zoom z (1: `base` game pixels across the
    box), drawn into box = (x, y, w, h) of the video. Pixels stay square and sharp: nearest ×8, then Lanczos."""
    bx, by, bw, bh = box
    cw = base / z
    ch = cw * bh / bw
    x0, y0 = cx - cw / 2, cy - ch / 2
    ix0, iy0 = int(np.floor(x0)) - 1, int(np.floor(y0)) - 1
    ix1, iy1 = int(np.ceil(x0 + cw)) + 1, int(np.ceil(y0 + ch)) + 1
    tile = Image.new('RGB', (ix1 - ix0, iy1 - iy0), (0, 0, 0))
    tile.paste(img, (-ix0, -iy0))
    big = tile.resize((tile.width * K, tile.height * K), Image.NEAREST)
    crop = ((x0 - ix0) * K, (y0 - iy0) * K, (x0 - ix0 + cw) * K, (y0 - iy0 + ch) * K)
    c.paste(big.resize((bw, bh), Image.LANCZOS, box=crop), (bx, by))


def smooth(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def keyed(keys, t):
    """Camera keys [(t, cx, cy, z)…], eased from one to the next."""
    if t <= keys[0][0]: return tuple(keys[0][1:])
    for a, b in zip(keys, keys[1:]):
        if t <= b[0]:
            e = smooth((t - a[0]) / max(1e-6, b[0] - a[0]))
            return tuple(av + (bv - av) * e for av, bv in zip(a[1:], b[1:]))
    return tuple(keys[-1][1:])


def glitch(arr, seed, k):
    """A tear: rows shifted, red and blue apart. A cut, not a flash: the light does not change."""
    rng = np.random.default_rng(seed)
    out = arr.copy()
    for _ in range(int(10 * k)):
        y = int(rng.integers(0, H - 60)); h = int(rng.integers(10, 70)); dx = int(rng.integers(-70, 70) * k)
        out[y:y + h] = np.roll(arr[y:y + h], dx, axis=1)
    s = int(10 * k)
    out[..., 0] = np.roll(out[..., 0], s, axis=1)
    out[..., 2] = np.roll(out[..., 2], -s, axis=1)
    return out


_grain = {}


def grain(arr, n, amount=6):
    """Film grain, two video pixels to a grain, six patterns in turn."""
    if amount not in _grain:
        rng = np.random.default_rng(3)
        _grain[amount] = [rng.integers(-amount, amount + 1, (H // 2, W // 2, 1), dtype=np.int16).repeat(2, 0).repeat(2, 1) for _ in range(6)]
    g = _grain[amount][n % 6]
    return np.clip(arr.astype(np.int16) + g, 0, 255).astype(np.uint8)


def sheet(render, ts, path, cols=6):
    """A contact sheet: the video at these times, 270×480 each."""
    s = Image.new('RGB', (cols * 270, ((len(ts) + cols - 1) // cols) * 480))
    for i, t in enumerate(ts):
        f = Image.fromarray(render(int(t * FPS))).resize((270, 480), Image.LANCZOS)
        s.paste(f, ((i % cols) * 270, (i // cols) * 480))
    s.save(path)
    print('sheet', path)


# ---------------------------------------------------------------- sound
def load_wav(p):
    w = wave.open(p); n = w.getnframes(); sr = w.getframerate()
    a = np.frombuffer(w.readframes(n), dtype=np.int16).reshape(-1, w.getnchannels()).astype(np.float32) / 32768
    if a.shape[1] == 1: a = np.repeat(a, 2, axis=1)
    assert sr == SR, sr
    return a


def clip(a, t0, t1):
    return a[max(0, int(t0 * SR)):max(0, int(t1 * SR))].copy()


def add(mix, a, t, gain=1.0):
    i = int(round(t * SR))
    if i < 0: a = a[-i:]; i = 0
    n = min(len(a), len(mix) - i)
    if n > 0: mix[i:i + n] += a[:n] * gain


def fade(a, fin=0.0, fout=0.0):
    a = a.copy(); n = len(a)
    if fin > 0:
        k = min(n, int(fin * SR)); a[:k] *= np.linspace(0, 1, k)[:, None]
    if fout > 0:
        k = min(n, int(fout * SR)); a[n - k:] *= np.linspace(1, 0, k)[:, None]
    return a


def onset(a, level=0.02):
    """The time of the first sound in a recording (the first note of a music)."""
    i = int(np.argmax(np.abs(a).max(axis=1) > level))
    return i / SR


def write_wav(p, a):
    a = np.clip(a, -1, 1)
    w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((a * 32767).astype(np.int16).tobytes()); w.close()


# ---------------------------------------------------------------- video
def encode(path, render, n):
    """The picture, frame by frame, to H.264 (no sound yet)."""
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-crf', '18', '-pix_fmt', 'yuv420p', path],
                           stdin=subprocess.PIPE)
    for i in range(n):
        enc.stdin.write(render(i).tobytes())
    enc.stdin.close()
    if enc.wait() != 0: raise RuntimeError('ffmpeg failed')


def mux(video, wav, out, lufs=-14):
    """Two-pass loudness normalisation (linear when the peaks allow it: the mix is not squashed) and the final mp4 (AAC,
    faststart). Then nothing above 16 kHz, a limiter at -2 dB, and AAC at 256 kb/s: on the static of V2 the encoder
    overshoots by up to 3 dB otherwise, and the peaks of the file must stay under 0 dB once decoded (-1.9 dB measured)."""
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', wav, '-af', f'loudnorm=I={lufs}:TP=-2:LRA=11:print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    j = json.loads(r[r.rfind('{'):r.rfind('}') + 1])
    af = (f"loudnorm=I={lufs}:TP=-2:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:"
          f"measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,"
          "aresample=48000,lowpass=f=16000,alimiter=limit=0.79:attack=2:level=false:latency=true")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', video, '-i', wav, '-c:v', 'copy', '-af', af, '-ar', '48000', '-c:a', 'aac', '-b:a', '256k',
                    '-shortest', '-movflags', '+faststart', out], check=True)
