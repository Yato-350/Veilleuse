// Cuts a line of the game's font in two (or more) where it reads best: after a « . , … ? ! » if the halves fit, else at
// the space that balances the lines. In the page, through Vite (`await import('/tools/promo/split.js')`): the words of
// the social videos (texts.mjs) and the game's own red line in the deletion (jobs/effacement.json) are cut the same way.
import { measure } from '../../src/engine/font.ts';

/** The rows of `s`, none wider than `max` font pixels when it can be helped (no `max`: one row). */
export function split(s, max) {
  if (!max || measure(s) <= max) return [s];
  const cuts = [];
  for (let i = 1; i < s.length - 1; i++) if (s[i] === ' ') cuts.push(i);
  const score = (i) => Math.max(measure(s.slice(0, i)), measure(s.slice(i + 1)));
  const punct = cuts.filter((i) => /[.,…?!;:—]/.test(s[i - 1]) && score(i) <= max);
  const pool = punct.length ? punct : cuts;
  if (!pool.length) return [s];
  const best = pool.reduce((a, b) => (score(b) < score(a) ? b : a));
  return [...split(s.slice(0, best), max), ...split(s.slice(best + 1), max)];
}
