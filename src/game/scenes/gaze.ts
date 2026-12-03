import { audio } from '../../engine/audio';
import { H, W } from '../../engine/constants';
import { drawText, measure } from '../../engine/font';
import { fx } from '../../engine/fx';
import { game, type Scene } from '../../engine/game';
import type { Rect } from '../../engine/math';
import { tf, tr } from '../../i18n';
import { isDeleted } from '../files';
import { world } from '../overworld/world';
import { G } from '../state';

/*
 * Le regard de Dodo (2.2+; from the author's references: a surveillance overlay that names what it sees in a room).
 * Interlude III, back in bed after the bag, just before Dodo's only words of the night (« Tu vois ? Tu reviens
 * toujours. », story/real-nuit.ts › lastWordIII): for nine seconds, the bedroom as the plush on the pillow sees it.
 * The voice module records (« ● REC », a viewfinder, a battery nearly flat), and red boxes lock on to what Dodo
 * watches, one after the other:
 *   the nightlight (« PILE 3 % »), the window (« AUBE ? », sewn over with a red X: « NON » — the false dawn has just
 *   happened), the door (« SORTIE », sewn over: « PAS DE SORTIE »), the phone (« 0:41 », the call of the log), the cut
 *   photo (« QUI ? »), the clock (« TOUJOURS LA NUIT »), and last Noa, with a spinner: « SOMMEIL 12 % » … « 99 % ».
 * Then every box goes but Noa's (« EN SÉCURITÉ »), a last box frames the whole screen, the player's name under it
 * (« … AUSSI. »), and the picture cuts. With dodo.chr deleted, every label is static. Never once Dodo is silent for good
 * (meta.dodoSilent: the caller checks). Nothing flashes: the REC dot blinks once a second; with « Réduire les flashs »
 * the end fades instead of cutting on static.
 */

const RED = '#ff4a5a';
const INK = '#0b0710';
const PAPER = '#fffaf2';

type Where = { id: string } | { tile: [number, number, number, number] };

interface Mark {
  where: Where;
  /** French source (translated when drawn). */
  label: string;
  /** Frame it locks on. */
  at: number;
  side: 'up' | 'down' | 'right';
  /** Frame a red X is sewn over the box, and the label after it. */
  cross?: number;
  after?: string;
  /** Noa's box: a spinner and the sleep count. */
  spinner?: boolean;
}

const MARKS: Mark[] = [
  { where: { id: 'veilleuse' }, label: 'PILE 3 %', at: 40, side: 'up' },
  { where: { tile: [11, 1, 1, 1] }, label: 'AUBE ?', at: 92, side: 'right', cross: 150, after: 'NON' },
  { where: { tile: [8, 1, 1, 2] }, label: 'SORTIE', at: 124, side: 'up', cross: 186, after: 'PAS DE SORTIE' },
  { where: { id: 'phone' }, label: '0:41', at: 170, side: 'right' },
  { where: { id: 'n_photo' }, label: 'QUI ?', at: 214, side: 'right' },
  { where: { id: 'n_horloge' }, label: 'TOUJOURS LA NUIT', at: 252, side: 'down' },
  { where: { id: 'player' }, label: 'NOA', at: 296, side: 'down', spinner: true },
];
/** Noa's sleep count runs from 12 % to 99 % between these frames. */
const SLEEP_FROM = 316;
const SLEEP_TO = 420;
/** Every box but Noa's goes, one after the other; then Noa is « EN SÉCURITÉ ». */
const CLEAR = 430;
const SAFE = 452;
/** The last box: the whole screen, the player's name under it. */
const YOU = 476;
const END = 560;
/** Frames per typed character. */
const TYPE = 2;
const LOCK = 8;
const SEW = 12;

export class GazeScene implements Scene {
  readonly transparent = true;
  /** The room goes on under the lens (rain, dust, the nightlight). */
  readonly passthrough = true;
  private t = 0;
  private resolve: (() => void) | null = null;
  private readonly calm = fx.reduceFlashes;
  private readonly glitched = isDeleted('dodo');

  static play(): Promise<void> {
    const s = new GazeScene();
    game.push(s);
    return new Promise((r) => {
      s.resolve = r;
    });
  }

  get length(): number {
    return END + (this.calm ? 24 : 8);
  }

  /** The boxes on screen now (tests, bot). */
  get marks(): Mark[] {
    return MARKS.filter((m, i) => this.t >= m.at && this.alphaOf(m, i) > 0);
  }

  /** The labels on screen now, as drawn (static when dodo.chr is deleted). */
  labels(): string[] {
    const out = MARKS.map((m, i) => (this.t >= m.at && this.alphaOf(m, i) > 0 ? this.textOf(m) : '')).filter(Boolean);
    if (this.t >= YOU) out.push(this.youText());
    return out;
  }

