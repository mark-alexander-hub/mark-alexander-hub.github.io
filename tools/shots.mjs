// Screenshots through headless Edge (DevTools protocol), with light/dark,
// phone widths, retina scale and reduced-motion emulation.
//   node tools/shots.mjs jobs.json
// jobs: [{ url, out, width, height, scale?, scheme?: 'light'|'dark',
//          reduced?: true, full?: true, transparent?: true, maxHeight?, wait?, settle?, eval?, evalWait?, scrollTo? }]
// Pages taller than ~15k px are shot in tiles and stitched (needs Python + Pillow).
// Reports page errors, console errors, failed requests and horizontal overflow.
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const jobs = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const EDGE = process.env.EDGE_PATH || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');
const PORT = Number(process.env.SHOTS_PORT || 9571);
const profile = mkdtempSync(join(tmpdir(), 'pf-shots-'));
const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 200 && !target; i++) {
  await pause(200);
  try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch {}
}
if (!target) { console.error('Edge did not start'); process.exit(2); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
const problems = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') problems.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push('console.error: ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push('log: ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
  if (m.method === 'Network.loadingFailed' && !m.params.canceled) problems.push('request failed: ' + m.params.errorText + ' ' + (m.params.requestId));
});
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;

await send('Runtime.enable');
await send('Page.enable');
await send('Log.enable');
await send('Network.enable');
for (const job of jobs) {
  await send('Emulation.setDeviceMetricsOverride', { width: job.width, height: job.height, deviceScaleFactor: job.scale || 1, mobile: job.width < 600 });
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-color-scheme', value: job.scheme || 'light' },
    { name: 'prefers-reduced-motion', value: job.reduced ? 'reduce' : 'no-preference' }] });
  await send('Emulation.setDefaultBackgroundColorOverride', job.transparent ? { color: { r: 0, g: 0, b: 0, a: 0 } } : {});
  await send('Page.navigate', { url: job.url });
  for (let i = 0; i < 60; i++) { await pause(150); if ((await evaluate('document.readyState')) === 'complete') break; }
  await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true');
  if (job.full) {
    // walk down the page so lazy images and scroll-triggered animations fire, then back up
    await evaluate(`(async () => { const h = document.documentElement.scrollHeight; for (let y = 0; y < h; y += ${Math.max(300, Math.floor(job.height * 0.6))}) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 140)); } scrollTo({ top: 0, behavior: 'instant' }); return true; })()`);
  }
  if (job.scrollTo) await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(job.scrollTo)}); if (el) el.scrollIntoView({ block: 'start' }); return !!el; })()`);
  await pause(job.wait ?? 2200);
  if (job.eval) { await evaluate(job.eval); await pause(job.evalWait ?? 900); }
  let clip;
  let tiled = false;
  if (job.full) {
    const metrics = (await send('Page.getLayoutMetrics')).result;
    const height = Math.min(Math.ceil(metrics.cssContentSize.height), job.maxHeight || 60000);
    const TILE = 7000;
    if (height * (job.scale || 1) <= 15000) {
      await send('Emulation.setDeviceMetricsOverride', { width: job.width, height, deviceScaleFactor: job.scale || 1, mobile: job.width < 600 });
      await pause(job.settle ?? 2400);
      clip = { x: 0, y: 0, width: job.width, height, scale: 1 };
    } else {
      // Edge renders nothing past ~16k px, so shoot the page in tiles and stitch them with Pillow.
      tiled = true;
      await evaluate(`(() => { const s = document.createElement('style'); s.textContent = '.topbar{position:static!important}html{scroll-behavior:auto!important}'; document.head.appendChild(s); return true; })()`);
      const tiles = [];
      for (let y = 0; y < height; y += TILE) {
        const h = Math.min(TILE, height - y);
        await send('Emulation.setDeviceMetricsOverride', { width: job.width, height: h, deviceScaleFactor: job.scale || 1, mobile: job.width < 600 });
        await evaluate(`(scrollTo({ top: ${y}, behavior: 'instant' }), true)`);
        await pause(job.settle ?? 1800);
        const part = (await send('Page.captureScreenshot', { format: 'png' })).result;
        const file = `${job.out}.tile${tiles.length}.png`;
        writeFileSync(file, Buffer.from(part.data, 'base64'));
        tiles.push(file);
      }
      const py = spawnSync('python', ['-P', '-E', '-c', [
        'import sys', 'from PIL import Image', 'out, *parts = sys.argv[1:]',
        'ims = [Image.open(p) for p in parts]', 'W = ims[0].width; H = sum(i.height for i in ims)',
        'sheet = Image.new("RGB", (W, H))', 'y = 0',
        'for i in ims:\n    sheet.paste(i, (0, y)); y += i.height', 'sheet.save(out)',
        'import os', '[os.remove(p) for p in parts]'].join('\n'), job.out, ...tiles], { encoding: 'utf8' });
      if (py.status !== 0) problems.push('stitch failed: ' + py.stderr);
    }
  }
  if (!tiled) {
    const shot = (await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) })).result;
    writeFileSync(job.out, Buffer.from(shot.data, 'base64'));
  }
  const overflow = await evaluate('document.documentElement.scrollWidth > window.innerWidth + 1 ? document.documentElement.scrollWidth : 0');
  console.log(`${job.out.split(/[\\/]/).pop()}: ok${overflow ? `  HORIZONTAL OVERFLOW ${overflow}px > ${job.width}` : ''}`);
}
console.log(problems.length ? `problems:\n${[...new Set(problems)].join('\n')}` : 'no page errors');
ws.close();
edge.kill();
await pause(600);
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch {}
process.exit(0);
