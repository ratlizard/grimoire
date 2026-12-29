#!/usr/bin/env node
// Does mergeDelverPatch apply a Magpie patch, and only the patch?
//
//   node utilities/patch_check.mjs index.html "$TMPDIR/Cythera Data.data" \
//        [reference/community/addons] [unpack dir]
//
// WHY. A Magpie patch is the one add-on system Cythera has, and applying one
// re-serializes the whole 5.6 MB archive. Two things could go wrong quietly.
// The merge could touch a resource outside the patch -- there are 1,558
// resources in the writer and only twelve are meant to be different -- and the
// re-serialization could differ from what the format's reference writer
// produces, which is the property delv_write_check.mjs checks
// writeDelverArchive against delvmod. Neither would look like a failure:
// the game would boot and something would be subtly wrong somewhere in it.
//
// THE ORACLE IS THE UNPATCHED RE-SERIALIZATION. writeDelverArchive is not
// byte-identical to Ambrosia's shipped layout and is not meant to be -- the
// shipped file is 5,608,688 bytes and the writer's 5,596,146, because the
// writer lays resources out as delvmod does. So the comparison that means
// something is not merged-against-shipped; it is
//
//     writeDelverArchive(delverArchiveSpec(base))   the base, re-written
//     mergeDelverPatch(base, patch).bytes           the same, patched
//
// Every resource that is not in the patch must be the same byte for byte
// between those two, and every resource in it must be the same as in the patch
// when it is read back. That isolates the merge from the writer, and the writer
// already has
// a separate oracle in delv_write_check.mjs.
//
// THE NEGATIVE CONTROL. A check that cannot fail proves nothing. Merging a
// patch whose replacement bytes have been changed must move the merged
// archive's hash, and re-reading resource 0x8E04 must give back the changed
// bytes rather than the original. Both directions are asserted here.
//
// The patch comes as .hqx wrapping a .sit whose data fork is compressed
// with StuffIt method 13. The page decompresses that itself since 15
// September 2026, so this check no longer shells out to `unar` and no longer
// skips on a machine that lacks it -- and getting the patch out through
// extractDelverArchive is now part of what is being tested, which is the
// route a visitor's dropped file actually follows.

