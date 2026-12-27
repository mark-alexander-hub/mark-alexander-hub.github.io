// Full check of the portfolio in headless Edge.
//   cd tools && npm install      (once: axe-core + html-validate)
//   node tools/test.mjs          (add --offline to skip the external link check)
//   TEST_BASE=https://mark-alexander-hub.github.io/ node tools/test.mjs   (check the live site instead)
// Starts its own local server, prints one PASS/FAIL line per check, exits 1 if anything failed.
// Silent: Edge runs headless with its audio muted.
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const SITE_PORT = Number(process.env.TEST_SITE_PORT || 8741);
const CDP_PORT = Number(process.env.TEST_CDP_PORT || 9581);
const BASE = process.env.TEST_BASE || `http://127.0.0.1:${SITE_PORT}/`;
const OFFLINE = process.argv.includes('--offline');
const EDGE = process.env.EDGE_PATH || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
let failed = 0;
const notes = [];
const ok = (name, good, detail = '') => {
  if (good) passed += 1; else failed += 1;
  console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const note = (msg) => { notes.push(msg); console.log(`NOTE  ${msg}`); };

// ---------- local server + Edge ----------
const server = process.env.TEST_BASE ? null : spawn(process.execPath, [join(here, 'serve.mjs'), String(SITE_PORT)], { stdio: 'ignore' });
const profile = mkdtempSync(join(tmpdir(), 'pf-test-'));
const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio', '--no-first-run',
  `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const cleanup = async () => {
  try { edge.kill(); } catch {}
  try { server?.kill(); } catch {}
  await pause(600);
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch {}
};

for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await pause(100); }
let target;
for (let i = 0; i < 200 && !target; i++) {
  await pause(200);
  try { target = (await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch {}
}
if (!target) { console.error('Edge did not start'); await cleanup(); process.exit(2); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const pending = new Map();
let pageErrors = [];
const loaded = new Map(); // url -> bytes
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') pageErrors.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) pageErrors.push(`console.${m.params.type}: ` + m.params.args.map((a) => a.value ?? a.description).join(' '));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') pageErrors.push('log: ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
  if (m.method === 'Network.loadingFailed' && !m.params.canceled) pageErrors.push('request failed: ' + m.params.errorText);
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) pageErrors.push(`HTTP ${m.params.response.status}: ${m.params.response.url}`);
  if (m.method === 'Network.responseReceived') loaded.set(m.params.requestId, { url: m.params.response.url, bytes: 0 });
  if (m.method === 'Network.loadingFinished' && loaded.has(m.params.requestId)) loaded.get(m.params.requestId).bytes = m.params.encodedDataLength;
});
const send = (method, params = {}) => new Promise((r) => { const n = ++seq; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (res.result?.exceptionDetails) throw new Error('evaluate failed: ' + (res.result.exceptionDetails.exception?.description || res.result.exceptionDetails.text));
  return res.result?.result?.value;
};
await send('Runtime.enable');
await send('Page.enable');
await send('Log.enable');
await send('Network.enable', {});
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setFocusEmulationEnabled', { enabled: true });

async function load({ width = 1440, height = 900, scheme = 'light', reduced = false, url = BASE, clearStorage = false } = {}) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-color-scheme', value: scheme },
    { name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  if (clearStorage) await send('Storage.clearDataForOrigin', { origin: BASE.slice(0, -1), storageTypes: 'local_storage' });
  await send('Page.navigate', { url });
  for (let i = 0; i < 80; i++) { await pause(100); if ((await js('document.readyState').catch(() => '')) === 'complete') break; }
  await js('document.fonts.ready.then(() => true)');
}
async function walk(step = 500) {
  await js(`(async () => { const h = document.documentElement.scrollHeight; for (let y = 0; y < h; y += ${step}) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 110)); } await new Promise(r => setTimeout(r, 900)); scrollTo({ top: 0, behavior: 'instant' }); return true; })()`);
}
async function click(selector) {
  const box = await js(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  if (!box) throw new Error('no element ' + selector);
  await pause(60);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
  await pause(120);
}
// wait for a result instead of a fixed time, so a busy computer does not fail a good page
async function until(expression, max = 8000) {
  const end = Date.now() + max;
  while (Date.now() < end) { if (await js(expression)) return true; await pause(80); }
  return false;
}
const takeErrors = () => { const e = [...new Set(pageErrors)]; pageErrors = []; return e; };

// ---------- 1. layout at many widths ----------
const OVERFLOW = `(() => {
  const W = innerWidth, out = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || (r.right <= W + 1 && r.left >= -1)) continue;
    let a = el.parentElement, clipped = false;
    while (a && a !== document.body) { const cs = getComputedStyle(a); if (cs.overflowX !== 'visible' || cs.clipPath !== 'none') { clipped = true; break; } a = a.parentElement; }
    if (!clipped && getComputedStyle(el).position !== 'fixed') out.push(el.tagName.toLowerCase() + '.' + String(el.className).trim().split(/\\s+/).join('.') + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
  }
  return { scroll: document.documentElement.scrollWidth - W, out: out.slice(0, 6) };
})()`;
for (const w of [320, 360, 390, 414, 768, 1024, 1280, 1440, 1920]) {
  await load({ width: w, height: w < 600 ? 800 : 900, clearStorage: w === 320 });
  await walk(Math.round((w < 600 ? 800 : 900) * 0.7));
  const r = await js(OVERFLOW);
  ok(`layout ${w}px: nothing sticks out sideways`, r.scroll <= 0 && r.out.length === 0, r.scroll > 0 || r.out.length ? `scroll +${r.scroll}px; ${r.out.join('; ')}` : '');
  const st = await js(`(() => { const s = [...document.querySelectorAll('.stamp[data-thud]')]; return { landed: s.filter(x => x.classList.contains('in') && Number(getComputedStyle(x).opacity) > 0.8).length, total: s.length, late: s.filter(x => !x.classList.contains('in')).map(x => x.textContent.trim()).slice(0, 5) }; })()`);
  ok(`layout ${w}px: all ${st.total} stamps land when scrolled to`, st.landed === st.total, `${st.landed} landed; waiting: ${st.late.join(', ')}`);
  const errs = takeErrors();
  ok(`layout ${w}px: no page errors`, errs.length === 0, errs.slice(0, 4).join(' | '));
}

// ---------- 2. structure, images, fonts (1440) ----------
await load({ width: 1440 });
await walk(600);
const anchors = await js(`[...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => h.length > 1 && !document.getElementById(h.slice(1)))`);
ok('every #link has a target', anchors.length === 0, anchors.join(', '));
const ids = await js(`(() => { const seen = {}, dup = []; document.querySelectorAll('[id]').forEach(e => { if (seen[e.id]) dup.push(e.id); seen[e.id] = 1; }); return dup; })()`);
ok('no duplicate ids', ids.length === 0, ids.join(', '));
const imgs = await js(`[...document.images].map(i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, alt: i.getAttribute('alt') }))`);
const badImgs = imgs.filter((i) => !i.ok).map((i) => i.src);
ok(`all ${imgs.length} images load`, badImgs.length === 0, badImgs.join(', '));
ok('every image has alt text', imgs.every((i) => i.alt && i.alt.trim().length > 3));
const fonts = await js(`[...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')))]`);
for (const fam of ['Sofia Sans', 'Sofia Sans Extra Condensed', 'Kalam', 'Baloo Tamma 2']) ok(`font loads: ${fam}`, fonts.includes(fam), fonts.includes(fam) ? '' : `loaded: ${fonts.join(', ')}`);
const h1 = await js(`document.querySelectorAll('h1').length`);
ok('exactly one h1', h1 === 1, String(h1));
const ext = await js(`[...document.querySelectorAll('a[href^="http"]')].filter(a => !(a.relList.contains('noopener') || a.target !== '_blank')).length`);
ok('external links opening new tabs use noopener', ext === 0, String(ext));
takeErrors();

// ---------- 3. hero stickers and the pencil line ----------
await js(`(window.scrollTo({ top: 0, behavior: 'instant' }), true)`);
await pause(2400);
const st3 = await js(`[...document.querySelectorAll('.sticker')].map(x => ({ o: Number(getComputedStyle(x).opacity), t: x.textContent.trim().slice(0, 12) }))`);
ok('hero: all 6 stickers are on the wall', st3.length === 6 && st3.every((x) => x.o > 0.9), JSON.stringify(st3));
await js(`(window.scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) / 2, behavior: 'instant' }), true)`);
await pause(1200);
const inkDrawn = () => js(`(() => { const q = [...document.querySelectorAll('.trail .ink')], seen = q.filter(x => { const r = x.ownerSVGElement.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }); return { p: Math.max(...seen.map(x => 1 - parseFloat(x.style.strokeDashoffset) / parseFloat(x.style.strokeDasharray))), parts: q.length, pencil: !!document.querySelector('.trail-pencil') }; })()`);
const pen = await inkDrawn();
ok('pencil line follows the scroll', pen.pencil && pen.parts === 8 && pen.p > 0.2 && pen.p < 0.8, JSON.stringify(pen));
await js(`(window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }), true)`);
await pause(2000);
const penEnd = await inkDrawn();
ok('pencil line finishes at the postcard', penEnd.p > 0.999, JSON.stringify(penEnd));

// ---------- 3b. peeling the stickers (real mouse and touch input) ----------
const stickerAt = (i) => js(`(() => { const s = document.querySelectorAll('.sticker')[${i}], r = s.querySelector('.st-face').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, folded: getComputedStyle(s.querySelector('.st-back')).visibility === 'visible', glue: s.classList.contains('away'), tidy: !document.querySelector('.tidy').hidden }; })()`);
async function pull(i, dx, dy, { touch = false, look = false } = {}) {
  const from = await stickerAt(i);
  const send1 = (kind, x, y) => (touch
    ? send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[kind], touchPoints: kind === 'up' ? [] : [{ x, y }] })
    : send('Input.dispatchMouseEvent', { type: { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[kind], x, y, button: 'left', buttons: kind === 'up' ? 0 : 1, clickCount: 1 }));
  await send1('down', from.x, from.y);
  for (let k = 1; k <= 10; k++) { await send1('move', from.x + dx * k / 10, from.y + dy * k / 10); await pause(16); }
  await pause(250);
  const during = look ? await stickerAt(i) : null;
  await send1('up', from.x + dx, from.y + dy);
  await pause(900);
  const to = await stickerAt(i);
  return { dx: Math.round(to.x - from.x), dy: Math.round(to.y - from.y), folded: during?.folded, glue: to.glue, tidy: to.tidy };
}
const near = (a, b, by = 14) => Math.abs(a - b) <= by;   // the stickers drift a little with the pointer
await load({ width: 1440 });
await pause(3200);
let pl = await pull(2, -40, -6, { look: true });
ok('stickers: a short pull folds one, letting go sticks it back', pl.folded && near(pl.dx, 0) && near(pl.dy, 0) && !pl.glue && !pl.tidy, JSON.stringify(pl));
pl = await pull(4, -300, -30);
ok('stickers: a long pull moves one and leaves a glue mark', near(pl.dx, -300) && near(pl.dy, -30) && pl.glue && pl.tidy, JSON.stringify(pl));
pl = await pull(0, 3000, -3000);
const inside = await js(`(() => { const h = document.querySelector('.hero').getBoundingClientRect(), r = document.querySelector('.sticker .st-face').getBoundingClientRect(); return r.left >= h.left && r.right <= h.right && r.top >= h.top - 1 && r.bottom <= h.bottom; })()`);
ok('stickers: cannot be dragged off the wall', inside, JSON.stringify(pl));
await click('.tidy');
await until(`document.querySelectorAll('.sticker.away').length === 0 && document.querySelector('.tidy').hidden`);
const tidied = await js(`({ away: document.querySelectorAll('.sticker.away').length, hidden: document.querySelector('.tidy').hidden })`);
ok('stickers: "put them back" sends them home and hides itself', tidied.away === 0 && tidied.hidden, JSON.stringify(tidied));
await load({ width: 1440, reduced: true });
await pause(400);
pl = await pull(4, -300, -30, { look: true });
ok('stickers: with reduced motion they move without folding', near(pl.dx, -300, 2) && near(pl.dy, -30, 2) && !pl.folded, JSON.stringify(pl));
await send('Emulation.setTouchEmulationEnabled', { enabled: true });
await load({ width: 390, height: 844 });
await js(`(document.querySelectorAll('.sticker')[2].scrollIntoView({ block: 'center', behavior: 'instant' }), true)`);
await pause(3200);
pl = await pull(2, 100, 0, { touch: true, look: true });
ok('stickers (phone): a sideways finger moves one', Math.abs(pl.dx) > 30 && pl.glue, JSON.stringify(pl));
const y0 = await js('scrollY');
const spot = await stickerAt(1);
await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: spot.x, y: spot.y }] });
for (let k = 1; k <= 12; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: spot.x, y: spot.y - k * 15 }] }); await pause(16); }
await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await pause(500);
const y1 = await js('scrollY');
ok('stickers (phone): swiping up on one still scrolls the page', y1 - y0 > 100 && !(await stickerAt(1)).glue, `scrolled ${Math.round(y1 - y0)}px`);
await send('Emulation.setTouchEmulationEnabled', { enabled: false });
const peelErrs = takeErrors();
ok('stickers: no page errors', peelErrs.length === 0, peelErrs.join(' | '));
await load({ width: 1440 });

