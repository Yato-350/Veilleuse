"""V2 « dodo.chr » — about 50 seconds, 1080×1920: a story told in the game's own frames (from the author's reference
B: a game that lets you delete a character's file, and the character answers).

  hook      the file explorer: dodo.chr picked for deletion, his answer (« Tu ne peux pas m'effacer… »)
  gaze      « D'abord, il m'a regardé. » — Le regard de Dodo (Interlude III), a camera locking on to every box
  dodo      « Tu vois ? » « Tu reviens toujours. »
  black     « Alors j'ai supprimé son fichier. »
  erase     the deletion: the command, the eight pleas and the bar, « non », the two dialogs, « Dors. »
  twist     « Il est toujours là. » — the same gaze with dodo.chr deleted: every label is static, and so are his words
  end       the title screen, the pitch, « Gratuit · navigateur et Android », « Lien en bio »

Every time comes from the recordings: the state of the game at each frame (rec.mjs) says when the gaze starts, when
Dodo speaks, which plea he is on and how much of it is typed… so the same edit works in every language, and again
after a change to the game. The sound: those recordings, and Dodo's lullaby (music « dodo ») as the thread of his
presence: it runs while he watches, stops when his file goes, and comes back with the twist.

Usage: python3 tools/promo/v2_dodochr.py --lang fr --work promo-out [--sheet] [--audio]"""
import numpy as np
from PIL import Image
from common import *

A = args('v2-dodochr')
T = Texts(f'{A.work}/{A.lang}/texts')
R = f'{A.work}/{A.lang}/rec'
EFF, REG, REGX, TIT = Rec(f'{R}/effacement'), Rec(f'{R}/regard'), Rec(f'{R}/regard-efface'), Rec(f'{R}/titre')

# ---------------------------------------------------------------- layout
WIN = (0, 520, 1080, 810)                  # the game window: 240×180 game pixels at zoom 1 (4:3)
WIN_Y, WIN_H = WIN[1], WIN[3]
CAP_Y, CAP_GAP, CAP_S = 250, 92, 7         # captions above it, typed
SUB_Y, SUB_S, SUB_GAP = 1356, 6, 76        # subtitles under it: a small tag, then up to two lines


def caption(c, name, lt, cps=36, y=CAP_Y):
    T.type_lines(c, name, int(lt * cps) + 1, y, CAP_S, CAP_GAP)


def subtitle(c, name, n, tag='tag_dodo'):
    if not name or n <= 0: return
    if tag: T.put(c, T.line(tag), SUB_Y, 3)
    T.type_lines(c, name, n, SUB_Y + 42, SUB_S, SUB_GAP)


def win(c, img, cx, cy, z):
    view(c, img, cx, cy, z, WIN)


# ---------------------------------------------------------------- times, read from the recordings
def gaze_start(rec):
    return rec.clock('GazeScene')


def gaze_end(rec):
    return rec.first(lambda s: s.get('scene') not in ('GazeScene', None) and s.get('sp') is None, after=gaze_start(rec) + 1)


def spoken(rec, after):
    """The lines a character says after `after`: [(first frame, first frame without it)]."""
    out, cur = [], None
    for t, s in zip(rec.times, rec.states):
        if t < after: continue
        on = bool(s.get('sp'))
        if on and cur is None: cur = t
        if not on and cur is not None: out.append((cur, t)); cur = None
    return out


