import type { Channel, Track } from '../engine/audio';

/**
 * Procedural soundtrack of VEILLEUSE.
 *
 * Every piece is built around the leitmotif « La Berceuse de la Veilleuse » (C major, 3/4, eighth notes,
 * 6 steps per bar). Small helpers below turn chord symbols and note lists into tracker patterns
 * (see src/engine/audio.ts): one token per step, `-` holds, `.` rests, `+` stacks a chord, `x` hits a drum.
 */

// ---------------------------------------------------------------------------
// Note helpers
// ---------------------------------------------------------------------------

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function toMidi(n: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  if (!m) throw new Error(`bad note ${n}`);
  return PC[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3]!, 10) + 1) * 12;
}

function toName(m: number): string {
  return `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
}

/** Maps every note of a pattern (chords included) through `f`. */
function mapNotes(pattern: string, f: (m: number) => number): string {
  return pattern
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => (/^[A-G]/.test(tok) ? tok.split('+').map((n) => toName(f(toMidi(n)))).join('+') : tok))
    .join(' ');
}

const transpose = (p: string, semis: number): string => (semis ? mapNotes(p, (m) => m + semis) : p);

/** Turns a C-major line into C natural minor (E→Eb, A→Ab, B→Bb). */
const toMinor = (p: string): string => mapNotes(p, (m) => ([4, 9, 11].includes(((m % 12) + 12) % 12) ? m - 1 : m));

/** Harmonic minor: like toMinor but keeps the leading tone (B natural). */
const toHarmonicMinor = (p: string): string => mapNotes(p, (m) => ([4, 9].includes(((m % 12) + 12) % 12) ? m - 1 : m));

const join = (...parts: string[]): string => parts.join(' | ');
const rep = (p: string, n: number): string => Array.from({ length: n }, () => p).join(' | ');
const rest = (steps: number): string => Array.from({ length: steps }, () => '.').join(' ');
const hold = (note: string, steps: number): string => [note, ...Array.from({ length: steps - 1 }, () => '-')].join(' ');

// ---------------------------------------------------------------------------
// Chords
// ---------------------------------------------------------------------------

const CHORD_TONES: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  dim: [0, 3, 6],
  sus4: [0, 5, 7],
  sus2: [0, 2, 7],
  add9: [0, 4, 7, 14],
  m9: [0, 3, 7, 10, 14],
};

/** Parses "Am", "G7", "Fmaj7", "C#m", "Bb" into [root pitch class, intervals]. */
function chord(sym: string): [number, number[]] {
  const m = /^([A-G])([#b]?)(.*)$/.exec(sym);
  if (!m) throw new Error(`bad chord ${sym}`);
  const root = PC[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const tones = CHORD_TONES[m[3]!];
  if (!tones) throw new Error(`bad chord quality ${sym}`);
  return [(root + 12) % 12, tones];
}

/** Chord tones as midi numbers, root placed in `octave`. */
function voicing(sym: string, octave: number): number[] {
  const [root, tones] = chord(sym);
  const base = root + (octave + 1) * 12;
  return tones.map((t) => base + t);
}

/** Sustained chords: one chord per `steps` steps. */
function padLine(chords: string[], octave: number, steps: number): string {
  return chords.map((c) => hold(voicing(c, octave).map(toName).join('+'), steps)).join(' | ');
}

/**
 * Generic per-chord figure. Figure tokens: R (root), 3, 5, 7 (chord tones by index 0..3), 8 (root an octave up),
 * L (root an octave down), '-' hold, '.' rest, 'C' (whole chord stacked).
 */
function figure(chords: string[], octave: number, fig: string): string {
  const toks = fig.split(/\s+/).filter(Boolean);
  return chords
    .map((c) => {
      const v = voicing(c, octave);
      return toks
        .map((t) => {
          switch (t) {
            case 'R':
              return toName(v[0]!);
            case '3':
              return toName(v[1]!);
            case '5':
              return toName(v[2]!);
            case '7':
              return toName(v[3] ?? v[0]! + 12);
            case '8':
              return toName(v[0]! + 12);
            case '10':
              return toName(v[1]! + 12);
            case 'L':
              return toName(v[0]! - 12);
            case 'C':
              return v.map(toName).join('+');
            default:
              return t;
          }
        })
        .join(' ');
    })
    .join(' | ');
}

/** Drum line from a one-bar pattern of x / X / . repeated `bars` times. */
const drums = (bar: string, bars: number): string => rep(bar, bars);

// ---------------------------------------------------------------------------
// The leitmotif (C major, 3/4, 6 eighth-note steps per bar)
// ---------------------------------------------------------------------------

const LULLABY_A = [
  'E5 - - D5 C5 -',
  'D5 - - E5 G5 -',
  'A5 - G5 E5 - -',
  'D5 - - - - -',
  'E5 - - D5 C5 -',
  'D5 - - E5 C5 -',
  'B4 - C5 D5 - G4',
  'C5 - - - - -',
].join(' | ');

const LULLABY_B = [
  'A5 - - G5 E5 -',
  'F5 - - E5 D5 -',
  'G5 - - F5 D5 -',
  'E5 - - - - -',
  'A5 - - G5 E5 -',
  'F5 - E5 D5 - C5',
  'D5 - - G4 B4 D5',
  'C5 - - - - -',
].join(' | ');

const LULLABY = join(LULLABY_A, LULLABY_B);
/** The leitmotif's melody as a tracker pattern (the music-box teeth of chapter 6 play it note by note). */
export const LULLABY_PATTERN = LULLABY;
const CH_A = ['C', 'G', 'Am', 'G', 'C', 'G', 'G7', 'C'];
const CH_B = ['F', 'Dm', 'G7', 'C', 'F', 'Dm', 'G7', 'C'];
const CH_LULLABY = [...CH_A, ...CH_B];
/** Night shift / Le Réveil (bonus chapter): A minor. */
const GARDE_CHORDS = ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E'];
/** La Vitre (chapter 5): the lullaby's chords in C minor (harmonic: G major on the dominant), spelled for chord(). */
const VITRE_CHORDS = ['Cm', 'G', 'G#', 'G', 'Cm', 'G', 'G7', 'Cm', 'Fm', 'Fm', 'G7', 'Cm', 'Fm', 'G#', 'G7', 'Cm'];

/** Same melody in 4/4 (8 eighth-note steps per bar): each 3/4 bar stretched with a dotted feel. */
const LULLABY_44_A = [
  'E5 - - D5 C5 - - -',
  'D5 - - E5 G5 - - -',
  'A5 - G5 - E5 - - -',
  'D5 - - - - - . .',
  'E5 - - D5 C5 - - -',
  'D5 - - E5 C5 - - -',
  'B4 - C5 - D5 - G4 -',
  'C5 - - - - - . .',
].join(' | ');

const LULLABY_44_B = [
  'A5 - - G5 E5 - - -',
  'F5 - - E5 D5 - - -',
  'G5 - - F5 D5 - - -',
  'E5 - - - - - . .',
  'A5 - - G5 E5 - - -',
  'F5 - E5 - D5 - C5 -',
  'D5 - - G4 B4 - D5 -',
  'C5 - - - - - . .',
].join(' | ');

const ch = (inst: Channel['inst'], pattern: string, o: Omit<Channel, 'inst' | 'pattern'> = {}): Channel => ({ inst, pattern, ...o });
/** Replaces whole bars of a pattern with rests (a voice that cuts out, like a bad phone line). */
const dropBars = (p: string, bars: number[]): string =>
  p
    .split(' | ')
    .map((b, i) => (bars.includes(i) ? rest(b.split(/\s+/).filter(Boolean).length) : b))
    .join(' | ');

// ---------------------------------------------------------------------------
// Boss themes (2.2): fast fights, each built on the lullaby
// ---------------------------------------------------------------------------

/** The village (chapter 1): its chords and its bell tune (village, village_v2). */
const VILLAGE_CHORDS = ['F', 'Bb', 'F', 'C', 'Gm7', 'C7', 'F', 'F', 'F', 'Bb', 'Dm', 'C', 'Gm7', 'C7', 'C7', 'F'].map(fixFlat);
const VILLAGE_TUNE = join(
  'A5 - G5 - F5 - C5 -',
  'D5 - - - C5 - - -',
  'A5 - G5 - F5 - A5 -',
  'G5 - - - - - . .',
  'Bb5 - A5 - G5 - F5 -',
  'G5 - - - E5 - C5 -',
  'F5 - G5 - A5 - C6 -',
  'A5 - - - - - . .',
  'A5 - G5 - F5 - C5 -',
  'D5 - - - C5 - - -',
  'D5 - E5 - F5 - A5 -',
  'G5 - - - - - . .',
  'Bb5 - A5 - G5 - F5 -',
  'E5 - - - G5 - C5 -',
  'E5 - - - G5 - E5 -',
  'F5 - - - - - . .',
);
/** The pencil forest (chapter 2): D dorian chords and the flute tune (forest, clairiere). */
const FOREST_CHORDS = ['Dm7', 'Em7', 'Fmaj7', 'Em7', 'Dm7', 'Em7', 'Cmaj7', 'Dm7', 'Gm7', 'Am7', 'Fmaj7', 'Em7', 'Dm7', 'Em7', 'Cmaj7', 'Dm7'];
const FOREST_TUNE = join(
  rest(8),
  rest(8),
  'A5 - - G5 F5 - - -',
  'E5 - - F5 G5 - - -',
  'A5 - G5 - E5 - - -',
  'D5 - - - - - . .',
  'F5 - - E5 D5 - - -',
  'E5 - - - - - . .',
  'D6 - - C6 A5 - - -',
  'C6 - - A5 G5 - - -',
  'A5 - G5 - F5 - - -',
  'E5 - - - - - . .',
  'F5 - - E5 D5 - - -',
  'E5 - F5 - G5 - E5 -',
  'C5 - - D5 E5 - - -',
  'D5 - - - - - . .',
);
/** The paper hospital (chapter 3): the lullaby's chords in C minor, two bars each. */
const HOSPITAL_CHORDS = ['Cm', 'Cm', 'Ab', 'Ab', 'Fm', 'Fm', 'G', 'G', 'Cm', 'Cm', 'Ab', 'Ab', 'Fm', 'Fm', 'G', 'G'].map(fixFlat);
/** The garden (epilogue): the lullaby's chords, in G major. */
const GARDEN_CHORDS = CH_LULLABY.map((c) => transposeChord(c, -5));
/** Le Petit Bazar (epilogue). */
const BAZAR_CHORDS = ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm7', 'G7', 'F', 'G', 'Em', 'Am', 'Dm7', 'G7', 'C', 'C'];
/** The owl's library (chapter 2): the forest's D dorian, slower, with ninths. */
const LIBRARY_CHORDS = ['Dm9', 'Gm7', 'Cmaj7', 'Fmaj7', 'Dm9', 'Bbmaj7', 'Em7', 'A7', 'Dm9', 'Gm7', 'Cmaj7', 'Fmaj7', 'Bbmaj7', 'Gm7', 'A7', 'Dm9'].map(fixFlat);

/** « Fil rouge » (La Couseuse): the night shift's A minor, then a second half that climbs. */
const FIL_CHORDS = [...GARDE_CHORDS, 'F', 'G', 'Em', 'Am', 'Dm', 'E', 'Am', 'E'];
/** The lullaby's head (E D C · D E G · A G E · D), sped up and syncopated, an octave higher from bar 9. */
const FIL_LEAD = join(
  'E5 - - - D5 - C5 - . . C5 - D5 - E5 -',
  'F5 - - - E5 - C5 - A4 - - - . . C5 -',
  'G5 - - - E5 - G5 - A5 - G5 - E5 - D5 -',
  'D5 - - - - - . . B4 - D5 - G5 - - -',
  'E5 - - - D5 - C5 - . . C5 - D5 - E5 -',
  'F5 - - - A5 - - - G5 - F5 - E5 - D5 -',
  'F5 - E5 - D5 - F5 - A5 - - - G5 - F5 -',
  'E5 - - - - - - - G#5 - - - B5 - - -',
  'A5 - - - C6 - - - A5 - G5 - F5 - - -',
  'G5 - - - B5 - - - D6 - - - B5 - - -',
  'E6 - - - D6 - B5 - G5 - - - E5 - G5 -',
  'A5 - - - - - G5 - E5 - - - C5 - E5 -',
  'D5 - F5 - A5 - D6 - C6 - A5 - F5 - A5 -',
  'G#5 - - - B5 - - - E6 - - - D6 - B5 -',
  'C6 - B5 - A5 - E5 - C6 - B5 - A5 - E5 -',
  'G#5 - - - - - - - E5 - G#5 - B5 - - -',
);

/** « Cauchemar » (Le Petit Homme): D minor, a toy tyrant's march. */
const CAU_CHORDS = ['Dm', 'Dm', 'A#', 'A', 'Dm', 'Dm', 'Gm', 'A', 'Gm', 'C', 'F', 'A#', 'Gm', 'A', 'Dm', 'A7'];
/** A lead that circles D with its leading tone (C#), then climbs by thirds. */
const CAU_LEAD = join(
  'D5 - A4 - D5 - F5 - E5 - D5 - C#5 - D5 -',
  'F5 - - - E5 - D5 - A4 - - - . . A4 -',
  'A#4 - D5 - F5 - A#5 - A5 - F5 - D5 - F5 -',
  'E5 - - - C#5 - - - A4 - - - . . . .',
  'D6 - A5 - D6 - F6 - E6 - D6 - C#6 - D6 -',
  'F6 - - - E6 - D6 - A5 - - - . . A5 -',
  'G5 - A#5 - D6 - G6 - F6 - D6 - A#5 - G5 -',
  'A5 - - - G5 - F5 - E5 - - - C#5 - - -',
  'D5 - - - A#4 - G4 - A#4 - D5 - G5 - - -',
  'E5 - - - C5 - G4 - C5 - E5 - G5 - - -',
  'A5 - - - F5 - C5 - F5 - A5 - C6 - - -',
  'D6 - - - A#5 - F5 - A#5 - D6 - F6 - - -',
  'G6 - F6 - D6 - A#5 - G5 - A#5 - D6 - - -',
  'C#6 - - - E6 - - - A5 - - - G5 - - -',
  'F5 - E5 - D5 - A4 - D5 - F5 - A5 - D6 -',
  'C#6 - - - - - - - . . . . . . . .',
);

/** Eighth-note steps → sixteenth-note steps (the same melody at twice the step rate). */
const stretch = (p: string): string =>
  p
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => (t === '|' ? t : `${t} ${t === '.' ? '.' : '-'}`))
    .join(' ');
/** « Reste » (Dodo, the final battle): the whole lullaby in harmonic C minor, the B part an octave up. */
const RESTE_LEAD = join(stretch(toHarmonicMinor(LULLABY_44_A)), transpose(stretch(toHarmonicMinor(LULLABY_44_B)), 12));

// ---------------------------------------------------------------------------
// Tracks
// ---------------------------------------------------------------------------

export const TRACKS: Record<string, Track> = {
  /** Title — the lullaby on a music box, warm pad, low heartbeat bass. 16 bars of 3/4, A then B. */
  title: {
    bpm: 66,
    stepsPerBeat: 2,
    vol: 0.85,
    channels: [
      ch('musicbox', LULLABY, { vol: 0.75, reverb: 0.55 }),
      ch('pad', padLine(CH_LULLABY, 3, 6), { vol: 0.32, reverb: 0.6 }),
      ch('triangle', figure(CH_LULLABY, 2, 'R - - - - .'), { vol: 0.35 }),
      ch('bell', rep(join('C6 - - - - -', rest(6), rest(6), rest(6)), 4), { vol: 0.12, reverb: 0.8 }),
    ],
  },

  /** Noa's room at night — slow piano arpeggios in A minor, lullaby fragments falling apart. 16 bars 3/4. */
  room: {
    bpm: 60,
    stepsPerBeat: 2,
    vol: 0.8,
    channels: [
      ch('piano', figure(['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E', 'Am', 'F', 'C', 'G', 'F', 'Dm', 'E', 'Am'], 3, 'R 5 8 10 8 5'), {
        vol: 0.4,
        reverb: 0.5,
      }),
      ch(
        'piano',
        join(
          rest(6),
          rest(6),
          'E5 - - D5 C5 -',
          'D5 - - - - -',
          rest(6),
          rest(6),
          'C5 - - B4 A4 -',
          'G#4 - - - - -',
          rest(6),
          'A5 - - G5 E5 -',
          'F5 - - E5 D5 -',
          'D5 - - - - -',
          rest(6),
          'C5 - - B4 A4 -',
          'B4 - - G#4 - -',
          'A4 - - - - -',
        ),
        { vol: 0.32, reverb: 0.6 },
      ),
      ch('pad', padLine(['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E', 'Am', 'F', 'C', 'G', 'F', 'Dm', 'E', 'Am'], 2, 6), { vol: 0.16, reverb: 0.5 }),
    ],
  },

  /** Almost silence (name entry): a handful of music-box notes very far apart. 16 bars 3/4. */
  room_quiet: {
    bpm: 50,
    stepsPerBeat: 2,
    vol: 0.7,
    channels: [
      ch(
        'musicbox',
        join(
          'E5 - - - - -',
          rest(6),
          'D5 - - - - -',
          rest(6),
          'C5 - - - - -',
          rest(6),
          rest(6),
          rest(6),
          'A4 - - - - -',
          rest(6),
          'G4 - - - - -',
          rest(6),
          'C5 - - - - -',
          rest(6),
          rest(6),
          rest(6),
        ),
        { vol: 0.5, reverb: 0.8 },
      ),
      ch('pad', padLine(['C', 'C', 'G', 'G', 'Am', 'Am', 'G', 'G', 'F', 'F', 'C', 'C', 'Am', 'Am', 'G', 'G'], 3, 6), { vol: 0.12, reverb: 0.7 }),
    ],
  },

  /** Grey daytime apartment — 4/4, piano and pad in A minor, the lullaby slowed into minor. 16 bars. */
  interlude: {
    bpm: 72,
    stepsPerBeat: 2,
    vol: 0.8,
    channels: [
      ch('piano', figure(['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E', 'Dm', 'Am', 'F', 'E', 'Dm', 'Am', 'E', 'Am'], 3, 'R 5 8 5 10 5 8 5'), {
        vol: 0.32,
        reverb: 0.45,
      }),
      ch('piano', transpose(toHarmonicMinor(LULLABY_44_A), -3) + ' | ' + transpose(toHarmonicMinor(LULLABY_44_A), -3), { vol: 0.34, reverb: 0.55 }),
      ch('pad', padLine(['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E', 'Dm', 'Am', 'F', 'E', 'Dm', 'Am', 'E', 'Am'], 3, 8), { vol: 0.15, reverb: 0.6 }),
      ch('bass', figure(['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E', 'Dm', 'Am', 'F', 'E', 'Dm', 'Am', 'E', 'Am'], 2, 'R - - - 5 - - -'), { vol: 0.3 }),
    ],
  },

  /** Meadow — a lilting chiptune waltz on the lullaby, bouncy bass, plucked chords. 32 bars 3/4 (A B, A' B'). */
  meadow: {
    bpm: 112,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('pulse25', join(LULLABY, transpose(LULLABY, 12)), { vol: 0.42 }),
      ch('pluck', rep(figure(CH_LULLABY, 4, '. . C . C .'), 2), { vol: 0.2 }),
      ch('bass', rep(figure(CH_LULLABY, 2, 'R - 5 - 5 -'), 2), { vol: 0.45 }),
      ch('triangle', join(rep(rest(6), 16), rep(join('G5 - - E5 - -', 'B5 - - G5 - -', 'C6 - - A5 - -', 'B5 - - - - -'), 4)), {
        vol: 0.2,
      }),
      ch('kick', drums('x . . . . .', 32), { vol: 0.35 }),
      ch('hat', drums('. . x . x .', 32), { vol: 0.25 }),
    ],
  },


  /** Chaussette's shop — bouncy G major with a cheeky square lead, 16th steps. 8 bars. */
  shop: {
    bpm: 118,
    stepsPerBeat: 4,
    vol: 0.7,
    channels: [
      ch(
        'square',
        join(
          'G5 - . B5 D6 - . B5 C6 - A5 - G5 - . .',
          'E5 - . G5 A5 - G5 - E5 - D5 - . . . .',
          'C5 - . E5 G5 - . E5 F#5 - A5 - D6 - . .',
          'C6 - B5 - A5 - F#5 - G5 - - - . . . .',
          'G5 - . B5 D6 - . B5 C6 - A5 - G5 - . .',
          'E5 - . G5 A5 - G5 - E5 - D5 - . . . .',
          'C5 - E5 - A5 - G5 - F#5 - A5 - C6 - B5 -',
          'G5 - - - D5 - - - G5 - - - . . . .',
        ),
        { vol: 0.28 },
      ),
      ch('pluck', figure(['G', 'Em', 'C', 'D7', 'G', 'Em', 'Am', 'D7'], 4, '. . C . . . C . . . C . . . C .'), { vol: 0.18 }),
      ch('bass', figure(['G', 'Em', 'C', 'D7', 'G', 'Em', 'Am', 'D7'], 2, 'R - . . 5 - . . R - . . 5 - 3 -'), { vol: 0.42 }),
      ch('kick', drums('x . . . . . . . x . . . . . . .', 8), { vol: 0.35 }),
      ch('snare', drums('. . . . x . . . . . . . x . . .', 8), { vol: 0.25 }),
      ch('hat', drums('x . x . x . x . x . x . x . x .', 8), { vol: 0.12 }),
    ],
  },

  /** Mina's theme — playful, bright D major, the lullaby in a skipping 4/4. 16 bars. */
  mina: {
    bpm: 126,
    stepsPerBeat: 2,
    vol: 0.72,
    channels: [
      ch('pulse12', transpose(join(LULLABY_44_A, LULLABY_44_B), 2), { vol: 0.3 }),
      ch('pluck', figure(['D', 'A', 'Bm', 'A', 'D', 'A', 'A7', 'D', 'G', 'Em', 'A7', 'D', 'G', 'Em', 'A7', 'D'], 4, 'R 3 5 3 8 5 3 5'), { vol: 0.16 }),
      ch('bass', figure(['D', 'A', 'Bm', 'A', 'D', 'A', 'A7', 'D', 'G', 'Em', 'A7', 'D', 'G', 'Em', 'A7', 'D'], 2, 'R - 5 - 8 - 5 -'), { vol: 0.38 }),
      ch('kick', drums('x . . . x . . .', 16), { vol: 0.28 }),
      ch('hat', drums('. . x . . . x x', 16), { vol: 0.14 }),
    ],
  },

  /** Battle — driving A minor, 16th steps, square lead quoting the lullaby in minor. 16 bars. */
  battle: {
    bpm: 140,
    stepsPerBeat: 4,
    vol: 0.7,
    channels: [
      ch(
        'square',
        join(
          'E5 - - - D5 - C5 - D5 - - - E5 - G5 -',
          'A5 - - - G5 - E5 - D5 - - - . . . .',
          'E5 - - - D5 - C5 - D5 - - - E5 - C5 -',
          'B4 - C5 - D5 - G4 - A4 - - - . . . .',
          'A5 - - - G5 - E5 - F5 - - - E5 - D5 -',
          'G5 - - - F5 - D5 - E5 - - - . . E5 F5',
          'G5 - A5 - B5 - C6 - B5 - A5 - G#5 - E5 -',
          'A5 - - - - - - - . . . . A4 B4 C5 D5',
          'E5 - - - D5 - C5 - D5 - - - E5 - G5 -',
          'A5 - - - G5 - E5 - D5 - - - . . . .',
          'C6 - - - B5 - A5 - B5 - - - C6 - D6 -',
          'E6 - - - D6 - C6 - B5 - - - . . . .',
          'A5 - - - G5 - E5 - F5 - - - E5 - D5 -',
          'G5 - - - F5 - D5 - E5 - - - . . E5 F5',
          'G#5 - - - B5 - - - E6 - - - D6 - B5 -',
          'A5 - - - - - - - . . . . . . . .',
        ),
        { vol: 0.3 },
      ),
      ch('pulse12', figure(['Am', 'Am', 'Am', 'E', 'F', 'Dm', 'E', 'Am', 'Am', 'Am', 'Am', 'E', 'F', 'Dm', 'E', 'Am'], 4, 'R 3 5 8 R 3 5 8 R 3 5 8 R 3 5 8'), {
        vol: 0.12,
      }),
      ch('bass', figure(['Am', 'Am', 'Am', 'E', 'F', 'Dm', 'E', 'Am', 'Am', 'Am', 'Am', 'E', 'F', 'Dm', 'E', 'Am'], 2, 'R - 8 - R - 8 - R - 8 - 5 - 8 -'), {
        vol: 0.45,
      }),
      ch('kick', drums('x . . . . . . . x . x . . . . .', 16), { vol: 0.4 }),
      ch('snare', drums('. . . . x . . . . . . . x . . x', 16), { vol: 0.28 }),
      ch('hat', drums('x . x . x . x . x . x . x . x .', 16), { vol: 0.12 }),
    ],
  },

  /** Boss — fast D minor, saw lead and organ stabs, heavy drums. 16 bars. */
  boss: {
    bpm: 150,
    stepsPerBeat: 4,
    vol: 0.7,
    channels: [
      ch(
        'saw',
        join(
          'D5 - - - . . D5 - F5 - - - E5 - D5 -',
          'C5 - - - A4 - - - Bb4 - - - A4 - - -',
          'D5 - - - . . D5 - F5 - - - G5 - A5 -',
          'Bb5 - - - A5 - G5 - A5 - - - . . . .',
          'F5 - - - E5 - D5 - E5 - - - F5 - A5 -',
          'Bb5 - - - A5 - F5 - E5 - - - . . . .',
          'F5 - G5 - A5 - C6 - Bb5 - A5 - G5 - E5 -',
          'D5 - - - - - - - C#5 - - - - - - -',
          'D6 - - - . . D6 - F6 - - - E6 - D6 -',
          'C6 - - - A5 - - - Bb5 - - - A5 - - -',
          'D6 - - - . . D6 - F6 - - - G6 - A6 -',
          'Bb6 - - - A6 - G6 - A6 - - - . . . .',
          'F6 - - - E6 - D6 - E6 - - - F6 - A6 -',
          'G6 - - - F6 - E6 - F6 - - - . . . .',
          'E6 - F6 - G6 - Bb6 - A6 - G6 - F6 - E6 -',
          'D6 - - - - - - - A5 - - - C#6 - - -',
        ).replace(/Bb/g, 'A#'),
        { vol: 0.2 },
      ),
      ch('organ', figure(['Dm', 'F', 'Dm', 'G', 'Bbmaj7', 'Gm', 'Bbmaj7', 'A', 'Dm', 'F', 'Dm', 'G', 'Bbmaj7', 'Gm', 'Gm', 'A'].map(fixFlat), 4, 'C - . . C - . . C - . . C - C -'), {
        vol: 0.12,
      }),
      ch('bass', figure(['Dm', 'F', 'Dm', 'G', 'Bbmaj7', 'Gm', 'Bbmaj7', 'A', 'Dm', 'F', 'Dm', 'G', 'Bbmaj7', 'Gm', 'Gm', 'A'].map(fixFlat), 2, 'R 8 R 8 R 8 R 8 R 8 R 8 5 8 5 8'), {
        vol: 0.4,
      }),
      ch('kick', drums('x . . x . . x . x . . x . . x .', 16), { vol: 0.42 }),
      ch('snare', drums('. . . . x . . . . . . . x . x .', 16), { vol: 0.3 }),
      ch('hat', drums('x x x . x x x . x x x . x x x .', 16), { vol: 0.1 }),
    ],
  },

  /**
   * Village (deeper since 2.2) — cosy F major: the bell tune over the pizzicato, a warm pad underneath, a bass that
   * walks, a soft kick on 1 and 3 (a cosy step), a second voice holding the harmony in the second half, and the
   * lullaby passing by on a music box in the last four bars (in F). 16 bars 4/4.
   */
  village: {
    bpm: 92,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('bell', VILLAGE_TUNE, { vol: 0.27, reverb: 0.45, pan: 0.1 }),
      ch('pluck', figure(VILLAGE_CHORDS, 4, 'R 5 3 5 R 5 3 5'), { vol: 0.2, pan: -0.25 }),
      ch('bass', figure(VILLAGE_CHORDS, 2, 'R - . 5 8 - 5 .'), { vol: 0.38 }),
      ch('pad', padLine(VILLAGE_CHORDS, 3, 8), { vol: 0.08, reverb: 0.55, detune: 6 }),
      ch('triangle', join(rep(rest(8), 8), figure(VILLAGE_CHORDS.slice(8), 4, '3 - - - 5 - - -')), { vol: 0.09, reverb: 0.5, pan: 0.3 }),
      ch('musicbox', join(rep(rest(8), 12), transpose(LULLABY_44_A.split(' | ').slice(0, 4).join(' | '), 5)), { vol: 0.1, reverb: 0.7, pan: -0.2 }),
      ch('kick', drums('x . . . x . . .', 16), { vol: 0.1 }),
      ch('hat', drums('. . x . . . x .', 16), { vol: 0.1 }),
    ],
  },

  /**
   * Bibliothèque du Hibou (2.2): the forest's D dorian, but hushed. A low piano on open fifths, the forest's
   * tune quoted on a music box an octave down with long silences between, a pad, a pendulum clock (tick on 1, tock on
   * 3) and a page turning every eight bars. 16 bars 4/4.
   */
  bibliotheque: {
    bpm: 66,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('piano', figure(LIBRARY_CHORDS, 2, 'R - - - 5 - - -'), { vol: 0.2, reverb: 0.5, pan: -0.15 }),
      ch(
        'musicbox',
        join(
          rest(8),
          rest(8),
          'A5 - - - G5 - F5 -',
          'E5 - - - - - . .',
          'F5 - - - E5 - D5 -',
          'C5 - - - - - . .',
          'B4 - - - E5 - - -',
          'C#5 - - - - - . .',
          'D5 - - - F5 - A5 -',
          'D6 - - - - - C6 -',
          'B5 - - - G5 - E5 -',
          'A5 - - - - - . .',
          'A5 - - - F5 - D5 -',
          'D5 - - - Bb4 - - -',
          'C#5 - - - E5 - G5 -',
          'D5 - - - - - . .',
        ),
        { vol: 0.24, reverb: 0.75, pan: 0.2 },
      ),
      ch('pad', padLine(LIBRARY_CHORDS, 3, 8), { vol: 0.1, reverb: 0.8, detune: 5 }),
      ch('bass', figure(LIBRARY_CHORDS, 1, 'R - - - - - - -'), { vol: 0.2 }),
      ch('hat', drums('x . . . . . . .', 16), { vol: 0.035 }),
      ch('kick', drums('. . . . x . . .', 16), { vol: 0.05 }),
      ch('breath', join(rep(rest(8), 7), 'C5 - - . . . . .', rep(rest(8), 7), 'C5 - - . . . . .'), { vol: 0.05, pan: 0.4 }),
    ],
  },

  /**
   * Clairière des Lucioles (2.2; the dark clearing keeps the forest's own theme until the lanterns are lit): the forest's tune, at night, made of light. The melody on bells doubled an
   * octave up on a music box, the arpeggio higher and sparser, a warm pad, a soft bass, and fireflies: high bell notes
   * scattered over the bars. 16 bars 4/4.
   */
  clairiere: {
    bpm: 76,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('bell', FOREST_TUNE, { vol: 0.2, reverb: 0.7, pan: 0.1 }),
      ch('musicbox', FOREST_TUNE, { vol: 0.08, reverb: 0.8, transpose: 12, pan: -0.1 }),
      ch('pluck', figure(FOREST_CHORDS, 4, 'R . 5 . 7 . 10 .'), { vol: 0.12, reverb: 0.6, pan: -0.35 }),
      ch('pad', padLine(FOREST_CHORDS, 3, 8), { vol: 0.14, reverb: 0.8, detune: 6 }),
      ch('bass', figure(FOREST_CHORDS, 2, 'R - - - - - - -'), { vol: 0.18 }),
      ch(
        'bell',
        join(
          '. . . . . . A6 .',
          '. . . D7 . . . .',
          rest(8),
          '. F6 . . . . . .',
          '. . . . . C7 . .',
          rest(8),
          '. . E6 . . . . A6',
          rest(8),
          '. . . . G6 . . .',
          '. D7 . . . . . .',
          rest(8),
          '. . . . . . F6 .',
          '. . A6 . . . . .',
          rest(8),
          '. . . . . E7 . .',
          '. . . D6 . . . .',
        ),
        { vol: 0.05, reverb: 0.9, pan: 0.5 },
      ),
    ],
  },

  /**
   * Chez Mémé Laine (2.2): the village tune slowed into a lullaby by the fire — music box over a gentle piano, a bass,
   * a warm pad, knitting needles clicking (a soft hat on every beat) and the fire's breath underneath. 16 bars 4/4.
   */
  meme_laine: {
    bpm: 72,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('musicbox', VILLAGE_TUNE, { vol: 0.2, reverb: 0.5, pan: 0.1 }),
      ch('piano', figure(VILLAGE_CHORDS, 3, 'R . 5 . 3 . 5 .'), { vol: 0.14, reverb: 0.35, pan: -0.15 }),
      ch('bass', figure(VILLAGE_CHORDS, 2, 'R - - - 5 - - -'), { vol: 0.22 }),
      ch('pad', padLine(VILLAGE_CHORDS, 3, 8), { vol: 0.07, reverb: 0.5 }),
      ch('hat', drums('x . x . x . x .', 16), { vol: 0.022, pan: 0.4 }),
      ch('breath', rep('C3 - - - - - - -', 16), { vol: 0.02 }),
    ],
  },

  /**
   * La Lisière (2.2): the forest at waking, still half asleep — the pad and a sparse pluck, the wind, birds far
   * apart, and only the second half of the flute's tune. 16 bars 4/4.
   */
  lisiere: {
    bpm: 80,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('pad', padLine(FOREST_CHORDS, 3, 8), { vol: 0.12, reverb: 0.7 }),
      ch('pluck', figure(FOREST_CHORDS, 3, 'R . . . 7 . . .'), { vol: 0.14, reverb: 0.5, pan: -0.3 }),
      ch('sine', join(rep(rest(8), 8), FOREST_TUNE.split(' | ').slice(8).join(' | ')), { vol: 0.24, reverb: 0.6 }),
      ch('bass', figure(FOREST_CHORDS, 2, 'R - - - - - - -'), { vol: 0.16 }),
      ch(
        'bell',
        join(
          '. . . . . . G6 A6',
          rest(8),
          rest(8),
          '. . E6 G6 . . . .',
          rest(8),
          '. . . . . A6 G6 .',
          rest(8),
          rest(8),
          '. . . . . . G6 A6',
          rest(8),
          '. . . D7 C7 . . .',
          rest(8),
          rest(8),
          '. . E6 G6 . . . .',
          rest(8),
          rest(8),
        ),
        { vol: 0.03, reverb: 0.8, pan: 0.6 },
      ),
      ch('air', rep(join('D4 - - - - - - -', rest(8), rest(8), rest(8)), 4), { vol: 0.04 }),
    ],
  },

  /**
   * Le Sentier gommé (2.2): the forest's tune with whole bars rubbed out, the arpeggio missing others, a pad drifting
   * out of tune, the scratch of an eraser now and then, a low bass. 16 bars 4/4.
   */
  sentier_gomme: {
    bpm: 72,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('sine', dropBars(FOREST_TUNE, [3, 6, 9, 11, 14]), { vol: 0.22, reverb: 0.7, detune: -20 }),
      ch('pluck', dropBars(figure(FOREST_CHORDS, 3, 'R 5 7 10 8 7 5 3'), [2, 5, 7, 10, 13, 15]), { vol: 0.14, reverb: 0.5, detune: 15 }),
      ch('pad', padLine(FOREST_CHORDS, 3, 8), { vol: 0.1, reverb: 0.8, detune: 25 }),
      ch('breath', dropBars(rep('C6 . C6 . . . . .', 16), [0, 1, 3, 4, 6, 8, 9, 11, 12, 14]), { vol: 0.04, pan: 0.4 }),
      ch('bass', figure(FOREST_CHORDS, 1, 'R - - - - - - -'), { vol: 0.2 }),
    ],
  },

  /**
   * Pédiatrie, troisième étage (2.2, the bonus chapter: Maman's night shift): the lullaby on a piano, played very
   * softly, as one hums at work — a left hand, a pad, a monitor beeping steadily, the hum of the strip lights. 16 bars
   * 3/4.
   */
  pediatrie: {
    bpm: 60,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('piano', LULLABY, { vol: 0.2, reverb: 0.4 }),
      ch('piano', figure(CH_LULLABY, 2, 'R - - 5 - -'), { vol: 0.12, reverb: 0.4, pan: -0.2 }),
      ch('pad', padLine(CH_LULLABY, 3, 6), { vol: 0.08, reverb: 0.6, detune: 4 }),
      ch('sine', rep('B5 . . . . .', 16), { vol: 0.05, pan: 0.4 }),
      ch('air', rep('C3 - - - - -', 16), { vol: 0.02 }),
    ],
  },

  /**
   * Mina's room at dawn (2.2, the finale): the lullaby on a music box, warm and slow, a pad, a little triangle on the
   * bass notes, and a bell like the first light, twice a loop. 16 bars 3/4.
   */
  chambre_mina: {
    bpm: 54,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('musicbox', LULLABY, { vol: 0.28, reverb: 0.6 }),
      ch('pad', padLine(CH_LULLABY, 3, 6), { vol: 0.12, reverb: 0.7 }),
      ch('triangle', figure(CH_LULLABY, 2, 'R - - - - -'), { vol: 0.12 }),
      ch('bell', join(rep(rest(6), 7), 'G6 - - - - -', rep(rest(6), 7), 'E6 - - - - -'), { vol: 0.04, reverb: 0.9, pan: 0.3 }),
    ],
  },

  /**
   * The hallway at dawn (2.2, the finale): a piano arpeggio slowed down, the pad, a low bass, and in the second half,
   * only the lullaby's second part — the one that hopes. 16 bars 3/4.
   */
  aube: {
    bpm: 56,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('piano', figure(CH_LULLABY, 3, 'R - 5 - 8 -'), { vol: 0.14, reverb: 0.5, pan: -0.15 }),
      ch('piano', join(rep(rest(6), 8), LULLABY_B), { vol: 0.18, reverb: 0.5, pan: 0.15 }),
      ch('pad', padLine(CH_LULLABY, 3, 6), { vol: 0.1, reverb: 0.7 }),
      ch('bass', figure(CH_LULLABY, 2, 'R - - - - -'), { vol: 0.16 }),
      ch('bell', join(rep(rest(6), 3), '. . . . C7 .', rep(rest(6), 7), '. . G6 . . .', rep(rest(6), 4)), { vol: 0.035, reverb: 0.9, pan: 0.4 }),
    ],
  },

  /**
   * The garden (2.2, the epilogue): the lullaby in G major on a flute, an octave of bells above it, plucked
   * arpeggios, a soft shaker, birds. Spring. 16 bars 4/4.
   */
  jardin: {
    bpm: 80,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('sine', transpose(join(LULLABY_44_A, LULLABY_44_B), -5), { vol: 0.24, reverb: 0.5 }),
      ch('bell', transpose(join(LULLABY_44_A, LULLABY_44_B), 7), { vol: 0.05, reverb: 0.7, pan: 0.3 }),
      ch('pluck', figure(GARDEN_CHORDS, 4, 'R 3 5 8 5 3 R 5'), { vol: 0.14, pan: -0.25 }),
      ch('bass', figure(GARDEN_CHORDS, 2, 'R - - - 5 - - -'), { vol: 0.24 }),
      ch('pad', padLine(GARDEN_CHORDS, 3, 8), { vol: 0.07, reverb: 0.5 }),
      ch('hat', drums('. . x . . . x .', 16), { vol: 0.04 }),
      ch(
        'bell',
        join(
          '. . . . . . B6 D7',
          rest(8),
          '. . G6 A6 . . . .',
          rest(8),
          rest(8),
          '. . . . . . B6 D7',
          rest(8),
          '. . . E7 D7 . . .',
          rest(8),
          rest(8),
          '. . G6 A6 . . . .',
          rest(8),
          '. . . . . . B6 D7',
          rest(8),
          rest(8),
          rest(8),
        ),
        { vol: 0.03, reverb: 0.8, pan: 0.6 },
      ),
    ],
  },

  /**
   * Le Petit Bazar (2.2, the epilogue): a little shop tune on a music box, pizzicato, a bass, a soft kick and hat.
   * 16 bars 4/4.
   */
  bazar: {
    bpm: 96,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch(
        'musicbox',
        join(
          'E5 - G5 - C6 - B5 -',
          'A5 - - - E5 - . .',
          'F5 - A5 - C6 - A5 -',
          'G5 - - - - - . .',
          'E5 - G5 - C6 - B5 -',
          'A5 - C6 - E6 - . .',
          'D6 - C6 - A5 - F5 -',
          'G5 - - - - - . .',
          'A5 - - - C6 - - -',
          'B5 - - - D6 - - -',
          'G5 - - - B5 - - -',
          'C6 - - - A5 - . .',
          'F5 - A5 - D6 - C6 -',
          'B5 - - - G5 - F5 -',
          'E5 - G5 - C6 - - -',
          'C6 - - - - - . .',
        ),
        { vol: 0.24, reverb: 0.4 },
      ),
      ch('pluck', figure(BAZAR_CHORDS, 3, 'R . 5 . 8 . 5 .'), { vol: 0.14, pan: -0.2 }),
      ch('bass', figure(BAZAR_CHORDS, 2, 'R . . . 5 . . .'), { vol: 0.26 }),
      ch('kick', drums('x . . . . . . .', 16), { vol: 0.06 }),
      ch('hat', drums('. . x . . . x .', 16), { vol: 0.05 }),
    ],
  },

  /** Pencil forest — D dorian, plucked arpeggios, a breathy sine flute on the lullaby. 16 bars 4/4. */
  forest: {
    bpm: 84,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('pluck', figure(['Dm7', 'Em7', 'Fmaj7', 'Em7', 'Dm7', 'Em7', 'Cmaj7', 'Dm7', 'Gm7', 'Am7', 'Fmaj7', 'Em7', 'Dm7', 'Em7', 'Cmaj7', 'Dm7'].map(fixFlat), 3, 'R 5 7 10 8 7 5 3'), {
        vol: 0.22,
        reverb: 0.4,
      }),
      ch(
        'sine',
        join(
          rest(8),
          rest(8),
          'A5 - - G5 F5 - - -',
          'E5 - - F5 G5 - - -',
          'A5 - G5 - E5 - - -',
          'D5 - - - - - . .',
          'F5 - - E5 D5 - - -',
          'E5 - - - - - . .',
          'D6 - - C6 A5 - - -',
          'C6 - - A5 G5 - - -',
          'A5 - G5 - F5 - - -',
          'E5 - - - - - . .',
          'F5 - - E5 D5 - - -',
          'E5 - F5 - G5 - E5 -',
          'C5 - - D5 E5 - - -',
          'D5 - - - - - . .',
        ),
        { vol: 0.3, reverb: 0.6 },
      ),
      ch('pad', padLine(['Dm7', 'Em7', 'Fmaj7', 'Em7', 'Dm7', 'Em7', 'Cmaj7', 'Dm7', 'Gm7', 'Am7', 'Fmaj7', 'Em7', 'Dm7', 'Em7', 'Cmaj7', 'Dm7'], 3, 8), {
        vol: 0.12,
        reverb: 0.6,
      }),
      ch('bass', figure(['Dm7', 'Em7', 'Fmaj7', 'Em7', 'Dm7', 'Em7', 'Cmaj7', 'Dm7', 'Gm7', 'Am7', 'Fmaj7', 'Em7', 'Dm7', 'Em7', 'Cmaj7', 'Dm7'], 2, 'R - - - - - 5 -'), {
        vol: 0.3,
      }),
    ],
  },

  /**
   * Paper hospital (deeper since 2.2) — cold and very slow: heart-monitor beeps (and, now and then, another one, two
   * rooms away), a ventilator breathing in and out, a detuned pad and a low organ, the lullaby in C minor on a music
   * box, and once a loop a lift that dings somewhere. 16 bars 3/4.
   */
  hospital: {
    bpm: 56,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('sine', rep('B5 . . . . .', 16), { vol: 0.1 }),
      ch('sine', join(rep(rest(6), 4), '. . . G6 . .', rep(rest(6), 4), '. . . G6 . .', rep(rest(6), 5), '. G6 . . . .'), { vol: 0.04, pan: 0.5 }),
      ch('pad', padLine(HOSPITAL_CHORDS, 3, 6), { vol: 0.18, reverb: 0.7, detune: 14 }),
      ch('organ', figure(HOSPITAL_CHORDS, 2, 'R - - - - -'), { vol: 0.05, detune: -10 }),
      ch('musicbox', join(rep(rest(6), 4), toHarmonicMinor(LULLABY_A).split(' | ').slice(0, 4).join(' | '), rep(rest(6), 4), toHarmonicMinor(LULLABY_A).split(' | ').slice(4).join(' | ')), {
        vol: 0.32,
        reverb: 0.8,
        detune: -18,
      }),
      ch('bass', figure(HOSPITAL_CHORDS, 1, 'R - - - - -'), { vol: 0.25 }),
      ch('breath', rep(join('C4 - - - - -', rest(6)), 8), { vol: 0.045, pan: -0.3 }),
      ch('bell', join(rep(rest(6), 11), '. . . . E6 .', rep(rest(6), 4)), { vol: 0.035, reverb: 0.9, pan: 0.4 }),
    ],
  },

  /** Dodo's theme — the lullaby slowed down in C minor, out-of-tune music box over a drone. 16 bars 3/4. */
  dodo: {
    bpm: 52,
    stepsPerBeat: 2,
    vol: 0.8,
    channels: [
      ch('musicbox', toMinor(LULLABY), { vol: 0.6, reverb: 0.8, detune: -25 }),
      ch('musicbox', transpose(toMinor(LULLABY), -12), { vol: 0.22, reverb: 0.9, detune: 18 }),
      ch('pad', padLine(['Cm', 'G', 'Ab', 'G', 'Cm', 'G', 'G7', 'Cm', 'Fm', 'Ab', 'G7', 'Cm', 'Fm', 'Ab', 'G7', 'Cm'].map(fixFlat), 2, 6), {
        vol: 0.2,
        reverb: 0.7,
        detune: -10,
      }),
      ch('triangle', rep('C2 - - - - -', 16), { vol: 0.3 }),
    ],
  },

  /** Final battle — a dark waltz: the lullaby in minor on a saw lead, organ, heavy kick on one. 32 bars 3/4. */
  dodo_battle: {
    bpm: 138,
    stepsPerBeat: 2,
    vol: 0.72,
    channels: [
      ch('saw', join(toHarmonicMinor(LULLABY), transpose(toHarmonicMinor(LULLABY), 12)), { vol: 0.18 }),
      ch('musicbox', rep(transpose(toMinor(LULLABY_B), 12), 4).split(' | ').slice(0, 32).join(' | '), { vol: 0.12, reverb: 0.6, detune: 35 }),
      ch('organ', rep(figure(['Cm', 'G', 'Ab', 'G', 'Cm', 'G', 'G7', 'Cm', 'Fm', 'Ab', 'G7', 'Cm', 'Fm', 'Db', 'G7', 'Cm'].map(fixFlat), 4, '. . C - C -'), 2), {
        vol: 0.1,
      }),
      ch('bass', rep(figure(['Cm', 'G', 'Ab', 'G', 'Cm', 'G', 'G7', 'Cm', 'Fm', 'Ab', 'G7', 'Cm', 'Fm', 'Db', 'G7', 'Cm'].map(fixFlat), 2, 'R - 5 - L -'), 2), {
        vol: 0.45,
      }),
      ch('kick', drums('X . . . x .', 32), { vol: 0.42 }),
      ch('snare', drums('. . x . x .', 32), { vol: 0.22 }),
      ch('hat', drums('x x x x x x', 32), { vol: 0.08 }),
    ],
  },

  /** The void — drones and lonely bells. 8 bars, very slow 4/4. */
  void: {
    bpm: 40,
    stepsPerBeat: 2,
    vol: 0.8,
    channels: [
      ch('pad', join(hold('C2+G2', 32), hold('Ab1+Eb2', 16), hold('G1+D2', 16)).replace(/Eb/g, 'D#').replace(/Ab/g, 'G#'), { vol: 0.28, reverb: 0.8, detune: -8 }),
      ch('bell', join('E5 - - - - - - -', rest(8), rest(8), 'D5 - - - - - - -', rest(8), 'C5 - - - - - - -', rest(8), rest(8)), {
        vol: 0.14,
        reverb: 0.95,
        detune: -30,
      }),
    ],
  },

  /** Ending — tender and luminous: piano arpeggios, the lullaby on piano then music box, rising to D major. 32 bars 3/4. */
  ending: {
    bpm: 72,
    stepsPerBeat: 2,
    vol: 0.85,
    channels: [
      ch('piano', join(LULLABY, transpose(LULLABY, 2)), { vol: 0.42, reverb: 0.5 }),
      ch('piano', join(figure(CH_LULLABY, 3, 'R 5 8 10 8 5'), figure(CH_LULLABY.map((c) => transposeChord(c, 2)), 3, 'R 5 8 10 8 5')), {
        vol: 0.26,
        reverb: 0.5,
      }),
      ch('musicbox', join(rep(rest(6), 16), transpose(LULLABY, 14)), { vol: 0.18, reverb: 0.8 }),
      ch('pad', join(padLine(CH_LULLABY, 3, 6), padLine(CH_LULLABY.map((c) => transposeChord(c, 2)), 3, 6)), { vol: 0.2, reverb: 0.7 }),
      ch('triangle', join(figure(CH_LULLABY, 2, 'R - - - - -'), figure(CH_LULLABY.map((c) => transposeChord(c, 2)), 2, 'R - - - - -')), {
        vol: 0.28,
      }),
    ],
  },

  /** Game over — a short falling phrase on piano in A minor. 8 bars 3/4. */
  gameover: {
    bpm: 60,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('piano', join('E5 - - D5 C5 -', 'B4 - - A4 - -', 'D5 - - C5 B4 -', 'A4 - - G#4 - -', 'C5 - - B4 A4 -', 'G4 - - F4 - -', 'E4 - - G#4 B4 -', 'A4 - - - - -'), {
        vol: 0.38,
        reverb: 0.6,
      }),
      ch('pad', padLine(['Am', 'Em', 'Dm', 'E', 'F', 'Dm', 'E', 'Am'], 3, 6), { vol: 0.16, reverb: 0.7 }),
      ch('bass', figure(['Am', 'Em', 'Dm', 'E', 'F', 'Dm', 'E', 'Am'], 2, 'R - - - - -'), { vol: 0.25 }),
    ],
  },

  // ---------------------------------------------------------------------------
  // Bonus « Les rêves des autres » — Maman's dream
  // ---------------------------------------------------------------------------

  /** The night shift: A minor, muted piano, a sparse bell tune, and a clock ticking on every beat. 8 bars 4/4. */
  garde: {
    bpm: 76,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('piano', figure(GARDE_CHORDS, 3, 'R . 5 . 8 . 5 .'), { vol: 0.26, reverb: 0.5 }),
      ch(
        'bell',
        join(
          'E5 - - - C5 - - -',
          'A4 - - - . . . .',
          'G4 - C5 - E5 - - -',
          'D5 - - - . . . .',
          'E5 - - - C5 - A4 -',
          'C5 - - - . . . .',
          'D5 - - - F5 - E5 -',
          'G#4 - - - - - . .',
        ),
        { vol: 0.16, reverb: 0.7 },
      ),
      ch('pad', padLine(GARDE_CHORDS, 3, 8), { vol: 0.12, reverb: 0.6, detune: 8 }),
      ch('bass', figure(GARDE_CHORDS, 2, 'R - - - - - - -'), { vol: 0.2 }),
      ch('hat', drums('x . x . x . x .', 8), { vol: 0.05 }),
    ],
  },

  /** Maman's theme — the lullaby in F, slow, on a tired piano, like someone humming it alone in a kitchen. 16 bars 3/4. */
  maman: {
    bpm: 58,
    stepsPerBeat: 2,
    vol: 0.8,
    channels: [
      ch('piano', transpose(LULLABY, -7), { vol: 0.34, reverb: 0.55 }),
      ch('piano', figure(CH_LULLABY.map((c) => transposeChord(c, 5)), 2, 'R 5 8 10 8 5'), { vol: 0.2, reverb: 0.5 }),
      ch('pad', padLine(CH_LULLABY.map((c) => transposeChord(c, 5)), 3, 6), { vol: 0.12, reverb: 0.7 }),
      ch('musicbox', join(rep(rest(6), 12), 'C6 - - - - -', 'A5 - - - - -', 'G5 - - - - -', 'F5 - - - - -'), { vol: 0.1, reverb: 0.8 }),
    ],
  },

  /** Le Réveil — a relentless A minor tune, ticking eighths, a high bell that goes tic… tac…, the alarm at the end. 8 bars 4/4. */
  reveil: {
    bpm: 138,
    stepsPerBeat: 4,
    vol: 0.7,
    channels: [
      ch(
        'pulse25',
        join(
          'A5 - - - C6 - B5 - A5 - - - E5 - - -',
          'F5 - - - A5 - G5 - F5 - - - C5 - - -',
          'E5 - - - G5 - A5 - C6 - - - B5 - A5 -',
          'B5 - - - - - - - D6 - C6 - B5 - G5 -',
          'A5 - - - C6 - B5 - A5 - - - E5 - - -',
          'F5 - - - A5 - C6 - F6 - - - E6 - D6 -',
          'D6 - - - F6 - E6 - D6 - C6 - B5 - A5 -',
          'G#5 - - - B5 - - - E6 . E6 . E6 . E6 .',
        ),
        { vol: 0.15 },
      ),
      ch('bell', rep('A6 . . . . . . . E6 . . . . . . .', 8), { vol: 0.06, reverb: 0.4 }),
      ch('bass', figure(GARDE_CHORDS, 2, 'R . R . 8 . R . R . R . 8 . 5 .'), { vol: 0.34 }),
      ch('pad', padLine(GARDE_CHORDS, 3, 16), { vol: 0.07, detune: 10 }),
      ch('kick', drums('x . . . . . . . x . . x . . . .', 8), { vol: 0.4 }),
      ch('snare', drums('. . . . x . . . . . . . x . . .', 8), { vol: 0.24 }),
      ch('hat', drums('x . x . x . x . x . x . x . x .', 8), { vol: 0.08 }),
    ],
  },

  // -------------------------------------------------------------------------------------------------------------------
  // Chapter 4 « La Maison Cousue »
  // -------------------------------------------------------------------------------------------------------------------

  /**
   * La Maison Cousue (the felt layer) — the lullaby on a music box that has been mended: two combs out of tune with
   * each other (one flat, one sharp, so every note beats), a felt-muffled waltz bass, the cuckoo clock ticking once a
   * bar. At the very end the tune lands one semitone off, and starts again as if nothing happened. 16 bars 3/4.
   */
  maison: {
    bpm: 62,
    stepsPerBeat: 2,
    vol: 0.8,
    channels: [
      ch('musicbox', LULLABY.replace(/C5 - - - - -$/, 'C#5 - - - - -'), { vol: 0.5, reverb: 0.6, detune: -24 }),
      ch('musicbox', transpose(LULLABY, 12), { vol: 0.07, reverb: 0.8, detune: 33 }),
      ch('pad', padLine(CH_LULLABY, 3, 6), { vol: 0.12, reverb: 0.7, detune: 16 }),
      ch('triangle', figure(CH_LULLABY, 2, 'R - - 5 - -'), { vol: 0.28 }),
      ch('bell', rep('G6 . . . . .', 16), { vol: 0.035, reverb: 0.3 }),
    ],
  },

  /**
   * La Maison Cousue, the ballpoint nights — the same lullaby as if heard through a phone held at arm's length: thin
   * and nasal, an octave up, cutting out for whole bars (a bad line), a hiss under it, the fridge humming. 16 bars 3/4.
   */
  maison_nuit: {
    bpm: 54,
    stepsPerBeat: 2,
    vol: 0.7,
    channels: [
      ch('pulse12', dropBars(transpose(LULLABY, 12), [3, 6, 7, 11, 14]), { vol: 0.07, detune: -14 }),
      ch('pulse12', dropBars(transpose(LULLABY, 12), [0, 1, 2, 4, 5, 8, 9, 10, 12, 13, 15]), { vol: 0.035, detune: 22 }),
      ch('hat', rep('x x x x x x', 16), { vol: 0.012 }),
      ch('sine', rep('C3 - - - - -', 16), { vol: 0.07 }),
      ch('pad', padLine(CH_LULLABY.map(() => 'Am'), 2, 6), { vol: 0.05, detune: -8 }),
    ],
  },

  /**
   * The first theme of La Couseuse (until 2.1; now `fil_rouge`, kept to compare) — a sewing machine that never
   * stops: needle ticks in sixteenths with a stutter, the pedal on the kick, and over it the lullaby in C minor on a
   * detuned music box that skips like a stuck record (the same bar, again, again — one night after another). 8 bars
   * 4/4.
   */
  couseuse: {
    bpm: 132,
    stepsPerBeat: 4,
    vol: 0.72,
    channels: [
      ch(
        'musicbox',
        join(
          'Eb5 - - - . . D5 - C5 - - - . . . .',
          'Eb5 - - - . . D5 - C5 - - - . . . .',
          'Eb5 - - - . . D5 - C5 - - - D5 - Eb5 -',
          'G5 - - - - - - - . . . . . . . .',
          'Ab5 - - - G5 - Eb5 - - - - - D5 - - -',
          'Ab5 - - - G5 - Eb5 - - - - - D5 - - -',
          'C5 - - - Bb4 - C5 - D5 - - - Eb5 - D5 -',
          'C5 - - - - - - - . . . . B4 - - -',
        ),
        { vol: 0.32, reverb: 0.55, detune: -38 },
      ),
      ch('musicbox', transpose(rep('Eb6 . . . . . . . . . . . D6 . . .', 8), 0), { vol: 0.07, reverb: 0.8, detune: 30 }),
      ch('pulse12', rep('G6 . G6 G6 G6 . G6 G6 G6 . G6 G6 G6 . G6 .', 8), { vol: 0.035 }),
      ch('organ', padLine(['Cm', 'Cm', 'Ab', 'Ab', 'Fm', 'Fm', 'G', 'G'].map(fixFlat), 3, 16), { vol: 0.07, detune: 14 }),
      ch('bass', figure(['Cm', 'Cm', 'Ab', 'Ab', 'Fm', 'Fm', 'G', 'G'].map(fixFlat), 2, 'R . R . R . R . R . R . 8 . R .'), { vol: 0.36 }),
      ch('kick', drums('X . . . . . x . X . . . . . . .', 8), { vol: 0.42 }),
      ch('snare', drums('. . . . x . . . . . . . x . . x', 8), { vol: 0.16 }),
      ch('hat', drums('x . x x x . x x x . x x x . x x', 8), { vol: 0.11 }),
    ],
  },

  /**
   * The first theme of Le Petit Homme (until 2.1; now `cauchemar`, kept to compare) — a small man's march in 3/4:
   * the lullaby in C minor, low on the piano; very faint and out of tune above it, the same lullaby in major on a
   * music box (the nightlight he will not let go of); knocks on the kick, one, two, three, then nothing; a heartbeat.
   * 16 bars 3/4.
   */
  petit_homme: {
    bpm: 100,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('piano', transpose(toHarmonicMinor(LULLABY), -12), { vol: 0.34, reverb: 0.4 }),
      ch('musicbox', transpose(LULLABY, 12), { vol: 0.06, reverb: 0.85, detune: 48 }),
      ch('organ', padLine(['Cm', 'G', 'Ab', 'G', 'Cm', 'G', 'G7', 'Cm', 'Fm', 'Ab', 'G7', 'Cm', 'Fm', 'Db', 'G7', 'Cm'].map(fixFlat), 3, 6), {
        vol: 0.08,
        detune: -12,
      }),
      ch('bass', figure(['Cm', 'G', 'Ab', 'G', 'Cm', 'G', 'G7', 'Cm', 'Fm', 'Ab', 'G7', 'Cm', 'Fm', 'Db', 'G7', 'Cm'].map(fixFlat), 2, 'R - - L - -'), {
        vol: 0.42,
      }),
      ch('kick', drums(join('X . . . . .', 'X . X . . .', 'X . X . X .', '. . . . . .'), 4), { vol: 0.5 }),
      ch('triangle', rep('C2 . C2 . . .', 16), { vol: 0.28 }),
      ch('snare', drums('. . . . . x', 16), { vol: 0.1 }),
    ],
  },

  /**
   * La Marée Blanche, the beach of before — the lullaby in major, too high and too clean, like a photo left in the
   * sun: a music box an octave up, a thin pad, harp-like arpeggios, and no bass at all (nothing to stand on). The sea
   * breathes in and out every two bars; gulls cry far away, never on the beat. 16 bars 3/4.
   */
  plage: {
    bpm: 64,
    stepsPerBeat: 2,
    vol: 0.72,
    channels: [
      ch('musicbox', transpose(LULLABY, 12), { vol: 0.34, reverb: 0.75 }),
      ch('pluck', figure(CH_LULLABY, 5, '. 3 5 8 5 3'), { vol: 0.06, reverb: 0.6, pan: 0.3 }),
      ch('pad', padLine(CH_LULLABY, 4, 6), { vol: 0.06, reverb: 0.8, detune: 6 }),
      ch('breath', rep(join(hold('C4', 6), rest(6)), 8), { vol: 0.07 }),
      ch(
        'gull',
        join(
          rest(6),
          '. . . . E6 -',
          rest(6),
          rest(6),
          '. D6 - . . .',
          rest(6),
          rest(6),
          rest(6),
          rest(6),
          '. . F6 - . .',
          rest(6),
          '. . . . . .',
          'E6 - . . D6 -',
          rest(6),
          rest(6),
          '. . . . . .',
        ),
        { vol: 0.05, reverb: 0.8, pan: -0.4 },
      ),
    ],
  },

  /**
   * Le sas — almost no music: the air of the ventilation that never stops, a breath that comes too close to the
   * microphone and sometimes holds (two bars of nothing), a monitor beeping somewhere, and a few notes of the lullaby
   * left far apart, as if someone tried to remember it through a mask. 16 bars 3/4.
   */
  sas: {
    bpm: 54,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('air', hold('C3', 96), { vol: 0.16 }),
      ch('breath', join(hold('A3', 9), rest(3), hold('A3', 9), rest(3), hold('A3', 9), rest(3), rest(12), hold('A3', 9), rest(3), hold('A3', 7), rest(5), rest(12), hold('A3', 9), rest(3)), { vol: 0.09 }),
      ch('pulse12', rep('A6 . . . . . . . . . . .', 8), { vol: 0.02 }),
      ch(
        'musicbox',
        join(
          'E5 - - . . .',
          rest(6),
          '. . . D5 - -',
          rest(6),
          'C5 - - . . .',
          rest(6),
          rest(6),
          '. . . . . G4',
          'A5 - - . . .',
          rest(6),
          '. . . G5 - -',
          rest(6),
          'E5 - - . . .',
          rest(6),
          rest(6),
          rest(6),
        ),
        { vol: 0.16, reverb: 0.9, detune: -18 },
      ),
      ch('pad', padLine(['Am', 'Am', 'F', 'F', 'C', 'C', 'G', 'G', 'Am', 'Am', 'F', 'F', 'Dm', 'Dm', 'E', 'E'], 3, 6), { vol: 0.035, reverb: 0.7, detune: -10 }),
    ],
  },

  /**
   * La Vitre — the lullaby on a piano in C minor, behind glass: muffled in the low register, with glass harmonics high
   * above, a little out of tune with each other. Noa's breath fogs it every two bars; on the other side, two knocks,
   * « je suis là », every fourth bar. A slow, heavy waltz bass. 16 bars 3/4.
   */
  vitre: {
    bpm: 80,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('piano', transpose(toHarmonicMinor(LULLABY), -12), { vol: 0.3, reverb: 0.5 }),
      ch('bell', transpose(dropBars(toHarmonicMinor(LULLABY), [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15]), 12), { vol: 0.05, reverb: 0.9, detune: 28 }),
      ch('organ', padLine(VITRE_CHORDS, 3, 6), { vol: 0.07, reverb: 0.6, detune: -8 }),
      ch('bass', figure(VITRE_CHORDS, 2, 'R - - 5 - -'), { vol: 0.34 }),
      ch('breath', rep(join(hold('G3', 6), rest(6)), 8), { vol: 0.08 }),
      ch('kick', drums(join(rest(6), rest(6), rest(6), 'X . X . . .'), 4), { vol: 0.32 }),
      ch('hat', drums('. . x . x .', 16), { vol: 0.05 }),
    ],
  },

  // -------------------------------------------------------------------------------------------------------------------
  // Chapter 6 « Le Ventre de Dodo »
  // -------------------------------------------------------------------------------------------------------------------

  /**
   * Le Ventre de Dodo — inside the plush: a heartbeat heard through cotton (lub-dub, then a long rest), and the lullaby
   * on a music box with holes in it — whole bars missing, as if the cylinder had lost its pins — in C minor, far away,
   * a little flat. Under it, a drone, and the cotton breathing. 16 bars 3/4.
   */
  ventre: {
    bpm: 58,
    stepsPerBeat: 2,
    vol: 0.8,
    channels: [
      ch('kick', drums(join('X . x . . .', rest(6)), 8), { vol: 0.26 }),
      ch('musicbox', dropBars(toMinor(LULLABY), [1, 3, 4, 6, 9, 10, 12, 13, 15]), { vol: 0.24, reverb: 0.9, detune: -22 }),
      ch('musicbox', transpose(dropBars(toMinor(LULLABY), [0, 2, 5, 7, 8, 11, 14, 15]), -12), { vol: 0.07, reverb: 0.95, detune: 26 }),
      ch('pad', padLine(['Cm', 'Cm', 'G#', 'G#', 'Fm', 'Fm', 'G', 'G', 'Cm', 'Cm', 'G#', 'G#', 'Fm', 'G', 'Cm', 'Cm'], 2, 6), { vol: 0.09, reverb: 0.8, detune: -12 }),
      ch('breath', rep(join(hold('E3', 9), rest(3)), 8), { vol: 0.05 }),
    ],
  },

  /**
   * L'appel — the corridor of the 41 doors: almost nothing. The air of a dark room, a phone vibrating on a wooden
   * desk (two buzzes, a pause, two buzzes… then it stops for a long time), one high note now and then, like a
   * second ticking past. 16 bars 4/4.
   */
  appel: {
    bpm: 60,
    stepsPerBeat: 2,
    vol: 0.75,
    channels: [
      ch('air', hold('C3', 128), { vol: 0.1 }),
      ch(
        'saw',
        join(
          'A#1 A#1 . A#1 A#1 . . .',
          rest(8),
          'A#1 A#1 . A#1 A#1 . . .',
          rest(8),
          'A#1 A#1 . A#1 A#1 . . .',
          rest(8),
          rest(8),
          rest(8),
          rest(8),
          'A#1 A#1 . A#1 A#1 . . .',
          rest(8),
          rest(8),
          rest(8),
          rest(8),
          rest(8),
          rest(8),
        ),
        { vol: 0.07 },
      ),
      ch('bell', join('. . . . . . . .', 'E6 . . . . . . .', rest(8), rest(8), '. . . . D6 . . .', rest(8), rest(8), rest(8), rest(8), '. . C6 . . . . .', rest(8), rest(8), rest(8), rest(8), '. . . . . . B5 .', rest(8)), {
        vol: 0.035,
        reverb: 0.95,
        detune: -15,
      }),
      ch('sine', rep(join(hold('C2', 8), rest(8)), 8), { vol: 0.05 }),
    ],
  },

  /**
   * Dodo, the final battle of version 2 — the dark waltz of version 1.1 turned inside out: slower, heavier, a heartbeat
   * on the kick (lub-dub), the lullaby in harmonic minor on a music box that loses bars, and the same tune echoed one
   * step late an octave up on a thin pulse, out of tune (a voice repeating what another says). An organ breathing the
   * chords; a bass that drags. 32 bars 3/4.
   */
  dodo_v2: {
    bpm: 112,
    stepsPerBeat: 2,
    vol: 0.72,
    channels: [
      ch('musicbox', join(dropBars(toHarmonicMinor(LULLABY), [3, 7, 11]), dropBars(toHarmonicMinor(LULLABY), [1, 4, 6, 9, 12, 14, 15])), { vol: 0.3, reverb: 0.5, detune: -30 }),
      ch(
        'pulse12',
        join(transpose(toHarmonicMinor(LULLABY), 12), transpose(toHarmonicMinor(LULLABY), 12))
          .split(' ')
          .map((_tok, i, a) => (i === 0 ? '.' : a[i - 1]!))
          .join(' '),
        { vol: 0.035, detune: 38 },
      ),
      ch('organ', rep(padLine(['Cm', 'G', 'G#', 'G', 'Cm', 'G', 'G7', 'Cm', 'Fm', 'G#', 'G7', 'Cm', 'Fm', 'C#', 'G7', 'Cm'], 3, 6), 2), { vol: 0.08, detune: -10 }),
      ch('bass', rep(figure(['Cm', 'G', 'G#', 'G', 'Cm', 'G', 'G7', 'Cm', 'Fm', 'G#', 'G7', 'Cm', 'Fm', 'C#', 'G7', 'Cm'], 2, 'R - - - 5 -'), 2), { vol: 0.42 }),
      ch('kick', drums('X . x . . .', 32), { vol: 0.46 }),
      ch('snare', drums(join(rest(6), rest(6), rest(6), '. . . . x .'), 8), { vol: 0.12 }),
      ch('hat', drums('. . x . . x', 32), { vol: 0.05 }),
    ],
  },

  /**
   * Faux générique — the fake credits of the false dawn (§ 3.9): the ending's lullaby, but too sweet. A major third
   * higher, a little too fast, music box and piano in octaves over a bright pad, and a little bell ringing the same
   * high note on every other bar, like a toy that loops. Written to be heard backwards as well (audio.reverse, while
   * the credits rewind): long held notes that swell in, almost nothing struck. 16 bars 3/4.
   */
  faux_generique: {
    bpm: 80,
    stepsPerBeat: 2,
    vol: 0.82,
    channels: [
      ch('musicbox', transpose(LULLABY, 4), { vol: 0.46, reverb: 0.6 }),
      ch('piano', transpose(LULLABY, -8), { vol: 0.2, reverb: 0.55 }),
      ch('pad', padLine(CH_LULLABY.map((c) => transposeChord(c, 4)), 3, 6), { vol: 0.24, reverb: 0.75 }),
      ch('triangle', figure(CH_LULLABY.map((c) => transposeChord(c, 4)), 2, 'R - - - - -'), { vol: 0.24 }),
      ch('bell', rep(join('G#6 - - - - -', rest(6)), 8), { vol: 0.05, reverb: 0.9 }),
    ],
  },
  // -------------------------------------------------------------------------
  // Boss themes (2.2): faster fights, each built on the lullaby. The earlier themes of La Couseuse and Le Petit Homme
  // stay above, to compare with the testers (?debug=battle&enemies=couseuse&music=couseuse).
  // -------------------------------------------------------------------------

  /**
   * « Fil rouge » — La Couseuse. A minor, 156 BPM, sixteenths. The needle ticks on the hi-hat; the lead is the
   * lullaby's head, sped up and syncopated, then lifted an octave in the second half; the kick doubles from bar 9.
   * 16 bars 4/4.
   */
  fil_rouge: {
    bpm: 156,
    stepsPerBeat: 4,
    vol: 0.72,
    channels: [
      ch('square', FIL_LEAD, { vol: 0.17 }),
      ch('pulse12', FIL_LEAD, { vol: 0.06, transpose: -12, detune: 8 }),
      ch('pluck', figure(FIL_CHORDS, 4, 'R 3 5 8 5 3 R 3 5 8 5 3 R 3 5 3'), { vol: 0.08, reverb: 0.25 }),
      ch('bass', figure(FIL_CHORDS, 2, 'R - 8 - R - 8 - R - 8 - R - 8 -'), { vol: 0.42 }),
      ch('pad', padLine(FIL_CHORDS, 3, 16), { vol: 0.06, reverb: 0.3 }),
      ch('kick', join(drums('x . . . x . . . x . . . x . . .', 8), drums('x . . x . . x . x . . x . . x .', 8)), {
        vol: 0.42,
      }),
      ch(
        'snare',
        join(
          drums('. . . . x . . . . . . . x . . .', 7),
          '. . . . x . . . x . x . x x x x',
          drums('. . . . x . . . . . . . x . . .', 7),
          '. . . . x . . . x x . x x x x x',
        ),
        { vol: 0.3 },
      ),
      ch('hat', drums('x x x x x x x x x x x x x x x x', 16), { vol: 0.06 }),
    ],
  },

  /**
   * « Cauchemar » — Le Petit Homme de la Maison. D minor, 144 BPM. A dark little march (a toy tyrant): half-time
   * drums, a lead circling D with its leading tone, an organ doubling it an octave down, a bell on the second half.
   * 16 bars 4/4.
   */
  cauchemar: {
    bpm: 144,
    stepsPerBeat: 4,
    vol: 0.72,
    channels: [
      ch('pulse25', CAU_LEAD, { vol: 0.15 }),
      ch('organ', CAU_LEAD, { vol: 0.07, transpose: -12 }),
      ch('bass', figure(CAU_CHORDS, 2, 'R - - R - - R - 8 - - R - - 5 -'), { vol: 0.45 }),
      ch('pad', padLine(CAU_CHORDS, 3, 16), { vol: 0.07, reverb: 0.4 }),
      ch('bell', join(rep(rest(16), 8), figure(CAU_CHORDS.slice(8), 5, 'R . . . . . . . 5 . . . . . . .')), {
        vol: 0.06,
        reverb: 0.5,
      }),
      ch('kick', drums('x . . . . . . . x . x . . . . .', 16), { vol: 0.46 }),
      ch('snare', join(drums('. . . . . . . . x . . . . . . .', 15), '. . . . . . . . x . x . x x x x'), { vol: 0.32 }),
      ch('hat', drums('x . x x x . x x x . x x x . x x', 16), { vol: 0.07 }),
    ],
  },

  /**
   * « Reste » — Dodo, the final battle (phases 1 and 2: the black of phase 3 is silent, phase 4 has the lullaby). C
   * minor (harmonic), 172 BPM. The whole lullaby in minor in quarter-note pulses over a driving sixteenth bass, a
   * bright arpeggio, drum fills every eight bars; the B part an octave up. 16 bars 4/4.
   */
  reste: {
    bpm: 172,
    stepsPerBeat: 4,
    vol: 0.72,
    channels: [
      ch('saw', RESTE_LEAD, { vol: 0.17 }),
      ch('square', RESTE_LEAD, { vol: 0.07, transpose: -12 }),
      ch('pulse12', figure(VITRE_CHORDS, 4, 'R 3 5 8 R 3 5 8 R 3 5 8 R 3 5 8'), { vol: 0.07 }),
      ch('bass', figure(VITRE_CHORDS, 2, 'R R 8 R R R 8 R R R 8 R R 8 R 8'), { vol: 0.4 }),
      ch('pad', padLine(VITRE_CHORDS, 3, 16), { vol: 0.07, reverb: 0.35 }),
      ch('kick', drums('x . . x . . x . x . . x . . x .', 16), { vol: 0.44 }),
      ch(
        'snare',
        join(
          drums('. . . . x . . . . . . . x . . .', 7),
          '. . . . x . . . x . x . x x x x',
          drums('. . . . x . . . . . . . x . . .', 7),
          'x . x . x . x . x x x x x x x x',
        ),
        { vol: 0.31 },
      ),
      ch('hat', drums('x . x . x . x . x . x . x . x .', 16), { vol: 0.08 }),
    ],
  },

  /**
   * Le manège (2.2+, scenes/carousel.ts): the fall into Dodo. The lullaby in C harmonic minor on the music box, a
   * heartbeat on every beat (one face per beat, 30 frames at 120 BPM), the tick of a carousel on the off-beats, the
   * bell an octave up and out of tune on the first note of each bar. 8 bars of 4/4: 16 seconds, stopped by the scene.
   */
  manege: {
    bpm: 120,
    stepsPerBeat: 2,
    vol: 0.72,
    channels: [
      ch('musicbox', toHarmonicMinor(LULLABY_44_A), { vol: 0.32, reverb: 0.45, detune: -20 }),
      ch(
        'bell',
        toHarmonicMinor(LULLABY_44_A)
          .split(' | ')
          .map((bar) => transpose(bar.split(/\s+/)[0]!, 12) + ' ' + rest(7))
          .join(' | '),
        { vol: 0.07, reverb: 0.6, detune: 35 },
      ),
      ch('organ', padLine(['Cm', 'G', 'G#', 'G', 'Cm', 'G', 'G7', 'Cm'], 3, 8), { vol: 0.06, detune: -12 }),
      ch('bass', figure(['Cm', 'G', 'G#', 'G', 'Cm', 'G', 'G7', 'Cm'], 2, 'R - - - 5 - - -'), { vol: 0.42 }),
      ch('kick', drums('X . x . X . x .', 8), { vol: 0.5 }),
      ch('hat', drums('. x . x . x . x', 8), { vol: 0.06 }),
    ],
  },
};


/** Spells flats as sharps so chord() can parse them (Bb → A#). */
function fixFlat(sym: string): string {
  const m = /^([A-G])b(.*)$/.exec(sym);
  if (!m) return sym;
  const pc = (PC[m[1]!]! + 11) % 12;
  return `${NAMES[pc]}${m[2]}`;
}

/** Transposes a chord symbol by semitones (spelled with sharps). */
function transposeChord(sym: string, semis: number): string {
  const [root] = chord(sym);
  const m = /^[A-G][#b]?(.*)$/.exec(sym)!;
  return `${NAMES[(root + semis + 120) % 12]}${m[1]}`;
}
