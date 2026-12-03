import { audio, VOICES } from '../../engine/audio';
import { H, W } from '../../engine/constants';
import { drawText, measure } from '../../engine/font';
import { fx } from '../../engine/fx';
import { game, type Scene } from '../../engine/game';
import { hits, input } from '../../engine/input';
import { hash2 } from '../../engine/math';
import { ctx2d, drawGlitched, drawSprite, makeCanvas, type Sprite } from '../../engine/sprite';
import { tf, tr } from '../../i18n';
import { spr } from '../assets';

/*
 * L'effacement de Dodo (2.2+; from the author's references: a character's file deleted by hand while the character
 * pleads). « Fichiers » (scenes/files.ts), the first time dodo.chr is deleted: the command typed in a terminal, a
 * progress bar, and Dodo — a blue shape hung by six red threads, over two giant button eyes that come up from the
 * bottom of the screen — talking all the way, in red, while the bar fills and the threads snap one by one:
 *   « Qu'est-ce que tu fais ? » … « Tant que c'est sa faute, elle est encore un peu là. » … « Je t'en supplie. »
 *   (the bar stops at 99 %) « Attends— » « non »
 * His voice runs down like the Battery's (pile → pile4). Then the screen tears (with « Réduire les flashs »: a slow
 * fade to black instead), and a system dialog on a grey desktop, the shape still faintly there: « dodo.chr a été
 * supprimé. » [OK], then « Tu peux dormir maintenant. » [OK]. Back in the explorer, a last word under « ??? », that
 * turns to static (files.ts). The file is gone before this starts (the memory is written first: closing the game
 * halfway changes nothing). The later times (restored, deleted again): the command, the bar, « Encore ? », and only
 * the second dialog.
 */

const BLUE = '#2b3bd6';
const NAVY = '#0e1352';
const LIGHT = '#6f7dff';
const RED = '#ff4a5a';
const DIM = '#5c6080';
const PAPER = '#fffaf2';
const INK = '#15172a';
/** The shape: Dodo's battle sprite (64×64), a little bigger, its feet here. */
const SCALE = 1.25;
const SX = W / 2;
const SY = 116;
/** Frames per typed character. */
const TYPE = 2;

/** Dodo's lines the first time, how long each stays once typed, and his voice. */
const PLEA: ReadonlyArray<[string, number, keyof typeof VOICES]> = [
  ['Qu\'est-ce que tu fais ?', 50, 'dodo'],
  ['Je veille sur lui. C\'est tout ce que je fais.', 60, 'dodo'],
  ['Tant que c\'est sa faute, elle est encore un peu là.', 72, 'dodo'],
  ['Si tu m\'enlèves… elle est juste partie.', 72, 'pile'],
  ['Il aura froid. Il aura peur du noir.', 60, 'pile2'],
  ['Je t\'en supplie.', 64, 'pile3'],
  ['Attends—', 22, 'pile3'],
  ['non', 40, 'pile4'],
];
/** Where the bar is when each line starts (it waits at 99 % while he begs; « non » takes it to 100 %). */
const BAR = [6, 21, 38, 57, 76, 99, 99, 99];
const AGAIN: ReadonlyArray<[string, number, keyof typeof VOICES]> = [['Encore ?', 56, 'pile2']];

/** The six threads: where they come down from, the point of the shape they hold (sprite pixels), and when they snap. */
const THREADS: ReadonlyArray<{ x: number; ax: number; ay: number; snap: number }> = [
  { x: SX - 74, ax: 7, ay: 38, snap: 3 },
  { x: SX - 40, ax: 10, ay: 20, snap: 5 },
  { x: SX - 8, ax: 30, ay: 7, snap: 7 },
  { x: SX + 12, ax: 36, ay: 7, snap: 6 },
  { x: SX + 42, ax: 54, ay: 20, snap: 2 },
  { x: SX + 76, ax: 57, ay: 38, snap: 4 },
];

type Phase = 'type' | 'plead' | 'burst' | 'popup';