# The gaze: its clock (60 per second) started at G_T0; at 472 its beeps stop, the last heartbeat comes (« … AUSSI. »).
G_T0 = {REG: gaze_start(REG), REGX: gaze_start(REGX)}
G_LEN = 568 / 60
LOUD = {r: G_T0[r] + 472 / 60 for r in G_T0}
# The boxes, from the scene's own rects, and the frame each locks on (gaze clock).
GAZE = [
    (0, 160, 90, 1.0), (24, 160, 90, 1.0),
    (40, 106, 66, 1.7), (78, 106, 66, 1.75),                 # PILE 3 % (clear of « ● REC »)
    (92, 224, 50, 1.7), (110, 224, 50, 1.75),                # AUBE ? (clear of the battery)
    (124, 205, 48, 1.45), (156, 205, 48, 1.5),               # SORTIE, then AUBE → NON
    (170, 158, 56, 1.45), (196, 158, 56, 1.45),              # 0:41, then SORTIE → PAS DE SORTIE
    (214, 178, 124, 1.7), (236, 178, 124, 1.75),             # QUI ?
    (252, 245, 56, 1.5), (280, 245, 56, 1.55),               # TOUJOURS LA NUIT
    (296, 96, 104, 1.9), (420, 96, 104, 2.3), (466, 96, 104, 2.3),   # NOA, SOMMEIL 12 → 99 %, EN SÉCURITÉ
    (482, 160, 90, 0.75), (600, 160, 90, 0.75),              # … the whole screen: TOI AUSSI.
]
# Dodo after the gaze: « Tu vois ? » « Tu reviens toujours. »
SAID = spoken(REG, gaze_end(REG))
D0 = SAID[0][0] - 0.08
D_DUR = SAID[1][1] + 0.09 - D0
SAID_X = spoken(REGX, gaze_end(REGX))
# The deletion.
H0 = EFF.first(lambda s: s.get('confirm') == 'dodo') + 0.16
E_TYPE = EFF.first(lambda s: s.get('scene') == 'EraseScene')
E_TYPED = EFF.first(lambda s: s.get('phase') == 'type' and (s.get('cmd') or 0) >= 14)
E_LINE = [EFF.first(lambda s, k=k: s.get('phase') == 'plead' and s.get('line') == k) for k in range(8)]
E_POP0 = EFF.first(lambda s: s.get('phase') == 'popup')
E_POP1 = EFF.first(lambda s: s.get('phase') == 'popup' and s.get('popup') == 1)
E_BACK = EFF.first(lambda s: s.get('scene') == 'FilesScene', after=E_POP1)


# ---------------------------------------------------------------- the sections
SEGS = []


def seg(dur):
    def deco(fn):
        SEGS.append((fn.__name__, dur, fn))
        return fn
    return deco


H_DUR = 4.2


@seg(H_DUR)
def hook(c, lt):
    win(c, EFF.at(H0 + min(lt, 2.40)), 160, 90, 0.78 + 0.17 * smooth(lt / H_DUR))
    caption(c, 'v2_hook', lt, cps=40)
    if lt > 1.35: subtitle(c, 's_eff', int((lt - 1.35) * 42) + 1)


@seg(G_LEN)
def gaze(c, lt):
    win(c, REG.at(G_T0[REG] + lt), *keyed(GAZE, lt * 60))
    caption(c, 'v2_regard', lt)


@seg(D_DUR)
def dodo(c, lt):
    src = D0 + lt
    e = smooth(lt / D_DUR)
    win(c, REG.at(src), 160, 90 + 6 * e, 0.75 + 0.07 * e)
    s = REG.state(src)
    if s.get('sp') and T.has(s.get('txt', '')): subtitle(c, s['txt'], s['shown'])


B_DUR = 2.4


