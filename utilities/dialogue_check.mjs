#!/usr/bin/env node
// Does the conversation extractor read out of the code what the community
// verified in play?
//
//   node utilities/dialogue_check.mjs index.html "$TMPDIR/Cythera Data.data" \
//        [reference/community/guides-site/dialogue/Dialogue]
//
// dvmConversation (js/delv-script.js) claims to turn a dialogue script's
// conversation_response chain into topics, responses and an inheritance
// chain. Two kinds of proof:
//
// STRUCTURAL, always run: the shipped archive must yield conversations for
// at least 100 of the 121 characters and at least 1,000 topics in total;
// Naxos's chain must be exactly House Comana -> Cademia -> Human (the
// community's canonical multiple-inheritance test case, forum t1654); most
// chains must end at the Human archetype 0x801 and the Seldane's at their
// own root 0x80F ("the Seldane have a differently-rooted tree").
//
// AGAINST THE ORACLE, when the collection is present: cytheraguides.com's
// dialogue set was collected IN PLAY, character by character, by
// BreadWorldMercy453, then proofread and verified -- it is independent of
// this repository's decoding in exactly the way delvmod is for the archive
// format, which makes it the one available ground truth for dialogue.
// Two comparisons:
//   * the first line of every character file is "% Name responds to
//   generic A, B and
//     C prompts.%" -- those affiliations must match the call_resource chain
//     our extractor reads out of the character's "*" entry;
//   * for a sample of every character's extracted responses, the collection
//     must contain the same text (normalized: the oracle has markup --
//     <typo,fix> pairs where the game's original is the first variant,
//     @keyword marks, #action# fences -- and we strip everything down to
//     lowercase alphanumerics before comparing).
//
// The oracle directory is gitignored (it is not ours to publish), so a
// checkout without it runs the structural half and states it -- that is a
// pass, not a skip, because the structural half alone still proves the
// extractor against the archive.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { makeSandbox } from './dom_stub.mjs';
import { pageSource } from './page_scripts.mjs';

// The community's collection moved beside the Cythera Guides site's other
// pages on 23 September 2026 (reference/community/guides-site/dialogue); a
// copy of the reference made before that still has it at the old place.
// Until this looked in both, the move left the check running its structural
// half only, reporting ok with "oracle not present".
const [htmlPath = 'index.html', dataPath, oracleArg] = process.argv.slice(2);
const oracleDir = oracleArg || ['reference/community/guides-site/dialogue/Dialogue',
  'reference/community/dialogue/Dialogue'].find(p => existsSync(p)) || 'reference/community/guides-site/dialogue/Dialogue';

let failures = 0;
const fail = (what, why) => { failures++; console.error(`FAIL ${what}: ${why}`); };

const { sandbox } = makeSandbox();
sandbox.Buffer = Buffer;
const ctx = vm.createContext(sandbox);
new vm.Script(pageSource(htmlPath), { filename: htmlPath }).runInContext(ctx);
sandbox.__archive = new Uint8Array(readFileSync(dataPath));
vm.runInContext('parseArchiveBytes(__archive, {name:"Cythera Data"})', ctx);
const ev = code => vm.runInContext(code, ctx);

// ---- extract every conversation --------------------------------------------
const chars = ev(`(() => {
  const out = {};
  for (let n = 1; n < 0x100; n++) {
    const rid = 0x1800 | n;
    let raw; try { raw = getResourceBytes(ARCHIVE, rid); } catch (e) { continue; }
    if (!raw) continue;
    const c = dvmConversation(smartDecrypt(raw, rid).data, rid);
    if (!c) continue;
    const texts = [];
    // Keywords are collected from the whole tree, nested entries included,
    // because the delvmod comparison below is over the set a character has
    // rather than over where they sit in the chain.
    const kws = [];
    const walk = list => { for (const e of list) {
      if (e.kw != null && e.kw !== '') kws.push(String(e.kw));
      for (const t of e.text) texts.push(t.str); walk(e.sub); } };
    walk(c.entries);
    out[n] = { topics: c.entries.length, groups: c.groups, groupsAll: c.groupsAll, texts, kws,
               name: (DVM_SYM.character[String(n)] || '').replace(/_/g, ' ') };
  }
  return out;
})()`);
/* The community's names for the dialogue groups, which is what its
   collection files the groups under. They were the page's labels until
   23 September 2026, when the maintainer had the typed names give way to the
   game's (the files name no group); here they are still necessary to find
   each group's file, so they live here, shown nowhere. */
