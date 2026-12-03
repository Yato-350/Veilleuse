import { audio } from '../../engine/audio';
import { H, W } from '../../engine/constants';
import { fx } from '../../engine/fx';
import { game, type Scene } from '../../engine/game';
import { input } from '../../engine/input';
import { drawGlitched, drawSprite } from '../../engine/sprite';
import type { DodoFace } from '../../data/sprites/enemies';
import { tr } from '../../i18n';
import { spr } from '../assets';
import { isDeleted } from '../files';

/*
 * Le manège de Dodo (2.2+; from the author's references: a face that changes on every beat inside a turning ring,
 * hidden Morse in black frames). The fall into Dodo, before chapter 6. Black; a red thread comes down and a drop
 * falls. Then, on the lullaby in minor at 120 BPM (music « manege »), Dodo's head at the centre of two rings turning
 * opposite ways — counted sheep with red eyes outside; spools of Mina's red thread, buttons and scribbles inside — and
 * on every beat, another face. Three times, a black frame with a line of Morse in red: Mina's message, one word each
 * time (« GARDE LA PILE »: the Battery of the corridor of the 41 doors; the same dots and dashes are sewn on a wall of
 * the seam, story/chapter6.ts morseWall). Then the music stops dead, the face comes back, looks at you, and everything
 * falls into the middle. One face change every half second (never more); with « Réduire les flashs », no black frames
 * (the Morse stays under the carousel, dim) and the faces cross-fade.
 */

/** Everything at twice the game's scale: a close-up. */
const Z = 2;
const INTRO = 96;
const BEAT = 30;
const BEATS = 32;
const OUTRO = 160;
const CX = W / 2;
const CY = H / 2 + 2;

/** One face per beat: sweet, then less and less. */
const FACES: DodoFace[] = [
  'neutre', 'rire', 'neutre', 'regard', 'sourire', 'rire', 'boutons', 'mains',
  'larmes', 'regard', 'sourire', 'cousu', 'cyclope', 'mains', 'rire', 'trous',
  'cri', 'boutons', 'vide', 'sourire', 'mains', 'cousu', 'larmes', 'cyclope',
  'cri', 'trous', 'vide', 'mains', 'sourire', 'boutons', 'cri', 'neutre',
];
/** The beats with a black frame and a word of Morse (a word each). */
const FLASH_BEATS = [11, 19, 27];
/** The beats when two white hands rise on either side of the head. */
const HAND_BEATS = new Set([4, 10, 16, 19, 24, 28, 30]);
const INNER = ['fx_manege_bobine', 'fx_manege_bouton', 'fx_manege_gribouille'];

const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-',
  L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-',
  W: '.--', X: '-..-', Y: '-.--', Z: '--..',
};

/** A word in Morse, letter by letter (accents dropped): « PILE » → ['.--.', '..', '.-..', '.']. */
export function morse(word: string): string[] {
  return [...word.normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase()].map((c) => MORSE[c] ?? ''); // i18n-ignore
}

/** Mina's message, in the reader's language, one word per row (Morse has no case: the words are upper-cased for the checks). */
export function minaMessage(): string[] {
  return tr('Garde la pile').toUpperCase().split(/\s+/);
}

/** Dots and dashes drawn as small red marks, centred on (cx, y): what is sewn on the wall, what flashes in the dark. */
/** How wide a word of Morse is drawn at scale 1. */
export function morseWidth(letters: string[]): number {
  return letters.reduce((w, l) => w + [...l].reduce((a, c) => a + (c === '-' ? 7 : 3), 0) + 5, -5);
}

export function drawMorse(g: CanvasRenderingContext2D, letters: string[], cx: number, y: number, color: string, z = 1): void {
  const width = morseWidth(letters) * z;
  let x = Math.round(cx - width / 2);
  g.fillStyle = color;
  for (const l of letters) {
    for (const c of l) {
      g.fillRect(x, y, (c === '-' ? 5 : 2) * z, 2 * z);
      x += (c === '-' ? 7 : 3) * z;
    }
    x += 5 * z;
  }
}

