#!/usr/bin/env node
// Opens the Cythera installer with js/mac-vise.js and checks every file in
// it: the catalog reads whole, each fork inflates to the length the catalog
// declares, the CRC the catalog has for each file verifies, and the two
// files the rest of the suite already has -- Cythera Data and Cythera --
// come out identical to their BinHex copies. Then the StuffIt archives
// beside it (js/mac-stuffit.js): the mirrors must give back the same
// installer, and the method-13 ones must decompress to the same installer
// the four-in-one archive stores uncompressed.
//
//   node utilities/vise_check.mjs reference/game/installers/Cythera.bin \
//        "$TMPDIR/Cythera Data.data" "$TMPDIR/Cythera Data.rsrc" \
//        "$TMPDIR/Cythera.data" "$TMPDIR/Cythera.rsrc"
//
// The forks are optional; without them the CRC is the only oracle, which is
// most of the check. The resource forks are compared outside bytes 16..255,
// the Resource Manager's scratch area at the head of every fork: the
// installer's copy and the BinHex copy differ only there (in what look like
// leftover file names), and the resource map and every resource are the
// same bytes.

import {readFileSync, existsSync} from 'node:fs';
import {dirname, join} from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';

const [binPath, dataPath, dataRsrcPath, appDataPath, appRsrcPath, folderSitPath] = process.argv.slice(2);
if (!binPath) {
  console.error('usage: vise_check.mjs <Cythera.bin> [Cythera Data.data] [Cythera Data.rsrc] [Cythera.data] [Cythera.rsrc]');
  process.exit(2);
}

const ctx = vm.createContext({ TextDecoder, TextEncoder, console });
for (const f of ['js/mac-bytes.js', 'js/mac-containers.js', 'js/mac-stuffit.js', 'js/mac-vise.js'])
  new vm.Script(readFileSync(f, 'utf8'), { filename: f }).runInContext(ctx);

let failures = 0;
const h = b => createHash('sha256').update(Buffer.from(b)).digest('hex').slice(0, 16);
function check(name, cond, detail) {
  console.log((cond ? '  ok   ' : '  FAIL ') + name + (detail ? '  — ' + detail : ''));
  if (!cond) failures++;
}
const maybe = p => (p && existsSync(p)) ? new Uint8Array(readFileSync(p)) : null;

const bin = new Uint8Array(readFileSync(binPath));
const t0 = Date.now();
const found = ctx.sniffViseInstaller(bin);
check('the file is recognized as an installer', !!found, found ? found.archive.versionName : 'not recognized');
if (!found) process.exit(1);
const { container, archive } = found;
// Cythera.bin is MacBinary wrapped around the installer; the .sit archives
// hold the same application as a StuffIt entry, and that is what
// fetch_game.mjs leaves behind on a checkout with no game. Both
// are containers index.html opens, so which one is asserted follows what
// the caller passed rather than being fixed.
const isSit = !!container && /StuffIt/i.test(container.kind);
check(`it arrived as ${isSit ? 'StuffIt' : 'MacBinary'} of an APPL/VIS3 file`,
      !!container && container.type === 'APPL' && container.creator === 'VIS3'
        && (isSit || container.kind === 'MacBinary'),
      container ? `${container.kind} "${container.name}" ${container.type}/${container.creator}` : 'bare');
check('53 catalog entries (48 files, 5 directories)',
      archive.entries.length === 48 && archive.dirs.length === 5,
      `${archive.entries.length} files, ${archive.dirs.length} directories`);

// The tree, by directory ID rather than by the depth field vise.rs reads.
const paths = new Set(archive.entries.map(e => e.path));
for (const p of ['Cythera 1.0.4 ƒ/Cythera Data', 'Cythera 1.0.4 ƒ/Cythera',
                 'Cythera 1.0.4 ƒ/CombatAI/Defend.ai',
                 'Cythera 1.0.4 ƒ/Documentation ƒ/Cythera License.text',
                 'Cythera 1.0.4 ƒ/Screenshots ƒ/Pnyx screenshot.pict',
                 'Cythera 1.0.4 ƒ/Web Site urls ƒ/Cythera Web Site (NS)',
                 'InputSprocketLib'])
  check('path ' + p, paths.has(p));