export class EraseScene implements Scene {
  phase: Phase = 'type';
  /** The line being said (plead), the dialog shown (popup). */
  line = 0;
  popup = 0;
  private t = 0;
  /** Frames into the current phase or line. */
  private pt = 0;
  private bar = 0;
  /** Frame (scene time) each thread snapped at. */
  private readonly snapped = new Map<number, number>();
  private resolve: (() => void) | null = null;
  private readonly calm = fx.reduceFlashes;
  private readonly lines: ReadonlyArray<[string, number, keyof typeof VOICES]>;
  private readonly shape: Sprite;
  private readonly command: string;

  constructor(private readonly first: boolean) {
    this.lines = first ? PLEA : AGAIN;
    this.shape = duotone(spr('b_dodo'));
    // The command is not translated: only the folder is (« personnages » → « characters »).
    this.command = `${tr('C:/Veilleuse/personnages/')}> del dodo.chr`; // i18n-ignore
    if (!first) {
      for (const [i] of THREADS.entries()) this.snapped.set(i, -999);
      this.popup = 1;
    }
  }

  /** Plays the deletion (`first`: the whole plea; otherwise the short one). Resolves once the last dialog is closed. */
  static play(first: boolean): Promise<void> {
    const s = new EraseScene(first);
    game.push(s);
    return new Promise((r) => {
      s.resolve = r;
    });
  }

  /** The progress shown, in % (tests, bot). */
  get progress(): number {
    return Math.round(this.bar);
  }

  /** Dodo's line as typed so far (tests, bot). */
  get subtitle(): string {
    if (this.phase !== 'plead') return '';
    const [text] = this.lines[this.line]!;
    return [...tr(text)].slice(0, Math.floor(this.pt / TYPE)).join('');
  }

  private typeSpeed(): number {
    return this.first ? TYPE : 1;
  }

  update(): void {
    this.t++;
    this.pt++;
    if (this.t === 1) {
      audio.setMuffle(0.15, 0.4);
      audio.sfx('buzz', { vol: 0.1, pitch: 0.45 });
    }
    if (this.phase === 'type') {
      const n = Math.floor(this.pt / this.typeSpeed());
      if (n <= this.command.length && this.pt % this.typeSpeed() === 0 && this.command[n - 1] && this.command[n - 1] !== ' ') audio.sfx('blip', { vol: 0.12, pitch: 1.8 });
      if (n >= this.command.length + (this.first ? 14 : 8)) {
        audio.sfx('select', { vol: 0.4, pitch: 0.7 });
        this.phase = 'plead';
        this.pt = 0;
        this.line = 0;
      }
      return;
    }
    if (this.phase === 'plead') return this.updatePlea();
    if (this.phase === 'burst') {
      if (this.pt >= 44) {
        this.phase = 'popup';
        this.pt = 0;
        audio.sfx('beep', { vol: 0.4 });
      }
      return;
    }
    // The dialogs: [OK].
    const hit = hits.pick(this);
    if (this.pt > 20 && (input.pressed('a') || (hit?.tap && hit.id === 'ok'))) {
      audio.sfx('select');
      if (this.popup === 0) {
        this.popup = 1;
        this.pt = 0;
        audio.sfx('beep', { vol: 0.4, pitch: 0.8 });
        return;
      }
      audio.setMuffle(1, 1);
      input.consume();
      game.remove(this);
      const r = this.resolve;
      this.resolve = null;
      r?.();
    }
  }

