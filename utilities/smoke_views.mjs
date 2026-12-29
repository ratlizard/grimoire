// smoke_views.mjs -- one part of the UI smoke: the lazy gallery, the fork
// galleries and the Mac resources, the game font, the editor's zone names,
// the roofs, walls and marks, the frame runs, the gallery filter, the map
// landing and the deep links. These followed the galleries loop in the one
// file until 18 September 2026 and were most of that part's time, so they
// run separately from a fresh boot (smoke_boot.mjs). Run alone with
//   node utilities/viewer_smoke.mjs index.html "$TMPDIR/Cythera Data.data" "" <installers .sit> <saved game> views
import { htmlPath, dataPath, onlyCat, visePath, savePath, html, js, archive, rsrcPath, rsrcFork, missingIds,
         El, REGISTRY, catSel, optionSource, CATEGORY_VALUES, body, documentStub, rafQueue, drainRaf, sandbox,
         ctx, peek, fail, t0, status, A, readFileSync, existsSync, tally, readoptApp } from './smoke_boot.mjs';
import { deflateSync, crc32 } from 'node:zlib';


// The detail views that are not resource-backed.
for (const [name, call] of [
  ['character detail', () => ctx.showCharacterDetail(1)],
  ['prop detail',      () => { const t = ctx.getPropTileList(); ctx.showPropTypeDetail(Object.keys(t).map(Number).find(k => t[k])); }],
  ['monster detail',   () => ctx.showMonsterDetail(22)],
  ['composite detail', () => ctx.showCompositeDetail(0x1000, ctx.loadCompositionTable()[0])],
  ['search',           () => { REGISTRY.get('searchBox').value = 'locked'; ctx.runSearch(); }],
]) {
  try { call(); } catch (e) { fail(name, e); }
}

