#!/usr/bin/env node
// Are a method's members in its pseudo-code (exeMembers, exeThisClass and
// the member printing in exePseudoLines, js/page-views.js) the program's
// object, named only by what is in the program?
//
//   node utilities/pseudo_members_check.mjs index.html "$TMPDIR/Cythera.data"
//   node utilities/pseudo_members_check.mjs index.html "$TMPDIR/Cythera.data" --controls
//
// WHY. There are no member names in the program (its symbols are the
// routines' mangled names), and the maintainer's word of 29 November 2026
// is that a member is named only by what is in the program: a getter's or
// a
// setter's name, a type from a mangled argument, never a word made up or
// typed into a table. Every other member prints as its offset from `this`
// and links to the routine page's Members part, which shows the sentences
// of the class's notes that cite the offset. Three faults would still read
// well: `this` followed into a register after the code has replaced it, a
// base class learned from a call that is not the base's constructor, and a
// note's sentence about another record's offset ("+4 of prop n's record")
// shown as the object's.
//
// THE ASSERTIONS.
//   lines the output of a few routines is pinned: TRunStart's constructor
//            stores into `word[this + 148]` and tests it; THeapList::Append
//            reads `this->Length()` (the getter THeapList::Length);
//            TApp::HandleIdle sets a register to `(TWindow*) word[this + 48]`;
//            TActiveMonster::CanMove tests `half[this + 8]`; TRunStart's
//            constructor hands `this + 84` to a call and stores into
//            `word[this + (r30 << 2) + 152]` (a saved register that has the
//            object reads as `this`); and three cells link to their member,
//            two of them through an argument whose mangled type is one of
//            the classes (`word[arg2 + 16]` of T7Adapter::DrawRoutine's
//            TApWindow*, `byte[r24 + 2]` of SaveToFile's TSegFile*); and
//            TCachedSegFiles::Flush's `byte[r31 + 2]` links to TSegFile +2,
//            through a register loaded from a member typed TSegFile* (the
//            second walk), as TJournal::CloseRoutine's `word[r3]` does to
//            TJournalList +0 in a block after the load; and TRunStart's
//            `word[this + (r30 << 2) + 152]` links to TRunStart +152, an
//            array of words 4 apart.
//   program  the word at +0 of a THeapList is read by its getter Length;
//            TRunStart's base is TWindow, and TStatusWindow's chain is
//            TDroppableWindow then TWindow; TApp's +48 is a TWindow*; and
//            TStatusWindow's +66, a field of 8-byte records, is listed
//            beside +64, +68 and +70.
//   notes    TActiveMonster's +8 is cited by the class's opening and its +4
//            by some sentence, and every sentence cited for any member
//            cites that offset at least once without "of" something else
//            after it. One sentence of TActiveMonster's cites +4 twice, the
//            halfword at +4 of a prop's record and the type entry stored at
//            the object's +4, and is the object's for the second.
//
// THE CONTROLS, with --controls, each in a fresh page:
//   this null from exeThisClass, so there is no `this` in any method; a
//   failure in lines;
//   base no constructor is read for a base; a failure in program;
//   of     an offset followed by "of" something else is cited anyway; notes
//          must fail;
//   obj no argument is read as an object of its type; a failure in lines;
//   held   a load of a typed member sets no `objm|T` fact, so no register
//          loaded from one is read as an object; a failure in lines;
//   array no indexed access is read as an array member; a failure in
//   lines.
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { pageSource } from './page_scripts.mjs';
import { makeSandbox } from './dom_stub.mjs';

const args = process.argv.slice(2);
const controls = args.includes('--controls');
const [htmlPath = 'index.html', dataPath] = args.filter(a => !a.startsWith('--'));
if (!dataPath || !existsSync(dataPath)) { console.log('  skip  no application data fork at ' + dataPath); process.exit(0); }
const appBytes = new Uint8Array(readFileSync(dataPath));
const source = pageSource(htmlPath);