  private updatePlea(): void {
    const [text, hold, voice] = this.lines[this.line]!;
    const full = tr(text);
    const speed = TYPE;
    const typed = Math.floor(this.pt / speed);
    if (this.pt === 1 && this.first) {
      // A thread gives at the start of each line, from the third one.
      THREADS.forEach((th, i) => {
        if (th.snap === this.line && !this.snapped.has(i)) {
          this.snapped.set(i, this.t);
          audio.sfx('thread', { vol: 0.7, pitch: 0.8 + hash2(i, 3, 7) * 0.5 });
        }
      });
    }
    if (this.pt % speed === 0 && typed <= full.length && typed % 2 === 1) audio.voice(VOICES[voice]!);
    // The bar: towards this line's mark, then the next one's while he talks.
    const target = this.first ? (BAR[this.line + 1] ?? 100) : 100;
    const from = this.first ? BAR[this.line]! : 0;
    const k = Math.min(1, this.pt / (full.length * speed + hold));
    this.bar = Math.max(this.bar, from + (target - from) * k);
    // A heartbeat under him, faster as the bar fills.
    const beat = this.bar > 90 ? 34 : this.bar > 50 ? 52 : 76;
    if (this.first && this.t % beat === 0) audio.sfx('heartbeat', { vol: 0.35, pitch: 0.7 });
    if (this.pt < full.length * speed + hold) return;
    this.pt = 0;
    this.line++;
    if (this.line < this.lines.length) return;
    this.bar = 100;
    if (this.first) {
      this.phase = 'burst';
      if (!this.calm) {
        audio.sfx('glitch', { vol: 0.6 });
        audio.sfx('static', { vol: 0.6, pitch: 0.6 });
      } else audio.sfx('static', { vol: 0.2, pitch: 0.5 });
    } else {
      this.phase = 'popup';
      audio.sfx('beep', { vol: 0.4, pitch: 0.8 });
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    if (this.phase === 'popup') return this.drawDesktop(g);
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    if (this.phase === 'burst') return this.drawBurst(g);
    this.drawTerminal(g);
    if (this.phase !== 'plead') return;
    const a = this.first ? Math.min(1, this.pt / 30 + (this.line > 0 ? 1 : 0)) : Math.min(1, this.pt / 12);
    g.save();
    g.globalAlpha = a;
    this.drawEyes(g);
    this.drawShape(g, 1);
    g.restore();
    this.drawSubtitle(g);
  }

  private drawTerminal(g: CanvasRenderingContext2D): void {
    const n = this.phase === 'type' ? Math.floor(this.pt / this.typeSpeed()) : this.command.length;
    const shown = this.command.slice(0, n);
    const path = tr('C:/Veilleuse/personnages/');
    const cut = Math.min(shown.length, path.length);
    let x = 6;
    x += drawText(g, shown.slice(0, cut), x, 6, { color: DIM, shadow: null });
    x += drawText(g, shown.slice(cut), x, 6, { color: PAPER, shadow: null });
    if (this.phase === 'type' && this.t % 40 < 24) {
      g.fillStyle = PAPER;
      g.fillRect(x + 1, 6, 4, 7);
    }
    if (this.phase !== 'plead') return;
    drawText(g, tf('Suppression de {0}… {1} %', 'dodo.chr', this.progress), 6, 17, { color: PAPER, shadow: null });
    g.fillStyle = DIM;
    g.fillRect(6, 27, 122, 1);
    g.fillRect(6, 32, 122, 1);
    g.fillRect(6, 27, 1, 6);
    g.fillRect(127, 27, 1, 6);
    g.fillStyle = RED;
    g.fillRect(8, 29, Math.round(118 * (this.bar / 100)), 2);
  }

  /** How many threads have given. */
  private get cut(): number {
    return [...this.snapped.values()].filter((at) => at <= this.t).length;
  }

  /** The shape (and its threads), `alpha` of it (the desktop shows it faintly). */
  private drawShape(g: CanvasRenderingContext2D, alpha: number): void {
    const t = this.t;
    const cut = this.cut;
    const sway = Math.sin(t * 0.03) * (1 + cut * 0.7);
    const drop = cut * 2 + (cut >= THREADS.length ? 6 : 0);
    const fx0 = Math.round(SX + sway);
    const fy0 = Math.round(SY + drop);
    const left = fx0 - this.shape.ax * SCALE;
    const top = fy0 - this.shape.ay * SCALE;
    g.save();
    g.globalAlpha *= alpha;
    // The threads first: from the top of the screen to the point they hold, a little slack.
    THREADS.forEach((th, i) => {
      const px = left + th.ax * SCALE;
      const py = top + th.ay * SCALE;
      const at = this.snapped.get(i);
      g.fillStyle = RED;
      if (at === undefined || at > t) {
        this.thread(g, th.x, -2, px, py, 1);
        return;
      }
      const s = t - at;
      // The upper end goes back up; the lower end hangs from him, swinging.
      if (s < 18) this.thread(g, th.x, -2, th.x + (px - th.x) * 0.45, py * 0.45 - s * 3, 1);
      const swing = Math.sin(t * 0.05 + i) * 3;
      this.thread(g, px, py, px + swing, py + 14, 0);
    });
    const seed = Math.floor(t / 4);
    const glitching = this.bar > 35 && (t % 50 < 6 || hash2(seed, 5, 11) > 0.93);
    if (glitching) drawGlitched(g, this.shape, fx0, fy0, seed, { calm: this.calm, scaleX: SCALE, scaleY: SCALE });
    else drawSprite(g, this.shape, fx0, fy0, { scaleX: SCALE, scaleY: SCALE });
    g.restore();
  }

  /** A red thread from (x0, y0) to (x1, y1), sagging a little (`sag` 1) or straight. */
  private thread(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, sag: number): void {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
    for (let i = 0; i <= n; i++) {
      const u = i / Math.max(1, n);
      const x = x0 + (x1 - x0) * u;
      const y = y0 + (y1 - y0) * u + sag * 6 * u * (1 - u);
      g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }

  /** Two giant buttons, Dodo's eyes, coming up from the bottom of the screen as he talks. */
  private drawEyes(g: CanvasRenderingContext2D): void {
    const lines = this.lines.length;
    const said = this.phase === 'plead' ? this.line + Math.min(1, this.pt / 60) : lines;
    const k = Math.min(1, said / lines);
    const cy = Math.round(214 - 44 * k);
    const look = Math.round(Math.sin(this.t * 0.012) * 3);
    for (const cx of [SX - 64, SX + 64]) {
      this.disc(g, cx, cy, 31, '#3d3756');
      this.disc(g, cx, cy, 29, '#24203a');
      g.fillStyle = '#5a5378';
      g.fillRect(cx - 18, cy - 22, 8, 2);
      g.fillRect(cx - 21, cy - 19, 3, 5);
      // Four holes, sewn across with red thread.
      const hx = cx + look;
      const holes: Array<[number, number]> = [[hx - 7, cy - 7], [hx + 7, cy - 7], [hx - 7, cy + 7], [hx + 7, cy + 7]];
      g.fillStyle = RED;
      this.thread(g, holes[0]![0], holes[0]![1], holes[3]![0], holes[3]![1], 0);
      this.thread(g, holes[1]![0], holes[1]![1], holes[2]![0], holes[2]![1], 0);
      for (const [x, y] of holes) this.disc(g, x, y, 3, '#07050c');
    }
  }

  /** A filled pixel circle. */
  private disc(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
    g.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy));
      g.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
  }

