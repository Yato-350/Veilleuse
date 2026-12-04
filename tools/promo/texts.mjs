// Renders the words of the social videos (docs/PROMO.md) in the game's own pixel font, 1 font pixel = 1 image pixel
// (the edit scales them up, nearest neighbour): the captions of texts/<lang>.json, and the game's own lines listed in
// texts/game.json, translated by the game itself (tr/tf), so that a video says exactly what the game says.
//
//   node tools/promo/texts.mjs <lang> <outDir>
//
// A text: { name, raw | tr | tf, typed?, noise?, wrap?, range?, color? }
//   raw: the words as they are (a string, or a list of lines) · tr: a French source line, translated · tf: [template, …args]
//   typed: also one image per character typed (name-0_000.png…), every one as wide as the whole line, so that a line
//          centred once stays put while it is typed · noise: turned to static like the words of a deleted file
//   wrap: the widest line, in font pixels: the text is cut in two (or more) where it reads best, after a « . , … ? ! »
//   range: [a, b]: one text per number i from a to b (name_i), « {i} » replaced by i
// Out: <outDir>/<name>-<line>.png, typed frames <name>-<line>_<k>.png, and index.json:
//   { name: { text, lines: [{ img, text, width, typed }] } }
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../..');
const [lang, outArg] = process.argv.slice(2);
if (!lang || !outArg) {
  console.error('usage: node tools/promo/texts.mjs <lang> <outDir>');
  process.exit(2);
}
const out = resolve(outArg);
const specs = [
  ...JSON.parse(readFileSync(join(here, 'texts/game.json'), 'utf8')),
  ...JSON.parse(readFileSync(join(here, `texts/${lang}.json`), 'utf8')),
];
// One spec per text: the ranges unrolled.
const texts = specs.flatMap((s) => {
  if (!s.range) return [s];
  const all = [];
  for (let i = s.range[0]; i <= s.range[1]; i++) {
    const fill = (v) => (typeof v === 'string' ? v.replaceAll('{i}', String(i)) : v);
    all.push({ ...s, name: `${s.name}_${i}`, range: undefined, raw: s.raw && fill(s.raw), tf: s.tf && s.tf.map(fill) });
  }
  return all;
});

const req = createRequire(join(repo, 'package.json'));
const { chromium } = req('playwright');
const viteMod = await import(pathToFileURL(req.resolve('vite')).href);
const createServer = viteMod.createServer ?? viteMod.default.createServer;
const server = await createServer({
  root: repo,
  server: { port: 0, host: '127.0.0.1', hmr: false, watch: null },
  logLevel: 'error',
});
await server.listen();
const port = server.httpServer.address().port;
const exe = process.env.PW_CHROMIUM ?? (process.platform === 'linux' ? '/opt/pw-browsers/chromium' : undefined);
const browser = await chromium.launch(
  exe && spawnSync('test', ['-e', exe]).status === 0 ? { executablePath: exe } : {},
);
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`http://127.0.0.1:${port}/?debug=sheet&filter=zzzz&lang=${lang}`, { waitUntil: 'load' });
await page.waitForTimeout(800);

const rendered = await page.evaluate(async (all) => {
  const { drawText, measure } = await import('/src/engine/font.ts');
  const { tr, tf } = await import('/src/i18n/index.ts');
  // Static, the way the game shows a deleted character's words (files.ts): letters and digits, ▓█░ in turn.
  const noise = (s) => {
    let i = 0;
    return [...s].map((ch) => (/[\p{L}\p{N}]/u.test(ch) ? ['▓', '█', '░'][i++ % 3] : ch)).join('');
  };
  // Cut where it reads best: after punctuation if the halves fit, else at the space that balances the lines.
  const split = (s, max) => {
    if (!max || measure(s) <= max) return [s];
    const cuts = [];
    for (let i = 1; i < s.length - 1; i++) if (s[i] === ' ') cuts.push(i);
    const score = (i) => Math.max(measure(s.slice(0, i)), measure(s.slice(i + 1)));
    const punct = cuts.filter((i) => /[.,…?!;:—]/.test(s[i - 1]) && score(i) <= max);
    const pool = punct.length ? punct : cuts;
    if (!pool.length) return [s];
    const best = pool.reduce((a, b) => (score(b) < score(a) ? b : a));
    return [...split(s.slice(0, best), max), ...split(s.slice(best + 1), max)];
  };
  const image = (s, full, color) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, measure(full) + 2);
    c.height = 12;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    drawText(g, s, 1, 1, { color });
    return c.toDataURL('image/png');
  };
  return all.map((t) => {
    let text = t.raw !== undefined ? t.raw : t.tr !== undefined ? tr(t.tr) : tf(...t.tf);
    let lines = Array.isArray(text) ? text : split(text, t.wrap);
    if (Array.isArray(text)) text = text.join(' ');
    if (t.noise) {
      text = noise(text);
      lines = lines.map(noise);
    }
    const color = t.color ?? '#fffaf2';
    return {
      name: t.name,
      text,
      lines: lines.map((l) => ({
        text: l,
        width: measure(l),
        image: image(l, l, color),
        typed: t.typed ? [...l].map((_, i) => image([...l].slice(0, i + 1).join(''), l, color)) : [],
      })),
    };
  });
}, texts);
await browser.close();
await server.close();

mkdirSync(out, { recursive: true });
const png = (p, url) => writeFileSync(join(out, `${p}.png`), Buffer.from(url.split(',')[1], 'base64'));
const index = {};
for (const t of rendered) {
  index[t.name] = {
    text: t.text,
    lines: t.lines.map((l, i) => {
      const img = `${t.name}-${i}`;
      png(img, l.image);
      l.typed.forEach((u, k) => png(`${img}_${String(k).padStart(3, '0')}`, u));
      return { img, text: l.text, width: l.width, typed: l.typed.length };
    }),
  };
}
writeFileSync(join(out, 'index.json'), JSON.stringify(index, null, 1));
console.log(`${out}: ${rendered.length} texts`);
