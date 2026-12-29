#!/usr/bin/env node
// Does the zip reader hand back exactly what was zipped?
//
//   node utilities/zip_check.mjs [index.html] [reference dir]
//
// WHY. js/mac-zip.js reads a container and inflates what is in it, and both
// halves fail quietly: a central directory read one field along gives a
// plausible catalog, and an inflater that is wrong in one block type gives
// output of the right length. So every entry is compared byte for byte with
// what went in, and the zips come from programs that are not this reader.
//
// FOUR SOURCES, NONE OF THEM THE READER.
//
// 1. Node's zlib, which is the reference DEFLATE implementation, compresses
//    payloads chosen to reach every block type -- stored, fixed and dynamic
//    Huffman, matches at distance 1 and near the edge of the window -- at
//    several levels and every strategy. The container around them is written
//    here, so it runs on any machine and tests the inflater hardest.
// 2. The same container, written with the things a real zip does and a
//    reader can trip on: a data descriptor, a local extra field that differs
//    from the directory's, a comment after the end record, a UTF-8 name with
//    and without its flag, a Mac Roman name, and AppleDouble entries both
//    under __MACOSX/ and beside the file.
// 3. Info-ZIP's `zip` and Apple's `ditto`, when this machine has them: two
//    other programs' containers, and ditto's __MACOSX/ AppleDouble with a
//    resource fork and a Finder type and creator set on a real file. ditto
//    also writes UTF-8 names without setting the flag, which is why the
//    reader does not rely on it.
// 4. The add-on that is a zip, Rocky the Flying Chicken, through
//    extractDelverArchive -- the path a dropped file follows -- held to what
//    `unar` extracts from it, both saves, both forks.
//
// THE NEGATIVE CONTROLS. A byte flipped in a deflated entry must be rejected,
// not handed back; so must an encrypted entry, a method this page does not
// decompress (named), and a zip with its end record cut off. And the
// Compact Pro add-on must be named as what it is, when the add-ons are here
// (StuffIt X opens since 13 October 2026, Compact Pro since 14 October,
// utilities/cpt_check.mjs).

import {readFileSync, writeFileSync, mkdirSync, rmSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import zlib from 'node:zlib';
import vm from 'node:vm';
import {makeSandbox} from './dom_stub.mjs';
import {pageSource} from './page_scripts.mjs';

const [htmlPath = 'index.html', refDir = 'reference'] = process.argv.slice(2);
let failures = 0, entriesChecked = 0;
const fail = (what, why) => { failures++; console.error(`FAIL ${what}: ${why}`); };
const ok = (what, detail) => console.log(`  ok   ${what}${detail ? '  — ' + detail : ''}`);
const skip = (what, why) => console.log(`  skip ${what}: ${why}`);

const {sandbox} = makeSandbox();
sandbox.Buffer = Buffer;
const ctx = vm.createContext(sandbox);
new vm.Script(pageSource(htmlPath), {filename: htmlPath}).runInContext(ctx);
const ev = code => vm.runInContext(code, ctx);
for (const name of ['looksLikeZip', 'parseZipArchive', 'zipFork', 'extractDelverArchive'])
  if (ev(`typeof ${name}`) !== 'function') { console.error(`FAIL the page: ${name} is not defined`); process.exit(1); }

const TMP = join(process.env.TMPDIR || '/tmp', 'grimoire_zip_check');
rmSync(TMP, {recursive: true, force: true});
mkdirSync(TMP, {recursive: true});

const same = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
const firstDiff = (a, b) => { const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i; return n; };

// ---- a zip writer for the fixtures ----------------------------------------
// Deliberately not the page's buildZip: the reader should meet a container it
// did not write. Each file: {name (Buffer), data, method, deflated?, flags,
// localExtra?, centralExtra?, descriptor?}.
function crc32(buf) { return zlib.crc32 ? zlib.crc32(buf) >>> 0 : ev('crc32')(new Uint8Array(buf)); }
function writeZip(files, comment = Buffer.alloc(0)) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const f of files) {
    const payload = f.method === 8 ? f.deflated : f.data;
    const crc = crc32(f.data);
    const le = f.localExtra || Buffer.alloc(0), ce = f.centralExtra || Buffer.alloc(0);
    const flags = (f.flags || 0) | (f.descriptor ? 0x8 : 0);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(flags, 6);
    lh.writeUInt16LE(f.method, 8);
    // With a data descriptor the local header's CRC and sizes are zero, and
    // only the directory and the descriptor have them.
    lh.writeUInt32LE(f.descriptor ? 0 : crc, 14);
    lh.writeUInt32LE(f.descriptor ? 0 : payload.length, 18);
    lh.writeUInt32LE(f.descriptor ? 0 : f.data.length, 22);
    lh.writeUInt16LE(f.name.length, 26); lh.writeUInt16LE(le.length, 28);
    const parts = [lh, f.name, le, payload];
    if (f.descriptor) {
      const dd = Buffer.alloc(16);
      dd.writeUInt32LE(0x08074b50, 0); dd.writeUInt32LE(crc, 4);
      dd.writeUInt32LE(payload.length, 8); dd.writeUInt32LE(f.data.length, 12);
      parts.push(dd);
    }
    const local = Buffer.concat(parts);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(flags, 8); cd.writeUInt16LE(f.method, 10);
    cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(payload.length, 20); cd.writeUInt32LE(f.data.length, 24);
    cd.writeUInt16LE(f.name.length, 28); cd.writeUInt16LE(ce.length, 30);
    cd.writeUInt32LE(offset, 42);
    centrals.push(Buffer.concat([cd, f.name, ce]));
    locals.push(local);
    offset += local.length;
  }
  const cdBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(comment.length, 20);
  return Buffer.concat([...locals, cdBuf, end, comment]);
}
const stored = (name, data, extra = {}) => ({name: Buffer.from(name), data, method: 0, ...extra});
const deflated = (name, data, opts = {}, extra = {}) =>
  ({name: Buffer.from(name), data, method: 8, deflated: zlib.deflateRawSync(data, opts), ...extra});