// ---------- 4. bay filters ----------
const bays = await js(`[...document.querySelectorAll('.bay')].map(b => ({ bay: b.dataset.bay, count: Number(b.querySelector('.count').textContent) }))`);
for (const b of [...bays.slice(1), bays[0]]) {
  await click(`.bay[data-bay="${b.bay}"]`);
  await pause(150);
  const st = await js(`({ shown: [...document.querySelectorAll('.board .card')].filter(c => !c.hidden && c.offsetParent !== null).length, pressed: [...document.querySelectorAll('.bay')].filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.dataset.bay), status: document.querySelector('.bay-status').textContent })`);
  ok(`filter "${b.bay}": shows ${b.count} card${b.count === 1 ? '' : 's'}`, st.shown === b.count && st.pressed.length === 1 && st.pressed[0] === b.bay && st.status.length > 5, `shown ${st.shown}, pressed ${st.pressed}, status "${st.status}"`);
}
ok('filter total is 11 jobs', bays[0].count === 11 && bays.slice(1).reduce((n, b) => n + b.count, 0) >= 11);

// ---------- 5. copy button and mail ----------
await js(`(document.querySelector('.copy').scrollIntoView({ block: 'center', behavior: 'instant' }), true)`);
await until(`(async () => { const at = () => { const r = document.querySelector('.copy').getBoundingClientRect(); return r.left + ',' + r.top; }; const a = at(); await new Promise(r => setTimeout(r, 400)); return a === at(); })()`); // the cards have stopped sliding
await click('.copy');
await until(`document.querySelector('.copy').classList.contains('copied')`, 1700);
const copied = await js(`(() => { const b = document.querySelector('.copy'); return { cls: b.classList.contains('copied'), msg: b.getAttribute('data-msg'), live: document.getElementById('announce').textContent }; })()`);
ok('copy button: confirms on click', copied.cls && !!copied.msg, `msg "${copied.msg}"`);
if (copied.msg !== 'Copied!') note(`copy fell back in headless Edge: "${copied.msg}" (real browsers normally copy)`);
const clip = await js(`navigator.clipboard.readText().then(t => t, () => null)`);
if (clip === null) note('clipboard read-back is not allowed in headless Edge; the click and message were checked');
else ok('copy button: clipboard holds the winget command', clip === 'winget install winvitals', clip);
const mail = await js(`({ href: document.querySelector('.mail').getAttribute('href'), text: document.querySelector('.mail-text').textContent })`);
ok('email button: mailto filled in', mail.href === 'mailto:markalexander388@gmail.com', mail.href);
ok('email text: shown in full', mail.text === 'markalexander388@gmail.com', mail.text);
let errs = takeErrors();
ok('buttons: no page errors', errs.length === 0, errs.join(' | '));