export class CarouselScene implements Scene {
  private t = 0;
  private resolve: (() => void) | null = null;
  private readonly calm = fx.reduceFlashes;
  private readonly words = minaMessage();
  private readonly glitched = isDeleted('dodo');

  static play(): Promise<void> {
    const s = new CarouselScene();
    game.push(s);
    return new Promise((r) => {
      s.resolve = r;
    });
  }

  get length(): number {
    return INTRO + BEATS * BEAT + OUTRO;
  }

  /** The beat being played (-1 before the music, BEATS after it). */
  get beat(): number {
    const b = Math.floor((this.t - INTRO) / BEAT);
    return Math.max(-1, Math.min(BEATS, b));
  }

  /** The face on screen now (tests, bot). */
  get face(): DodoFace {
    const b = this.beat;
    return b < 0 ? 'neutre' : b >= BEATS ? (this.t < INTRO + BEATS * BEAT + 40 ? 'neutre' : 'regard') : FACES[b]!;
  }

  /** Whether a black frame with Morse is on screen now. */
  get flashing(): boolean {
    const b = this.beat;
    return !this.calm && FLASH_BEATS.includes(b) && (this.t - INTRO) % BEAT < 24;
  }

  update(): void {
    const t = this.t++;
    if (t === 0) {
      fx.setFade(0);
      audio.stopMusic(0.2);
    }
    if (t === 72) audio.sfx('drip', { vol: 0.8, pitch: 0.6 });
    if (t === INTRO) audio.playMusic('manege', { restart: true });
    if (t > INTRO && t < INTRO + BEATS * BEAT && (t - INTRO) % BEAT === 0 && FLASH_BEATS.includes(this.beat) && !this.calm) {
      audio.sfx('static', { vol: 0.35, pitch: 0.8 });
    }
    if (t === INTRO + BEATS * BEAT) audio.stopMusic(0);
    if (t === INTRO + BEATS * BEAT + 40) audio.sfx('heartbeat', { vol: 0.6, pitch: 0.7 });
    if (this.t >= this.length) {
      game.remove(this);
      const r = this.resolve;
      this.resolve = null;
      r?.();
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const t = this.t;
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    if (t < INTRO) return this.drawThread(g, t);
    const end = INTRO + BEATS * BEAT;
    if (this.flashing) {
      const i = FLASH_BEATS.indexOf(this.beat);
      return drawMorse(g, morse(this.words[i] ?? ''), CX, CY - Z, '#c8424f', Z);
    }
    // After the music: a moment still, then everything falls into the middle.
    const k = t < end + 100 ? 1 : Math.max(0, 1 - (t - end - 100) / 50);
    if (k <= 0) return;
    const turning = Math.min(t, end);
    // A dark red glow behind the head.
    const glow = g.createRadialGradient(CX, CY, 4, CX, CY, 46 * Z * k);
    glow.addColorStop(0, 'rgba(90,13,28,0.9)');
    glow.addColorStop(1, 'rgba(90,13,28,0)');
    g.fillStyle = glow;
    g.fillRect(CX - 50 * Z, CY - 50 * Z, 100 * Z, 100 * Z);
    // The rings, opposite ways; each thing stays upright and bobs a little.
    const ring = (n: number, rx: number, ry: number, speed: number, key: (i: number) => string): void => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (turning / (BEATS * BEAT)) * Math.PI * 2 * speed;
        const s = spr(key(i));
        const x = CX + Math.cos(a) * rx * k;
        const y = CY + Math.sin(a) * ry * k + Math.round(Math.sin(t * 0.08 + i) * (t < end ? Z : 0)) + (s.h * Z) / 2;
        drawSprite(g, s, Math.round(x), Math.round(y), { alpha: k, scaleX: Z, scaleY: Z });
      }
    };
    ring(14, 146, 76, 1, () => 'fx_manege_mouton');
    ring(12, 104, 60, -1, (i) => INNER[i % INNER.length]!);
    // The head: a little knock on every beat.
    const b = this.beat;
    const inBeat = (t - INTRO) % BEAT;
    const thump = b >= 0 && b < BEATS && inBeat < 4 ? 1 : 0;
    const hy = Math.round(CY + 32 * Z * k + thump * Z);
    if (b >= 0 && b < BEATS && HAND_BEATS.has(b) && k >= 1) {
      drawSprite(g, spr('fx_manege_main_g'), CX - 44 * Z, CY + 14 * Z, { scaleX: Z, scaleY: Z });
      drawSprite(g, spr('fx_manege_main_d'), CX + 44 * Z, CY + 14 * Z, { scaleX: Z, scaleY: Z });
    }
    this.drawHead(g, `fx_manege_${this.face}`, hy, k);
    if (this.calm && b >= 1 && b < BEATS && inBeat < 10 && FACES[b] !== FACES[b - 1]) {
      // « Réduire les flashs »: the face before fades out over the new one.
      this.drawHead(g, `fx_manege_${FACES[b - 1]!}`, hy, k * (1 - inBeat / 10));
    }
    if (this.calm && FLASH_BEATS.includes(b)) {
      drawMorse(g, morse(this.words[FLASH_BEATS.indexOf(b)] ?? ''), CX, H - 6, 'rgba(200,66,79,0.7)');
    }
  }

  private drawHead(g: CanvasRenderingContext2D, key: string, y: number, alpha: number): void {
    const s = spr(key);
    if (this.glitched) return drawGlitched(g, s, CX, y - (s.h * (Z - 1)) / 2, Math.floor(this.t / 6), { calm: this.calm });
    drawSprite(g, s, CX, y, { alpha, scaleX: Z, scaleY: Z });
  }

  /** The intro: a red thread comes down from the top, a drop falls from it. */
  private drawThread(g: CanvasRenderingContext2D, t: number): void {
    const len = Math.min(1, t / 60) * (CY - 30);
    g.fillStyle = '#c8424f';
    g.fillRect(CX, 0, 1, Math.round(len));
    if (t >= 60) {
      const y = CY - 30 + ((t - 60) / 30) ** 2 * 40;
      g.fillRect(CX - 1, Math.round(y), 3, 3);
      g.fillRect(CX, Math.round(y) + 3, 1, 1);
    }
  }
}