// Read a whole zip through the page: [{path, data, rsrc, type, creator}], or
// {error} when the reader rejects it.
function readAll(zipBytes) {
  sandbox.__z = new Uint8Array(zipBytes);
  return ev(`(() => {
    try {
      if (!looksLikeZip(__z)) return {error: 'not recognized as a zip'};
      const arc = parseZipArchive(__z);
      return arc.entries.filter(e => !e.isFolder).map(e => ({path: e.path, data: zipFork(__z, e, 'data'),
        rsrc: zipFork(__z, e, 'rsrc'), type: e.type, creator: e.creator}));
    } catch (err) { return {error: err.message}; }
  })()`);
}
function expectFiles(label, zipBytes, expected) {
  const actual = readAll(zipBytes);
  if (actual.error) { fail(label, 'rejected: ' + actual.error); return false; }
  const paths = actual.map(g => g.path).sort(), expectedPaths = expected.map(w => w.path).sort();
  if (JSON.stringify(paths) !== JSON.stringify(expectedPaths)) {
    fail(label, `entries ${JSON.stringify(paths)} where ${JSON.stringify(expectedPaths)} were zipped`); return false;
  }
  let good = true;
  for (const w of expected) {
    const g = actual.find(x => x.path === w.path);
    entriesChecked++;
    if (!same(g.data, w.data)) { fail(label, `"${w.path}" data fork differs at byte ${firstDiff(g.data, w.data)} (${g.data.length} against ${w.data.length})`); good = false; }
    if (w.rsrc && !same(g.rsrc, w.rsrc)) { fail(label, `"${w.path}" resource fork is ${g.rsrc.length} bytes, not the ${w.rsrc.length} zipped`); good = false; }
    if (w.type !== undefined && (g.type !== w.type || g.creator !== w.creator)) { fail(label, `"${w.path}" is ${g.type}/${g.creator}, not ${w.type}/${w.creator}`); good = false; }
  }
  return good;
}

