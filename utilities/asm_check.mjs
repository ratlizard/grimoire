#!/usr/bin/env node
/* Does js/delv-asm.js write what the disassembler reads? (24 September 2026)

   Three measurements over every script resource in the archive, and a
   control for the one that could pass while broken.

   1. The round trip. Every instruction of every function, as its listing
      text (the mnemonic and the operand exactly as dvmDisassemble prints
      them, a note and all), assembled by itself, must give back the bytes
      it was read from. A data block's bytes are not in the listing, so its
      line is written with them as hex. This is the oracle for the encoder:
      the archive is the whole corpus Ambrosia's compiler produced.

   2. A splice of nothing leaves a resource as it was.

   3. The relinker, measured from outside itself. Each resource with a
      header is rebuilt with four bytes of padding in front of its first
      object (shiftAt, so everything after moves). A single function from
      offset 0 has nowhere neutral to pad. It is rebuilt with a branch op
      to the next instruction after the function's head instead, which
      changes nothing the function does. The rebuilt resource is disassembled
      afresh: it must have the same objects four bytes on, the same
      instructions in each, and every target a jump, a case, a subroutine
      call, a response or a near word prints, and every `here:` pointer,
      four more than in the original. This compares the disassembler's text,
      not the relinker's list of sites, so a kind of site the relinker does
      not handle shows up here as a target that did not move.

   The control (--control, and run every time as well): the relinker's site
   finder is made to drop one kind of site, `then`, and measurement 3 must
   then fail. dvmRelink checks its work by finding the sites again, and
   with the same blind spot on both sides that self-check passes -- which is
   exactly why measurement 3 does not use it.

   What this cannot see: whether an edited script does what its author meant.
   That is the game's to say; the fixes built with it were run in the fork. */

import {readFileSync, existsSync} from 'node:fs';
import vm from 'node:vm';
import {makeSandbox} from './dom_stub.mjs';
import {pageSource} from './page_scripts.mjs';

const args = process.argv.slice(2);
const [htmlPath = 'index.html', dataPath] = args.filter(a => !a.startsWith('--'));
if (!dataPath || !existsSync(dataPath)) {
  console.log(`  (no archive at ${dataPath || '<none given>'}; this check needs one)`);
  process.exit(0);
}
const {sandbox} = makeSandbox();
sandbox.Buffer = Buffer;
const ctx = vm.createContext(sandbox);
new vm.Script(pageSource(htmlPath), {filename: htmlPath}).runInContext(ctx);
const ev = code => vm.runInContext(code, ctx);
sandbox.__a = new Uint8Array(readFileSync(dataPath));