// Every file: both forks, declared lengths, CRC.
let extracted = 0, crcBad = 0, grouped = 0, bytesOut = 0;
const byPath = new Map();
for (const e of archive.entries) {
  let r;
  try { r = ctx.viseExtract(archive, e); }
  catch (err) { check('extract ' + e.path, false, err.message); continue; }
  extracted++;
  bytesOut += r.data.length + r.rsrc.length;
  if (e.grouped) grouped++;
  if (r.data.length !== e.dataLen || r.rsrc.length !== e.rsrcLen)
    check('lengths of ' + e.path, false, `${r.data.length}/${r.rsrc.length} vs ${e.dataLen}/${e.rsrcLen}`);
  if (!r.crcOk) { crcBad++; check('CRC of ' + e.path, false, 'mismatch'); }
  byPath.set(e.path, r);
}
const ms = Date.now() - t0;
check('every file extracted', extracted === archive.entries.length, `${extracted} of ${archive.entries.length}`);
check('every CRC verifies', crcBad === 0, `${crcBad} mismatches`);
check('the grouped files (the Combat AI folder) came from one shared stream', grouped === 9, `${grouped} grouped`);
console.log(`  (${archive.entries.length} files, ${(bytesOut / 1048576).toFixed(1)} MB out, in ${ms} ms)`);

// The five streams standard DEFLATE rejects: a STORED block on a word boundary.
const lk = byPath.get('Cythera 1.0.4 ƒ/Screenshots ƒ/Land King Hall screenshot.pict');
check('a word-aligned STORED stream inflates', !!lk && lk.data.length === 164900 && lk.crcOk);
const ns = byPath.get('Cythera 1.0.4 ƒ/Web Site urls ƒ/Cythera Web Site (NS)');
check('the smallest file reads as its URL',
      !!ns && ctx.decodeMacRoman(ns.data) === 'http://www.delver.com/\r',
      ns ? JSON.stringify(ctx.decodeMacRoman(ns.data)) : 'missing');

// Against the BinHex copies.
function rsrcSame(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && !(i >= 16 && i < 256)) return false;
  return true;
}
const cd = byPath.get('Cythera 1.0.4 ƒ/Cythera Data');
const refData = maybe(dataPath), refDataRsrc = maybe(dataRsrcPath);
if (refData) check('Cythera Data: data fork identical to the .hqx copy', !!cd && h(cd.data) === h(refData), cd ? h(cd.data) : 'missing');
if (refDataRsrc) check('Cythera Data: resource fork identical outside the reserved header', !!cd && rsrcSame(cd.rsrc, refDataRsrc));
const app = byPath.get('Cythera 1.0.4 ƒ/Cythera');
const refApp = maybe(appDataPath), refAppRsrc = maybe(appRsrcPath);
if (refApp) check('Cythera: data fork identical to the .hqx copy', !!app && h(app.data) === h(refApp));
if (refAppRsrc) check('Cythera: resource fork identical outside the reserved header', !!app && rsrcSame(app.rsrc, refAppRsrc));