// ---- 1. the inflater against zlib -------------------------------------------
{
  let seed = 0x2545F491;
  const rand = n => { const b = Buffer.alloc(n); for (let i = 0; i < n; i++) { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; b[i] = seed & 0xFF; } return b; };
  const prose = Buffer.from('The Delver Archive is a master index of subindexes, each a list of resources. '.repeat(1400));
  // Random blocks repeated at distances up to the edge of the 32K window.
  const far = Buffer.concat([rand(20000), rand(12000), Buffer.alloc(0)]);
  const echoes = Buffer.concat([far, far.subarray(0, 12000), rand(3000), far.subarray(500, 9000)]);
  const payloads = [
    ['empty', Buffer.alloc(0)], ['one byte', Buffer.from([0x41])], ['prose', prose],
    ['noise', rand(70000)], ['zeroes', Buffer.alloc(200000)], ['echoes', echoes],
  ];
  const C = zlib.constants;
  const settings = [];
  for (const level of [0, 1, 6, 9]) settings.push({level});
  for (const strategy of [C.Z_FILTERED, C.Z_HUFFMAN_ONLY, C.Z_RLE, C.Z_FIXED]) settings.push({level: 6, strategy});
  let streams = 0, good = true;
  for (const [pname, data] of payloads) {
    const files = settings.map((s, i) => deflated(`${pname}/${i}`, data, s));
    streams += files.length;
    if (!expectFiles('zlib ' + pname, writeZip(files), files.map(f => ({path: f.name.toString(), data})))) good = false;
  }
  if (good) ok('the inflater against zlib', `${streams} streams over ${payloads.length} payloads, every level and strategy`);
}

// ---- 2. what real zips do to a reader ---------------------------------------
{
  const a = Buffer.from('a stored file'), b = Buffer.from('a deflated file, '.repeat(300));
  const extra = Buffer.from([0x55, 0x54, 0x05, 0x00, 0x01, 0x11, 0x22, 0x33, 0x44]);   // an extended timestamp
  const macRoman = Buffer.from([0x43, 0x61, 0x66, 0x8E]);                                // "Café" in Mac Roman
  const utf8 = Buffer.from('Café ƒ');
  // AppleDouble: magic, version, 16 filler, two entries (9 FinderInfo, 2 resource fork).
  const appleDouble = (type, creator, rsrc) => {
    const fi = Buffer.alloc(32); fi.write(type, 0, 'latin1'); fi.write(creator, 4, 'latin1');
    const head = Buffer.alloc(26 + 24);
    head.writeUInt32BE(0x00051607, 0); head.writeUInt32BE(0x00020000, 4); head.writeUInt16BE(2, 24);
    head.writeUInt32BE(9, 26); head.writeUInt32BE(50, 30); head.writeUInt32BE(32, 34);
    head.writeUInt32BE(2, 38); head.writeUInt32BE(82, 42); head.writeUInt32BE(rsrc.length, 46);
    return Buffer.concat([head, fi, rsrc]);
  };
  const rsrcA = Buffer.from('resource fork of the sequestered one'), rsrcB = Buffer.from('resource fork beside it');
  const zipBytes = writeZip([
    stored('plain', a, {localExtra: extra}),
    deflated('described', b, {}, {descriptor: true, centralExtra: extra}),
    {name: macRoman, data: a, method: 0},
    {name: utf8, data: b, method: 8, deflated: zlib.deflateRawSync(b), flags: 0x800},
    stored('unflagged ' + 'Café', a),
    stored('Folder/save', b),
    deflated('__MACOSX/Folder/._save', appleDouble('DelP', 'Delv', rsrcA)),
    stored('beside', a),
    stored('._beside', appleDouble('DelS', 'Delv', rsrcB)),
    stored('._notappledouble', Buffer.from('just a file with a dotted name')),
  ], Buffer.from('an archive comment after the end record'));
  if (expectFiles('container quirks', zipBytes, [
    {path: 'plain', data: a}, {path: 'described', data: b},
    {path: 'Café', data: a}, {path: 'Café ƒ', data: b}, {path: 'unflagged Café', data: a},
    {path: 'Folder/save', data: b, rsrc: rsrcA, type: 'DelP', creator: 'Delv'},
    {path: 'beside', data: a, rsrc: rsrcB, type: 'DelS', creator: 'Delv'},
    {path: '._notappledouble', data: Buffer.from('just a file with a dotted name')},
  ])) ok('the container', 'a data descriptor, differing extra fields, a trailing comment, three kinds of name, and AppleDouble in __MACOSX and beside the file');

  // The negative controls.
  const flip = Buffer.from(writeZip([deflated('x', b)]));
  flip[30 + 1 + 5] ^= 0x10;                        // inside the deflate stream
  const refusals = [
    ['a byte flipped in a deflated entry', flip, /CRC-32|inflate/],
    ['an encrypted entry', writeZip([stored('secret', a, {flags: 1})]), /encrypted/],
    ['a method this page does not decompress', (() => { const z = writeZip([stored('bz', a)]); z.writeUInt16LE(12, 8); z.writeUInt16LE(12, 30 + 2 + a.length + 10); return z; })(), /method 12 \(bzip2\)/],
    ['a zip cut off inside its only entry', writeZip([stored('cut', a)]).subarray(0, 40), /end-of-central-directory/],
  ];
  const missed = [];
  for (const [what, bytes, expected] of refusals) {
    const actual = readAll(bytes);
    if (!actual.error) missed.push(what + ' was read');
    else if (!expected.test(actual.error)) missed.push(what + ' was rejected for the wrong reason, ' + actual.error);
  }
  if (missed.length) fail('the negative controls', missed.join('; '));
  else ok('the negative controls', refusals.map(r => r[0]).join(', ') + ': each rejected, and for its reason');
}