  /** His line, in red, centred under the shape (on two lines if it is long). */
  private drawSubtitle(g: CanvasRenderingContext2D): void {
    const text = this.subtitle;
    if (!text) return;
    const rows: string[] = [];
    let row = '';
    for (const word of text.split(' ')) {
      const next = row ? `${row} ${word}` : word;
      if (row && measure(next) > 280) {
        rows.push(row);
        row = word;
      } else row = next;
    }
    rows.push(row);
    // (Text is drawn from its line box: the capitals sit 3 px under y.)
    const y0 = 120 - (rows.length - 1) * 6;
    rows.forEach((r, i) => {
      const w = measure(r);
      const y = y0 + i * 11;
      g.fillStyle = 'rgba(0, 0, 0, 0.65)';
      g.fillRect(Math.round(SX - w / 2) - 3, y + 1, w + 6, 11);
      drawText(g, r, SX, y, { color: RED, align: 'center', shadow: null });
    });
  }

  /** The screen tears: blocks of colour, and « NON » (with « Réduire les flashs »: black, the word fading in). */
  private drawBurst(g: CanvasRenderingContext2D): void {
    const word = tr('NON');
    if (this.calm) {
      const a = Math.min(1, this.pt / 30) * 0.6;
      drawText(g, word, SX, H / 2 - 14, { color: RED, align: 'center', scale: 4, alpha: a, shadow: null });
      return;
    }
    // The blocks change three times a second at most (never a strobe, even without « Réduire les flashs »).
    const seed = Math.floor(this.pt / 20);
    const colors = [BLUE, '#ff2a6a', '#2affc8', PAPER, '#7a2ad0', '#000', '#000'];
    for (let y = 0; y < H; y += 12) {
      for (let x = 0; x < W; x += 16) {
        const r = hash2(x + seed * 31, y, 17);
        g.fillStyle = colors[Math.floor(r * colors.length)]!;
        g.fillRect(x, y, 16 + Math.floor(hash2(x, y, seed) * 20), 12);
      }
    }
    const shake = Math.floor(this.pt / 4);
    const jx = Math.round((hash2(shake, 1, 2) - 0.5) * 6);
    const jy = Math.round((hash2(shake, 2, 3) - 0.5) * 4);
    drawText(g, word, SX + jx + 2, H / 2 - 19 + jy + 2, { color: '#000', align: 'center', scale: 6, shadow: null });
    drawText(g, word, SX + jx, H / 2 - 19 + jy, { color: RED, align: 'center', scale: 6, shadow: null });
  }

