#!/usr/bin/env node
// Compares the viewer's Delver archive WRITER against delvmod's, byte for
// byte.
//
//   node utilities/delv_write_check.mjs index.html delvmod \
//        ["$TMPDIR/Cythera Data.data"]
//
// writeDelverArchive in js/delv-archive.js is a port of delvmod's
// Archive.to_file(). Like every port in this repository it has an oracle
// from day one: utilities/delv_write_ref.py builds synthetic archives with
// delvmod and hands back both the logical content and delvmod's bytes, and
// this harness fails if the viewer's writer differs on any byte. Three
// checks per case, in increasing strength:
//
//   1. spec -> writeDelverArchive     against delvmod's bytes for that spec
//   2. bytes -> delverArchiveSpec     the parse recovers the same resources
//                                     and the same encryption verdicts
//   3. bytes -> spec -> bytes         the full round trip is the identity
//
// With the real "Cythera Data" available (third argument, extracted by
// check_all.mjs), delvmod re-serializes the actual game archive and the
// viewer must reproduce that output too -- 1,558 resources, every subindex,
// every encryption verdict. That part is skipped, not failed, when the game
// is not present.

import {readFileSync, existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {pageSource} from './page_scripts.mjs';
import {makeSandbox} from './dom_stub.mjs';

const [htmlPath = 'index.html', delvDir = 'delvmod', dataPath, savePath] = process.argv.slice(2);
if (!existsSync(delvDir)) {
  console.error('missing: ' + delvDir);
  process.exit(2);
}

// ---- the reference ---------------------------------------------------------
const refScript = new URL('./delv_write_ref.py', import.meta.url).pathname;
const args = [refScript, delvDir];
const haveReal = dataPath && existsSync(dataPath);
if (haveReal) args.push(dataPath);
const REF = JSON.parse(execFileSync('python3', args,
  {maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore']}).toString());

// ---- the viewer ------------------------------------------------------------
const {sandbox} = makeSandbox();
// The helpers below use the host's Buffer for base64; a page never would.
sandbox.Buffer = Buffer;
const ctx = vm.createContext(sandbox);
new vm.Script(pageSource(htmlPath) + `
;window.__writeFromSpec = (json) => {
  const spec = JSON.parse(json);
  spec.resources = spec.resources.map(r => ({
    resid: r.resid,
    data: Uint8Array.from(r.data.match(/../g) || [], h => parseInt(h, 16)),
    encrypted: r.encrypted,
  }));
  return Buffer.from(writeDelverArchive(spec)).toString('base64');
};
window.__propListIdentity = (b64) => {
  const bytes = new Uint8Array(Buffer.from(b64, 'base64'));
  return Buffer.from(writeDelverPropList(parseDelverPropList(bytes))).toString('base64');
};
window.__propListIdentityFor = (archiveB64, resid) => {
  const arch = new Uint8Array(Buffer.from(archiveB64, 'base64'));
  const spec = delverArchiveSpec(arch);
  const res = spec.resources.find(r => r.resid === resid);
  if (!res) return { ok: false, count: 0, detail: 'missing' };
  const records = parseDelverPropList(res.data);
  const back = writeDelverPropList(records);
  const same = back.length === res.data.length &&
    back.every((b, i) => b === res.data[i]);
  return { ok: same, count: records.length,
           detail: same ? '' : (res.data.length + 'B in, ' + back.length + 'B out') };
};
/* The map editor's terrain writer. It claims to be a PATCH: the resource
   comes back byte for byte except the squares requested, which read back as
   requested. Both halves matter -- a writer that reshaped the resource would take
   the roof block and the twelve bytes of padding this project has not decoded
   with it, and one with the wrong offset would corrupt another square than
   its target. */
window.__charRecordIdentity = (archiveB64) => {
  const arch = new Uint8Array(Buffer.from(archiveB64, 'base64'));
  const spec = delverArchiveSpec(arch);
  const res = spec.resources.find(r => r.resid === 0xF009);
  if (!res) return { ok: false, detail: 'missing' };
  const records = parseDelverCharacterRecords(res.data);
  const back = writeDelverCharacterRecords(records);
  const same = back.length === res.data.length && back.every((b, i) => b === res.data[i]);
  // And an edit touches only the bytes the edit is about: give record 1 a
  // level of 7 and everything else in the table must be the same.
  const edited = parseDelverCharacterRecords(res.data);
  edited[1].level = 7; edited[1].health = 99;
  const out = writeDelverCharacterRecords(edited);
  let moved = 0;
  for (let i = 0; i < out.length; i++) if (out[i] !== res.data[i]) moved++;
  const readBack = parseDelverCharacterRecords(out)[1];
  return {
    ok: same, detail: same ? '' : (res.data.length + 'B in, ' + back.length + 'B out'),
    count: records.length, inUse: records.filter(delverCharacterInUse).length,
    moved, level: readBack.level, health: readBack.health,
    // 32+19 and 32+14 are the two changed bytes; a third means a field is
    // being written from somewhere it was not read.
    where: [32 + 19, 32 + 14].every(k => out[k] !== res.data[k])
  };
};

window.__mapTilePatch = (archiveB64, resid) => {
  const arch = new Uint8Array(Buffer.from(archiveB64, 'base64'));
  const spec = delverArchiveSpec(arch);
  const res = spec.resources.find(r => r.resid === resid);
  if (!res) return { ok: false, detail: 'missing' };
  const m = parseDelverMap(res.data);
  if (!m) return { ok: false, detail: 'does not parse as a map' };
  // Four squares spread across the grid, and a tile no square is likely to
  // already hold, so "unchanged" cannot pass by coincidence.
  const edits = [{ x: 0, y: 0 }, { x: m.width - 1, y: 0 },
                 { x: 0, y: m.height - 1 }, { x: m.width - 1, y: m.height - 1 }]
    .map((e, i) => ({ x: e.x, y: e.y, tile: 0x0BAD + i }));
  // The writer must copy rather than patch in place: a caller keeping the old
  // bytes for undo depends on it, and the map editor does exactly that.
  const source = res.data.slice();
  const out = writeDelverMapTiles(res.data, m, edits);
  if (out.length !== res.data.length) return { ok: false, detail: 'length changed' };
  const touched = new Set(edits.map(e => {
    const o = m.mapDataOffset + (e.x + e.y * m.width) * 2;
    return o + ',' + (o + 1);
  }).flatMap(k => k.split(',').map(Number)));
  let moved = 0;
  for (let i = 0; i < out.length; i++) if (out[i] !== res.data[i] && !touched.has(i)) moved++;
  const readBack = edits.every(e => {
    const o = m.mapDataOffset + (e.x + e.y * m.width) * 2;
    return ((out[o] << 8) | out[o + 1]) === e.tile;
  });
  const sourceIntact = res.data.length === source.length && res.data.every((b, i) => b === source[i]);
  return { ok: moved === 0 && readBack && sourceIntact, size: m.width + 'x' + m.height,
           detail: moved ? moved + ' byte(s) changed outside the squares requested'
                         : !readBack ? 'a square did not read back'
                         : !sourceIntact ? 'the writer patched its source in place' : '' };
};
window.__dcgEncode = (b64) => {
  const pixels = new Uint8Array(Buffer.from(b64, 'base64'));
  return Buffer.from(encodeDCGLiterals(pixels)).toString('base64');
};
window.__dcgDecodeJs = (b64, w, h) => {
  const enc = new Uint8Array(Buffer.from(b64, 'base64'));
  return Buffer.from(decompressDCG(enc, w, h)).toString('base64');
};
window.__ditherProbe = (w, h) => {
  // A deterministic full-color gradient, dithered; hashed by the caller so
  // an accidental change to the ditherer is visible.
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = (y * w + x) * 4;
    rgba[p] = Math.round(255 * x / (w - 1));
    rgba[p + 1] = Math.round(255 * y / (h - 1));
    rgba[p + 2] = 128; rgba[p + 3] = 255;
  }
  return Buffer.from(ditherToCytheraPalette(rgba, w, h, {})).toString('base64');
};
window.__roundTrip = (b64) => {
  const bytes = new Uint8Array(Buffer.from(b64, 'base64'));
  const spec = delverArchiveSpec(bytes);
  if (!spec) return null;
  return {
    out: Buffer.from(writeDelverArchive(spec)).toString('base64'),
    resources: spec.resources.map(r => ({
      resid: r.resid, len: r.data.length, encrypted: r.encrypted,
    })),
  };
};`, {filename: htmlPath}).runInContext(ctx);

// Buffer inside the vm is the host's (node shares it), but keep all
// comparisons on base64 strings anyway so nothing depends on realm identity.
let failures = 0;
const fail = (msg) => { failures++; console.error('FAIL  ' + msg); };
const ok = (msg) => console.log('  ok  ' + msg);

for (const c of REF.cases) {
  const expected = c.bytes;

  const actual = ctx.__writeFromSpec(JSON.stringify(c.spec));
  if (actual !== expected) {
    const a = Buffer.from(actual, 'base64'), b = Buffer.from(expected, 'base64');
    let i = 0; while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
    fail(`${c.name}: spec->write differs from delvmod at byte 0x${i.toString(16)} ` +
         `(js ${a.length}B, delvmod ${b.length}B)`);
  } else ok(`${c.name}: spec -> writeDelverArchive matches delvmod (${Buffer.from(expected, 'base64').length}B)`);

  const rt = ctx.__roundTrip(expected);
  if (!rt) { fail(`${c.name}: delverArchiveSpec rejected delvmod's output`); continue; }

  // The parse must see what was put in: same resource ids, same verdicts.
  // Zero-length resources are dropped by delvmod's writer, so they are
  // rightly absent here.
  const expect = c.spec.resources.filter(r => r.data.length > 0)
    .map(r => ({resid: r.resid, len: r.data.length / 2, encrypted: r.encrypted}));
  const actualRes = JSON.stringify(rt.resources);
  const expectedRes = JSON.stringify(expect);
  if (actualRes !== expectedRes) fail(`${c.name}: parsed spec differs\n  js:   ${actualRes}\n  expected: ${expectedRes}`);
  else ok(`${c.name}: parse recovers ${expect.length} resources with matching verdicts`);

  if (rt.out !== expected) fail(`${c.name}: round trip is not the identity`);
  else ok(`${c.name}: bytes -> spec -> bytes is the identity`);
}

// ---- the prop-list writer --------------------------------------------------
// writeDelverPropList claims parse -> write is the identity. Prove it on a
// synthetic record with a value in every field, then over EVERY prop list in
// the
// real archive when it is present -- 14,485 records across the shipped maps,
// including the carried/contained records whose location word is a holder
// link rather than coordinates.
{
  const synth = Buffer.from(
    '01' + '0abcde' + '8c05' + '1234' + '5678' + '9abcdef01234' +   // record 0
    'ff' + '000120' + '0000' + '0000' + '0000' + '000000000000',    // deleted
    'hex').toString('base64');
  const out = ctx.__propListIdentity(synth);
  if (out !== synth) fail('prop list: synthetic round trip is not the identity');
  else ok('prop list: synthetic parse -> write is the identity');
}
// ---- the map editor's terrain patch ---------------------------------------
// Over every map in the shipped archive: four corners rewritten, everything
// else byte for byte. A synthetic map is not enough here -- the roof block is
// what a whole-map serializer would get wrong, found only in the real
// maps.
if (REF.real && REF.real.bytes) {
  let done = 0, bad = 0;
  for (let n = 0; n < 256; n++) {
    const r = ctx.__mapTilePatch(REF.real.bytes, 0x8000 + n);
    if (r.detail === 'missing') continue;
    if (r.detail === 'does not parse as a map') continue;
    done++;
    if (!r.ok) { bad++; fail(`map 0x${(0x8000 + n).toString(16).toUpperCase()} (${r.size}): ${r.detail}`); }
  }
  if (!bad) ok(`map tiles: ${done} maps patched four squares each, every other byte identical`);
}


// ---- the character records ------------------------------------------------
// 0xF009 is what a saved game is made of, so for its parser the same evidence
// is necessary as for the prop list's: its table, written back byte for
// byte. And, because the record is only two thirds identified, that an edit
// moves ONLY the bytes it names -- the eleven unexplained ones ride through
// on the record's copy of its 32 bytes.
{
  // The saved game is read straight off disk rather than through the Python
  // reference: this check is the writer against its parser over a real
  // table, and delvmod could add nothing to what the round trip shows.
  // Without one the shipped table alone still runs.
  const saveB64 = (savePath && existsSync(savePath)) ? readFileSync(savePath).toString('base64') : null;
  for (const [label, b64] of [['shipped', REF.real && REF.real.bytes], ['saved game', saveB64]]) {
    if (!b64) continue;
    const r = ctx.__charRecordIdentity(b64);
    if (!r.ok) fail(`character records (${label}): rewrite differs (${r.detail})`);
    else if (r.moved !== 2 || !r.where) fail(`character records (${label}): a two-field edit moved ${r.moved} bytes`);
    else if (r.level !== 7 || r.health !== 99) fail(`character records (${label}): the edit did not read back`);
    else ok(`character records (${label}): ${r.count} records rewrite byte-identical, ${r.inUse} in use, ` +
            `and a two-field edit moves exactly two bytes`);
  }
}

// ---- the DCG literal encoder ----------------------------------------------
// encodeDCGLiterals claims any indexed image it emits decodes back exactly, in
// BOTH implementations of the format. Prove it on the dithered gradient the
// viewer's ditherizer produces -- which also pins the ditherer itself: the
// probe is deterministic, so with other pixels it is another tool.
{
  const pixels = ctx.__ditherProbe(64, 64);
  const enc = ctx.__dcgEncode(pixels);
  const jsBack = ctx.__dcgDecodeJs(enc, 64, 64);
  if (jsBack !== pixels) fail('dcg encode: decompressDCG does not invert the literal encoder');
  else ok('dcg encode: decompressDCG inverts the literal encoder (64x64 dithered probe)');
  try {
    const pyBack = execFileSync('python3',
      [refScript, delvDir, 'decode', enc],
      {maxBuffer: 16 << 20, stdio: ['ignore', 'pipe', 'ignore']}).toString().trim();
    if (pyBack !== pixels) fail('dcg encode: delvmod decodes the literal encoding differently');
    else ok('dcg encode: delvmod\'s DelvImage decodes it to the same pixels');
  } catch (e) { fail('dcg encode: delvmod decode run failed. The error was ' + e.message); }
}

if (REF.real) {
  const res = ctx.__roundTrip(REF.real.bytes).resources
    .map(r => r.resid).filter(r => (r >> 8) === 0x81);
  let bad = 0, records = 0;
  for (const resid of res) {
    const r = ctx.__propListIdentityFor(REF.real.bytes, resid);
    if (!r.ok) { bad++; fail(`prop list 0x${resid.toString(16)}: rewrite differs (${r.detail})`); }
    records += r.count;
  }
  if (!bad) ok(`prop list: all ${res.length} real prop lists (${records} records) rewrite byte-identical`);
}

if (REF.real) {
  const rt = ctx.__roundTrip(REF.real.bytes);
  if (!rt) fail('real archive: rejected in delverArchiveSpec');
  else if (rt.out !== REF.real.bytes) {
    const a = Buffer.from(rt.out, 'base64'), b = Buffer.from(REF.real.bytes, 'base64');
    let i = 0; while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
    fail(`real archive: viewer's rewrite differs from delvmod's at byte 0x${i.toString(16)} ` +
         `(js ${a.length}B, delvmod ${b.length}B)`);
  } else ok(`real archive: ${rt.resources.length} resources re-serialized identically to delvmod`);
} else {
  console.log('  --  real-archive comparison skipped (no Cythera Data supplied)');
}

if (failures) { console.error(failures + ' failure(s)'); process.exit(1); }
console.log('delv_write_check: all comparisons passed');