// ---- 2b. a zip in parts -------------------------------------------------------
// A zip split across files is one zip cut into pieces, the first opening with
// the split marker and the directory in the last, its end record naming a disk
// past 0 (rEV_Windows001.zip to 003.zip in archive.org's EV Nova collection,
// 14 October 2026). With no directory to read, the reader walks the local
// headers: the parts joined give every entry, a data descriptor's among them,
// and each part alone the entries it contains whole, those cut by its ends left
// out. The end record is made to name disk 2, as a split archive's does.
{
  const pay = n => Buffer.from(Array.from({length: n}, (_, i) => (i * 131 + (i >> 5)) & 255));
  const files = [stored('one.rez', pay(3000)), deflated('two.rez', pay(9000)),
                 deflated('three.rez', pay(5000), {}, {descriptor: true}), stored('four.txt', pay(700))];
  const whole = Buffer.from(writeZip(files));
  const end = whole.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  whole.writeUInt16LE(2, end + 4); whole.writeUInt16LE(2, end + 6);
  const marked = Buffer.concat([Buffer.from([0x50, 0x4b, 0x07, 0x08]), whole]);
  // cut halfway into two.rez's data and halfway into three.rez's, found by their headers
  const at = name => marked.indexOf(Buffer.from(name)) + name.length;
  const c1 = at('two.rez') + (files[1].deflated.length >> 1), c2 = at('three.rez') + (files[2].deflated.length >> 1);
  const parts = [marked.subarray(0, c1), marked.subarray(c1, c2), marked.subarray(c2)];
  const expected = files.map(f => ({path: f.name.toString(), data: f.data}));
  const good = expectFiles('a zip in parts, joined', marked, expected) &&
    expectFiles('its first part alone', parts[0], expected.slice(0, 1)) &&
    expectFiles('its last part alone', parts[2], expected.slice(3));
  if (good) ok('a zip in parts', 'joined, every entry and a data descriptor\'s. Each part alone, the entries it contains whole');
}