const groupNames = {
  0x801:'Human', 0x802:'House Attis', 0x803:'House Atussa',
  0x804:'House Comana', 0x805:'House Dodona',
  0x806:'House Nicander', 0x807:'House Strymon', 0x808:'Mage', 0x809:'Land King Hall',
  0x80A:'Odemia', 0x80B:'Catamarca', 0x80C:'Pnyx', 0x80D:'Kosha', 0x80E:'Cademia',
  0x80F:'Seldane', 0x810:'Student', 0x811:'Iron Mine', 0x812:'Bartender',
  0x813:'Tavern rumors', 0x817:'Judge'
};
const charKeywords = Object.fromEntries(
  Object.entries(chars).map(([n, c]) => [n, c.kws || []]));

const withTopics = Object.values(chars).filter(c => c.topics > 0);
const topics = withTopics.reduce((a, c) => a + c.topics, 0);
if (withTopics.length < 100) fail('coverage', `only ${withTopics.length} characters yielded topics`);
if (topics < 1000) fail('coverage', `only ${topics} topics in total`);

const naxos = chars[11];
if (!naxos || JSON.stringify(naxos.groups) !== JSON.stringify([0x804, 0x80E, 0x801]))
  fail('inheritance', 'Naxos chain is ' + JSON.stringify(naxos && naxos.groups) +
       ', expected House Comana -> Cademia -> Human');
const tails = withTopics.map(c => c.groups[c.groups.length - 1]).filter(g => g !== undefined);
if (tails.filter(t => t === 0x801).length < 80)
  fail('inheritance', 'fewer than 80 chains end at the Human archetype');
if (tails.filter(t => t === 0x80F).length < 3)
  fail('inheritance', 'the Seldane chains no longer end at their root');