// The item browser reads a class script per prop type and joins it to the prop
// lists; "the gallery rendered" shows nothing about whether it found anything.
try {
  ctx.showCategory('ITEMS');
  const list = ctx.inventoryItemList ? ctx.inventoryItemList() : null;
  if (!list || !list.length) fail('items', 'no inventory items found');
  else {
    const weighed = list.filter(i => i.weight !== null).length;
    const placed = list.filter(i => i.instances > 0).length;
    if (!weighed) fail('items', 'not one item has a weight — is parseItemClass finding the table?');
    else if (!placed) fail('items', 'no item is placed anywhere — is buildItemIndex reading the prop lists?');
    else console.log(`  items: ${list.length} classes, ${weighed} with a weight, ${placed} placed in the world`);
    // The containment reading is what makes "placed" mean anything.
    const held = list.reduce((a, i) => a + ((ctx.buildItemIndex()[i.pt] || {}).carried || 0), 0);
    if (!held) fail('items', 'nothing is carried by anyone — the prop location word is being read as coordinates again');
    else console.log(`  items: ${held} carried by characters`);
    // The item test is the game's: a class with a Weight member (36), as
    // IsTakable reads it. The table (24), pan (161) and haystack (199) have
    // none and draw "You can't take" on Mac OS 8.5, though copies of them
    // are placed with the not-theft bit or held by a character; the unlit
    // torch (38) has a weight and goes into the pack. The control: the old
    // test, which also counted placed copies, listed the first three.
    const names = new Set(list.map(i => i.pt));
    if (names.has(24) || names.has(161) || names.has(199) || !names.has(38))
      fail('items', 'a class with no Weight member is on the item list, or the unlit torch is missing (table ' + names.has(24) + ', pan ' + names.has(161) + ', haystack ' + names.has(199) + ', unlit torch ' + names.has(38) + ')');
    // The aspect rule, v1.31.0: art no class owns is read off the file --
    // named, drawn, no class's base, no class's state, in no prop list --
    // and the flail is the one the maintainer found by hand (mace at
    // aspect 8, spear at aspect 2, tile 0x208). This is on a mace's page
    // with the cheat's word for it.
    const orphans = ctx.orphanItemArt();
    const flail = orphans.find(o => o.name === 'flail');
    // The cells are set as text, so the walk reads textContent as well.
    const ihtml = (function all(el) { return (el.innerHTML || '') + (el.textContent || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
    const mace = list.find(i => i.name === 'mace');
    if (!flail || flail.tile !== 0x208 || !flail.reach.some(r => r.pt === 94 && r.aspect === 8 && r.word === 0x205E) || !flail.reach.some(r => r.pt === 100 && r.aspect === 2))
      fail('items', 'the flail is not read as art no class owns, reached by mace 8 and spear 2. Found ' + JSON.stringify(flail));
    // The swing is the class's list, read off its script: the mace plays
    // three tiles from its class, the spear its tile three times, and the
    // rolling pin, with no list, the outcome routine's default pair.
    else if (JSON.stringify((ctx.weaponSwingFrames(94) || {}).tiles) !== '[2211,2212,2213]' || !(ctx.weaponSwingFrames(94) || {}).own)
      fail('items', 'the mace’s swing is not read as its 0x8A3-0x8A5. Found ' + JSON.stringify(ctx.weaponSwingFrames(94)));
    else if (JSON.stringify((ctx.weaponSwingFrames(100) || {}).tiles) !== '[518,518,518]')
      fail('items', 'the spear’s swing is not its tile three times. Found ' + JSON.stringify(ctx.weaponSwingFrames(100)));
    else if (JSON.stringify((ctx.weaponSwingFrames(163) || {}).tiles) !== '[436,437]' || (ctx.weaponSwingFrames(163) || {}).own !== false)
      fail('items', 'the rolling pin does not fall back to the outcome routine’s default. Found ' + JSON.stringify(ctx.weaponSwingFrames(163)));
    else if (orphans.some(o => o.name === 'bread' || o.name === 'lit torch' || o.name === 'closed shutters'))
      fail('items', 'a placed variant or a scripted state is listed as an orphan. Found ' + orphans.map(o => o.name).join(', '));
    else if (!/Unused Art/.test(ihtml) || !/flail/.test(ihtml) || !/no item uses/.test(ihtml))
      fail('items', 'the Items sheet is without the art of no class. Found ' + REGISTRY.get('output').textContent);
    else {
      ctx.showItemDetail(mace ? mace.pt : 94);
      const dhtml = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
      if (!/0x205E/.test(dhtml) || !/flail/.test(dhtml) || !/plus 1,024 for each step of aspect/.test(dhtml)) fail('items', 'the mace’s page is without the aspect rule, the flail and its word');
      else console.log(`  items: ${orphans.length} pictures of no class, the flail among them at mace 8 / spear 2. On the mace’s page is 0x205E`);
      // The prop record block, v1.33.0: the rail's 32 slots, the readout at an
      // aspect, the other classes with a way to the tile and the aspect
      // for each, and the two bytes' meaning -- Data1 read off the outcome
      // routine as the enchantment, the sword classes' Examine lines by
      // their test, and the one placed sword with one.
      const walk = el => (el.innerHTML || '') + (el.textContent || '') + (el.children || []).map(walk).join('');
      const pw = ctx.propWordRules();
      const st = ctx.__peek('DERIVED.PROP_WORD');
      if (!st || st.pt !== 94 || st.slots.length !== 32) fail('items', 'the prop record block did not mount on the mace’s page with 32 slots. Found ' + JSON.stringify(st && [st.pt, st.slots && st.slots.length]));
      else {
        ctx.propWordSet(8);
        let html = walk(REGISTRY.get('sheetGrid'));
        const spearAt2 = /propWordOpen\(100,2\)/.test(html) && /at 2, 0x0864/.test(html);
        if (!/0x205E/.test(html) || !/8 × 1,024 \+ 94/.test(html) || !/shows tile 0x0208, <b[^>]*>flail<\/b>/.test(html) || !/damage 15, reach 1, Mace, 18 grains/.test(html))
          fail('items', 'the mace at aspect 8 does not read out as 0x205E, the flail, with the mace’s numbers');
        else if (!spearAt2) fail('items', 'the spear is not listed as reaching the flail tile at aspect 2 (0x0864)');
        else if (!(pw.ench && pw.ench.guarded && pw.ench.added && pw.ench.magic)) fail('items', 'the enchantment was not read off the outcome routine. Found ' + JSON.stringify(pw.ench));
        else if (pw.examines.length !== 3 || !pw.examines.every(e => e.above2 === 'It has an extremely sharp edge.' && e.above0 === 'It is very sharp.') || !pw.examines.some(e => e.pt === 95))
          fail('items', 'the Examine lines were not found on the dagger and the two swords. Found ' + JSON.stringify(pw.examines));
        else if (!pw.placed.some(r => r.resid === 0x811A && r.pt === 281 && r.d1 === 7) || pw.placed.length !== 1 || pw.ammo.length !== 5)
          fail('items', 'the placed enchantment is not the one sword (Data1 7) with five arrows the resolver ignores. Found ' + JSON.stringify([pw.placed, pw.ammo.length]));
        else if (pw.readers.length < 70 || !pw.readers.some(r => r.pt === 0x0A && r.ops.includes('get data1')) || !pw.readers.some(r => r.pt === 0x48 && r.ops.includes('get data3')) || !pw.readers.some(r => r.pt === 0x142 && r.ops.includes('set data1')) || !pw.zoneReaders.includes(0x48))
          fail('items', 'the class readers were not found (the stone door, the stairs to ChangeZone, the bomb writing). Found ' + pw.readers.length);
        else {
          ctx.propWordData(1, '7');
          html = walk(REGISTRY.get('sheetGrid'));
          if (!/Data1 is the enchantment/.test(html) || !/counts as magical/.test(html) || !/followed by <b[^>]*>7<\/b> for Data1 \(in decimal\)/.test(html))
            fail('items', 'the mace at Data1 7 does not show the byte as its enchantment and what the cheat prompts for');
          else {
            ctx.showItemDetail(95); ctx.propWordData(1, '3');
            html = walk(REGISTRY.get('sheetGrid'));
            if (!/Examine shows “It has an extremely sharp edge\.”/.test(html)) fail('items', 'the dagger at Data1 3 does not quote its Examine line');
            else if (!/The aspect is nowhere in this class’s script<\/b>\. At any aspect it is the same dagger in every number/.test(html)) fail('items', 'the dagger’s page is without the word that its aspect is never read');
            else if ((function () { ctx.renderItemSheet(); const h = walk(REGISTRY.get('sheetGrid')); return !/Weapons &amp; Armor<\/span><span class="groupNote">Weapons, launchers, ammunition, armor, and shields\./.test(h) || !/Containers<\/span><span class="groupNote">Anything that contains other things/.test(h) || !/Carried Goods<\/span><span class="groupNote">Everything else the hero can carry/.test(h); })()) fail('items', 'the Items dividers do not say what puts an item under each');
            else if ((function () { ctx.showItemDetail(213); ctx.propWordSet(1); const h = walk(REGISTRY.get('sheetGrid')); return !/The aspect is in this class’s script<\/b> \(2 places\)/.test(h) || !/Eating it feeds <b[^>]*>\+8<\/b> and the eater says “Yetch!”/.test(h); })()) fail('items', 'the mushroom steak at aspect 1 does not show its class reads the aspect, what the dried jellyfish feeds and what the eater says');
            else if ((function () { ctx.showItemDetail(0x1F); ctx.propWordSet(4); const h = walk(REGISTRY.get('sheetGrid')); return !/As a drink it is the <b[^>]*>Antidote Potion<\/b>: clears Poisoned/.test(h); })()) fail('items', 'the potion at aspect 4 does not show the Antidote');
            else console.log(`  items: in the word block the mace at 8 is 0x205E the flail, and so is the spear at 2. Data1 is the enchantment (the bytes are read in ${pw.scripts} scripts, ${pw.readers.length} classes), 7 on one placed sword`);
          }
        }
      }
    }
  }
} catch (e) { fail('items', e); }

// Galleries decode lazily now, so "the cells exist" is no longer evidence that
// anything was decoded. Check the tally the gallery itself reports.
try {
  ctx.showCategory('141');
  const line = REGISTRY.get('output').textContent;
  const m = /Gallery: (\d+) decoded, (\d+) errors/.exec(line);
  if (!m) fail('lazy gallery', 'no decode tally in. Found ' + line.slice(0, 90));
  else if (Number(m[1]) === 0) fail('lazy gallery', 'no tile was decoded — is the observer firing? ' + line.slice(0, 90));
  else if (/still off screen/.test(line)) fail('lazy gallery', 'tiles left undecoded: ' + line.slice(0, 90));
  else console.log(`  lazy gallery: ${m[1]} decoded tiles, ${m[2]} errors, none left pending`);
} catch (e) { fail('lazy gallery', e); }

// The resource fork: the other half of the Cythera Data file. Its Delver-only
// types need this viewer's tile system to mean anything, which is why they are
// here rather than in resource_fork_browser.html.
if (!rsrcFork) {
  console.log('  resource fork: not extracted beside the data fork — skipped');
} else try {
  const fork = ctx.CYTHERA_RSRC;
  if (!fork) fail('resource fork', 'was passed in but never opened');
  else {
    const inv = ctx.rsrcInventory();
    const list = ctx.rsrcPatternList();
    if (!list.length) fail('resource fork', 'no stamps or brushes found');
    else {
      // Every tile of every stamp should resolve to real artwork and have a
      // name in F004 -- that is the check that the format is read right, and it
      // is what distinguishes a decoded stamp from 64 plausible numbers.
      let tiles = 0, drawn = 0, named = 0;
      for (const it of list) {
        for (const t of it.pat.tiles) {
          tiles++;
          const img = ctx.resolveTileImage(t);
          if (img && img.length) drawn++;
          if (ctx.terrainNameFor(t)) named++;
        }
      }
      if (drawn !== tiles) fail('resource fork', `${tiles - drawn} of ${tiles} stamp/brush tiles resolve to no artwork`);
      else if (named !== tiles) fail('resource fork', `${tiles - named} of ${tiles} tiles are without a terrain name`);
      else console.log(`  resource fork: ${fork.total()} resources, ${list.length} stamps and brushes, ` +
                       `all ${tiles} tiles resolve and are named`);
      // The gallery, and a detail view reachable by URL.
      ctx.showCategory('RSRC');
      const galleryText = REGISTRY.get('output').textContent || '';
      if (!/Resource fork: /.test(galleryText)) fail('resource fork', 'the wrong text in the gallery. Found ' + galleryText.slice(0, 80));
      /* The displacement filters (25 September 2026): seven FILT resources
         read as a period, a color set and frames of offsets, each joined to
         the tiles 0xF016 names for it. FILT 128 is the water: six frames,
         stepped every tick, 28 colors, on the 72 water and shore tiles;
         FILT 132 is on no tile. There is a card for each on the sheet. */
      const filters = ctx.rsrcDisplacementFilters();
      const f128 = filters.find(f => f.entry.id === 128), f132 = filters.find(f => f.entry.id === 132);
      const sheetHtml = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
      if (filters.length !== 7) fail('displacement filters', filters.length + ' filters read, expected 7');
      else if (!f128 || f128.period !== 0 || f128.frames !== 6 || f128.mask.length !== 28 || f128.tiles.length !== 72 || !f128.tiles.every(t => /^(water|shore)$/.test(ctx.terrainNameFor(t) || '')))
        fail('displacement filters', 'FILT 128 is not the water filter. Found ' + JSON.stringify(f128 && [f128.period, f128.frames, f128.mask.length, f128.tiles.length]));
      else if (!f132 || f132.tiles.length !== 0 || f132.period !== 1 || f132.frames !== 8) fail('displacement filters', 'FILT 132 is not the unused eight-frame filter. Found ' + JSON.stringify(f132 && [f132.period, f132.frames, f132.tiles.length]));
      else if (!/Displacement filters/.test(sheetHtml) || !/shore ×64/.test(sheetHtml) || (sheetHtml.match(/FILT \d+/g) || []).length < 7) fail('displacement filters', 'the sheet is without a card for each filter with its tiles');
      else console.log(`  displacement filters: 7 read. 128 ripples ${f128.tiles.length} water and shore tiles over ${f128.mask.length} colors in ${f128.frames} frames, 132 is on no tile, and each is on the sheet`);
      const stamp = list.find(i => i.type === 'eSTM');
      ctx.location.hash = `#c=RSRC&d=rsrc:eSTM:${stamp.entry.id}`;
      if (!ctx.applyDeepLink()) fail('resource fork', 'the deep link to a stamp was not applied');
      else if (!ctx.DETAIL_VIEW || ctx.DETAIL_VIEW.id !== 'eSTM:' + stamp.entry.id)
        fail('resource fork', 'deep link landed on ' + JSON.stringify(ctx.DETAIL_VIEW));
      else console.log(`  resource fork: #c=RSRC&d=rsrc:eSTM:${stamp.entry.id} reopens that stamp`);
      ctx.location.hash = '';

      // The rest of the fork -- the ordinary Mac types, decoded by
      // js/mac-rsrc-types.js. A gallery that quietly decodes nothing looks
      // exactly like one that works, so count the results rather than
      // trusting the view.
      let drawable = 0, textual = 0, undecoded = 0;
      for (const it of ctx.macRsrcList(fork)) {
        const arts = ctx.rsrcArtifacts(fork, it.type, it.entry);
        if (arts.some(a => a.canvas && a.canvas.width)) drawable++;
        else if (arts.some(a => a.text)) textual++;
        else undecoded++;
      }
      if (!drawable || !textual)
        fail('mac resources', `${drawable} drawable, ${textual} textual — a decoder set this empty is broken`);
      else console.log(`  mac resources: ${drawable} drawn, ${textual} read as text, ` +
                       `${undecoded} with no decoder for their type`);
      ctx.showCategory('MACRSRC');
      const macText = REGISTRY.get('output').textContent || '';
      if (!/resource fork: /.test(macText)) fail('mac resources', 'the wrong text in the gallery. Found ' + macText.slice(0, 80));
      // Grouped by kind: a heading per kind that has members, in the
      // table's order, and every type in the fork is there.
      const heads = (REGISTRY.get('sheetGrid').children || []).filter(c => c.className === 'propHead').map(c => c.textContent);
      if (heads.length < 5) fail('mac resources', 'the fork gallery is not grouped by kind. Found ' + heads.join(' / '));
      else console.log('  mac resources: grouped as ' + heads.map(h => h.split(' (')[0]).join(', '));
      // The page's face, from the file: sfntToTrueType has run on the
      // fork's sfnt and produced a font with the table a browser requires.
      const ttf = ctx.GAME_FONT_TTF;
      if (!ttf || !ttf.length) fail('game font', 'no TrueType was made from the fork. Found ' + ctx.GAME_FONT_STATE);
      else {
        const n = (ttf[4] << 8) | ttf[5]; const tags = [];
        for (let i = 0; i < n; i++) { const p = 12 + i * 16; tags.push(String.fromCharCode(ttf[p], ttf[p + 1], ttf[p + 2], ttf[p + 3])); }
        const sorted = tags.every((t, i) => !i || tags[i - 1] < t);
        // And a Unicode cmap subtable: there is only a Mac Roman one in the
        // resource,
        // and a browser given that alone drew ASCII and lost the rest.
        const ci = tags.indexOf('cmap');
        const cp = ci >= 0 ? ((ttf[12 + ci*16 + 8] << 24) | (ttf[12 + ci*16 + 9] << 16) | (ttf[12 + ci*16 + 10] << 8) | ttf[12 + ci*16 + 11]) >>> 0 : -1;
        let unicode = false;
        if (cp >= 0) { const nsub = (ttf[cp + 2] << 8) | ttf[cp + 3]; for (let i = 0; i < nsub; i++) if (((ttf[cp + 4 + i*8] << 8) | ttf[cp + 5 + i*8]) === 3) unicode = true; }
        if (!tags.includes('OS/2') || !tags.includes('glyf') || !sorted || !unicode) fail('game font', 'tables ' + tags.join(' ') + (unicode ? '' : ', no Unicode cmap'));
        else console.log(`  game font: ${ttf.length} bytes, ${n} tables in order, OS/2 and a Unicode cmap added`);
      }
      // The editor's zone list, out of STR# 135, gives names to the maps the scripts
      // only describe -- and by the map number, not the list index.
      const ez = ctx.loadEditorZoneNames();
      if (ez[3] !== 'LKH' || !/Tomb/.test(ez[25] || '') || ez[1] !== 'World')
        fail('editor zone names', 'misaligned: 1=' + ez[1] + ' 3=' + ez[3] + ' 25=' + ez[25]);
      else console.log(`  editor zone names: ${Object.keys(ez).length} maps named; 0x8019 is “${ez[25]}” beside the script's “${ctx.zoneNameFor(0x8019)}”`);
      // The two-fork views are drawn from this fork alone when the
      // application's is not here, and say so rather than drawing nothing.
      for (const v of ['SCREENS', 'FONTS', 'STRINGS']) {
        ctx.showCategory(v);
        const cells = (REGISTRY.get('sheetGrid').children || []).filter(c => c.className === 'cell').length;
        const txt = REGISTRY.get('output').textContent || '';
        if (!cells || !/Cythera Data/.test(txt)) fail('fork view ' + v, cells + ' cells. Showed: ' + txt.slice(0, 90));
      }
      const pict = ctx.macRsrcList(fork).find(i => i.type === 'PICT');
      ctx.location.hash = `#c=MACRSRC&d=macrsrc:PICT:${pict.entry.id}`;
      if (!ctx.applyDeepLink()) fail('mac resources', 'the deep link to a PICT was not applied');
      else if (!ctx.DETAIL_VIEW || ctx.DETAIL_VIEW.id !== 'PICT:' + pict.entry.id)
        fail('mac resources', 'deep link landed on ' + JSON.stringify(ctx.DETAIL_VIEW));
      else console.log(`  mac resources: #c=MACRSRC&d=macrsrc:PICT:${pict.entry.id} reopens that picture`);
      ctx.location.hash = '';
      /* A picture replaced from a PNG (Replace with a PNG, 21 October 2026):
         PICT 139's pixels with a block painted in, as an RGBA PNG made
         here, go into the fork; on the picture's page are then Put the Original
         Back and the PNG's name, Your Patch counts it, Replacement Files
         has the new fork, and Put the Original Back puts the shipped bytes
         back. image_write_check.mjs covers the packing over every picture. */
      try {
        const png = (W, H, rgba) => {
          const chunk = (tag, body) => { const len = Buffer.alloc(4); len.writeUInt32BE(body.length); const tb = Buffer.concat([Buffer.from(tag), body]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(tb)); return Buffer.concat([len, tb, crc]); };
          const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
          const raw = Buffer.alloc((W * 4 + 1) * H);
          for (let y = 0; y < H; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * W * 4, W * 4).copy(raw, y * (W * 4 + 1) + 1);
          return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
        };
        const was = peek(`(() => { const e = CYTHERA_RSRC.resourcesByType.PICT.find(x => x.id === 139); const d = CYTHERA_RSRC.dataOf('PICT', e); const r = decodePict(d); return { d, W: r.width, H: r.height, px: r.canvas._px.data }; })()`);
        const px = new Uint8Array(was.px);
        for (let y = 10; y < 20; y++) for (let x = 60; x < 90; x++) px.set([0, 0, 0], (y * was.W + x) * 4);
        ctx.SMOKE_PNG = png(was.W, was.H, px);
        const r = peek(`(() => {
          replaceForkImage('data', 'PICT', 139, window.SMOKE_PNG, 'smoke.png');
          showMacRsrcDetail('PICT', 139, 'data');
          const text = (function all(el) { return (el.textContent || '') + (el.children || []).map(all).join(''); })(document.getElementById('sheetGrid'));
          const now = CYTHERA_RSRC.dataOf('PICT', CYTHERA_RSRC.resourcesByType.PICT.find(x => x.id === 139));
          const drawn = decodePict(now).canvas._px.data;
          const ed = basketEdits();
          const keep = new Set(APPFIX_STATE.off); APPFIX_STATE.off = new Set(APP_FIXES.map(f => f.id));
          const files = basketFiles();
          APPFIX_STATE.off = keep;
          const inFiles = !!files && (() => { const f = openResourceFork(files.entries[0].rsrc); const d = f.dataOf('PICT', f.resourcesByType.PICT.find(x => x.id === 139)); return d.length === now.length && d.every((x, i) => x === now[i]); })();
          forkPictureRestore('data', 'PICT', 139);
          const back = CYTHERA_RSRC.dataOf('PICT', CYTHERA_RSRC.resourcesByType.PICT.find(x => x.id === 139));
          return { buttons: /Replace with a PNG/.test(text) && /Put the Original Back/.test(text) && /Replaced with smoke\.png/.test(text),
                   drawn: Array.from(drawn), counted: ed.fork.includes('PICT 139'), inFiles, back: Array.from(back), left: RSRC_PICTURES.size,
                   note: (document.getElementById('patchBarNote') || {}).textContent || '' };
        })()`);
        const sameAs = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
        if (!r.buttons) fail('picture replaced', 'the picture\u2019s page is without Replace with a PNG and Put the Original Back, or without the PNG name');
        else if (!sameAs(r.drawn, Array.from(px))) fail('picture replaced', 'the replaced picture does not draw the PNG');
        else if (!r.counted) fail('picture replaced', 'Your Patch does not count the picture');
        else if (!r.inFiles) fail('picture replaced', 'Replacement Files does not have the new picture. Found ' + r.note);
        else if (!sameAs(r.back, Array.from(was.d)) || r.left) fail('picture replaced', 'Put the Original Back did not put back the shipped bytes');
        else console.log('  picture replaced: PICT 139 from a PNG with a block painted in, drawn as the PNG, counted in Your Patch, in Replacement Files, and the shipped bytes back after that');
      } catch (e) { fail('picture replaced', e); }
    }
  }
} catch (e) { fail('resource fork', e); }

// Roofs: a toggle that draws nothing is indistinguishable from a toggle that
// works, so check the tile count the layer reports rather than that it ran.
try {
  ctx.showCategory('127');
  let roofed = 0, tiles = 0;
  for (const [resid] of (ctx.CUR_RESIDS || [])) {
    ctx.openResource(resid);
    const cm = ctx.CUR_MAP;
    if (!cm || !cm.roofSections || !cm.roofSections.length) continue;
    roofed++;
    ctx.toggleRoofs(true);
    tiles += cm.roofTilesDrawn || 0;
    if (!cm.roofTilesDrawn) fail('roofs', `0x${resid.toString(16).toUpperCase()} has ` +
      `${cm.roofSections.length} roof sections but drew no tiles`);
    ctx.toggleRoofs(false);
    if (cm.roofTilesDrawn) fail('roofs',
      `0x${resid.toString(16).toUpperCase()} still drew ${cm.roofTilesDrawn} roof tiles with the toggle off`);
  }
  if (!roofed) fail('roofs', 'no roof sections on any map');
  else console.log(`  roofs: ${roofed} roofed maps, ${tiles} tiles drawn with the toggle on`);
} catch (e) { fail('roofs', e); }

// Walls off has to actually take walls away. On most indoor maps they are
// prop-list records; on Land King Hall every one of them is a faux prop drawn
// by the terrain tile, which is why the toggle used to do nothing there.
try {
  ctx.showCategory('127');
  let checked = 0, noop = [];
  for (const [resid] of (ctx.CUR_RESIDS || [])) {
    ctx.openResource(resid);
    const cm = ctx.CUR_MAP;
    if (!cm) continue;
    const before = cm.propCount;
    ctx.toggleWalls(false);
    const hidden = cm.wallsHidden || 0;
    ctx.toggleWalls(true);
    if (cm.wallsHidden) fail('walls', `0x${resid.toString(16).toUpperCase()} still hid ` +
      `${cm.wallsHidden} squares with the toggle back on`);
    checked++;
    if (!hidden) noop.push('0x' + resid.toString(16).toUpperCase());
  }
  console.log(`  walls: ${checked} maps, ${noop.length} with nothing to hide` +
    (noop.length ? ` (${noop.slice(0, 6).join(', ')}${noop.length > 6 ? '…' : ''})` : ''));
  // Land King Hall specifically: the map the bug was reported against.
  ctx.openResource(0x8003);
  ctx.toggleWalls(false);
  if (!(ctx.CUR_MAP && ctx.CUR_MAP.wallsHidden))
    fail('walls', 'Land King Hall hid no wall squares');
  ctx.toggleWalls(true);
} catch (e) { fail('walls', e); }

// The marks on a map: rings sit on the record's square, exits include the open
// edges in the map header, and a rope square is found where there is one.
try {
  ctx.showCategory('127');
  ctx.openResource(0x8002);                       // Odemia: all four edges open
  const edges = ctx.mapExitEdges(0x8002, ctx.CUR_MAP.m);
  if (edges.length !== 4) fail('marks on a map', `${edges.length} open edges on Odemia, expected 4`);
  if (edges.some(e => !e.cells.length)) fail('marks on a map', 'an open edge without squares');
  // The last row or column stood on before a step leaves, as played on 8.5
  // (mapExitEdges): row 1 on the north, the last row on the south.
  const band = side => (edges.find(e => e.side === side) || { cells: [[-1, -1]] }).cells[0];
  const mh = ctx.CUR_MAP.m.height, mw = ctx.CUR_MAP.m.width;
  if (band('N')[1] !== 1 || band('W')[0] !== 1 || band('S')[1] !== mh - 1 || band('E')[0] !== mw - 1)
    fail('marks on a map', `Odemia's edge bands at N ${band('N')}, W ${band('W')}, S ${band('S')}, E ${band('E')}`);
  if (ctx.mapExitSquares(0x8000).length > 32)
    fail('marks on a map', 'zoneport padding is still being read as exits on 0x8000');
  const ropes = ctx.ropeSquares(0x8008);          // Cademia
  if (ropes.size !== 2) fail('marks on a map', `${ropes.size} rope squares on Cademia, expected 2`);
  for (const kind of ['doors', 'secret', 'chest', 'exits']) ctx.toggleMapMarks(kind, true);
  for (const [resid] of (ctx.CUR_RESIDS || []).slice(0, 12)) ctx.openResource(resid);
  const legend = REGISTRY.get('markLegend').innerHTML;
  if (!/hidden ways/.test(legend)) fail('marks on a map', 'the legend is without hidden ways');
  for (const kind of ['doors', 'secret', 'chest', 'exits']) ctx.toggleMapMarks(kind, false);
  console.log('  marks on a map. Edges, zoneports, ropes and the legend are all there');
} catch (e) { fail('marks on a map', e); }

// The selected square has to be visible, not just described, and leaving a map
// and coming back has to land where you left off rather than re-fitting.
try {
  ctx.showCategory('127');
  ctx.openResource(0x8003);
  drainRaf();
  ctx.inspectMapSquare(41, 12);
  if (!ctx.MAP_SEL || ctx.MAP_SEL.tx !== 41) fail('map selection', 'clicking a square set no selection');
  const storedView = ctx.MAP_VIEW_MEMORY[0x8003];
  if (!storedView) fail('map selection', 'opening a map remembered no view for it');
  const zoomed = { ...storedView, scale: storedView.scale * 2 };
  ctx.MAP_VIEW_MEMORY[0x8003] = zoomed;
  ctx.openResource(0x8008); drainRaf();           // go somewhere else
  ctx.openResource(0x8003); drainRaf();           // and back
  if (!ctx.MAP_SEL_MEMORY[0x8003] || ctx.MAP_SEL_MEMORY[0x8003].tx !== 41)
    fail('map selection', 'switching maps threw away the remembered selection');
  if (!ctx.MAP_VIEW_MEMORY[0x8003]) fail('map selection', 'the remembered view was lost');
  else if (Math.abs(ctx.MAP_VIEW_MEMORY[0x8003].scale - zoomed.scale) > 1e-6)
    fail('map selection', 'coming back to a map re-fitted it instead of restoring the zoom');
  ctx.inspectMapSquare(41, 12);
  ctx.clearMapInspector();
  if (ctx.MAP_SEL) fail('map selection', 'closing the inspector left the selection behind');
  if (ctx.MAP_SEL_MEMORY[0x8003]) fail('map selection', 'closing the inspector did not clear the square');
  console.log('  map selection: set, remembered across a map switch, and cleared on close');
} catch (e) { fail('map selection', e); }

// A frame block ends at the next prop type's base tile in the sheet (the
// prop-tile table's boundary, since 20 September 2026), not at the
// sheet's end: prop 0x141 is four crystal balls, and the board, the staves
// and the paintings after them on the sheet are other prop types' frames.
// Until then the block ran to the sheet's end and this pinned the four runs
// by name; that way the sylph's frames were on the gecko's page.
try {
  const base = ctx.getPropTileList()[0x141];
  const info = ctx.spriteFrameInfo(0, 0x141);
  if (info.slots !== 4) fail('frame runs', `0x141 claimed ${info.slots} slots, not the four to the next prop type's base`);
  const runs = ctx.frameRuns(base, info.present);
  const names = runs.map(r => r.name).join('/');
  if (names !== 'crystal ball')
    fail('frame runs', `0x141 came out as ${names}`);
  const own = ctx.framesSharingName(base, ctx.spriteFrameInfo(0, 0x141).present);
  // The hydra's arms (0x116) run over two sheets: the arm class's block is
  // the eight arms' four frames each, and the body's (0x117) is separate.
  const arms = ctx.spriteFrameInfo(0, 0x116), body = ctx.spriteFrameInfo(0, 0x117);
  if (ctx.spriteBlockSize(0x116) !== 32 || arms.present.length !== 32) fail('frame blocks', 'the hydra’s arm class owns ' + ctx.spriteBlockSize(0x116) + ' frames, ' + arms.present.length + ' present, not 32');
  else if (ctx.spriteBlockSize(0x117) > 16) fail('frame blocks', 'the hydra’s body class runs past its sheet');
  // And the program is read for it in a single pass. Until 27 September 2026 every
  // prop type's frame count called exeMonsterKinds for every other prop type
  // and the program was read again each time: the Props tab was half a
  // minute here and about as long on the maintainer's phone. With the
  // arm table and the program's answers dropped, drawing Props must
  // read CreateMonster a single time, no more and no less: none would mean the path was not
  // taken, and more that something stopped keeping the answer.
  {
    let reads = 0;
    const was = ctx.exeOpsNamed;
    ctx.exeOpsNamed = function (name) { if (name === 'TActiveMonster::CreateMonster') reads++; return was(name); };
    ctx.__peek('delete DERIVED.ARM_FRAMES');
    const pef = ctx.appPef(); if (pef) pef.readerMemo = null;
    try { ctx.showCategory('PROPS'); } finally { ctx.exeOpsNamed = was; }
    if (!pef) fail('frame blocks', 'no program open to read the monster kinds from');
    else if (reads !== 1) fail('frame blocks', 'drawing Props read the monster kinds off the program ' + reads + ' times, not once');
    else console.log('  frame blocks: the hydra’s arm class owns 32 frames and its body 16 or fewer, and Props reads the monster kinds off the program once');
  }
  if (own.length !== 4) fail('frame runs', `0x141 claimed ${own.length} frames`);
  const cols = ctx.distinguishingColors(base, own);
  if (!cols || new Set([...cols.values()]).size < 3)
    fail('frame runs', 'the four crystal balls were not distinguished by color');
  console.log(`  frame runs: 0x141 -> ${names}. Balls are ${[...cols.values()].join(', ')}`);
} catch (e) { fail('frame runs', e); }

// A filter box on every gallery, filtering by what the cells actually say.
try {
  for (const cat of ['135', '141', 'ITEMS', 'CHARACTERS']) {
    ctx.showCategory(cat);
    const grid = REGISTRY.get('sheetGrid');
    const all = (grid.children || []).filter(c => c.className && c.className.includes('cell')).length;
    if (!all) continue;
    ctx.setPropFilter('zzzznothing');
    const after = (REGISTRY.get('sheetGrid').children || [])
      .filter(c => c.className && c.className.includes('cell') && c.style.display !== 'none').length;
    if (after) fail('gallery filter', `${cat}: ${after} cells survived a nonsense filter`);
    ctx.setPropFilter('');
    const back = (REGISTRY.get('sheetGrid').children || [])
      .filter(c => c.className && c.className.includes('cell') && c.style.display !== 'none').length;
    if (!back) fail('gallery filter', `${cat}: clearing the filter brought nothing back`);
  }
  console.log('  gallery filter: every gallery filters and unfilters');
} catch (e) { fail('gallery filter', e); }

// The map inspector: every square a prop was drawn on must name that prop.
try {
  ctx.showCategory('127');
  const maps = (ctx.CUR_RESIDS || []).slice(0, 8);
  let mapsWithProps = 0, probes = 0, named = 0, withPeople = 0;
  for (const [resid] of maps) {
    ctx.openResource(resid);
    const cm = ctx.CUR_MAP;
    if (!cm || !cm.props || !cm.props.length) continue;
    mapsWithProps++;
    for (const p of cm.props.slice(0, 20)) {
      const [tx, ty] = p.cells[0];
      ctx.inspectMapSquare(tx, ty);
      const html = REGISTRY.get('mapInspect').innerHTML;
      probes++;
      if (html.includes('record ' + p.rec.index)) named++;
      if (html.includes('Dossier')) withPeople++;
    }
  }
  // v1.45.0: a link to a coordinate lands on it -- centered, ringed,
  // and zoomed to a legible square -- once the map has settled, whichever
  // path opened it. The stub queues animation frames without running them,
  // so the opener's stamp never comes here and the landing follows the
  // fallback wait, which is the case of a map that is opened by another
  // path.
  {
    ctx.showSquareOnMap(0x8001, 10, 12);
    await new Promise(r => setTimeout(r, 1500));
    const sel = ctx.__peek('window.MAP_SEL'), cm = ctx.__peek('window.CUR_MAP');
    const sc = ctx.__peek('mapView.scale');
    if (!cm || cm.resid !== 0x8001 || !sel || sel.tx !== 10 || sel.ty !== 12 || sc * cm.TS < 20)
      fail('map landing', 'showSquareOnMap did not land on (10,12) of 0x8001 at a legible zoom. Found ' + JSON.stringify([cm && cm.resid, sel, sc, cm && cm.TS]));
    else console.log(`  map landing: 0x8001 (10,12) ringed at ${Math.round(sc * cm.TS)} px a square`);
  }
  // v1.48.0: a grid on the Zones tab, drawn on the mark layer.
  // The mark layer is drawn for the landing's ring whatever is in the grid,
  // so the count is of the starts of the grid's lines: a square edge per
  // row
  // and column when it is on, none of them when it is off.
  {
    const cm = ctx.__peek('window.CUR_MAP');
    const count = on => {
      ctx.toggleMapMarks('grid', on);
      const mc = ctx.document.getElementById('markLayer');
      if (!mc) return -1;
      const c = mc.getContext('2d'); let n = 0; const orig = c.moveTo; c.moveTo = function () { n++; };
      ctx.drawMapMarks(); c.moveTo = orig; return n;
    };
    const off = count(false), on = count(true), minLines = Math.round(cm.width / cm.TS) + Math.round(cm.height / cm.TS) + 2;
    ctx.toggleMapMarks('grid', false);
    if (on - off < minLines) fail('map grid', 'the grid did not draw a line per square edge. Found ' + JSON.stringify({ off, on, minLines }));
    else console.log('  map grid: ' + (on - off) + ' starts of a line over ' + Math.round(cm.width / cm.TS) + 'x' + Math.round(cm.height / cm.TS) + ' squares, none with it off');
  }
  if (!mapsWithProps) fail('map inspector', 'no props on any map');
  else if (named !== probes) fail('map inspector', `${probes - named} of ${probes} squares did not show their prop`);
  else console.log(`  map inspector: ${probes} prop squares on ${mapsWithProps} maps, all named`);

  // Characters stand where their schedule puts them, which is not where the
  // prop list puts anything, so they need a separate probe.
  let peopleProbes = 0, peopleNamed = 0, peopleFaced = 0;
  for (const [resid] of maps) {
    ctx.openResource(resid);
    const cm = ctx.CUR_MAP;
    if (!cm) continue;
    const people = ctx.charactersOnLevel(cm.level, 12);
    for (const c of people.slice(0, 8)) {
      ctx.inspectMapSquare(Math.round(c.x), Math.round(c.y));
      const html = REGISTRY.get('mapInspect').innerHTML;
      peopleProbes++;
      if (html.includes('Dossier') && html.includes('showCharacterDetail(' + c.index + ')')) peopleNamed++;
      if (html.includes('class="inspFace"')) peopleFaced++;
    }
  }
  if (!peopleProbes) fail('map inspector', 'no scheduled characters found on any of the first maps');
  else if (peopleNamed !== peopleProbes) fail('map inspector', `${peopleProbes - peopleNamed} of ${peopleProbes} inhabited squares did not link the character`);
  else if (!peopleFaced) fail('map inspector', 'no inhabited square showed the character’s portrait');
  else console.log(`  map inspector: ${peopleProbes} inhabited squares, all linked to their dossier, ${peopleFaced} with a portrait`);
  // A square outside everything must say so rather than throw.
  ctx.inspectMapSquare(0, 0);
  ctx.clearMapInspector();
} catch (e) { fail('map inspector', e); }

// Deep links round-trip: a URL must reopen exactly what it named.
try {
  ctx.showCategory('135');
  ctx.openResource(0x8801);
  const link = ctx.currentSelectedResid();
  if (link !== 0x8801) fail('deep link', 'selected resid came back as ' + link);

  ctx.showCategory('144');                       // somewhere else entirely
  ctx.location.hash = '#c=135&r=8801';
  if (!ctx.applyDeepLink()) fail('deep link', '#c=135&r=8801 was not applied');
  else if (ctx.currentSelectedResid() !== 0x8801) fail('deep link', 'landed on 0x' + (ctx.currentSelectedResid() || 0).toString(16));

  ctx.location.hash = '#9101';                   // bare id, category unstated
  if (!ctx.applyDeepLink()) fail('deep link', 'bare #9101 was not applied');
  else if (ctx.currentSelectedResid() !== 0x9101) fail('deep link', 'bare id landed on 0x' + (ctx.currentSelectedResid() || 0).toString(16));

  ctx.location.hash = '#c=CHARACTERS&d=char:3';  // a dossier
  if (!ctx.applyDeepLink()) fail('deep link', 'dossier link was not applied');
  else {
    const d = ctx.DETAIL_VIEW;
    if (!d || d.kind !== 'char' || d.id !== 3) fail('deep link', 'dossier state is ' + JSON.stringify(d));
  }
  // Landing on a link: the archive load itself must honor the hash the page
  // was opened with, not the default category it renders on the way in.
  ctx.location.hash = '#c=144&r=9103';
  ctx.parseArchiveBytes(archive, 'Cythera Data (arrived on a link)', { via: 'data fork' });
  readoptApp();                                   // as the installer path would
  if (ctx.currentSelectedResid() !== 0x9103)
    fail('deep link', 'opening with #c=144&r=9103 landed on 0x' + (ctx.currentSelectedResid() || 0).toString(16));
  ctx.location.hash = '';
} catch (e) { fail('deep link', e); }

/* The listing toggle: is it where the listing is? Is the text different in
 * each state?
 *
 * This exists because the maintainer opened the site after the three-state
 * toggle shipped and could not find it, and NOTHING in the suite could say
 * whether it was there. `css_check` had proved its classes were styled,
 * `verify_viewer` that `setScriptFold` was a declared function, and the fold and
 * structure checks that both renderers were right over the whole archive -- and
 * not one of them touched the row of buttons in front of them. A feature whose
 * every part is checked and whose way in is not is a feature nobody can use.
 *
 * It was there, and it was in the wrong place: a row inside the script view
 * panel, which sits ABOVE the Decoded / Strings / Hex tab bar while the listing
 * it controls is below it. So this asserts WHERE as well as whether -- the row
 * has to be `#listingSwitch`, which is the element between the tab bar and the
 * pane, beside the `Show as` switch that was already there. Checking only that
 * the buttons exist somewhere is what let the first version ship unfindable.
 *
 * And each state must produce DIFFERENT text from the other two, which is the
 * clause with teeth: with the raw listing behind all three buttons
 * everything else here is clean.
 */
try {
  ctx.showCategory('0');                         // Global Symbols & Scripts
  const first = (ctx.CUR_RESIDS || [])[0];
  if (!first) fail('listing toggle', 'no resource in a script category to open');
  else {
    /* Hide it first and require opening a script to reveal it. The markup has
       `display:none` but the DOM stub does not parse an inline style attribute,
       so a fresh element reads as `''` and a test for `'none'` can never fire,
       and it never did: without the line for showing the switch in
       paintDecodedPane there was no failure at all. Setting the sentinel
       makes the assertion
       about what the page DOES rather than about its starting state. */
    const sw = ctx.document.getElementById('listingSwitch');
    if (!sw) fail('listing toggle', 'there is no #listingSwitch in the markup');
    else {
      // Structured is what a first visit opens on (23 September 2026).
      if (ctx.SCRIPT_FOLD !== 'structured') fail('listing toggle', 'the listing a visit opens on is ' + ctx.SCRIPT_FOLD + ', not structured');
      sw.style.display = 'none';
      ctx.openResource(first[0]);
      if (sw.style.display === 'none')
        fail('listing toggle', 'the listing switch is still hidden after a script is opened');
      // Folded left the row the same day; its renderer stays under Structured.
      for (const id of ['listStructured', 'listRaw', 'listHex'])
        if (!ctx.document.getElementById(id)) fail('listing toggle', 'no #' + id + ' button');

      const texts = {};
      for (const mode of [false, 'structured']) {
        ctx.setScriptFold(mode);
        texts[String(mode)] = ((ctx.LAST_DECODED && ctx.LAST_DECODED.text) || '');
        const expected = mode === false ? 'listRaw' : 'listStructured';
        for (const id of ['listRaw', 'listStructured']) {
          const b = ctx.document.getElementById(id);
          const on = b && b.className && /\bactive\b/.test(b.className);
          if ((id === expected) !== !!on)
            fail('listing toggle', id + ' active is ' + !!on + ' with ' + String(mode) + ' in hand');
        }
      }
      ctx.setScriptFold(false);
      const [raw, structured] = [texts['false'], texts['structured']];
      if (!raw.trim() || !structured.trim()) fail('listing toggle', 'a listing is empty');
      if (raw === structured) fail('listing toggle', 'the structured listing is identical to the raw one');

      /* And it must be out of sight for a resource that is not a script, or it
         is a control over nothing. Effective visibility, not its `display`:
         for a tile sheet the whole `#textPreview` around it is hidden, and so is
         the `Show as` switch beside it, and asserting the inner
         element's style reported a fault that was not one. */
      ctx.showCategory('141');
      const tile = (ctx.CUR_RESIDS || [])[0];
      if (tile) {
        ctx.openResource(tile[0]);
        const s2 = ctx.document.getElementById('listingSwitch');
        const host = ctx.document.getElementById('textPreview');
        const hidden = (s2 && s2.style.display === 'none') || (host && host.style.display === 'none');
        if (!hidden) fail('listing toggle', 'the listing switch is still on screen for a tile sheet');
      }
    }
  }
} catch (e) { fail('listing toggle', e); }

/* A script's page on the Functions tab (22 September 2026). Four
 * things, each of which shipped broken with every other check green:
 *
 *   - After leaving the World for a numbered gallery the panel is back.
 *   The
 *     category change drew the gallery without passing setMode, which is
 *     where the atlas was once put away, so the tab lit and the world stayed
 *     on screen. The sentinel is set here because in the stub no stylesheet
 *     and no inline style attribute is read: without it `display` is '' in
 *     every case, and the assertion could not fail.
 *   - Under Functions a script is first shown as code, under Text as
 *   words,
 *     and a script's only control is the one row above whichever is showing.
 *     Nearly every script subindex can hold dialogue, and every one of them
 *     opened on its strings with the code behind a button and three rows of
 *     switches standing over no pane.
 *   - A ring from a figure is on the line in the folded listing too. The
 *     ring read only the raw gutter, and the listing chosen is remembered.
 *   - The folded listings link the resources they call. They spell a call
 *     `0x904(...)` or `CastSpell(...)`, which the raw listing's patterns never
 *     matched, so the Linked switch did nothing in two of its three states.
 */
try {
  const ap = ctx.document.getElementById('atlasPanel');
  ap.style.display = 'block';
  ctx.showCategory('8');
  if (ap.style.display !== 'none') fail('script page', 'opening a gallery from the World leaves the world on screen');

  const shown = id => ctx.document.getElementById(id).style.display !== 'none';
  ctx.setScriptFold(false);
  ctx.showCategory('25');                        // Functions > Actions, the skills and spells
  ctx.openResource(0x1A13);                      // Awaken, which has words to show
  if (!shown('textContent') || shown('dlgWrap'))
    fail('script page', 'a script under Functions does not open on its code');
  if (shown('viewTabs')) fail('script page', 'the Decoded / Strings / Hex bar is there beside the row of a script');
  if (!ctx.document.getElementById('dlgWrap').innerHTML) fail('script page', 'Awaken has no Text to switch to');
  ctx.setScriptPane('text');
  if (shown('textContent') || !shown('dlgWrap')) fail('script page', 'there are no words after a click on the Text button');
  ctx.jumpToResource(0x180B);                    // Naxos, under Text > Dialogue
  if (!shown('dlgWrap') || shown('textContent'))
    fail('script page', 'a conversation under Text does not open on its words');
  const head = ctx.document.getElementById('scriptView');
  if (!/0x1(80B|A13)/i.test(head.innerHTML) || head.style.display === 'none')
    fail('script page', 'the script head is not built and shown');
  /* The raw listing on a script's page (dvmRender's `shown`): the
     dispatch table's name in a note on an object's header, and a line at
     each jump's target, written as the jump writes it. Directed Nexus's Use
     (0x1A00, at 0xC4) jumps to 0x00F5, which is 0x31 in its gutter. The
     targets of a `then` and of a switch's cases are links, and following
     one rings the op under its line. */
  ctx.setScriptFold(false);
  ctx.jumpToResource(0x1A00);
  const rawPane = ctx.document.getElementById('textContent').innerHTML;
  if (!/\nfunction obj_00C4\(1 args, 0 locals\) \{   \/\/ Use\n/.test(rawPane))
    fail('script page', 'the header of 0x1A00\'s Use in the raw listing is without a name');
  if (!/\n  0x00F5:\n  0031      return\n/.test(rawPane))
    fail('script page', 'there is no line 0x00F5 in the raw listing over the target op of the jump');
  if (!/then -&gt; <a [^>]*ringListingAt\(245\)[^>]*>0x00F5<\/a>/.test(rawPane))
    fail('script page', 'the raw listing\'s then -> 0x00F5 is not a link');
  ctx.ringListingAt(0xF5);
  const rawHit = /class="listingHit">([^\n]*)/.exec(ctx.document.getElementById('textContent').innerHTML);
  if (!rawHit || !/^  0031      return/.test(rawHit[1]))
    fail('script page', 'the wrong ring after a click on 0x00F5 in the raw listing. Found ' + (rawHit ? '"' + rawHit[1].slice(0, 40) + '"' : 'nothing'));
  ctx.jumpToResource(0xE95);
  if (!/cases \( <a [^>]*ringListingAt\(21\)[^>]*>0x0015<\/a>, <a [^>]*ringListingAt\(25\)[^>]*>0x0019<\/a>/.test(ctx.document.getElementById('textContent').innerHTML))
    fail('script page', 'the cases of 0xE95\'s switch are not links in the raw listing');

  ctx.setScriptFold('structured');
  ctx.jumpToScriptAt(0x987, 0x34);
  // The line itself, not only a ring: with the absolute gutter unread, the ring
  // falls back to the function's header line and is still a ring.
  const ringed = /class="listingHit">([^\n]*)/.exec(ctx.document.getElementById('textContent').innerHTML);
  if (!ringed || !/^    0034  /.test(ringed[1]))
    fail('script page', 'the wrong ring in the folded listing. Found ' + (ringed ? '"' + ringed[1].slice(0, 40) + '"' : 'nothing') + ', not the line at 0x34');
  ctx.setScriptFold('structured');
  const pane = ctx.document.getElementById('textContent').innerHTML;
  // 0x904 by its id, or by the AI's name for it when the application is open.
  if (!/<a class="reflink"[^>]*jumpToResource\(2308\)[^>]*>(?:0x904|UsingMeleeWeapon)<\/a>/.test(pane))
    fail('script page', 'the structured listing does not link its call to 0x904');
  ctx.jumpToResource(0x1A13);
  if (!/>CastSpell<\/a>/.test(ctx.document.getElementById('textContent').innerHTML))
    fail('script page', 'the structured listing does not link a named call (CastSpell)');
  /* The view is the same from one script to the next until changed (23
     September
     2026), and separately where scripts are read for their words: Hex chosen
     among the Functions carries over to the next AI action and not to a
     conversation, which opens on its words. */
  ctx.jumpToResource(0x180B);
  ctx.setScriptPane('text');       // a choice made under Text, which Structured above changed
  ctx.jumpToResource(0x987);
  ctx.setScriptPane('hex');
  ctx.navigateResource(1);
  if (!shown('paneHex') || shown('textContent')) fail('script page', 'Hex chosen on one script is not kept for the next');
  ctx.jumpToResource(0x180B);
  if (!shown('dlgWrap')) fail('script page', 'Hex chosen under Functions carried to a conversation under Text');
  ctx.jumpToResource(0x987);
  if (!shown('paneHex')) fail('script page', 'going to Text and back lost the view chosen under Functions');
  ctx.setScriptFold('structured');
  // Its usage rows ("Rules on", "Referenced by") and what it names are below
  // the code, and not in the panel above it as well.
  ctx.jumpToResource(0x987);
  const refs = ctx.document.getElementById('scriptRefs');
  if (!refs || !/Rules on/.test(refs.innerHTML) || !/Names/.test(refs.innerHTML) || refs.style.display === 'none')
    fail('script page', 'what the script is part of and refers to is not below the code');
  if (/Rules on/.test(ctx.document.getElementById('artUsage').innerHTML))
    fail('script page', 'a script\'s usage rows are drawn above the code as well');
  /* A reference lands on its line (23 September 2026): Referenced by opens
     the referring script ringed where it makes the reference, for a label in
     the listing the ring is on its statement, and for a search hit on the
     matched line. */
  const hitLine = () => { const m = /class="listingHit">([^\n]*)/.exec(ctx.document.getElementById('textContent').innerHTML); return m ? m[1] : ''; };
  ctx.jumpToResource(0x904);
  const refJs = /jumpToScriptAt\(2439,(\d+)\)/.exec(ctx.document.getElementById('scriptRefs').innerHTML);
  if (!refJs) fail('script page', 'Referenced by 0x987 on 0x904 is not a link to the line with the call');
  else {
    ctx.jumpToScriptAt(0x987, +refJs[1]);
    if (!/0x904|UsingMeleeWeapon/.test(hitLine())) fail('script page', 'Referenced by rings "' + hitLine().slice(0, 50) + '", not the call to 0x904');
  }
  /* 0x987's loop reads as a for-each since 22 September 2026, its goto out
     of the loop a break, and the step's offset is on the closing brace, so
     a ring on it lands there and not on the break before it. Its `if (!c)
     continue` became a block since 25 September 2026, when a block was
     allowed to leave for its loop's exits: `if (c) { ...; break }`. */
  const t987 = ctx.document.getElementById('textContent').innerHTML;
  // A syscall's name is a link to its handler since v1.380.0 (handlerLink),
  // so the patterns below take the name with or without the link around it.
  if (!/\n    001A  for Var01 in (<a [^>]*>)?Worn(<\/a>)?\(Arg01\) \{\n/.test(t987) ||
      !/\n    0034      if \(Arg01 has MeleeWeapon\) \{\n/.test(t987) || !/\n    003F          (<a [^>]*>)?break(<\/a>)?\n/.test(t987))
    fail('script page', '0x987 does not read as a for loop with an if holding a break');
  // The break is a link to where it goes, the statement after the loop.
  if (!/ringListingAt\(81\)[^>]*>break</.test(t987))
    fail('script page', 'the break in 0x987 is not a link to 0x51');
  ctx.ringListingAt(0x51);
  if (!/^    0051  if/.test(hitLine())) fail('script page', 'following the break in 0x987 rings "' + hitLine().slice(0, 50) + '"');
  ctx.ringListingAt(0x42);
  if (!/^    0042  \}/.test(hitLine())) fail('script page', 'a ring on the step of 0x987 lands on "' + hitLine().slice(0, 50) + '", not the closing brace');
  /* A number the file or the page can name is named in a comment at the end of
     its line: a sound, with a link to it; a To Do line, read in the array
     AddQuest points into (Ake, 0x1820, has slot 10 show line 114, which is
     the scenario's slip); a status flag. And a negative byte is printed as the
     negative number it is, as the raw listing's note shows. */
  ctx.jumpToResource(0x1A00);
  const t1A00 = ctx.document.getElementById('textContent').innerHTML;
  if (!/PlaySound(<\/a>)?\(48, [^\n]*\/\/ sound 48[^\n]*jumpToResource\(37168\)/.test(t1A00))
    fail('script page', 'the sound in 0x1A00 is not named in a comment with a link to 0x9130');
  // The wiki's label for 0x9130 and the board's name for status flag 9 are
  // typed-in tables. They must not reach these comments.
  // A zoneport by the title in its zone's entry script, a prop type by the
  // file's name for its base tile (0xF004).
  ctx.jumpToResource(0x1001);
  if (!/teleport(<\/a>)?\(13, 141, 0\)   \/\/ zoneport 141: Cythera/.test(ctx.document.getElementById('textContent').innerHTML))
    fail('script page', 'the zoneport 0x1001 changes to is not named from the file');
  ctx.jumpToResource(0xD09);
  if (!/addinv(<\/a>)?\(Arg00, 130, [^\n]*\/\/ prop type 130: obol/.test(ctx.document.getElementById('textContent').innerHTML))
    fail('script page', 'the prop type 0xD09 creates is not named from the file');
  ctx.setBuiltinLabels(true);
  for (const rid of [0x1A00, 0xA04]) {
    ctx.jumpToResource(rid);
    const t = ctx.document.getElementById('textContent').innerHTML;
    if (/\/\/[^\n]*(poison|Directed Nexus)/.test(t)) fail('script page', 'a hand-typed name reached a comment in 0x' + rid.toString(16));
  }
  ctx.jumpToResource(0x1820);
  if (!/AddToDo(<\/a>)?\(10, [^\n]*\/\/ To Do 10: (&quot;|")Ask Thuria about Iron Mine/.test(ctx.document.getElementById('textContent').innerHTML))
    fail('script page', 'the To Do line Ake (0x1820) adds is not named');
  /* A member read is named (`class_member 0x3400` is Lockable's first word),
     a resource that is one function is headed with the name its callers use,
     and not linked to itself, and a helper the raw listing leaves as an id is
     called by its id, as a link: 0x98C calls 0xF13. The page's name for
     that helper (IsMet) was written by hand, and these listings name nothing
     the game's files do not (the maintainer's rule of 22 September 2026). */
  ctx.jumpToResource(0xE49);
  if (!/Arg00\.Lockable\[0\] \* 5/.test(ctx.document.getElementById('textContent').innerHTML))
    fail('script page', 'the door helper 0xE49 does not read its class member as Lockable[0]');
  ctx.jumpToResource(0x987);
  if (!/\nfunction (?:0x987|[A-Z]\w+)\(Arg00, Arg01, Arg02\) \{/.test(ctx.document.getElementById('textContent').innerHTML))
    fail('script page', '0x987 is not headed function 0x987(...), the name its callers use');
  ctx.jumpToResource(0x98C);
  if (!/jumpToResource\(3859\)[^>]*>0xF13</.test(ctx.document.getElementById('textContent').innerHTML))
    fail('script page', '0x98C does not call 0xF13 by its id, as a link');
  ctx.jumpToResource(0x1403);
  if (!/SetAmbientLight(<\/a>)?\(-128\)/.test(ctx.document.getElementById('textContent').innerHTML))
    fail('script page', 'a negative byte in 0x1403 is not printed as a negative number');
  /* A goto that is left is a link to its label, and the label is printed.
     0x812's L0488 over an if was the example until 25 September 2026, when
     the dice game was whole at last; 0x80E's entry jump over the
     subroutine
     laid inline at its head is a goto no block can take. */
  ctx.jumpToResource(0x80E);
  const t80e = ctx.document.getElementById('textContent').innerHTML;
  if (!/ringListingAt\(53\)[^>]*>L0035</.test(t80e)) fail('script page', 'goto L0035 in 0x80E is not a link to its label');
  if (!/\n  L0035:\n    0035  answer /.test(t80e)) fail('script page', 'the label L0035 over the first answer in 0x80E is not printed');
  ctx.ringListingAt(0x35);
  if (!/^    0035  /.test(hitLine())) fail('script page', 'following L0035 rings "' + hitLine().slice(0, 50) + '"');
  // Searched by delvmod's name, found and ringed by the program's.
  // The search shows results only once every page is read, which the stub
  // cannot do (no text nodes), so the reading is marked done; the scripts
  // are searched all the same.
  ctx.siteSearchState().done = true;
  REGISTRY.get('searchBox').value = 'EquipmentIterator';
  ctx.runSearch();
  await new Promise(r => setTimeout(r, 300));     // runSearch draws on a timer
  const sres = /onclick="jumpToScriptAt\((\d+),(\d+)\)"[^>]*>([^<]*Worn)/.exec(REGISTRY.get('searchResults') ? REGISTRY.get('searchResults').innerHTML : '');
  if (sres) {
    ctx.jumpToScriptAt(+sres[1], +sres[2]);
    if (!/Worn/.test(hitLine())) fail('script page', 'a search hit rings "' + hitLine().slice(0, 50) + '", not its line');
  } else fail('script page', 'a search hit for EquipmentIterator is not a link to its line');

  /* A gallery read for its code is a list of rows: name, id, and the
     calls in the code. The row has .lbl and .resid, which the filter
     reads. */
  ctx.showCategory('8');
  const grid = ctx.document.getElementById('sheetGrid');
  const rows = grid.children.filter ? grid.children.filter(c => /scriptRow/.test(c.className)) : [];
  if (!/scriptList/.test(grid.className) || rows.length < 19)
    fail('script page', 'the combat AI tests and actions are not a list of rows (' + rows.length + ')');
  else if (!/\bWorn\b/.test(rows.map(r => r.textContent || (r.innerHTML || '')).join(' ') + grid.innerHTML))
    fail('script page', 'a row is without the calls in its code');
  ctx.showCategory('23');
  if (/scriptList/.test(ctx.document.getElementById('sheetGrid').className))
    fail('script page', 'the conversations under Text lost their tiles for the list');
  // The one column of a code gallery must not be there on a sheet that is
  // not a gallery: Characters drew one character a row after
  // Functions until 1 October 2026 (clearSheetGridLayout).
  ctx.showCategory('8');
  ctx.showCategory('CHARACTERS');
  if (/scriptList/.test(ctx.document.getElementById('sheetGrid').className))
    fail('script page', 'Characters kept the code gallery’s one-column list');
  console.log('  script page: the panel is back after the World, code first under Functions and words under Text, the same view from one script to the next, rings and links in the structured listing, its references below the code, the gallery a list');
} catch (e) { fail('script page', e); }

/* Landscape strips and who sets them, 22 September 2026. SetLandscapeImage
   negates a negative argument into a strip with no sky (cbSetZonePic), so
   the strips named only by a negative number -- 1 for Land King Hall, 12,
   13, 15 -- are used, and the old reading, which matched the signed number,
   called them unused. The control is strip 17, which nothing sets. */
try {
  const set = n => ctx.landscapeZones(0x8400 + n);
  const lkh = set(1);
  if (!lkh.length || lkh.some(s => s.sky) || !/Land King Hall/.test(ctx.landscapeSetterName(lkh[0].resid)))
    fail('landscapes', 'strip 1 is not set by Land King Hall with no sky. Found ' + JSON.stringify(lkh));
  else if (![12, 13, 15].every(n => set(n).length) || set(17).length)
    fail('landscapes', 'strips 12, 13 and 15 should be set and 17 unset. Found ' + [12, 13, 15, 17].map(n => n + '=' + set(n).length).join(' '));
  else if (!(set(9).some(s => s.sky) && set(9).some(s => !s.sky)))
    fail('landscapes', 'strip 9 is set both over the sky and without it. It was not read so');
  else console.log('  landscapes: strip 1 is Land King Hall with no sky, 12, 13 and 15 are set, 17 by nothing, 9 both ways');
} catch (e) { fail('landscapes', e); }

/* The engine's draw passes, 22 September 2026 (enginePass). In Land King
   Hall the carpet runner at (42,18) is record 737 and the archway it runs
   under is 709, so list order drew the carpet over the arch; the carpet is
   flat (pass 0) and the arch tall (pass 5). On the world the arch into the
   hall at (163,20) stands on a mountain whose faux prop was drawn after
   every record; the mountain is flat too. Both fail under the old order. */
try {
  const props = ctx.renderMapUncached(0x8003).result.props;
  const at = (x, y, pt) => props.findIndex(d => d.rec.x === x && d.rec.y === y && d.rec.proptype === pt);
  const rug = at(42, 18, 0x0F), arch = at(43, 18, 0x08);
  const fx = ctx.getFauxProps(), tl = ctx.getPropTileList();
  const wm = ctx.renderMapUncached(0x8001).result;
  const mt = fx.get(ctx.mapTileAt(wm.m, 163, 20));
  const archRec = wm.props.find(d => d.rec.x === 163 && d.rec.y === 20);
  if (rug < 0 || arch < 0 || rug > arch) fail('draw passes', `the carpet at (42,18) is drawn at ${rug}, the archway at ${arch}, and the carpet must be first`);
  else if (!mt || !archRec || !(ctx.enginePass(tl[mt.proptype] + mt.aspect, 0, false) < archRec.pass))
    fail('draw passes', 'the mountain under the arch at (163,20) is not in an earlier pass than the arch');
  else console.log('  draw passes: Land King Hall\'s carpet goes under its arch, the world\'s mountain under the arch into the hall');
} catch (e) { fail('draw passes', e); }

/* People between the chairs and the arches, 30 November 2026
   (enginePass, drawOverPeople). A person is a kind-4 entry, drawn in pass
   4: after chair 220 (pass 3), before Land King Hall's archway at (44,33)
   (pass 5), as frames of the fork show. In drawOverPeople the pass-5
   pieces on a person's square and the eight around it are drawn again over
   the character layer: the archway's square for someone standing in it,
   and no
   square farther than one from them, which is the control. */
try {
  const tl = ctx.getPropTileList();
  const person = ctx.enginePass(tl[32] + 11, 0, true), chair = ctx.enginePass(tl[220] + 2, 0, false);
  const ops = ctx.renderMapUncached(0x8003).result.overOps;
  const archSq = ops.some(op => op.x === 44 && op.y === 33);
  const drawn = [];
  const real = ctx.drawTileAt;
  ctx.drawTileAt = (c, tile, x, y) => { drawn.push([x / 32, y / 32]); };
  ctx.drawOverPeople(null, 32, [{ x: 44, y: 33 }], ops);
  ctx.drawTileAt = real;
  const far = drawn.filter(([x, y]) => Math.abs(Math.round(x) - 44) > 2 || Math.abs(Math.round(y) - 33) > 2);
  if (!(person === 4 && chair === 3)) fail('people and arches', `a person is in pass ${person} and chair 220 in ${chair}, not 4 and 3`);
  else if (!archSq) fail('people and arches', 'the archway at (44,33) has no piece in pass 5');
  else if (!drawn.length) fail('people and arches', 'nothing was drawn over a person in the archway');
  else if (far.length) fail('people and arches', `pieces were drawn far from the person, at ${JSON.stringify(far)}`);
  else console.log(`  people and arches: a person in pass 4 over chair 220, ${drawn.length} pieces of pass 5 drawn over someone in the archway at (44,33)`);
} catch (e) { fail('people and arches', e); }

/* Square by square, and last first, 23 September 2026 (propPieceList,
   renderMapVisual). TViewer::Render tests each square of a prop against its
   own tile's pass and walks its list from the end. Cademia's pool at
   (61,58), record 49, and the pillar at (62,57), record 1923, both have
   their corners in pass 1; the pillar's other three squares are tall. So
   the pillar's corner goes before the pool's (the later record first), and
   its top after the whole pool, the same as in the game (the maintainer).
   Until then the pillar was drawn whole in its corner's pass, with the
   first records first; each of those fails one half of this. */
try {
  const ops = ctx.renderMapUncached(0x8008).result.drawOps;
  const at = (i, x, y) => ops.findIndex(op => op.d.i !== undefined && op.d.rec.index === i && op.x === x && op.y === y);
  const pillarFoot = at(1923, 62, 57), pillarTop = at(1923, 61, 57), pool = at(49, 61, 58), poolLast = ops.map(op => op.d.rec.index).lastIndexOf(49);
  if ([pillarFoot, pillarTop, pool].some(v => v < 0)) fail('draw order', 'Cademia\'s pool or pillar is not drawn. Found ' + [pillarFoot, pillarTop, pool]);
  else if (!(pillarFoot < pool)) fail('draw order', `the pillar's corner is drawn at ${pillarFoot}, after the pool's at ${pool}, and the later record must be first within a pass`);
  else if (!(pillarTop > poolLast)) fail('draw order', `the pillar's top at (61,57) is drawn at ${pillarTop}, before the pool is finished at ${poolLast}`);
  else console.log('  draw order: Cademia\'s pillar top over its pool, a square at a time, and within a pass the later record first');
} catch (e) { fail('draw order', e); }

/* A record's nudge, byte 14 (20 October 2026, propRecordLift). Land
   King Hall's bust at (8,32), record 984, has 7 there and the pillar on the
   same square, record 987, has 3, which TViewer::Render makes 28 and 12
   pixels up and to the left on top of each one's type offset; until then
   both were drawn at the type's offset alone. The control is the hall's
   archway, record 0, whose byte 14 is 0, so it is drawn at its type's offset. */
try {
  const ops = ctx.renderMapUncached(0x8003).result.drawOps;
  const op = i => ops.find(o => o.d && o.d.rec && o.d.rec.index === i);
  const isAtOffset = (o, add) => { const [x, y] = ctx.propOffsetFor(o.d.rec.proptype, o.d.rec.aspect, o.d.rec.rotated); return o.ox === x + add && o.oy === y + add; };
  const bust = op(984), pillar = op(987), arch = op(0);
  if (!bust || !pillar || !arch) fail('record nudge', 'record 984, 987 or 0 of Land King Hall is not drawn');
  else if (!isAtOffset(bust, 28)) fail('record nudge', `the bust is drawn at offset ${bust.ox},${bust.oy}, not its type's plus 28`);
  else if (!isAtOffset(pillar, 12)) fail('record nudge', `the pillar is drawn at offset ${pillar.ox},${pillar.oy}, not its type's plus 12`);
  else if (!isAtOffset(arch, 0)) fail('record nudge', `the archway is drawn at ${arch.ox},${arch.oy}, not its type's offset`);
  else console.log('  record nudge: Land King Hall\'s bust and pillar at (8,32) are drawn 28 and 12 pixels up and left of their types\' offsets, by byte 14. The archway at its type\'s');
} catch (e) { fail('record nudge', e); }

/* The game's tile animation, 0xF001 (23 September 2026, tileAnimTable). The
   fountain in Cademia at (48,30) is tile 0x386, which goes through
   0x386..0x389 by the table, a phase a frame. It stands on a floor that does
   not cycle, so only by the table is its square one of the repainted ones
   (Land King Hall's fountains stand in water and cannot show that); drawn at
   phase 2 it
   is 0x388. The control is the same draw with no phase, which a gallery
   makes: the tile's art. */
try {
  const tab = ctx.tileAnimTable(), f = tab.get(0x386);
  const r = ctx.renderMapUncached(0x8008).result;
  const drawn = [];
  const realGet = ctx.getTileCanvas;
  ctx.getTileCanvas = function (t) { drawn.push(t); return realGet.apply(this, arguments); };
  const cv = ctx.document.createElement('canvas'); const g = cv.getContext('2d');
  ctx.drawTileAt(g, 0x386, 0, 0, true, 32, 2); ctx.drawTileAt(g, 0x386, 0, 0, true, 32, 0);
  ctx.getTileCanvas = realGet;
  if (tab.size !== 8 || !f || f.first !== 0x386 || f.count !== 4 || f.div !== 1) fail('tile animation', '0xF001 read as ' + JSON.stringify([...tab]));
  else if (!r.animCells.some(([x, y]) => x === 48 && y === 30)) fail('tile animation', 'the fountain square at (48,30) is not repainted');
  else if (!r.animReplay.some(b => b[0] === 0x386)) fail('tile animation', 'the fountain is not replayed over its floor');
  else if (drawn[0] !== 0x388 || drawn[1] !== 0x386) fail('tile animation', 'the fountain at phase 2 and with no phase drew ' + drawn.map(t => t.toString(16)));
  else console.log('  tile animation: 0xF001 animates ' + tab.size + ' tiles. Cademia\'s fountain repaints its square and shows 0x388 at phase 2');
} catch (e) { fail('tile animation', e); }

/* Data Label Precedence (28 October 2026). With the community's names on, a
   tune is its soundtrack title; with them off, the places that play it.
   Moving the maintainer's descriptions above the game's files makes theirs
   the name where both have one, and the order goes back. */
try {
  ctx.setLabelSourceOn('community', true);
  const titled = ctx.labelFor(0x9003);
  ctx.setLabelSourceOn('community', false);
  const placed = ctx.labelFor(0x9003);
  ctx.setLabelSourceOn('community', true);
  const before = ctx.labelByPrecedence({ game: 'from the file', maintainer: 'from the maintainer' });
  ctx.moveLabelSource('maintainer', -1);
  const after = ctx.labelByPrecedence({ game: 'from the file', maintainer: 'from the maintainer' });
  ctx.moveLabelSource('maintainer', 1);
  if (titled !== 'Overworld') fail('labels', 'tune 0x9003 with the community’s names on reads ' + JSON.stringify(titled));
  else if (!placed || placed === 'Overworld') fail('labels', 'tune 0x9003 with the community’s names off reads ' + JSON.stringify(placed));
  else if (before !== 'from the file' || after !== 'from the maintainer') fail('labels', 'moving a source does not change the name shown (' + before + ', then ' + after + ')');
  else console.log('  labels: tune 0x9003 is "' + titled + '" with the community’s names and "' + placed + '" without, and moving a source changes the name shown');
} catch (e) { fail('labels', e); }

/* Barks on the map (drawBarks). Twelve characters have lines in their own
   conversation scripts; a vendor standing on a square gets a balloon with
   the cry its script gives it, and somebody with no lines gets none. The
   switch is one setting for the Zones view and the World tab alike. */
try {
  const by = ctx.barksByCharacter();
  const shownLines = [];
  const g = ctx.document.createElement('canvas').getContext('2d');
  const realFill = g.fillText;
  g.fillText = function (t) { shownLines.push(t); return realFill.apply(this, arguments); };
  const vendor = [...by.entries()].find(([, ls]) => ls.length === 1);   // one line, so no rotation to allow for
  const silent = [...Array(200).keys()].find(i => !by.has(i));
  ctx.drawBarks(g, [{ index: vendor[0], x: 5, y: 5 }], 32, 0, 0);
  const one = shownLines.slice(); shownLines.length = 0;
  ctx.drawBarks(g, [{ index: silent, x: 5, y: 5 }], 32, 0, 0);
  const none = shownLines.slice();
  ctx.toggleBarks(false);
  const off = ['chkBarks'].every(id => REGISTRY.get(id) && !REGISTRY.get(id).checked) && !peek('window.SHOW_BARKS');
  ctx.toggleBarks(true);
  /* Barks are part of Walk the Day (28 October 2026). The switch is off
     to the hand while the day stands still, and a speaker's line is
     shown where the schedule fits it. Thersites calls at six while
     eating
     (147), so not at noon sitting nor at six walking. Alaric's "Yum"
     needs him eating, which his schedule never has. */
  ctx.toggleMapWalk(false);
  const stillOff = REGISTRY.get('chkBarks') && REGISTRY.get('chkBarks').disabled;
  ctx.toggleMapWalk(true);
  const walkingOn = REGISTRY.get('chkBarks') && !REGISTRY.get('chkBarks').disabled;
  ctx.toggleMapWalk(false);
  const fits = [ctx.barkFits({ index: 101, mode: 147 }, 18), ctx.barkFits({ index: 101, mode: 146 }, 12),
                ctx.barkFits({ index: 101, mode: 147, walking: true }, 18), ctx.barkFits({ index: 2, mode: 150 }, 12)];
  if (by.size < 10) fail('barks', 'only ' + by.size + ' characters have lines of their own');
  else if (one.join(' ') !== vendor[1][0]) fail('barks', ctx.characterName(vendor[0]) + ' said ' + JSON.stringify(one) + ', not ' + vendor[1][0]);
  else if (none.length) fail('barks', 'character ' + silent + ', who has no lines, said ' + JSON.stringify(none));
  else if (!off) fail('barks', 'the Zones switch did not turn the barks off');
  else if (!stillOff || !walkingOn) fail('barks', 'the Barks switch is not disabled with the day standing still and enabled with it walking');
  else if (fits.join() !== 'true,false,false,false') fail('barks', 'the lines are not by the schedule (Thersites at six eating, at noon sitting and walking, and Alaric on his throne) ' + fits.join());
  else console.log('  barks: ' + by.size + ' characters speak their own lines; ' + ctx.characterName(vendor[0]) + ' says "' + one[0] + '", character ' + silent + ' nothing');
} catch (e) { fail('barks', e); }

/* The letter a key wears (itemLetter). The class's member 40 bit 0x04 sets
   it can wear one, and byte 6 of the record which: 'A' plus the byte. The
   keys in the scenario wear letters and each key ring label shows its letter;
   a record of a class without the bit wears none, whatever its byte 6. */
try {
  const { keys } = ctx.buildKeyLockIndex();
  const lettered = keys.filter(k => ctx.itemLetter(k.rec));
  const k = lettered[0];
  const n = k ? (k.rec.d3 >> 8) & 0xFF : 0;
  const plain = Object.assign({}, k ? k.rec : {}, { proptype: 1 });
  if (!ctx.classWearsLetter(66)) fail('key letters', 'the key class does not have member 40 bit 0x04');
  else if (lettered.length < keys.length / 2) fail('key letters', 'only ' + lettered.length + ' of ' + keys.length + ' keys wear a letter');
  else if (ctx.itemLetter(k.rec) !== String.fromCharCode(65 + n)) fail('key letters', 'a key with byte 6 = ' + n + ' wears ' + ctx.itemLetter(k.rec));
  else if (!ctx.keyLabel(k).includes(' ' + ctx.itemLetter(k.rec) + ' ')) fail('key letters', 'the key ring reads ' + ctx.keyLabel(k));
  else if (ctx.classWearsLetter(1) || ctx.itemLetter(plain)) fail('key letters', 'prop type 1 wears a letter');
  else console.log('  key letters: ' + lettered.length + ' of ' + keys.length + ' keys wear one, ' +
                   [...new Set(lettered.map(x => ctx.itemLetter(x.rec)))].sort().join(''));
} catch (e) { fail('key letters', e); }

/* What a call's numbers are, in the structured listing's comments
   (`grimoire/numbers-n1gd10`, 10 November 2026): EmitSignal's receivers on
   the maps and in GetMessage, a behavior with no case in DoMove run through
   the default script, MissileFX's bits, and the CD_Tool commands in the
   handler's note. Each comment needs the program, and each is matched with
   its link, so a comment written without its link fails too. The code
   before these comments printed none of them, which is this block's
   negative control. */
try {
  if (!ctx.APP_DATA) console.log('  call comments: skipped, no application beside the archive');
  else {
    ctx.setScriptFold('structured');
    const pane = rid => { ctx.jumpToResource(rid); return REGISTRY.get('textContent').innerHTML; };
    const plain = h => h.replace(/<[^>]+>/g, '');
    const line = (h, re) => (re.exec(plain(h)) || ['no line'])[0];
    const kosha = pane(0x1417), lever = pane(0x10C1), task = pane(0xC86), burst = pane(0x1A16), cd = pane(0x1174), cry = pane(0xD06);
    if (!/signal 130 is tested in the GetMessage of 0x180A/.test(plain(kosha)) || !/onclick="jumpToResource\(6154\)">0x180A<\/a>/.test(kosha))
      fail('call comments', 'Kosha Grotto\'s signal 130 does not lead to the GetMessage of 0x180A. Found ' + line(kosha, /[^\n]*SendSignal\(130\)[^\n]*/));
    else if (!/signal 34 reaches the portcullis at 15,41 in zone 25/.test(plain(lever)) || !/atlasOpenSquare\(32793,15,41\)/.test(lever))
      fail('call comments', 'the lever\'s signal 34 does not lead to its portcullis. Found ' + line(lever, /[^\n]*SendSignal\(34\)[^\n]*/));
    else if (!/behavior 78: no case in DoMove, so method 33 runs[^;\n]*default script 0x3021, which calls script 0x0C4E/.test(plain(task)) || !/onclick="jumpToResource\(3150\)">0x0C4E<\/a>/.test(task))
      fail('call comments', 'behavior 78 does not lead to 0x0C4E through 0x3021. Found ' + line(task, /[^\n]*behavior 78[^\n]*/));
    else if (!/bits 0x28: missile kind 0 \(TGameViewer::DoMissile\), no line walk, burst type 2 \(TGameViewer::DoBurst\)/.test(plain(burst)) || !/jumpToExeAt\(\d+\)">TGameViewer::DoBurst<\/a>/.test(burst))
      fail('call comments', 'MissileFX\'s bits 40 are not split with links. Found ' + line(burst, /[^\n]*MissileFX[^\n]*/));
    // Signal 320 reaches no prop and no GetMessage compares it; the default
    // GetMessage, 0x3015, passes it on to 0xD07, which does (11 November 2026).
    else if (!/signal 320 is tested in [^\n]*0x0D07 from the GetMessage of 0x3015/.test(plain(cry)) || !/onclick="jumpToResource\(3335\)">0x0D07<\/a>/.test(cry))
      fail('call comments', 'signal 320 does not lead to 0xD07 through the default GetMessage. Found ' + line(cry, /[^\n]*SendSignal\(320\)[^\n]*/));
    else if (!/CD_Tool\(10, None\)\s+\/\/ Command 10 ejects the disc/.test(plain(cd)))
      fail('call comments', 'CD_Tool(10) is not read as ejecting the disc. Found ' + line(cd, /[^\n]*CD_Tool\(10[^\n]*/));
    else console.log('  call comments: signals to their receivers, behavior 78 through 0x3021 to 0x0C4E, MissileFX\'s bits, CD_Tool\'s commands');
  }
} catch (e) { fail('call comments', e); }

/* A helper's inputs named along the file's calls (dvmArgKindTable,
   `grimoire/script-views-38nbht`, 10 November 2026). In the task 0xC81
   there is no use of its first input by which its kind is clear. In every
   call it is the character whose script it is, so it is a character.
   The combat helper 0xE88 passes its first two inputs on to helpers that
   read them as characters, and its third to 0xE87's weapon. Before the
   table both read "input 1", which is this block's negative control. */
try {
  ctx.setScriptFold('structured');
  const head = rid => { ctx.jumpToResource(rid); ctx.setScriptPane('read'); const h = REGISTRY.get('textContent').innerHTML.replace(/<[^>]+>/g, ''); ctx.setScriptFold('structured'); return h; };
  const task = head(0xC81), hit = head(0xE88);
  /* Names from use for numbers and locals (23 December 2026). 0xEB8's second
     input is what it hands to TakeDamage, and TakeDamage's default script
     subtracts it from the health. 0xEAB's third is a number in a sum, so it
     has no name although a caller's local that is a list elsewhere is passed
     in it. 0xE93's Var03 is a character in one loop and a counter in the
     next, and two meanings are no name. Controls: with 'number' no bar to a
     name in dvmOneKind, 0xEAB and 0xE93 fail. With the damage sign out of
     dvmArgKinds, 0xEB8 fails. With DVM_FIELD_MEANS empty, 0xEAB and 0xE49
     fail. */
  const blow = head(0xEB8), way = head(0xEAB), bed = head(0xE93), door = head(0xE49);
  if (!/\(the first input character, damage, input 3, the second input character\) means:/.test(blow))
    fail('read view inputs', '0xEB8 reads ' + (/[^\n]*means:/.exec(blow) || ['no heading'])[0].slice(0, 200) + ', without damage for its second input');
  if (!/\(x, y, input 3, input 4, input 5\) means:/.test(way))
    fail('read view inputs', '0xEAB reads ' + (/[^\n]*means:/.exec(way) || ['no heading'])[0].slice(0, 200) + ', and only its first two inputs are a square');
  if (!/for each Var[0-9A-F]{2} in range iter/i.test(bed))
    fail('read view inputs', '0xE93\'s counter has a name, though the same local is a character in the loop before');
  if (!/set the aspect to the input prop’s aspect/i.test(door))
    fail('read view inputs', '0xE49\'s local for the door\'s aspect is not named from its use');
  if (!/\(a character, a list\) means:/.test(task))
    fail('read view inputs', 'the task 0xC81 does not read its first input as a character, and reads ' + (/[^\n]*means:/.exec(task) || ['no heading'])[0]);
  else if (!/\(the first input character, the second input character, a prop, input 4\) means:/.test(hit))
    fail('read view inputs', 'the combat helper 0xE88 reads ' + (/[^\n]*means:/.exec(hit) || ['no heading'])[0] + ', without two characters and a prop for its first three inputs');
  else console.log('  read view inputs: 0xC81\'s first input a character from its callers, 0xE88\'s from the helpers it calls');
} catch (e) { fail('read view inputs', e); }

/* The Read view (dvmReadRender, readViewHtml): a script's functions as
   sentences in the script page's pane, and the listings back when
   Structured is chosen. Awaken (0x1A13) clears flag 22 on its target and
   prints that it is awoken; both must be written. */
try {
  ctx.jumpToResource(0x1A13);
  ctx.setScriptPane('read');
  const read = REGISTRY.get('textContent').innerHTML;
  const on = REGISTRY.get('listRead') && REGISTRY.get('listRead').classList.contains('active');
  ctx.setScriptFold('structured');
  const back = REGISTRY.get('textContent').innerHTML;
  if (!on || !/readList/.test(read)) fail('read view', 'there is no Read view on a script');
  // Flag 22 by the program's name for it since v1.382.0, "Sleep (flag 22)".
  else if (!/Remove ability the target, (\w[\w ]* \(flag 22\)|22)/i.test(read) || !/is awoken/.test(read)) fail('read view', 'Awaken\'s UseOn is not written. Found ' + read.replace(/<[^>]+>/g, ' ').slice(0, 200));
  // A method's first argument is the object it is called on, written "it"; a
  // behavior the game's Look text names is written with that word; and
  // each function heads with what it does.
  // A function heads "UseOn (it, the target) means:" since 9 November 2026.
  else if (!/UseOn \(it, the target\) means:/.test(read) || !/145 \(sleeping\)/.test(read) || !/readSum">Cast spell FX, play sound, remove ability/i.test(read))
    fail('read view', 'Awaken is not read with "it", the behavior\'s word or its summary. Found ' + read.replace(/<[^>]+>/g, ' ').slice(0, 300));
  else if (/readList/.test(back) || !/function UseOn/.test(back)) fail('read view', 'Structured did not bring the listing back');
  // Opcode 0x82 with an operand of 0x30 up stores an argument
  // (TInterp::DoInterpAt, read 23 September 2026), so Awaken's cast is an
  // assignment to Arg01 in the listing and to the target in the Read view.
  else if (!/Arg01 = Character\(Arg01\)/.test(back.replace(/<[^>]+>/g, '')) || !/set the target to the target as character/i.test(read.replace(/<[^>]+>/g, '')))
    fail('read view', 'an assignment to an argument is not written as one. Found ' + (/set [^<]{0,80}as character/.exec(read) || [read.slice(read.indexOf('awoken'), read.indexOf('awoken') + 400)])[0]);
  else console.log('  read view: Awaken written in sentences, "it" for the object the method is called on, 145 as sleeping by the game\'s Look text, a summary at its head, and Structured brings the listing back');
} catch (e) { fail('read view', e); }
/* A conversation read in full: in Aethon's Talk each answer is under the
   prompt as the player types it and in its stored form, and the test inside
   an answer is a clause; a UseOn's second argument is the target. */
try {
  ctx.jumpToResource(0x1861);
  ctx.setScriptPane('read');
  const h = REGISTRY.get('textContent').innerHTML;
  ctx.jumpToResource(0x1045);
  ctx.setScriptPane('read');
  const f = REGISTRY.get('textContent').innerHTML;
  ctx.setScriptFold('structured');
  if (!/When asked about DEMODOCUS \(demo\):/.test(h) || !/partyjoin (?:97|Aethon \(97\))/i.test(h)) fail('read view', 'Aethon\'s conversation is not read in full. Found ' + h.replace(/<[^>]+>/g, ' ').slice(0, 300));
  // Helpers read through (0xF02, SetCharacterFlag), a character by its
  // number named from the table, and a state's setters beside its test.
  // The resource ids in the Read view's words are links (readLinkHex), so
  // the words are matched with the links taken out, and the helper's id
  // must be one.
  else if (!/Halos \(62\)\u2019s bit flags has bit 3(?:, then)?: \([^)]*0xF02\)/.test(h.replace(/<[^>]+>/g, '')) || !/Set bit 7 of its bit flags \(SetCharacterFlag\)/.test(h) ||
           !/Berossus\u2019 conversation[^;]* sets? (?:it|state 3) to 2/.test(h) || !/Halos\u2019 conversation, asked about [A-Z][^;]*? sets bit 3 of Halos\u2019 bit flags/.test(h))
    fail('read view', 'Aethon\'s helpers, Halos or state 3 are not read through. Found ' + h.replace(/<[^>]+>/g, ' ').slice(0, 400));
  else if (!/onclick="jumpToResource\(3842\)">0xF02<\/a>/.test(h)) fail('read view', 'the helper 0xF02 in the Read view is not a link to it');
  else if (!/UseOn \(it, the target\) means:/.test(f) || !/the target as character/.test(f)) fail('read view', 'a UseOn\'s second argument is not the target');
  else console.log('  read view: Aethon\'s conversation read in full under its prompts, and a UseOn\'s second argument is the target');
  {
    /* Naxos's conversation (0x180B, the maintainer's list of 28 October
       2026). "glau" is Glaucus, whom no response marks with an @, so the
       name comes from the character table. The greeting's "ine", which a
       hero's branch jumps over, reads "hero(ine)" on one line. "if Var00"
       is shown with the value stored in Var00 in the script. Each fails
       on the page
       before that day, which showed GLAU, "ine." on a line alone and a
       bare Var00. */
    const naxos = ctx.conversationFor(0x180B);
    const greet = naxos ? ctx.convTextHtml(0x180B, naxos.preamble).replace(/<[^>]+>/g, '') : '';
    const lie = ctx.convCondHtml(0x180B, 'Var00').replace(/<[^>]+>/g, '');
    if ((ctx.convIntendedFor('glau') || [])[0] !== 'Glaucus') fail('read view', 'Naxos’s "glau" reads ' + JSON.stringify(ctx.convIntendedFor('glau')) + ', not Glaucus');
    else if (!/Welcome again, hero\(ine\)\.  To what/.test(greet)) fail('read view', 'Naxos’s greeting does not read "hero(ine)": ' + greet.slice(0, 200));
    else if (!/Var00 \(set to (?:test flag|has ability) (?:the )?player character, 29\)/.test(lie)) fail('read view', 'Naxos’s Var00 has no value beside it (' + lie + ')');
    else console.log('  read view: Naxos’s GLAUCUS, "hero(ine)" and Var00 with its value');
    /* The Dialogue view of 12 November 2026. The Human group's rude-word
       prompt shows its stubs as stored: before that day "pric" read PRICE
       and "damn" DAMNED, words other conversations print. Aethon's horses
       still read in full (a prompt that short retains the whole-game words),
       and House Strymon's "andr" is the Andromache that group prints.
       Halos's kidnapping card reads its bit tests as the prompts that set
       them, bracketed by the Read view since the same day, without the
       "0xF02" in its note and with the note once; each fails on the page
       before that day. */
    const rude = 'fuck,suck,shit,cock,cunt,piss,damn,kiss,bite,pric,dick,bitc';
    const pric = ctx.convIntendedFor('pric', { resid: 0x801, kw: rude }), damn = ctx.convIntendedFor('damn', { resid: 0x801, kw: rude });
    const bali = ctx.convIntendedFor('bali', { resid: 0x1861, kw: 'aeth,bali,poda' })[0];
    const andr = ctx.convIntendedFor('andr', { resid: 0x807, kw: 'andr' })[0];
    const halos = ctx.conversationFor(0x183E);
    const kidn = halos && halos.entries.find(e => String(e.kw).split(',').includes('kidn'));
    const card = kidn ? ctx.convCardHtml(0x183E, kidn, 0).replace(/<[^>]+>/g, '') : '';
    if (pric.length || damn.length) fail('read view', 'the rude-word prompt reads "pric" as ' + JSON.stringify(pric) + ' and "damn" as ' + JSON.stringify(damn));
    else if (bali !== 'Balius' || andr !== 'Andromache') fail('read view', 'Aethon’s "bali" reads ' + bali + ' and House Strymon’s "andr" ' + andr);
    else if (!/more than 0 and asked about AKE, PROPONTIS, DEBT or NOTE before/.test(card)) fail('read view', 'Halos’s kidnapping card (' + card.slice(0, 300) + ')');
    else if (/0xF02/.test(card) || (card.match(/Eudoxus/g) || []).length !== 1) fail('read view', 'Halos’s kidnapping card repeats its note or has 0xF02 in it (' + card.slice(0, 300) + ')');
    else if (!/if asked Mantinea about COMPANY before/.test(card) || !/convJumpWord\(6205,'company'\)/.test(kidn ? ctx.convCardHtml(0x183E, kidn, 0) : ''))
      fail('read view', 'Halos’s kidnapping card does not read Mantinea’s bit 1 as her COMPANY, linked to her card (' + card.slice(0, 400) + ')');
    else {
      // Hadrian's bit 0 is set by his SON or HECTOR and by his son's JOIN
      // or COME, both prompts in one test. Ake's bit 1 on Halos's NAME card
      // is set by her greeting as well as her MORE, so it stays a bit.
      const hadrian = ctx.conversationFor(0x1804);
      const sonCard = hadrian ? hadrian.entries.filter(e => String(e.kw).split(',').includes('son'))
        .map(e => ctx.convCardHtml(0x1804, e, 0)).join('').replace(/<[^>]+>/g, '') : '';
      const nameCard = halos ? halos.entries.filter(e => String(e.kw).split(',').includes('name'))
        .map(e => ctx.convCardHtml(0x183E, e, 0)).join('').replace(/<[^>]+>/g, '') : '';
      if (!/and \(asked about SON or HECTOR before or asked Hector about JOIN or COME before\)/.test(sonCard)) fail('read view', 'Hadrian’s SON card (' + sonCard.slice(0, 400) + ')');
      else if (/asked Ake about MORE/.test(nameCard) || !/Ake \(32\)’s bit flags has bit 1/.test(nameCard)) fail('read view', 'Halos’s NAME card reads Ake’s bit 1 as her MORE alone (' + nameCard.slice(0, 400) + ')');
      else console.log('  read view: the rude words as stored, BALIUS and ANDROMACHE, and the prompts behind Halos’s and Hadrian’s bit tests');
    }
  }
} catch (e) { fail('read view', e); }

/* Walking, the same as in the engine, 23 September 2026
   (buildPropBlockers,
   findPath, keepApart). Cademia's portcullis at (52,35) is flagged 0x80 --
   raised -- so in the engine it is neither drawn nor in the way; on the
   page it was both, and Naxos could not reach the hall behind it. The
   control is the same leg with the 0x80 record in the count: it does not
   reach the end. */
try {
  const e = ctx.renderMapUncached(0x8008), m = e.result.m, W = m.width;
  ctx.CUR_MAP = { resid: 0x8008, level: 8, m };
  peek('DERIVED').PROP_BLOCK = null;
  const bl = ctx.buildPropBlockers(0x8008, m);
  const sc = ctx.loadSchedules();
  let legs = 0, crossed = 0, reached = 0;
  sc.forEach((s, ci) => {
    const real = (s || []).filter(x => x.mode !== 0);
    for (let k = 0; k < real.length; k++) {
      const a = real[k], b = real[(k + 1) % real.length];
      if (a.level !== 8 || b.level !== 8) continue;
      legs++;
      const p = ctx.findPath(m, a.x, a.y, b.x, b.y, ctx.keysCarriedBy(ci));
      if (p.reached) reached++;
      for (let j = 1; j < p.length - 1; j++) if (bl.has(p[j][1] * W + p[j][0])) crossed++;
    }
  });
  const port = e.result.props.some(d => d.rec.x === 52 && d.rec.y === 35 && d.rec.flags === 0x80);
  const naxos = ctx.findPath(m, 29, 45, 51, 24, null);
  // The control: the portcullis's square blocked, the same as by the old
  // rule.
  bl.add(35 * W + 52); peek('pathCache').clear();
  const shut = ctx.findPath(m, 29, 45, 51, 24, null);
  bl.delete(35 * W + 52); peek('pathCache').clear();
  const two = [{ walking: false, x: 5, y: 5 }, { walking: true, x: 5, y: 5, pi: 2, dir: 1, base: 0, path: [[3, 5], [4, 5], [5, 5]] }];
  ctx.keepApart(two);
  if (crossed) fail('walking', crossed + ' squares of Cademia\'s routes are blocked ones');
  else if (reached < legs * 0.9) fail('walking', 'only ' + reached + ' of ' + legs + ' of Cademia\'s legs get there');
  else if (port) fail('walking', 'the raised portcullis at (52,35) is drawn');
  else if (!naxos.reached || shut.reached) fail('walking', 'Naxos\'s way to the hall does not turn on the portcullis. Found open ' + naxos.reached + ', shut ' + shut.reached);
  else if (two[1].x !== 4) fail('walking', 'a walker stepped onto a square somebody stands on');
  else console.log('  walking: ' + reached + ' of ' + legs + ' of Cademia\'s legs get there, none through a blocked square. The raised portcullis is not drawn and not in the way. A walker waits behind someone standing');
} catch (e) { fail('walking', e); }

/* Hidden ways, 23 September 2026 (mapEggWays, ravineWayAt). A secret or
   tight passage travels by the egg drawn under it, which the ways out of a
   map never read: Catamarca's secret passage to the Underground was nowhere
   on the World tab or the square's panel. The way on from the Harpy Abyss's
   cracks is the rock outcropping with the rope. The control is a crack's
   square
   off the ravine, which leads nowhere. */
try {
  const cat = [...Array(0x30).keys()].map(l => 0x8000 + l).find(r => ctx.refExists(r) && ctx.zoneNameFor(r) === 'Catamarca');
  const ways = cat ? ctx.mapDescents(cat) : [];
  const secret = ways.find(d => d.egg && d.kind === 'secret passage');
  const rv = ctx.ravineWayAt(0x8029, 20, 13), off = ctx.ravineWayAt(0x8029, 5, 5);
  if (!secret || ctx.zoneNameFor(secret.dest.resid) !== 'Underground') fail('hidden ways', 'Catamarca\'s secret passage is not a way to the Underground. Found ' + JSON.stringify(ways.map(w => w.kind)));
  else if (!rv || rv.kind !== 'rock outcropping' || !/Caves/.test(rv.name) || off) fail('hidden ways', 'the Harpy Abyss\'s crack does not lead to the outcropping. Found ' + JSON.stringify([rv, off]));
  else console.log('  hidden ways: Catamarca\'s secret passage leads to the ' + ctx.zoneNameFor(secret.dest.resid) + ', and the abyss\'s cracks to the rock outcropping and the ' + rv.name);
} catch (e) { fail('hidden ways', e); }

/* What characters carry, 23 September 2026 (carriedByCharacter): Deiphobus
   (14) carries a mace, a cloak, a leather helmet, a cuirass and a round
   shield in the shipped file, and his dossier shows it. Alaric carries
   nothing, which is the control. */
try {
  const names = ctx.carriedByCharacter(14).map(it => ctx.propDisplayName(it.pt, ctx.getPropTileList()[it.pt] + it.aspect));
  ctx.showCharacterDetail(14);
  // The groups are built as elements (carriedPanel), so their words are
  // text and not markup; both are gathered.
  const html = (function all(el) { return (el.innerHTML || '') + ' ' + ((el.children || []).length ? '' : (el.textContent || '')) + ' ' + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
  if (!names.includes('mace') || !names.includes('round shield')) fail('carries', 'Deiphobus does not carry his mace and shield. Found ' + JSON.stringify(names));
  else if (!/Equipped|Carried/.test(html) || !/mace/.test(html)) fail('carries', 'his dossier does not show what he wears and carries');
  else if (ctx.carriedByCharacter(14).some(it => it.equipped) !== /Equipped/.test(html)) fail('carries', 'his dossier’s Equipped group does not follow whether he has anything equipped');
  else if (ctx.carriedByCharacter(14).some(it => !it.equipped) !== /Carried/.test(html)) fail('carries', 'his dossier’s Carried group does not follow whether he carries anything unequipped');
  else if (ctx.carriedByCharacter(2).length) fail('carries', 'Alaric carries something');
  else console.log('  carries: Deiphobus\'s dossier shows ' + names.join(', ') + '. Alaric carries nothing');
} catch (e) { fail('carries', e); }
