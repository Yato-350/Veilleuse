"""V3 « Il fait toujours nuit » — 30 seconds, 1080×1920: a slow cut, like a film (from the author's reference C).

Eight shots from the game in a letterbox band (2:1), each a slow push-in, faded through black from one to the next; a
few words under the band, faded in and out (no typing here: the slowness is the point). The picture is graded like an
old film: colours pulled down, a cold cast, blacks lifted a little, a vignette, heavy grain. The sound: « void » (drones
and lonely bells), then Dodo's lullaby from the turn (« Tant que c'est sa faute… ») to the end card.

The shots, and where each starts in its recording (read from the state of the game, so that a new recording fits):
  1 the prologue: Noa's room at night                      « Il est 3 h 14. »
  2 the phone: Mina is calling                             « Mina appelle. »
  3 Interlude III: the room, Dodo on the pillow            « Le mouton veille. »
  4 Le regard de Dodo: « SOMMEIL » climbing                « Il te regarde dormir. »
  5 the hospital, chapter 3: the neons go out
  6 the beach, chapter 5: the shadow that stands up
  7 chapter 3's end: Dodo                                  « Tant que c'est sa faute, »
  8 chapter 6's end: the thing that comes down its threads « elle est encore un peu là. »
  then black, « Il fait toujours nuit. », and the title screen.

Usage: python3 tools/promo/v3_nuit.py --lang fr --work promo-out [--sheet] [--audio]"""
import numpy as np
from PIL import Image
from common import *

A = args('v3-nuit')
T = Texts(f'{A.work}/{A.lang}/texts')
L, C = f'{A.work}/{A.lang}/rec', f'{A.work}/rec'
REG, APPEL, TIT = Rec(f'{L}/regard'), Rec(f'{L}/appel'), Rec(f'{L}/titre')
PROLOGUE, NEONS, PLAGE, C3, FINAL = (Rec(f'{C}/{n}') for n in ('prologue', 'neons', 'plage', 'c3-final', 'final'))

BAND = (0, 690, 1080, 540)                 # 2:1 — 240×120 game pixels at zoom 1
BAND_Y, BAND_H = BAND[1], BAND[3]
CAP_Y = BAND_Y + BAND_H + 70

# Where each shot starts, on its recording's clock.
G_T0 = REG.clock('GazeScene')
S_PROLOGUE = PROLOGUE.first(lambda s: bool(s.get('txt'))) + 0.11         # the room, as the first line comes
S_APPEL = APPEL.clock('PhoneScene') + 1.37                                 # the phone ringing, Mina's name
S_NEONS = NEONS.first(lambda s: (s.get('busy') or 0) > 0) + 1.69           # the corridor, just before the dark
S_PLAGE = PLAGE.first(lambda s: (s.get('txt') or '').startswith('Beaucoup trop grande')) + 0.9   # the shadow, standing
S_FINAL = FINAL.clock('Battle') + 0.26                                     # what comes down at the end of chapter 6

# (duration, recording, start, speed, (cx, cy, z) from, (cx, cy, z) to, caption: (text, line) or None)
SHOTS = [
    (3.2, PROLOGUE, S_PROLOGUE, 0.55, (150, 76, 1.25), (146, 78, 1.36), ('v3_c1', 0)),
    (3.0, APPEL, S_APPEL, 1.0, (100, 90, 1.20), (100, 90, 1.32), ('v3_c2', 0)),
    (3.0, REG, G_T0 - 2.578, 0.60, (128, 66, 1.25), (118, 68, 1.40), ('v3_c3', 0)),
    (3.0, REG, G_T0 + 300 / 60, 1.0, (96, 104, 1.85), (96, 106, 2.10), ('v3_c4', 0)),
    (2.8, NEONS, S_NEONS, 1.0, (160, 76, 1.40), (160, 76, 1.55), None),
    (2.8, PLAGE, S_PLAGE, 1.0, (140, 70, 1.35), (138, 70, 1.50), None),
    (3.3, C3, 0.3, 1.0, (190, 70, 1.20), (196, 70, 1.34), ('mina', 0)),
    (3.3, FINAL, S_FINAL, 1.0, (160, 38, 1.55), (160, 38, 1.75), ('mina', 1)),
]
BLACK = 2.6
END = 3.8
FADE = 0.35
STARTS, acc = [], 0.0
for s in SHOTS:
    STARTS.append(acc)
    acc += s[0]
T_BLACK = acc
T_END = acc + BLACK
DUR = T_END + END
N = int(round(DUR * FPS))

