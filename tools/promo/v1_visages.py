"""V1 « Combien de visages ? » — Dodo's carousel (chapter 6) as a 16-second loop, 1080×1920 (from the author's
reference A: a face that changes on every beat).

The 32 beats of the lullaby in minor (music « manege », 120 BPM): a face per beat, three black frames with a word of
Mina's Morse each. The picture: the middle of the game's screen (180×180 game pixels) ×6, a small push on every beat.
The sound: the second pass of the music — its reverb tail falls into its own start, so the loop has no seam — and the
static of the black frames. The question on top makes people watch it again (and count).

Usage: python3 tools/promo/v1_visages.py --lang fr --work promo-out [--sheet]   (make.sh records what it needs)"""
import numpy as np
from PIL import Image
from common import *

A = args('v1-visages')
T = Texts(f'{A.work}/{A.lang}/texts')
REC = Rec(f'{A.work}/{A.lang}/rec/manege')
# The first beat on the recording's clock: when the carousel's own clock passed its intro (96 frames).
BEAT0 = REC.clock('CarouselScene', 96)
DUR = 16.0
N = int(DUR * FPS)
SQ_Y = 340
# The black frames (carousel.ts: beats 11, 19 and 27, 24 frames each): a word of Morse in each. The square shows the
# middle 180 game pixels (×6); a longer word (« BATTERY ») gets 270 (×4), so that none of it is cut.
FLASH = (11, 19, 27)


def morse_span(b):
    a = np.asarray(REC.at(BEAT0 + b * 0.5 + 0.3)).max(axis=2) > 40
    xs = np.nonzero(a.any(axis=0))[0]
    return 0 if not len(xs) else 2 * max(160 - xs.min(), xs.max() + 1 - 160) + 12


SPAN = {b: (180 if morse_span(b) <= 180 else 270) for b in FLASH}


def render(n):
    t = n / FPS
    c = Image.new('RGB', (W, H), (0, 0, 0))
    src = REC.at(BEAT0 + t + 0.004)
    # A push on every beat: 3.5 % bigger on the beat, back within a fifth of a second.
    z = 1 + 0.035 * np.exp(-(t % 0.5) * 14)
    b = int(t // 0.5)
    s = (SPAN[b] if b in FLASH and t % 0.5 < 0.4 else 180) / z
    x0, y0 = 160 - s / 2, 90 - s / 2
    sq = src.crop((round(x0), round(y0), round(x0 + s), round(y0 + s))).resize((1080, 1080), Image.NEAREST)
    c.paste(sq, (0, SQ_Y))
    T.put(c, T.line('v1_hook'), 230, 7)
    T.put(c, T.line('v1_morse'), SQ_Y + 1080 + 28, 4)
    # VEILLEUSE  Fais de beaux rêves.
    brand, tag = T.line('v1_brand'), T.line('v1_tag')
    bw, tw = T.img(brand).width, T.img(tag).width
    x = (W - (bw + 4 + tw) * 3) // 2
    y = SQ_Y + 1080 + 28 + 48 + 22
    T.put(c, brand, y, 3, x=x)
    T.put(c, tag, y, 3, x=x + (bw + 4) * 3)
    return grain(np.asarray(c), n, 4)


if A.sheet:
    sheet(render, [0.1, 2.2, 5.55, 5.8, 9.55, 13.55, 14.5, 15.9], f'{A.work}/chk/v1-visages-{A.lang}.png', cols=4)
    raise SystemExit

if not A.audio:
    encode(f'{A.tmp}.mp4', render, N)

MUS = load_wav(f'{A.work}/rec/musique-manege/audio.wav')
SFX = load_wav(f'{A.work}/rec/sfx/audio.wav')
ON = onset(MUS, 0.01)                                     # the music's first note in its recording
STATIC = 0.3 + onset(clip(SFX, 0.3, 1.8), 0.02)           # the first sound of jobs/sfx.json
mix = np.zeros((int(DUR * SR), 2), np.float32)
add(mix, clip(MUS, ON + 16, ON + 32), 0)
static = fade(clip(SFX, STATIC - 0.018, STATIC + 0.832), 0.0, 0.2)
for b in (11, 19, 27):
    add(mix, static, b * 0.5 - 0.018, 1.0)
write_wav(f'{A.tmp}.wav', mix)
mux(f'{A.tmp}.mp4', f'{A.tmp}.wav', A.out)
print('ok', A.out)