// ---------- 5b. phones: short cards and folded day-job stories ----------
await load({ width: 390, height: 844, reduced: true });
const FOLD = `(() => { const seen = (e) => !!e && e.getClientRects().length > 0; const all = (q, r = document) => [...r.querySelectorAll(q)];
  return { short: all('.card-short').length, entries: all('.entry').length,
    closed: all('.card-short .done, .entry p').filter(seen).length,
    kept: all('.card-short, .entry').every(b => seen(b.querySelector('h3, h4')) && seen(b.querySelector('.stamp')) && all('.links a, .complaint', b).every(seen)),
    small: all('.more').filter(b => { const q = b.getBoundingClientRect(); return q.width < 44 || q.height < 44; }).length,
    off: all('.section-head h2').filter(h => h.getBoundingClientRect().left < 0).length }; })()`;
const fold = await js(FOLD);
ok('phone: 5 short cards and 10 day-job stories start folded', fold.short === 5 && fold.entries === 10 && fold.closed === 0, JSON.stringify(fold));
ok('phone: every folded heading, stamp, itch and link still shows', fold.kept);
ok('phone: the open buttons are big enough to tap', fold.small === 0, `${fold.small} too small`);
await click('.card-short .more');
await click('.entry .more');
const opened = await js(`[...document.querySelectorAll('.card-short.open .done, .entry.open p')].filter(e => e.getClientRects().length).length + '/' + document.querySelectorAll('.more[aria-expanded="true"]').length`);
ok('phone: tapping opens a card and a story', opened === '2/2', opened);
await load({ width: 390, height: 844 });
const cut = await js(`(async () => { const out = []; for (const h of document.querySelectorAll('.section-head h2')) for (const at of ['start', 'end']) { h.scrollIntoView({ block: at, behavior: 'instant' }); await new Promise(r => setTimeout(r, 200)); const x = h.getBoundingClientRect().left; if (x < 0) out.push(h.textContent + ' ' + Math.round(x)); } return out; })()`);
ok('phone: section titles never slide off the left edge', cut.length === 0, cut.join(', '));
await load({ width: 1440 });
const wide = await js(`(() => { const seen = (e) => e.getClientRects().length > 0; return { text: [...document.querySelectorAll('.card .done, .entry p')].every(seen), more: [...document.querySelectorAll('.more')].filter(seen).length }; })()`);
ok('desktop: nothing is folded and no open buttons show', wide.text && wide.more === 0, JSON.stringify(wide));