// ---- 2c. a ZipIt self-extractor ------------------------------------------------
// In the data fork of ZipIt's self-extracting archive there is a zip after a
// PowerPC program ('Joy!', a PEF), its offsets counted from the start of the
// fork, and
// eight bytes after the end record ('TIPZ' and a version): Mr.T's Paint and
// More in archive.org's EV Nova collection, 14 October 2026. Read as a zip
// when the first bytes of the fork are 'Joy!' and the directory ends where
// the end record
// begins; the same bytes after anything else are not a zip.
{
  const pay = n => Buffer.from(Array.from({length: n}, (_, i) => (i * 61 + (i >> 3)) & 255));
  const files = [stored('Folder/', Buffer.alloc(0)), deflated('Folder/A-team', pay(4000)), stored('Folder/READ ME', pay(150))];
  const zip = Buffer.from(writeZip(files));
  const program = Buffer.concat([Buffer.from('Joy!peffpwpc'), pay(500)]);
  // every offset moved past the program
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  for (let p = zip.readUInt32LE(end + 16); p < end; p += 46 + zip.readUInt16LE(p + 28) + zip.readUInt16LE(p + 30) + zip.readUInt16LE(p + 32))
    zip.writeUInt32LE(zip.readUInt32LE(p + 42) + program.length, p + 42);
  zip.writeUInt32LE(zip.readUInt32LE(end + 16) + program.length, end + 16);
  const tail = Buffer.from([0x54, 0x49, 0x50, 0x5a, 1, 0, 0, 0]);
  const sea = Buffer.concat([program, zip, tail]);
  const other = Buffer.concat([Buffer.from('Fun!'), sea.subarray(4)]);
  sandbox.__s = new Uint8Array(sea); sandbox.__o = new Uint8Array(other);
  const expected = files.filter(f => f.data.length || !f.name.toString().endsWith('/')).map(f => ({path: f.name.toString(), data: f.data}));
  if (!ev('looksLikeZip(__s)')) fail('a ZipIt self-extractor', 'not recognized as a zip');
  else if (ev('looksLikeZip(__o)')) fail('a ZipIt self-extractor', 'the same bytes after something other than a PEF taken for a zip all the same');
  else if (expectFiles('a ZipIt self-extractor', sea, expected)) ok('a ZipIt self-extractor', 'its zip read after the program, every entry. The same zip after anything else, not taken');
}

// ---- 3. Info-ZIP and ditto --------------------------------------------------
{
  const have = cmd => { try { execFileSync('which', [cmd], {stdio: 'ignore'}); return true; } catch (e) { return false; } };
  const src = join(TMP, 'src'), folder = join(src, 'Folder ƒ');
  mkdirSync(join(folder, 'inner'), {recursive: true});
  const noise = Buffer.from(Array.from({length: 40000}, (_, i) => (i * 2654435761 >>> 13) & 0xFF));
  const text = Buffer.from('Cythera: Fate of Alaric. '.repeat(2000));
  writeFileSync(join(folder, 'noise'), noise);
  writeFileSync(join(folder, 'inner', 'text.txt'), text);
  writeFileSync(join(folder, 'empty'), Buffer.alloc(0));
  writeFileSync(join(folder, 'Café save'), text.subarray(0, 9000));
  const base = [
    {path: 'Folder ƒ/noise', data: noise}, {path: 'Folder ƒ/inner/text.txt', data: text},
    {path: 'Folder ƒ/empty', data: Buffer.alloc(0)}, {path: 'Folder ƒ/Café save', data: text.subarray(0, 9000)},
  ];
  if (!have('zip')) skip('Info-ZIP', 'no zip on this machine');
  else {
    let good = true;
    for (const flag of ['-0', '-6', '-9']) {
      const out = join(TMP, `infozip${flag}.zip`);
      execFileSync('zip', ['-q', '-r', '-X', flag, out, 'Folder ƒ'], {cwd: src});
      if (!expectFiles('Info-ZIP ' + flag, readFileSync(out), base)) good = false;
    }
    if (good) ok('Info-ZIP', 'stored, level 6 and level 9, with folders, an empty file and a non-ASCII name');
  }
  if (!have('ditto') || !have('xattr')) skip('ditto', 'no ditto on this machine, so no __MACOSX from Apple');
  else {
    const rsrc = Buffer.from(Array.from({length: 3000}, (_, i) => (i * 31) & 0xFF));
    writeFileSync(join(folder, 'Café save', '..namedfork', 'rsrc'), rsrc);
    execFileSync('xattr', ['-wx', 'com.apple.FinderInfo', '44656C50 44656C76' + ' 0000'.repeat(12), join(folder, 'Café save')]);
    const out = join(TMP, 'ditto.zip');
    execFileSync('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', folder, out]);
    const expected = base.map(w => w.path === 'Folder ƒ/Café save' ? {...w, rsrc, type: 'DelP', creator: 'Delv'} : w);
    if (expectFiles('ditto', readFileSync(out), expected))
      ok('ditto', 'the Finder’s container, a resource fork and a Finder type out of __MACOSX, UTF-8 names without the flag');
  }
}

