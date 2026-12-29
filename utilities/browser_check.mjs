#!/usr/bin/env node
/* browser_check.mjs -- the page in a real browser, which no other harness
 * here is.
 *
 *   node utilities/browser_check.mjs index.html canvas.html ["reference/game/Cythera Data.hqx"]
 *
 * In every other check the page's scripts are run inside node:vm
 * against a hand-written DOM, and as ONE string, in which a
 * function hoists across the whole. So a load-order fault -- a top-level
 * statement in an earlier <script src> reading something a later file
 * declares -- passes every one of them and throws in a browser. Until
 * 18 September 2026 the only load-order check was a person running headless
 * Chrome by hand after a split; this is that, in the suite. The stub also
 * cannot see a stylesheet, a real canvas, or an exception a browser raises
 * that the stub does not, which is why the holistic review's findings were
 * all in what is drawn or written.
 *
 * What it does: serves the repository over HTTP on a loopback port (a
 * file:// page cannot fetch its archive; served, it can), opens each
 * page in headless Chrome, listens to its console and its exceptions, waits
 * for the thing the page is meant to do, and requires:
 *
 *   - no console error and no uncaught exception on index.html's load, and
 *     the brand line drawn by the last script, stopped by a load-order
 *     fault;
 *   - the archive, when the game is in reference/, opened through the page's
 *     ?src= path over HTTP: it is in the title line, the world is up, and
 *     the quiet failures that arrived on the way are counted -- each is a
 *     `quietly:` console warning, since the page is loaded with ?loud=1
 *     (quiet() in js/mac-bytes.js);
 *   - canvas.html loads with no console error, the only check of that page
 *     ever in the suite.
 *
 * HOW CHROME IS DRIVEN. Over its DevTools protocol on a pipe
 * (--remote-debugging-pipe: JSON messages on fds 3 and 4, NUL-terminated),
 * with no library: create a target, attach, enable Runtime, Log and Page,
 * navigate, poll an expression until it is true or the deadline passes,
 * read the DOM, close the browser. The first version used --dump-dom with
 * a virtual-time budget and hung for two minutes on every page, whatever
 * the page did -- the process wrote the DOM and did not exit -- so the
 * browser is closed from here and killed if it will not go.
 *
 * Chrome is found through $CHROME, then the PATH, then the Mac's
 * Applications folder; without one the check skips and states it, which
 * check_all.mjs also arranges by naming the binary under `requiredInputs`. */

import {spawn, execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {existsSync, mkdtempSync, mkdirSync, rmSync, createReadStream, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, extname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const [indexPage = 'index.html', canvasPage = 'canvas.html', archive] = process.argv.slice(2);

export function findChrome() {
  if (process.env.CHROME && existsSync(process.env.CHROME)) return process.env.CHROME;
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    try { const p = execFileSync('sh', ['-c', `command -v ${name}`], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim(); if (p) return p; } catch (e) { /* not on the path */ }
  }
  for (const p of ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
                   '/Applications/Chromium.app/Contents/MacOS/Chromium',
                   `${process.env.HOME}/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`])
    if (existsSync(p)) return p;
  return null;
}

const CHROME = findChrome();
if (!CHROME) { console.log('  skip: no Chrome or Chromium found ($CHROME, the PATH, /Applications)'); process.exit(0); }

// ---- a static server over the repository ----------------------------------
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css',
               '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm'};
const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = resolve(ROOT, '.' + path);
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  let st; try { st = statSync(file); } catch (e) { res.writeHead(404); res.end(); return; }
  if (!st.isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, {'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Content-Length': st.size});
  createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

// ---- the browser, over the pipe ---------------------------------------------
class Browser {
  constructor() {
    this.profile = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'grimoire-chrome-'));
    this.proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--disable-extensions', '--disable-background-networking', '--disable-sync', '--remote-debugging-pipe',
      `--user-data-dir=${this.profile}`, 'about:blank'],
      {stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe']});
    this.next = 1; this.waiting = new Map(); this.listeners = [];
    let buf = '';
    this.proc.stdio[4].setEncoding('utf8');
    this.proc.stdio[4].on('data', chunk => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\0')) >= 0) {
        const msg = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
        if (msg.id && this.waiting.has(msg.id)) { const {res, rej} = this.waiting.get(msg.id); this.waiting.delete(msg.id); msg.error ? rej(new Error(msg.error.message)) : res(msg.result); }
        else if (msg.method) for (const l of this.listeners) l(msg);
      }
    });
    this.exited = new Promise(r => this.proc.on('exit', r));
  }
  // There is a deadline on every call. Under the suite, with four
  // processes at
  // full tilt, one run of this check sat ten minutes on a call Chrome never
  // answered (19 September 2026); a hang is a failure here, not a wait.
  send(method, params = {}, sessionId) {
    const id = this.next++;
    const p = new Promise((res, rej) => {
      const t = setTimeout(() => { this.waiting.delete(id); rej(new Error(method + ' was not answered in 30 s')); }, 30000);
      this.waiting.set(id, {res: v => { clearTimeout(t); res(v); }, rej: e => { clearTimeout(t); rej(e); }});
    });
    this.proc.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + '\0');
    return p;
  }
  on(fn) { this.listeners.push(fn); }
  async close() {
    try { await Promise.race([this.send('Browser.close'), new Promise(r => setTimeout(r, 3000))]); } catch (e) { /* closing anyway */ }
    const gone = await Promise.race([this.exited.then(() => true), new Promise(r => setTimeout(() => r(false), 3000))]);
    if (!gone) try { this.proc.kill('SIGKILL'); } catch (e) { /* already gone */ }
    try { rmSync(this.profile, {recursive: true, force: true}); } catch (e) { /* a temp dir */ }
  }
}