// ---- against the collection ------------------------------------------------
let oracleNote = 'oracle not present, structural checks only';
if (existsSync(oracleDir)) {
  const files = [];
  (function walk(dir) {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f.endsWith('.txt')) files.push(p);
    }
  })(oracleDir);

  // The oracle's original-game text: <typo,fix> has the game's typo as the
  // first variant; @ marks a keyword; the rest of the markup is punctuation
  // the normalizer removes anyway. The typo pattern is bounded and rejects
  // newlines: the collection contains at least one unpaired '<', and an
  // unbounded match swallowed everything to the next '>' -- kilobytes of
  // corpus, several files away -- which surfaced as responses "missing" from
  // files that plainly contain them.
  const norm = s => s.toLowerCase()
    .replace(/<([^,<>\n]{0,60}),[^<>\n]{0,60}>/g, '$1')
    .replace(/[^a-z0-9]+/g, '');
  const corpus = norm(files.map(p => readFileSync(p, 'utf8')).join('\n'));

  // Response text: a sample from every character, long enough to be a real
  // sentence rather than a stock word. '*' separates alternate responses
  // inside one stored string, and the oracle records the alternates as
  // separate lines -- so split before sampling, or a needle spanning the
  // seam can never match.
  let tried = 0, hit = 0; const misses = [];
  for (const c of Object.values(chars)) {
    const parts = [];
    for (const t of c.texts) for (const p of t.split('*')) if (p.trim()) parts.push(p);
    for (const t of parts.slice(0, 6)) {
      const needle = norm(t).slice(0, 40);
      if (needle.length < 24) continue;
      tried++;
      if (corpus.includes(needle)) hit++;
      else if (misses.length < 5) misses.push(c.name + ': ' + t.slice(0, 50));
    }
  }
  if (tried < 300) fail('text', `only ${tried} response samples were comparable`);
  if (hit / tried < 0.9)
    fail('text', `${hit}/${tried} extracted responses found in the collection. First misses: ` +
         misses.join(' | '));

  // Affiliations: the header comment of each character file, against the
  // call_resource chain. Short names in the oracle, full names in the page.
  const short = { 'Comana': 'House Comana', 'Attis': 'House Attis', 'Dodona': 'House Dodona',
                  'Nicander': 'House Nicander', 'Strymon': 'House Strymon' };
  const byName = {};
  for (const c of Object.values(chars)) if (c.name) byName[c.name] = c;
  let compared = 0, agree = 0; const diffs = [];
  for (const p of files) {
    const head = readFileSync(p, 'utf8').split('\n')[0];
    const m = /^%\s*(.+?) responds to generic (.+?) prompts?\.\s*%/.exec(head);
    if (!m || m[2].includes('.')) continue;   // Demodocus's header is prose, not a list
    const c = byName[m[1]];
    if (!c || !c.topics) continue;
    const expected = m[2].split(/,| and /).map(s => s.trim()).filter(Boolean)
      .map(s => short[s] || s).sort();
    // The oracle's "responds to generic X prompts" covers every generic set
    // the character can reach, catch-all or topic, so compare against
    // groupsAll. Two groups the oracle does not cover are ignored: House
    // Atussa, which has no prompts to observe in play, and the tavern-rumor
    // pool, which the oracle folds into the Bartender prompts.
    const actual = (c.groupsAll || c.groups).map(g => groupNames[g] || ('0x' + g.toString(16)))
      .filter(n => n !== 'House Atussa' && n !== 'Tavern rumors').sort();
    compared++;
    if (JSON.stringify(expected) === JSON.stringify(actual)) agree++;
    else if (diffs.length < 5) diffs.push(`${m[1]}: oracle [${expected}] vs code [${actual}]`);
  }
  // Known divergence, one character, and it is the archive's rather than
  // ours -- corrected 12 September 2026. This used to say the Student-group
  // call sat in code the extractor could not reach. That was wrong: 0x186F is
  // 357 bytes, three objects, all three resolved, with no desync and no
  // reference to 0x810 anywhere in it. The oracle's header lists Protesilaus
  // as answering Student prompts because the game presents him as a student
  // -- his own JOB topic says so, and the Student group has a topic
  // reading "Protesilaus is another student" -- but his chain is Pnyx, Mage,
  // Human, while all nine of his classmates have Student. So he is the one
  // student who cannot answer a student prompt, and the missing link is the
  // scenario's, not the decoder's. 83/84 is the expected score.
  if (compared < 60) fail('affiliations', `only ${compared} characters could be compared`);
  if (agree / Math.max(compared, 1) < 0.85)
    fail('affiliations', `${agree}/${compared} chains match. First differences: ` + diffs.join(' | '));
  oracleNote = `text ${hit}/${tried} found in the collection, affiliations ${agree}/${compared} match`;
}

// ---- AGAINST DELVMOD: a second implementation, not a second source --------
// The community collection is independent DATA; delvmod is an independent
// DECODER. They catch different things. A disagreement with the collection is
// a coverage question -- it once turned out to be ten profanity keywords the
// transcribers left out, which is no fault in the decoder. A disagreement
// with delvmod is a decoding bug in one of the two walks, the reason for
// this section.
//
// delvmod could not decode a conversation on Python 3 at all until delvmod
// ae4b3b1; see utilities/delv_conversation_ref.py, which also explains why
// the characters need ClassContainer rather than Script.
//
// Compared as a keyword multiset per character, sorted: the two sides nest
// and order their entries differently on purpose, so what must match is which
// prompts each character has, not the shape of the tree they hang in.
let delvmodNote = 'delvmod not run';
const delvPath = process.env.DELVMOD ||
  (existsSync('delvmod/delv') ? 'delvmod' : null);