  update(): void {
    const t = this.t++;
    if (t === 0) {
      audio.sfx('beep', { vol: 0.35, pitch: 1.7 });
      audio.sfx('buzz', { vol: 0.12, pitch: 0.5 });
    }
    for (const m of MARKS) {
      if (t === m.at) audio.sfx('beep', { vol: 0.22, pitch: m.spinner ? 0.9 : 1.4 });
      if (t === m.cross) audio.sfx('stitch', { vol: 0.5, pitch: 0.8 });
      if (t > m.at + LOCK && t < m.at + LOCK + this.textOf(m).length * TYPE && (t - m.at) % (TYPE * 2) === 0) audio.sfx('blip', { vol: 0.08, pitch: 1.6 });
    }
    if (t === SAFE) audio.sfx('heal', { vol: 0.25, pitch: 0.6 });
    if (t === YOU) audio.sfx('heartbeat', { vol: 0.5, pitch: 0.8 });
    if (t === END && !this.calm) {
      audio.sfx('static', { vol: 0.3, pitch: 1.3 });
      fx.pulseGlitch(8);
    }
    if (this.t >= this.length) {
      game.remove(this);
      const r = this.resolve;
      this.resolve = null;
      r?.();
    }
  }

  /** A mark's box on screen, padded. */
  private rectOf(m: Mark): Rect | null {
    const r = 'id' in m.where ? world.screenRect(m.where.id) : world.tileScreenRect(...m.where.tile);
    return r && { x: r.x - 2, y: r.y - 2, w: r.w + 4, h: r.h + 4 };
  }

  /** How visible a mark is (they go one after the other from CLEAR, Noa's stays). */
  private alphaOf(m: Mark, i: number): number {
    if (m.spinner) return 1;
    const goes = CLEAR + i * 3;
    return this.t < goes ? 1 : Math.max(0, 1 - (this.t - goes) / 10);
  }

  /** The label of a mark now (French source picked by time, then translated). */
  private textOf(m: Mark): string {
    let s: string;
    if (m.spinner) {
      const k = Math.max(0, Math.min(1, (this.t - SLEEP_FROM) / (SLEEP_TO - SLEEP_FROM)));
      s = this.t >= SAFE ? tr('EN SÉCURITÉ') : this.t >= SLEEP_FROM ? tf('SOMMEIL {0} %', Math.round(12 + 87 * (1 - (1 - k) ** 2))) : tr(m.label);
    } else s = tr(m.cross !== undefined && this.t >= m.cross + SEW && m.after ? m.after : m.label);
    return this.glitched ? this.noise(s) : s;
  }

  private youText(): string {
    const name = (G.state.playerName || '…').toUpperCase();
    const s = tf('{0} AUSSI.', name);
    return this.glitched ? this.noise(s) : s;
  }

  /** Static instead of letters (dodo.chr deleted): the same length, re-rolled a few times a second. */
  private noise(s: string): string {
    const seed = Math.floor(this.t / 6);
    let i = 0;
    return [...s].map((ch) => (/[\p{L}\p{N}]/u.test(ch) ? ['▓', '█', '░'][(seed + i++ * 7) % 3]! : ch)).join('');
  }

  /** The label as typed so far: typed again after a cross, and when Noa is « EN SÉCURITÉ »; the count is live. */
  private typed(m: Mark): string {
    const full = this.textOf(m);
    if (m.spinner && this.t >= SLEEP_FROM && this.t < SAFE) return full;
    let from = m.at + LOCK;
    if (m.cross !== undefined && m.after && this.t >= m.cross + SEW) from = m.cross + SEW;
    if (m.spinner && this.t >= SAFE) from = SAFE;
    return [...full].slice(0, Math.max(0, Math.floor((this.t - from) / TYPE))).join('');
  }

  draw(g: CanvasRenderingContext2D): void {
    const t = this.t;
    const fade = this.calm && t > END ? Math.max(0, 1 - (t - END) / 24) : t > END ? 0 : 1;
    if (fade <= 0) return;
    g.save();
    g.globalAlpha = fade;
    // The lens: a red cast, scanlines, a band of light going down, darker corners.
    g.fillStyle = 'rgba(110, 0, 24, 0.16)';
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
    const band = ((t * 0.9) % (H + 40)) - 20;
    g.fillStyle = 'rgba(255, 120, 130, 0.05)';
    g.fillRect(0, Math.round(band), W, 6);
    const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
    this.drawViewfinder(g);
    MARKS.forEach((m, i) => {
      if (t < m.at) return;
      const a = this.alphaOf(m, i);
      if (a <= 0) return;
      const r = this.rectOf(m);
      if (!r) return;
      g.globalAlpha = fade * a;
      this.drawMark(g, m, r);
    });
    g.globalAlpha = fade;
    if (t >= YOU) this.drawYou(g);
    g.restore();
  }