// ---------- 6. night shift switch ----------
await load({ width: 1280, clearStorage: true });
let th = await js(`({ theme: document.documentElement.dataset.theme, pressed: document.querySelector('.switch').getAttribute('aria-pressed') })`);
ok('theme: day shift when the system is light', th.theme === 'light' && th.pressed === 'false', JSON.stringify(th));
await click('.switch');
await until(`localStorage.getItem('theme') === 'dark'`);
th = await js(`({ theme: document.documentElement.dataset.theme, pressed: document.querySelector('.switch').getAttribute('aria-pressed'), saved: localStorage.getItem('theme'), meta: document.querySelector('meta[name=theme-color]').content })`);
ok('theme: switch turns on night shift and saves it', th.theme === 'dark' && th.pressed === 'true' && th.saved === 'dark' && th.meta === '#161a20', JSON.stringify(th));
await load({ width: 1280 });
th = await js(`document.documentElement.dataset.theme`);
ok('theme: choice survives a reload', th === 'dark', th);
await load({ width: 1280, scheme: 'dark', clearStorage: true });
th = await js(`document.documentElement.dataset.theme`);
ok('theme: night shift when the system is dark', th === 'dark', th);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
await until(`document.documentElement.dataset.theme === 'light'`);
th = await js(`document.documentElement.dataset.theme`);
ok('theme: follows the system live while nothing is saved', th === 'light', th);
errs = takeErrors();
ok('theme: no page errors', errs.length === 0, errs.join(' | '));