// ---- 4. the add-on, against unar --------------------------------------------
{
  const addon = join(refDir, 'community', 'addons', '616_Rocky_the_Flying_Chicken.zip');
  let haveUnar = true;
  try { execFileSync('unar', ['-v'], {stdio: 'ignore'}); } catch (e) { haveUnar = false; }
  if (!existsSync(addon)) skip('the add-on', 'no ' + addon);
  else {
    const bytes = readFileSync(addon);
    sandbox.__z = new Uint8Array(bytes);
    const opened = ev(`(() => { try { const x = extractDelverArchive(__z); return {via: x.via, name: x.forks.name, type: x.forks.type, creator: x.forks.creator, player: x.info.player, data: x.bytes, rsrc: x.forks.rsrc}; } catch (e) { return {error: e.message}; } })()`);
    if (opened.error) fail('the add-on', 'it was rejected in extractDelverArchive. The error was ' + opened.error);
    else if (opened.via !== 'zip archive' || opened.type !== 'DelP' || opened.creator !== 'Delv' || !opened.player)
      fail('the add-on', `opened as ${JSON.stringify({via: opened.via, name: opened.name, type: opened.type, creator: opened.creator, player: opened.player})}`);
    else if (!haveUnar) ok('the add-on', `"${opened.name}" opens as a saved game. Unar is not installed, so not compared`);
    else {
      const out = join(TMP, 'unar');
      execFileSync('unar', ['-q', '-f', '-o', out, addon], {stdio: 'ignore'});
      const saves = readAll(bytes).filter(g => g.path.startsWith('Rocky the Flying Chicken!/Rocky'));
      const expected = saves.map(g => {
        const f = join(out, g.path);
        return {path: g.path, data: readFileSync(f), rsrc: readFileSync(join(f, '..namedfork', 'rsrc')), type: 'DelP', creator: 'Delv'};
      });
      const openedOne = expected.find(w => w.path.endsWith('/' + opened.name));
      if (expected.length !== 2) fail('the add-on', `found ${expected.length} saves in it, not two`);
      else if (!openedOne || !same(opened.data, openedOne.data) || !same(opened.rsrc, openedOne.rsrc))
        fail('the add-on', 'what extractDelverArchive handed back is not what unar extracts');
      else if (expectFiles('the add-on', bytes, [...expected, ...readAll(bytes).filter(g => !expected.some(w => w.path === g.path)).map(g => ({path: g.path, data: readFileSync(join(out, g.path))}))]))
        ok('the add-on', `both saves in ${addon.split('/').pop()}, data and resource fork, byte identical to unar, and "${opened.name}" opens as ${opened.player}`);
    }
  }

  // StuffIt X has opened since 13 October 2026 (js/mac-stuffitx.js, sitx_check.mjs), Compact Pro since 14 October (cpt_check.mjs)
  const named = [
    ['608_Cythera_Makeover.sea', /Compact Pro self-extracting/],
  ];
  const addons = join(refDir, 'community', 'addons');
  const present = named.filter(([f]) => existsSync(join(addons, f)));
  if (!present.length) skip('the formats named instead of opened', 'the add-ons are not here');
  else {
    const wrong = [];
    for (const [f, expected] of present) {
      sandbox.__z = new Uint8Array(readFileSync(join(addons, f)));
      const msg = ev(`(() => { try { extractDelverArchive(__z); return 'opened'; } catch (e) { return e.message; } })()`);
      if (!expected.test(msg) || /Cythera application/.test(msg)) wrong.push(f + ': ' + msg);
    }
    if (wrong.length) fail('the formats named instead of opened', wrong.join('; '));
    else ok('the format named instead of opened', present.map(([f]) => f).join(' and '));
  }
}

rmSync(TMP, {recursive: true, force: true});
console.log(failures ? `\n${failures} failure(s)` : `\n  ${entriesChecked} zip entries read back byte identical`);
process.exit(failures ? 1 : 0);