  private drawViewfinder(g: CanvasRenderingContext2D): void {
    const t = this.t;
    g.fillStyle = PAPER;
    const m = 6;
    const L = 10;
    for (const [x, y, dx, dy] of [[m, m, 1, 1], [W - m - 1, m, -1, 1], [m, H - m - 1, 1, -1], [W - m - 1, H - m - 1, -1, -1]] as const) {
      g.fillRect(dx > 0 ? x : x - L + 1, y, L, 1);
      g.fillRect(x, dy > 0 ? y : y - L + 1, 1, L);
    }
    // « ● REC »: once a second (never faster).
    if (t % 60 < 40) drawText(g, '●', m + 6, m + 4, { color: RED });
    drawText(g, 'REC', m + 14, m + 4, { color: PAPER });
    // The battery of the voice module: one bar left, blinking once the boxes go.
    const bx = W - m - 22;
    const by = m + 4;
    g.fillStyle = PAPER;
    g.fillRect(bx, by, 14, 1);
    g.fillRect(bx, by + 6, 14, 1);
    g.fillRect(bx, by, 1, 7);
    g.fillRect(bx + 13, by, 1, 7);
    g.fillRect(bx + 14, by + 2, 2, 3);
    if (t < CLEAR || t % 60 < 30) {
      g.fillStyle = RED;
      g.fillRect(bx + 2, by + 2, 2, 3);
    }
  }

  private drawMark(g: CanvasRenderingContext2D, m: Mark, target: Rect): void {
    const t = this.t;
    // Locking on: the box closes in from wider.
    const k = Math.min(1, (t - m.at) / LOCK);
    const grow = Math.round((1 - k) * 10);
    const r = { x: target.x - grow, y: target.y - grow, w: target.w + grow * 2, h: target.h + grow * 2 };
    g.fillStyle = RED;
    g.fillRect(r.x, r.y, r.w, 1);
    g.fillRect(r.x, r.y + r.h - 1, r.w, 1);
    g.fillRect(r.x, r.y, 1, r.h);
    g.fillRect(r.x + r.w - 1, r.y, 1, r.h);
    // A red X sewn across, stitch by stitch.
    if (m.cross !== undefined && t >= m.cross) {
      const p = Math.min(1, (t - m.cross) / SEW);
      const n = Math.max(r.w, r.h);
      for (let s = 0; s < n * p; s++) {
        if (s % 3 === 2) continue;
        const u = s / n;
        g.fillRect(Math.round(r.x + u * (r.w - 1)), Math.round(r.y + u * (r.h - 1)), 1, 1);
        g.fillRect(Math.round(r.x + r.w - 1 - u * (r.w - 1)), Math.round(r.y + u * (r.h - 1)), 1, 1);
      }
    }
    if (k < 1) return;
    const text = this.typed(m);
    if (!text) return;
    const w = measure(text);
    // (Text is drawn from its line box: the capitals sit 3 px under y.)
    let lx = r.x;
    let ly = r.y - 12;
    if (m.side === 'down') ly = r.y + r.h;
    if (m.side === 'right') {
      lx = r.x + r.w + 3;
      ly = r.y + Math.round(r.h / 2) - 6;
    }
    lx = Math.max(4, Math.min(W - 4 - w, lx));
    g.fillStyle = 'rgba(11, 7, 16, 0.7)';
    g.fillRect(lx - 2, ly + 1, w + 4, 11);
    drawText(g, text, lx, ly, { color: RED, shadow: null });
    if (m.spinner && t < SAFE) {
      // The spinner, right of the box: eight dots, one lit, going round.
      const cx = r.x + r.w + 10;
      const cy = r.y + Math.round(r.h / 2);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const lit = (Math.floor(t / 5) - i + 8) % 8;
        g.fillStyle = lit === 0 ? RED : lit < 3 ? 'rgba(255, 74, 90, 0.6)' : 'rgba(255, 74, 90, 0.25)';
        g.fillRect(Math.round(cx + Math.cos(a) * 6) - 1, Math.round(cy + Math.sin(a) * 6) - 1, 2, 2);
      }
    }
  }

  private drawYou(g: CanvasRenderingContext2D): void {
    const t = this.t;
    const k = Math.min(1, (t - YOU) / LOCK);
    const inset = Math.round(3 + (1 - k) * 14);
    g.fillStyle = RED;
    g.fillRect(inset, inset, W - inset * 2, 1);
    g.fillRect(inset, H - inset - 1, W - inset * 2, 1);
    g.fillRect(inset, inset, 1, H - inset * 2);
    g.fillRect(W - inset - 1, inset, 1, H - inset * 2);
    if (k < 1) return;
    const full = this.youText();
    const text = [...full].slice(0, Math.max(0, Math.floor((t - YOU - LOCK) / TYPE))).join('');
    if (!text) return;
    const w = measure(text);
    const lx = Math.round(W / 2 - w / 2);
    const ly = H - 21;
    g.fillStyle = INK;
    g.fillRect(lx - 3, ly + 1, w + 6, 11);
    drawText(g, text, lx, ly, { color: RED, shadow: null });
  }
}