// The StuffIt archives beside the .bin: Ambrosia's four installers and the
// two mirrors. Whichever are present are opened, and the 1.0.4 copies must
// yield exactly the fork inside Cythera.bin.
//
// UNTIL 15 SEPTEMBER 2026 THIS ASSERTED THE OPPOSITE FOR TWO OF THEM. The
// standalone 1.0.1 and 1.0.2 archives compress the installer's data fork with
// method 13, impossible to decompress on the page, so here they had to be
// REJECTED by method name -- a check pinning a limitation, which is the
// right thing to write while the limitation is real and the first thing to
// fail when it stops being. They open now, and what is asserted instead is
// stronger and is in the combined-archive block below: the same installer
// must come out of the compressed standalone copy and the uncompressed copy
// in the four-in-one, which has the method-13 path to a stored one with no
// external tool involved.
{
  const dir = dirname(binPath);
  const binData = container ? container.data : bin;
  // version -> hash of the installer taken out of that version's .sit,
  // filled by the loop and spent by the combined-archive block below.
  const standalone = new Map();
  const sits = ['Cythera_1.0.1_Installer.sit', 'Cythera_1.0.2_Installer.sit', 'Cythera_1.0.3_Installer.sit',
                'Cythera_1.0.4_Installer.sit', 'Cythera_Installer_archive.org.sit', 'Cythera_Installer_old.mac.gdn.sit'];
  let opened = 0;
  for (const name of sits) {
    const p = join(dir, name);
    if (!existsSync(p)) continue;
    const sit = new Uint8Array(readFileSync(p));
    check(name + ' is recognized as StuffIt', ctx.looksLikeStuffIt(sit));
    let r = null, err = null;
    try { r = ctx.sniffViseInstaller(sit); } catch (e) { err = e; }
    check(name + ' is good as an installer', !!r && !err, err ? err.message : (r ? `${r.container.kind}, ${r.archive.entries.length} files` : 'not recognized'));
    if (!r) continue;
    opened++;
    const ver = (name.match(/1\.0\.\d/) || [])[0];
    if (ver && ver !== '1.0.4') {
      check(name + ' is the ' + ver + ' installer', r.archive.dirs.some(d => d.path.indexOf(ver) >= 0), r.archive.dirs.map(d => d.path).join(', '));
      standalone.set(ver, h(r.container.data));
    } else {
      check(name + ' has the same installer as Cythera.bin', h(r.container.data) === h(binData), h(r.container.data));
    }
  }
  console.log(`  (${opened} good StuffIt archives)`);

  // The four-in-one: every installer found, the newest chosen by default,
  // any other by name, and the 1.0.4 in it the same bytes as Cythera.bin.
  const combined = join(dir, 'Cythera installers (archive.org).sit');
  if (existsSync(combined)) {
    const sit = new Uint8Array(readFileSync(combined));
    const r = ctx.sniffViseInstaller(sit);
    check('there are four installers in the combined archive',
          !!r && r.installers.length === 4 && r.installers.map(i => i.name.replace(/\D+/g, '')).join(' ') === '101 102 103 104',
          r ? r.installers.map(i => i.name).join(', ') : 'not recognized');
    check('the newest is chosen by default', !!r && r.picked === 'Cythera 1.0.4 Installer' && h(r.container.data) === h(binData), r ? r.picked : '');
    /* The same installer out of two differently compressed copies. In the
       standalone 1.0.1 and 1.0.2 archives it is stored with method 13; in
       the four-in-one it is stored outright. Nothing but the decompressor
       stands
       between them, so a disagreement here is the decompressor and could be
       nothing else. This is the check that would have caught a port that got
       one branch of the Huffman walk wrong. */
    for (const [ver, hash] of standalone) {
      const rv = ctx.sniffViseInstaller(sit, 'Cythera ' + ver + ' Installer');
      if (!rv) { check(ver + ' is in the combined archive', false, 'not found'); continue; }
      check('the ' + ver + ' installer is the same decompressed as stored',
            h(rv.container.data) === hash, h(rv.container.data) + ' stored against ' + hash + ' decompressed');
    }
    const r3 = ctx.sniffViseInstaller(sit, 'Cythera 1.0.3 Installer');
    check('another can be picked by name', !!r3 && r3.picked === 'Cythera 1.0.3 Installer' && r3.archive.dirs.some(d => /1\.0\.3/.test(d.path)),
          r3 ? r3.picked : '');
    // Every release extracts whole, every file's CRC verifying. The 1.0.2
    // and 1.0.3 installers are the ones with garbage in the grouped-offset
    // fields of every ungrouped record, so this is where the grouped flag
    // (record byte 8, bit 0x10) is proven rather than the offsets.
    for (const name of ['Cythera 1.0.1 Installer', 'Cythera 1.0.2 Installer', 'Cythera 1.0.3 Installer', 'Cythera 1.0.4 Installer']) {
      const rv = ctx.sniffViseInstaller(sit, name);
      let good = 0, total = 0, firstErr = '';
      if (rv) for (const e of rv.archive.entries) {
        total++;
        try { if (ctx.viseExtract(rv.archive, e).crcOk) good++; else if (!firstErr) firstErr = 'CRC mismatch on ' + e.path; }
        catch (err) { if (!firstErr) firstErr = e.path + ': ' + err.message; }
      }
      check(name + ' extracts whole, every CRC verifying', !!rv && good === total && total > 40, rv ? `${good} of ${total}${firstErr ? '; ' + firstErr : ''}` : 'not picked');
    }
  }
}