  /** A grey desktop, the shape still faintly there, and the system's dialog. */
  private drawDesktop(g: CanvasRenderingContext2D): void {
    g.fillStyle = '#8f8aa6';
    g.fillRect(0, 0, W, H);
    this.drawShape(g, 0.16);
    const w = 176;
    const h = 60;
    const x = Math.round(SX - w / 2);
    const y = Math.round(H / 2 - h / 2);
    const k = Math.min(1, this.pt / 8);
    g.save();
    g.globalAlpha = k;
    g.fillStyle = INK;
    g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = PAPER;
    g.fillRect(x, y, w, h);
    g.fillStyle = '#2d2238';
    g.fillRect(x, y, w, 14);
    drawText(g, 'Veilleuse', x + 4, y + 1, { color: PAPER, shadow: null });
    drawText(g, 'x', x + w - 8, y, { color: '#8a8fb0', shadow: null });
    const msg = this.popup === 0 ? tf('{0} a été supprimé.', 'dodo.chr') : tr('Tu peux dormir maintenant.');
    drawText(g, msg, SX, y + 20, { color: INK, align: 'center', shadow: null });
    const bw = 40;
    const bx = Math.round(SX - bw / 2);
    const by = y + h - 19;
    g.fillStyle = INK;
    g.fillRect(bx - 1, by - 1, bw + 2, 15);
    g.fillStyle = this.pt > 20 && this.t % 60 < 40 ? '#ffe991' : '#d8cfe0';
    g.fillRect(bx, by, bw, 13);
    drawText(g, 'OK', SX, by, { color: INK, align: 'center', shadow: null });
    hits.add(this, 'ok', bx - 6, by - 4, bw + 12, 20);
    g.restore();
    // With « Réduire les flashs », the grey comes up from the black slowly.
    if (this.calm && this.popup === 0 && this.pt < 24) {
      g.fillStyle = `rgba(0, 0, 0, ${1 - this.pt / 24})`;
      g.fillRect(0, 0, W, H);
    }
  }
}

/** Dodo in three blues: his darks navy, his wool blue, his lights pale — a flat shape that is still him (ears, eyes). */
function duotone(s: Sprite): Sprite {
  const c = makeCanvas(s.w, s.h);
  const g = ctx2d(c);
  g.drawImage(s.img, 0, 0);
  const d = g.getImageData(0, 0, s.w, s.h);
  const tones = [NAVY, BLUE, LIGHT].map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  for (let i = 0; i < d.data.length; i += 4) {
    if (!d.data[i + 3]) continue;
    const l = (0.299 * d.data[i]! + 0.587 * d.data[i + 1]! + 0.114 * d.data[i + 2]!) / 255;
    const tone = tones[l < 0.3 ? 0 : l < 0.82 ? 1 : 2]!;
    d.data[i] = tone[0]!;
    d.data[i + 1] = tone[1]!;
    d.data[i + 2] = tone[2]!;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return { ...s, img: c };
}