// ---------- 7. reduced motion ----------
await load({ width: 1440, reduced: true, clearStorage: true });
await pause(300);
const rm = await js(`(() => {
  const all = [...document.querySelectorAll('[data-reveal]')];
  const stamps = [...document.querySelectorAll('.stamp[data-thud]')];
  return { revealed: all.filter(e => e.classList.contains('in')).length, total: all.length,
    stampsVisible: stamps.filter(s => Number(getComputedStyle(s).opacity) > 0.8).length, stamps: stamps.length,
    stickers: [...document.querySelectorAll('.sticker')].filter(s => Number(getComputedStyle(s).opacity) > 0.9).length,
    glide: document.querySelectorAll('[data-glide]').length, letters: document.querySelectorAll('.name .ch').length,
    smooth: getComputedStyle(document.documentElement).scrollBehavior };
})()`);
ok('reduced motion: everything shown at once, nothing moves', rm.revealed === rm.total && rm.stampsVisible === rm.stamps && rm.stickers === 6 && rm.glide === 0 && rm.letters === 0, JSON.stringify(rm));
ok('reduced motion: no smooth scrolling', rm.smooth === 'auto', rm.smooth);

// ---------- 8. without JavaScript ----------
await send('Emulation.setScriptExecutionDisabled', { value: true });
await load({ width: 1440 });
await pause(400);
const nojs = await js(`(() => {
  const stamps = [...document.querySelectorAll('.stamp')];
  return { cls: document.documentElement.className, mail: document.querySelector('.mail-text').textContent,
    cards: [...document.querySelectorAll('.board .card')].filter(c => c.offsetParent !== null).length,
    stamps: stamps.filter(s => Number(getComputedStyle(s).opacity) > 0.8).length, total: stamps.length,
    stickers: [...document.querySelectorAll('.sticker')].filter(s => Number(getComputedStyle(s).opacity) > 0.9).length,
    name: document.querySelector('.name').textContent.replace(/\\s+/g, ' ').trim() };
})()`);
await load({ width: 390, height: 844 });
const nojsPhone = await js(`[...document.querySelectorAll('.card .done, .entry p')].filter(e => !e.getClientRects().length).length`);
await send('Emulation.setScriptExecutionDisabled', { value: false });
ok('no JavaScript: page still complete', nojs.cards === 11 && nojs.stamps === nojs.total && nojs.stickers === 6 && nojs.name === 'Mark Isidore Nicholas Alexander', JSON.stringify(nojs));
ok('no JavaScript: nothing is folded away on a phone', nojsPhone === 0, `${nojsPhone} hidden`);
ok('no JavaScript: email still readable', nojs.mail.includes('[at]'), nojs.mail);
takeErrors();