# The grade: saturation down, a cold cast, blacks lifted a little; a vignette over the band.
yy, xx = np.mgrid[0:BAND_H, 0:W].astype(np.float32)
VIG = (1 - 0.45 * np.clip(((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - BAND_H / 2) / (BAND_H * 0.75)) ** 2, 0, 1))[..., None]


def grade(arr):
    b = arr[BAND_Y:BAND_Y + BAND_H].astype(np.float32)
    lum = (b @ np.array([0.299, 0.587, 0.114], np.float32))[..., None]
    b = lum + (b - lum) * 0.62                                   # colours pulled down
    b = b * np.array([0.94, 0.98, 1.06], np.float32)             # a cold cast
    b = 14 + b * 0.97                                            # blacks lifted
    b = b * VIG
    arr = arr.copy()
    arr[BAND_Y:BAND_Y + BAND_H] = np.clip(b, 0, 255).astype(np.uint8)
    return arr


def caption_alpha(lt, dur):
    return smooth((lt - 0.45) / 0.5) * smooth((dur - 0.25 - lt) / 0.4)


def render(n):
    t = n / FPS
    c = Image.new('RGB', (W, H), (0, 0, 0))
    if t < T_BLACK:
        i = max(k for k, s0 in enumerate(STARTS) if s0 <= t)
        dur, rec, s0, speed, a, b, cap = SHOTS[i]
        lt = t - STARTS[i]
        cam = tuple(av + (bv - av) * lt / dur for av, bv in zip(a, b))
        view(c, rec.at(s0 + lt * speed), *cam, BAND)
        f = smooth(lt / FADE) * smooth((dur - lt) / FADE)
        c = Image.fromarray((grade(np.asarray(c)).astype(np.float32) * f).astype(np.uint8))
        if cap: T.put(c, T.line(*cap), CAP_Y, 5, alpha=caption_alpha(lt, dur), shadow=False)
        arr = np.asarray(c)
    elif t < T_END:
        lt = t - T_BLACK
        T.put(c, T.line('v3_c9'), BAND_Y + BAND_H // 2 - 36, 6, alpha=caption_alpha(lt, BLACK), shadow=False)
        arr = np.asarray(c)
    else:
        lt = t - T_END
        c.paste(TIT.at(1.2 + lt).resize((1920, 1080), Image.NEAREST).resize((1080, 608), Image.LANCZOS), (0, 656))
        T.put(c, T.line('end_pitch'), 656 - 150, 5, shadow=False)
        T.put(c, T.line('end_cta1'), 656 + 608 + 70, 5, shadow=False)
        T.put(c, T.line('end_cta2'), 656 + 608 + 152, 7, shadow=False)
        arr = (np.asarray(c).astype(np.float32) * smooth(lt / 0.5)).astype(np.uint8)
    return grain(arr, n, 7)


if A.sheet:
    ts = []
    for s0, s in zip(STARTS, SHOTS): ts += [s0 + 0.5, s0 + s[0] - 0.5]
    sheet(render, ts + [T_BLACK + 1.3, T_END + 1.5], f'{A.work}/chk/v3-nuit-{A.lang}.png')
    raise SystemExit

if not A.audio:
    encode(f'{A.tmp}.mp4', render, N)

# Sound: the void under the first six shots, the lullaby from the turn to the end; a heartbeat on the black.
VOID = load_wav(f'{C}/musique-void/audio.wav'); V_ON = onset(VOID, 0.01)
LUL = load_wav(f'{C}/musique-dodo/audio.wav'); L_ON = onset(LUL, 0.01)
SFX = load_wav(f'{C}/sfx/audio.wav')
BEAT = 1.8 + onset(clip(SFX, 1.8, 3.3), 0.02)
mix = np.zeros((int(DUR * SR) + SR, 2), np.float32)
turn = STARTS[6]
add(mix, fade(clip(VOID, V_ON, V_ON + turn + 1.5), 0.6, 1.8), 0.0, 1.6)
add(mix, fade(clip(LUL, L_ON, L_ON + DUR - turn + 0.2), 1.2, 2.0), turn - 0.3, 0.9)
add(mix, fade(clip(SFX, BEAT - 0.035, BEAT + 0.865), 0, 0.2), T_BLACK + 0.35, 0.8)
mix = mix[:int(DUR * SR)]
write_wav(f'{A.tmp}.wav', mix)
mux(f'{A.tmp}.mp4', f'{A.tmp}.wav', A.out)
print('ok', A.out, round(DUR, 2), 's')
