#!/usr/bin/env node
// js/delv-datafixes.js and js/delv-datapatch.js, over the shipped scenario.
//
//   node utilities/data_fix_check.mjs index.html <Cythera Data.data> [collection dir] [--full]
//
// WHY. The fixes were built from 24 to 28 September 2026 as a handful of
// fixed patches, each written and checked whole: the found fixes, the
// community's, Bryce's six, the further fixes, the text, the maps, and the
// three kept apart. Since 28 September 2026 a visitor may choose any of
// them in the Patches section, which is several thousand million
// combinations nobody built. What makes any subset safe is that every edit
// checks what it expects before it writes: an offset's instruction, a
// run of instructions found once, a word found so many times, a record's
// fields. So what has to be held is that no fix leans on another having run
// (or not run) in a way its expectations do not catch. Four things:
//
// 1. EVERY FIX ALONE on the shipped file is good, and the patch written from
//    it, merged back onto the shipped file, is the patched file byte for
//    byte. The text with no option, with each option, and with each
//    spelling, likewise. And a fix's `newGame` is what the resources it
//    changes make it (3 November 2026): true for one a save has a copy of
//    always, the zones for a zone's thing list or explored map. Its control:
//    panpipes with the field taken out failed, naming the zone it needs.
// 2. EVERY FIX TOGETHER, in both spellings, is good and merges back. The
//    American one is the combined build's set plus the three kept apart,
//    and its patched file is pinned (the count of resources and a hash,
//    expected values in check_all.mjs): after a change to any fix it is
//    another one, and the value moves in the same commit, as a decoder
//    snapshot's does.
// 3. EVERY FIX LEFT OUT of all of them (--full, about a minute): the rest
//    still apply. With 1 and 2 this covers a fix that needs another before
//    it, or breaks when another is absent; it does not cover three-way
//    dependencies, which nothing found suggests exist. In the suite are 1,
//    2 and 4; --full was run when the fixes became choosable. Run it
//    whenever a fix is added.
// 5. THE PLACES THE TEXT'S LIST LINKS TO (29 September 2026): with each
//    spelling and every option, at every place for a row from
//    dataFixTextChanges must be the row's words in the shipped file, the
//    target of the link. A place the text changed twice (a British stem
//    inside a word a
//    fix put there) is counted and named. It must be one with an
//    explanation here.
// 6. (Ye olde spelling leaving what is typed, until 1 October 2026, when the
//    option was taken off the page.)
// 4. THE COMMUNITY'S LIST, DATA_FIX_COMMUNITY_TYPOS, against the collection
//    it was read out of, when the collection is here: the same pairs, in the
//    same order. The collection cannot be read on the page, so the list is
//    written
//    into js/delv-datafixes.js by community_text_patch.mjs --write-js, and a
//    list edited by hand, or a collection since changed, fails here.
//
// 7. EVERY METHOD IN A CLASS TABLE A FIX CHANGED IS FOUND (27 December 2026),
//    in every build of 1 and 2, by the program's lookup (TInterp::At, the
//    rule above dvmWriteClass in js/delv-asm.js). The painting's class for
//    the gong had its Use in a slot the lookup never reaches, so the fix
//    applied and merged back and the gong was silent in the game. All 866
//    entries of the shipped tables are found by the same rule. Its control
//    is that class with Use in its old slot, which must be reported.
//
// NEGATIVE CONTROLS. A fix on a file with the same fix already in it must
// stop, naming the fix: one of each kind (an edit at an offset, a
// place found, a record, a text) is tried twice. And a copy of the list
// with one pair's fix changed must fail 4. A rejection that could not happen
// would pass a patch of the wrong file.
import {readFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {pageContext} from './patch_build.mjs';
import {readCollection} from './community_text_patch.mjs';

const FULL = process.argv.includes('--full');
// --part=i/n shares the work between machines. The builds of section 1 (each
// fix alone, each run of the text) are dealt out in turn, and so are the five
// sections after it (every fix together, the rejections, the places the
// text's list links to, a row left out, the community's list). A part runs
// what it is dealt and skips the rest, and the parts together run all of it.
// A part fails on what it finds. check_all runs the parts as separate checks.
const PART = /^--part=(\d+)\/(\d+)$/.exec(process.argv.find(a => a.startsWith('--part=')) || '');
const PART_INDEX = PART ? Number(PART[1]) - 1 : 0, PART_COUNT = PART ? Number(PART[2]) : 1;
let dealtBuilds = 0, dealtSections = 0;
const takeBuild = () => !PART || dealtBuilds++ % PART_COUNT === PART_INDEX;
const takeSection = () => !PART || dealtSections++ % PART_COUNT === PART_INDEX;
const [htmlPath = 'index.html', dataPath, collDir] = process.argv.slice(2).filter(a => a !== '--full' && !a.startsWith('--part='));
if (!dataPath) { console.error('usage: data_fix_check.mjs index.html <Cythera Data.data> [collection dir] [--full]'); process.exit(2); }
if (!existsSync(dataPath)) { console.log('SKIP: no data fork at ' + dataPath); process.exit(3); }

const {ctx, sandbox} = pageContext(htmlPath, dataPath);
let failed = 0;
const fail = m => { failed++; console.log('FAIL ' + m); };

// A build of the fixes named, inside the page: whether it applied, the
// changed resources of the patched file, and whether the patch merges
// back.
sandbox.__build = null;
vm.runInContext(`
var __lostMethods = (b, resid) => {
  const t = u16be(b, 0), lost = [];
  if (t + 2 > b.length || (b[t] & 0xF0) !== 0xA0) return lost;
  const size = u16be(b, t) & 0x0FFF, at = i => t + 2 + i * 6;
  if (size < 2 || at(size) !== b.length) return lost;
  for (let i = 0; i < size; i++) {
    if (u32be(b, at(i)) === 0x5000FFFF) continue;
    const key = u16be(b, at(i) + 4);
    let v = key, step = 0;
    while (!step) { v = (v * 3 + 1) & 0xFFFF; step = v % size; }
    let slot = key % size, n = 0;
    while (n++ < size && u32be(b, at(slot)) !== 0x5000FFFF && u16be(b, at(slot) + 4) !== key) slot = (slot + step) % size;
    if (slot !== i) lost.push('0x' + resid.toString(16) + ' method ' + key);
  }
  return lost;
};
__build = (ids, skip) => {
  try {
    const done = applyDataFixes(__a, ids, { skip: new Set(skip || []) });
    const patched = writeDelverArchive(done.spec);
    const w = writeDelverPatch(done.spec, done.changed, { description: 'check', typeCode: DELV_PATCH_EXPORT_TYPE });
    const merged = mergeDelverPatch(__a, w.bytes);
    const same = !!(merged && merged.bytes && merged.bytes.length === patched.length && merged.bytes.every((x, i) => x === patched[i]));
    const out = openDelverArchive(patched);
    const lost = [...done.changed].filter(id => id >= 0x1000 && id < 0x1800).flatMap(id => __lostMethods(smartDecrypt(getResourceBytes(out, id), id).data, id));
    return { ok: true, changed: done.changed.length, changedIds: done.changed, same, patched, lost: lost.join(', ') };
  } catch (e) { return { ok: false, why: e.message }; }
}`, ctx);
const build = (ids, skip) => sandbox.__build(ids, skip);
const FIXES = JSON.parse(vm.runInContext('JSON.stringify(DATA_FIXES.map(f => ({ id: f.id, parent: f.parent || null, choice: f.choice || null, title: f.title, newGame: f.newGame || null })))', ctx));
// A fix's `newGame` (js/delv-datafixes.js, above DATA_FIXES), worked out
// from the resources it changes: true for one a save always has a copy of,
// the zones for a zone's thing list or explored map, null for neither.
const newGameOf = ids => {
  if (ids.some(x => [0xF009, 0xF306, 0xF00E, 0x0301].includes(x))) return true;
  const zones = [...new Set(ids.filter(x => (x >> 8) === 0x81 || (x >> 8) === 0x82).map(x => x & 0xFF))].sort((a, b) => a - b);
  return zones.length ? zones : null;
};
const top = FIXES.filter(f => !f.parent);
// The text's options: since 1 October 2026 every one is half of a choice
// (the spelling, and four that go one way or the other). `options` is the
// first of each pair but the spelling, matching how the text read before
// 1 October; `others`
// the second.
const pairs = {};
for (const f of FIXES) if (f.parent === 'text' && f.choice && f.choice !== 'spelling') (pairs[f.choice] = pairs[f.choice] || []).push(f.id);
const options = Object.values(pairs).map(p => p[0]), others = Object.values(pairs).map(p => p[1]);
const every = spelling => FIXES.filter(f => f.choice !== 'spelling' || f.id === 'spelling-' + spelling).map(f => f.id);
const t0 = Date.now();

// ---- 1. every fix alone ----------------------------------------------------
let alone = 0;
for (const f of top) {
  if (!takeBuild()) continue;
  const r = build([f.id]);
  if (!r.ok) fail('alone: ' + f.id + ' did not apply: ' + r.why);
  else if (!r.same) fail('alone: ' + f.id + '’s patch does not merge back to the patched file');
  else if (!r.changed) fail('alone: ' + f.id + ' changed nothing');
  else if (r.lost) fail('alone: ' + f.id + ', methods in the wrong slot of a class table (' + r.lost + ')');
  else if (JSON.stringify(newGameOf([...r.changedIds])) !== JSON.stringify(f.newGame))
    fail('alone: ' + f.id + '’s newGame is ' + JSON.stringify(f.newGame) + ', and what it changes makes it ' + JSON.stringify(newGameOf([...r.changedIds])));
  else alone++;
}
const SPELLINGS = FIXES.filter(f => f.choice === 'spelling').map(f => f.id);
const textRuns = [['text'], ...options.concat(others).map(o => ['text', o]), ...SPELLINGS.map(sp => ['text', sp]), ...SPELLINGS.map(sp => ['text', sp, ...options]), ...SPELLINGS.map(sp => ['text', sp, ...others])];
for (const ids of textRuns) {
  if (!takeBuild()) continue;
  const r = build(ids);
  if (!r.ok) fail('text: ' + ids.join(' + ') + ' did not apply: ' + r.why);
  else if (!r.same) fail('text: ' + ids.join(' + ') + '’s patch does not merge back');
  else alone++;
}
// An option counts without its fix (since 1 October 2026), and the first of
// two spellings is used.
{
  const chosen = ids => JSON.parse(vm.runInContext(`JSON.stringify([...dataFixesChosen(${JSON.stringify(ids)})])`, ctx));
  if (!chosen(['text-land-king']).length) fail('one of the text\u2019s choices without the text does not count');
  const both = chosen(['text', 'spelling-uk', 'spelling-us']);
  if (both.includes('spelling-us') === both.includes('spelling-uk')) fail('both spellings count, or neither');
}
// Each of the text's choices without the text, as a visitor may pick it in
// the Patches section: the hyphens alone stopped the build until 3 October
// 2026, Helen's hyphen having followed the text's "wearly".
for (const o of options.concat(others)) {
  if (!takeBuild()) continue;
  const r = build([o]);
  if (!r.ok) fail('choice alone: ' + o + ' did not apply: ' + r.why);
  else if (!r.same) fail('choice alone: ' + o + '’s patch does not merge back');
  else alone++;
}
console.log(`  alone: ${alone} of ${top.length + textRuns.length + options.length + others.length} good builds (${top.length} fixes, ${textRuns.length} runs of the text's options and ${options.length + others.length} of its choices without it${PART ? ', and this part runs a share of them' : ''}), each merging back to its patched file`);

// ---- 2. every fix together -------------------------------------------------
let pinned = null;
if (takeSection()) for (const sp of SPELLINGS.map(id => id.replace('spelling-', ''))) {
  const r = build(every(sp));
  if (!r.ok) { fail('every fix, ' + sp + ' spelling, did not apply, ' + r.why); continue; }
  if (!r.same) fail('every fix, ' + sp + ' spelling: the patch does not merge back');
  if (r.lost) fail('every fix, ' + sp + ' spelling, methods in the wrong slot of a class table (' + r.lost + ')');
  if (sp === 'us') pinned = { changed: r.changed, sha: createHash('sha256').update(Buffer.from(r.patched)).digest('hex').slice(0, 16) };
}
if (pinned) console.log(`  every fix: changes to ${pinned.changed} resources, patched file ${pinned.sha}`);

// ---- 3. each fix in turn left out
// -------------------------------------------------
if (FULL) {
  const all = every('us');
  let n = 0;
  for (const id of all) {
    const r = build(all.filter(x => x !== id));
    if (!r.ok) fail('without ' + id + ': ' + r.why); else n++;
  }
  console.log(`  each left out: ${n} of ${all.length} apply`);
}

// ---- the rejections --------------------------------------------------------
if (takeSection()) {
  const twice = ids => vm.runInContext(`(() => {
    const once = writeDelverArchive(applyDataFixes(__a, ${JSON.stringify(ids)}).spec);
    try { applyDataFixes(once, ${JSON.stringify(ids)}); return null; } catch (e) { return e.message; }
  })()`, ctx);
  let rejectedCount = 0;
  for (const id of ['fetch', 'books-of-wisdom', 'panpipes', 'magpie-west', 'stronghold-door']) {
    const why = twice([id]);
    const f = FIXES.find(x => x.id === id);
    if (!why) fail('control: ' + id + ' applied twice without a word');
    else if (why.indexOf(f.title) !== 0) fail('control: ' + id + ' rejected, but without naming the fix. Found ' + why);
    else rejectedCount++;
  }
  // The gong's class with its Use moved back to slot 1 (7, above).
  const lostGong = vm.runInContext(`(() => {
    const out = openDelverArchive(writeDelverArchive(applyDataFixes(__a, ['gong-sound']).spec));
    const b = smartDecrypt(getResourceBytes(out, 0x1158), 0x1158).data.slice(), t = u16be(b, 0) + 2;
    const use = b.slice(t, t + 6); b.copyWithin(t, t + 6, t + 12); b.set(use, t + 6);
    return __lostMethods(b, 0x1158).join(', ');
  })()`, ctx);
  if (lostGong !== '0x1158 method 9') fail('control: the gong’s Use in the wrong slot was not reported (' + lostGong + ')');
  // The text's words, once fixed, are not there to fix again.
  const whyText = twice(['text']);
  if (!whyText) fail('control: the text applied twice without a word'); else rejectedCount++;
  console.log(`  rejections: ${rejectedCount} of 6 are stopped on a file with the same fix already in it, with the name of the fix`);
}

// ---- 5. the places the text's list links to --------------------------------
if (takeSection()) {
  const r = JSON.parse(vm.runInContext(`JSON.stringify((() => {
    const arc = openDelverArchive(__a), shipped = {};
    const bytes = id => shipped[id] || (shipped[id] = smartDecrypt(getResourceBytes(arc, id), id).data);
    const out = [];
    for (const sp of [null].concat(${JSON.stringify(SPELLINGS)})) for (const opts of [${JSON.stringify(options)}, ${JSON.stringify(others)}]) {
      const rows = dataFixTextChanges(__a, (sp ? [sp] : []).concat(opts));
      let places = 0, unmapped = 0, touched = 0; const off = [];
      for (const row of rows) for (const loc of row.at) {
        places++;
        if (loc.at === null) { unmapped++; continue; }
        const b = bytes(loc.resid);
        let ok = true; for (let k = 0; k < row.find.length; k++) if (b[loc.at + k] !== row.find.charCodeAt(k)) { ok = false; break; }
        // A place inside words an earlier edit wrote has what that edit replaced
        // and a mark as touched; any other place must have its words.
        if (loc.touched) { touched++; continue; }
        if (!ok) { let was = ''; for (let k = 0; k < row.find.length + 6; k++) was += String.fromCharCode(b[loc.at + k] || 32); off.push(row.part + ' "' + row.find + '" at 0x' + loc.resid.toString(16) + '+' + loc.at.toString(16) + ' reads "' + was + '"'); }
      }
      out.push({ sp, rows: rows.length, places, unmapped, touched, off });
    }
    return out;
  })())`, ctx));
  for (const x of r) {
    if (x.unmapped) fail('text list, ' + (x.sp || 'as shipped') + ': ' + x.unmapped + ' places with no offset');
    if (x.off.length) fail('text list, ' + (x.sp || 'as shipped') + ': ' + x.off.length + ' places do not hold their words. The error was ' + x.off.slice(0, 4).join('; '));
  }
  console.log('  text list: ' + r.map(x => (x.sp || 'as shipped') + ' ' + x.rows + ' rows, ' + x.places + ' places (' + x.touched + ' inside words from a fix)').join('. ') + '. Every other place has its words in the shipped file');
}

// ---- 7. a row of the text's changes left out ------------------------------
if (takeSection()) {
  const r = JSON.parse(vm.runInContext(`JSON.stringify((() => {
    const has = (done, id, t) => { const d = done.spec.resources.find(x => x.resid === id).data; let s = ''; for (let i = 0; i < d.length; i++) s += String.fromCharCode(d[i]); return s.indexOf(t) >= 0; };
    const ids = ['text', 'text-hyphens'];
    const rows = dataFixTextChanges(__a, ['text-hyphens']);
    const kind = rows.find(x => x.find === 'kind looking'), wearly = rows.find(x => x.find === 'wearly looking');
    const all = applyDataFixes(__a, ids);
    const less = applyDataFixes(__a, ids, { skip: new Set([kind.key]) });
    // Leaving out "wearly" leaves the hyphen nothing to find in Helen's line.
    const dep = applyDataFixes(__a, ids, { skip: new Set([wearly.key]) });
    const alone = applyDataFixes(__a, ['text-landking']);
    return { aloneOwn: has(alone, 0x1805, 'LandKing'), aloneTypo: has(alone, 0x021A, 'has be kidnapped'),
             control: has(all, 0x184C, 'kind looking'), kept: has(less, 0x184C, 'kind looking'), other: has(less, 0x184C, 'kind-looking') || has(less, 0x1830, 'dour-faced'),
             wearly: has(dep, 0x1858, 'wearly looking'), weary: has(dep, 0x1858, 'weary-looking') };
  })())`, ctx));
  if (!r.aloneOwn || !r.aloneTypo) fail('a choice alone: LandKing ' + (r.aloneOwn ? 'made' : 'not made') + ', the corrections ' + (r.aloneTypo ? 'left' : 'made too'));
  else if (r.control) fail('control: "kind looking" is still there with nothing left out');
  else if (!r.kept) fail('a row left out was made anyway. Found "kind looking" hyphenated');
  else if (!r.other) fail('leaving out one row left out the others');
  else if (!r.wearly || r.weary) fail('with "wearly" left out, Helen\u2019s line was changed after all');
  else console.log('  a choice alone makes its changes and none of the corrections. With the row for "kind looking" off it is the same as in the game, and the other hyphens are in. With "wearly" off the hyphen after it is out too, and the build completes');
}

// ---- 6. (ye olde spelling leaving what is typed; the option was taken off
// the page on 1 October 2026, and its check with it) ---------------------------

// ---- 4. the community's list against the collection ------------------------
if (!takeSection()) { /* another part runs this one */ } else if (collDir && existsSync(collDir)) {
  const read = readCollection(collDir);
  const baked = JSON.parse(vm.runInContext('JSON.stringify(DATA_FIX_COMMUNITY_TYPOS)', ctx));
  const same = (a, b) => a.length === b.length && a.every((t, i) => JSON.stringify(t) === JSON.stringify(b[i]));
  if (!same(read, baked)) fail('DATA_FIX_COMMUNITY_TYPOS is not what is in the collection. Run community_text_patch.mjs --write-js');
  else console.log(`  community list: ${baked.length} pairs, as the collection has them`);
  // Control: one fix changed must be seen.
  const off = baked.map(t => t.slice()); off[0][2] += 'x';
  if (same(read, off)) fail('control: a changed pair passed the comparison');
} else console.log('  community list: the collection is not here, so it is not compared');

// ---- 7. every shelved fix alone (7 December 2026) ---------------------------
// SHELVED_DATA_FIXES (js/delv-datafixes.js, after DATA_FIXES) has the fixes
// taken off the site and kept to bring back. The list is never read on the
// page, so nothing else here would notice an entry that had stopped
// applying, and
// the day it went back into DATA_FIXES would be the first anyone heard of
// it. Each one is put into DATA_FIXES for its build and taken out again, and
// held to the same three things as a live fix alone: it applies, its patch
// merges back, and its `newGame` is what it changes. An id in both lists
// fails, since the page would then offer a fix this comment calls shelved.
// It is the last section, so the parts' share of the sections before it is
// as it was. Control, run by hand on 7 December 2026: one record's expected
// type in `castoffs` changed by one failed here, naming the fix and the
// record.
if (takeSection()) {
  const shelved = JSON.parse(vm.runInContext('JSON.stringify(SHELVED_DATA_FIXES.map(f => ({ id: f.id, newGame: f.newGame || null })))', ctx));
  let held = 0;
  for (const f of shelved) {
    if (FIXES.some(x => x.id === f.id)) { fail('shelved: ' + f.id + ' is in DATA_FIXES as well'); continue; }
    vm.runInContext(`DATA_FIXES.push(SHELVED_DATA_FIXES.find(f => f.id === ${JSON.stringify(f.id)}))`, ctx);
    let r;
    try { r = build([f.id]); } finally { vm.runInContext(`DATA_FIXES.splice(DATA_FIXES.findIndex(f => f.id === ${JSON.stringify(f.id)}), 1)`, ctx); }
    if (!r.ok) fail('shelved: ' + f.id + ' did not apply: ' + r.why);
    else if (!r.same) fail('shelved: ' + f.id + '’s patch does not merge back to the patched file');
    else if (JSON.stringify(newGameOf([...r.changedIds])) !== JSON.stringify(f.newGame))
      fail('shelved: ' + f.id + '’s newGame is ' + JSON.stringify(f.newGame) + ', and what it changes makes it ' + JSON.stringify(newGameOf([...r.changedIds])));
    else held++;
  }
  if (vm.runInContext('DATA_FIXES.length', ctx) !== FIXES.length) fail('shelved: DATA_FIXES was left a different length after the shelved builds');
  console.log(`  shelved: ${held} of ${shelved.length} shelved fixes apply alone and merge back (${shelved.map(f => f.id).join(', ') || 'none'})`);
}

console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (failed) { console.log(`FAIL: ${failed}`); process.exit(1); }
console.log('OK');