/* Open a page, wait until `until` (an expression evaluated in the page) is
   true or the deadline passes, and return the DOM and what the console and
   the exception stream recorded. Each page is a fresh browser, so nothing is
   remembered between loads or from a previous run. */
async function load(url, until, deadlineMs, opts = {}) {
  const b = new Browser();
  const console_ = [];
  // The whole load under one deadline as well, whatever stalls inside it.
  let killer;
  const overall = new Promise((_, rej) => { killer = setTimeout(() => rej(new Error('the load did not finish in ' + Math.round((deadlineMs + 60000) / 1000) + ' s')), deadlineMs + 60000); });
  try {
    return await Promise.race([overall, drive()]);
  } catch (e) {
    return {dom: '', console: console_.concat([{level: 'exception', text: e.message, where: 'browser_check'}]), met: false, ms: 0};
  } finally { clearTimeout(killer); await b.close(); }
  async function drive() {
    const {targetId} = await b.send('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await b.send('Target.attachToTarget', {targetId, flatten: true});
    const s = (m, p) => b.send(m, p, sessionId);
    b.on(msg => {
      if (msg.sessionId !== sessionId) return;
      if (msg.method === 'Runtime.consoleAPICalled')
        console_.push({level: msg.params.type, text: msg.params.args.map(a => a.value !== undefined ? String(a.value) : (a.description || a.type)).join(' ')});
      else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        console_.push({level: 'exception', text: (d.exception && d.exception.description) || d.text, where: (d.url || '') + ':' + (d.lineNumber + 1)});
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error')
        console_.push({level: 'error', text: msg.params.entry.text + (msg.params.entry.url ? ' ' + msg.params.entry.url.replace(base, '') : '')});
    });
    await s('Runtime.enable'); await s('Log.enable'); await s('Page.enable');
    if (opts.device) {
      await s('Emulation.setDeviceMetricsOverride', {width: opts.device.width, height: opts.device.height, deviceScaleFactor: opts.device.scale || 2, mobile: true});
      await s('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5});
    }
    await s('Page.navigate', {url});
    const t0 = Date.now();
    let met = false;
    while (Date.now() - t0 < deadlineMs) {
      try { const r = await s('Runtime.evaluate', {expression: until, returnByValue: true}); if (r.result && r.result.value) { met = true; break; } } catch (e) { /* not ready */ }
      await new Promise(r => setTimeout(r, 200));
    }
    const dom = await s('Runtime.evaluate', {expression: 'document.documentElement.outerHTML', returnByValue: true});
    // A hook to drive the page further and take screenshots once it is up:
    // evaluate(expr) runs in the page and returns the value, shot(path)
    // writes a PNG of the viewport.
    let more = null;
    if (opts.then && met) more = await opts.then({
      evaluate: async expr => { const r = await s('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true}); return r.result ? r.result.value : undefined; },
      shot: async path => { const r = await s('Page.captureScreenshot', {format: 'png'}); writeFileSync(path, Buffer.from(r.data, 'base64')); return path; },
    });
    return {dom: (dom.result && dom.result.value) || '', console: console_, met, ms: Date.now() - t0, more};
  }
}

// And the process itself: nothing here may outlive ten minutes.
const watchdog = setTimeout(() => { console.log('\nFAIL — the browser check did not finish in ten minutes'); process.exit(1); }, 600000);

let failures = 0;
const fail = (what, why) => { failures++; console.log(`  FAIL ${what} — ${why}`); };
const text = html => html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
// The browser requests a favicon the site does not ship, and its 404 is
// the one error every load logs; it is not the page's doing and is left out.
const errors = c => c.filter(l => (l.level === 'error' || l.level === 'exception') && !/favicon\.ico/.test(l.text));
const describe = l => (l.where ? l.where + ' ' : '') + l.text.split('\n')[0].slice(0, 160);
const quietOnes = c => c.filter(l => l.level === 'warning' && /^quietly:/.test(l.text));

// ---- 1. index.html loads, and the last script ran ------------------------
// A fresh load ends one of two ways, both right: the gate, when the page
// would have to go to the network for a file, or the installer opened, when
// a copy is served beside the page (LOCAL_ARCHIVE_CANDIDATES) -- which it is
// on a checkout with the game in reference/, so here the first load is the
// whole installer path over HTTP, VISE extraction and all.
{
  const r = await load(base + indexPage + '?cache=skip&loud=1',
    'document.querySelector("#brand .brandVer") !== null && ((document.getElementById("landingGate") || {style: {}}).style.display === "flex" || /^(Title: |Archive error)/.test(document.getElementById("output").textContent) || document.getElementById("sourceStatus").classList.contains("failed"))', 90000);
  const errs = errors(r.console);
  const title = text((/id="output"[^>]*>([\s\S]*?)<\/pre>/.exec(r.dom) || ['', ''])[1]).trim();
  const gate = /id="landingGate" style="display: flex;/.test(r.dom);
  if (errs.length) fail('index.html', 'console errors on load. Found ' + errs.map(describe).join(' | '));
  else if (!r.met) fail('index.html', 'there is neither the gate nor a file after 90 s, and the output is "' + title.slice(0, 100) + '"');
  else if (!gate && !/^Title: /.test(title)) fail('index.html', 'the load ended without the gate and without a file. Found ' + title.slice(0, 120));
  else console.log(`  index.html: loads clean in a browser in ${r.ms} ms, the brand line is drawn and ${gate ? 'the gate stands' : 'the installer beside the page is open (' + title.slice(0, 50) + ')'}. ${quietOnes(r.console).length} quiet failures`);
}

// ---- 2. the archive, opened over HTTP
// --------------------------------------
/* With the archive open, the Seldane rasterizer against a face whose answer
   is known: each strike written as a TrueType by the panel's export
   (nfntToTrueType, one pixel to 64 units), loaded as a FontFace, and drawn
   back into the strike by rebuildStrike. A faithful rasterizer gives the
   strike back: the same metrics, location table, offset/width table and
   every bit inside the glyph columns. Not the same bytes: both shipped
   strikes have some sixty lit bits in the row padding past their last
   glyph, which nothing reads and a rewrite writes as zero. This is the only
   harness with real fonts, which is why it is here. Added 26 September 2026,
   when it was the control that showed that every letter was drawn two
   thirds of its height and a column to the left; the control below, the
   sizing it replaced, must fail, or there is no difference to the check. */
const SELDANE_ROUND_TRIP = `(async () => { try {
  const fork = window.CYTHERA_RSRC; const strikes = seldaneStrikes() || [];
  const bits = (s, y, x) => (s.strike[y * s.rowWords * 2 + (x >> 3)] >> (7 - (x & 7))) & 1;
  const whole = (a, b) => {
    for (const k of ['firstChar', 'lastChar', 'widMax', 'kernMax', 'nDescent', 'fRectWidth', 'fRectHeight', 'ascent', 'descent', 'leading'])
      if (a[k] !== b[k]) return k + ' ' + b[k] + ' for ' + a[k];
    if (a.loc.join() !== b.loc.join()) return 'the location table';
    if (a.ow.join() !== b.ow.join()) return 'the offset/width table';
    const end = a.loc[a.nGlyphs];
    for (let y = 0; y < a.fRectHeight; y++) for (let x = 0; x < end; x++) if (bits(a, y, x) !== bits(b, y, x)) return 'the bit at (' + x + ', ' + y + ')';
    return '';
  };
  const out = [];
  for (const e of strikes) {
    const spec = nfntSpec(fork.dataOf('NFNT', e));
    const fam = 'RoundTrip' + e.id;
    const ttf = nfntToTrueType(spec, { family: fam });
    const bytes = ttf instanceof Uint8Array ? ttf : new Uint8Array(await ttf.arrayBuffer());
    const face = new FontFace(fam, bytes.slice().buffer); await face.load(); document.fonts.add(face);
    const why = whole(spec, nfntSpec(writeNFNT(rebuildStrike(spec, fam))));
    const keep = strikeFit; strikeFit = s => ({ px: s.fRectHeight - s.descent, base: s.ascent });
    let control; try { control = !whole(spec, nfntSpec(writeNFNT(rebuildStrike(spec, fam)))); } finally { strikeFit = keep; }
    let letters = 0; for (let i = 0; i < spec.nGlyphs - 1; i++) if (spec.loc[i + 1] > spec.loc[i]) letters++;
    out.push({ id: e.id, same: !why, why, control, letters });
  }
  return { strikes: out };
} catch (e) { return { error: e.message }; } })()`;
/* For the search every page is read by drawing it (js/page-search.js),
   which can be checked only in a real browser: the node:vm stub has no text
   nodes and no
   gallery cells. The panel is opened and left until the crawl is done, then
   a sentence each from a static panel (Credits), a tab (Mechanics, Status)
   and a detail page the Characters gallery opened is searched for, a
   phrase with its words out of order must match nothing, and the view the
   crawl drew over must be back with the tabs shown. */
/* The glossary (installGlossary, js/page-labels.js) on a sheet with prose:
   the first mention of each term is bold once, never inside a link, a
   button or a heading, and a click shows its meaning and a click elsewhere
   hides it. The control is the count: a sheet with no term bold fails, so
   an observer that never ran cannot pass. */
const GLOSSARY_RUN = `(async () => { try {
  showCategory('MECH_PUZZLES');
  await new Promise(r => setTimeout(r, 800));
  const grid = document.getElementById('sheetGrid');
  const glossed = [...grid.querySelectorAll('.gloss')].map(e => e.getAttribute('data-term'));
  const inside = grid.querySelectorAll('a .gloss, button .gloss, h3 .gloss, h4 .gloss, summary .gloss').length;
  const first = grid.querySelector('.gloss'), tip = document.getElementById('glossTip');
  let shown = '', hidden = false;
  if (first && tip) { first.click(); shown = tip.style.display === 'block' ? tip.textContent : ''; document.body.click(); hidden = tip.style.display === 'none'; }
  return { glossed, twice: glossed.length - new Set(glossed).size, inside, shown, hidden };
} catch (e) { return { error: String(e) }; } })()`;

const SITE_SEARCH_RUN = `(async () => { try {
  const before = document.getElementById('categorySelect').value;
  const t0 = performance.now();
  // Closed before the reading is done, the page must be back
  // immediately (it stayed hidden under its still copy until 28 October
  // 2026).
  openSearch();
  await new Promise(r => setTimeout(r, 400));
  closeSearch();
  const early = { back: document.getElementById('categorySelect').value === before,
    shown: !document.getElementById('tabShell').classList.contains('siteHidden') && !document.querySelector('[data-site-cover]') };
  openSearch();
  for (let i = 0; i < 1200 && !(DERIVED.SITE_SEARCH && DERIVED.SITE_SEARCH.done); i++) await new Promise(r => setTimeout(r, 100));
  const S = DERIVED.SITE_SEARCH;
  const ms = Math.round(performance.now() - t0);
  const titles = q => S.pages.filter(p => searchMatches(parseSearchQuery(q), p.hay)).map(p => p.title + (p.trail ? ' | ' + p.trail : ''));
  const charPage = S.pages.find(p => p.open.d && /^char:/.test(p.open.d) && p.lines.length > 4);
  const word = charPage ? charPage.lines.find(l => l.length > 30) : '';
  const res = { done: S.done, ms, pages: S.pages.length, details: S.pages.filter(p => p.open.d).length,
    credits: titles('"Susan Kare"'), opened: titles('"Fate of Alaric"'), status: titles('"each food fills by a different amount"'),
    character: word ? titles('"' + word.replace(/"/g, '') + '"').length : 0, backwards: titles('"amount different a by"').length,
    open: document.getElementById('searchWrap').style.display, early };
  closeSearch();
  res.back = document.getElementById('categorySelect').value === before;
  res.shown = !document.getElementById('tabShell').classList.contains('siteHidden') && !document.querySelector('[data-site-cover]');
  // Opened again on the same file, the source of the pages is the copy
  // kept in IndexedDB rather than another reading.
  const n = S.pages.length;
  await new Promise(r => setTimeout(r, 1500));
  DERIVED.SITE_SEARCH = null;
  const t1 = performance.now();
  openSearch();
  for (let i = 0; i < 600 && !(DERIVED.SITE_SEARCH && DERIVED.SITE_SEARCH.done); i++) await new Promise(r => setTimeout(r, 50));
  res.again = { cache: DERIVED.SITE_SEARCH && DERIVED.SITE_SEARCH.cache, pages: DERIVED.SITE_SEARCH ? DERIVED.SITE_SEARCH.pages.length : 0, of: n, ms: Math.round(performance.now() - t1) };
  closeSearch();
  return res;
} catch (e) { return { error: e.message }; } })()`;
/* The Spanish table is not among the page's scripts: the Patches section
   adds it as a script element when it is first needed (spanishTable in
   js/page-mechanics.js), which only a browser does. So here it is loaded
   that way and the file is written from the open archive, both forks, and
   the pieces counted. */
const SPANISH_BUILD = `(async () => { try {
  const T = await spanishTable();
  const r = spanishBuild(T);
  if (!r) return { error: document.getElementById('spanishNote') ? document.getElementById('spanishNote').textContent : 'nothing built' };
  return { done: r.report.done, missing: r.report.missing.length, keys: r.report.keys };
} catch (e) { return { error: e.message }; } })()`;
/* The start screen's buttons carved in a real browser, the one place a word
   can be drawn in the game's font (plaque_check.mjs has the rest). The word
   carved on each button is drawn again in the shipped face and must sit
   where the old word sat, the middle of its ink's box within two pixels
   of the old one's either way; cut in, it must darken the old word's box by three
   levels or more against the lifted stone, and an empty word, the negative
   control, must leave the box as lifted. Then the eight pictures are
   written into the fork, Your Patch has them as one edit, and after
   Restore the Buttons the shipped bytes are back. And the cut itself,
   measured on
   Onward by the workbench's tools/plaques/ and written into
   START_PLAQUES.cut: Onward cut in the shipped face onto the two Onward
   buttons must be like the shipped carving, both taken as a difference
   from
   the lifted stone and smoothed over three pixels, at a correlation of 0.7
   or more (0.84 and 0.89 on 22 October 2026), and the control, the same
   cut with its light and shade reversed, at least 0.4 below that (-0.32
   and 0.20). */
const START_BUTTONS_RUN = `(async () => { try {
  await gameFontReady();
  const orig = openResourceFork(window.ARCHIVE_ORIGINAL_RSRC), { W, H } = START_PLAQUES, out = { buttons: [] };
  const boxLight = (rgba, k) => { let s = 0, n = 0; for (let y = k.y0; y <= k.y1; y++) for (let x = k.x0; x <= k.x1; x++) { const i = (y * W + x) * 4; s += plaqueLum(rgba[i], rgba[i + 1], rgba[i + 2]); n++; } return s / n; };
  for (const b of START_PLAQUES.buttons.filter(b => !b.grayed)) {
    const L = plaqueLift(forkPictureRGBA(orig, b.id).rgba, W, H, b.id), k = L.ink;
    const cover = plaqueCover(b.word, 'ArgosGame', k, START_PLAQUES.cut.lit.place);
    let x0 = W, x1 = -1, y0 = H, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (cover[y * W + x] > 0.3) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const empty = plaqueCarve(L, new Float32Array(W * H), W, H, 'lit');
    out.buttons.push({ id: b.id, dx: (x0 + x1) / 2 - (k.x0 + k.x1) / 2, dy: (y0 + y1) / 2 - (k.y0 + k.y1) / 2,
      darker: boxLight(L.rgba, k) - boxLight(plaqueCarve(L, cover, W, H, 'lit'), k), emptyMoved: boxLight(L.rgba, k) - boxLight(empty, k) });
  }
  // Onward cut in the shipped face onto the Onward buttons, against the
  // shipped carving: both as a difference from the lifted stone, smoothed
  // over three pixels (the speckle differs), correlated over the old word's
  // box. The control reverses the cut's light and shade.
  const smooth3 = (a, w, h) => { const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const yy = y + j, xx = x + i; if (yy >= 0 && yy < h && xx >= 0 && xx < w) { s += a[yy * w + xx]; n++; } } o[y * w + x] = s / n; } return o; };
  const corrOf = (a, b) => { let ma = 0, mb = 0; for (let i = 0; i < a.length; i++) { ma += a[i]; mb += b[i]; } ma /= a.length; mb /= b.length; let ab = 0, aa = 0, bb = 0; for (let i = 0; i < a.length; i++) { const x = a[i] - ma, y = b[i] - mb; ab += x * y; aa += x * x; bb += y * y; } return ab / Math.sqrt(aa * bb); };
  const onward = START_PLAQUES.buttons.find(b => b.word === 'Onward' && !b.grayed), board = forkPictureRGBA(orig, START_PLAQUES.board);
  out.match = [];
  for (const [lighting, px] of [['lit', forkPictureRGBA(orig, onward.id).rgba], ['board', plaqueCrop(board.rgba, board.W, onward.x, onward.y, W, H)]]) {
    const L = plaqueLift(px, W, H, onward.id), k = L.ink, cover = plaqueCover('Onward', 'ArgosGame', k, START_PLAQUES.cut[lighting].place);
    const diff = rgba => { const d = new Float32Array(W * H); for (let i = 0; i < W * H; i++) d[i] = plaqueLum(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]) - plaqueLum(L.rgba[i * 4], L.rgba[i * 4 + 1], L.rgba[i * 4 + 2]); return smooth3(d, W, H); };
    const inBox = d => { const v = []; for (let y = k.y0 - 2; y <= k.y1 + 2; y++) for (let x = k.x0 - 2; x <= k.x1 + 2; x++) v.push(d[y * W + x]); return v; };
    const shipped = inBox(diff(px)), cut = inBox(diff(plaqueCarve(L, cover, W, H, lighting)));
    const wts = START_PLAQUES.cut[lighting].weights, kept = wts.slice();
    wts[1] = -kept[1]; wts[2] = -kept[2];
    let reversed; try { reversed = inBox(diff(plaqueCarve(L, cover, W, H, lighting))); } finally { wts[1] = kept[1]; wts[2] = kept[2]; }
    out.match.push({ lighting, corr: corrOf(cut, shipped), control: corrOf(reversed, shipped) });
  }
  out.written = await carveStartButtons();
  out.patch = basketEdits().fork;
  restoreStartButtons();
  const same = id => { const a = forkPictureRGBA(window.CYTHERA_RSRC, id).data, e = orig.resourcesByType.PICT.find(x => x.id === id), b = orig.dataOf('PICT', e); return a.length === b.length && a.every((v, i) => v === b[i]); };
  out.restored = [START_PLAQUES.board].concat(START_PLAQUES.buttons.map(b => b.id)).every(same) && !startButtonsCarved();
  return out;
} catch (e) { return { error: e.message }; } })()`;
let opened = 'no archive given', seldane = 'not run', spanish = 'not run', plaques = 'not run';
if (archive && existsSync(resolve(ROOT, archive))) {
  const r = await load(base + indexPage + '?cache=skip&loud=1&src=' + encodeURIComponent(archive),
    '/^(Title: |Archive error)/.test(document.getElementById("output").textContent) || document.getElementById("sourceStatus").classList.contains("failed")', 90000,
    { then: async ({evaluate}) => Object.assign({}, await evaluate(SELDANE_ROUND_TRIP), { spanish: await evaluate(SPANISH_BUILD), plaques: await evaluate(START_BUTTONS_RUN), glossary: await evaluate(GLOSSARY_RUN), search: await evaluate(SITE_SEARCH_RUN) }) });
  const errs = errors(r.console), quiet = quietOnes(r.console);
  const title = text((/id="output"[^>]*>([\s\S]*?)<\/pre>/.exec(r.dom) || ['', ''])[1]).trim();
  const status = text((/id="sourceStatus"[^>]*>([\s\S]*?)<\/(?:pre|div|span)>/.exec(r.dom) || ['', ''])[1]).trim();
  if (errs.length) fail('archive over http', 'console errors: ' + errs.map(describe).join(' | '));
  else if (!/^Title: /.test(title)) fail('archive over http', 'the archive is not open' + (r.met ? '' : ' after 90 s') + '. The output is "' + title.slice(0, 100) + '" and the status ' + status.slice(0, 160));
  else if (!/id="atlasPanel" style="display: (block|flex|grid)/.test(r.dom))
    fail('archive over http', 'there is no world with the archive open. Found ' + (r.dom.match(/id="atlasPanel"[^>]*/) || ['no atlas panel'])[0]);
  else if (!r.more || r.more.error) fail('seldane round trip', 'it did not run. Found ' + (r.more ? r.more.error : 'no result'));
  else if (!r.more.strikes.length) fail('seldane round trip', 'there is no NFNT to rewrite in the fork');
  else if (r.more.strikes.some(t => !t.same)) fail('seldane round trip', 'a strike rewritten from its TrueType is not the strike. Found ' + r.more.strikes.map(t => t.id + ' ' + t.why).join('; '));
  else if (r.more.strikes.some(t => t.control)) fail('seldane round trip', 'the control, the sizing this replaced, gave a strike back too, so there is no difference to the check');
  else {
    seldane = 'both Seldane strikes rewritten from their TrueType come back whole (' + r.more.strikes.map(t => t.letters + ' letters').join(', ') + ') and the old sizing does not';
    console.log('  ' + seldane);
    const es = r.more.spanish;
    if (!es || es.error) fail('spanish', 'the Spanish file was not written in the browser. Found ' + (es ? es.error : 'no result'));
    else if (es.missing) fail('spanish', es.missing + ' pieces of the shipped file have no Spanish');
    else { spanish = `the Spanish table is loaded on demand, for ${es.done} pieces and ${es.keys} keyword lists`; console.log('  ' + spanish); }
    const ss = r.more.search;
    if (!ss || ss.error) fail('search', 'the pages were not read (' + (ss ? ss.error : 'no result') + ')');
    else if (!ss.done) fail('search', 'reading the pages had not finished after ' + ss.ms + ' ms, at ' + ss.pages + ' pages');
    else if (!ss.credits.some(t => /^Credits/.test(t))) fail('search', 'the wrong hits for a name in the Credits panel. Found ' + JSON.stringify(ss.credits));
    else if (!ss.opened.includes('Open File')) fail('search', 'the wrong hits for the scenario’s name, in the first line about the file. Found ' + JSON.stringify(ss.opened));
    else if (!ss.status.some(t => /Status/.test(t))) fail('search', 'a sentence of Mechanics, Status finds ' + JSON.stringify(ss.status));
    else if (ss.details < 500 || !ss.character) fail('search', ss.details + ' detail pages in all, and for a line of a character’s page there are hits on ' + ss.character + ' pages');
    else if (ss.backwards) fail('search', 'a phrase with its words out of order matched ' + ss.backwards + ' pages');
    else if (ss.again.cache !== 'hit' || ss.again.pages !== ss.again.of) fail('search', 'opened again, the pages were not taken from the kept copy (' + JSON.stringify(ss.again) + ')');
    else if (!ss.early.back || !ss.early.shown) fail('search', 'closed before the pages were all read, the page is ' + (ss.early.shown ? 'shown' : 'still hidden under its copy') + (ss.early.back ? '' : ', on another view'));
    else if (!ss.back || !ss.shown || ss.open !== 'block') fail('search', 'after reading the pages the view is ' + (ss.back ? '' : 'not ') + 'back, the tabs are ' + (ss.shown ? 'shown' : 'hidden') + ' and the panel is ' + ss.open);
    else console.log('  search: ' + ss.pages + ' pages in ' + ss.ms + ' ms, ' + ss.details + ' of them detail pages, the Credits, hits for a Mechanics sentence and a character’s line, the same view as before the search, and the kept copy opened in ' + ss.again.ms + ' ms the second time');
    const gl = r.more.glossary;
    if (!gl || gl.error) fail('glossary', 'it did not run (' + (gl ? gl.error : 'no result') + ')');
    else if (!gl.glossed.length) fail('glossary', 'no term is bold on Mechanics › Puzzles');
    else if (gl.twice || gl.inside) fail('glossary', gl.twice + ' terms bold twice, and ' + gl.inside + ' inside a link, a button or a heading');
    else if (!gl.shown || !gl.hidden) fail('glossary', 'a click on a term ' + (gl.shown ? 'showed its meaning, and a click elsewhere did not hide it' : 'did not show its meaning'));
    else console.log('  glossary: ' + gl.glossed.length + ' terms bold on Mechanics › Puzzles (' + gl.glossed.join(', ') + '), and a click shows "' + gl.shown.slice(0, 60) + '…"');
    const sb = r.more.plaques;
    if (!sb || sb.error) fail('start buttons', 'they were not carved in the browser. Found ' + (sb ? sb.error : 'no result'));
    else {
      const off = sb.buttons.filter(b => Math.abs(b.dx) > 2 || Math.abs(b.dy) > 2), faint = sb.buttons.filter(b => b.darker < 3), moved = sb.buttons.filter(b => Math.abs(b.emptyMoved) > 0.01);
      if (sb.buttons.length !== 6) fail('start buttons', sb.buttons.length + ' buttons were tried, not 6');
      else if (off.length) fail('start buttons', 'a word is drawn away from the old one. Found ' + off.map(b => 'PICT ' + b.id + ' by ' + b.dx.toFixed(1) + ', ' + b.dy.toFixed(1)).join('; '));
      else if (faint.length) fail('start buttons', 'a word cut in darkens its box by less than three levels. Found ' + faint.map(b => 'PICT ' + b.id + ' ' + b.darker.toFixed(1)).join('; '));
      else if (moved.length) fail('start buttons', 'the negative control, an empty word, changed the stone. Found ' + moved.map(b => 'PICT ' + b.id).join(', '));
      else if (sb.written !== 8) fail('start buttons', sb.written + ' pictures were written, not 8');
      else if (!(sb.patch || []).includes('the carved start screen buttons') || (sb.patch || []).some(k => /^PICT /.test(k))) fail('start buttons', 'Your Patch does not have them as one edit. Found ' + (sb.patch || []).join(', '));
      else if (!sb.restored) fail('start buttons', 'Restore the Buttons did not put the shipped pictures back');
      else if (!sb.match || sb.match.some(m => !(m.corr >= 0.7) || !(m.control <= m.corr - 0.4))) fail('start buttons', 'Onward cut in the shipped face does not match the shipped carving. Found ' + JSON.stringify(sb.match));
      else { console.log('  start buttons, Onward against the shipped carving, ' + sb.match.map(m => m.lighting + ' ' + m.corr.toFixed(2) + ' (reversed ' + m.control.toFixed(2) + ')').join(', '));
        plaques = 'the start screen\u2019s six words drawn in the game\u2019s font sit where the old ones did and darken their boxes by ' + Math.min(...sb.buttons.map(b => b.darker)).toFixed(0) + ' levels or more, an empty word changes nothing, and the eight pictures are written and put back'; console.log('  ' + plaques); }
    }
    opened = `the archive is open over http in ${r.ms} ms (${title.slice(0, 60)}), ${quiet.length} quiet failures on the way`;
    console.log('  ' + opened);
    for (const l of quiet.slice(0, 8)) console.log('    ' + l.text.slice(0, 140));
  }
} else console.log('  ' + (archive ? 'no archive at ' + archive : 'no archive given') + ', so the open-over-http half is not run');

// ---- 3. the page at phone width ---------------------------------------------
// The maintainer reviews every revision on an iPhone, and five handoff items
// are "unjudged on a screen". This is the part of that for a check: the
// open archive at 390 by 844 with touch emulated (an iPhone 14's points),
// then the views he keeps having to visit, each measured and photographed.
// Measured: the page must not be wider than the phone (a horizontal scroll
// is the layout fault a phone shows first), and no visible element may
// reach past its right edge; tap targets under 24 px tall are counted and
// reported, not failed, since the site's chips are small by design. The
// screenshots go to $TMPDIR/grimoire_shots/, one per view, to be looked at
// instead of the phone; they are evidence for a person, not a pin.
const SHOTS = join(process.env.TMPDIR || tmpdir(), 'grimoire_shots');
let phone = 'not run';
if (archive && existsSync(resolve(ROOT, archive))) {
  mkdirSync(SHOTS, {recursive: true});
  const VIEWS = [
    ['world', ''],
    ['hero', "showCategory('CHARACTERS'); showCharacterDetail(1)"],
    ['prop', "showCategory('PROPS'); showPropTypeDetail(76)"],
    ['mechanics', "showCategory('MECHANICS')"],
    // Mechanics, at Combat open: the rules set as equations (mechEq, 2 November
    // 2026), whose long lines must wrap inside the phone's width.
    ['mechCombat', "showCategory('MECHANICS'); const d = document.getElementById('mech-combat'); d.open = true; d.scrollIntoView()"],
    // Sleeping, whose caption and bonus set a division as a stacked fraction
    // (mechFrac), which must stay inside the phone's width.
    ['mechSleep', "showCategory('MECHANICS'); const d = document.getElementById('mech-sleep'); d.open = true; d.scrollIntoView()"],
    ['skills', "showCategory('SKILLS')"],
    // Data > Patches, at the scenario in Spanish.
    ['spanish', "showCategory('PATCHES'); const d = document.getElementById('spanishMaker').closest('details'); if (d) d.open = true; document.getElementById('spanishMaker').scrollIntoView()"],
    ['tools', "showCategory('TOOLS')"],
    // Components > Fonts, at the start screen's buttons, carved in the game's font.
    ['buttons', "showCategory('FONTS'); await carveStartButtons(); renderMacRsrcSheet(); await new Promise(r => setTimeout(r, 300)); const sb = document.getElementById('startButtons'); if (sb) sb.scrollIntoView()"],
    // Data > License, a stub: two short sections, a picker and one link out.
    ['license', "showCategory('LICENSE')"],
    // Data > Saved Game with the scenario open: Make a Save, under the records.
    ['saveMaker', "showCategory('SAVEGAME'); document.getElementById('saveMaker').scrollIntoView()"],
    // Data > Patches, at Make a Scenario: the form's six rows and three
    // buttons. The tab is drawn a moment after it is requested, so it is
    // requested in a separate view, with the section in the next.
    ['patches', "showCategory('PATCHES')"],
    ['scenarioMaker', "const d = document.getElementById('scenarioMaker').closest('details'); if (d) d.open = true; document.getElementById('scenarioMaker').scrollIntoView()"],
    ['dataFork', "showCategory('DATAFORK')"],
    // A script's page: the head, the one row of views and the code, which
    // scrolls sideways inside its pane rather than widening the page.
    ['script', "setScriptFold('structured'); jumpToResource(0x1A13)"],
    // A zone: the map, its toggles and the square panel (22 September 2026,
    // when the toggles moved up under the map).
    ['zone', "jumpToResource(0x8003); document.getElementById('charControls').scrollIntoView()"],
    // The same zone with the toggles opened over the map from its Layers
    // button (7 October 2026), the map at the top of the screen.
    ['zoneLayers', "jumpToResource(0x8003); toggleMapLayersSheet(true); document.getElementById('mapStage').scrollIntoView()"],
    // The dialogue tab, whose cards have wide tables.
    ['dialogue', "showCategory('23'); document.querySelector('#sheetGrid details').open = true; document.querySelector('#sheetGrid details').scrollIntoView()"],
    // Data > Patches, at the program's fixes: a list of long titles with
    // their words folded under each (28 September 2026).
    ['patchbar', "showCategory('PATCHES'); fixPreset('tested'); DATAFIX_STATE.open.add('talk'); renderDataFixMaker(); document.getElementById('fixSearch').scrollIntoView()"],
    ['fixsearch', "showCategory('PATCHES'); const q = document.getElementById('fixSearch'); q.value = 'aethon'; q.oninput(); q.scrollIntoView()"],
    ['fixchanges', "showCategory('PATCHES'); fixPreset('none'); DATAFIX_STATE.q = ''; DATAFIX_STATE.open.add('talk'); DATAFIX_STATE.open.add('interface'); renderDataFixMaker(); const o = [...document.querySelectorAll('.appFixRow')].find(x => /Option-p/.test(x.textContent)); o.querySelector('.fixChangesLink').click(); const r = [...document.querySelectorAll('.appFixRow')].find(x => /Neoptolemus stays closed/.test(x.textContent)); r.querySelector('.fixChangesLink').click(); r.scrollIntoView()"],
    ['appfixes', "showCategory('PATCHES'); DATAFIX_STATE.open.add('interface'); renderDataFixMaker(); const d = document.getElementById('dataFixMaker').closest('details'); if (d) d.open = true; document.querySelector('.fixFold[open]').scrollIntoView()"],
    // Data > Patches, at the game's fixes, with the text and its options
    // chosen so the indented options and the buttons are drawn (28
    // September 2026).
    ['datafixes', "showCategory('PATCHES'); DATAFIX_STATE.open.add('rules'); DATAFIX_STATE.open.add('text'); dataFixGroup('rules', true); dataFixToggle('text', true); dataFixSpelling('spelling-uk'); const d = document.getElementById('dataFixMaker').closest('details'); if (d) d.open = true; document.getElementById('dataFixMaker').scrollIntoView()"],
    // The same, with the list of every change to the text open, filled
    // immediately rather than after the click as on the page.
    ['textchanges', "showCategory('PATCHES'); DATAFIX_STATE.open.add('text'); dataFixToggle('text', true); dataFixSpelling('spelling-uk'); DATAFIX_STATE.showText = true; renderDataFixMaker(); const b = document.querySelector('.dataFixChanges'); dataFixFillChanges(b); const d = document.getElementById('dataFixMaker').closest('details'); if (d) d.open = true; b.scrollIntoView()"],
    ['textchoices', "showCategory('PATCHES'); DATAFIX_STATE.open.add('text'); dataFixClear(); dataFixGroup('text', true); const d = document.getElementById('dataFixMaker').closest('details'); if (d) d.open = true; document.querySelector('.dataFixChoice').scrollIntoView()"],
  ];
  const MEASURE = `(() => {
    const w = window.innerWidth, out = {innerWidth: w, scrollWidth: document.documentElement.scrollWidth, over: [], small: 0, buttons: 0};
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      // Inside something that scrolls sideways on purpose -- the tab strips,
      // a wide table in its wrapper -- an element past the edge is what the
      // scroll is for; it is only a fault when nothing between it and the
      // page scrolls.
      let scroller = false;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { scroller = true; break; } }
      if (r.right > w + 1 && cs.position !== 'fixed' && !scroller && out.over.length < 6)
        out.over.push(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '') + ' right=' + Math.round(r.right));
      if ((el.tagName === 'BUTTON' || el.tagName === 'A') && r.height < 24) out.small++;
      if (el.tagName === 'BUTTON' || el.tagName === 'A') out.buttons++;
    }
    return out;
  })()`;
  // The installer beside the page when there is one, so the program's
  // figures are on the sheets photographed; the bare archive otherwise.
  const phoneUrl = base + indexPage + (existsSync(resolve(ROOT, 'reference/game/installers/Cythera.bin')) ? '?cache=skip&loud=1' : '?cache=skip&loud=1&src=' + encodeURIComponent(archive));
  const r = await load(phoneUrl,
    '/^(Title: |Archive error)/.test(document.getElementById("output").textContent) || document.getElementById("sourceStatus").classList.contains("failed")', 120000,
    {device: {width: 390, height: 844, scale: 2}, then: async page => {
      const views = [];
      for (const [name, drive] of VIEWS) {
        // A drive that throws leaves the page where it was, and the shot is
        // then of the wrong place with nothing shown; so it is shown.
        // A drive may await (the carved buttons); the evaluation waits for it.
        if (drive) { const went = await page.evaluate(`(async () => { try { ${drive}; } catch (e) { return String(e); } return 'ok'; })()`); if (went !== 'ok') console.log(`  view ${name}: its drive did not run, ${went}`); }
        await page.evaluate('new Promise(r => setTimeout(r, 400))');
        const m = await page.evaluate(MEASURE);
        const path = await page.shot(join(SHOTS, name + '.png'));
        views.push({name, m, path});
      }
      return views;
    }});
  const errs = errors(r.console);
  if (errs.length) fail('phone', 'console errors at phone width. Found ' + errs.map(describe).join(' | '));
  else if (!r.met || !r.more) fail('phone', 'the archive is not open at phone width');
  else {
    const wide = r.more.filter(v => v.m.scrollWidth > v.m.innerWidth + 1 || v.m.over.length);
    for (const v of wide) fail('phone', `${v.name}: the page is ${v.m.scrollWidth} px wide on a ${v.m.innerWidth} px phone` + (v.m.over.length ? '. Past the edge: ' + v.m.over.join(', ') : ''));
    const small = r.more.reduce((a, v) => a + v.m.small, 0), buttons = r.more.reduce((a, v) => a + v.m.buttons, 0);
    phone = `${r.more.length} views at 390 px, ${wide.length ? wide.length + ' wider than the phone' : 'none wider than the phone'}, ${small} of ${buttons} tap targets under 24 px. Screenshots in ${SHOTS}`;
    console.log('  phone: ' + phone);
  }
}

// ---- 4. canvas.html -----------------------------------------------------------
if (canvasPage && existsSync(resolve(ROOT, canvasPage))) {
  const r = await load(base + canvasPage, 'document.readyState === "complete" && document.querySelector("canvas") !== null', 20000);
  const errs = errors(r.console);
  if (errs.length) fail('canvas.html', 'console errors on load. Found ' + errs.map(describe).join(' | '));
  else if (!r.met) fail('canvas.html', 'no canvas element came up in 20 s');
  else console.log(`  canvas.html: loads clean in a browser in ${r.ms} ms`);
}

clearTimeout(watchdog);
server.close();
console.log(failures ? `\nFAIL — ${failures} problem(s)` : `\nbrowser: index.html and canvas.html load clean. ${opened}. ${phone}`);
process.exit(failures ? 1 : 0);