@seg(B_DUR)
def black(c, lt):
    T.type_lines(c, 'v2_suppr', int(lt * 30) + 1, WIN_Y + WIN_H // 2 - 92, CAP_S, CAP_GAP)


# The deletion, in pieces: the command and the pleas to the first dialog, a moment of each dialog, « Dors. ».
E_PIECES = [(E_TYPE + 0.011, E_POP0), (E_POP0, E_POP0 + 1.34), (E_POP1, E_POP1 + 1.44), (E_BACK - 0.06, E_BACK + 1.49)]
E_DUR = sum(b - a for a, b in E_PIECES)
# The command first, read as it is typed (the camera pans along it to its end), then the whole terminal; once the
# shape is there, the camera keeps below the terminal (the progress is in the caption, big) and comes closer as he begs.
CMD_END = 6 + T['folder'][0]['width'] + T['cmd'][0]['width']        # where the command ends (game pixels, erase.ts)
E_CAM = [(E_TYPE + 0.011, 58, 34, 2.2), (E_TYPE + 0.19, 58, 34, 2.2), (E_TYPED + 0.05, CMD_END - 27, 34, 2.2),
         (E_LINE[0] - 0.02, (6 + CMD_END) / 2, 77, 1.17)] + [
    (t, 160, 33 + 90 / z, z) for t, z in ((E_LINE[0] + 0.53, 1.15), (E_LINE[5] + 0.53, 1.45), (E_LINE[6] + 0.03, 1.6), (E_LINE[7] + 0.69, 1.75))]


def e_src(lt):
    for a, b in E_PIECES:
        if lt < b - a: return a + lt
        lt -= b - a
    return E_PIECES[-1][1]


def bar(c, prog):
    """The bar, like the game's: a frame, red up to the progress."""
    bx, by, bw, bh = 90, CAP_Y + 20 + 84, 900, 26
    a = np.asarray(c).copy()
    a[by:by + bh, bx:bx + bw] = (58, 45, 72)
    a[by + 4:by + bh - 4, bx + 4:bx + bw - 4] = (11, 7, 16)
    a[by + 4:by + bh - 4, bx + 4:bx + 4 + int((bw - 8) * prog / 100)] = (255, 74, 90)
    c.paste(Image.fromarray(a))


@seg(E_DUR)
def erase(c, lt):
    src = e_src(lt)
    s = EFF.state(src)
    phase = s.get('phase')
    if s.get('scene') == 'EraseScene' and phase in ('type', 'plead'): cam = keyed(E_CAM, src)
    elif phase == 'burst': cam = (160, 90, 0.75)
    elif phase == 'popup': cam = (160, 90, 1.0)
    else: cam = (160, 104, 0.95)
    win(c, EFF.at(src), *cam)
    if phase == 'type':
        T.type_lines(c, 'cmd', min(14, s.get('cmd') or 0), SUB_Y + 42, SUB_S, SUB_GAP)
    elif phase == 'plead':
        prog = min(100, max(0, int(s.get('prog') or 0)))
        T.put(c, T.line(f'sup_{prog}'), CAP_Y + 20, 6)
        bar(c, prog)
        line = s.get('line') or 0
        if line < 8: subtitle(c, f'p{line}', len(s.get('sub') or ''))
    elif phase == 'popup':
        subtitle(c, 'pop0' if s.get('popup') == 0 else 'pop1', 99, tag=None)
    elif s.get('scene') == 'FilesScene' and s.get('ghost') is not None and s['ghost'] >= 0:
        # Dodo's last word, legible for 40 frames, then static (as the game does).
        subtitle(c, 'dors' if s['ghost'] < 40 else 'dors_x', 99, tag='tag_q')


# The twist: the end of the gaze with dodo.chr deleted, then his second line, in static.
F_PIECES = [(G_T0[REGX] + 446 / 60, gaze_end(REGX) - 0.012), (SAID_X[1][0] - 0.05, SAID_X[1][1] + 0.07)]
F_DUR = sum(b - a for a, b in F_PIECES)


@seg(F_DUR)
def twist(c, lt):
    a, b = F_PIECES[0]
    if lt < b - a:
        src = a + lt
        cam = keyed(GAZE, (src - G_T0[REGX]) * 60)
    else:
        src = F_PIECES[1][0] + lt - (b - a)
        cam = (160, 90, 0.75)
    win(c, REGX.at(src), *cam)
    caption(c, 'v2_fin', lt, cps=24)
    s = REGX.state(src)
    if s.get('sp') and T.has(s.get('txt', '')): subtitle(c, s['txt'], s['shown'], tag='tag_q')


Z_DUR = 3.8


@seg(Z_DUR)
def end(c, lt):
    win(c, TIT.at(1.2 + lt), 160, 90, 0.75)
    T.put(c, T.line('end_pitch'), CAP_Y + 60, 5)
    T.put(c, T.line('end_cta1'), SUB_Y + 10, 5)
    T.put(c, T.line('end_cta2'), SUB_Y + 92, 7)


# ---------------------------------------------------------------- timeline
STARTS, acc = {}, 0.0
for name, dur, fn in SEGS:
    STARTS[name] = acc
    acc += dur
DUR = acc
N = int(round(DUR * FPS))
GLITCH_AT = [STARTS['gaze'], STARTS['twist']]


def render(n):
    t = n / FPS
    for name, dur, fn in SEGS:
        if t < STARTS[name] + dur or name == SEGS[-1][0]: break
    lt = t - STARTS[name]
    c = Image.new('RGB', (W, H), (0, 0, 0))
    fn(c, lt)
    arr = np.asarray(c)
    for cut in GLITCH_AT:
        k = (t - cut) * FPS
        if 0 <= k < 4: arr = glitch(arr, n, (4 - k) / 4)
    if name == 'end' and lt < 0.25: arr = (arr * (lt / 0.25)).astype(np.uint8)    # the end card comes in from black
    return grain(arr, n, 4)


if A.sheet:
    S = STARTS
    sheet(render, [0.3, 1.2, 2.6, 4.0, S['gaze'] + 1.2, S['gaze'] + 3.0, S['gaze'] + 6.0, S['gaze'] + 8.2,
                   S['dodo'] + 1.0, S['dodo'] + 3.5, S['black'] + 2.0, S['erase'] + 1.2, S['erase'] + 3.0,
                   S['erase'] + 7.5, S['erase'] + 12.0, S['erase'] + E_LINE[5] - E_PIECES[0][0] + 0.8,
                   S['erase'] + E_LINE[6] - E_PIECES[0][0] + 0.3, S['erase'] + E_LINE[7] - E_PIECES[0][0] + 0.5,
                   S['erase'] + E_DUR - 4.6, S['erase'] + E_DUR - 0.8, S['twist'] + 1.0, S['twist'] + F_DUR - 0.6,
                   S['end'] + 1.5, DUR - 0.1], f'{A.work}/chk/v2-dodochr-{A.lang}.png')
    raise SystemExit

if not A.audio:
    encode(f'{A.tmp}.mp4', render, N)

# ---------------------------------------------------------------- sound
A_EFF, A_REG, A_REGX = EFF.wav(), REG.wav(), REGX.wav()
MUS = load_wav(f'{A.work}/rec/musique-dodo/audio.wav')
M_ON = onset(MUS, 0.01)
SFX = load_wav(f'{A.work}/rec/sfx/audio.wav')
STATIC = 0.3 + onset(clip(SFX, 0.3, 1.8), 0.02)
BEAT = 1.8 + onset(clip(SFX, 1.8, 3.3), 0.02)
static = fade(clip(SFX, STATIC - 0.018, STATIC + 0.332), 0, 0.15)
heart = fade(clip(SFX, BEAT - 0.035, BEAT + 0.865), 0, 0.2)
LAT = 0.08            # the recorded sound comes this much after the picture clock
mix = np.zeros((int(DUR * SR) + SR, 2), np.float32)


def piece(a, s0, s1, at, gain=1.0, fi=0.012, fo=0.012):
    add(mix, fade(clip(a, s0 + LAT, s1 + LAT), fi, fo), at, gain)


# The lullaby under the hook, the gaze and Dodo's words; gone with the black.
lull_end = STARTS['black'] + 1.2
lull = fade(clip(MUS, M_ON, M_ON + lull_end), 0.02, 1.2)
env = np.ones(len(lull), np.float32)
env[int(STARTS['gaze'] * SR):int(STARTS['dodo'] * SR)] = 0.55          # under the beeps of the gaze
add(mix, lull * env[:, None], 0.0, 0.9)
add(mix, heart, 0.0, 0.8)                                               # a heartbeat on the first frame
# The gaze's beeps are faint: raised, but not its last heartbeat (« … AUSSI. ») nor the static that ends it.
piece(A_REG, G_T0[REG], LOUD[REG], STARTS['gaze'], 6.0, fo=0.03)
piece(A_REG, LOUD[REG], G_T0[REG] + G_LEN, STARTS['gaze'] + LOUD[REG] - G_T0[REG], 1.4, fi=0.03)
add(mix, static, STARTS['gaze'], 0.35)
piece(A_REG, D0, D0 + D_DUR, STARTS['dodo'], 4.0)
add(mix, heart, STARTS['black'] + B_DUR - 0.55, 0.9)
at = STARTS['erase']
for a, b in E_PIECES:
    piece(A_EFF, a, b, at, 1.0)
    at += b - a
at = STARTS['twist']
for a, b in F_PIECES:
    loud = LOUD[REGX]
    if a < loud < b:
        piece(A_REGX, a, loud, at, 6.0, fo=0.03)
        piece(A_REGX, loud, b, at + loud - a, 1.4, fi=0.03)
    else:
        piece(A_REGX, a, b, at, 4.0)
    at += b - a
add(mix, static, STARTS['twist'], 0.35)
# The lullaby comes back with the twist, and plays the end card out.
add(mix, fade(clip(MUS, M_ON, M_ON + F_DUR + Z_DUR), 0.9, 1.6), STARTS['twist'], 0.75)
mix = mix[:int(DUR * SR)]
print('peak before loudness', round(20 * np.log10(np.abs(mix).max() + 1e-9), 1), 'dB')
write_wav(f'{A.tmp}.wav', mix)
mux(f'{A.tmp}.mp4', f'{A.tmp}.wav', A.out)
print('ok', A.out, round(DUR, 2), 's')