// ---------- 8b. the 404 page ----------
for (const scheme of ['light', 'dark']) {
  await load({ width: 390, scheme, url: BASE + '404.html', clearStorage: true });
  const p = await js(`({ styled: getComputedStyle(document.querySelector('.btn')).backgroundColor, h1: document.querySelector('h1').textContent, theme: document.documentElement.dataset.theme })`);
  const e = takeErrors();
  ok(`404 page (${scheme}): styled, follows the theme, no errors`, p.styled === 'rgb(243, 181, 47)' && p.h1 === '404' && p.theme === scheme && e.length === 0, e.join(' | ') || JSON.stringify(p));
}

// ---------- 9. accessibility (axe-core) ----------
const axePath = join(here, 'node_modules', 'axe-core', 'axe.min.js');
if (!existsSync(axePath)) {
  note('axe-core not installed: run "npm install" in tools/ for the accessibility check');
} else {
  const axeSrc = readFileSync(axePath, 'utf8');
  for (const run of [{ w: 1440, scheme: 'light' }, { w: 1440, scheme: 'dark' }, { w: 390, scheme: 'light' }, { w: 390, scheme: 'dark' }, { w: 390, scheme: 'dark', page: '404.html' }]) {
    await load({ width: run.w, scheme: run.scheme, reduced: true, clearStorage: true, url: BASE + (run.page || '') });
    await js(axeSrc + ';true');
    const res = await js(`axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }, resultTypes: ['violations'] })
      .then(r => r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, where: v.nodes.slice(0, 3).map(x => x.target.join(' ')).join(' ; '), why: (v.nodes[0].failureSummary || '').split('\\n').slice(1, 2).join('') })))`);
    const serious = res.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    ok(`accessibility (axe ${run.page || 'home'} ${run.w}px ${run.scheme}): no serious problems`, serious.length === 0, serious.map((v) => `${v.id} x${v.n}: ${v.where} ${v.why}`).join(' | '));
    for (const v of res.filter((x) => !serious.includes(x))) note(`axe ${run.w}px ${run.scheme} ${v.impact}: ${v.id} x${v.n} at ${v.where}`);
  }
  takeErrors();
}