/**
 * A close-up of the wall of the seam (story/chapter6.ts morseWall): Mina's message sewn in red thread on the back of
 * the fabric, one word per row, big enough to be read — and copied down. Any button closes it.
 */
export class MorseCloseUp implements Scene {
  transparent = true;
  private t = 0;
  private resolve: (() => void) | null = null;
  readonly words = minaMessage();

  static show(): Promise<void> {
    const s = new MorseCloseUp();
    game.push(s);
    return new Promise((r) => {
      s.resolve = r;
    });
  }

  update(): void {
    this.t++;
    if (this.t > 30 && (input.pressed('a') || input.pressed('b') || input.pressed('menu'))) {
      audio.sfx('select', { vol: 0.5 });
      game.remove(this);
      input.consume();
      this.resolve?.();
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const a = Math.min(1, this.t / 12);
    g.globalAlpha = a;
    g.fillStyle = 'rgba(11,7,16,0.8)';
    g.fillRect(0, 0, W, H);
    // The fabric: coarse weave, seen from inside.
    const x0 = 40;
    const y0 = 26;
    const w = W - 80;
    const h = 108;
    g.fillStyle = '#5e5140';
    g.fillRect(x0, y0, w, h);
    g.fillStyle = '#6f6048';
    for (let x = x0; x < x0 + w; x += 3) g.fillRect(x, y0, 1, h);
    g.fillStyle = '#4c412f';
    for (let y = y0 + 1; y < y0 + h; y += 3) g.fillRect(x0, y, w, 1);
    g.strokeStyle = '#221a12';
    g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
    // One word per row, as big as the longest one allows; the thread a little darker under each stitch.
    const z = Math.max(1, Math.min(3, Math.floor((w - 16) / Math.max(...this.words.map((word) => morseWidth(morse(word)))))));
    this.words.forEach((word, i) => {
      const y = y0 + 22 + i * 30;
      drawMorse(g, morse(word), W / 2, y + 1, '#8e2a3a', z);
      drawMorse(g, morse(word), W / 2, y, '#c8424f', z);
    });
    g.globalAlpha = 1;
  }
}