const CONTROLS = {
  this: { mustFail: 'lines', code: `(() => { exeThisClass = function () { return null; }; })();` },
  base: { mustFail: 'program', patch: src => src.split("if (ctor && ec && ec !== cls").join("if (false && ctor && ec && ec !== cls") },
  of: { mustFail: 'notes', patch: src => src.split("if (m[2] && !m[3]) continue;").join('') },
  obj: { mustFail: 'lines', patch: src => src.split("if (q <= 10 && !start[q] && m && known.has(m[1])) start[q] = 'obj|' + m[1];").join('') },
  held: { mustFail: 'lines', patch: src => src.split("if (t) v = 'objm|' + t;").join('') },
  array: { mustFail: 'lines', code: `(() => { exeIndexedMember = function () { return null; }; })();` },
};

function run(control) {
  const { sandbox } = makeSandbox();
  const ctx = vm.createContext(sandbox);
  const c = control ? CONTROLS[control] : null;
  const src = c && c.patch ? c.patch(source) : source;
  if (c && c.patch && src === source) return { fatal: 'control ' + control + ' changed nothing in the page' };
  new vm.Script(src, { filename: htmlPath }).runInContext(ctx);
  if (c && c.code) vm.runInContext(c.code, ctx);
  ctx.APP_DATA = appBytes;
  const pef = ctx.appPef();
  if (!pef || !pef.routines || !pef.routines.length) return { fatal: 'there are no routines in the application' };
  const bad = { lines: [], program: [], notes: [] };
  const M = ctx.exeMembers();
  if (!M) return { fatal: 'there is nothing from exeMembers' };
  // ---- the lines ----
  const text = name => { const r = ctx.exeRoutineNamed(name); return r ? ctx.exePseudo(r).lines.map(l => l.text).join('\n') : ''; };
  const pins = [
    ['TRunStart::TRunStart()', /^word\[this \+ 148\] = r3$/m, 'stores into word[this + 148]'],
    ['TRunStart::TRunStart()', /if \(word\[this \+ 148\] [!=]= 0\)/, 'tests word[this + 148]'],
    ['THeapList::Append(VAddr)', /this->Length\(\)/, 'reads this->Length()'],
    ['TApp::HandleIdle()', /^r\d+ = \(TWindow\*\) word\[this \+ 48\]$/m, 'sets a register to (TWindow*) word[this + 48]'],
    ['TActiveMonster::CanMove(short&, short&, short&, short&)', /half\[this \+ 8\]/, 'tests half[this + 8]'],
  ];
  pins.push(
    ['TRunStart::TRunStart()', /\(word\[r29\] \+ 2, this \+ 84, 64\)/, 'hands this + 84 to a call'],
    ['TRunStart::TRunStart()', /^word\[this \+ \(r30 << 2\) \+ 152\] = r3$/m, 'stores into word[this + (r30 << 2) + 152]']);
  for (const [name, re, what] of pins) if (!re.test(text(name))) bad.lines.push(name + ' no longer ' + what);
  // A typed argument's cells, recorded for their links (memberRefs).
  const refOf = (name, cell) => { const r = ctx.exeRoutineNamed(name); return r ? ctx.exePseudo(r).lines.memberRefs.get(cell) : undefined; };
  const typedPins = [
    ['T7Adapter::DrawRoutine(TApWindow*)', 'word[arg2 + 16]', 'TApWindow|16'],
    ['TDelverApp::SaveToFile(FSSpec&, TSegFile*, unsigned char)', 'byte[r24 + 2]', 'TSegFile|2'],
    ['TApp::HandleIdle()', 'word[this + 48]', 'TApp|48'],
    ['TCachedSegFiles::Flush()', 'byte[r31 + 2]', 'TSegFile|2'],
    ['TRunStart::TRunStart()', 'word[this + (r30 << 2) + 152]', 'TRunStart|152'],
    // A typed member loaded in one block and read in a later one.
    ['TJournal::CloseRoutine()', 'word[r3]', 'TJournalList|0'],
  ];
  for (const [name, cell, key] of typedPins) { const got = refOf(name, cell); if (got !== key) bad.lines.push(name + '’s ' + cell + ' links to ' + got + ', not ' + key); }
  // ---- what the program gives ----
  const len = M.by.get('THeapList|0');
  if (!len || !len.getter || len.getter.name !== 'Length') bad.program.push('THeapList +0 is not read by its getter Length');
  if (M.base.get('TRunStart') !== 'TWindow') bad.program.push('TRunStart’s base is ' + M.base.get('TRunStart') + ', not TWindow');
  const chain = ctx.exeClassChain('TStatusWindow').join(' < ');
  if (chain !== 'TStatusWindow < TDroppableWindow < TWindow') bad.program.push('TStatusWindow’s chain is ' + chain);
  const win = ctx.exeMemberFor('TApp', 48);
  if (!win || !win.types.has('TWindow*') || win.types.size !== 1) bad.program.push('TApp +48 is not one TWindow*');
  // An array of records: TStatusWindow's +66 is listed with the fields
  // beside it at the same spacing.
  const layout = ctx.exeRoutineNamed('TStatusWindow::LayoutObjects()');
  const rowText = layout ? ctx.exeMembersHTML(layout).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1') : '';
  if (!/\+66 half, an array with elements 8 bytes apart, alongside \+64, \+68 and \+70 at the same spacing/.test(rowText)) bad.program.push('TStatusWindow +66 is not listed beside +64, +68 and +70');
  // ---- the notes ----
  const n8 = ctx.exeMemberNotes('TActiveMonster', 8);
  if (!n8.some(n => n.from === null && n.cls === 'TActiveMonster')) bad.notes.push('TActiveMonster’s opening does not cite +8');
  if (!ctx.exeMemberNotes('TActiveMonster', 4).length) bad.notes.push('nothing cites TActiveMonster +4');
  // Every sentence cited for a member cites its offset at least once
  // without "of" something else after it ("+4 of prop n's record").
  const all = [...M.by.values()];
  let cited = 0, elsewhere = 0;
  for (const x of all) {
    const ns = ctx.exeMemberNotes(x.cls, x.off);
    if (ns.length) cited++;
    for (const n of ns) {
      const hits = [...n.text.matchAll(/`?\+(0x[0-9A-Fa-f]+|\d+)\b`?(\s+of\s+(the object|`this`|this)\b|\s+of\s)?/g)].filter(m => parseInt(m[1]) === x.off);
      if (hits.length && hits.every(m => m[2] && !m[3])) { elsewhere++; if (elsewhere <= 2) bad.notes.push(x.cls + ' +' + x.off + ' is cited by “' + n.text.slice(0, 80) + '”'); }
    }
  }
  if (elsewhere > 2) bad.notes.push(elsewhere + ' sentences in all cite another thing’s offset');
  // ---- the figures ----
  let lines = 0, withThis = 0;
  for (const r of pef.routines) for (const l of ctx.exePseudo(r).lines) { lines++; if (/\bthis\b/.test(l.text)) withThis++; }
  return { bad, stats: { members: all.length, classes: new Set(all.map(x => x.cls)).size, bases: M.base.size, getters: all.filter(x => x.getter).length, setters: all.filter(x => x.setter).length, typed: all.filter(x => x.types.size).length, cited, withThis, lines } };
}

