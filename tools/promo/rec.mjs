// Records a stretch of the game for the social videos (docs/PROMO.md): every other animation frame of the 320×180
// canvas, each stamped with the audio clock and with a probe of the game's state (the line being typed, the progress…),
// and everything sent to the speakers (a MediaRecorder on a tee of the audio graph). The edit (tools/promo/*.py) places
// each frame at its audio time: picture and sound stay in sync whatever the frame rate of the headless browser.
//
//   node tools/promo/rec.mjs <job.json> <outDir> [lang]
//
// Job: { query, comment?, boot?, setup?: js, probe?: js expression, recordAt?: true, tail?: ms,
//        steps: [{ key, ms } | { wait } | { eval } | { print } | { until, max } | { readUntil, max, read } | { record: true }] }
// In the query and every script, {lang} is the language and {you} the player's name the videos use (« Toi », "You").
// The probe of every frame: the top scene, its clock (t), the dialogue (speaker, the text of the page, how much of it
// is shown, the choices) and whether the world is in a cutscene, plus what the job's own probe returns. The jobs are
// this folder's own files: their scripts run in the page, like any test.
// Out: frames/f0000.png…, times.json (audio clock of each frame), states.json (the probe), audio.webm, audio.wav.
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [jobFile, outArg, lang = 'fr'] = process.argv.slice(2);
if (!jobFile || !outArg) {
  console.error('usage: node tools/promo/rec.mjs <job.json> <outDir> [lang]');
  process.exit(2);
}
const out = resolve(outArg);
const YOU = { fr: 'Toi', en: 'You' };
const fill = (s) => (typeof s === 'string' ? s.replaceAll('{lang}', lang).replaceAll('{you}', YOU[lang] ?? 'You') : s);
const job = JSON.parse(readFileSync(jobFile, 'utf8'));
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
const browser = await chromium.launch({
  ...(exe && spawnSync('test', ['-e', exe]).status === 0 ? { executablePath: exe } : {}),
  args: ['--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => {
  if (m.type() === 'error') console.log('console', m.text());
});
await page.addInitScript(() => {
  window.__cap = { frames: [], times: [], states: [], on: false, n: 0, t0: 0 };
  const loop = () => {
    const c = window.__cap;
    if (c.on && c.n++ % 2 === 0) {
      const g = document.getElementById('game');
      const ctx = window.__audioCtx;
      if (g && ctx) {
        c.times.push(ctx.currentTime - c.t0);
        c.frames.push(g.toDataURL('image/png'));
        let st;
        try {
          st = window.__probe ? window.__probe() : null;
        } catch (e) {
          st = String(e);
        }
        c.states.push(st);
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  // Everything that reaches the speakers also goes to a recorder.
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = connect.call(this, dest, ...rest);
    if (dest instanceof AudioDestinationNode) {
      const ctx = this.context;
      ctx.__rec ??= ctx.createMediaStreamDestination();
      connect.call(this, ctx.__rec);
    }
    return r;
  };
});
await page.goto(`http://127.0.0.1:${port}/?${fill(job.query)}`, { waitUntil: 'load' });
await page.waitForTimeout(job.boot ?? 1500);
await page.evaluate(async () => {
  const { audio } = await import('/src/engine/audio.ts');
  audio.unlock();
  window.V = window.__veilleuse;
});
if (job.setup) await page.evaluate(fill(job.setup));
await page.evaluate(`window.__extra = () => (${fill(job.probe ?? '({})')});`);
await page.evaluate(() => {
  window.__probe = () => {
    const V = window.__veilleuse;
    const D = V.dialogue;
    const top = V.game.top;
    const p = D.busy ? D.pages?.[D.pageIdx] : null;
    const txt = p
      ? D.pages
          .slice(0, D.pageIdx + 1)
          .flatMap((q) => q.lines)
          .map((l) => l.map((c) => c.ch).join(''))
          .join(' ')
      : '';
    const base = {
      scene: top ? top.constructor.name : null,
      t: top && typeof top.t === 'number' ? top.t : null,
      sp: D.busy ? (D.speaker?.name ?? '') : null,
      txt,
      shown: D.busy ? Math.floor(D.shown) : 0,
      total: p ? p.total : 0,
      page: D.pageIdx,
      ch: !!D.choices,
      busy: V.world?.busy ?? 0,
    };
    return Object.assign(base, window.__extra());
  };
});
await page.waitForTimeout(400);
const press = async (k, ms = 70) => {
  await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  await page.keyboard.up(k);
};
const startRec = async () =>
  page.evaluate(async () => {
    const { audio } = await import('/src/engine/audio.ts');
    await audio.ctx.resume();
    const ctx = audio.ctx;
    window.__audioCtx = ctx;
    const rec = new MediaRecorder(ctx.__rec.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 256000 });
    window.__chunks = [];
    rec.ondataavailable = (e) => window.__chunks.push(e.data);
    await new Promise((r) => {
      rec.onstart = r;
      rec.start();
    });
    window.__cap.t0 = ctx.currentTime;
    window.__rec = rec;
    window.__cap.on = true;
  });
let recording = false;
if (!job.recordAt) {
  await startRec();
  recording = true;
}
for (const s of job.steps) {
  if (s.record && !recording) {
    await startRec();
    recording = true;
  } else if (s.key) await press(s.key, s.ms ?? 70);
  else if (s.wait) await page.waitForTimeout(s.wait);
  else if (s.eval) await page.evaluate(fill(s.eval));
  else if (s.print) console.log('print', JSON.stringify(await page.evaluate(fill(s.print))));
  else if (s.until) {
    const t0 = Date.now();
    while (Date.now() - t0 < (s.max ?? 60000) && !(await page.evaluate(fill(s.until)))) await page.waitForTimeout(30);
  } else if (s.readUntil) {
    // Reads the dialogue like a player: each page once it is fully shown, `read` ms later.
    const t0 = Date.now();
    while (Date.now() - t0 < (s.max ?? 60000)) {
      if (await page.evaluate(fill(s.readUntil))) break;
      const ready = await page.evaluate(() => {
        const D = window.__veilleuse.dialogue;
        if (!D.busy) return false;
        const p = D.pages?.[D.pageIdx];
        return !!(p && D.shown >= (p.total ?? 0)) || !!D.choices;
      });
      if (ready) {
        await page.waitForTimeout(s.read ?? 1600);
        await press('KeyZ');
        await page.waitForTimeout(120);
      } else await page.waitForTimeout(60);
    }
  }
}
await page.waitForTimeout(job.tail ?? 800);
if (!recording) {
  await browser.close();
  await server.close();
  process.exit(0);
}
const { frames, times, states, audioB64 } = await page.evaluate(async () => {
  window.__cap.on = false;
  await new Promise((r) => {
    window.__rec.onstop = r;
    window.__rec.stop();
  });
  const blob = new Blob(window.__chunks, { type: 'audio/webm' });
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return { frames: window.__cap.frames, times: window.__cap.times, states: window.__cap.states, audioB64: btoa(s) };
});
await browser.close();
await server.close();
const dir = join(out, 'frames');
mkdirSync(dir, { recursive: true });
frames.forEach((f, i) =>
  writeFileSync(join(dir, `f${String(i).padStart(4, '0')}.png`), Buffer.from(f.split(',')[1], 'base64')),
);
writeFileSync(join(out, 'times.json'), JSON.stringify(times.map((t) => Math.round(t * 1000) / 1000)));
writeFileSync(join(out, 'states.json'), JSON.stringify(states));
writeFileSync(join(out, 'audio.webm'), Buffer.from(audioB64, 'base64'));
const ff = spawnSync('ffmpeg', [
  '-loglevel',
  'error',
  '-y',
  '-i',
  join(out, 'audio.webm'),
  '-ar',
  '48000',
  '-ac',
  '2',
  join(out, 'audio.wav'),
]);
if (ff.status !== 0) console.log('ffmpeg failed: audio.wav not written', ff.stderr?.toString());
console.log(`${out}: ${frames.length} frames, ${times[times.length - 1]?.toFixed(2)} s`);