/* THE FOLDER WALK, which the six installers above cannot exercise: each of
   them is one file in one archive, and js/mac-stuffit.js descended into the
   first folder it met and never came back up. Nothing noticed for a year.
   An installed-folder archive is the case that shows it -- a real Cythera
   folder with nine folders and forty-two files in it -- and it is worth a
   separate check because the fix is a stack whose absence looks exactly
   like a small archive.

   It also pins two facts the preferences file in index.html is built on,
   which is the whole reason the walk changed: the real Cythera Preferences
   has an EMPTY data fork and the Finder type `pref`. Its resource fork is
   method 13 and cannot be opened on this page, so what is inside stays
   the
   executable's word rather than the file's. */
const folderSit = folderSitPath;
if (folderSit) {
  let fb = null;
  try { fb = new Uint8Array(readFileSync(folderSit)); } catch (e) {}
  if (fb) {
    let arc = null, err = '';
    try { arc = ctx.parseStuffItArchive(fb); } catch (e) { err = e.message; }
    const files = arc ? arc.entries.filter(e => !e.isFolder) : [];
    const folders = arc ? arc.entries.filter(e => e.isFolder) : [];
    check('an installed folder walks past its first folder',
          !!arc && folders.length >= 5 && files.length >= 30,
          arc ? `${folders.length} folders, ${files.length} files` : err);
    const paths = files.map(e => e.path);
    check('and reaches what is beside the folder as well as inside it',
          paths.some(p => /\//.test(p)) && paths.some(p => !/\//.test(p)),
          `${paths.filter(p => /\//.test(p)).length} nested, ${paths.filter(p => !/\//.test(p)).length} at the root`);
    const prefs = files.find(e => e.name === 'Cythera Preferences');
    check('the real preferences file is in it, with an empty data fork and type pref',
          !!prefs && prefs.dataLen === 0 && prefs.type === 'pref',
          prefs ? `type ${prefs.type}, data ${prefs.dataLen}, rsrc ${prefs.rsrcLen} (method ${prefs.rsrcMethod})` : 'not found');
    // And the thing that still cannot be done, stated as a check so that the
    // day a decompressor lands, this reports it rather than staying quiet.
    check('its resource fork is still compressed beyond this page',
          !!prefs && prefs.rsrcMethod === 13,
          prefs ? 'method ' + prefs.rsrcMethod : '');
  }
}

// Rejections.
function sniffThrows(bytes) { try { ctx.sniffViseInstaller(bytes); return false; } catch (e) { return true; } }
check('junk is not an installer', ctx.sniffViseInstaller(new TextEncoder().encode('hello world, not SVCT')) === null);
check('a bare Cythera Data is not an installer', !refData || ctx.sniffViseInstaller(refData) === null);
// How a cut-short file is reported depends on the container it came in, so
// these follow the input too. A MacBinary cut short is not a container at all
// (its fork lengths overrun), so it is "not an installer"; a bare SVCT fork
// cut short reports why. A StuffIt catalog cut short still parses far enough to
// name the entry it cannot reach, so it is rejected with a message rather than
// going unrecognised.
if (isSit) {
  check('a truncated StuffIt archive is rejected with a message', sniffThrows(bin.subarray(0, 4096)));
} else {
  check('a truncated MacBinary is simply not recognized', ctx.sniffViseInstaller(bin.subarray(0, 4096)) === null);
  check('a truncated SVCT fork is rejected with a message', sniffThrows(bin.subarray(128, 128 + 4096)));
}

console.log(failures ? `\nFAIL — ${failures} check(s) failed` : `\nThe installer is clean in every check. ${archive.entries.length} files, ${extracted} extracted, ${crcBad} CRC mismatches`);
process.exit(failures ? 1 : 0);