let failures = 0;
if (controls) {
  for (const [name, c] of Object.entries(CONTROLS)) {
    const res = run(name);
    if (res.fatal) { console.log('FAIL ' + res.fatal); failures++; continue; }
    const n = res.bad[c.mustFail].length;
    if (n) console.log(`  ok   control ${name} fails ${c.mustFail}  — ${n} finding(s)`);
    else { console.log(`FAIL control ${name} does not fail ${c.mustFail}`); failures++; }
  }
  console.log(failures ? `FAIL MEMBERS controls: ${failures} passed that should fail` : `MEMBERS controls: all ${Object.keys(CONTROLS).length} fail their assertion`);
  process.exit(failures ? 1 : 0);
}
const res = run(null);
if (res.fatal) { console.log('FAIL ' + res.fatal); process.exit(1); }
for (const [what, list] of Object.entries(res.bad)) {
  if (list.length) { failures++; console.log(`FAIL ${what}: ${list.length} — ${list.slice(0, 4).join('; ')}`); }
  else console.log(`  ok   ${what}`);
}
const s = res.stats;
console.log(failures ? `FAIL — ${failures} assertion(s)` : `MEMBERS ${s.members} members of ${s.classes} classes, ${s.bases} bases, ${s.getters} getters, ${s.setters} setters, ${s.typed} typed, ${s.cited} cited by a note, ${s.withThis} of ${s.lines} lines name this`);
process.exit(failures ? 1 : 0);