import {readFileSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {makeSandbox} from './dom_stub.mjs';
import {pageSource} from './page_scripts.mjs';

const [htmlPath = 'index.html', dataPath,
       addonDir = 'reference/community/addons'] = process.argv.slice(2);

let failures = 0;
const fail = (what, why) => { failures++; console.error(`FAIL ${what}: ${why}`); };
const ok = (what, detail) => console.log(`  ok   ${what}${detail ? '  — ' + detail : ''}`);
const skip = why => { console.log(`  skip  ${why}`); process.exit(0); };

if (!dataPath || !existsSync(dataPath)) skip('no Cythera Data to patch');
const hqx = join(addonDir, '614_MagpiePumpkinPatch.sit.hqx');
if (!existsSync(hqx)) skip('the Magpie Pumpkin Patch is not in the add-ons');

const {sandbox} = makeSandbox();
sandbox.Buffer = Buffer;
const ctx = vm.createContext(sandbox);
new vm.Script(pageSource(htmlPath), {filename: htmlPath}).runInContext(ctx);
const ev = code => vm.runInContext(code, ctx);

// ---- the .hqx, opened the way a dropped file is --------------
// BinHex around StuffIt around the patch, all three gone through in
// extractDelverArchive. The listing is asserted as well as the extraction,
// because it is what
// gives the name of the file inside and a wrong one would still extract
// something.
sandbox.__hqx = new Uint8Array(readFileSync(hqx));
const listed = ev(`(() => {
  globalThis.__sit = binhexSplitForks(binhexDecode(__hqx)).data;
  return parseStuffItArchive(__sit).entries.map(e => e.path);
})()`);
if (!listed.includes('Patches/Pumpkin Patch'))
  fail('StuffIt listing', 'no "Patches/Pumpkin Patch" in ' + JSON.stringify(listed));
else ok('the .sit has the patch', listed.length + ' entries');

const opened = ev(`(() => {
  const g = extractDelverArchive(__hqx);
  globalThis.__patch = g.bytes;
  return {via: g.via, name: g.forks && g.forks.name, len: g.bytes.length};
})()`);
if (opened.name !== 'Pumpkin Patch')
  fail('the patch out of its .hqx', 'opened "' + opened.name + '" instead');
else ok('the patch opens straight from its .sit.hqx', `${opened.via}, ${opened.len.toLocaleString()} bytes, no unar`);

sandbox.__base = new Uint8Array(readFileSync(dataPath));

// ---- the merge -------------------------------------------------------------
const r = ev(`(() => {
  const m = mergeDelverPatch(__base, __patch);
  globalThis.__merged = m.bytes;
  return {replaced: m.replaced, skipped: m.skipped, disagreed: m.disagreed,
          title: m.title, len: m.bytes.length};
})()`);
ok('applying the patch', `${r.replaced.length} resource(s) replaced, ${r.skipped.length} skipped, ${r.disagreed.length} rejected on an encryption mismatch`);
if (r.replaced.length !== 12) fail('replaced count', `expected 12, got ${r.replaced.length}`);
if (r.skipped.length !== 1 || r.skipped[0] !== 0xFFFF)
  fail('skipped set', `expected only 0xFFFF, got ${r.skipped.map(i => '0x' + i.toString(16))}`);
if (r.disagreed.length) fail('encryption verdicts', `${r.disagreed.length} disagreed`);

// ---- only what the patch names moved --------------------------------------
const cmp = ev(`(() => {
  const plain = writeDelverArchive(delverArchiveSpec(__base));
  const A = delverArchiveSpec(plain), B = delverArchiveSpec(__merged);
  const P = new Map(delverArchiveSpec(__patch).resources.map(r => [r.resid, r.data]));
  const a = new Map(A.resources.map(r => [r.resid, r.data]));
  const b = new Map(B.resources.map(r => [r.resid, r.data]));
  const same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
  let moved = [], missing = [], wrong = [], extra = [];
  for (const [id, av] of a) {
    const bv = b.get(id);
    if (!bv) { missing.push(id); continue; }
    if (!same(av, bv)) moved.push(id);
  }
  for (const id of b.keys()) if (!a.has(id)) extra.push(id);
  for (const id of moved) { const pv = P.get(id); if (!pv || !same(b.get(id), pv)) wrong.push(id); }
  return {moved, missing, wrong, extra, aCount: a.size, bCount: b.size, plainLen: plain.length};
})()`);
if (cmp.missing.length) fail('lost resources', cmp.missing.length + ' resource(s) gone from the merged archive');
if (cmp.extra.length) fail('added resources', cmp.extra.map(i => '0x' + i.toString(16)).join(' '));
const movedSet = cmp.moved.map(i => i).sort((x, y) => x - y).join(',');
const expectedSet = r.replaced.slice().sort((x, y) => x - y).join(',');
if (movedSet !== expectedSet)
  fail('only the patch is different', `changed ${cmp.moved.map(i => '0x' + i.toString(16)).join(' ')}, in the patch ${r.replaced.map(i => '0x' + i.toString(16)).join(' ')}`);
else ok('changes only in the patch\'s resources', `${cmp.moved.length} of ${cmp.aCount}, the other ${cmp.aCount - cmp.moved.length} byte for byte`);
if (cmp.wrong.length) fail('replacement bytes', cmp.wrong.length + ' changed resource(s) do not equal the patch');
else ok('each replacement reads back as it is in the patch', cmp.moved.length + ' resource(s)');

// ---- the negative control --------------------------------------------------
const neg = ev(`(() => {
  const hash = b => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193) >>> 0; } return h; };
  const before = hash(__merged);
  const spoiled = delverArchiveSpec(__patch);
  const victim = spoiled.resources.find(r => r.resid === 0x8E04);
  victim.data = victim.data.slice(); victim.data[0] ^= 0xFF; victim.data[1] ^= 0xFF;
  const spoiledBytes = writeDelverArchive(spoiled);
  const m2 = mergeDelverPatch(__base, spoiledBytes);
  const readBack = delverArchiveSpec(m2.bytes).resources.find(r => r.resid === 0x8E04).data;
  return {moved: hash(m2.bytes) !== before, carries: readBack[0] === victim.data[0] && readBack[1] === victim.data[1]};
})()`);
if (!neg.moved) fail('negative control', 'the merged archive is the same after a change to the patch');
else if (!neg.carries) fail('negative control', 'the changed bytes are not in the merged archive');
else ok('a failure is possible', 'after a two-byte change to the patch the merged archive is another one, with the change in it');

// ---- rejections ------------------------------------------------------------
const refusals = ev(`(() => {
  const out = [];
  const tryIt = (label, fn) => { try { fn(); out.push([label, null]); } catch (e) { out.push([label, e.message]); } };
  tryIt('a saved game', () => {
    const s = delverArchiveSpec(__patch); s.playerName = 'I.M.Cheater';
    mergeDelverPatch(__base, writeDelverArchive(s));
  });
  tryIt('another scenario', () => {
    const s = delverArchiveSpec(__patch); s.scenarioTitle = 'Some Other Delver Game';
    mergeDelverPatch(__base, writeDelverArchive(s));
  });
  tryIt('not an archive', () => mergeDelverPatch(__base, new Uint8Array(4096)));
  return out;
})()`);
for (const [label, msg] of refusals) {
  if (!msg) fail('rejects ' + label, 'it was accepted');
  else ok('rejects ' + label, msg.length > 72 ? msg.slice(0, 69) + '…' : msg);
}

/* ---- the descriptor, and what the page shows about a patch it has not applied
   Added 15 September 2026 with the Hackery section. The merge above proves
   what a patch DOES; this proves what it CLAIMS, which is the half a reader
   sees first and the half that was read out of Magpie's PowerPC code rather
   than out of a sample. Each figure below was written down from the
   disassembly before this file was ever opened, so the assertions are a
   second, independent source matching the first -- except the
   description's offset, where they differ and the file is taken as right.

   The 55 changed tiles are the figure worth pinning hardest: nothing in this
   project derived it from the pixels until now. It was counted by hand off
   the patch's advertising and the notes have carried it unchecked; with both
   sides decoded and compared tile by tile it is the same number. */
const desc = ev(`(() => {
  const B = delverArchiveSpec(__base), P = delverArchiveSpec(__patch);
  const rep = describeDelverPatch(B, P), d = rep.descriptor;
  let tiles = 0, sheets = 0;
  for (const r of rep.resources) {
    if (!r.inBase || r.identical || r.subn !== 141) continue;
    const a = decodeResource(null, r.baseData, 141, r.resid), b = decodeResource(null, r.patchData, 141, r.resid);
    if (a.W !== b.W || a.H !== b.H) continue;
    let n = 0;
    for (let t = 0; t < a.H / 32; t++) {
      let diff = false;
      for (let y = t*32; y < (t+1)*32 && !diff; y++)
        for (let x = 0; x < a.W; x++) if (a.image[y*a.W+x] !== b.image[y*b.W+x]) { diff = true; break; }
      if (diff) n++;
    }
    sheets++; tiles += n;
  }
  return {uuid: d && d.uuidText, len: d && d.statedLength, lenOk: d && d.lengthAgrees,
          type: d && d.typeCode, label: d && d.typeLabel, selfOk: d && d.selfOffsetAgrees,
          exportType: DELV_PATCH_EXPORT_TYPE,
          exportLabel: [(DELV_PATCH_TYPES[DELV_PATCH_EXPORT_TYPE]||{}).trust,
                        (DELV_PATCH_TYPES[DELV_PATCH_EXPORT_TYPE]||{}).type].filter(Boolean).join(' '),
          text: d && d.description, check: d && d.checkValue,
          checkValid: d && d.checkValueValid,
          format: rep.format, baseFormat: rep.baseFormat, usable: rep.usable, reasons: rep.reasons,
          installedInBase: rep.installedIds.length, isInstalled: rep.isInstalled,
          willReplace: rep.willReplace, willAdd: rep.willAdd.length,
          disagreed: rep.disagreed.length, unchanged: rep.unchanged.length,
          sheets, tiles,
          baseDescriptor: !!delverPatchDescriptor(B)};
})()`);
const check = (what, actual, expect) => {
  if (String(actual) !== String(expect)) fail(what, `expected ${JSON.stringify(expect)}, got ${JSON.stringify(actual)}`);
  else ok(what, String(actual));
};
check('the descriptor UUID', desc.uuid, '00b21e58-a47f-11d4-8a4a-000502c9f8b7');
check('the descriptor check value', desc.check, 'c49ba9810778a4b9');
// Recovered out of Magpie's PowerPC code on 15 September 2026. The page
// computes the same digest now, so the real patch's value has to verify:
// this is the assertion that shows the routine was read correctly, and it is
// held to the only sample that exists.
check('and the real patch\'s check value verifies', desc.checkValid, true);
check('the descriptor states its length', desc.len, 568);
check('the length is the one Magpie accepts', desc.lenOk, true);
check('the descriptor gives the offset it sits at', desc.selfOk, true);
check('the type and trust code', desc.type, 3);
/* The mapping was left at 0 alone until the row drawer's two dispatches were
   read on 15 September 2026. The Pumpkin Patch's 3 is Official Add On, which
   is right for Glenn's own patch and wrong for anything this page makes. */
check('the Pumpkin Patch is an Official Add On', desc.label, 'Official Add On');
/* AND WHAT THIS PAGE EXPORTS MUST NOT CLAIM TO BE ANYBODY'S. The export
   carried 3 until the maintainer saw his own patch listed as Official. 5 is
   the same type with no trust prefix, which is what a community patch is. */
check('a patch made here is a plain Add On', desc.exportLabel, 'Add On');
if (desc.exportType === 0) fail('the export is removable', 'type 0 is the one Magpie cannot uninstall');
else ok('and one Magpie will uninstall', 'type ' + desc.exportType);
check('the description', desc.text,
     'Harvest time, and the leaves change - something strange is happening in Cythera...');
check('the patch\'s format', desc.format, '2.0');
check('the game\'s format', desc.baseFormat, '2.0');
check('it is usable by Magpie\'s three tests', desc.usable, true);
if (desc.reasons.length) fail('no reason to reject it', desc.reasons.join('; '));
// The shipped archive has neither resource, which is what makes "this
// file lists no patches" the honest thing for the page to state about it.
check('there are no applied patches in the shipped archive', desc.installedInBase, 0);
check('there is no descriptor in the shipped archive', desc.baseDescriptor, false);
check('so this patch does not read as installed', desc.isInstalled, false);
check('resources it would replace', desc.willReplace, 12);
check('resources it names that are not in the game', desc.willAdd, 0);
check('rejected resources, for an encryption mismatch', desc.disagreed, 0);
check('resources already identical', desc.unchanged, 0);
check('tile sheets it redraws', desc.sheets, 12);
check('tiles it redraws', desc.tiles, 55);

/* THE NEGATIVE CONTROL FOR THE READING, separate from the merge's. Each of
   these changes one field of the descriptor and requires the reader to notice.
   Without them every assertion above would still pass against a reader that
   returned constants. */
const dneg = ev(`(() => {
  const B = delverArchiveSpec(__base);
  const bend = (fn) => {
    const P = delverArchiveSpec(__patch);
    const d = P.resources.find(r => r.resid === 0xFFFF);
    d.data = d.data.slice(); fn(d.data, P);
    return describeDelverPatch(B, P);
  };
  return {
    uuidMoves:   bend(d => { d[8] ^= 0xFF; }).descriptor.uuidText !== '00b21e58-a47f-11d4-8a4a-000502c9f8b7',
    lengthSeen:  bend(d => { d[24] = 0x02; d[25] = 0x39; }).usable === false,
    offsetSeen:  bend(d => { d[31] ^= 0xFF; }).usable === false,
    textMoves:   bend(d => { d[0x139] = 0x5A; }).descriptor.description[0] === 'Z',
    majorSeen:   (() => { const P = delverArchiveSpec(__patch); P.formatMajor = 3;
                          return describeDelverPatch(B, P).usable === false; })(),
    minorSeen:   (() => { const P = delverArchiveSpec(__patch); P.formatMinor = 1;
                          return describeDelverPatch(B, P).usable === false; })(),
    minorOkDown: (() => { const P = delverArchiveSpec(__patch); const C = delverArchiveSpec(__base);
                          C.formatMinor = 4;
                          return describeDelverPatch(C, P).usable === true; })(),
    installedSeen: (() => {
      const C = delverArchiveSpec(__base), P = delverArchiveSpec(__patch);
      const d = P.resources.find(r => r.resid === 0xFFFF);
      C.resources.push({resid: 0xFFFE, data: d.data.slice(8, 24), encrypted: false});
      const r = describeDelverPatch(C, P);
      return r.isInstalled === true && r.installedIds.length === 1;
    })()
  };
})()`);
for (const [what, actual] of Object.entries(dneg)) {
  if (!actual) fail('the reading can fail. Found ' + what, 'a bent descriptor was read as if it were sound');
}
if (Object.values(dneg).every(Boolean))
  ok('the reading can fail', Object.keys(dneg).length + ' bent descriptors, each noticed');

/* ---- the other direction: a diff, and a patch written out of it -----------
   Everything above reads a patch somebody else made. This writes one, and the
   property that matters is that the two directions compose: take an archive,
   change some resources, diff it against the original, write a patch out of
   the difference, apply that patch to the ORIGINAL, and every resource must
   be exactly the same as in the edited archive. That is the whole contract,
   and it fails if the diff misses a resource, if the writer drops one, if the
   descriptor lands somewhere the self-offset does not point at, or if the merge
   rejects one for an encryption mismatch.

   The negative controls are at the end and there are four, because a round
   trip is unusually easy to pass by accident: a diff that reported everything
   would still round-trip, and so would a patch that carried the whole
   archive. */
const rt = ev(`(() => {
  const base = delverArchiveSpec(__base);
  const edited = delverArchiveSpec(__base);
  // Three resources of three different kinds: a tile sheet, a dialogue and a
  // text array, so the writer is not only ever given one shape.
  const ids = [0x8E04, 0x1801, 0x021A];
  for (const id of ids) {
    const r = edited.resources.find(x => x.resid === id);
    r.data = r.data.slice(); r.data[0] ^= 0xFF; r.data[r.data.length - 1] ^= 0x0F;
  }
  const diff = describeDelverDiff(base, edited);
  const w = writeDelverPatch(edited, diff.changed.map(c => c.resid),
                             {description: 'Three resources, for the round trip.', typeCode: 0});
  const rep = describeDelverPatch(base, delverArchiveSpec(w.bytes));
  const merged = mergeDelverPatch(__base, w.bytes);
  const back = delverArchiveSpec(merged.bytes);
  const same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
  const wrong = [];
  for (const r of edited.resources) {
    const g = back.resources.find(x => x.resid === r.resid);
    if (!g || !same(g.data, r.data)) wrong.push('0x' + r.resid.toString(16));
  }
  // The second write must not move anything: the descriptor is a fixed 568
  // bytes, so correcting its self-offset cannot change any layout.
  const twice = writeDelverPatch(edited, diff.changed.map(c => c.resid),
                                 {description: 'Three resources, for the round trip.', typeCode: 0, uuid: w.uuid});
  /* The MacBinary shape of the same patch. Type and creator are the whole of
     what it adds -- DelP is a saved game too, and Magpie's creator is what
     shows the Finder which of the two this is -- so what has to be true is
     that the wrapper has them, has the patch's bytes unchanged,
     and has no resource fork, a patch having none. */
  const wrapped = writeMacBinary({name: 'Round Trip Patch', type: 'DelP', creator: DELV_PATCH_CREATOR, data: w.bytes});
  const un = sniffMacContainer(wrapped);
  return {
    binKind: un && un.kind, binType: un && un.type, binCreator: un && un.creator,
    binName: un && un.name,
    binSameData: !!(un && un.data && same(un.data, w.bytes)),
    binNoRsrc: !!(un && (!un.rsrc || !un.rsrc.length)),
    changed: diff.changed.length, added: diff.added.length, removed: diff.removed.length,
    unchanged: diff.unchanged, aCount: diff.aCount,
    identicalFlag: describeDelverDiff(base, base).identical,
    patchLen: w.bytes.length, descOffset: w.descriptorOffset,
    checkValueWritten: w.checkValueWritten, checkValueValid: w.checkValueValid,
    descBack: rep.descriptor && rep.descriptor.description,
    typeBack: rep.descriptor && rep.descriptor.typeName,
    selfOk: rep.descriptor && rep.descriptor.selfOffsetAgrees,
    lenOk: rep.descriptor && rep.descriptor.lengthAgrees,
    usable: rep.usable, willReplace: rep.willReplace,
    applied: merged.replaced.length, skipped: merged.skipped,
    everyResourceBack: !wrong.length, wrong,
    deterministic: twice.bytes.length === w.bytes.length
  };
})()`);
check('the diff finds exactly what changed', rt.changed, 3);
check('and calls nothing else changed', rt.unchanged, rt.aCount - 3);
check('nothing added', rt.added, 0);
check('nothing removed', rt.removed, 0);
check('an archive against itself is identical', rt.identicalFlag, true);
check('the description is in the written patch', rt.descBack, 'Three resources, for the round trip.');
check('type 0 reads back as Bug Fix', rt.typeBack, 'Bug Fix');
check('the descriptor gives the offset it landed at', rt.selfOk, true);
check('the descriptor is the length Magpie accepts', rt.lenOk, true);
check('the written patch is usable against the archive', rt.usable, true);
check('it would replace three resources', rt.willReplace, 3);
check('it applies three', rt.applied, 3);
// The check value is the one field this project cannot produce, and writing
// zeroes rather than an assumption is a decision. This is what makes it a
// decision.
check('there is a check value in a written patch', rt.checkValueWritten, true);
check('and its check value verifies', rt.checkValueValid, true);
check('every resource is the same as in the edited archive', rt.everyResourceBack, true);
// The MacBinary shape, which is what gives a patch Magpie's icon rather than
// the game's saved-game one on a real Mac.
check('the MacBinary wrapper reads back as one', rt.binKind, 'MacBinary');
check('typed as a Delver patch', rt.binType, 'DelP');
check('with Magpie as its creator', rt.binCreator, 'Delp');
check('under the name it was given', rt.binName, 'Round Trip Patch');
check('with the patch byte for byte', rt.binSameData, true);
check('and no resource fork, a patch having none', rt.binNoRsrc, true);
check('writing it twice gives the same size', rt.deterministic, true);
if (rt.skipped.length !== 1 || rt.skipped[0] !== 0xFFFF)
  fail('the merge skips only the descriptor', 'skipped ' + rt.skipped.map(i => '0x' + i.toString(16)).join(' '));
else ok('the merge skips only the descriptor', '0xffff');

const rtneg = ev(`(() => {
  const base = delverArchiveSpec(__base);
  const edited = delverArchiveSpec(__base);
  const r = edited.resources.find(x => x.resid === 0x8E04);
  r.data = r.data.slice(); r.data[0] ^= 0xFF;
  const out = {};
  // A diff that reported everything would still round-trip, so the count is
  // held to one rather than to "more than none".
  out.onlyOne = describeDelverDiff(base, edited).changed.length === 1;
  // Only the requested resources may be in a patch, not the whole
  // archive.
  const w = writeDelverPatch(edited, [0x8E04], {});
  const carried = delverArchiveSpec(w.bytes).resources.filter(x => x.resid !== 0xFFFF);
  out.carriesOnlyRequested = carried.length === 1 && carried[0].resid === 0x8E04;
  // And what it contains must be the EDITED bytes, not the originals.
  const orig = base.resources.find(x => x.resid === 0x8E04).data;
  out.carriesTheNewBytes = carried[0].data[0] === (orig[0] ^ 0xFF);
  // Rejecting the empty case rather than writing a patch with nothing in
  // it.
  try { writeDelverPatch(edited, [], {}); out.throwsOnNothing = false; }
  catch (e) { out.throwsOnNothing = true; }
  // Rejecting an id that is not in the archive, rather than writing a
  // hole.
  try { writeDelverPatch(edited, [0x0999], {}); out.throwsOnUnknown = false; }
  catch (e) { out.throwsOnUnknown = true; }
  return out;
})()`);
for (const [what, actual] of Object.entries(rtneg))
  if (!actual) fail('the writer can fail. Found ' + what, 'it did not');
if (Object.values(rtneg).every(Boolean))
  ok('the writer can fail', Object.keys(rtneg).length + ' ways it must fail or narrow, each checked');

/* ---- adding a resource that is not in the game file -------------------------
   Added 26 September 2026 with the gremlin trial: there is no 0x1Fxx
   script in the shipped file, and with a patch for one it must be there.
   The bytes are
   arbitrary; what is held is that the merge adds the one resource, byte for
   byte, leaves the descriptor out, changes nothing else, and that it is in
   the description of the patch before that is applied. A patch of nothing but
   additions is accepted
   rather than rejected as applying nothing. */
const add = ev(`(() => {
  const edited = delverArchiveSpec(__base);
  const bytes = new Uint8Array(40); for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 37 + 11) & 0xFF;
  edited.resources.push({ resid: 0x1F00, data: bytes, encrypted: true });
  const w = writeDelverPatch(edited, [0x1F00], {});
  const rep = describeDelverPatch(delverArchiveSpec(__base), delverArchiveSpec(w.bytes));
  const m = mergeDelverPatch(__base, w.bytes);
  const A = new Map(delverArchiveSpec(writeDelverArchive(delverArchiveSpec(__base))).resources.map(r => [r.resid, r.data]));
  const B = new Map(delverArchiveSpec(m.bytes).resources.map(r => [r.resid, r.data]));
  const same = (x, y) => !!x && !!y && x.length === y.length && x.every((v, i) => v === y[i]);
  let others = 0; for (const [id, d] of A) if (!same(d, B.get(id))) others++;
  const back = getResourceBytes(openDelverArchive(m.bytes), 0x1F00);
  return { willAdd: rep.willAdd.map(i => i.toString(16)).join(' '), usable: rep.usable,
           added: m.added.map(i => i.toString(16)).join(' '), replaced: m.replaced.length,
           skipped: m.skipped.map(i => i.toString(16)).join(' '), hasDescriptor: B.has(0xFFFF),
           sameBytes: same(back, getResourceBytes(openDelverArchive(w.bytes), 0x1F00)), storedEncrypted: same(back, decryptResource(bytes, 0x1F00)),
           others, count: B.size - A.size };
})()`);
check('in the description of a patch a new resource is one to be added', add.willAdd, '1f00');
check('and that patch is usable', add.usable, true);
check('the merge adds it', add.added, '1f00');
check('and replaces nothing', add.replaced, 0);
check('the descriptor stays out of the game file', add.skipped + (add.hasDescriptor ? ' and 0xffff is in it' : ''), 'ffff');
// Stored bytes, not plaintext: the spec reader infers encryption, and on
// arbitrary bytes the inference differs from the flag in the patch.
check('the added resource is stored the same as in the patch', add.sameBytes, true);
check('stored encrypted by its id, right for the game', add.storedEncrypted, true);
check('one resource more, the rest byte for byte', add.others + ' changed, ' + add.count + ' more', '0 changed, 1 more');

/* ---- the check value discriminates, and the two steps that were missing ----
   A digest recovered from a disassembly is exactly the kind of thing that can
   be right for one sample and wrong in general, so this pins the two steps
   that had defeated the earlier attempt by REMOVING each one and requiring
   the answer to stop matching. Without these, a future tidy-up that dropped
   the length fold or the final complement would still pass every assertion
   above, because the one real patch would be the only thing tested and the
   source of its value would be the code under test.

   The length fold and the complement are asserted by reimplementing the
   digest here, deliberately, rather than by calling the page's function
   with a flag: a check that shares the code it is checking proves nothing. */
const cv = ev(`(() => {
  const P = delverArchiveSpec(__patch);
  const d = P.resources.find(r => r.resid === 0xFFFF).data;
  const xor = (a, b) => ({hi: (a.hi ^ b.hi) >>> 0, lo: (a.lo ^ b.lo) >>> 0});
  const shl1 = c => ({hi: ((c.hi << 1) | (c.lo >>> 31)) >>> 0, lo: (c.lo << 1) >>> 0});
  const shl8 = c => ({hi: ((c.hi << 8) | (c.lo >>> 24)) >>> 0, lo: (c.lo << 8) >>> 0});
  const top = c => ((((c.lo >>> 24) | (c.hi << 8)) >>> 0) & 0xFF);
  const POLY = {hi: 0x04C11D37, lo: 0x04C11DB7};
  const basis = [POLY];
  for (let i = 1; i < 8; i++) { const p = basis[i-1], sh = shl1(p);
    basis.push((p.hi & 0x80000000) ? xor(sh, POLY) : sh); }
  const table = [];
  for (let b = 0; b < 256; b++) { let v = {hi:0, lo:0};
    for (let k = 0; k < 8; k++) if (b & (1 << k)) v = xor(v, basis[k]); table.push(v); }
  // opts: foldLength, complement -- each can be turned off to prove it matters
  const crc = (buf, len, opts) => {
    let c = {hi: 0, lo: 0};
    for (let i = 0; i < buf.length; i++) c = xor(shl8(c), table[(top(c) ^ buf[i]) & 0xFF]);
    if (opts.foldLength) for (let n = len; n > 0; n >>= 8) c = xor(shl8(c), table[(top(c) ^ n) & 0xFF]);
    return opts.complement ? {hi: (~c.hi) >>> 0, lo: (~c.lo) >>> 0} : c;
  };
  const hex = c => c.hi.toString(16).padStart(8,'0') + c.lo.toString(16).padStart(8,'0');
  const body = d.subarray(8, 568);
  const bent = d.slice(); bent[300] ^= 0x01;
  return {
    full:        hex(crc(body, 560, {foldLength: true,  complement: true})),
    noLength:    hex(crc(body, 560, {foldLength: false, complement: true})),
    noComplement:hex(crc(body, 560, {foldLength: true,  complement: false})),
    oneByteBent: hex(crc(bent.subarray(8, 568), 560, {foldLength: true, complement: true})),
    // And the page's answer, which must be the same as the full one here.
    pageValue: Array.from(delverPatchCheckValue(d)).map(b => b.toString(16).padStart(2,'0')).join('')
  };
})()`);
const EXPECTED = 'c49ba9810778a4b9';
check('an independent implementation reaches the same value', cv.full, EXPECTED);
check('and it is the same on the page', cv.pageValue, EXPECTED);
if (cv.noLength === EXPECTED) fail('the length fold matters', 'dropping it changed nothing, so it is not being done');
else ok('dropping the length fold breaks it', cv.noLength.slice(0, 16));
if (cv.noComplement === EXPECTED) fail('the final complement matters', 'dropping it changed nothing');
else ok('dropping the final complement breaks it', cv.noComplement.slice(0, 16));
if (cv.oneByteBent === EXPECTED) fail('the digest discriminates', 'one flipped byte of the descriptor gave the same value');
else ok('one flipped byte of the descriptor changes it', cv.oneByteBent.slice(0, 16));

/* ---- what the type and trust byte can possibly affect -----------------------
   The mapping above shows what Magpie DRAWS for each code. This shows what it
   DOES, and the answer is almost nothing -- which is the sort of claim that
   invites being wrong, so it is derived here rather than asserted in prose.
 *
 * WHAT IS ASSERTED HERE, AND WHAT IS LEFT OUT. The load-bearing claim is that the
 * byte is never in any location other than +98 of some record: eight loads,
 * one store, and the store is a field-by-field record copy that puts it back
 * at the SAME displacement. That is mechanically checkable and it is what
 * turns "nothing branches on it directly" into "nothing can" -- a value that
 * never moves cannot be tested at a place outside a displacement scan.
 *
 * What is NOT asserted here is the classification of those eight into display
 * and behavior. A first version, with a count of the ones with a comparison
 * against zero, was wrong: the display dispatches compare against zero
 * too, because that is how they separate Bug Fix from Expansion. Six of the
 * eight do it. For the difference between a dispatch to a string index and a
 * branch to other code there has to be a reading, not a count, and the reading
 * is in GRIMOIRE-NOTES.md, open to argument. With that judgment dressed up as
 * a derivation there would be a claim of more rigor than there is.
 *
 * It also exercises js/mac-ppc.js over a SECOND PowerPC binary. ppc_check
 * checks the decoder against LLVM over Cythera's code; this is the only decode of
 * Magpie's in the suite, so a decoder regression that happened to spare
 * Cythera would show up here. */
const field = ev(`(() => {
  const arc = parseStuffItArchive(__sit);
  const data = stuffItFork(__sit, arc.entries.find(e => e.name === 'Magpie'), 'data');
  const pef = parsePEF(data);
  const sec = pef.sections.find(s => s.kind === 0);
  const img = data.subarray(sec.containerOffset, sec.containerOffset + sec.totalSize);
  const dec = a => { const w = ((img[a]<<24)|(img[a+1]<<16)|(img[a+2]<<8)|img[a+3])>>>0; return ppcDecode(w); };
  let loads = 0, stores = 0, escapes = 0, atOtherOffset = 0;
  for (let a = 0; a + 4 <= img.length; a += 4) {
    const d = dec(a);
    if (!d || !/, 98\\(/.test(d.text)) continue;
    if (/^st/.test(d.text)) { stores++; continue; }
    loads++;
    const m = d.text.match(/^\\w+ (\\d+),/); if (!m) continue;
    const reg = m[1];
    // where the value goes before the register holding it is rewritten
    for (let k = 1; k <= 24; k++) {
      const n = dec(a + k*4); if (!n) break;
      const t = n.text;
      if (new RegExp('^st[bhw] ' + reg + ',').test(t)) {
        escapes++;
        if (!/, 98\\(/.test(t)) atOtherOffset++;
      }
      if (new RegExp('^(lbz|lha|lhz|lwz|li|lis|addi|mr|or|and|rlwinm|extsb|extsh|clrlwi|cntlzw|srwi|slwi|srawi)\\\\.? ' + reg + ',').test(t)) break;
      if (/^(bl|blr|b) /.test(t)) break;
    }
  }
  return {loads, stores, escapes, atOtherOffset};
})()`);
check('the type byte is loaded eight times in Magpie', field.loads, 8);
check('and stored once, by the record copy', field.stores, 1);
/* The claim the reading rests on: the value is never stored at a displacement
   other than the one searched, so no read of it can exist outside the eight
   found, and the scan is complete rather than suggestive. */
check('and never escapes to another offset', field.atOtherOffset, 0);

/* ---- two patches of the same resources ----
   delverPatchOverlaps, which Patch Comparison's Check for Overlaps and Your
   Patch's merge read. Two patches built here from the shipped file, so
   each case has an answer set by its construction:
     0x021A  A and B change different bytes: both changes are kept in
             `merged`, and B's copy alone would lose A's
     0x8E04  A and B change the same byte two ways: no `merged`
     0x1801  A changes it and B has the original: `merged` is A's copy,
             and B installed last would undo A
     0x1A28  both have the original: not listed
     0x0F01  in A alone: not listed
   The negative control is the 0x1A28 case: a resource that is unchanged
   in both patches must not be reported, or for every patch of whole
   scripts there would be a page of overlaps with no loss. */
const ov = ev(`(() => {
  const base = delverArchiveSpec(__base);
  const copy = () => delverArchiveSpec(__base);
  const a = copy(), b = copy();
  const bump = (spec, id, i, v) => { const r = spec.resources.find(x => x.resid === id); r.data = r.data.slice(); r.data[i < 0 ? r.data.length + i : i] = v; };
  const orig = id => base.resources.find(x => x.resid === id).data;
  bump(a, 0x021A, 0, orig(0x021A)[0] ^ 0xFF);
  bump(b, 0x021A, -1, orig(0x021A)[orig(0x021A).length - 1] ^ 0x0F);
  bump(a, 0x8E04, 0, orig(0x8E04)[0] ^ 0x01);
  bump(b, 0x8E04, 0, orig(0x8E04)[0] ^ 0x02);
  bump(a, 0x1801, 0, orig(0x1801)[0] ^ 0xFF);
  const pick = (spec, ids) => delverArchiveSpec(writeDelverPatch(spec, ids, {description: 'overlap', typeCode: 4}).bytes);
  const pa = pick(a, [0x021A, 0x8E04, 0x1801, 0x1A28, 0x0F01]);
  const pb = pick(b, [0x021A, 0x8E04, 0x1801, 0x1A28]);
  const out = delverPatchOverlaps(base, [{label: 'A', spec: pa}, {label: 'B', spec: pb}]);
  const at = id => out.find(o => o.resid === id) || null;
  const same = (x, y) => !!x && x.length === y.length && x.every((v, i) => v === y[i]);
  const ra = id => pa.resources.find(x => x.resid === id).data;
  const rb = id => pb.resources.find(x => x.resid === id).data;
  const m = at(0x021A);
  return {
    ids: out.map(o => o.resid.toString(16)).join(','),
    mergeKeepsBoth: !!(m && m.merged && m.merged[0] === ra(0x021A)[0] &&
      m.merged[m.merged.length - 1] === rb(0x021A)[rb(0x021A).length - 1]),
    mergeLost: m ? m.lost.join(',') : null,
    clashMerged: at(0x8E04) ? at(0x8E04).merged : 'missing',
    clashKept: at(0x8E04) && at(0x8E04).kept,
    clashLost: at(0x8E04) && at(0x8E04).lost.join(','),
    origChangers: at(0x1801) && at(0x1801).changers.join(','),
    origLost: at(0x1801) && at(0x1801).lost.join(','),
    origMerged: !!(at(0x1801) && same(at(0x1801).merged, ra(0x1801)))
  };
})()`);
check('overlaps found: only the three that change', ov.ids, '21a,1801,8e04');
check('two changes to different bytes are merged', ov.mergeKeepsBoth, true);
check('and installing both loses the first', ov.mergeLost, 'A');
check('two changes to the same byte cannot be merged', ov.clashMerged, null);
check('so the later patch is kept', ov.clashKept, 'B');
check('and the earlier lost', ov.clashLost, 'A');
check('an original copy is no change', ov.origChangers, 'A');
check('but undoes one installed after it', ov.origLost, 'A');
check('and the merged copy is the change', ov.origMerged, true);

console.log(failures ? `\n${failures} failure(s)`
  : `\n  patch: 12 of 1,558 resources replaced, ${r.len.toLocaleString()} bytes out; ` +
    `${desc.tiles} tiles of ${desc.sheets * 16} redrawn across ${desc.sheets} sheets; ` +
    `a written patch round-trips ${rt.applied} of ${rt.changed}. Check value recovered and verified`);
process.exit(failures ? 1 : 0);