// ---------- 10. HTML validity ----------
const hv = join(here, 'node_modules', 'html-validate', 'bin', 'html-validate.mjs');
if (existsSync(hv)) {
  const r = spawnSync(process.execPath, [hv, '--config', 'tools/.htmlvalidate.json', 'index.html', '404.html'], { encoding: 'utf8', cwd: root });
  ok('HTML is valid (html-validate, both pages)', r.status === 0, r.status === 0 ? '' : (r.stdout + r.stderr).trim().split('\n').slice(0, 6).join(' | '));
} else note('html-validate not installed: run "npm install" in tools/');

// ---------- 11. files and weight ----------
const html = readFileSync(join(root, 'index.html'), 'utf8');
const refs = [...html.matchAll(/(?:src|href)="(?!https?:|mailto:|#|data:)([^"]+)"/g)].map((m) => m[1].split(/[?#]/)[0]);
const missing = [...new Set(refs)].filter((f) => !existsSync(join(root, f)));
ok(`all ${new Set(refs).size} local files exist`, missing.length === 0, missing.join(', '));
const og = html.match(/property="og:image" content="[^"]*\/(img\/[^"]+)"/);
ok('share picture (og:image) exists', !!og && existsSync(join(root, og[1])), og ? og[1] : 'no og:image');
await load({ width: 1440, clearStorage: true });
loaded.clear();
await load({ width: 1440 });
await walk(700);
let total = 0;
for (const v of loaded.values()) if (v.url.startsWith(BASE)) total += v.bytes;
note(`page weight with every picture loaded: ${Math.round(total / 1024)} KB`);
ok('page weight under 1 MB', total < 1024 * 1024, `${Math.round(total / 1024)} KB`);

// ---------- 12. external links ----------
if (OFFLINE) {
  note('external links not checked (--offline)');
} else {
  const links = [...new Set([...html.matchAll(/href="(https?:[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&')))];
  const results = await Promise.all(links.map(async (u) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(u, { redirect: 'follow', signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (link check)' } });
      return { u, s: r.status };
    } catch (e) { return { u, s: 0, e: e.name }; } finally { clearTimeout(t); }
  }));
  for (const r of results) {
    if (r.s === 999 || r.s === 429 || r.s === 403) note(`link not checkable (HTTP ${r.s}, the site blocks robots): ${r.u}`);
    else ok(`link works: ${r.u}`, r.s >= 200 && r.s < 400, r.s ? `HTTP ${r.s}` : r.e);
  }
}

ws.close();
await cleanup();
console.log(`\n${passed} passed, ${failed} failed, ${notes.length} notes`);
process.exit(failed ? 1 : 0);