const run = forget => ev(`(() => {
  const arc = openDelverArchive(__a);
  const realSites = dvmOffsetSites;
  if (${JSON.stringify(forget)}) dvmOffsetSites = (b, r) => realSites(b, r).filter(s => s.kind !== ${JSON.stringify(forget)});
  const out = { resources: 0, functions: 0, ops: 0, roundTripBad: [], relinked: 0, moved: 0, relinkBad: [], identityBad: [], headless: 0 };
  const hex = a => Array.from(a, x => x.toString(16).padStart(2, '0')).join('');
  // The text of one op as the listing prints it.
  const lineOf = (op, seg) => {
    const mn = op[2], arg = op[3];
    if (mn === 'local' || mn === 'arg') return mn + ' ' + arg;
    if (mn === 'end') return 'end';
    if (mn === 'data') { const sz = (seg[op[0] + 1] << 8) | seg[op[0] + 2]; return 'data ' + hex(seg.subarray(op[0] + 3, op[0] + 3 + sz)); }
    return arg === '' ? mn : mn + ' ' + arg;
  };
  // Targets and pointers as the listing prints them, for measurement 3.
  const TARGETS = /^(then|branch|call_subroutine|cases|conversation_response|load_near_word|write_near_word)$/;
  const shifted = (text, from, by) => text.replace(/(here:|-> |, |\\( |^(?:branch|call_subroutine|load_near_word|write_near_word) )0x([0-9A-F]{4})\\b/g, (m, pre, h) => {
    const v = parseInt(h, 16); return pre + '0x' + (v >= from ? v + by : v).toString(16).toUpperCase().padStart(4, '0');
  });
  // A data block's bytes, with any four at any alignment that make a pointer
  // into this resource moved -- read off the bytes, not off the block's
  // structure, which is what the relinker reads.
  const shiftedData = (text, resid, from, by) => {
    const h = text.slice(5), d = h.match(/../g).map(x => parseInt(x, 16));
    for (let i = 0; i + 4 <= d.length; i++) {
      if ((d[i] & 0x80) && (((d[i] & 0x7F) << 8) | d[i + 1]) === resid) {
        const v = (d[i + 2] << 8) | d[i + 3];
        if (v >= from) { d[i + 2] = ((v + by) >> 8) & 0xFF; d[i + 3] = (v + by) & 0xFF; }
        i += 3;
      }
    }
    return 'data ' + d.map(x => x.toString(16).padStart(2, '0')).join('');
  };
  try {
    for (let subn = 0; subn < 256; subn++) {
      if (!arc.index[subn] || !arc.index[subn][0]) continue;
      for (let n = 0; n < 256; n++) {
        const resid = (subn + 1) * 0x100 + n;
        let raw = null;
        try { raw = getResourceBytes(arc, resid); } catch (err) { continue; }
        if (!raw || !raw.length) continue;
        const b = smartDecrypt(raw, resid).data;
        let objs = [];
        try { objs = dvmExtents(b, resid); } catch (err) { continue; }
        if (!objs.some(o => o[2] === 'function')) continue;
        out.resources++;
        dvmContextResid = resid;
        const listing = [];
        for (const [st, en, kind] of objs) {
          if (kind !== 'function') continue;
          const seg = b.subarray(st, Math.min(en, b.length));
          if (seg.length < 4) continue;
          let r; try { r = dvmDisassemble(seg, 3); } catch (err) { continue; }
          out.functions++;
          const ops = r.ops;
          for (let i = 0; i < ops.length; i++) {
            const op = ops[i];
            if (op[2] === '??') continue;
            const end = i + 1 < ops.length ? ops[i + 1][0] : seg.length;
            const expected = seg.subarray(op[0], end);
            const text = lineOf(op, seg);
            listing.push({ at: st + op[0], mn: op[2], text });
            out.ops++;
            let actual;
            try {
              const a = dvmAssemble(text, resid);
              actual = a.bytes.slice();
              for (const s of a.sites) { actual[s.at] = (s.value >> 8) & 0xFF; actual[s.at + 1] = s.value & 0xFF; }
            } catch (err) { actual = null; if (out.roundTripBad.length < 12) out.roundTripBad.push(resid.toString(16) + '@' + (st + op[0]).toString(16) + ' ' + text.slice(0, 60) + ': ' + err.message); continue; }
            if (hex(actual) !== hex(expected) && out.roundTripBad.length < 12) out.roundTripBad.push(resid.toString(16) + '@' + (st + op[0]).toString(16) + ' ' + text.slice(0, 60) + ': ' + hex(actual) + ' for ' + hex(expected));
          }
        }
        // 2: a splice of nothing.
        try {
          const same = dvmRelink(b, resid, objs[0][0], 0, new Uint8Array(0)).bytes;
          if (hex(same) !== hex(b)) out.identityBad.push(resid.toString(16));
        } catch (err) { out.identityBad.push(resid.toString(16) + ' ' + err.message); }
        // 3: bytes spliced in at a neutral place, read back from outside.
        // In a resource with a header, four bytes of padding go in front of
        // its first object, where no instruction reads them. A resource that
        // is one function from offset 0 has no such place: padding there
        // would sit inside the function and be read as code. In its place
        // the splice is a branch op to the very next instruction (0x88 and a
        // target, three bytes) after the function's 3-byte subroutine
        // head, which runs on to exactly where the function would have gone
        // without it. The splice is at the first statement, so every target
        // at or past it moves by three. The branch's target is a label, and
        // the relinker writes it. Until 29 November 2026 these resources were
        // counted and left to measurements 1-2 (grimoire/patches-qnj7dn).
        const headless = objs[0][0] === 0;
        if (headless && !(b[0] === 0x81 && objs.length === 1)) { out.relinkBad.push(resid.toString(16) + ' starts at 0 but is not one function with a subroutine head'); continue; }
        const at = headless ? 3 : objs[0][0];
        const insert = headless ? { bytes: Uint8Array.of(0x88, 0, 0), sites: [{ at: 1, size: 2, value: 3, label: true }] } : new Uint8Array(4);
        const by = headless ? 3 : 4;
        // What the listing must read after the splice: every op at or past
        // the splice moved on by the splice's length, its targets moved, and for a headless
        // resource the one new line where the splice went.
        const expected = [];
        for (const o of listing) {
          if (headless && o.at >= at && !expected.some(e => e.added)) expected.push({ at, mn: 'branch', text: 'branch 0x' + (at + by).toString(16).toUpperCase().padStart(4, '0'), added: true });
          const text = o.mn === 'data' ? shiftedData(o.text, resid, at, by) : (TARGETS.test(o.mn) || /here:/.test(o.text)) ? shifted(o.text, at, by) : o.text;
          expected.push({ at: o.at >= at ? o.at + by : o.at, mn: o.mn, text });
        }
        let nb;
        try { const rl = dvmRelink(b, resid, at, 0, insert, { shiftAt: true }); nb = rl.bytes; out.moved += rl.moved; }
        catch (err) { if (!${JSON.stringify(forget)}) out.relinkBad.push(resid.toString(16) + ' relink: ' + err.message); continue; }
        if (headless) out.headless++;
        else out.relinked++;
        const nobjs = dvmExtents(nb, resid);
        const was = objs.map(o => (headless ? o[0] : o[0] + 4) + ':' + o[2]).join(), now = nobjs.map(o => o[0] + ':' + o[2]).join();
        if (was !== now) { out.relinkBad.push(resid.toString(16) + ' objects ' + was.slice(0, 60) + ' became ' + now.slice(0, 60)); continue; }
        const again = [];
        for (const [st, en, kind] of nobjs) {
          if (kind !== 'function') continue;
          const seg = nb.subarray(st, Math.min(en, nb.length));
          if (seg.length < 4) continue;
          let r; try { r = dvmDisassemble(seg, 3); } catch (err) { continue; }
          for (const op of r.ops) if (op[2] !== '??') again.push({ at: st + op[0], mn: op[2], text: lineOf(op, seg) });
        }
        if (again.length !== expected.length) { out.relinkBad.push(resid.toString(16) + ' ' + expected.length + ' ops expected, ' + again.length + ' read back'); continue; }
        for (let i = 0; i < expected.length; i++) {
          const e = expected[i], q = again[i];
          if (q.at !== e.at || q.mn !== e.mn || q.text !== e.text) {
            out.relinkBad.push(resid.toString(16) + '@' + e.at.toString(16) + ' ' + e.text.slice(0, 50) + ' read back as ' + q.text.slice(0, 50) + ' at 0x' + q.at.toString(16));
            break;
          }
        }
      }
    }
  } finally { dvmOffsetSites = realSites; dvmContextResid = null; }
  return out;
})()`);

const r = run(null);
let failures = 0;
const fail = (what, why) => { failures++; console.error(`FAIL ${what}: ${why}`); };
if (r.resources < 800 || r.ops < 50000 || r.relinked < 400) fail('coverage', `${r.resources} resources and ${r.ops} instructions read`);
if (r.roundTripBad.length) fail('round trip', r.roundTripBad.join('\n    '));
if (r.identityBad.length) fail('splice of nothing', r.identityBad.slice(0, 8).join(', '));
if (r.relinkBad.length) fail('relink', r.relinkBad.slice(0, 8).join('\n    '));
if (!r.moved) fail('relink', 'nothing moved, so the shift measured nothing');
// The control: forgetting `then` must be seen from outside.
const c = run('then');
if (!c.relinkBad.length) fail('control', 'the relinker was made to drop every `then` and measurement 3 still passed');
if (!failures) console.log(`script writing: ${r.ops} instructions in ${r.functions} functions of ${r.resources} resources assemble back to their bytes. All ${r.relinked} with a header relink four bytes on and all ${r.headless} that are one function from offset 0 relink with a branch to the next instruction, ${r.moved} offsets moved and read back. The control is caught (${c.relinkBad.length} resources)`);
process.exit(failures ? 1 : 0);
