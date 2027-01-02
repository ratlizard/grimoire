// smoke_rules.mjs -- one part of the UI smoke: the rules sheets: mechanics, damage, aim, cures and grants, the to-do and the eggs, the library, loose ends and puzzles, the face, the world tab's marks, zone landscapes, talk, the file figures, cheats and preferences.
// Cut out of viewer_smoke.mjs on 18 September 2026 at a point where another
// file is opened, so it runs from a fresh boot (smoke_boot.mjs) as a
// separate
// process. Run alone with
//   node utilities/viewer_smoke.mjs index.html "$TMPDIR/Cythera Data.data" "" <installers .sit> <saved game> rules
// and with the other parts by naming them; with none named the runner drives
// all six in this process, in order.
import { htmlPath, dataPath, onlyCat, visePath, savePath, html, js, archive, rsrcPath, rsrcFork, missingIds,
         El, REGISTRY, catSel, optionSource, CATEGORY_VALUES, body, documentStub, rafQueue, drainRaf, sandbox,
         ctx, peek, fail, t0, status, A, readFileSync, existsSync, tally, withoutApp, readoptApp, blockTaker } from './smoke_boot.mjs';
const take = blockTaker(import.meta.url);

// Mechanics: two rules out of the scripts, checked on the spot. In the
// balloon
// catalog have to be the lines the trace found by hand, and in the dice
// section the payout in the script.
if (take()) try {
  // The sheet for a visitor with no application, which is the subject of
  // the checks below on the source of its figures.
  const html = withoutApp(() => { ctx.showCategory('MECHANICS'); return (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid')); });
  const dice = ctx.diceGame();
  const mechSecs = (function count(el) { return (el.className === 'mechSec' ? 1 : 0) + (el.children || []).map(count).reduce((a, b) => a + b, 0); })(REGISTRY.get('sheetGrid'));
  const mechFolds = (function count(el) { return ((el.tagName || '').toUpperCase() === 'DETAILS' && el.className === 'mechSec' ? 1 : 0) + (el.children || []).map(count).reduce((a, b) => a + b, 0); })(REGISTRY.get('sheetGrid'));
  // Skills and Spells: each one a card, read off its script.
  ctx.showCategory('SKILLS');
  const skhtml = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  const skills = ctx.skillCatalog();
  const sword = skills.find(x => x.name === 'Sword'), gambling = skills.find(x => x.name === 'Gambling'), attack = skills.find(x => x.name === 'Attack');
  if (!(sword && sword.teachers.some(t => t.character === 4) && sword.weapons.length && /\[aptitude \/ ability\] to use a sword/.test(sword.description))) fail('skills', 'Sword is not a unit. Found ' + JSON.stringify(sword && [sword.description, sword.teachers, sword.weapons.length]));
  else if (!(gambling && gambling.checkedBy.includes(0x812) && gambling.lessons.length >= 2)) fail('skills', 'Gambling is without its test in the dice game, or without lessons. Found ' + JSON.stringify(gambling && [gambling.checkedBy, gambling.lessons]));
  else if (!(attack && /\[aptitude \/ training\]/.test(attack.description))) fail('skills', 'the inline alternative was not read. Found ' + (attack && attack.description));
  else if (!/openCharacter\(4\)/.test(skhtml) || !/Thievery/.test(skhtml) || !/Regroup/.test(skhtml)) fail('skills', 'the Skills sheet is without the teacher chip, Thievery, or the commands');
  else {
    // Since v1.30.0 a card is a <details> with the game's 32x16 icon
    // (subindex 137, icon n for class 0x1A00|n) in its summary where
    // there is one in the file -- for twelve of the skills and every
    // spell -- and a teacher is cited by portrait, not sprite.
    // Counted by `skillCard`, not `mechSec`: since 13 September 2026 the
    // sheet also has the moved "what each skill is asked about" card,
    // which is a bare mechSec, and counting those would make this the number
    // of skills plus one for as long as anything else is ever added here.
    const folds = (function count(el) { return ((el.tagName || '').toUpperCase() === 'DETAILS' && /\bskillCard\b/.test(el.className || '') ? 1 : 0) + (el.children || []).map(count).reduce((a, b) => a + b, 0); })(REGISTRY.get('sheetGrid'));
    const icons = (skhtml.match(/class="skillIcon"/g) || []).length;
    if (folds !== skills.filter(x => x.kind !== 'command').length || icons < 10 || !/relFace/.test(skhtml)) fail('skills', `not folding cards with icons and portraits. Found ${folds} of ${skills.length} fold, ${icons} icons, portrait ${/relFace/.test(skhtml)}`);
    else console.log(`  skills: ${skills.length} in the block, ${skills.filter(x => x.kind !== 'command').length} skills and ${skills.filter(x => x.kind === 'command').length} commands, each a folding card. ${icons} wear the game's icon`);
  }
  ctx.showCategory('SPELLS');
  const sphtml = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  if (!/Fireball/.test(sphtml) || !/25 \+ a random number from 0 to 9/.test(sphtml) || !/burst of flame/.test(sphtml) || !/Level 8/.test(sphtml)) fail('spells', 'the Spells sheet is without Fireball with its damage and description by level');
  else if ((sphtml.match(/class="skillIcon"/g) || []).length < ctx.spellRules().spells.length) fail('spells', 'not every spell wears its icon. Found ' + (sphtml.match(/class="skillIcon"/g) || []).length);
  else console.log('  spells: each a folding card, by level, with its icon, damage and description');
  // GIF: a header, the right size, and a frame per palette when the picture cycles.
  {
    const gif = ctx.encodeGIF(4, 3, [{ indexed: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]), palette: ctx.__peek('PAL_RGB') }], { delayMs: 100, transparentIndex: 0 });
    const head = String.fromCharCode(...gif.slice(0, 6));
    const w = gif[6] | (gif[7] << 8), h = gif[8] | (gif[9] << 8);
    const gif2 = ctx.encodeGIF(2, 2, Array.from({ length: 8 }, (_, f) => ({ indexed: new Uint8Array([0xE0, 0xE1, 0xE2, 0xE3]), palette: ctx.cycledPalette(f) })), { delayMs: 140, transparentIndex: 0 });
    if (head !== 'GIF89a' || w !== 4 || h !== 3 || gif[gif.length - 1] !== 0x3B) fail('gif', 'the GIF header or trailer is wrong. Found ' + head + ' ' + w + 'x' + h);
    else if (!(gif2.length > gif.length && String.fromCharCode(...gif2.slice(0x30D, 0x30D + 3)) === '!\xff\x0b'.replace('\\xff', '\xff'))) fail('gif', 'an eight-frame GIF has no loop block after its global table. Found ' + gif2.length);
    else console.log('  gif: GIF89a, ' + gif.length + ' bytes for a 4x3, and a looping eight-frame one for a cycling picture');
  }
  // Which pictures cycle (pictureCycles). On Mac OS 7.6 the 77 pixels of
  // portrait 0x8861 in 0xF4 and 0xF5 cycled, and nothing did in 0x8860 beside
  // it (23 December 2026), so 0x8860 is the control. With "tile sheets only"
  // the tile sheet moves and the portrait stays still.
  {
    const wasMode = ctx.ANIM_MODE, wasPal = ctx.PALETTE_ANIM, arc = ctx.__peek('ARCHIVE');
    const cycling = (subn, resid) => {
      const { image } = ctx.decodeResource(arc, ctx.getResourceBytes(arc, resid), subn, resid);
      return { pixels: image.reduce((n, p) => n + (p >= 0xE0 && p <= 0xFB ? 1 : 0), 0), moves: ctx.pictureCycles(subn, image) };
    };
    ctx.PALETTE_ANIM = true; ctx.ANIM_MODE = 'all';
    const dryas = cycling(135, 0x8861), still = cycling(135, 0x8860), sheet = cycling(141, 0x8E00);
    ctx.ANIM_MODE = 'tiles';
    const tilesOnly = [cycling(135, 0x8861).moves, cycling(141, 0x8E00).moves];
    ctx.PALETTE_ANIM = false; ctx.ANIM_MODE = 'off';
    const off = cycling(141, 0x8E00).moves;
    ctx.ANIM_MODE = wasMode; ctx.PALETTE_ANIM = wasPal;
    if (dryas.pixels !== 77 || !dryas.moves || still.pixels !== 0 || still.moves || !sheet.moves || tilesOnly[0] || !tilesOnly[1] || off)
      fail('picture cycling', 'the wrong pictures cycle (' + JSON.stringify({ dryas, still, sheet, tilesOnly, off }) + ')');
    else console.log('  picture cycling: 77 pixels of portrait 0x8861, none of 0x8860, and tile sheets alone with "tile sheets only"');
  }
  // The puzzles added on 3 October 2026 (passwordRules, leverRules,
  // teleportMazes). Pinned: five passwords, each a whole word from Selinus
  // that its door's keyword begins, given after twice its number of books
  // and with one placed door; the levers' doors are only classes with an
  // answer to a signal (the control: a Cademia lever's Data1 equals three
  // beds', which
  // must not be listed); and the mazes are the two zones whose kind-1 eggs
  // land in themselves, zone 40 also titled Omen's Test.
  try {
    const pw = ctx.passwordRules(), lv = ctx.leverRules(), mz = ctx.teleportMazes();
    const shownWords = pw ? pw.words.filter(w => w.word) : [];
    const bed = lv && lv.levers.find(l => l.zone === 8 && l.x === 34 && l.y === 84);
    if (shownWords.length !== 5 || shownWords.some(w => !w.word.v.toLowerCase().startsWith(w.key) || w.doors.length !== 1 || !w.gate || w.gate.v !== w.n.v) || !pw.every || pw.every.v !== 2)
      fail('puzzles', 'the passwords are not five words, each with its door and gate. Found ' + JSON.stringify(shownWords.map(w => [w.key, w.word && w.word.v, w.doors.length, w.gate && w.gate.v])));
    else if (!lv || lv.levers.length < 30 || !bed || bed.reach.length !== 1 || bed.reach.some(o => ctx.propDisplayName(o.pt) === 'bed'))
      fail('puzzles', 'the levers are not read, or a bed answers one. Found ' + JSON.stringify(bed && bed.reach));
    else if (mz.map(m => m.zone).join() !== '14,40' || !mz[1].titles.some(t => t.v === "Omen's Test"))
      fail('puzzles', 'the teleporting mazes are not Pnyx and Omen\u2019s Test. Found ' + JSON.stringify(mz.map(m => [m.zone, m.titles.map(t => t.v)])));
    else console.log('  puzzles: 5 passwords with their doors, ' + lv.levers.length + ' levers with no bed among what they open, mazes in ' + mz.map(m => m.zone).join(' and '));
  } catch (e) { fail('puzzles', e); }
  // The ditherizer's frames: a hole with a box inside the picture, and the
  // Seldane ramp. 0x887E's hole kept its braid to ring 9 by a rule of its
  // own until 3 October 2026; it is its family's frame now (Ignae, Omen and
  // Ur-Sylph compared), so the hole is one region and stays inside ring 7.
  // The ramp is the portraits' blues and cyans by lightness: a gray
  // gradient drawn on it must climb, never fall, from one end to the other.
  {
    const fm = ctx.ditherFrameMask(0x88A2);
    const fm2 = ctx.ditherFrameMask(0x887E);
    const tones = ctx.seldaneTones();
    const pal = ctx.__peek('PAL_RGB'), Y = i => 0.3 * pal[i][0] + 0.59 * pal[i][1] + 0.11 * pal[i][2];
    const Wg = 256, grad = new Uint8Array(Wg * 4);
    for (let x = 0; x < Wg; x++) { grad[x * 4] = grad[x * 4 + 1] = grad[x * 4 + 2] = x; grad[x * 4 + 3] = 255; }
    const flat = ctx.ditherToCytheraPalette(grad, Wg, 1, { checker: 0, tones });
    let falls = 0; for (let x = 1; x < Wg; x++) if (Y(flat[x]) < Y(flat[x - 1])) falls++;
    const used = new Set(flat).size;
    if (!(fm.box && fm.box.x0 > 2 && fm.box.y0 > 2 && fm.box.x1 < 62 && fm.box.y1 < 62 && fm.box.x1 - fm.box.x0 > 30)) fail('dither', 'the frame 0x88A2 has no sensible hole. Found ' + JSON.stringify(fm.box));
    else if (!(fm2.box && fm2.box.x0 >= 7 && fm2.box.y0 >= 7 && fm2.box.x1 <= 56 && fm2.box.y1 <= 56 && fm2.hole[32 * 64 + 32])) fail('dither', 'the hole of 0x887E cuts into the braid. Found ' + JSON.stringify(fm2.box));
    else if (!(tones.includes(3) && tones.includes(11) && tones.includes(255) && !tones.includes(0) && tones.length < 30)) fail('dither', 'the Seldane ramp is not the portraits’ blues and cyans with black. Found ' + JSON.stringify(tones));
    else if (falls || used !== tones.length) fail('dither', 'a gray gradient on the Seldane ramp does not climb through every step. Found ' + falls + ' falls, ' + used + ' of ' + tones.length + ' steps');
    else console.log('  dither: frame 0x88A2 has a ' + (fm.box.x1 - fm.box.x0 + 1) + 'x' + (fm.box.y1 - fm.box.y0 + 1) + ' picture, 0x887E has its braid outside ring 7, the Seldane ramp is ' + tones.length + ' steps and a gradient climbs through all of them');
  }
  // The frames the portraits share (sharedPortraitFrames), as the ditherizer
  // offers them: the grape frame is exactly Ariethous's, Dares's and
  // Diomede's, the guards' is all nine, the white field of the fountain and
  // the door is no frame and not offered, nor are the three the list names
  // with a separate rule; and a shared frame's hole is the middle of
  // the picture with the frame, the portrait's pixels, kept around it.
  // Not a box inset from the edge: the grape frame is open at its sides and
  // its hole runs to within a pixel of them.
  {
    const offered = ctx.ditherSharedFrames();
    const has = r => offered.find(f => f.members.includes(r));
    const grapes = has(0x8811), guards = has(0x8806);
    const fm = ctx.ditherFrameMask(0x8811);
    let kept = 0, frameN = 0;
    const own = ctx.decodeResource(ctx.__peek('ARCHIVE'), ctx.getResourceBytes(ctx.__peek('ARCHIVE'), 0x8811), 135, 0x8811).image;
    for (let i = 0; i < 4096; i++) if (!fm.hole[i]) { frameN++; if (fm.frame[i] === own[i]) kept++; }
    if (!grapes || grapes.members.join() !== [0x8811, 0x882C, 0x882D].join()) fail('frames', 'the grape frame is not exactly 0x8811, 0x882C and 0x882D. Found ' + JSON.stringify(grapes && grapes.members));
    else if (!guards || guards.members.length !== 9) fail('frames', 'the guards\u2019 frame is not all nine. Found ' + JSON.stringify(guards && guards.members));
    else if (has(0x88BC) || has(0x88A2) || has(0x88F2)) fail('frames', 'a white field or a frame with a separate rule is offered as a shared frame');
    else if (!has(0x887E)) fail('frames', 'Ur-Sylph\u2019s family frame is not offered');
    else if (!(fm.box && fm.hole[32 * 64 + 32] && fm.box.x1 - fm.box.x0 > 30 && fm.box.y1 - fm.box.y0 > 30 && frameN >= 1500 && kept === frameN)) fail('frames', 'the grape frame\u2019s hole or frame is wrong. Found ' + JSON.stringify(fm.box) + ', ' + kept + ' of ' + frameN);
    // The dark backdrop the guards share inside their border is hole, not
    // frame (trimDarkArt; the maintainer, 28 October 2026, black blots).
    // Without the trim 0x8806's frame has a dark patch reaching the middle
    // square, from 12 to 51 each way; with it, none.
    else if ((() => {
      const g = ctx.sharedPortraitFrames(ctx.__peek('ARCHIVE')).find(f => f.members.includes(0x8806)), P = ctx.__peek('PALETTE');
      let n = 0;
      for (let k = 0; k < 4096; k++) {
        const x = k % 64, y = k >> 6, h = P[g.image[k]];
        if (x >= 12 && x < 52 && y >= 12 && y < 52 && g.frame[k] && parseInt(h.slice(0, 2), 16) + parseInt(h.slice(2, 4), 16) + parseInt(h.slice(4, 6), 16) < 120) n++;
      }
      return n;
    })()) fail('frames', 'the guards\u2019 frame has dark backdrop in the middle of the picture');
    else console.log('  frames: ' + offered.length + ' shared frames offered, the grapes\u2019 of three portraits and the guards\u2019 of nine, without the white field. The grape frame is ' + frameN + ' pixels, its hole ' + (fm.box.x1 - fm.box.x0 + 1) + 'x' + (fm.box.y1 - fm.box.y0 + 1) + ' pixels');
  }
  // A frame of items (itemFramePixels). The axe at the corners lands where
  // Meleager's frame has it, every pixel of the top two. The edges, with an
  // L four wide and three high between plain corners so that nothing
  // overlaps: the L as drawn at the top, the sides the top turned (the
  // whole frame is self-transposing), the bottom the top flipped and the
  // right side the left mirrored.
  {
    const A = ctx.__peek('ARCHIVE'), items = ctx.ditherItemTiles(), axe = items.find(t => t.name === 'axe');
    const mel = ctx.decodeResource(A, ctx.getResourceBytes(A, 0x8821), 135, 0x8821).image;
    const f = axe ? ctx.itemFramePixels(ctx.resolveTileImage(axe.tile), null, 64, 64) : new Uint8Array(4096);
    let top = 0, same = 0;
    for (let i = 0; i < 2048; i++) if (f[i]) { top++; if (f[i] === mel[i]) same++; }
    const tile = () => new Uint8Array(1024);
    const block = tile(), L = tile();
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) block[(10 + y) * 32 + 12 + x] = 5;
    for (const [x, y] of [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [3, 2]]) L[(20 + y) * 32 + 7 + x] = 9;
    const g = ctx.itemFramePixels(block, L, 64, 64), at = (x, y) => g[y * 64 + x];
    let bad = 0;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      if (at(x, y) !== at(y, x)) bad++;
      if (x >= 8 && x < 56 && at(x, y) !== at(x, 63 - y)) bad++;
      if (y >= 8 && y < 56 && at(x, y) !== at(63 - x, y)) bad++;
    }
    const drawn = [at(8, 0), at(8, 1), at(8, 2), at(9, 2), at(11, 2), at(9, 0), at(9, 1)].join();
    if (!axe || top !== 206 || same !== top) fail('item frame', 'the axe corners are not where Meleager\u2019s frame has them. Found ' + same + ' of ' + top + ' pixels');
    else if (drawn !== '9,9,9,9,9,0,0' || bad) fail('item frame', 'the edges are not the item as drawn at the top, turned at the sides and mirrored opposite. Found ' + drawn + ', ' + bad + ' pixels off');
    else console.log('  item frame: ' + items.length + ' items for a frame. The axe corners are Meleager\u2019s to the pixel. An edge is laid as drawn, turned and mirrored');
  }
  // One animation setting drives the three flags.
  {
    const before = ctx.ANIM_MODE;
    ctx.setAnimMode('tiles');
    const a = [ctx.PALETTE_ANIM, ctx.MAP_ANIM, ctx.SPRITE_ANIM];
    ctx.setAnimMode('graphics');
    const b = [ctx.PALETTE_ANIM, ctx.MAP_ANIM, ctx.SPRITE_ANIM];
    ctx.setAnimMode('off');
    const c = [ctx.PALETTE_ANIM, ctx.MAP_ANIM, ctx.SPRITE_ANIM];
    ctx.setAnimMode(before || 'all');
    if (JSON.stringify([a, b, c]) !== '[[true,false,false],[true,false,true],[false,false,false]]') fail('animation', 'the setting does not set the flags as documented. Found ' + JSON.stringify([a, b, c]));
    else console.log('  animation: one setting — tiles, graphics, off — sets the three flags');
  }
  // The font swap: a font from today, made fit for the game, into the fork.
  {
    const fs = await import('node:fs');
    // The deep-link check above re-opened the data fork alone; the swap needs
    // the resource fork, so the archive is opened once more with it.
    if (!peek('window.CYTHERA_RSRC') && rsrcFork) { ctx.parseArchiveBytes(archive, 'Cythera Data (for the font swap)', { via: 'data fork', rsrc: rsrcFork }); readoptApp(); }
    const paths = ['/System/Library/Fonts/Supplemental/Andale Mono.ttf', process.env.TMPDIR + '/Argos_from_fork.ttf'];
    let tried = 0;
    for (const path of paths) {
      let b; try { b = new Uint8Array(fs.readFileSync(path)); } catch (e) { continue; }
      tried++;
      const before = peek('window.CYTHERA_RSRC_RAW').length;
      const r = ctx.swapGameFont(b, path.replace(/^.*\//, ''));
      const fork = peek('window.CYTHERA_RSRC');
      const e = fork.resourcesByType['sfnt'].find(x => x.id === r.from);
      const back = fork.dataOf('sfnt', e);
      // it must read back as a font, and out again for a browser
      const tt = ctx.sfntToTrueType(back);
      // and it must have a Mac Roman subtable, which is the whole point
      const c = (function () { const n = ((back[4] << 8) | back[5]); for (let i = 0; i < n; i++) { const p = 12 + i * 16; if (String.fromCharCode(back[p], back[p + 1], back[p + 2], back[p + 3]) === 'cmap') return back.subarray((back[p + 8] << 24 >>> 0) + (back[p + 9] << 16) + (back[p + 10] << 8) + back[p + 11]); } return null; })();
      const macSub = c && (function () { const n = (c[2] << 8) | c[3]; for (let i = 0; i < n; i++) { const p = 4 + i * 8; if (((c[p] << 8) | c[p + 1]) === 1) return true; } return false; })();
      if (!(r.mapped > 60 && back.length > 1000 && tt.length > 1000 && macSub)) fail('font swap', path + ': ' + JSON.stringify([r.mapped, back.length, tt.length, macSub]));
      else if (peek('window.CYTHERA_RSRC_RAW').length === before && b.length > 30000) fail('font swap', 'the fork did not change size');
      ctx.undoFontSwap();
      if (peek('window.CYTHERA_RSRC_RAW').length !== before) fail('font swap', 'undo did not put the original fork back');
    }
    let rejectionMessage = '';
    try { ctx.trueTypeToSfnt(new Uint8Array([0x4F, 0x54, 0x54, 0x4F, 0, 1, 0, 0, 0, 0, 0, 0])); } catch (e) { rejectionMessage = e.message; }
    if (!peek('window.CYTHERA_RSRC')) fail('font swap', 'no resource fork to swap a font into');
    else if (!/PostScript/.test(rejectionMessage)) fail('font swap', 'an .otf was not rejected with a reason. Found ' + rejectionMessage);
    else if (!tried) console.log('  font swap: no test font on this machine, only the rejection checked');
    else console.log('  font swap: ' + tried + ' font(s) put in the fork and taken back out, each with a Mac Roman map');
  }
  /* The search box's query rules (js/page-search.js), each case a query, a
     text and whether it matches; then the crawl's first forty steps, which
     must leave the panel open. The stub has no text nodes and no gallery
     cells to read, so what a page reads as and the detail pages found are
     checked in Chrome (browser_check.mjs, the search). */
  {
    const m = (q, text) => ctx.searchMatches(ctx.parseSearchQuery(q), ctx.searchFold(text));
    const cases = [['fire damage', 'Damage by fire.', true], ['fire damage', 'fire only', false],
      ['fire OR ice', 'ice', true], ['fire -potion', 'fire potion', false], ['fire NOT potion', 'fire', true],
      ['"take damage"', 'damage take', false], ['"take damage"', 'They take damage.', true],
      ['(fire OR ice) bolt', 'ice bolt', true], ['(fire OR ice) bolt', 'ice', false],
      ["don't", 'I don’t see', true], ['or', 'Fire or ice', true], ['-', 'anything', false]];
    const wrong = cases.filter(([q, t, want]) => m(q, t) !== want).map(([q, t]) => q + ' on ' + t);
    let jobs = [], open = null;
    try {
      const wrap = REGISTRY.get('searchWrap');
      wrap.style.display = 'block';
      const S = ctx.siteSearchState();
      S.standing = ctx.siteStandingView();
      for (let n = 0; n < 40 && S.next < S.jobs.length; n++) ctx.siteSearchStep(S, S.jobs[S.next++]);
      jobs = S.jobs;
      open = wrap.style.display;
      ctx.siteSearchRestore(S);
      wrap.style.display = 'none';
    } catch (e) { fail('search', e); }
    if (wrong.length) fail('search', 'these queries matched wrongly, ' + wrong.join('; '));
    else if (jobs.length < 60) fail('search', 'only ' + jobs.length + ' pages were queued to read');
    else if (open !== 'block') fail('search', 'the search panel closed when a page was read');
    else console.log('  search: ' + cases.length + ' queries match as the rules say, and 40 pages drawn with the panel kept open');
  }
  // A link can be to something that is not in the file, and a GIF needs a
  // frame.
  {
    let threw = null;
    try { ctx.showCharacterDetail(999); } catch (e) { threw = e.message; }
    const shownWords = /Character 999 is not in this file/i.test(REGISTRY.get('sheetGrid').textContent || '');
    let gifRejected = '';
    try { ctx.encodeGIF(2, 2, [], {}); } catch (e) { gifRejected = e.message; }
    if (threw) fail('guards', 'an error for a character that is not in the file. The error was ' + threw);
    else if (!shownWords) fail('guards', 'a character the file does not have showed nothing');
    else if (!/at least one frame/.test(gifRejected)) fail('guards', 'an empty GIF was not rejected. Found ' + gifRejected);
    else console.log('  guards: a link to a character that is not there shows it, and an empty GIF is rejected');
    ctx.showCharacterDetail(2);
  }
  // The engine's light cones, listed and unread until now.
  {
    const fs = await import('node:fs');
    let app = null;
    try { app = ctx.openResourceFork(new Uint8Array(fs.readFileSync(process.env.TMPDIR + '/Cythera.rsrc'))); } catch (e) {}
    const list = app && app.resourcesByType['Lite'];
    if (!list) console.log('  light cones: no application fork on this machine, not checked');
    else {
      const sides = [];
      let drawn = 0;
      for (const e of list) {
        const l = ctx.decodeLite(app.dataOf('Lite', e));
        if (l && l.canvas.width === l.side && l.canvas.height === l.side && l.max === 32 && l.center === 32) { drawn++; sides.push(l.side); }
      }
      if (drawn !== list.length) fail('light cones', drawn + ' of ' + list.length + ' decoded');
      else if (Math.min(...sides) !== 8 || Math.max(...sides) !== 120) fail('light cones', 'the sides are not 8 to 120. Found ' + sides.join(','));
      else console.log('  light cones: all ' + drawn + ' decoded and drawn, sides ' + Math.min(...sides) + ' to ' + Math.max(...sides) + ', brightest 32 at the middle');
    }
  }
  ctx.showCategory('BARKS');
  const bhtml = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  if (!/Hot Kabobs!/.test(bhtml) || !/openCharacter\(2\)/.test(bhtml)) fail('barks', 'the Barks tab is without the lines and their speakers');
  ctx.showCharacterDetail(2);
  const dossier = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  if (!/Says/.test(dossier) || !/Yum/.test(dossier)) fail('barks', 'Alaric’s dossier does not say “Yum”');
  const barks = ctx.buildBarkCatalog();
  const words = new Set(barks.flatMap(b => b.words));
  const requiredWords = ['Yum', 'Spare an obol?', 'Zzzz...', 'More wine!', 'Hot Kabobs!', 'Poisoned!'];
  const missing = requiredWords.filter(w => !words.has(w));
  if (barks.length < 40 || missing.length) fail('mechanics', `${barks.length} balloon sites. Missing ${missing.join(', ') || 'nothing'}`);
  else if (!dice || dice.wins !== 96 || dice.pushes !== 50 || dice.losses !== 70) fail('mechanics', 'the dice enumeration is not 96/50/70. Found ' + JSON.stringify(dice && [dice.wins, dice.pushes, dice.losses]));
  else if (!/pays (?:<button[^>]*>)?2(?:<\/button>)? oboloi/.test(html) || !/216/.test(html)) fail('mechanics', 'the dice section is without the rules');
  // The spells card moved to the Spells sheet on 13 September 2026; sphtml
  // is that sheet, captured above.
  else if (!/resist non-magical weapons \([^<]*lich/.test(sphtml)) fail('mechanics', 'the spells card does not show the monsters immune to non-magical damage')
  else if (!/Prop Records: Type, Aspect, Data1, and Data2/.test(html) || !/Data1 on a melee weapon is its enchantment/.test(html) || !/extremely sharp edge/.test(html) || !/Placed with an enchantment/.test(html) || !/have it as the destination for ChangeZone/.test(html)) fail('mechanics', 'the prop word section is missing or does not say what it read')
  else if (mechSecs < 15) fail('mechanics', `the sections are missing. Found ${mechSecs} sections`);
  // This run is without an application, so without its figures: the clock, the
  // balloon and the enemy table say where they come from and state nothing.
  // The installer section below opens the application and requires them.
  else if (!/to read the program’s numbers here/.test(html) || /jumpToExeAt\(/.test(html) || /4096 is one hour|four seconds|one off every game hour|128×32/.test(html)) fail('mechanics', 'with no application open there is a figure of the program on the sheet, or the source of the figures is missing');
  else if (mechFolds < mechSecs || (html.match(/mechOpenAll\(/g) || []).length < 2) fail('mechanics', `the sections do not fold. Found ${mechFolds} of ${mechSecs} are details, open/close all ${(html.match(/mechOpenAll\(/g) || []).length}`);
  // The dice game's numbers are read off 0x812 with their offsets, v1.31.0:
  // three dice of six, the skill's roll of six, a match paying 2 at 0x0506,
  // the two branch targets at 0x047C and 0x0492 -- read by hand off the
  // plaintext before the reader was written.
  else if (!(dice.faces.join() === '6,6,6' && dice.matchPay === 2 && dice.skillFaces === 6 && !dice.skillAlways && !dice.skillFree && dice.bytes.length === 7 &&
             dice.bytes.some(b => b.at === 0x0506 && b.now === 2) && dice.bytes.some(b => b.at === 0x0492 && b.target && b.next === 0x0494) && dice.bytes.some(b => b.at === 0x047C && b.target && b.next === 0x047E) && dice.bytes.some(b => b.at === 0x045E && b.now === 6)))
    fail('mechanics', 'the dice constants were not read off the script with their offsets. Found ' + JSON.stringify(dice && dice.bytes));
  else if (!/What to edit/.test(html) || !/0x0506/.test(html) || !/a match pays nothing/.test(html) || !/very game with the skill is then a match/.test(html))
    fail('mechanics', 'the dice section does not say what to edit');
  else if (!ctx.gearTable().some(r => r.name === 'axe' && r.damage === 22 && r.skill === 'Axe') || !ctx.gearTable().some(r => r.name === 'spear' && r.reach === 2) || !ctx.gearTable().some(r => r.name === 'bow' && r.ammoClass === 1 && r.reach === 5)) fail('mechanics', 'the gear table is without the axe’s damage and skill, the spear’s reach, or the bow’s ammunition and range');
  else if (!(ctx.combatRules() && ctx.combatRules().d30 && ctx.combatRules().parry && ctx.combatRules().words.length >= 8)) fail('mechanics', 'the combat rules were not read. Found ' + JSON.stringify(ctx.combatRules()));
  /* The weapon-skill term in 0xE87 reads the shield loop's local, which is
     always None after the loop, so it adds nothing (17 September 2026, traced
     through the interpreter). Both terms, the margin's and the damage's, and
     both at a `local` read: a reader that matched the intended `arg Arg02`
     would find none, and with a match for any EAC call the shield loop's
     Shield-skill call would be there as well, for a count of three. */
  else if (!ctx.combatRules().skillOffLoop || ctx.combatRules().skillOffLoop.length !== 2 || ctx.combatRules().skillOffLoop.some(s => s.resid !== 0xE87)) fail('mechanics', 'the resolver reading the weapon skill off the shield loop was not found as two terms. Found ' + JSON.stringify(ctx.combatRules().skillOffLoop));
  // The attack routine (0x3042): every clause the sheet states is a pattern
  // over the listing, so each is required here, and the two throw figures
  // must come off the spear's class rather than a typed table.
  else if (!(function () { const ar = ctx.attackRules(); return ar && ar.squared && ar.lessOne && ar.reach && ar.range && ar.launcher && ar.meleeFirst && ar.beyondAdjacent && ar.flies && ar.lodges && ar.drops && ar.bodyRoll && ar.reflexRoll && ar.scale && ar.scale.sub === 12 && ar.scale.div === 4 && ar.bodyAddVal && ar.bodyAddVal.v === 1 && ar.ammoSpent; })()) fail('mechanics', 'the attack routine was not read. Found ' + JSON.stringify(ctx.attackRules()));
  else if (!/knight’s move/.test(html) || !/hits or meets a parry|hit or a parry/.test(html) || !/<span class="mechFrac"><span>body − (?:<button[^>]*>)?12(?:<\/button>)?<\/span><span>(?:<button[^>]*>)?4(?:<\/button>)?<\/span><\/span>/.test(html) || !/uses up one piece of ammunition per shot/.test(html)) fail('mechanics', 'the attack rules are not on the sheet');
  else if (!ctx.gearTable().some(r => r.name === 'spear' && r.reach === 2 && r.thrownDamage === 10 && r.thrownRange === 4) || !ctx.gearTable().some(r => r.name === 'mystic spear' && r.reach === 1 && r.thrownDamage === 25 && r.thrownRange === 8) || !ctx.gearTable().some(r => r.name === 'sword' && r.thrownDamage === null)) fail('mechanics', 'the throw figures were not read off the spear classes');
  else if (ctx.spellRules().spells.length < 35 || !ctx.spellRules().spells.some(x => /Fireball/.test(x.name) && x.level === 5 && x.cost === 20) || !(ctx.spellRules().rule && ctx.spellRules().rule.failure)) fail('mechanics', 'the spells were not read. Found ' + ctx.spellRules().spells.length);
  else if ((function () { const fx = ctx.spellEffects(); const sp = ctx.spellRules().spells; const by = n => fx.get((sp.find(x => x.name === n) || {}).resid); const fb = by('Fireball'), ds = by('Death Strike'), lh = by('Lesser Healing'), tr = by('Tremor'); return !(fb && fb.damage[0] && fb.damage[0].amount.base === 25 && fb.damage[0].amount.rolls[0][1] === 10 && fb.damage[0].type === 8 && /target square/.test(fb.damage[0].character)) || !(ds && ds.damage[0].amount.base === 200) || !(lh && lh.heals[0] && /health \+ 5 \+ a random number from 1 to 4/.test(lh.heals[0].text)) || !(tr && tr.damage[0].amount.rolls.length === 2 && tr.damage[0].character === 'every enemy'); })()) fail('mechanics', 'the spell effects were misread. Found ' + JSON.stringify([...ctx.spellEffects()].slice(0, 3)))
  else if (!(ctx.sleepRules() && ctx.sleepRules().own === 4 && ctx.sleepRules().half && ctx.sleepRules().quarter && ctx.sleepRules().inns.some(x => x.character === 41 && x.quality === 3) && ctx.sleepRules().inns.length === 3)) fail('mechanics', 'the sleep rule was misread. Found ' + JSON.stringify(ctx.sleepRules()))
  // The room's price for each person, read after the innkeeper's "room".
  // Parium 7, Crito 6 and Apis 5 in the shipped file.
  else if (ctx.sleepRules().inns.map(x => x.character + '=' + x.price).join(' ') !== '40=7 41=6 42=5') fail('mechanics', 'the inns’ room prices were misread (' + ctx.sleepRules().inns.map(x => x.character + '=' + x.price).join(' ') + ')')
  else if (ctx.hungerNotes().falls || ctx.hungerNotes().complains !== 4) fail('mechanics', 'hunger was misread: ' + JSON.stringify(ctx.hungerNotes()));
  else if (!(ctx.skillConsultations().by.get(0xCF) || new Set()).has(0x812)) fail('mechanics', 'Gambling is not listed as tested by the dice game');
  else if (!ctx.karmaRules().writes.some(w => w.set === 55) || JSON.stringify(ctx.karmaRules().byAlignment) !== '[1,4,-10,0]') fail('mechanics', 'karma does not start at 55 or the kill table is not 1,4,-10,0. Found ' + JSON.stringify(ctx.karmaRules().byAlignment));
  else if (!(ctx.experienceRules().rule && ctx.experienceRules().rule.cap && ctx.experienceRules().rule.doubling) || !ctx.experienceRules().awards.some(a => a.amount === 100)) fail('mechanics', 'the experience rule or a 100-point award was not read');
  else if (!ctx.foodRules().potions.some(p => /Antidote/.test(p.name) && p.does.some(d => /clears Poisoned/.test(d))) || !ctx.foodRules().potions.some(p => /Healing/.test(p.name) && p.does.some(d => /health \+10/.test(d)))) fail('mechanics', 'the potions were not read. Found ' + JSON.stringify(ctx.foodRules().potions.map(p => [p.name, p.does])));
  else if (!ctx.foodRules().foods.some(f => f.variants && f.variants.length > 5)) fail('mechanics', 'there is no value per variant for the foodstuff class');
  // v1.43.0: the classes with a read of their aspect, and a food's
  // line.
  // The mushroom steak class indexes a string table by the aspect (three
  // lines), in the flatbread class is one line for every variant, and
  // in no weapon class is there a read of the field at all.
  else if ((function () { const ar = ctx.aspectReaders(); const reads = [...ar.values()].filter(v => v.reads).length; return !(ar.size > 150 && reads >= 20 && reads < 60 && (ar.get(213) || {}).reads && (ar.get(0x1F) || {}).reads && !(ar.get(100) || {}).reads && !(ar.get(94) || {}).reads && ctx.gearTable().every(r => !(ar.get(r.pt) || {}).reads)); })()) fail('mechanics', 'the aspect readers were not counted as expected. Found ' + JSON.stringify([...ctx.aspectReaders()].filter(([, v]) => v.reads).map(([pt]) => pt)));
  else if ((function () { const f = ctx.foodRules().foods.find(f => f.pt === 213), b = ctx.foodRules().foods.find(f => f.pt === 69); return !(f && f.messagePerVariant && f.variants.length === 3 && f.variants[1].name === 'dried jellyfish' && f.variants[1].plus === 8 && f.variants[1].message === 'Yetch!' && f.variants[0].message === 'Not very good' && b && !b.messagePerVariant && b.variants.every(v => v.message === 'Tasty')); })()) fail('mechanics', 'the foods’ lines were not read. Found ' + JSON.stringify(ctx.foodRules().foods.filter(f => f.variants).map(f => [f.pt, f.messagePerVariant, f.variants.map(v => v.message)])));
  else if (!/of 180<\/b> item classes it is in the script too/.test(html) || !/It is not used for weapons or armor/.test(html) || !/0x0464/.test(html) || !/dried jellyfish<\/b> that feeds <button[^>]*jumpToScriptAt[^>]*>\+8<\/button> and says <button[^>]*jumpToScriptAt[^>]*>“Yetch!”<\/button>/.test(html) || !/<button[^>]*>“Not very good”<\/button>/.test(html)) fail('mechanics', 'the classes with a read of their aspect, or the spear and mushroom steak contrast, are missing from the prop record section, or its figures and lines are not links');
  else if (!(ctx.statusRules().applies.get('Sleep') || []).some(a => a.duration === 4096) || !(ctx.statusRules().cures.get('Poisoned') || new Set()).size) fail('mechanics', 'status effects were not read (sleep for 4096, poison cleared)');
  else if (!(ctx.lockRules().rule && ctx.lockRules().rule.formula && ctx.lockRules().requiresSkill) || !ctx.lockRules().classes.some(c => c.name === 'chest' && c.words[0] === 15)) fail('mechanics', 'the lock rule or the chest’s parameter was not read');
  else if (!ctx.shopRules().shops.some(sp => sp.character === 30 && sp.goods.some(g => g.name === 'Sword' && g.price === 45)) || !ctx.shopRules().haggling) fail('mechanics', 'Milcom’s sword at 45 or the haggling roll was not read');
  // The price on the counter, which Mac OS 8.5 and the fork both charged on
  // 23 November 2026. Milcom's markup is 17 in the shipped file, so the
  // Sword listed at 45 costs (45 * 17 + 9) / 10 = 77. A vendor with a
  // markup under 9 would charge 90, and one at the listed price 45, so a
  // reader that drops the markup or the rounding fails here.
  else if ((function () { const sh = ctx.shopRules(), m = sh.shops.find(sp => sp.character === 30), p = sh.price, h = sh.haggle;
    return !(m && m.figure === 17 && ctx.shopCounterPrice(sh, m.figure, 45) === 77 && ctx.shopCounterPrice(sh, 5, 45) === 90 && ctx.shopCounterPrice(sh, null, 45) === null &&
      p && p.under.v === 9 && p.start.v === 20 && p.add.v === 9 && p.div.v === 10 && h && h.roll.v === 10 && h.floor.v === 10 && h.offended.v === 5 &&
      /77 \/ <button[^>]*jumpToScriptAt[^>]*>45<\/button>/.test(html) && /The hero can buy a Sword from Milcom in [^.]*for 77 oboloi\. Haggling brings the price down to 45 oboloi\./.test(html)); })())
    fail('mechanics', 'the counter price was not read, ' + JSON.stringify((() => { const sh = ctx.shopRules(); return [sh.price, sh.haggle, (sh.shops.find(sp => sp.character === 30) || {}).figure]; })()));
  // Four cards corrected on 23 November 2026, each against its script and
  // the overeating run in the fork (nutrition 254 + 4 read 2). Karma moves
  // only on the hero's kills (0xE8D tests CurrentCharacter). Full magic is 0
  // without Mana or a stand-in (0xE83), and a level recomputes it only when
  // it is above 0 (0xE86). The poison trap's grant comes from UseOn, so the
  // worn-items sentence leaves it out. Food has no ceiling and nutrition
  // wraps past 255. Each is a link to its line, so a reader that loses its
  // pattern drops the sentence and fails here.
  else if ((function () { const xr = ctx.experienceRules().rule, km = ctx.karmaRules();
    return !(km.heroOnly && xr && xr.magicZero && xr.magicZero.v === 0 && xr.magicKept &&
      new RegExp('A kill <button[^>]*jumpToScriptAt\\(' + 0xE8D + ',' + km.heroOnly.at + '\\)[^>]*>by the hero</button> changes it').test(html) && /A kill by a companion leaves it unchanged\./.test(html) &&
      /who already has some<\/button>\. A new level never gives a character magic\./.test(html) && /has maximum magic <button[^>]*>0<\/button>, whatever their mind\./.test(html) &&
      /The worn items that give a status are /.test(html) && !/The worn items that give a status are [^.]*poison trap/.test(html) &&
      /with no limit\. The game stores nutrition in one byte\. A total above 255 starts again from 0/.test(html) &&
      /Any other teacher gives only the first lesson/.test(html)); })())
    fail('mechanics', 'the karma, full magic, worn items, food or training sentences are not as corrected on 23 November 2026');
  else if (!ctx.trainingRules().teachers.some(t => t.character === 101 && t.skills.has(0xC5) && t.skills.has(0xC6)) || ctx.trainingRules().points.atStart !== 4 || !ctx.trainingRules().points.perLevel) fail('mechanics', 'Thersites’ axe and mace or the training points were not read. Found ' + JSON.stringify(ctx.trainingRules().points));
  // The figures, and the models under them. Everything below this line was
  // added with the charts on 6 September 2026: a figure that silently draws
  // nothing looks exactly like a figure that is not there, and the sheet is
  // long enough that nobody would notice for a month.
  else if ((html.match(/class="dCell"/g) || []).length !== 36) fail('mechanics', `the dice matrix is not 36 cells. Found ${(html.match(/class="dCell"/g) || []).length}`);
  else if ((html.match(/class="mechFig"/g) || []).length < 12) fail('mechanics', `only ${(html.match(/class="mechFig"/g) || []).length} figures on the sheet`);
  else if (!/preserveAspectRatio="none"/.test(html) || !/<polyline/.test(html)) fail('mechanics', 'no plotted curve reached the sheet');
  // The stacked bar went with the Combat Calculator (17 October 2026).
  else if (!/class="mechBars"/.test(html) || !/class="mechLine"/.test(html)) fail('mechanics', 'a bar group or a number line is missing');
  // The models match the page's enumeration of the same game. Two
  // implementations of the dice payout, so a change to either shows here.
  // The model is handed what diceGame() read; it has no numbers built in.
  else if (Math.round(ctx.mechDiceExact(dice.opts).wins * 216) !== 96 || Math.round(ctx.mechDiceExact(dice.opts).losses * 216) !== 70) fail('mechanics', 'the model does not enumerate 96/70. Found ' + JSON.stringify([ctx.mechDiceExact(dice.opts).wins * 216, ctx.mechDiceExact(dice.opts).losses * 216]));
  else if (Math.abs(ctx.mechDiceExact(dice.opts).mean - dice.fair) > 1e-9 || Math.abs(ctx.mechDiceExact(Object.assign({ gambling: true }, dice.opts)).mean - dice.skilled) > 1e-9) fail('mechanics', `the model and diceGame() differ about the edge: ${ctx.mechDiceExact(dice.opts).mean} vs ${dice.fair}`);
  // The simulator plays the same arithmetic and tallies what it played.
  else if ((function () { ctx.diceSimReset(); ctx.diceSimPlay(500); const t = peek('DICE_SIM').tally; return !(t && t.games === 500 && t.wins + t.pushes + t.losses === 500); })()) fail('mechanics', 'the dice simulator did not play 500 games');
  else if (!/500 games/.test(ctx.diceSimHtml())) fail('mechanics', 'the simulator does not say what it played');
  // The staircase the lock figure exists to show, and which way it rounds:
  // the difficulty term is (data1 + 19) / 20 * 5, so 1 through 20 are one
  // lock and only a difficulty of nothing is free.
  else if ((function () { const lk = ctx.lockRules().rule.lk, c = (r, d) => ctx.mechLockChance(r, d, lk); return !(lk && c(20, 1) === c(20, 20) && c(20, 1) < c(20, 0) && c(20, 21) < c(20, 20)); })()) fail('mechanics', 'the lock chance is not a staircase rounding up in steps of twenty');
  // Body for reflex (0xE88), and the unit field it tests: the top half of
  // the flag word, which the program serves as field 51 by shifting the long
  // right sixteen and the low half as field 50 by clearing it. Each of the
  // top half's four bits is named at a test of it in a script, and only
  // there:
  // 0xE88 and 0xE87 one each, the default ResistDamage two. The count is the
  // shipped file's (the fighter, the guard and most of the people), the
  // hero's unit not among them.
  else if (!(function () { const b = ctx.combatRules().bodyForReflex; return b && b.v === 1 && b.resid === 0xE88; })()) fail('mechanics', 'body for reflex was not read off 0xE88. Found ' + JSON.stringify(ctx.combatRules().bodyForReflex));
  else if (!(function () { const f = ctx.exeMonsterFields().fields, h = n => (f.find(x => x.field === n) || {}).half; return h(50) === 'low' && h(51) === 'high'; })()) fail('mechanics', 'the two halves of the unit flags were not read off GetField');
  // Field 52 reads no byte of the unit record and stores 0 (`li 5, 0`), the
  // one such field; it is named on the records page under the unit table.
  else if (!(function () { const c = ctx.exeMonsterFields().fields.filter(x => x.constant); return c.length === 1 && c[0].field === 52 && c[0].constant.v === 0; })()) fail('mechanics', 'field 52 of a unit is not read as a constant 0 (' + JSON.stringify(ctx.exeMonsterFields().fields.filter(x => x.constant)) + ')');
  else if (!(function () { const t = ctx.monsterTopFlagSites(), r = b => (t.get(b) || {}).resid; return r(1) === 0xE88 && r(2) === 0x3040 && r(4) === 0x3040 && r(8) === 0xE87 && t.size === 4; })()) fail('mechanics', 'the top half of the unit flags is not found tested where it is. Found ' + JSON.stringify([...ctx.monsterTopFlagSites()]));
  else if (ctx.unitsWithTopFlag(1).length !== 21 || !/use their <b>(?:<button[^>]*>)?body(?:<\/button>)?<\/b> instead of their reflex\./.test(html) ||
           !/use their <b>(?:<button[^>]*>)?body(?:<\/button>)?<\/b> instead of their reflex \((?:<button[^>]*>)?21(?:<\/button>)? of the \d+ units but not the hero’s\)/.test((function () { ctx.showCategory('MECHANICS'); return (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid')); })()))
    fail('mechanics', 'the combat section does not say who fights with the body, with the program open, and only then. Found ' + ctx.unitsWithTopFlag(1).length);
  else if (/unidentified/.test(ctx.monsterFlagsHTML(0x00014004)) || !/fights with its body/.test(ctx.monsterFlagsHTML(0x00014004))) fail('mechanics', 'the fighter\'s flags are not all named. Found ' + ctx.monsterFlagsHTML(0x00014004));
  else if (withoutApp(() => ctx.monsterTopFlagSites().size !== 0 || ctx.recordFieldMap(0xF008).length !== 11 || /fights with its body/.test(ctx.monsterFlagsHTML(0x00014004)))) fail('mechanics', 'the top half of the unit flags is named with no program open');
  else if (ctx.recordFieldMap(0xF008).length !== 12 || !ctx.recordFieldMap(0xF008).some(r => r.off === 8 && r.width === 2 && r.field === 51) || !ctx.recordFieldMap(0xF008).some(r => r.off === 10 && r.width === 2 && r.field === 50)) fail('mechanics', 'the unit record does not split the flags into their two fields');
  else console.log(`  mechanics: ${barks.length} balloon sites catalogued, ${words.size} distinct lines. The dice game stated and enumerated. ${(html.match(/class="mechFig"/g) || []).length} figures drawn. ${ctx.gearTable().length} gear classes, ${ctx.skillConsultations().by.size} skills tested, ${ctx.karmaRules().writes.length} karma writes, ${ctx.experienceRules().awards.length} fixed awards, ${ctx.foodRules().potions.length} potions and ${ctx.foodRules().foods.length} foods, ${ctx.statusRules().applies.size} statuses, ${ctx.shopRules().shops.length} shops, ${ctx.trainingRules().teachers.length} teachers, ${ctx.spellRules().spells.length} spells`);
} catch (e) { fail('mechanics', e); }

/* Damage to things, 11 September 2026: every class with a TakeDamage of its
   own read off its script, not the metal door's arithmetic stated as a rule.
   The figures are the shipped file's and each must come with the offset
   it was read at: the ring the link paints is checked to land on the line
   holding that number, and on nothing when the offset is one the listing
   does not reach (the negative control, since a ring painted on the
   first line is enough for a pass without it). */
if (take()) try {
  const dt = ctx.damageTakers();
  const row = pt => dt.rows.find(r => r.pt === pt) || {};
  const md = row(3), sd = row(10), ch = row(141), cf = row(142), cr = row(67), at = row(317);
  const tab = r => (r.types || []).map(t => t.mask.v + (t.op === 'mul' ? '*' : '/') + t.k.v).join(' ');
  ctx.showCategory('MECHANICS');
  const html = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  if (dt.rows.length < 19) fail('damage', `only ${dt.rows.length} classes take damage by a separate rule`);
  else if (tab(md) !== '4*2 1/2 2/4' || md.rule !== 'door' || !md.strength || md.strength.v !== 15) fail('damage', 'the metal door was misread. Found ' + JSON.stringify([tab(md), md.rule, md.strength]));
  else if (!sd.data1Below || sd.data1Below.v !== 128 || sd.strength.v !== 255) fail('damage', 'the stone door’s Data1 guard or strength was misread. Found ' + JSON.stringify([sd.data1Below, sd.strength]));
  else if (ch.rule !== 'chest' || ch.strength.v !== 10 || cf.strength.v !== 8 || cr.rule !== 'data2' || !cr.data2Default || cr.data2Default.v !== 5) fail('damage', 'the chest, coffer or crate was misread. Found ' + JSON.stringify([ch.strength, cf.strength, cr.rule, cr.data2Default]));
  else if (!at.onlyType || at.onlyType.v !== 1026 || !at.xp || at.xpWhileBelow.v !== 10) fail('damage', 'the archery target was misread. Found ' + JSON.stringify([at.onlyType, at.xp, at.xpWhileBelow]));
  else if (!dt.door || dt.door.destroy.factor.v !== 5 || !dt.door.magicOnlyDestroyed || dt.chest.destroy.factor.v !== 3 || dt.door.wear.v !== 2 || dt.door.step.v !== 1) fail('damage', 'the door or chest helper was misread. Found ' + JSON.stringify([dt.door && dt.door.destroy, dt.chest && dt.chest.destroy]));
  else if ([/Damage to Things/, /The door is now bashed open!/, /It is slightly dented, but still intact\./, /a bare hand/].some(re => !re.test(html))) fail('damage', 'the Mechanics section is without the door and chest rules in the file’s words. Missing ' + [/Damage to Things/, /The door is now bashed open!/, /It is slightly dented, but still intact\./, /a bare hand/].filter(re => !re.test(html)).join(' '));
  else if (!new RegExp('jumpToScriptAt\\(' + 0xE49 + ',' + dt.door.destroy.factor.at + '\\)').test(html)) fail('damage', 'the door’s destroying factor is not a link to its line');
  else {
    // Follow the factor's link, as a click would, and read the ring: in the
    // raw listing it is the operand's line, and in the structured one,
    // which a visit opens on since 23 September 2026, the statement holding it.
    const ringOf = () => /<span id="listingHit" class="listingHit">([^\n]*)<\/span>/.exec(REGISTRY.get('textContent').innerHTML || '');
    ctx.jumpToScriptAt(0xE49, dt.door.destroy.factor.at);
    const sring = ringOf();
    ctx.setScriptFold(false);
    ctx.jumpToScriptAt(0xE49, dt.door.destroy.factor.at);
    const ring = ringOf();
    const was = peek('window.LISTING_AT');
    ctx.setScriptFold('structured');
    ctx.jumpToResource(0xE49);
    peek('paintDecodedPane')();
    const cleared = !/listingHit/.test(REGISTRY.get('textContent').innerHTML || '');
    // For an operand byte the ring is on its instruction's line; for an
    // offset before the first object there is none.
    const within = peek('listingLineFor')('function obj_0000(1 args, 0 locals) {\n  0003      byte 0x05\n  0005      end\n}', 0x0004);
    const before = peek('listingLineFor')('\nfunction obj_0010(1 args, 0 locals) {\n  0003      byte 0x05\n}', 0x0004);
    if (!ring || !/byte 0x05/.test(ring[1])) fail('damage', 'following the factor did not ring the line it is on. Found ' + JSON.stringify(ring && ring[1]));
    else if (!sring || !/\* 5\)/.test(sring[1])) fail('damage', 'in the structured listing the factor rings ' + JSON.stringify(sring && sring[1]) + ', not its statement');
    else if (!was || was.resid !== 0xE49) fail('damage', 'the ring was not kept for the jump');
    else if (!cleared) fail('damage', 'after a plain jump to the same script the ring was still there');
    else if (within !== 1 || before !== -1) fail('damage', 'the ring from listingLineFor is on the wrong line. Found ' + JSON.stringify([within, before]));
    else console.log(`  damage: ${dt.rows.length} classes read off their TakeDamage. The door rule (${dt.door.destroy.factor.v} times the strength) and the chest rule (${dt.chest.destroy.factor.v}) stated. The line of a figure has a ring after a click on its link`);
  }
} catch (e) { fail('damage', e); }

/* What a use is aimed at, the ground and the water, 11 September 2026.
   Four readings a Discord conversation asked for, each of which the page
   states from the file: the word a script returns when it needs a target
   (and so which spells need a neighbor), what the swamp and lava do to
   whoever stands on them, what each fountain is, and the roll behind the
   unguent's cure. The trap they share is a pattern that stops matching and
   removes its sentence with it, so the figures are checked against the
   readers and the sentences against the sheet. The unguent is named on
   purpose: its Examine returns 0 from the same shape as a prompt earlier in
   the resource, and taking the first match dropped the whole script. */
if (take()) try {
  const tg = ctx.targetRules(), tn = ctx.terrainRules(), wt = ctx.springRules();
  const cures = ctx.chanceCures(), grants = ctx.grantRules(), bl = ctx.blastRules();
  ctx.showCategory('MECHANICS');
  const html = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  const reach = tg.filter(t => t.word & 0x8000);
  const spells = tg.filter(t => t.kind === 'spell');
  const link = t => new RegExp('jumpToScriptAt\\(' + t.resid + ',' + t.val.at + '\\)');
  const unguent = tg.find(t => t.resid === 0x118A);
  const mineral = wt && wt.kinds.find(k => k.clears.length >= 4);
  const swampChance = tn && tn.swamp && tn.swamp.chance ? tn.swamp.chance.hi.v - tn.swamp.chance.lo.v : null;
  if (tg.length < 40 || !spells.length) fail('aim', `only ${tg.length} scripts with a prompt for a target, ${spells.length} of them spells`);
  else if (!unguent || unguent.word !== 8) fail('aim', 'the unguent’s prompt was not reached. A script with an early return in its Examine is being dropped');
  else if (!reach.length || reach.length === tg.length) fail('aim', 'every target or none has to be a neighbor. Found ' + reach.length + ' of ' + tg.length);
  else if (!link(unguent).test(html) || !link(reach[0]).test(html)) fail('aim', 'a target word is not a link to the line it is on');
  else if (!/What the ‘Use’ Command Can Target/.test(html) || !/within reach/.test(html)) fail('aim', 'the Mechanics sheet is without the targets of a use');
  else if (!tn || !tn.swamp || !tn.lava) fail('ground', 'the ground script was misread. Found ' + JSON.stringify([!!(tn && tn.swamp), !!(tn && tn.lava)]));
  else if (!tn.swamp.flag || tn.swamp.flag.v !== 31 || tn.swamp.flagName !== null || tn.lava.flagName !== 'Lava Proof') fail('ground', 'the flags that protect were misread. Found ' + JSON.stringify([tn.swamp.flagName, tn.lava.flagName]));
  else if (!new RegExp(String(swampChance)).test(html) || !/Ouch! Something bit me!/.test(html) || !/Ouch! That's hot!/.test(html)) fail('ground', 'the sheet is without the swamp and the lava in the file’s words');
  else if (!wt || wt.kinds.length < 8 || !mineral) fail('water', 'the fountain kinds were misread. Found ' + JSON.stringify(wt && wt.kinds.length));
  else if (!wt.gate || !wt.setter || wt.setter.pt !== 0x25) fail('water', 'the state behind the changing water, or what sets it, was misread. Found ' + JSON.stringify([wt.gate && wt.gate.state.v, wt.setter && wt.setter.name]));
  else if (!/Springs and Fountains/.test(html) || !/heavy taste of/.test(html)) fail('water', 'the sheet is without the fountains');
  else if (!cures.length || cures[0].hi.v - cures[0].lo.v < 2) fail('cures', 'no cure with a roll behind it was read');
  else if (!grants.some(g => g.pt === 0x135 && g.flagName === 'Lava Proof') || !grants.some(g => g.clearedBy)) fail('grants', 'the worn statuses were misread. Found ' + JSON.stringify(grants.map(g => g.name + '/' + g.flagName)));
  else if (!bl || !bl.center || !bl.edge || bl.center.v <= bl.edge.v) fail('blast', 'the bomb was misread. Found ' + JSON.stringify(bl && [bl.center, bl.edge, bl.corner]));
  else console.log(`  aim and ground: ${tg.length} scripts with a prompt for a target, ${reach.length} of them for a neighbor. The swamp bites one step in ${swampChance} and lava does ${tn.lava.plus.v} to ${tn.lava.roll.hi.v - 1 + tn.lava.plus.v}. ${wt.kinds.length} kinds of water, ${mineral.clears.length} statuses cleared by the mineral spring. The unguent cures one time in ${cures[0].hi.v - cures[0].lo.v}. The bomb ${bl.center.v}/${bl.edge.v}/${bl.corner.v}`);
} catch (e) { fail('aim', e); }

/* The To Do list and the eggs, 12 September 2026. Two readers whose whole
   point is that the names mislead. delvmod's AddQuest is cbAddToDo: it
   writes a line in the To Do window and sets none of the game's state, so
   it must not be called a quest on the sheet. An egg's aspect is a kind
   the file
   never names, and flags 0x44 is ROOF rather than EGG -- taking the two
   together ringed 298 roofs as triggers until this batch, so a kind above
   ten is the negative control for that returning. What is pinned besides:
   the join to the text array by the index field in each entry rather than by array
   position, the lines that name the informant instead of the errand, and
   the single line composed from a quest value, which is the only way the
   ten counting lines are reached at all. */
if (take()) try {
  const td = ctx.todoRules(), eg = ctx.eggKinds();
  ctx.showCategory('MECHANICS');
  const html = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  const slots = new Set(td.adds.map(a => a.slot.v)), done = new Set(td.dones.map(d => d.slot.v));
  const never = [...slots].filter(s => !done.has(s));
  const mism = td.adds.filter(a => !a.state && a.line.v !== a.slot.v);
  const counted = td.adds.filter(a => a.state);
  const first = td.adds[0];
  const link = first && new RegExp('jumpToScriptAt\\(' + first.resid + ',' + first.slot.at + '\\)');
  const rooms = eg && eg.rooms;
  if (!td.adds.length || !td.dones.length) fail('todo', `${td.adds.length} added lines, ${td.dones.length} struck off`);
  else if (!td.lines || !td.lines.size) fail('todo', 'the lines were not joined to the text array');
  else if (!td.lines.get(first.slot.v)) fail('todo', 'a slot has no line, so the join is by array position rather than by the index field');
  else if (!mism.length) fail('todo', 'no line differs from its slot, so the alternates were missed');
  else if (counted.length !== 1) fail('todo', `${counted.length} lines are composed from a quest value, expected one`);
  else if (!never.length) fail('todo', 'every line is struck off somewhere, so the ones that never are were missed');
  else if (!/The To Do List/.test(html) || !link.test(html)) fail('todo', 'the sheet is without the list and its lines as links to them');
  else if (/adds a quest|completes a quest/.test(html)) fail('todo', 'a To Do line is still called a quest on the sheet');
  else if (!eg) fail('eggs', 'no egg was read off the zone lists');
  else if (eg.kinds.some(k => k.kind > 10)) fail('eggs', 'an egg kind above ten, so roofs are being counted as eggs again');
  else if (!eg.roofs) fail('eggs', 'no roof was seen, so the flags 0x44 half of the census is not being reached');
  else if (!rooms || rooms.named < rooms.total * 0.9) fail('eggs', 'kind 8 is not the rooms. Found ' + JSON.stringify(rooms));
  else if (!/What an Egg Does/.test(html) || !/a room/.test(html)) fail('eggs', 'the sheet does not say what an egg does');
  else console.log(`  to do and eggs, ${td.adds.length} lines added and ${td.dones.length} struck off over ${slots.size} slots, ${mism.length} naming the informant and ${never.length} never struck off. ${eg.kinds.reduce((n, k) => n + k.n, 0)} eggs of ${eg.kinds.length} kinds in ${eg.zones} zones, ${rooms.named} of ${rooms.total} rooms with a separate script, ${eg.roofs} roofs kept out`);
} catch (e) { fail('todo', e); }

/* Which creatures an egg hatches, 13 September 2026. The inspector has named
   them one egg at a time since the reading was new; the sheet read only that
   a kind-0 egg "holds what it hatches as contained records" and never which,
   so the archive's whole hatching census is on it now.

   The join is the thing that can go wrong quietly. In containerContents the
   match is of records whose `container` equals the egg's `index`, and both
   are positions
   within ONE zone's prop list -- with the wrong list there is no match,
   `eg.hatch` comes back empty, the table is omitted altogether and
   the section looks exactly like the old one. There is no error and no gap on screen.
   That is what this pins against, and the figure it is held to is a previous
   reading's, arrived at independently of this code: 327 held records across
   311 of the archive's 312 kind-0 eggs. A count is the control; "the table
   is present" would pass on an empty one. */
if (take()) try {
  const eg = ctx.eggKinds();
  ctx.showCategory('MECHANICS');
  const html = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  const hatch = (eg && eg.hatch) || [];
  const held = hatch.reduce((n, h) => n + h.n, 0);
  const top = hatch[0];
  const name = top ? (ctx.propDisplayName(top.proptype) || '') : '';
  if (!hatch.length) fail('egg creatures', 'no creature joined to any egg. There was no match in containerContents, and the table is silently absent');
  else if (held < 300) fail('egg creatures', held + ' held records across the hatching eggs, where the reading found 327');
  else if (hatch.length < 2) fail('egg creatures', 'every egg hatches the same one thing, which the archive does not');
  else if (!name) fail('egg creatures', 'the commonest hatched creature has no name, prop ' + top.proptype);
  else if (!/What they hatch/.test(html)) fail('egg creatures', 'the section is without the creature table');
  else if (!html.includes(name)) fail('egg creatures', 'the table is without ' + name + ', its commonest creature');
  else console.log(`  egg creatures: ${hatch.length} kinds of creature over ${held} held records, commonest ${name} across ${top.zones.size} zones; ${eg.emptyEggs} egg(s) hold nothing`);
} catch (e) { fail('egg creatures', e); }

/* The library, the loose ends and the puzzles, 12 September 2026. The
   library's "written, never shown" list is the part that can be wrong in a
   way nobody would notice, and it was wrong twice while it counted only
   placed props: three Sapphire volumes are handed over by Itanos, Prusa and
   Unhayt, and the Wine Contract by Apis. So those four are named in the
   check and must NOT be listed -- a reader that drops `sys Create`
   fails here rather than quietly publishing four wrong claims. The puzzle
   half pins what the community independently reverse-engineered: seven
   tables of sixteen, the first of them the identity, and fourteen buttons.

   Two of the puzzle pins are there to catch a specific wrong reading rather
   than a missing feature. Array 5 is the table the board could not reduce to
   a rule and wrote down by playing; it is pinned literally, because array 0
   is the identity under any reading that finds the blob at all, so by the
   identity test a slipped offset is the same as a correct one. And the
   riddles are NUL-terminated strings with no length byte: reading a length at
   the offset yields text that is long, plausible and missing its first
   character, which is how a wrong reader survives a glance. Both the whole
   string and the truncation are pinned. */
if (take()) try {
  const lib = ctx.libraryRules(), le = ctx.looseEnds(), pz = ctx.puzzleRules();
  const walkGrid = () => (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  ctx.showCategory('MECHANICS');
  const html = walkGrid();
  /* The library card moved to the Writings gallery on 13 September 2026, so
     it is read from there rather than off the Mechanics sheet. Loose ends
     below is still on Mechanics, and `html` is a captured string by now, so
     rendering a second gallery here does not disturb it. REGISTRY cannot
     stand in for either: it is one Map for the whole run and never clears,
     so a card it has seen once looks present forever. */
  ctx.showCategory('1');
  const libHtml = walkGrid();
  const unshown = lib ? lib.reduce((a, d) => a.concat(d.unshown.map(e => String(e.str))), []) : [];
  const shownWords = unshown.join(' ~~ ');
  const passages = lib ? lib.reduce((n, d) => n + d.entries.length, 0) : 0;
  const bu = pz && pz.buttons;
  const ri = pz && pz.riddles;
  const tu = pz && pz.tunes;
  const pan = tu && tu.instruments.find(i => i.what === 'panpipes');
  const lyre = tu && tu.instruments.find(i => i.what === 'lyre');
  if (!lib || lib.length < 4) fail('library', 'only ' + (lib ? lib.length : 0) + ' document arrays were wired up');
  else if (passages < 80) fail('library', 'only ' + passages + ' passages read');
  else if (!/Bestiary of Asilops/.test(lib.map(d => d.entries.map(e => e.str).join(' ')).join(' '))) fail('library', 'the bookshelf histories were not read');
  else if (!unshown.length) fail('library', 'nothing is unshown, so the second and third sources are over-counting');
  else if (/Sapphire Book of Mercy|Sapphire Book of Beauty|Sapphire Book of Foundation/.test(shownWords)) fail('library', 'a script-given Sapphire volume is listed as never shown, so sys Create is not being counted');
  else if (/Wine Contract/.test(shownWords)) fail('library', 'the Wine Contract is listed as never shown, but Apis hands it over');
  else if (!/The Game’s Writing/.test(libHtml)) fail('library', 'the Writings gallery is without the library card');
  else if (/The Game’s Writing/.test(html)) fail('library', 'the library card is still on the Mechanics sheet, so the move is half done');
  /* The murder thread's `GetState(3) == 3` was this list's one entry until
     24 September 2026, when dvmDiscover began following call_subroutine:
     Berossus's 0x003A, which sets it, had been read as part of an array. So
     the list is empty, and the positive half is the write in his script
     and the scene around it. */
  else if (le.unreachable.length) fail('loose', 'a comparison is listed as unsatisfiable. Found ' + JSON.stringify(le.unreachable.map(u => [u.state, u.testedValue.v])));
  else if (!((ctx.buildScriptTextIndex().find(e => e.resid === 0x1848) || {}).text || '').match(/sys SetState\n\s+[0-9A-F]{4}\s+byte 0x03\n\s+[0-9A-F]{4}\s+byte 0x03\n/) ||
           !/Stentor claimed to have seen Pelagon/.test((ctx.buildScriptTextIndex().find(e => e.resid === 0x1848) || {}).text || ''))
    fail('loose', 'Berossus\u2019s subroutine 0x003A, with SetState 3, 3, is not in his listing');
  else if (/Loose Ends/.test(html)) fail('loose', 'the Loose Ends section, taken off the sheet on 2 November 2026, is back');
  /* Three kinds added 17 September 2026, each a bug the community or the
     workbench had on record and each read off its line. The flag pins include
     a control: flags 254 and 255 are set only by queueing task 165,
     so a reader that stopped counting tasks would show them as tested and
     never set, beside flag 2, which nothing sets at all. */
  else if (!le.exactStrikes.some(x => x.slot.v === 18 && x.n.v === 5)) fail('loose', 'the Books of Wisdom line, struck off only when the count is exactly five, was not found');
  else if (!le.flagReadNeverWritten.includes(2)) fail('loose', 'quest flag 2, which Timon tests and nothing sets, was not found');
  else if (le.flagReadNeverWritten.some(k => k === 254 || k === 255)) fail('loose', 'flags 254 and 255 read as never set, so the writes through task 165 are not being counted');
  /* In the three "use a thing" task scripts the method is sent to the raw
     argument past an unused cast. Exactly those three: the reader is kept to
     the task range, and over every script Awaken and two default methods
     are there too, where the argument already is a prop. The join to
     Lock Picking is what ties the row to Aethon. */
  else if (!ctx.sleepRules() || !ctx.sleepRules().magicGuard || !ctx.sleepRules().magicCap) fail('loose', 'the sleep helper reading full health for magic, in its guard and its cap, was not found');
  /* Character flags tested and never set: exactly the five the reading of
     17 September 2026 found. Two controls ride along. Ascalon's flag 5 is
     set only through the helper 0xC85 he calls, so a reader that lost the
     helper join would include it; and Sabinate's flag 4 must be listed, since a
     reader that could not follow task 167 through Crito's and Dares's
     customer arrays would make bit 4 wild and hide it. */
  else if (le.charFlagNeverSet.map(f => f.character + ':' + f.bit).join() !== '1:0,3:1,55:0,74:3,120:4') fail('loose', 'the character flags tested and never set are not the five expected. Found ' + JSON.stringify(le.charFlagNeverSet.map(f => f.character + ':' + f.bit)));
  else if (le.dataCaseNoThing.map(d => d.pt + ':' + d.v.v + ':' + d.state).join() !== '298:2:13') fail('loose', 'the kesh vial of Data1 2, which sets quest value 13 for Sacas and which no placed thing has, was not the one finding. Found ' + JSON.stringify(le.dataCaseNoThing.map(d => d.pt + ':' + d.v.v + ':' + d.state)));
  else if (le.spacedKeywords.map(k => k.list).sort().join('|') !== 'crol, corr|fish, tlep|form, shap|inn, apis|inn, crit|inn, pari|name, eury') fail('loose', 'the seven keyword lists with a space after a comma were not found as seven. Found ' + JSON.stringify(le.spacedKeywords.map(k => k.list)));
  else if (le.valueForFlag.map(v => v.resid.toString(16) + ':' + v.k).join() !== '1838:4') fail('loose', 'Eteocles testing quest value 4 where his other tests use flag 4 was not the one finding (Philinus and Ascalon test value 3 legitimately). Found ' + JSON.stringify(le.valueForFlag.map(v => v.resid.toString(16) + ':' + v.k)));
  else if (le.shadowed.map(a => a.resid.toString(16) + ':' + a.list).sort().join('|') !== '805:pari|80e:brya') fail('loose', 'the shadowed answers are not the Paris and Bryaxis ones (a later answer with a keyword not seen before must not be listed). Found ' + JSON.stringify(le.shadowed.map(a => a.resid.toString(16) + ':' + a.list)));
  else if (le.localOnlyFalse.map(l => l.resid.toString(16)).join() !== '1844') fail('loose', 'Thoas\'s farewell local, only ever set false, was not the one finding. Found ' + JSON.stringify(le.localOnlyFalse.map(l => l.resid.toString(16))));
  else if (le.selfAlive.map(a => a.character).join() !== '4') fail('loose', 'Hadrian testing whether Hadrian is alive, where Hector is meant, was not the one finding. Found ' + JSON.stringify(le.selfAlive.map(a => a.character)));
  else if (ctx.spriteRepeats().map(r => r.pt + ':' + r.aName + '/' + r.bName + ':' + r.pixels).join('|') !== '35:west standing/west sitting:1') fail('loose', 'the repeated sprite frames are not the fool\'s west standing alone (the fire spirit\'s sheet is four frames, and the two after it are a banner\'s). Found ' + JSON.stringify(ctx.spriteRepeats().map(r => r.pt + ':' + r.aName + '/' + r.bName + ':' + r.pixels)));
  /* The schedules read quest values: Meleager's and Demodocus's segments at
     the Bridge test quest value 9, set in the Bridge's zone script, so it
     is neither written-and-never-read nor the only reader a script. */
  else if (le.writtenNeverRead.length || ![...(le.reads.get(9) || new Map()).values()].some(x => x.resid === 0xF00B)) fail('loose', 'quest value 9 was not found read by the schedules, or a value is still written and never read. Found ' + JSON.stringify(le.writtenNeverRead));
  /* The fourth batch. The staff's light has a separate control in the same
     reader: the torch, the lamp and the candle say they have gone out and
     land on tiles of light 0, so a reader that looked at the wrong tile would
     turn one of them up. */
  else if (!ctx.goesDarkStillLit().some(d => d.pt === 0x157 && d.light > 0) || ctx.goesDarkStillLit().filter(d => d.light > 0).length !== 1 || ctx.goesDarkStillLit().filter(d => d.light === 0).length < 3) fail('loose', 'the spent staff that still lights was not the one light found staying on, beside the torch, lamp and candle going dark. Found ' + JSON.stringify(ctx.goesDarkStillLit().map(d => [d.pt, d.light])));
  else if (ctx.scheduleCollisions().map(c => c.a + '+' + c.b + '@' + c.from).join() !== '12+31@12,12+31@17') fail('loose', 'Darius and Sardis sharing a square in the Green Goat were not the one schedule collision. Found ' + JSON.stringify(ctx.scheduleCollisions()));
  else if (ctx.nameNeverKept().map(n => n.character).sort((a, b) => a - b).join() !== '46,87') fail('loose', 'Diomede and Paris, whose names are never kept, were not the two found (Pheres and Palaestra set theirs by number). Found ' + JSON.stringify(ctx.nameNeverKept().map(n => n.character)));
  else if (ctx.askedOfNobody().map(a => a.character + ':' + a.items.length).join() !== '97:15') fail('loose', 'Aethon\'s fifteen unheard Ask About answers were not the one finding. Found ' + JSON.stringify(ctx.askedOfNobody().map(a => a.character + ':' + a.items.length)));
  else if (ctx.tileReadWithSeenBit().map(t => t.resid.toString(16)).join() !== '1091') fail('loose', 'the fishing pole, the one script with a read of the map and no mask for the seen bit, was not found alone. Found ' + JSON.stringify(ctx.tileReadWithSeenBit()));
  else if (ctx.wrongCarryFlags().map(w => w.resid.toString(16)).sort().join() !== '1a28,3042') fail('loose', 'Fetch and the attack routine putting things into a character with flags 9 were not the two found (the shop\'s 24 must not be). Found ' + JSON.stringify(ctx.wrongCarryFlags()));
  /* Awaken opens a conversation and assigns no speaker. With the
     TalkParticipant test taken out the reader finds thirteen sites, so the
     one it finds is the test's doing. */
  else if (ctx.speechWithNoSpeaker().map(c => c.resid.toString(16) + ':' + c.talk).join() !== '1a13:true') fail('loose', 'the conversation with no speaker was not Awaken alone. Found ' + JSON.stringify(ctx.speechWithNoSpeaker()));
  /* Lines replaced before they can be read: the board's Crito, Borus,
     Niobe (two), Ake and bartender lines, and the rest the same walk finds. */
  else if (ctx.linesReplacedAtOnce().map(r => r.resid.toString(16) + '@' + r.at.toString(16)).sort().join() !== '1820@60e,1828@252,1829@375,1829@440,1829@463,182a@13f,182a@190,182a@f5,1857@52,1859@55,1859@9b,1867@251,1878@181,812@12,812@383') fail('loose', 'the lines replaced immediately are not the fifteen known. Found ' + JSON.stringify(ctx.linesReplacedAtOnce().map(r => r.resid.toString(16) + '@' + r.at.toString(16))));
  /* The run-on answers. The reader's first form linked the chain through the
     object's start as well as the jump target, which is already a resource
     offset, and so walked no character's chain; the wishing fountain's four
     wishes, which the board lists among the lines that flash past, came in
     only after that fix. Magpie's "baho" and "jhia" (0x1803) are not
     listed. With no further keyword matched, their chain jumps to his
     prompt, so nothing follows them. */
  else if (ctx.answersThatRunOn().map(r => r.resid.toString(16) + '/' + r.list).sort().join('|') !== '1036/3,thre|1036/coff|1036/pony|1036/tequ|1811/n|1824/n|184e/n|807/atus|808/hist') fail('loose', 'the answers without a return are not the fountain\'s four wishes, Atussa\'s, the mages\' history, and Ennomus\'s, Antenor\'s and Pheres\'s second "n" (no other yes-or-no answer, not Neoptolemus\'s "demo", and not Magpie\'s "baho" or "jhia", may be listed), the reader found ' + JSON.stringify(ctx.answersThatRunOn().map(r => r.resid.toString(16) + '/' + r.list)));
  else if (ctx.leaveNeverLeaves().map(l => l.character).join() !== '97') fail('loose', 'Aethon, who agrees to leave and stays, was not the one companion found. Found ' + JSON.stringify(ctx.leaveNeverLeaves().map(l => l.character)));
  /* Characters answered about by their own group: without the test that the
     group's answer has their name, Paris (told about Parium) comes in too. */
  else if (ctx.selfToldByGroup().map(t => t.character).join() !== '30,39,50,60,62,79,88,120') fail('loose', 'the characters whose group answers their own name are not Milcom, Eioneus, Philinus, Propontis, Halos, Charax, Helen and Sabinate. Found ' + JSON.stringify(ctx.selfToldByGroup().map(t => t.character)));
  /* The trap searches. Each looks for four types; the spike traps and the
     one of 0x163 lie loose, and with the placement tests taken out they come
     in as well. */
  else if (ctx.containedUnseen().map(u => u.resid.toString(16) + ':' + u.pt.toString(16)).join() !== '1a04:160,1a04:161,1af2:160,1af2:161,1af3:160,1af3:161') fail('loose', 'the searches without contained things are not the three trap skills on poison and blast traps. Found ' + JSON.stringify(ctx.containedUnseen().map(u => u.resid.toString(16) + ':' + u.pt.toString(16))));
  else if (ctx.refusalOnEveryCheck().map(r => r.pt.toString(16) + ':' + r.message.trim()).join() !== "d2:You can't stuff the carcass!") fail('loose', 'the only printed container answer is not the carcass\'s. Found ' + JSON.stringify(ctx.refusalOnEveryCheck()));
  else if (ctx.highlightsUnanswered().map(h => h.resid.toString(16) + '@' + h.at.toString(16) + ':' + h.word + ':' + h.character.length).sort().join() !== '1802@171a:join:1,1820@36c:Hebe:1,1866@ef:Vineyard:1,186d@126e:hear:1,801@424:Magisterium:66,813@19:join:7') fail('loose', 'the highlighted words nobody answers are not the six known. Found ' + JSON.stringify(ctx.highlightsUnanswered().map(h => h.resid.toString(16) + '@' + h.at.toString(16) + ':' + h.word + ':' + h.character.length)));
  else if (ctx.stateNoSaveKeeps().map(w => w.resource.toString(16) + ':' + w.offset.toString(16) + ':' + w.writers.map(x => x.resid.toString(16)).join('/')).join() !== '500:10:1801') fail('loose', 'the word written before there is a player file is not the hero\'s gender alone (the inn room, written in play, is saved). Found ' + JSON.stringify(ctx.stateNoSaveKeeps().map(w => [w.resource, w.offset, w.writers.length, w.readers.length])));
  else if (ctx.deletedAcrossZoneChange().map(d => d.pt.toString(16) + ':' + d.skill.toString(16) + ':' + d.zones.join('/')).join() !== '4b:1a00:3') fail('loose', 'the scroll deleting after Directed Nexus has moved the party is not the one found (' + JSON.stringify(ctx.deletedAcrossZoneChange()) + ')');
  else if (!/killing a townsperson raises karma by/.test(html)) fail('karma', 'the karma section does not say what killing an alignment-0 townsperson does, off the character table');
  // Alaric and Magpie are of a good kind, by the unit records. By byte 25 of
  // the character's record they are 0, which was the card's mistake until
  // 2 January 2027.
  else if (!/>Alaric<\/[a-z]+> and <[^>]*>Magpie<\/[a-z]+> are of a kind (that is|with alignment)/.test(html)) fail('karma', 'Alaric and Magpie are not the two characters of a good kind in the karma section');
  else if (le.unusedCast.map(u => u.task).sort((a, b) => a - b).join() !== '78,79,80') fail('loose', 'the use, use-on and use-at tasks were not found as exactly three. Found ' + JSON.stringify(le.unusedCast.map(u => u.task)));
  else if (!le.unusedCast.find(u => u.task === 79).queuedBy.some(s => s.resid === 0x1AD5)) fail('loose', 'task 79 is not joined to Lock Picking, which queues it for Aethon');
  else if (!bu || !bu.arrays || bu.arrays.length !== 7) fail('puzzles', 'the button tables were misread. Found ' + JSON.stringify(bu && bu.arrays && bu.arrays.length));
  else if (!bu.arrays.every(a => a.length === 16)) fail('puzzles', 'a button table is not sixteen entries');
  else if (!bu.arrays[0].every((v, i) => v === i)) fail('puzzles', 'the first table is not the identity, so the blob is being read at the wrong offset');
  else if (bu.buttons.length !== 14) fail('puzzles', bu.buttons.length + ' buttons, expected the fourteen in Maayti');
  // Array 5 is the one the board could not reduce to a rule, and Wizard and
  // Pallas Athene wrote it down from playing the game rather than from the
  // file: [0,9,6,15,6,15,0,6,9,0,15,9,15,6,9,0]. It is the only independent
  // check this reader has, so it is pinned literally. The identity test above
  // cannot show it: array 0 is the identity in any reading that finds the
  // blob at all, whereas array 5 is wrong the moment the offset slips.
  else if (!bu.arrays[5] || bu.arrays[5].join(',') !== '0,9,6,15,6,15,0,6,9,0,15,9,15,6,9,0')
    fail('puzzles', 'array 5 is not the one the community recorded. Found ' + JSON.stringify(bu.arrays[5]));
  // The panel a button drives is its record index plus the low nibble,
  // not its position in the filtered list. The two match only if the buttons
  // start at record 0 with nothing between them; these are records 82 to 157
  // with the panels and doors interleaved, so the old arithmetic named panels
  // that do not exist. Every button must resolve to a real Strange Device.
  else if (bu.buttons.some(b => !b.a.rec || !b.b.rec || b.a.rec.proptype !== 0x106 || b.b.rec.proptype !== 0x106))
    fail('puzzles', 'the panel for a button is missing or is not prop type 0x106');
  else if (!bu.rooms || bu.rooms.length !== 5) fail('puzzles', 'the pattern rooms did not come out five. Found ' + JSON.stringify(bu.rooms && bu.rooms.length));
  else if (!bu.rooms.every(r => r.panels.length === 2 && r.doorRec)) fail('puzzles', 'a room is not two panels and a door');
  else if (!ri || ri.text.length !== 5 || ri.answers.length !== 5) fail('puzzles', 'the riddles did not come out five with five answers');
  // The riddles are NUL-terminated strings reached through drefs, with no
  // length byte anywhere. Reading one at the offset gives " am always
  // hungry," -- the byte there is 'I', 73, which passes for a length, so the
  // text comes out long and almost right with its first character eaten.
  // That is the shape of mistake that once had this project claiming a
  // hundred dialogues held unrendered text, so both halves are pinned.
  else if (!/^I am always hungry,/.test(ri.text[0]) || !/red\.$/.test(ri.text[0]))
    fail('puzzles', 'the first riddle is not whole. Found ' + JSON.stringify(ri.text[0]));
  else if (/^ am always/.test(ri.text[0])) fail('puzzles', 'the riddle lost its first character, so the length-byte reading is back');
  else if (ri.answers[0] !== 'fire' || !/,/.test(ri.answers[1]))
    fail('puzzles', 'the answers are not being read off the opcodes. Found ' + JSON.stringify(ri.answers));
  else if (!ri.buttons.every(b => b.door)) fail('puzzles', 'there is no door for a riddle button');
  else if (!/Puzzles/.test(html)) fail('puzzles', 'the sheet is without the puzzles');
  else if (!/The riddles/.test(html)) fail('puzzles', 'the sheet is without the riddles');
  /* The tunes, 12 September 2026. All three locks encode an order as a
     base-16 number and compare it against one constant, so the pins are the
     two things that can slip: the constants, and the note-to-letter mapping.

     The mapping is derived, not stated by the file: a note is the letter that
     far along the alphabet. It is pinned by its result, because the panpipes'
     0xF79C3 must spell the PHJMD the board wrote down by playing and the
     lyre's 0xFC6 must spell PMG. A mapping off by one spells QIKNE and QNH,
     so this cannot pass by accident.

     The two sets of panpipes are the control on the note lists: they differ
     by one note (H against G), and only the one Philinus hands over can play
     the tune. If the two lists are the same the blobs are being read from
     the wrong offset and the distinction is invented. */
  else if (!tu || !tu.bells) fail('puzzles', 'the bells were not read');
  else if (!tu.bells.base || tu.bells.base.v !== 16) fail('puzzles', 'the bell register is not base sixteen. Found ' + JSON.stringify(tu.bells.base));
  else if (tu.bells.bells.length !== 4 || tu.bells.bells.map(b => b.number).join(',') !== '1,2,3,4')
    fail('puzzles', 'the bells are not numbered one to four ascending west to east. Found ' + JSON.stringify(tu.bells.bells));
  else if (tu.bells.orders.map(o => o.rings.join(',')).join(' | ') !== '3,2,4,1 | 1,2,4,3')
    fail('puzzles', 'the ringing orders are not the two recorded. Found ' + JSON.stringify(tu.bells.orders.map(o => o.rings.join(','))));
  else if (!pan || !lyre) fail('puzzles', 'an instrument was not read');
  else if (pan.spelled !== 'PHJMD' || lyre.spelled !== 'PMG')
    fail('puzzles', 'the tunes do not spell what the board recorded. Found ' + JSON.stringify([pan.spelled, lyre.spelled]));
  else if (!pan.gate || pan.gate.v !== 1) fail('puzzles', 'the panpipes Data1 gate is not being read. Found ' + JSON.stringify(pan.gate));
  else if (pan.lists.length !== 2 || pan.lists[0].spelled === pan.lists[1].spelled)
    fail('puzzles', 'the two sets of pipes are not being distinguished. Found ' + JSON.stringify(pan.lists.map(l => l.spelled)));
  else if (!pan.given.some(c => /Philinus/.test(c.name || '') && c.data1 && c.data1.v === 1))
    fail('puzzles', 'Philinus is not found handing over a panpipes with Data1 one. Found ' + JSON.stringify(pan.given));
  else if (typeof pan.tune.at !== 'number' || typeof lyre.tune.at !== 'number')
    fail('puzzles', 'a tune is not read off a line of its script, so it cannot be linked');
  else if (!/The music locks/.test(html) || !/The bells/.test(html)) fail('puzzles', 'the sheet is without the tunes');
  /* What a signal reaches is read out of the APPLICATION, and no application
     is open this early: signalRules() returns null here, so pinning its
     figures in this block would skip every assertion and pass for the wrong
     reason. They are pinned in the installer section instead, where the
     application has been adopted. Only the heading is checked here, because
     the card emits it in both states. */
  else if (!/What a signal reaches/.test(html)) fail('puzzles', 'the sheet is without the reach of a signal');
  else console.log(`  library and puzzles: ${passages} passages in ${lib.length} arrays, ${unshown.length} shown by nothing and ${lib.reduce((n, d) => n + d.dangling.length, 0)} pointing at nothing. ${le.unreachable.length} test nothing can satisfy. ${bu.buttons.length} buttons through ${bu.arrays.length} tables of ${bu.arrays[0].length}, driving ${bu.rooms.length} rooms of two panels and a door. ${ri.text.length} riddles taking ${ri.answers.join(', ')}`);
} catch (e) { fail('library', e); }

/* The strange device (thinkADotRules, 24 September 2026). Its reading is
   pinned, and each press sequence the reader worked out is played back
   here through the tables it read: a sequence that does not end on its
   pattern means the rule or the search is wrong, whichever made it. */
if (take()) try {
  const td = ctx.thinkADotRules();
  const replay = (ps) => { let st = td.start.slice(); for (const c of ps) { for (let p = c, n = 0; p !== null && p !== undefined && n < 16; n++) { st[p] ^= 1; p = st[p] ? td.lit.v[p] : td.dark.v[p]; } } return st.join(''); };
  ctx.showCategory('MECHANICS');
  const mh = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  if (!td) fail('strange device', 'the device was not read');
  else if (td.start.join('') !== '01011010' || td.lit.v.join() !== '5,3,4,5,6,,,' || td.dark.v.join() !== '3,4,7,6,7,,,')
    fail('strange device', 'the start or the tables were misread. Found ' + JSON.stringify([td.start, td.lit.v, td.dark.v]));
  else if (td.patterns.map(p => p.signal).join() !== '132,133,134' || !td.patterns.every(p => p.doors.length === 1))
    fail('strange device', 'the patterns, their signals or their doors were misread. Found ' + JSON.stringify(td.patterns.map(p => [p.v.join(''), p.signal, p.doors.length])));
  else if (!td.patterns.every(p => p.presses && replay(p.presses) === p.v.join('')))
    fail('strange device', 'a press sequence does not end on its pattern');
  else if (!/Every dot dark sends signal 133 \. It opens the stone door in Caves/.test(mh))
    fail('strange device', 'the Mechanics sheet is without it. Found ' + (/Eight dots[^]{0,300}/.exec(mh) || [''])[0]);
  else console.log('  strange device: start ' + td.start.join('') + ', three patterns, each a door and a shortest sequence that plays back true (' + td.patterns.map(p => p.presses.length).join(', ') + ' presses)');
} catch (e) { fail('strange device', e); }

/* The face, 12 September 2026. The page was once set in Cythera's
   typeface from the first paint, served out of res/, whether or not the
   reader had opened a copy of the game. It is Chicago Kare until a file is
   open now, the file's face after that, and either can be chosen.

   Pinned here: the default with no file, that with an open file the game's
   face is the one in use, that every stack ends in a system sans (Chicago
   Kare
   has ASCII and most of Mac Roman but not the crumb's angle quote, the
   middot, the en dash or several button icons, and those must fall through
   to what stood beside Chicago on a Mac rather than to a serif), and that
   no stack includes the bundled Argos any more.

   canvasFace is checked against this stub on purpose: its getComputedStyle
   returns an object with no getPropertyValue, which is what an old browser
   does too, and a canvas label is drawn from a paint loop, so an unguarded
   read there brings the whole map down rather than one label. */
if (take()) try {
  const stacks = peek('FACE_STACKS');
  const was = ctx.GAME_FONT;
  ctx.GAME_FONT = null;
  const bare = ctx.faceChoice();
  ctx.GAME_FONT = 'sfnt 7289';
  const withFile = ctx.faceChoice();
  ctx.GAME_FONT = was;
  const cf = ctx.canvasFace(14);
  const all = stacks ? Object.keys(stacks).map(k => stacks[k]) : [];
  if (!stacks || !stacks.game || !stacks.chicago || !stacks.system)
    fail('face', 'the stacks are missing. Found ' + JSON.stringify(stacks && Object.keys(stacks)));
  else if (!/ChicagoKare/.test(stacks.chicago)) fail('face', 'Chicago is not the face before a file. Found ' + stacks.chicago);
  else if (!/^'ArgosGame'/.test(stacks.game)) fail('face', 'the game stack does not lead with the file’s face. Found ' + stacks.game);
  else if (/\bArgos\b/.test(stacks.chicago + ' ' + stacks.system))
    fail('face', 'the bundled Argos is back in a stack that should not have it');
  else if (!all.every(s => /sans-serif$/.test(s))) fail('face', 'a stack does not end in a system sans. Found ' + JSON.stringify(all));
  else if (bare !== 'chicago') fail('face', 'with no file the face is ' + bare + ', not Chicago');
  else if (withFile !== 'game') fail('face', 'with a file open the face is ' + withFile + ', not the game’s');
  else if (!/^14px /.test(cf) || !/ChicagoKare/.test(cf))
    fail('face', 'canvasFace fell over where there is no getPropertyValue in getComputedStyle. Found ' + JSON.stringify(cf));
  else console.log(`  face: ${bare} with no file and ${withFile} with one, ${all.length} stacks each ending in a system sans, canvas ${JSON.stringify(cf.slice(0, 28))}`);
} catch (e) { fail('face', e); }

/* The World tab's three fixes, 12 September 2026, all reported from a phone.

   The one worth a real check is the judder. A node past the 448 pixel
   threshold once requested a full map render every node, every frame, and
   ZONE_CACHE_KEEP is two on iOS: three big towns at an intermediate zoom
   evicted each other and re-rendered continuously. Since 25 September 2026
   a zone is never rendered in one piece on the tab at all: a paint at rest
   starts
   a render a slice at a time (atlasRenderStep), and a paint with a finger
   down starts nothing. So: clear the cache, paint with a finger down and
   require no render and no job; paint at rest and require no render in one
   piece but a job started; then run the frames and require the zone cached.

   renderMapUncached is what is counted, because a cache hit calls
   mapRenderFor too and only the miss is expensive. The control is the job
   at rest: without it the wrappers could be intercepting nothing. */
if (take()) try {
  ctx.showCategory('WORLD');
  const av = peek('atlasView');
  const cache = peek('zoneMapCache');
  const real = ctx.renderMapUncached;
  let renders = 0;
  ctx.renderMapUncached = function () { renders++; return real.apply(this, arguments); };
  const vp = REGISTRY.get('atlasViewport');
  const vw = (vp && vp.clientWidth) || 390, vh = (vp && vp.clientHeight) || 700;
  // An intermediate zoom: big enough that nodes pass the render threshold.
  const place = () => { av.Z = 12; av.x = vw / 2 - 163.5 * 12; av.y = vh / 2 - 20.5 * 12; };
  drainRaf(); ctx.ATLAS_RENDER_JOB = null;
  cache.clear(); renders = 0; av.touching = true; place(); ctx.paintAtlas();
  const moving = renders + (ctx.ATLAS_RENDER_JOB ? 1 : 0);
  cache.clear(); renders = 0; av.touching = false; place(); ctx.paintAtlas();
  const job = ctx.ATLAS_RENDER_JOB, onePiece = renders;
  for (let i = 0; i < 400 && ctx.ATLAS_RENDER_JOB; i++) drainRaf();
  const atRest = job && cache.has(job.resid) ? 1 : 0;
  if (onePiece) fail('world tab', onePiece + ' renders of a map in one piece at rest. After a paint there should be a render a slice at a time instead');
  av.touching = false;
  ctx.renderMapUncached = real;

  /* The dashed rings are one path per node, not one stroke each. Measured
     12 September 2026, after a report that the tab was still jerky at mid
     zoom: one frame was 786 canvas operations and 781 of them were in
     atlasPaintMouths, because every visible egg did save, setLineDash,
     beginPath, arc, stroke, restore. A dashed stroke is among the slowest
     things a canvas does, so a pan issued over a hundred of them a frame.

     The assertion is a ratio rather than a number, so it is valid for any
     archive: many rings, few strokes. The control is that rings are drawn
     at all -- after a pass that drew nothing every ratio here is
     satisfied, for a clean check forever with nothing measured. */
  const acv = ctx.ensureAtlasCanvas && ctx.ensureAtlasCanvas();
  const a2 = acv && acv.getContext && acv.getContext('2d');
  let arcs = 0, strokes = 0, dashes = 0, rects = 0;
  if (a2) {
    const rArc = a2.arc, rStroke = a2.stroke, rDash = a2.setLineDash, rRect = a2.rect;
    a2.arc = function () { arcs++; return rArc.apply(this, arguments); };
    a2.stroke = function () { strokes++; return rStroke.apply(this, arguments); };
    a2.setLineDash = function () { dashes++; return rDash.apply(this, arguments); };
    a2.rect = function () { rects++; return rRect.apply(this, arguments); };
    // Over the eggs, not over the corner in the render check. This viewport
    // is 300x300, so at 12 px a square it sees about 25 squares of a 256
    // square map, and (163.5,20.5) has almost nothing near it: the first
    // version of this counted six rings, all of them mouths, and failed its
    // own control. (159,220) is the densest point on the world map at this
    // zoom, worth thirteen rings.
    av.Z = 12; av.x = vw / 2 - 159 * 12; av.y = vh / 2 - 220 * 12; av.touching = false;
    ctx.paintAtlas();
    a2.arc = rArc; a2.stroke = rStroke; a2.setLineDash = rDash; a2.rect = rRect;
  }


  // The hover card: for a finger near the top of the map the card has to be
  // just below it, not at the foot of the viewport (where it was in an
  // older version).
  const el = { style: {}, offsetWidth: 150, offsetHeight: 40 };
  const fakeVp = { clientWidth: 390, clientHeight: 700 };
  ctx.placeHoverCard(el, fakeVp, 100, 30, true);
  const topNearFinger = parseInt(el.style.top, 10);
  ctx.placeHoverCard(el, fakeVp, 100, 400, true);
  const topAbove = parseInt(el.style.top, 10);

  /* An egg shows what it names, and in the inspector it links to it: the
     creatures it hatches, the sound it plays, the room it is. The hover
     cards are pointer-events:none, so a link drawn in one could never be
     clicked and the plain form is what they get. Both are pinned, because
     escaping the linked form would silently print markup at a reader and
     forgetting to escape the plain one is an injection of the file's
     text into the page. */
  const hatchLink = ctx.atlasEggAt({ resid: 0x8001 }, 137, 9, true);
  const hatch = ctx.atlasEggAt({ resid: 0x8001 }, 137, 9);
  const room = ctx.atlasEggAt({ resid: 0x8001 }, 187, 76);
  /* Three bits of a hatching egg, as TActiveMonster::HatchEgg reads them
     (eggDetail's header has the reading). The unicorn's egg at 138,176
     has 0x01 with a chance of 1 in 100, and 0x01 makes it certain once
     it has hatched; the seedpod egg at 148,210 has 0x04 and contains a
     thing, whose count 0x04 preserves; and Odemia's night guard at 10,14
     has 0x04 too, but a guard is a creature and the bit is not read for
     one, so its card must say nothing about it. The sea monster's eight tentacles are
     one record's count, which hatches whole. */
  /* How near: TViewer::SetStage collects an egg only within 15 squares of the
     party's square on both axes (exeEggReach). With the application open
     the card gives the 15 and links it to the instruction; without it the
     card reads "near" and states no figure. Each half fails by itself if
     the reader stops finding the number or starts inventing one. */
  const hatchBare = withoutApp(() => ctx.atlasEggAt({ resid: 0x8001 }, 137, 9));
  if (!/when the party comes within 15 squares of it unless/.test(hatch))
    fail('world tab', 'the hatching egg does not give the reach read off SetStage. Found ' + JSON.stringify(hatch));
  else if (!/within <button[^>]*jumpToExeAt\(\d+\)[^>]*>15<\/button> squares/.test(hatchLink))
    fail('world tab', 'the inspector form of an egg does not link its reach to the instruction. Found ' + JSON.stringify(hatchLink));
  else if (!/when the party comes near it unless/.test(hatchBare) || /\d+ squares/.test(hatchBare))
    fail('world tab', 'with no application open there is a reach for the hatching egg, or no "near". Found ' + JSON.stringify(hatchBare));
  /* A kind-4 egg runs a sub-zone's Enter and loads no map. The egg by the
     Ur-Sylph entrance at 21,13 in 0x8009 has the argument 0x102 and is the
     Cave, which this card once called Odemia (0x8102 is Odemia's prop list);
     the one at 88,91 has 0x100 and is Underground City. */
  const caveEgg = ctx.atlasEggAt({ resid: 0x8009 }, 21, 13);
  const undergroundEgg = ctx.atlasEggAt({ resid: 0x8009 }, 88, 91);
  if (!/sets the area to Cave\b/.test(caveEgg) || /Odemia/.test(caveEgg))
    fail('world tab', 'the card for the egg at 21,13 in zone 9 reads ' + JSON.stringify(caveEgg));
  else if (!/sets the area to Underground City\b/.test(undergroundEgg))
    fail('world tab', 'the card for the egg at 88,91 in zone 9 reads ' + JSON.stringify(undergroundEgg));
  /* Kind 7: the argument counts the records after the egg and Data1 and
     Data2 are the condition. The egg at 56,92 in zone 9 has 1, 2 and 65 (the
     hole at 56,93 comes into view with quest flag 65); the one at 18,12 in
     zone 27 has an argument of 0, which ends the handler before it walks
     anything. */
  const holeEgg = ctx.atlasEggAt({ resid: 0x8009 }, 56, 92);
  const idleEgg = ctx.atlasEggAt({ resid: 0x801B }, 18, 12);
  if (!/brings the one thing after it into view if quest flag 65 is on/.test(holeEgg))
    fail('world tab', 'the card for the egg at 56,92 in zone 9 reads ' + JSON.stringify(holeEgg));
  else if (!/does nothing/.test(idleEgg))
    fail('world tab', 'the card for the egg at 18,12 in zone 27 reads ' + JSON.stringify(idleEgg));
  const unicorn = ctx.atlasEggAt({ resid: 0x8001 }, 138, 176);
  const seedpod = ctx.atlasEggAt({ resid: 0x8001 }, 148, 210);
  const nightGuard = ctx.atlasEggAt({ resid: 0x8002 }, 10, 14);
  if (!/on 1 visit in 100[^\n]*on every visit once it has hatched/.test(unicorn))
    fail('world tab', 'the unicorn egg does not say that bit 0x01 makes it certain once hatched. Found ' + JSON.stringify(unicorn));
  else if (!/without running out/.test(seedpod))
    fail('world tab', 'a thing egg with bit 0x04 does not show that its count is preserved. Found ' + JSON.stringify(seedpod));
  else if (!/hatches guard/.test(nightGuard) || /running out/.test(nightGuard))
    fail('world tab', 'a creature egg with bit 0x04 shows what the bit does for things only. Found ' + JSON.stringify(nightGuard));
  else if (!/tentacle ×8/.test(hatch))
    fail('world tab', 'the sea monster egg is without the tentacles\' count. Found ' + JSON.stringify(hatch));
  // Kind 3 is an ambient sound, not "nothing": every one of the hundred
  // with sound 6 stands on water, and 0x9106 is named Waves / Seashore
  // Loop in the file. 151,13 is one of them.
  const surf = ctx.atlasEggAt({ resid: 0x8001 }, 151, 13);
  // Room 800, the way into the Tree of Life: egg (125,139) sized 3 by 5, so
  // x 124..126 and y 137..141. One square inside, the trigger itself, and one
  // outside the left edge as the control.
  const inRoom800 = ctx.atlasEggAt({ resid: 0x8001 }, 124, 137);
  const onRoom800 = ctx.atlasEggAt({ resid: 0x8001 }, 125, 139);
  const outRoom800 = ctx.atlasEggAt({ resid: 0x8001 }, 123, 137);

  if (atRest === 0) fail('world tab', 'a paint at rest did not start a render a slice at a time, or it never finished. Found ' + JSON.stringify(job && { resid: job.resid }));
  else if (moving !== 0) fail('world tab', 'a paint with a finger down rendered or started a render, so the judder guard is off');
  else if (!(topNearFinger > 30 && topNearFinger < 200)) fail('world tab', 'a card by a finger near the top landed at ' + topNearFinger + ', not below the finger');
  else if (!(topAbove < 400)) fail('world tab', 'a card with room above it went below the finger, top ' + topAbove);
  else if (!/hatches sea monster and tentacle/.test(hatch)) fail('world tab', 'the hatching egg does not say what comes out. Found ' + JSON.stringify(hatch));
  else if (!/every visit|visits? in 100/.test(hatch)) fail('world tab', 'the hatching egg does not say how likely. Found ' + JSON.stringify(hatch));
  else if (!/when the party comes (within \d+ squares of it|near it) unless walls cut it off from the party/.test(hatch)) fail('world tab', 'the hatching egg does not say what sets it off. Found ' + JSON.stringify(hatch));
  else if (!/a room, room \d+/.test(room)) fail('world tab', 'the room egg stopped reading as a room. Found ' + JSON.stringify(room));
  else if (!/an ambient sound, [^\n]*sound 6/i.test(surf)) fail('world tab', 'a kind-3 egg is not naming its ambient sound. Found ' + JSON.stringify(surf));
  // A room is a rectangle, not the egg's square. Room 800 is the way into the
  // Tree of Life: its script 0x1E20 is one instruction, sys ChangeZone through
  // zoneport 146, and the egg at (125,139) sized 3 by 5 covers x 124..126,
  // y 137..141 of the world. Every one of those squares is in the room.
  // All of them except the trigger read as nothing before 12 September
  // 2026.
  // The control is the square outside: (123,137) is one west of the left edge
  // and must stay empty, or the rectangle is being computed too wide and
  // every room on the map is overstated.
  else if (!/a room, room 800/.test(inRoom800)) fail('world tab', 'a square inside room 800 does not read as the room. Found ' + JSON.stringify(inRoom800));
  else if (!/a room, room 800/.test(onRoom800)) fail('world tab', 'room 800 stopped reading on its trigger square. Found ' + JSON.stringify(onRoom800));
  else if (outRoom800 !== '') fail('world tab', 'a square outside room 800 reads as inside it. Found ' + JSON.stringify(outRoom800));
  // The invariant, not a population: however many rings a node draws, the dash
  // is set once and they are stroked together. A threshold on the ring count
  // would only encode this viewport's size, which is what the first version of
  // this pin got wrong.
  else if (!/showItemDetail\(/.test(hatchLink) || !/<button/.test(hatchLink))
    fail('world tab', 'the inspector form of an egg does not link what it hatches. Found ' + JSON.stringify(hatchLink));
  else if (/<button|<span/.test(hatch))
    fail('world tab', 'the hover form of an egg has markup, which that card cannot click and should not print. Found ' + JSON.stringify(hatch));
  // Rooms are drawn on the zone view now, not on the world: a kind-8 egg
  // covers a rectangle, and a score of them tiling a town is clutter at the
  // world map's scale. rect() is the call they used, and the
  // rings are arcs, so a rectangle on this path means they came back.
  else if (a2 && rects > 0) fail('world tab', rects + ' rectangles drawn on the world map, so the room outlines are back on the atlas');
  else if (a2 && arcs < 1) fail('world tab', 'no rings drawn at the densest point of the world, so this measured nothing');
  else if (a2 && dashes > 1) fail('world tab', dashes + ' calls of setLineDash over ' + arcs + ' rings, so the dash is being set per egg again');
  /* Bounded, not merely fewer. `strokes < arcs` passed on the eggs alone --
     they contribute many arcs and one stroke -- which masked two dozen mouth
     rings each stroking for itself, and that was the tab still being jerky at
     mid zoom on 13 September 2026. Both passes batch per node now, so the
     strokes on this frame are a handful whatever is in the archive, while the
     rings are many. A ratio would drift back; a bound stays fixed. */
  else if (a2 && arcs > 2 && strokes > 8) fail('world tab', strokes + ' strokes for ' + arcs + ' rings: a ring pass is stroking one at a time again');
  else console.log(`  world tab: ${moving} renders while moving and ${atRest} at rest. Card at ${topNearFinger} by a finger at 30. ${arcs} rings in ${strokes} strokes and ${dashes} dashes, ${rects} rectangles. ${JSON.stringify(hatch.replace(/^[^:]*: /, ''))}`);
} catch (e) { fail('world tab', e); }

/* Rooms on the zone view, 12 September 2026. A kind-8 egg covers a rectangle,
   and those were drawn on the World tab when the reading was new. The
   maintainer asked for them here instead: the world is a picture of an island
   and a score of outlines tiling a town is clutter at that scale, while one
   zone fills the screen and the outline means something.

   It is a mark like the others, off until asked for. The check is that it
   draws nothing until it is turned on and something afterwards, on a map
   that has rooms -- Land King Hall has 23. Without the "before" half this
   would pass on a mark that drew unconditionally. */
if (take()) try {
  const marks = peek('MAP_MARKS');
  const before = { ...marks };
  if (marks.rooms !== false) fail('rooms mark', 'the rooms mark is on by default. Found ' + JSON.stringify(marks));
  else {
    // '127' is the maps' subindex, the same one as in the other map
    // sections in this file. 'ZONES' is the tab's name on screen, not a
    // category key, and it is rejected in showCategory. With it the map
    // never opened, and there were no rooms in this check on a map with
    // twenty-three.
    ctx.showCategory('127');
    ctx.openResource(0x8003); drainRaf();            // Land King Hall, 23 rooms
    const layer = () => ctx.document.getElementById('markLayer');
    let drew = 0;
    const mc = layer();
    const c2 = mc && mc.getContext && mc.getContext('2d');
    const real = c2 && c2.rect;
    if (c2 && real) c2.rect = function () { drew++; return real.apply(this, arguments); };
    ctx.drawMapMarks();
    const off = drew;
    ctx.toggleMapMarks('rooms', true);
    const on = drew - off;
    ctx.toggleMapMarks('rooms', false);
    if (c2 && real) c2.rect = real;
    Object.assign(marks, before);
    const rooms = ((ctx.CUR_MAP || {}).allProps || []).filter(r => r.flags === 0x42 && r.aspect === 8).length;
    if (!rooms) fail('rooms mark', 'there are no rooms on the map in this check, so it proves nothing');
    else if (off !== 0) fail('rooms mark', off + ' rectangles drawn with the mark off');
    else if (on < 1) fail('rooms mark', 'the mark drew nothing with ' + rooms + ' rooms on the map');
    else console.log(`  rooms mark: ${rooms} rooms on Land King Hall, ${off} rectangles off and ${on} on`);
  }
} catch (e) { fail('rooms mark', e); }

/* The Path mark: one character's day as a line, 13 September 2026, asked for
   as "the path of someone over time of day according to their schedule".

   Counted the way the rooms mark is, by wrapping a canvas primitive and
   comparing off against on. The path draws one arc per post and the routes
   between posts as a single stroked polyline, so arcs are the countable
   thing and the line does not inflate the count.

   Three guards, because each of them is a way this could pass while broken.
   The mark must be off by default. The map opened must actually post
   somebody, or "it drew something" proves nothing. And opening the map must
   have chosen that somebody by itself: MAP_MARKS persists across maps, so a
   picker left naming a character from another zone would draw a day that
   is not for the map under it. */
if (take()) try {
  const marks = peek('MAP_MARKS');
  const before = { ...marks };
  if (marks.path !== false) fail('path mark', 'the path mark is on by default. Found ' + JSON.stringify(marks));
  else {
    ctx.showCategory('127');
    ctx.openResource(0x8003); drainRaf();            // Land King Hall
    const character = ctx.MAP_PATH_CHARACTER;
    const cm = ctx.CUR_MAP || {};
    // The day on the path is the one from a new game
    // (scheduleDay), not every post in the program.
    const posts = (character !== null && character !== undefined)
      ? ctx.scheduleDay(character).filter(e => e.mode !== 0 && e.level === cm.level).length : 0;
    const mc = ctx.document.getElementById('markLayer');
    const c2 = mc && mc.getContext && mc.getContext('2d');
    const realArc = c2 && c2.arc;
    let drew = 0;
    if (c2 && realArc) c2.arc = function () { drew++; return realArc.apply(this, arguments); };
    ctx.drawMapMarks();
    const off = drew;
    ctx.toggleMapMarks('path', true);
    const on = drew - off;
    ctx.toggleMapMarks('path', false);
    if (c2 && realArc) c2.arc = realArc;
    Object.assign(marks, before);
    if (character === null || character === undefined) fail('path mark', 'opening the map chose nobody to follow, so the picker never filled');
    else if (!posts) fail('path mark', 'the character the picker chose has no posts on this map, so this proves nothing');
    else if (off !== 0) fail('path mark', off + ' dots drawn with the mark off');
    else if (on < posts) fail('path mark', 'the mark drew ' + on + ' dots for ' + posts + ' posts');
    else console.log(`  path mark: ${ctx.characterName(character)}'s day on Land King Hall, ${posts} posts, ${off} dots off and ${on} on`);
  }
} catch (e) { fail('path mark', e); }

/* The day's legs are distinguished, 13 September 2026. Reported from a phone:
   "her path is unclear ... maybe we could make it hue-based ... not have it
   double over itself".

   A day doubles back -- out and home is one corridor walked twice -- and two
   identical strokes on the same squares are one stroke to look at, so a
   single-colored path showed where she goes and never at what hour. Each leg now
   is given a hue from the hour it sets out, and rides a separate perpendicular
   rail so a way walked twice reads as two strands.

   Both halves are pinned because both are exactly what a later tidy-up
   flattens back into one stroke with nobody noticing: a single strokeStyle
   would still draw a plausible path, and dropping the rail would still draw
   a path -- just the unreadable one this replaced. The control is that the
   colors are DISTINCT, not merely present. */
if (take()) try {
  const marks = peek('MAP_MARKS');
  const before = { ...marks };
  ctx.showCategory('127');
  ctx.openResource(0x8003); drainRaf();            // Land King Hall
  const cm = ctx.CUR_MAP || {};
  // Somebody who walks here: the most posts on this map in the first day
  // of a new game (scheduleDay), so there are legs to color.
  const onMap = i => ctx.scheduleDay(i).filter(e => e.mode !== 0 && e.level === cm.level).length;
  let character = null;
  for (let i = 0; i < ctx.loadSchedules().length; i++) if (character === null || onMap(i) > onMap(character)) character = i;
  ctx.setMapPathCharacter(character);
  const posts = character !== null ? onMap(character) : 0;
  const mc = ctx.document.getElementById('markLayer');
  const c2 = mc && mc.getContext && mc.getContext('2d');
  const styles = [];
  let strokes = 0;
  let realStroke = null;
  if (c2) {
    realStroke = c2.stroke;
    c2.stroke = function () { strokes++; styles.push(this.strokeStyle); return realStroke.apply(this, arguments); };
  }
  ctx.toggleMapMarks('path', true);
  if (c2 && realStroke) c2.stroke = realStroke;
  ctx.toggleMapMarks('path', false);
  Object.assign(marks, before);
  const hues = [...new Set(styles.filter(s => typeof s === 'string' && /^hsl\(/.test(s)))];
  if (!posts) fail('path colors', 'the picker chose nobody with posts here, so this proves nothing');
  else if (!c2) fail('path colors', 'no mark layer context, so no stroke could be counted');
  else if (!hues.length) fail('path colors', 'the path strokes have no hsl color, so the legs are one color again');
  else if (hues.length < 2) fail('path colors', 'every leg is the same hue, so there is nothing about the hour in the color. Found ' + hues[0]);
  else console.log(`  path colors: ${hues.length} distinct hues over ${strokes} strokes for ${posts} posts, each leg on a separate rail`);
} catch (e) { fail('path colors', e); }

/* A zone sets its backdrop, and it is on the page (13 September 2026:
   "Zone should show the landscape image as well").

   The entry script's one SetLandscapeImage call has been read since the
   atlas was built -- zoneLandscapeArg -- and never shown. mapParts chips it
   now: a strip at 0x8400 + n where the argument is zero or above, and the
   engine's backdrops, which have no resource to open, named rather than
   linked.

   The failure here is silent and is what this pins against. zoneLandscapeArg
   returns null where it finds no call, and a chip that is simply absent
   leaves a strip of three chips that looks entirely correct. So the check is
   a COUNT across the archive, against the figures measured when it was
   written: 28 zones name a strip, 14 use one of the engine's backdrops, and
   none lack the call. For a presence test one chip is enough. */
if (take()) try {
  let strip = 0, engine = 0, none = 0;
  for (let lvl = 0; lvl < 0x100; lvl++) {
    if (!ctx.refExists(0x8000 + lvl)) continue;
    const land = ctx.zoneLandscapeArg(lvl);
    if (land === null) none++;
    else if (land >= 0) strip++;
    else engine++;
  }
  const chips = ctx.mapParts(0x8002, 0x8102).join('');       // Odemia, a strip at 0x8402
  const lkh = ctx.mapParts(0x8003, 0x8103).join('');          // Land King Hall, the void (-1)
  if (strip < 20) fail('zone landscape', strip + ' zones name a landscape strip, where 28 were read');
  if (none) fail('zone landscape', none + ' zones have no SetLandscapeImage call at all, where none did');
  else if (!engine) fail('zone landscape', 'no zone uses one of the engine’s backdrops, where 14 did');
  else if (!/Landscape/.test(chips)) fail('zone landscape', 'Odemia’s parts do not chip its landscape');
  else if (!/jumpToResource\(33794\)/.test(chips)) fail('zone landscape', '0x8402 is not behind Odemia’s landscape chip');
  else if (!/Landscape/.test(lkh)) fail('zone landscape', 'Land King Hall, whose backdrop is the engine’s, shows no landscape');
  else console.log(`  zone landscape: ${strip} zones name a strip and ${engine} one of the engine’s, all chipped in Made of`);
} catch (e) { fail('zone landscape', e); }

/* What shows through the ethereal void, 6 October 2026.

   On the page one of 0x8F50/0x8F51 was a tiled pattern behind Land King
   Hall, with the two swapped and both under every tile with a transparent
   pixel. In TViewer::Render it is different (zoneBackdrop, js/page-data.js):
   each is a picture an egg of kind 10 places, drawn before the ground and
   seen through the tiles whose attribute has 0x10000000. Pinned on the
   hall's twelve, on the two pictures, on a depth being negative, and on
   the tiles they are seen through: an ethereal void tile, and not
   Nothing, with pixels that are all transparent (seen through by the
   old rule).
   Odemia, which has no such egg, is the control. */
if (take()) try {
  const sw = ctx.zoneBackdrop(3) || [];
  const pics = [...new Set(sw.map(b => b.resid))].sort().join();
  if (sw.length !== 12) fail('void pictures', 'Land King Hall has ' + sw.length + ' pictures behind its void, where 12 eggs of kind 10 are in its list');
  else if (pics !== [0x8F50, 0x8F51].join()) fail('void pictures', 'the hall’s pictures are ' + pics + ', not 0x8F50 and 0x8F51');
  else if (sw.some(b => !(b.depth < 0))) fail('void pictures', 'a picture behind the ground has a depth that is not negative');
  else if (ctx.zoneBackdrop(2)) fail('void pictures', 'Odemia, which has no egg of kind 10, was given pictures behind its ground');
  else if (!ctx.tileShowsBackdrop(0xFC)) fail('void pictures', 'the ethereal void tile 0xFC is not drawn masked');
  else if (ctx.tileShowsBackdrop(0)) fail('void pictures', 'Nothing, tile 0, is drawn masked, where it is copied whole in the program');
  else console.log('  void pictures: 12 behind Land King Hall, seen through the ethereal void alone');
} catch (e) { fail('void pictures', e); }

/* The swirls' parallax, 30 November 2026 (paintBackdrop's `view`).

   With the view centered on a swirl's square the swirl stands where its
   egg puts it, as it did before there was a view. A view one square to
   the east moves it east by 32 - f pixels of the map, f = 2D + 34, since
   the ground moved 32 and the swirl f. The control is a depth of -1, where
   f is 32 and the swirl moves in step with the ground: by a rule with
   every swirl moved alike it fails. Read from the calls of drawImage on a
   recording context, over a rectangle wide enough that nothing is cut. */
if (take()) try {
  const sw = ctx.zoneBackdrop(3) || [];
  const deep = sw.find(b => b.depth < -1);
  const at = (b, view) => {
    const xs = [];
    const rec = { fillRect() {}, set fillStyle(v) {}, drawImage(c, sx, sy, sw2, sh, dx) { xs.push(dx - sx); } };
    ctx.paintBackdrop(rec, [b], 32, 0, b.x - 12, b.y - 12, b.x + 12, b.y + 12, view);
    return xs[0];
  };
  if (!deep) fail('void parallax', 'Land King Hall has no swirl deeper than -1 to measure');
  else {
    const still = at(deep, null), own = at(deep, { x: deep.x + 0.5, y: deep.y + 0.5 }), east = at(deep, { x: deep.x + 1.5, y: deep.y + 0.5 });
    const shallow = Object.assign({}, deep, { depth: -1 });
    const sStill = at(shallow, { x: deep.x + 0.5, y: deep.y + 0.5 }), sEast = at(shallow, { x: deep.x + 1.5, y: deep.y + 0.5 });
    const f = 2 * deep.depth + 34;
    if (still === undefined) fail('void parallax', 'nothing was drawn for the swirl');
    else if (own !== still) fail('void parallax', 'a view on the egg’s square draws the swirl at ' + own + ', not at ' + still);
    else if (east - own !== 32 - f) fail('void parallax', 'a view a square east moves a swirl of depth ' + deep.depth + ' by ' + (east - own) + ', not ' + (32 - f));
    else if (sEast !== sStill) fail('void parallax', 'a swirl of depth -1 moved ' + (sEast - sStill) + ' against the view, where it moves in step with the ground');
    else console.log('  void parallax: depth ' + deep.depth + ' moves ' + (32 - f) + ' a square of view, depth -1 none');
  }
} catch (e) { fail('void parallax', e); }

/* A route goes with the map the search for it started from, 13 September 2026.

   findPath's cache key was the endpoints and the map's width. Two maps of
   equal width share that, so the second was handed the first's route --
   walked around walls it does not have -- and the cache is only dropped with
   the archive, not with the map. The key includes PROP_BLOCK's key now, which
   is for the resource behind the blockers.

   The control is the case that used to collide: the same map and the same
   endpoints under two different blocker sets must not be answered with the
   same array. On the old key they were the identical object, which is what
   makes this a real negative control rather than a restatement. */
if (take()) try {
  ctx.showCategory('127');
  ctx.openResource(0x8003); drainRaf();
  const m = (ctx.CUR_MAP || {}).m;
  if (!m) fail('route cache', 'no map is open, so nothing can be routed');
  else {
    const keep = peek('DERIVED').PROP_BLOCK;
    peek('DERIVED').PROP_BLOCK = { key: 'mapA:' + m.width, set: new Set(), doors: new Map() };
    const a = ctx.findPath(m, 2, 2, 9, 9);
    peek('DERIVED').PROP_BLOCK = { key: 'mapB:' + m.width, set: new Set(), doors: new Map() };
    const b = ctx.findPath(m, 2, 2, 9, 9);
    peek('DERIVED').PROP_BLOCK = keep;
    if (!a || !b) fail('route cache', 'no route came back');
    else if (a === b) fail('route cache', 'two maps were handed the same cached route, so the map is gone from the key');
    else console.log(`  route cache: a route is keyed to the map it was found through, ${a.length} squares`);
  }
} catch (e) { fail('route cache', e); }

/* Who answers as whom, 12 September 2026. The thing that can go quietly wrong
   here is conflating the two relationships a conversation has with a group:
   INHERITANCE through the catch-all (dvmConversation's `groups`), and a call
   made from one topic (the extra in `groupsAll`). The first reader did the
   latter and inflated every count. Bartender is the proof they are apart: it
   is a real group with topics that NOBODY inherits, reached only by a call
   from three characters' topics.

   Naxos is the anchor because dialogue_check pins the same chain against the
   community's transcription, so this matches an oracle rather than
   itself. And Protesilaus is pinned deliberately: the archive gives him
   Pnyx, Mage, Human while all nine of his classmates have Student, and the
   Student group itself has a topic reading "Protesilaus is another student".
   If that ever stops being true, something real changed and a person should
   look, so it fails here rather than passing. */
if (take()) try {
  const cv = ctx.convRules();
  const real = cv.groups.filter(g => g.kind === 'group');
  const topics = cv.chars.reduce((n, c) => n + c.topics, 0);
  const naxos = cv.chars.find(c => c.rid === 0x180B);
  const prot = cv.chars.find(c => c.rid === 0x186F);
  const thra = cv.chars.find(c => /Thrasymedes/i.test(c.name));
  const bartender = cv.groups.find(g => g.rid === 0x812);
  const notGroups = cv.groups.filter(g => g.kind !== 'group').map(g => g.rid);
  const walkGrid = () => (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  /* The chains card moved to the Dialogue gallery on 13 September 2026, so
     both sheets are walked: it must be in the gallery and not in
     Mechanics. Nothing else in this block reads the sheet -- the
     assertions
     above it are all about the reader -- so the capture moves wholesale. */
  ctx.showCategory('MECHANICS');
  const mechHtml = walkGrid();
  ctx.showCategory('23');
  const html = walkGrid();
  if (cv.chars.length < 100 || topics < 1200) fail('talk', `${cv.chars.length} characters and ${topics} topics`);
  else if (!naxos || JSON.stringify(naxos.chain) !== JSON.stringify([0x804, 0x80E, 0x801]))
    fail('talk', 'Naxos is ' + JSON.stringify(naxos && naxos.chain) + ', expected House Comana, Cademia, Human');
  else if (real.some(g => g.name)) fail('talk', 'a group has a typed name, which went on 23 September 2026. Found ' + JSON.stringify(real.filter(g => g.name).map(g => g.rid)));
  else if (notGroups.indexOf(0x813) < 0 || notGroups.indexOf(0x816) < 0)
    fail('talk', 'the routines that are not groups are being counted as groups. Found ' + JSON.stringify(notGroups));
  else if (!bartender || bartender.inherited !== 0 || bartender.called < 1)
    fail('talk', 'inheritance and topic calls are being conflated. Found Bartender ' + JSON.stringify(bartender && [bartender.inherited, bartender.called]));
  else if (!prot || prot.chain.indexOf(0x810) >= 0)
    fail('talk', 'Protesilaus now inherits Student. The archive did not give him it, so check what changed');
  else if (!thra || thra.chain.indexOf(0x810) < 0)
    fail('talk', 'Thrasymedes lost the Student group, so the chain reading is wrong');
  else if (!/Who Answers as Whom/.test(html)) fail('talk', 'the Dialogue gallery is without the chains card');
  else if (/Who Answers as Whom/.test(mechHtml)) fail('talk', 'the chains card is still on the Mechanics sheet, so the move is half done');
  else console.log(`  talk: ${cv.chars.length} characters, ${topics} topics, ${real.length} groups inherited. Human by ${(real.find(g => g.rid === 0x801) || {}).inherited}, Bartender by none but called by ${bartender.called}`);
} catch (e) { fail('talk', e); }

/* What the scripts lean on, 12 September 2026. Two things here can go wrong
   quietly and both are pinned.

   The first is losing the distinction between a call and a resource named in
   an operand. 0x021A, the To Do lines, is referenced by two dozen scripts and
   called by none: if it ever reports calls, the index has started counting
   operands as calls and every figure on the card is wrong.

   The second is the uncalled list growing to swallow the archive. Most of the
   archive is referenced by nothing and that is structural, not telling: item
   classes are reached by prop type, dialogue by character index, room scripts
   by room number. The card only shows a range whose siblings ARE referenced,
   so this requires the wholly-structural ranges to stay OUT of it. Without
   that control the card would quietly become a list of several hundred
   "uncalled" scripts, all of which run. */
if (take()) try {
  const ln = ctx.leanRules();
  ctx.showCategory('MECHANICS');
  const html = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  const top = ln && ln.ranked[0];
  const quest = ln && ln.ranked.find(r => r.rid === 0x021A);
  const labels = ln ? ln.ranges.map(g => g.label) : [];
  const chars = ln && ln.ranges.find(g => g.label === '0xFxx');
  if (!ln || !ln.edges) fail('leans', 'no references were read out of the archive');
  else if (!ln.kinds.call || !ln.kinds.resource) fail('leans', 'the kinds of reference collapsed. Found ' + JSON.stringify(ln.kinds));
  else if (!top || top.refs < 50 || top.calls !== top.refs) fail('leans', 'the busiest resource reads as ' + JSON.stringify(top));
  else if (!quest || quest.calls !== 0) fail('leans', 'the To Do text array reports ' + (quest && quest.calls) + ' calls. Operands are being counted as calls');
  // CurePoison was the session's name for 0xF06; the helpers have no names
  // since 24 September 2026, so it is found by id.
  else if (!chars || !chars.dead.some(d => d.rid === 0xF06)) fail('leans', 'the character helpers nothing calls are missing from 0xFxx. Found ' + JSON.stringify(chars && chars.dead.map(d => d.rid)));
  else if (labels.indexOf('0x10xx') >= 0 || labels.indexOf('0x18xx') >= 0 || labels.indexOf('0x1Bxx') >= 0)
    fail('leans', 'a wholly structural range is being listed as uncalled. Found ' + JSON.stringify(labels));
  else if (!/What Calls What/.test(html)) fail('leans', 'the sheet is without it');
  else console.log(`  leans: ${ln.edges} references (${ln.kinds.call} calls, ${ln.kinds.resource} operands), busiest reached by ${top.refs}. ${ln.ranges.length} ranges with something uncalled, ${chars.dead.length} of them in 0xFxx`);
} catch (e) { fail('leans', e); }

/* The file's numbers and names are not copied, 11 September 2026. The Mechanics
   figures are read with the line each is on and printed as links to
   it, so a figure typed back into a sentence shows up here as a number
   with no link; only names that are not in the file are in the name tables,
   so an entry copied back in shows up as a match for the file; and the rule
   models take the numbers they are handed, so a default restored in
   js/delv-mechanics.js shows up as a figure where there was no input. */
if (take()) try {
  ctx.showCategory('MECHANICS');
  const html = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  /* A spell's cost is on the Spells sheet since 13 September 2026, so that
     one figure is looked for there rather than on Mechanics. `html` above is
     already a captured string, so rendering a second sheet here costs it
     nothing. */
  ctx.showCategory('SPELLS');
  const sphtml = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  const link = (resid, at) => new RegExp('jumpToScriptAt\\(' + resid + ',' + at + '\\)');
  const xp = ctx.experienceRules().rule, lk = ctx.lockRules().rule, sh = ctx.shopRules(), cb = ctx.combatRules(), sl = ctx.sleepRules(), tr = ctx.trainingRules().points;
  const unlinked = [
    ['the experience cap', xp && xp.cap && link(0xE8B, xp.cap.at)],
    ['the level base', xp && xp.base && link(0xE8B, xp.base.at)],
    ['the lock base', lk && lk.numbers && link(0xE43, lk.numbers.base.at)],
    ['the haggling roll', sh.haggling && link(0xEA5, sh.haggling.at)],
    ['the markup divisor', sh.price && link(0xEA5, sh.price.div.at)],
    ['the markup start', sh.price && link(0xEA5, sh.price.start.at)],
    ['the haggling floor', sh.haggle && link(0xEA5, sh.haggle.floor.at)],
    ['the offense threshold', sh.haggle && link(0xEA5, sh.haggle.offended.at)],
    ['the attacker’s roll', cb && cb.roll && link(0xE88, cb.roll.at)],
    ['a blow word threshold', cb && cb.words[0] && link(0xE87, cb.words[0].val.at)],
    ['the bed divisor', sl && sl.div && link(0xE93, sl.div.at)],
    ['mastery', tr.masteryVal && link(0xEAF, tr.masteryVal.at)],
    ['a spell’s cost', (function () { const f = ctx.spellRules().spells.find(x => x.name === 'Fireball'); return f && f.costVal && link(f.resid, f.costVal.at); })(), sphtml]
    // A third element is the sheet the figure is on; the rest are on
    // Mechanics, which stays the default.
  ].filter(([, re, where]) => !re || !re.test(where || html)).map(([what]) => what);
  // There are no typed names for prop types, portraits or zones since 23 September
  // 2026: the files' names are all there is.
  const names = peek('PROP_TYPE_NAMES') || {};
  const gone = ['CYTHERA_CHARACTERS', 'ZONES', 'RESOURCE_LABELS', 'TILE_SHEET_HINTS', 'DVM_FLAG_NAMES'].filter(n => peek('typeof ' + n) !== 'undefined');
  if (unlinked.length) fail('file figures', 'not a link to the line it is on. Found ' + unlinked.join(', '));
  else if (!/Haggling<\/b> lowers the answer by a further 0 to (?:<button[^>]*>)?4(?:<\/button>)?/.test(html)) fail('file figures', 'the haggling roll is not 0 to 4, one short of its operand of 5');
  else if (/capped at <b>65,535|up to <b>65,535/.test(html) || /\(random 0 to 29\)/.test(html)) fail('file figures', 'a figure is typed into its sentence rather than read');
  else if (Object.keys(names).length || gone.length) fail('names', 'typed name tables are back. Found ' + JSON.stringify({ props: Object.keys(names), tables: gone }));
  else if (!/^Tile Sheet 35: unlit torch, lit torch/.test(ctx.labelFor(0x8E23) || '') || ctx.labelFor(0x8F0A) !== 'General Graphic 10: chest, coffer')
    fail('names', 'a tile sheet or a picture is not named by the game\u2019s words. Found ' + JSON.stringify([ctx.labelFor(0x8E23), ctx.labelFor(0x8F0A)]));
  else if (ctx.propTypeName(3) !== 'metal door' || ctx.propTypeName(130) !== 'obol') fail('names', 'the name from propTypeName is not the file’s. Found ' + JSON.stringify([ctx.propTypeName(3), ctx.propTypeName(130)]));
  else if (ctx.mechDiceOpts({}).matchPay !== undefined || ctx.mechDiceOpts({}).fa !== undefined || peek('typeof MECH_BLOW_WORDS') !== 'undefined' || peek('typeof mechExpCap') !== 'undefined') fail('file figures', 'the rule models still have the shipped numbers as defaults');
  else console.log(`  file figures: no typed prop, portrait, zone, sound or flag names. The sheet's figures are links to their lines. The models have no defaults`);
} catch (e) { fail('file figures', e); }

/* The Cheats sheet. Its key tables and the preferences record are constants
   read out of the executable, so what is worth checking is that they reach
   the page whole and that the parts built from the ARCHIVE are really read
   off it rather than hardcoded: the sprite classes off 0xF009 and 0xF008
   (the hero's class, 32, has to be in it: that is the number Pandora's
   Box searched for), the levels off the 0x80xx maps, the teleporters off
   0xF00C (146 reaches the Tree of Life at (12,14), the thread's headline
   mystery answered by its list), and the nothing map's heap arithmetic
   off 0x8000 -- with the negative control the workbench ran, the same test
   on Land King Hall finding no header at all. */
if (take()) try {
  const cheatsHtml = withoutApp(() => ctx.showCategory('CHEATS') ? (REGISTRY.get('sheetGrid').innerHTML || '') : null);
  if (cheatsHtml === null) fail('cheats', 'there is no Cheats tab');
  else {
    const html = cheatsHtml;
    const sprites = ctx.cheatSpriteClasses();
    const hero = sprites.find(s => s.pt === 32);
    const rows = (html.match(/<td class="cheatCombo">/g) || []).length;
    // This run is without an application: the keys, the gate and the record are the
    // program's, so none of them is stated, and only their source is on
    // the sheet. In the installer section they are necessary.
    if (!/to read the program’s code here/.test(html) || rows || /©gra|jumpToExeAt\(/.test(html))
      fail('cheats', `with no application open the keys or the gate are on the sheet (${rows} key rows)`);
    else if (!hero || !/hero/i.test(hero.name))
      fail('cheats', 'class 32 is not in the sprite list as the hero. Found ' + JSON.stringify(hero));
    else if (sprites.length < 40 || !sprites.some(s => s.kind === 'monster'))
      fail('cheats', `only ${sprites.length} sprite classes, monsters ` +
           (sprites.some(s => s.kind === 'monster') ? 'present' : 'missing'));
    else {
      const levels = ctx.cheatLevels(), tp = ctx.cheatTeleporters();
      const maps = []; for (let n = 0; n < 0x100; n++) if (ctx.refExists(0x8000 + n)) maps.push(n);
      const t146 = ctx.zoneportInfo(146);
      const heap = ctx.nothingMapHeap(0x8000), control = ctx.nothingMapHeap(0x8003);
      const levelRows = (html.match(/<td class="num">[0-9A-F]{2}<\/td><td class="num">\d+<\/td>/g) || []).length;
      if (levels.length !== maps.length || levelRows !== maps.length)
        fail('cheats', `${levels.length} levels listed and ${levelRows} rows drawn for ${maps.length} maps`);
      else if (!levels[0] || levels[0].n !== 0 || !/nothing map/.test(html))
        fail('cheats', 'level 0 is not listed as the nothing map');
      else if (tp.last !== 190 || tp.total !== 1024 || !t146 || t146.resid !== 0x8027 || t146.x !== 12 || t146.y !== 14)
        fail('cheats', `teleporters: last ${tp.last} of ${tp.total}, 146 -> ${JSON.stringify(t146)}`);
      else if (!/atlasOpenSquare\(32807,12,14\)/.test(html))
        fail('cheats', 'teleporter 146 is not a link onto the Tree of Life at (12,14)');
      else if (!heap || heap.high !== 0 || heap.heads < 10 || heap.hits * 2 < heap.heads)
        fail('cheats', 'the nothing map’s heap arithmetic did not come out. Found ' + JSON.stringify(heap));
      else if (!control || control.heads !== 0)
        fail('cheats', 'the negative control failed. Land King Hall has allocator headers too. Found ' + JSON.stringify(control));
      // The page stopped printing the header counts in the prose pass of
      // 2 October 2026; the arithmetic is still held above, and the page
      // must still say what the grid is.
      else if (!/Its grid is not tiles<\/b> but leftover bytes of the program’s memory/.test(html))
        fail('cheats', 'the nothing map does not say its grid is leftover memory');
      else console.log(`  cheats: no application, so no keys stated; ` +
                       `${sprites.length} sprite classes read off the archive with 32 the hero, ` +
                       `${levels.length} levels, ${tp.last} teleporters, and the nothing map's ${heap.hits} of ${heap.heads} headers chained`);
    }
  }
} catch (e) { fail('cheats', e); }

/* The preferences file, on a separate tab under Data (on Tools until
   27 September 2026, which must not have it now), with NO application open -- which
   is the state a visitor who dropped the data file is in, and until v1.152.0
   was the state with nothing at all in this section. It offers
   everything now: the four releases Ambrosia shipped give byte-for-byte the
   same layout, so PREF_SHIPPED stands in for a program that is not there,
   and smoke_installer checks that constant against every one of the four. What
   this checks is the half that one cannot: that the fallback reaches the
   visitor -- the switches render, a file can be built, and it is clear in
   the section that the numbers are the shipped ones rather than the open
   copy's. */
if (take()) try {
  const grid = () => (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  const [tools, L, built, onTools, tab] = withoutApp(() => {
    ctx.showCategory('TOOLS');
    const was = grid();
    ctx.showCategory('PREFS');
    const t = grid();
    let b = null;
    try { b = ctx.buildCytheraPreferences({ cheats: true, Backdrop: -2 }); } catch (e) { b = null; }
    return [t, ctx.cytheraPrefsLayout(), b, /id="prefCheats"/.test(was), peek('TAB_LEAF_FOR').get('PREFS')];
  });
  const names = built ? ctx.openResourceFork(built).all().map(x => x.entry.name).join(',') : null;
  if (!L || L.from !== 'shipped') fail('preferences', 'with no application open the layout is not the shipped one. Found ' + (L && L.from));
  else if (!tab || tab.id !== 'prefs' || !tab.parent || tab.parent.id !== 'data' || tab.tile !== 0x1AC || tab.finder) fail('preferences', 'PREFS is not the Preferences tab under Data wearing tile 0x1AC');
  else if (onTools) fail('preferences', 'the preferences file is still on the Tools tab');
  else if (!/id="prefCheats"/.test(tools) || !/<select id="prefOrd_Backdrop"/.test(tools))
    fail('preferences', 'with no application open the Preferences tab is without the switches');
  else if (!/same in all four releases/.test(tools)) fail('preferences', 'the section does not say the numbers are the shipped releases\u2019');
  else if (names !== 'UI Prefs,Backdrop') fail('preferences', 'with no application open the file is not the two-resource one. Found ' + names);
  else console.log(`  preferences: a separate tab under Data and gone from Tools. With no application it is the shipped layout -- ${L.controls.length + 2} switches, ${L.choices.length + L.ordinals.length} choosers, a ${built.length}-byte fork`);
} catch (e) { fail('preferences', e); }


/* A count that opens a list, 7 October 2026. A count in a sentence is a link
   to the things it counts (countLink, js/page-tabs.js), and the rule is that
   the list has as many as the sentence states. Nothing checked that: the chips
   are built beside the number, from the same array when the writer is
   careful and from a filter of it when not, and a list one short reads as
   well as a whole one. Every list's title opens "The N ...", so the title's
   own number is compared with the chips. A list grouped by something else
   ("by zone", "by character") has a chip a group and is passed over, which
   is what this cannot see: the sum of a group's chips.

   Run last, since the lists are made as the sheets above are drawn. The
   control is the floor on how many were compared: a run that drew no sheet
   would compare none and pass. */
if (take()) try {
  const lists = (ctx.COUNT_LISTS || []).filter(c => /^The \d/.test(c.title) && !/(, by [a-z]+| by (zone|character))$/.test(c.title));
  const off = lists.filter(c => parseInt(c.title.slice(4).replace(/,/g, ''), 10) !== c.chips.length);
  if (lists.length < 20) fail('count lists', 'only ' + lists.length + ' counted lists were made, so their sheets were not drawn');
  else if (off.length) fail('count lists', off.map(c => '"' + c.title + '" lists ' + c.chips.length).join('; '));
  else console.log(`  count lists: ${lists.length} counts each open a list of as many as they say`);
} catch (e) { fail('count lists', e); }

/* The License tab, 7 October 2026: a stub under Data beside Preferences.
   Three things are held. The tab is where the tabs say it is. The reader
   reads the name out of a file laid out as the two real ones are, made up
   here so there is nothing of the game's and no real code in the check.
   And there is no code in the tab's text for that file, since it must
   never be printed on the page; the control is a file a byte
   short, on which the reader must fail where a loose one would read a name
   out of anything. */
if (take()) try {
  const grid = () => (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  ctx.showCategory('LICENSE');
  const sheet = grid();
  const tab = peek('TAB_LEAF_FOR').get('LICENSE');
  const file = new Uint8Array(514);
  const put = (at, s) => { file[at] = s.length; for (let i = 0; i < s.length; i++) file[at + 1 + i] = s.charCodeAt(i); };
  put(0, 'A Made-Up Name'); put(256, 'ZZQQZZQQ'); file[513] = 1;
  const lic = ctx.cytheraLicenseRead(file), shownWords = ctx.licenseReportHTML(file);
  if (!tab || tab.id !== 'license' || !tab.parent || tab.parent.id !== 'data') fail('license', 'LICENSE is not the License tab under Data');
  else if (!/Make a License/.test(sheet) || !/macintoshrepository\.org/.test(sheet) || !/id="licenseFile"|licenseFile/.test(sheet + JSON.stringify([...REGISTRY.keys()]))) fail('license', 'the tab is without the picker and the link to Decoder Ring');
  else if (!lic || lic.name !== 'A Made-Up Name' || lic.hasCode !== true) fail('license', 'the reader did not read the name out of a made-up file. Found ' + JSON.stringify(lic));
  else if ('code' in lic || /ZZQQZZQQ/.test(JSON.stringify(lic) + shownWords)) fail('license', 'the code is on the page');
  else if (!/A Made-Up Name/.test(shownWords)) fail('license', 'the tab does not say the name. Found ' + shownWords);
  else if (ctx.cytheraLicenseRead(file.subarray(0, 513)) !== null) fail('license', 'a file a byte short was read as a license');
  else if (!/not a Cythera License file/.test(ctx.licenseReportHTML(file.subarray(0, 513)))) fail('license', 'a file a byte short is not rejected on the tab');
  else console.log(`  license: a separate tab under Data. The name read from a made-up file and its code kept off the page. A file a byte short rejected`);
} catch (e) { fail('license', e); }

/* Make a Save, 7 October 2026: a saved game from the scenario that is
   open here (newGameSaveBytes, buildNewGameSave). Whether one opens in
   the game is for game_check.mjs; this checks the half that needs no
   game. The creation
   script's figures are read, not typed, so each must come with its line;
   it must read back as a save with the name given, the eleven
   resources a new game's has, and the hero with the stats asked for and
   the sprite of the branch chosen. The control is the other sprite: if
   the choice is ignored the hero is the same in both files. */
if (take()) try {
  const cr = ctx.heroCreationRules();
  const a = ctx.newGameSaveBytes({ name: 'NewGame01', sprite: 0, body: 21, reflex: 14, mind: 9, level: 3 });
  const b = ctx.newGameSaveBytes({ name: 'NewGame01', sprite: 1 });
  const info = a ? ctx.describeDelverArchive(new Uint8Array(a)) : null;
  const spec = a ? ctx.delverArchiveSpec(new Uint8Array(a)) : null;
  const heroOf = bytes => ctx.parseDelverCharacterRecords(ctx.delverArchiveSpec(new Uint8Array(bytes)).resources.find(r => r.resid === 0xF009).data)[1];
  const ha = a ? heroOf(a) : null, hb = b ? heroOf(b) : null;
  ctx.showCategory('SAVEGAME');
  const sheet = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  if (!cr || cr.sprites.length !== 2 || [cr.level, cr.training, cr.nutrition, cr.karma, cr.difficulty].some(v => !v || typeof v.at !== 'number')) fail('make a save', 'the creation script was not read with its lines. Found ' + JSON.stringify(cr));
  else if (!a || !b || !info || !info.ok || info.player !== 'NewGame01') fail('make a save', 'the file made does not read back as NewGame01’s save. Found ' + JSON.stringify(info));
  else if (spec.resources.length !== 11) fail('make a save', 'there are ' + spec.resources.length + ' resources in the file, where a new game’s are eleven');
  else if (ha.body !== 21 || ha.reflex !== 14 || ha.mind !== 9 || ha.level !== 3 || !ha.health || ha.health !== ha.healthMax || ha.training !== cr.training.v) fail('make a save', 'the hero is not the one in the form. Found ' + JSON.stringify(ha));
  else if (ha.proptype !== (cr.sprites[0].v & 0x3FF) || hb.proptype !== (cr.sprites[1].v & 0x3FF) || ha.proptype === hb.proptype) fail('make a save', 'the sprite chosen did not reach the hero. Found ' + ha.proptype + ' and ' + hb.proptype);
  else if (!/Save File Generator/.test(sheet) || !/makeSaveFromForm/.test(sheet)) fail('make a save', 'the Saved Game tab is without the maker with a scenario open');
  else {
    console.log(`  make a save: the creation script read with its lines. A new game for NewGame01 in ${spec.resources.length} resources, body ${ha.body}, level ${ha.level}, health ${ha.health}. The two sprites give two heroes`);
    /* The bound on a made hero's stats (12 December 2026). Body 250 and
       reflex 100 at level 3 would give a full health of 250 + 50 + 11 at
       the eleventh level, which wraps. Body is lowered to 194, the most
       for a full health of 255. With an archetype that has Defense, the
       Defense term counts too, and body and reflex 250 are lowered to the
       most for a full health of 255 or under, one point more of either
       passing it. At the last level nothing is lowered, since no level-up
       follows. The save made has the lowered body. */
    try {
      const d = ctx.saveMakerDefaults(), xr = ctx.experienceRules().rule;
      const plain = ctx.saveMakerStats({ body: 250, reflex: 100, level: 3 }, d);
      const top = ctx.saveMakerStats({ body: 250, reflex: 100, level: plain.last }, d);
      const defSkill = xr.defenseSkill ? xr.defenseSkill.v & 0x3FF : -1;
      const da = d.archetypes ? d.archetypes.list.find(a => a.skills.some(k => (k.type & 0x3FF) === defSkill && k.level)) : null;
      const dl = da ? da.skills.find(k => (k.type & 0x3FF) === defSkill).level : 0;
      const ws = da ? ctx.saveMakerStats({ archetype: String(da.index), body: 250, reflex: 250, level: 3 }, d) : null;
      const full = (b, x) => b + Math.floor(x / xr.healthReflexDiv.v) + plain.last + Math.floor(dl * xr.healthMul.v * x / xr.healthDiv.v);
      const made = ctx.newGameSaveBytes({ name: 'NewGame01', body: 250, reflex: 100, level: 3 });
      const hm = made ? heroOf(made) : null;
      if (!xr.defenseSkill || defSkill !== 0xC1) fail('make a save', 'the skill counted as Defense was not read off 0xE82 (' + JSON.stringify(xr.defenseSkill) + ')');
      else if (plain.last !== 11 || plain.body !== 194 || plain.reflex !== 100 || !plain.held) fail('make a save', 'body 250 and reflex 100 at level 3 were not lowered to 194 and 100 for the eleventh level (' + JSON.stringify(plain) + ')');
      else if (top.held || top.body !== 250) fail('make a save', 'a hero made at the last level had a stat lowered (' + JSON.stringify(top) + ')');
      else if (!ws || full(ws.body, ws.reflex) > 255 || (full(ws.body + 1, ws.reflex) <= 255 && full(ws.body, ws.reflex + 1) <= 255)) fail('make a save', 'with ' + (da ? da.name : 'no archetype with Defense') + ' body and reflex are not the most for a full health under 256 (' + JSON.stringify(ws) + ')');
      else if (!hm || hm.body !== 194) fail('make a save', 'the save made with body 250 has body ' + (hm && hm.body));
      else console.log(`  make a save, the bound on a stat. Body 250 lowered to ${plain.body} for level ${plain.last}, ${da.name} with Defense ${dl} lowered to ${ws.body} and ${ws.reflex}, nothing lowered at level ${top.last}`);
    } catch (e) { fail('make a save', e); }
    /* Play as (9 December 2026). A save made as a character with a
       container among their things (Timon's pouch, the shipped file) must
       give the hero that character's sprite and health and the hero's
       alignment, and in the hero's zone list must be a copy of each
       thing, worn ones worn, with the container's contents inside the
       copy. The
       plain save above is the control and has nothing for the hero. */
    try {
      const listOf = (sp, z) => ctx.parseDelverPropList(sp.resources.find(r => r.resid === 0x8100 + z).data);
      const pick = ctx.saveMakerPlayAsChoices().find(k => ctx.saveMakerCarried(k.index).some(t => t.inside !== undefined));
      const src = pick ? ctx.loadCharacterTable()[pick.index] : null, carried = pick ? ctx.saveMakerCarried(pick.index) : [];
      const ps = pick ? ctx.newGameSaveBytes({ name: 'NewGame01', playAs: pick.index }) : null;
      const pspec = ps ? ctx.delverArchiveSpec(new Uint8Array(ps)) : null;
      const ph = pspec ? ctx.parseDelverCharacterRecords(pspec.resources.find(r => r.resid === 0xF009).data)[1] : null;
      const pl = ph ? listOf(pspec, ph.zone) : [], held = pl.filter(p => p.carriedBy === 1);
      const inside = pl.filter(p => p.container !== null && held.some(h => h.index === p.container));
      const plainHeld = listOf(spec, ha.zone).filter(p => p.carriedBy === 1);
      if (!pick || !ph) fail('make a save', 'no character with a container to play as, or no save made as one');
      else if (ph.proptype !== src.proptype || ph.aspect !== src.aspect || ph.healthMax !== src.healthMax || ph.raw[25] !== ha.raw[25])
        fail('make a save', 'the hero made as ' + pick.name + ' lacks their sprite and health, or the hero’s alignment (' + JSON.stringify([ph.proptype, ph.aspect, ph.healthMax, ph.raw[25]]) + ')');
      else if (held.length !== carried.filter(t => t.inside === undefined).length || !inside.length || held.filter(h => h.equipped).length !== carried.filter(t => t.inside === undefined && (t.flags & 0x18) === 0x18).length || plainHeld.length)
        fail('make a save', 'the copies of ' + pick.name + '’s things are not the hero’s (' + held.length + ' held, ' + inside.length + ' inside, ' + plainHeld.length + ' in the plain save)');
      else console.log(`  make a save, play as ${pick.name}. Their sprite and ${ph.healthMax} health, the hero's alignment, ${held.length} things copied to the hero and ${inside.length} inside them`);
    } catch (e) { fail('make a save', e); }
    /* The second half, 8 October 2026: the place, the hour and day, a named
       state and a companion. The list and map memory in the file must be
       those of the chosen zone and not the hero's; the hero and the
       companion
       must stand in it on different squares, the companion with the hero's
       party bits, behavior 1 and his alignment; the Char block must hold
       the state's value, the hour and the day. The control is the plain
       save above, which must have none of them, and a square off the map,
       which must be rejected. Without the resource fork there are no named
       states, and that part states it. */
    const d = ctx.saveMakerDefaults(), z = d.zones.find(k => k.zone !== d.zone && k.zone > 1).zone, pal = d.companions[0], st = d.stories.find(t => Object.keys(t.values).length);
    const c = ctx.newGameSaveBytes({ name: 'NewGame01', zone: z, party: pal ? [pal.index] : [], story: st ? st.name : '', hour: 14, day: 3 });
    const cs = c ? ctx.delverArchiveSpec(new Uint8Array(c)) : null, has = (sp, id) => sp.resources.some(r => r.resid === id);
    const off = ctx.newGameSaveBytes({ name: 'NewGame01', zone: z, x: 9999, y: 0 });
    if (!cs || off !== null) fail('make a save', 'there is no save in zone ' + z + ', or there is one with the hero off the map');
    else {
      const recs = ctx.parseDelverCharacterRecords(cs.resources.find(r => r.resid === 0xF009).data), h = recs[1], p = pal ? recs[pal.index] : null;
      const ch = cs.resources.find(r => r.resid === 0x0400).data, plain = spec.resources.find(r => r.resid === 0x0400).data, plainRecs = ctx.parseDelverCharacterRecords(spec.resources.find(r => r.resid === 0xF009).data);
      const clock = ((ch[80] << 24) | (ch[81] << 16) | (ch[82] << 8) | ch[83]) >>> 0, day = (ch[84] << 8) | ch[85];
      const [sn, sv] = st ? Object.entries(st.values)[0] : [];
      if (!has(cs, 0x8100 + z) || !has(cs, 0x8200 + z) || has(cs, 0x8100 + d.zone) || h.zone !== z) fail('make a save', 'the save is not in zone ' + z + ' with that zone’s list and map memory');
      else if (!d.companions.length || !p || p.zone !== z || (p.x === h.x && p.y === h.y) || (p.state & h.state) !== h.state || p.raw[22] !== 1 || p.raw[25] !== h.raw[25] || (plainRecs[pal.index].state & 0x40)) fail('make a save', 'the companion is not beside the hero as a party member, or is one in the plain save too. Found ' + JSON.stringify(p && { zone: p.zone, x: p.x, y: p.y, state: p.state, behavior: p.raw[22] }));
      else if (clock !== 14 * 0x1000 || day !== 3 || ((plain[84] << 8) | plain[85]) === 3) fail('make a save', 'the hour and the day asked for are not in the Char block. Found ' + JSON.stringify({ clock, day }));
      else if (st && (ch[16 + +sn] !== sv || plain[16 + +sn] === sv)) fail('make a save', 'the named state did not set its quest value, or the plain save has it too');
      else console.log(`  make a save, the second half: zone ${z} with its list; ${pal.name} beside the hero as a party member; two in the afternoon on day 3; ` + (st ? `"${st.name}" sets quest value ${sn} to ${sv}` : 'no resource fork here, so no named state was tried') + `; ${d.zones.length} places, ${d.companions.length} who can join, ${d.stories.length} named states; a square off the map rejected`);
      /* The archetypes (archetypeRules), the same day. Each one is in the
         game twice: a table for the scripts, and two tables of text for the
         creation dialog, 0x0205 ("Body: 18 Reflex: 18 Mind:
         12") and 0x0206 ("Attack[4], Defense[4]"). The first is the one in
         archetypeRules; the text is the oracle. Every stat and every skill
         with
         its level must match, bar the one place the game differs from
         itself: the Beserker [sic], whose table has mind 12 and whose
         text reads 6. A save made as one must end with a record a skill at
         the end of the zone's list, the hero's, at the level with the
         conversation's bit; a save made as none must have no such record. */
      const ar = ctx.archetypeRules(), texts = rid => ctx.parseDelverTextArray(ctx.smartDecrypt(ctx.getResourceBytes(peek('ARCHIVE'), rid), rid).data).map(t => t.str);
      const statText = texts(0x0205), skillText = texts(0x0206), odd = [];
      for (const a of (ar ? ar.list : [])) {
        const m = /Body: (\d+)\s+Reflex: (\d+)\s+Mind: (\d+)/.exec(statText[a.index] || '');
        if (!m || +m[1] !== a.body || +m[2] !== a.reflex) odd.push(a.name + ' body or reflex');
        if (m && +m[3] !== a.mind) odd.push(a.name + ' mind ' + a.mind + ' against ' + m[3]);
        const shownWords = (skillText[a.index] || '').split(',').map(t => t.trim()).filter(Boolean).map(t => { const g = /^(.*?)(?:\[(\d+)\])?$/.exec(t); return g[1].trim() + ':' + (g[2] || 0); });
        const read = a.skills.map(k => (ctx.selfNameFor(0x1A00 | (k.type & 0xFF)) || '?') + ':' + k.level);
        const loose = t => t.toLowerCase().replace(/s?:/, ':').replace(/ picking/, '');
        if (shownWords.map(loose).join() !== read.map(loose).join()) odd.push(a.name + ' skills ' + read.join(' ') + ' against ' + shownWords.join(' '));
      }
      const fighter = ar && ar.list.find(a => a.skills.length === 2), fs = fighter ? ctx.delverArchiveSpec(new Uint8Array(ctx.newGameSaveBytes({ name: 'NewGame01', archetype: fighter.index }))) : null;
      const tail = fs ? ctx.parseDelverPropList(fs.resources.find(r => r.resid === 0x8100 + d.zone).data).slice(-2) : [];
      const plainList = ctx.parseDelverPropList(spec.resources.find(r => r.resid === 0x8100 + d.zone).data);
      const fh = fs ? ctx.parseDelverCharacterRecords(fs.resources.find(r => r.resid === 0xF009).data)[1] : null;
      if (!ar || ar.list.length !== 9 || typeof ar.flags.at !== 'number' || typeof ar.bit.at !== 'number') fail('archetypes', 'the nine archetypes were not read with the lines their giving comes from');
      else if (odd.length !== 1 || !/mind 12 against 6/.test(odd[0])) fail('archetypes', 'the table and the dialog’s text differ other than at the one known place. Found ' + JSON.stringify(odd));
      else if (!fighter || tail.length !== 2 || !tail.every((r, i) => r.flags === ar.flags.v && r.x === 0 && r.y === 1 && r.proptype === fighter.skills[i].type && r.aspect === (fighter.skills[i].level | ar.bit.v)) || fh.body !== fighter.body || fh.raw[29] !== 0)
        fail('archetypes', 'a save made as a ' + (fighter && fighter.name) + ' does not end its zone’s list with the two skills, or has not its stats. Found ' + JSON.stringify(tail.map(r => [r.flags, r.proptype, r.aspect])));
      else if (plainList.some(r => r.flags === ar.flags.v && r.x === 0 && r.y === 1)) fail('archetypes', 'a save made with no archetype has a skill');
      /* The Berserker's mind as a fix with two ways to go (Data > Patches,
         the text's choices; 8 October 2026). Either option must change one
         resource and leave the table and the dialog's text matching on all
         nine; the text's way must keep every other string as it was, the
         strings after the mended one having moved; the table's way must
         change the one word. The control is the file as shipped, which
         differs, and the second option run on the first's output, which
         must be rejected as having nothing to mend. */
      else if ((() => {
        const base = peek('ARCHIVE.bytes'), before0 = ctx.delverArchiveSpec(base);
        const minds = sp => { const tb = sp.resources.find(r => r.resid === 0x0501).data, top = ctx.dvmArrayWords(tb, ctx.u32be(tb, 0x110) & 0xFFFF);
          const tx = ctx.parseDelverTextArray(sp.resources.find(r => r.resid === 0x0205).data).map(t => t.str);
          return { table: top.map(p => ctx.dvmArrayWords(tb, p & 0xFFFF)[2]), text: tx.map(t => +/Mind: (\d+)/.exec(t)[1]), strings: tx }; };
        const changed = sp => sp.resources.filter(r => { const o = before0.resources.find(x => x.resid === r.resid); return o.data.length !== r.data.length || o.data.some((v, i) => v !== r.data[i]); }).map(r => r.resid);
        const a = ctx.applyDataFixes(base, ['beserker-text']).spec, b = ctx.applyDataFixes(base, ['beserker-table']).spec, m0 = minds(before0), ma = minds(a), mb = minds(b);
        let again = false; try { ctx.applyDataFixes(new Uint8Array(ctx.writeDelverArchive(a)), ['beserker-table']); } catch (e) { again = /already match/.test(e.message); }
        if (m0.table.join() === m0.text.join()) return fail('berserker', 'the shipped file is already right, so there is nothing to try the fix on'), true;
        if (changed(a).join() !== String(0x0205) || ma.table.join() !== ma.text.join() || ma.table.join() !== m0.table.join() || ma.strings.filter((t, i) => t !== m0.strings[i]).length !== 1)
          return fail('berserker', 'the text’s way did not change the one string of 0x0205 to the table’s figure. Found ' + JSON.stringify({ changed: changed(a), text: ma.text })), true;
        if (changed(b).join() !== String(0x0501) || mb.table.join() !== mb.text.join() || mb.text.join() !== m0.text.join()) return fail('berserker', 'the table’s way did not change the one word of 0x0501 to the text’s figure. Found ' + JSON.stringify({ changed: changed(b), table: mb.table })), true;
        if (!again) return fail('berserker', 'the second way was not rejected on a file the first had mended'), true;
        console.log(`  berserker: the shipped file has mind ${m0.table[3]} in the table and ${m0.text[3]} on the screen. One way writes ${ma.text[3]} into the text alone, the other ${mb.table[3]} into the table alone, and either leaves all nine matching. In a mended file the other way is rejected`);
        return false; })()) { /* reported */ }
      /* The king's welcome and the hero's faces (the same day). The
         welcome's four pieces must be read with their lines, and a save
         made with it must have the flag, the To Do line, the thing held
         and the king's flag, which the plain save must lack. The faces
         are the program's: with it open, the portraits it offers for each
         of two sexes, every one a portrait the file has and names for nobody;
         with none open, no strip. */
      else if ((() => { const kw = ctx.kingsWelcomeRules(), hp = ctx.exeHeroPortraits();
        const w = kw ? ctx.delverArchiveSpec(new Uint8Array(ctx.newGameSaveBytes({ name: 'NewGame01', welcomed: true }))) : null;
        const q = w ? ctx.saveQuestState(w) : null, p0 = ctx.saveQuestState(spec);
        const gift = w ? ctx.parseDelverPropList(w.resources.find(r => r.resid === 0x8100 + d.zone).data).slice(-1)[0] : null;
        const faces = hp ? Array.from({ length: hp.perSex.v * 2 }, (_, i) => 0x87FF + hp.first.v + i) : [];
        if (!kw || typeof kw.flag.at !== 'number' || !q || !q.flags[kw.flag.v] || p0.flags[kw.flag.v] || !(q.chars[kw.character].state & (1 << kw.charFlag.v)) || (p0.chars[kw.character].state & (1 << kw.charFlag.v)) ||
            !gift || gift.proptype !== kw.gift.type || gift.d3 !== kw.gift.d3 || gift.flags !== 0x10 || w.resources.find(r => r.resid === 0x0401).data[5] === 0x00 && w.resources.find(r => r.resid === 0x0401).data[4] !== 0x30)
          return fail('welcome', 'the king’s welcome is not in the save made with it, or is in the plain one. Found ' + JSON.stringify(kw)), true;
        if (hp && (hp.perSex.v < 1 || faces.some(r => !ctx.refExists(r) || ctx.labelFor(r)))) return fail('welcome', 'the hero’s faces are not portraits the file has and names for nobody. Found ' + JSON.stringify(hp)), true;
        // The face a made hero wears when none is picked must be one of the
        // hero's: it was the first unnamed portrait, an empty frame.
        const worn = ctx.saveMakerDefaults().portrait, unnamedAll = ctx.saveMakerDefaults().portraits.filter(r => !ctx.labelFor(r));
        if (worn === unnamedAll[0] || (hp ? !faces.includes(worn) : worn < unnamedAll[unnamedAll.length - 1] - 20)) return fail('welcome', 'the portrait offered first is 0x' + worn.toString(16) + ', not one of the hero’s faces'), true;
        /* The To Do list (saveMakerTodo). Lines asked for must be in their
           slots, the one asked for as done struck off and the other not;
           the king's first line must still take his slot beside them, and
           give way when his slot is asked for; a line no script adds must
           be left out. */
        const lines = ctx.saveMakerTodo(), la = lines.find(t => t.slot !== kw.todo.slot), lb = lines.find(t => t.slot !== kw.todo.slot && t !== la);
        const tsave = answerText => ctx.delverArchiveSpec(new Uint8Array(ctx.newGameSaveBytes(Object.assign({ name: 'NewGame01', welcomed: true }, answerText)))).resources.find(r => r.resid === 0x0401).data;
        const slot = (b, n) => Buffer.from(b.subarray(n * 8, n * 8 + 8)).toString('hex'), ref = t => (0x30000000 | (t.line << 16) | t.resid).toString(16);
        const t1 = tsave({ todo: [{ slot: la.slot, line: la.line }, { slot: lb.slot, line: lb.line, done: true }, { slot: 200, line: 99 }] }), t2 = tsave({ todo: [{ slot: kw.todo.slot, line: kw.todo.line, done: true }] });
        if (lines.length < 10 || slot(t1, la.slot) !== '00000001' + ref(la) || slot(t1, lb.slot) !== '01000001' + ref(lb) || !slot(t1, kw.todo.slot).startsWith('00000001') || slot(t1, 200) !== '000000005000ffff' || !slot(t2, kw.todo.slot).startsWith('01'))
          return fail('welcome', 'the To Do lines asked for are not in the save as asked. Found ' + JSON.stringify([slot(t1, la.slot), slot(t1, lb.slot), slot(t1, kw.todo.slot), slot(t1, 200), slot(t2, kw.todo.slot)])), true;
        console.log(`  the To Do list, ${lines.length} lines. "${la.text}" to do and "${lb.text}" done are in their slots beside the king's, his struck too with the option, and without the lines that are added in no script`);
        console.log(`  the king's welcome: quest flag ${kw.flag.v}, his flag ${kw.charFlag.v}, To Do line ${kw.todo.line} in slot ${kw.todo.slot} and thing ${kw.gift.type}, each with its line, in the save made with it and not the plain one; ` + (hp ? `${faces.length} faces from the program` : 'no program here, so no faces'));
        return false; })()) { /* reported */ }
      else console.log(`  archetypes: nine read from the table, every stat and skill as the dialog’s text has it but the ${odd[0].split(' ')[0]}’s mind (${/mind (\d+) against (\d+)/.exec(odd[0]).slice(1).join(' in the table, ')} in the text). A ${fighter.name}’s save ends with ${tail.length} skills at their levels, a plain one has none`);
    }
  }
} catch (e) { fail('make a save', e); }

/* Make a Scenario, 8 October 2026: the open scenario with its world
   emptied to one zone (newScenarioBytes, buildNewScenario). That the game
   starts a new game on one is game_check.mjs's; this checks the half that
   needs no game. The file must keep one map, one list and one entry
   script, all the hero's zone's, and no conversation but the creation
   script; the map must be the size and the tile asked for; the hero must
   be the only character and stand where asked; the entry script must have
   the name; and the creation script must have lost its slideshow and kept
   the rest. The control is the same call with the opening kept, which must
   leave 0x1801 as the scenario has it: a cut that fired whatever was asked
   would fail there. A hero outside the zone and a name the listing cannot
   hold must be rejected. */
if (take()) try {
  const d = ctx.scenarioMakerDefaults();
  const answerText = { name: 'Empty Field', width: 24, height: 20, x: 10, y: 12 };
  const made = ctx.newScenarioBytes(answerText), kept = ctx.newScenarioBytes(Object.assign({ opening: true }, answerText));
  const before = ctx.delverArchiveSpec(peek('ARCHIVE.bytes'));
  const spec = made ? ctx.delverArchiveSpec(new Uint8Array(made)) : null, kspec = kept ? ctx.delverArchiveSpec(new Uint8Array(kept)) : null;
  const of = (sp, rid) => (sp.resources.find(r => r.resid === rid) || {}).data;
  const fam = k => spec.resources.filter(r => (r.resid >> 8) === k).map(r => r.resid);
  const same = (x, y) => !!x && !!y && x.length === y.length && x.every((v, i) => v === y[i]);
  // The first function's listing, a line an instruction, from the bytes alone.
  const message = (b, re) => {
    const fn = ctx.dvmExtents(b, 0x1801).find(e => e[2] === 'function');
    return !!fn && ctx.dvmDisassemble(b.subarray(fn[0], fn[1]), 3).ops.some(op => re.test(op[2] + (op[3] ? ' ' + op[3] : '')));
  };
  let rejectedSquare = false, rejectedName = false;
  try { rejectedSquare = ctx.newScenarioBytes(Object.assign({}, answerText, { x: 24 })) === null; } catch (e) { rejectedSquare = true; }
  try { ctx.newScenarioBytes(Object.assign({}, answerText, { name: 'A "quoted" name' })); } catch (e) { rejectedName = true; }
  if (!d || !d.tiles.length || !d.lit) fail('make a scenario', 'there is nothing to start from in the open file. Found ' + JSON.stringify(d && { zone: d.zone, tiles: d.tiles.length, lit: d.lit }));
  else if (!spec || !kspec) fail('make a scenario', 'there is no file from the page');
  else {
    const z = d.zone, map = of(spec, 0x8000 + z), m = map ? ctx.parseDelverMap(map) : null;
    const cast = ctx.parseDelverCharacterRecords(of(spec, 0xF009)), hero = cast[1];
    const words = new Set(); if (m) for (let i = 0; i < m.width * m.height; i++) words.add((map[m.mapDataOffset + i * 2] << 8) | map[m.mapDataOffset + i * 2 + 1]);
    const cr = of(spec, 0x1801), cr0 = of(before, 0x1801);
    if (fam(0x80).join() !== String(0x8000 + z) || fam(0x81).join() !== String(0x8100 + z) || fam(0x14).join() !== String(0x1400 + z) || fam(0x18).join() !== String(0x1801))
      fail('make a scenario', 'more than the hero’s zone and the creation script is left. Found ' + JSON.stringify({ maps: fam(0x80).length, lists: fam(0x81).length, entry: fam(0x14).length, talk: fam(0x18).length }));
    else if (!m || m.width !== 24 || m.height !== 20 || words.size !== 1 || !words.has(d.tile)) fail('make a scenario', 'the map is not 24 by 20 of the chosen tile. Found ' + JSON.stringify(m && { w: m.width, h: m.height, words: [...words].slice(0, 4) }));
    else if (hero.zone !== z || hero.x !== 10 || hero.y !== 12 || cast.some((r, i) => i > 1 && (r.zone || ctx.delverCharacterInUse(r)))) fail('make a scenario', 'the hero is not alone at (10, 12). Found ' + JSON.stringify({ zone: hero.zone, x: hero.x, y: hero.y, others: cast.filter((r, i) => i > 1 && ctx.delverCharacterInUse(r)).length }));
    else if ((ctx.parseDelverScheduleList(of(spec, 0xF00B)) || [0]).length) fail('make a scenario', 'somebody still has a schedule');
    else if (!Buffer.from(of(spec, 0x1400 + z)).includes('Empty Field')) fail('make a scenario', 'the entry script is without the name');
    else if (!message(cr0, /Slideshow/) || message(cr, /Slideshow|SpecialView/) || !message(cr, /set_global Karma/) || cr.length >= cr0.length) fail('make a scenario', 'the slideshow is still in the creation script, or more than that is gone from it');
    else if (!same(of(kspec, 0x1801), cr0)) fail('make a scenario', 'with the opening kept, the creation script is not the scenario’s');
    else if (!rejectedSquare || !rejectedName) fail('make a scenario', 'a hero outside the zone or a name with a quotation mark was not rejected. Found ' + JSON.stringify({ rejectedSquare, rejectedName }));
    else {
      ctx.showCategory('PATCHES');
      const host = REGISTRY.get('scenarioMaker'), html = host ? (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(host) : '';
      const buttons = host ? (function all(el) { return (el.tagName === 'BUTTON' ? [el.textContent] : []).concat(...(el.children || []).map(all)); })(host) : [];
      /* The battle and the art (the same day). Two enemy kinds must come
         out as an egg and its creature apiece, in two columns a square
         either side of the hero; two kinds of one alignment must be
         rejected, which is the control on the side test. Every picture of
         the five families must come out changed and still decode at its
         own size (an empty one may come out as it went in), a portrait
         must have the three face colors, the hero's frames must be
         black, white and see-through and nothing else, and the rest of
         the file must be untouched. */
      const kinds = ctx.scenarioCreatureChoices(), ka = kinds[0], kb = kinds.find(k => k.alignment !== ka.alignment), kc = kinds.find(k => k !== ka && k.alignment === ka.alignment);
      const fought = ctx.newScenarioBytes(Object.assign({ armyA: ka.type, armyB: kb.type, armyCount: 3, badArt: true }, answerText));
      let sameSide = false;
      try { ctx.newScenarioBytes(Object.assign({ armyA: ka.type, armyB: kc.type }, answerText)); } catch (e) { sameSide = /same side/.test(e.message); }
      const fspec = ctx.delverArchiveSpec(new Uint8Array(fought)), farc = ctx.openDelverArchive(new Uint8Array(fought)), marc = ctx.openDelverArchive(new Uint8Array(made));
      const recs = ctx.parseDelverPropList(of(fspec, 0x8100 + z));
      const eggsOk = recs.length === 12 && recs.every((r, i) => i % 2 ? r.flags === 0x08 && (r.d3 >> 8) === 8 : r.flags === 0x42 && (r.d3 & 0xFF) === 100 && (r.x === 9 || r.x === 11) && r.y >= 7 && r.y <= 9);
      let pics = 0, redrawn = 0, sized = 0, others = 0;
      for (const r of fspec.resources) {
        const was = of(spec, r.resid), fam = r.resid >> 8;
        if (![0x84, 0x88, 0x8A, 0x8E, 0x8F].includes(fam)) { if (r.resid !== 0x8100 + z && !same(r.data, was)) others++; continue; }
        pics++;
        const da0 = ctx.decodeResource(marc, was, fam - 1, r.resid);
        // A picture with nothing in it comes out as it went in.
        if (!same(r.data, was) || !da0.image.some(v => v)) redrawn++;
        const da = ctx.decodeResource(marc, was, fam - 1, r.resid), db = ctx.decodeResource(farc, r.data, fam - 1, r.resid);
        if (da.W === db.W && da.H === db.H && db.image.length === da.image.length) sized++;
      }
      const face = ctx.decodeResource(farc, of(fspec, 0x8801), 0x87, 0x8801).image, has = (r, g, b) => face.includes(ctx.badArtIndex(r, g, b));
      const fig = ctx.scenarioFigureTiles(), heroTiles = Object.keys(fig).map(Number).filter(t => fig[t].kind === 'hero');
      const bw = new Set([0, ctx.badArtIndex(0, 0, 0), ctx.badArtIndex(255, 255, 255)]);
      const heroOk = heroTiles.length >= 2 && heroTiles.every(t => { const sheet = ctx.decodeResource(farc, of(fspec, 0x8E00 + (t >> 4)), 141, 0x8E00 + (t >> 4)).image, px = sheet.subarray((t & 15) * 1024, (t & 15) * 1024 + 1024); return px.includes(0) && px.some(v => v) && px.every(v => bw.has(v)); });
      /* The same as a patch (scenarioPatch): merged into the open file, as
         the browser player merges one, every resource in the made file
         must come out the same as in the made file. What the made file
         dropped
         stays, which is the difference a patch cannot help; the control is
         that the merge changes the hero's zone's map at all. */
      const pw = ctx.scenarioPatch(Object.assign({ armyA: ka.type, armyB: kb.type, armyCount: 3, badArt: true }, answerText));
      const mergedSpec = ctx.delverArchiveSpec(ctx.mergeDelverPatch(peek('ARCHIVE.bytes'), pw.bytes).bytes);
      const strays = fspec.resources.filter(r => !same(of(mergedSpec, r.resid), r.data)).length;
      const patchOk = pw.count > 400 && !strays && mergedSpec.resources.length === before.resources.length && !same(of(mergedSpec, 0x8000 + z), of(before, 0x8000 + z));
      if (!host || buttons.length !== 5) fail('make a scenario', 'Data › Patches does not offer the maker with its five buttons. Found ' + JSON.stringify(buttons));
      else if (!patchOk) fail('make a scenario', 'the patch, merged, is not the made file over the open one. Found ' + JSON.stringify({ count: pw.count, strays, resources: mergedSpec.resources.length }));
      else if (!eggsOk || !sameSide) fail('make a scenario', 'the battle is not six eggs in two columns north of the hero, or one side against itself was not rejected. Found ' + JSON.stringify({ records: recs.length, sameSide }));
      else if (!pics || redrawn !== pics || sized !== pics || others) fail('make a scenario', 'the pictures were not all redrawn at their native sizes with the rest left alone. Found ' + JSON.stringify({ pics, redrawn, sized, others }));
      else if (!has(255, 255, 255) || !has(0, 0, 0) || !has(220, 0, 0)) fail('make a scenario', 'a portrait has no face drawn on it');
      else if (!heroOk) fail('make a scenario', 'the hero’s ' + heroTiles.length + ' frames are not a black and white figure');
      else console.log(`  make a scenario, battle and art, ${ka.name} against ${kb.name}, three eggs a side. ${ka.name} against ${kc.name} rejected. ${pics} pictures redrawn at their native sizes, a face on the portrait, the hero’s ${heroTiles.length} frames black and white, nothing else changed. As a patch, ${pw.count} resources that merge to the same`);
      if (!host || buttons.length !== 5) { /* reported above */ }
      else console.log(`  make a scenario: ${before.resources.length} resources to ${spec.resources.length}. Zone ${z} alone, 24 by 20 of ${d.tiles[0].name}, the hero alone at (10, 12). The slideshow cut (${cr0.length - cr.length} bytes) and kept with the option. A square outside and a quoted name rejected`);
    }
  }
} catch (e) { fail('make a scenario', e); }

/* The careful set, 9 October 2026 (delv-fineart.js). What can go wrong
   with nothing on the page showing it is a kind of picture quietly left to
   the stick men, or drawn in colors that were never meant: so every
   picture of the five families must come out changed at its native size with
   the rest of the file alone; the hero must be a figure of six colors or
   more with see-through round him, unlike the stick man (black and
   white); the ground offered must be whole and hold no system color and
   no cycling one; a water tile must hold a cycling blue, since that is
   what makes it move; a portrait must differ from the bad set's and
   keep to the ramps; and a tile drawn twice must come out the same, since
   the drawing is seeded by numbers and not by chance. The control is the
   bad set under the same tests, which must fail the hero's. */
if (take()) try {
  const answerText = { name: 'Fine Field', width: 24, height: 20, x: 10, y: 12 }, d = ctx.scenarioMakerDefaults();
  const plain = new Uint8Array(ctx.newScenarioBytes(answerText)), pspec = ctx.delverArchiveSpec(plain), parc = ctx.openDelverArchive(plain);
  const fine = new Uint8Array(ctx.newScenarioBytes(Object.assign({ badArt: true, fine: true }, answerText))), fspec = ctx.delverArchiveSpec(fine), farc = ctx.openDelverArchive(fine);
  const bad = new Uint8Array(ctx.newScenarioBytes(Object.assign({ badArt: true }, answerText))), bspec = ctx.delverArchiveSpec(bad), barc = ctx.openDelverArchive(bad);
  const of = (sp, rid) => (sp.resources.find(r => r.resid === rid) || {}).data;
  const same = (x, y) => !!x && !!y && x.length === y.length && x.every((v, i) => v === y[i]);
  const tile = (sp, arc, t) => { const rid = 0x8E00 + (t >> 4); return ctx.decodeResource(arc, of(sp, rid), 141, rid).image.slice((t & 15) * 1024, (t & 15) * 1024 + 1024); };
  let pics = 0, redrawn = 0, sized = 0, others = 0;
  for (const r of fspec.resources) {
    const was = of(pspec, r.resid), fam = r.resid >> 8;
    if (![0x84, 0x88, 0x8A, 0x8E, 0x8F].includes(fam)) { if (!same(r.data, was)) others++; continue; }
    pics++;
    let subn = fam - 1; if (subn === 141 && ctx.tileSheetIsSized(parc, r.resid, was)) subn = 142;
    const da = ctx.decodeResource(parc, was, subn, r.resid), db = ctx.decodeResource(farc, r.data, subn, r.resid);
    if (!same(r.data, was) || !da.image.some(v => v)) redrawn++;
    if (da.W === db.W && da.H === db.H && db.image.length === da.image.length) sized++;
  }
  const fig = ctx.scenarioFigureTiles(), heroTiles = Object.keys(fig).map(Number).filter(t => fig[t].kind === 'hero');
  const figure = px => px.includes(0) && new Set(px).size >= 6 && px.every(v => v < 0xE0);
  const heroOk = heroTiles.length >= 2 && heroTiles.every(t => figure(tile(fspec, farc, t))), control = heroTiles.some(t => figure(tile(bspec, barc, t)));
  const ground = tile(fspec, farc, d.tile), groundOk = !ground.includes(0) && ground.every(v => v >= 0x10 && v < 0xE0) && new Set(ground).size >= 4;
  const water = Array.from({ length: 2544 }, (_, t) => t).find(t => ctx.terrainNameFor(t) === 'water' && !tile(pspec, parc, t).includes(0));
  const wet = water === undefined ? null : tile(fspec, farc, water), waterOk = !!wet && wet.some(v => v >= 0xE8 && v < 0xF0);
  const face = ctx.decodeResource(farc, of(fspec, 0x8801), 0x87, 0x8801).image, badFace = ctx.decodeResource(barc, of(bspec, 0x8801), 0x87, 0x8801).image;
  const faceOk = !same(face, badFace) && new Set(face).size >= 10 && face.every(v => !v || (v >= 0x10 && v < 0xE0));
  const again = ctx.fineArt(() => 'grass'), once = ctx.fineArt(() => 'grass'), ht = heroTiles[0], old = tile(pspec, parc, ht);
  const steady = same(again.tile(ht, old, fig[ht]), once.tile(ht, old, fig[ht])) && same(again.tile(d.tile, tile(pspec, parc, d.tile), null), ground);
  if (!pics || redrawn !== pics || sized !== pics || others) fail('the careful set', 'the pictures were not all redrawn at their native sizes with the rest left alone. Found ' + JSON.stringify({ pics, redrawn, sized, others }));
  else if (!heroOk) fail('the careful set', 'the hero’s ' + heroTiles.length + ' frames are not figures of six colors with see-through all around');
  else if (control) fail('the careful set', 'the bad set’s hero passes the same test, so the two are the same by it');
  else if (!groundOk) fail('the careful set', 'the ground offered has see-through, a system color or a cycling one in it, or is one flat color');
  else if (!waterOk) fail('the careful set', 'a water tile (' + water + ') has no cycling blue');
  else if (!faceOk) fail('the careful set', 'the first portrait is the bad set’s, or leaves the ramps');
  else if (!steady) fail('the careful set', 'a tile drawn twice came out two ways');
  else console.log(`  the careful set: ${pics} pictures redrawn at their native sizes, nothing else changed. The hero’s ${heroTiles.length} frames figures in color (the bad set’s are not). The ground whole and inside the ramps. Water tile ${water} still cycling. A portrait of ${new Set(face).size} colors. A tile drawn twice the same`);
} catch (e) { fail('the careful set', e); }

/* A zone from Manborough's editor, 8 October 2026 (manboroughMap). His
   sample export in reference/ is Land King Hall as his importer made it
   from this same archive, which makes the archive the oracle: every map
   word read from his file must be the archive's, and every thing must be
   where there is a record of that type in the archive. The scenario made
   from it
   must keep the people he placed, each in the zone with a conversation,
   and nobody else. A JSON file that is not a map must be rejected. Skips
   with a line when the sample is not on the disk. */
if (take()) try {
  const sample = 'reference/community/editors/Manborough/mygreatscenario.zip';
  if (!existsSync(sample)) console.log('  manborough: the sample export is not at ' + sample + ', so the import was not tried');
  else {
    const m = ctx.manboroughMap(new Uint8Array(readFileSync(sample))), arc = peek('ARCHIVE'), z = ctx.loadCharacterTable()[1].zone;
    const raw = ctx.getResourceBytes(arc, 0x8000 + z), mp = ctx.parseDelverMap(raw);
    let words = 0; for (let i = 0; i < m.width * m.height; i++) if (((raw[mp.mapDataOffset + i * 2] << 8) | raw[mp.mapDataOffset + i * 2 + 1]) === m.tiles[i]) words++;
    const have = new Set(ctx.parseDelverPropList(ctx.getResourceBytes(arc, 0x8100 + z)).map(r => r.proptype + '@' + r.x + ',' + r.y));
    const found = m.props.filter(p => have.has(p.type + '@' + p.x + ',' + p.y)).length;
    const made = ctx.delverArchiveSpec(new Uint8Array(ctx.newScenarioBytes({ map: m })));
    const cast = ctx.parseDelverCharacterRecords(made.resources.find(r => r.resid === 0xF009).data);
    const there = cast.map((r, i) => i > 1 && ctx.delverCharacterInUse(r) ? i : 0).filter(Boolean), requestedCast = m.cast.map(c => c.index).sort((a, b) => a - b);
    const talk = made.resources.filter(r => (r.resid >> 8) === 0x18 && r.resid !== 0x1801).map(r => r.resid - 0x1800).sort((a, b) => a - b);
    const list = ctx.parseDelverPropList(made.resources.find(r => r.resid === 0x8100 + z).data);
    let nonMapThrew = false; try { ctx.manboroughMap(new TextEncoder().encode('{"levels":[]}')); } catch (e) { nonMapThrew = true; }
    /* The hatcheries (the same day's correction): his number is the unit
       record's, so a guard's must hatch the prop type unit 7 wears and not
       prop type 7, which v1.272.0 wrote. And out again (manboroughExport):
       his map written back must read as the same map, object for object,
       which is his own text returned; a zone made by the form must come
       back as its size, its one tile and the hero's square, with the
       battle named as left out. */
    const units = ctx.parseMonsterStats(), guard = units[7].proptype;
    const eggsOk = m.eggs.length && m.eggs.every(e => e.type === guard) && guard !== 7;
    const outA = ctx.manboroughExport({ map: m }), backA = ctx.manboroughMap(outA.bytes);
    const j = v => JSON.stringify(v);
    const roundA = j(backA.source.objects) === j(m.source.objects) && j(backA.source.cells) === j(m.source.cells) && backA.x === m.x && backA.y === m.y && j(Array.from(backA.tiles)) === j(Array.from(m.tiles));
    const outB = ctx.manboroughExport({ name: 'Empty Field', width: 24, height: 20, x: 10, y: 12, armyA: 47, armyB: 93 }), backB = ctx.manboroughMap(outB.bytes);
    const roundB = backB.width === 24 && backB.height === 20 && backB.x === 10 && backB.y === 12 && new Set(backB.tiles).size === 1 && !backB.props.length && outB.left.join() === 'the battle' && /^[a-z0-9_]+$/.test(outB.id);
    if (!eggsOk) fail('manborough', 'a guard hatchery does not hatch the guard. Found ' + j(m.eggs.slice(0, 2)) + ', unit 7 wears ' + guard);
    else if (!roundA || !roundB) fail('manborough', 'a map written out does not read back. Found ' + j({ roundA, roundB, left: outB.left, id: outB.id }));
    else if (mp.width !== m.width || mp.height !== m.height || words !== m.width * m.height) fail('manborough', `the map is not the archive's. The same are ${words} of ${m.width * m.height} words`);
    else if (!m.props.length || found !== m.props.length) fail('manborough', `${m.props.length - found} of ${m.props.length} things are not at a place with one of that type in the archive`);
    else if (!requestedCast.length || there.join() !== requestedCast.join() || !requestedCast.every(i => talk.includes(i) && cast[i].zone === z)) fail('manborough', 'the people placed are not the ones kept, in the zone, with their conversations. Found ' + JSON.stringify({ requestedCast, there, talk }));
    else if (list.length !== m.props.length + 2 * m.eggs.length || !m.eggs.length) fail('manborough', `the zone's list is ${list.length} records for ${m.props.length} things and ${m.eggs.length} hatcheries`);
    else if (m.x !== ctx.loadCharacterTable()[1].x || m.y !== ctx.loadCharacterTable()[1].y || !nonMapThrew) fail('manborough', 'the start square is not the hero\'s, or a file that is no map was taken');
    else console.log(`  manborough: his Land King Hall read back as the archive's, ${words} map words and ${found} things. ${requestedCast.length} people kept with their conversations, ${m.eggs.length} hatcheries. ${m.skipped.length} objects left out. A file that is no map is rejected. Written out, his map and a made zone both read back`);
  }
} catch (e) { fail('manborough', e); }

/* The uses of a character flag without a name in the program, 8 October
   2026 (charFlagUses, in a record's Edit form). The mistake to catch is a flag
   of byte 8 listed with every script that sets flag 0 on anybody, forty
   characters' private notes under one head: so a character whose script
   sets its flag 0 must show it with a link, a character whose script
   never mentions flag 0 must say nothing, and a flag of byte 26 must name
   its spell on any record. */
if (take()) try {
  const cf = ctx.characterFlagSites().flags, f0 = cf.find(x => x.flag === 0);
  const own = f0 ? f0.set.map(s => s.resid - 0x1800).find(i => i > 1 && i < 256 && ctx.loadCharacterTable()[i]) : undefined;
  const touched = new Set(f0 ? [...f0.set, ...f0.clear, ...f0.test, ...f0.effect].flatMap(s => [s.resid - 0x1800, s.character]) : []);
  let none = -1; for (let i = 2; i < 256; i++) if (ctx.loadCharacterTable()[i] && !touched.has(i)) { none = i; break; }
  const withEffect = cf.find(x => x.flag >= 24 && x.effect.length);
  const flagUses = own !== undefined ? ctx.charFlagUses(own, 0) : '';
  const links = (flagUses.match(/jumpToScriptAt\((\d+)/g) || []).map(m => +m.replace(/\D+/, ''));
  // A flag in a thing's record (13 October 2026): the ring sets the flag
  // in its Data2, and it is 28 for one ring in the file, set by nothing
  // else.
  const f28 = cf.find(x => x.flag === 28);
  if (!f28 || f28.set.length !== 1 || f28.set[0].resid !== 0x1133 || !f28.set[0].record || f28.clear.length !== 1) fail('flag uses', 'flag 28 is not set by the one ring with it in its record. Found ' + JSON.stringify(f28));
  else if (own === undefined || none < 0 || !withEffect) fail('flag uses', 'there is no character to try in the file. Found ' + JSON.stringify([own, none, withEffect && withEffect.flag]));
  else if (!/^set in <button/.test(flagUses) && !/set in <button/.test(flagUses)) fail('flag uses', 'character ' + own + '’s flag 0 is without the place where it is set in a script. Found ' + flagUses.slice(0, 200));
  else if (ctx.charFlagUses(none, 0) !== '') fail('flag uses', 'character ' + none + ', whose script never mentions flag 0, is shown other characters’. Found ' + ctx.charFlagUses(none, 0).slice(0, 200));
  else if (!/the effect of /.test(ctx.charFlagUses(none, withEffect.flag))) fail('flag uses', 'flag ' + withEffect.flag + ' does not show the spell it is the effect of');
  else if (!/There is no name for these in the program/.test(ctx.charEditHTML(own))) fail('flag uses', 'the record form does not have the uses');
  else console.log(`  flag uses: character ${own}'s flag 0 is listed from its script, character ${none}'s is not listed, and flag ${withEffect.flag} shows its spell on any record`);
} catch (e) { fail('flag uses', e); }