if (delvPath && dataPath) {
  let ref = null;
  try {
    ref = JSON.parse(execFileSync('python3',
      ['utilities/delv_conversation_ref.py', delvPath, dataPath],
      { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString());
  } catch (e) {
    delvmodNote = `delvmod reference did not run (${String(e.message).split('\n')[0]})`;
  }
  if (ref) {
    const pageKeywords = {};
    for (const [n, c] of Object.entries(charKeywords)) pageKeywords[(0x1800 | Number(n)).toString(16).toUpperCase().padStart(4, '0')] = c;
    let both = 0, same = 0; const diffs = [];
    for (const [rid, events] of Object.entries(ref)) {
      const delvmodKeys = events.map(e => e[1]).sort();
      const pageKeys = (pageKeywords[rid] || []).slice().sort();
      if (!pageKeywords[rid]) continue;
      both++;
      if (JSON.stringify(delvmodKeys) === JSON.stringify(pageKeys)) same++;
      else if (diffs.length < 4) {
        const missing = delvmodKeys.filter(k => !pageKeys.includes(k)).slice(0, 4);
        const extra = pageKeys.filter(k => !delvmodKeys.includes(k)).slice(0, 4);
        diffs.push(`${rid}: delvmod-only [${missing}] ours-only [${extra}]`);
      }
    }
    if (both < 100) fail('delvmod', `only ${both} characters could be compared`);
    // Measured 108 of 108 on the shipped archive, so the floor is exact
    // agreement: these are two walks over the same bytes and there is no
    // reason for either to see a keyword the other misses. A single
    // character diverging means one of them has desynced.
    if (same !== both)
      fail('delvmod', `${same}/${both} characters match; ` + diffs.join(' | '));
    delvmodNote = `delvmod matches on ${same}/${both} characters`;
  }
}

// The community's notes beside the cards (convNotesParse, convNotesFor).
// Naxos's file is read as a visitor's pick would be. His BEROSSUS card
// shows the murder's two notes, and his BORUS card, whose block has none,
// shows nothing. The second is the control: a matcher that matched every
// block would give BORUS the murder.
let notesNote = 'community notes not checked (no collection)';
const naxosFile = join(oracleDir, 'Cademia', 'Naxos.txt');
if (existsSync(naxosFile)) {
  sandbox.__naxos = readFileSync(naxosFile, 'latin1');
  const got = JSON.parse(ev(`(() => {
    DERIVED.CONV_NOTES = new Map([['naxos', convNotesParse(__naxos)]]);
    const c = dvmConversation(smartDecrypt(getResourceBytes(ARCHIVE, 0x180B), 0x180B).data, 0x180B);
    const find = w => c.entries.find(e => String(e.kw).split(',').some(k => convKwMatches(k, w)));
    const r = { name: characterName(11), bero: convNotesFor(0x180B, find('berossus').kw), borus: convNotesFor(0x180B, find('borus').kw) };
    DERIVED.CONV_NOTES = null;
    return JSON.stringify(r);
  })()`));
  if (got.bero.join('|') !== 'Before the murder|After the murder| Without Ascertainment| With Ascertainment')
    fail('community notes', `${got.name}'s BEROSSUS notes are ${JSON.stringify(got.bero)}`);
  else if (got.borus.length) fail('community notes', `${got.name}'s BORUS card has notes ${JSON.stringify(got.borus)}`);
  else notesNote = `community notes: ${got.name}'s BEROSSUS card has ${got.bero.length}, BORUS none`;
}
console.log(notesNote);

console.log(`${withTopics.length} characters, ${topics} topics. ${oracleNote}. ${delvmodNote}`);
if (failures) { console.error(`${failures} failure(s)`); process.exit(1); }
console.log('dialogue extraction verified');
