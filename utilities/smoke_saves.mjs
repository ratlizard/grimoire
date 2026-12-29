// smoke_saves.mjs -- one part of the UI smoke: a saved game, opened through adoptArchive, with what a visitor
// sees of it, then the archive again.
// Cut out of viewer_smoke.mjs on 18 September 2026 at a point where another
// file is opened, so it runs from a fresh boot (smoke_boot.mjs) as a
// separate
// process. Run alone with
//   node utilities/viewer_smoke.mjs index.html "$TMPDIR/Cythera Data.data" "" <installers .sit> <saved game> saves
// and with the other parts by naming them; with none named the runner drives
// all six in this process, in order.
import { htmlPath, dataPath, onlyCat, visePath, savePath, html, js, archive, rsrcPath, rsrcFork, missingIds,
         El, REGISTRY, catSel, optionSource, CATEGORY_VALUES, body, documentStub, rafQueue, drainRaf, sandbox,
         ctx, peek, fail, t0, status, A, readFileSync, existsSync, tally, withoutApp } from './smoke_boot.mjs';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

if (savePath && !onlyCat) {
  if (!existsSync(savePath)) console.log('  (no saved game at ' + savePath + '. The saved-game section is skipped)');
  else try {
    const save = new Uint8Array(readFileSync(savePath));
    const name = savePath.replace(/^.*\//, '');
    // Dropped while the World tab is up, which is where a visit starts: the
    // current view is passed across a swap through the hash, and there is
    // nothing behind a world link in a file with no world, so this is a
    // case for the landing rule.
    ctx.location.hash = '#c=WORLD';
    // Opening a save must not fall back quietly. It did on every save until
    // 28 September 2026: the page's wallpaper is read from the open file's
    // tiles, a save has none, and decodeResource was called on the
    // missing resource (installBackgroundTexture).
    const quietBefore = new Set(peek('QUIET_FAILURES').keys());
    if (!ctx.adoptArchive(save, name, {})) throw new Error(peek('lastArchiveError'));
    const quietNew = [...peek('QUIET_FAILURES').keys()].filter(k => !quietBefore.has(k));
    if (quietNew.length) fail('saved game', 'opening it fell back quietly. Found ' + quietNew.join('; ').slice(0, 160));
    const st = REGISTRY.get('sourceStatus').textContent;
    const m = /a saved game \(“([^”]+)”\)/.exec(st);
    if (!m) fail('saved game', 'the status does not call it a saved game. Found ' + st.slice(0, 100));
    const savedAs = m ? m[1] : '';
    if (REGISTRY.get('categorySelect').value !== 'SAVEGAME')
      fail('saved game', 'did not land on the Saved Game sheet. Found ' + REGISTRY.get('categorySelect').value);
    const populated = peek('ARCHIVE.index').filter(x => x[0]).length;
    ctx.showCategory('DATAFORK');
    // The body rows are nodes; the head row is innerHTML, which this stub
    // does not parse into nodes, so the count is the body alone.
    const rows = (function count(el) { return (el.tagName === 'TR' ? 1 : 0) + (el.children || []).reduce((n, c) => n + count(c), 0); })(REGISTRY.get('sheetGrid'));
    if (rows !== populated) fail('saved game', `the Data Fork sheet lists ${rows} subindexes for a file with ${populated}`);
    const f = ctx.ARCHIVE_FINDER;
    if (!f || f.type !== 'DelP' || f.creator !== 'Delv' || f.name !== savedAs)
      fail('saved game', 'the Finder identity for exports is ' + JSON.stringify(f) + ', expected DelP under “' + savedAs + '”');
    ctx.showCategory('WORLD');
    const bar = REGISTRY.get('atlasBar');
    if (!bar || !/without a world map/.test(bar.innerHTML)) fail('saved game', 'the World tab does not say there is no world map');
    let bad = 0;
    for (const v of CATEGORY_VALUES) { try { if (!ctx.showCategory(v)) bad++; } catch (e) { bad++; if (bad <= 2) fail('saved game gallery ' + v, e); } }
    if (bad) fail('saved game', bad + ' galleries failed');
    ctx.showCategory('128');
    const lists = (ctx.CUR_RESIDS || []).map(r => r[0]);
    let records = 0;
    if (!lists.length || !ctx.openResource(lists[0])) fail('saved game', 'the prop list of the zone the player stands in did not open');
    else records = ctx.parseDelverPropList(ctx.smartDecrypt(ctx.getResourceBytes(A(), lists[0]), lists[0]).data).length;
    if (!records) fail('saved game', 'there are no records in the prop list');
    console.log(`  saved game: “${savedAs}” opened, ${populated} subindexes listed, ` +
                `zone prop list 0x${(lists[0] || 0).toString(16).toUpperCase()} with ${records} records, exports as DelP`);

    /* The Saved Game sheet, and the edit that is the whole point of it. Judged
       by what is in the REBUILT archive rather than by what the form returned:
       every commit re-serializes the table, rebuilds the archive and re-enters
       parseArchiveBytes, so a changed field is only changed if it comes back
       out of the rebuilt file. The names are the borrowed ones -- this run
       opened Cythera Data first, which is also how a visitor comes here -- so
       it has to be on the sheet that the names are borrowed. */
    ctx.showCategory('SAVEGAME');
    const sheet = REGISTRY.get('sheetGrid').innerHTML || '';
    const heroBefore = ctx.loadCharacterTable()[1];
    if (!heroBefore) fail('saved game sheet', 'no character record 1');
    else {
      const where = ctx.zoneDisplayName(heroBefore.zone);
      if (!sheet.includes(where)) fail('saved game sheet', 'the head does not say where the player is. Found ' + where);
      if (!ctx.namesAreBorrowed() || !/come from the scenario opened earlier/.test(sheet))
        fail('saved game sheet', 'the borrowed names are not admitted');
      if (!sheet.includes('0xF307')) fail('saved game sheet', 'the parts table is without the persistent store');
      // I.M.Cheater is the community's cheated save and its hero has 255
      // training points; if that stops being true the file is not the one.
      if (heroBefore.training !== 255)
        fail('saved game sheet', 'I.M.Cheater\u2019s hero has ' + heroBefore.training + ' training points, expected 255');
      const wasMagic = heroBefore.magic, wasMax = heroBefore.magicMax;
      ctx.applyCharacterRecordEdit(1, { level: 7, health: 99, healthMax: 99, zone: heroBefore.zone });
      const heroAfter = ctx.loadCharacterTable()[1];
      if (heroAfter.level !== 7 || heroAfter.health !== 99 || heroAfter.healthMax !== 99)
        fail('saved game sheet', 'the edit did not reach the rebuilt archive. Found ' + JSON.stringify(heroAfter));
      else if (heroAfter.magic !== wasMagic || heroAfter.magicMax !== wasMax ||
               heroAfter.training !== 255 || heroAfter.nutrition !== heroBefore.nutrition)
        fail('saved game sheet', 'the edit moved a field it was not given');
      else if (REGISTRY.get('categorySelect').value !== 'SAVEGAME')
        fail('saved game sheet', 'the rebuild left the sheet. Found ' + REGISTRY.get('categorySelect').value);
      else if (!(ctx.EDITED_RESIDS || new Set()).has(0xF009))
        fail('saved game sheet', '0xF009 is not on the session\u2019s dirty list');
      else {
        ctx.healCharacterRecord(1);
        const well = ctx.loadCharacterTable()[1];
        if (well.health !== well.healthMax || well.nutrition !== 24)
          fail('saved game sheet', 'Make them well left ' + well.health + '/' + well.healthMax + ', food ' + well.nutrition);
        else console.log('  saved game sheet: the player placed and named, 255 training points read back, ' +
                         'a three-field edit through the rebuild, and a full stomach');
      }
    }
    /* The rest of a save's forms (25 September 2026). The words come from
       the scenario this run opened first, kept as the save replaced it; the
       quest flags are read back through saveQuestState, which the map's day
       also reads, so a writer that put a flag in the wrong bit would come back
       as a different flag here. I.M.Cheater sets quest flag 0 and has To Do
       slot 0, line 0. */
    try {
      const w = ctx.SCENARIO_SAVE_WORDS;
      if (!w || !w.rooms.length || !w.todo.pairs.length || !Object.keys(w.flags.reads).length)
        fail('save forms', 'the scenario\u2019s words were not kept when the save replaced it');
      ctx.renderSaveSheet();
      const sh = REGISTRY.get('sheetGrid').innerHTML || '';
      for (const t of ['Quest Values and Flags', 'Rooms Entered', 'The To Do List', 'Cure Alaric'])
        if (!sh.includes(t)) fail('save forms', 'missing from the sheet is ' + t);
      if (!/id="qf-0" checked/.test(sh)) fail('save forms', 'quest flag 0 is not shown set');
      const qs = () => ctx.saveQuestState(ctx.delverArchiveSpec(peek('ARCHIVE.bytes')));
      ctx.writeQuestState({ 5: 3 }, { 0: false, 77: true, 200: true });
      const q = qs(), set = q.flags.map((f, i) => f ? i : -1).filter(i => i >= 0).join(',');
      if (set !== '77,200' || q.values[5] !== 3) fail('save forms', 'the quest block came back as flags ' + set + ', value 5 ' + q.values[5]);
      ctx.writeRoomsEntered({ 2: true });
      if (!(ctx.saveSegment(0xF00E)[5] & 1)) fail('save forms', 'room 2 is not entered after the edit');
      ctx.addTodoLine(10, 114, w.todo.textResid); ctx.setTodoStruck(0, true);
      const td = ctx.todoEntries(), e10 = td.find(e => e.slot === 10), e0 = td.find(e => e.slot === 0);
      if (!e10 || e10.ref !== 0x3072021A || e10.struck || !e0 || !e0.struck)
        fail('save forms', 'the wrong To Do list after the edit. Found ' + JSON.stringify(td));
      ctx.renderSaveSheet();
      if (!/Ask Thuria about Iron Mine/.test(REGISTRY.get('sheetGrid').innerHTML || '')) fail('save forms', 'line 114 is not shown by its text');
      const hero = ctx.loadCharacterTable()[1], rid = 0x8100 | hero.zone;
      const n0 = ctx.parseDelverPropList(ctx.smartDecrypt(ctx.getResourceBytes(A(), rid), rid).data).length;
      ctx.giveToCharacter(1, { proptype: 66, aspect: 0, d3: 0x300, flags: 0x10 });
      const recs = ctx.parseDelverPropList(ctx.smartDecrypt(ctx.getResourceBytes(A(), rid), rid).data), last = recs[recs.length - 1];
      if (recs.length !== n0 + 1 || last.carriedBy !== 1 || last.flags !== 0x10 || last.proptype !== 66 || last.d3 !== 0x300)
        fail('save forms', 'the thing given came back as ' + JSON.stringify(last));
      else console.log('  save forms: the scenario\u2019s words kept, quest flags 77 and 200 and value 5 through the Char block, room 2 entered, ' +
                       'To Do line 114 in slot 10 shown by its text, and prop type 66 given to the hero');
    } catch (e) { fail('save forms', e); }
    /* A number typed into a form (28 December 2026). 0x10 in a decimal
       field is 16 (it was 0 with parseInt), and 12abc is not a number. */
    try {
      const got = [['0x10', 10], [' 12 ', 10], ['12abc', 10], ['1.5', 10], ['', 10], ['-1', 10], ['1F', 16], ['0x1f', 16], ['1G', 16]].map(([t, b]) => ctx.formNumber(t, b)).join(',');
      if (got !== '16,12,NaN,NaN,NaN,NaN,31,31,NaN') fail('form numbers', 'read as ' + got);
      else console.log('  form numbers: hex after 0x in a decimal field, and text that is not a whole number is NaN');
    } catch (e) { fail('form numbers', e); }
    /* The gremlins in a save (26 September 2026). In I.M.Cheater every
       one is none, since there are no gremlin scripts in the shipped
       game, and the scenario kept before it lists none. Switching gremlin
       5 on goes
       through the rebuild and reads back from the Grem block with its
       neighbors untouched, and it is then on in the sheet. */
    try {
      const w = ctx.SCENARIO_SAVE_WORDS;
      const stateOf = n => { const b = ctx.saveSegment(0x0400), g = ctx.saveGremlinBlock(b); return (((b[g.at + 4 * n] << 8) | b[g.at + 4 * n + 1]) << 16) >> 16; };
      ctx.renderSaveSheet();
      const before = REGISTRY.get('sheetGrid').innerHTML || '';
      if (!w || !Array.isArray(w.gremlins) || w.gremlins.length) fail('save gremlins', 'the kept scenario words list gremlins. Found ' + JSON.stringify(w && w.gremlins));
      else if (!before.includes('>Gremlins</h4>')) fail('save gremlins', 'the sheet is without the gremlins');
      else if ([4, 5, 6].some(n => stateOf(n) !== 2)) fail('save gremlins', 'I.M.Cheater has a gremlin that is not none. Found ' + [4, 5, 6].map(stateOf).join(','));
      else if (!ctx.writeGremlinStates({ 5: 0 })) fail('save gremlins', 'the edit was rejected');
      else if (stateOf(5) !== 0 || stateOf(4) !== 2 || stateOf(6) !== 2) fail('save gremlins', 'the Grem block reads ' + [4, 5, 6].map(stateOf).join(','));
      else if (!(ctx.EDITED_RESIDS || new Set()).has(0x0400)) fail('save gremlins', '0x0400 is not on the dirty list');
      else {
        ctx.renderSaveSheet();
        if (!/id="grem-5"><option value="0" selected>on/.test(REGISTRY.get('sheetGrid').innerHTML || '')) fail('save gremlins', 'the sheet does not show gremlin 5 on');
        else console.log('  save gremlins: none in I.M.Cheater, gremlin 5 switched on through the rebuild, its neighbors untouched, and shown on');
      }
    } catch (e) { fail('save gremlins', e); }
    /* A record's form names all 32 bytes (25 September 2026): five groups,
       32 flags, the two bytes nothing reads marked as such, and bytes
       without a field in the parser written through the raw path and read
       back from the rebuilt table. */
    try {
      {
        const f = ctx.charEditHTML(1);
        for (const g of ['Where', 'Looks', 'Stats', 'Behavior', 'Flags'])
          if (!f.includes('charGroupHead">' + g)) fail('record form', 'no ' + g + ' group');
        const boxes = (f.match(/id="ce-1-flag\d+"/g) || []).length;
        if (boxes !== 32) fail('record form', boxes + ' flag boxes, not 32');
        if (!/move countdown/.test(f) || !/byte 31/.test(f) || /party byte|state byte/.test(f)) fail('record form', 'the relabelled bytes are not as written');
        // Bytes 23 and 31, read on 26 September 2026. A save has no
        // scripts and this part opens no application, so here the price
        // shows what it is with no starting value (pinned below, on the
        // scenario) and the size shows what it is with no link (pinned with
        // the application in the installer part's program figures).
        const plain = withoutApp(() => ctx.charEditHTML(1));
        if (!/a merchant’s markup in tenths of a thing’s worth/.test(f) || /counts as/.test(f))
          fail('record form', 'byte 23 is not the price, or states starting values a save cannot have');
        else if (!/list was made at\. Named characters/.test(plain) || /jumpToExeAt/.test(plain))
          fail('record form', 'byte 31 is not the size, or links to the program with no application open');
      }
      const before = ctx.loadCharacterTable()[1];
      ctx.applyCharacterRecordEdit(1, { state: before.state | 0x80 }, { 22: 136, 25: 2, 31: 7 });
      const after = ctx.loadCharacterTable()[1];
      if (after.raw[22] !== 136 || after.raw[25] !== 2 || after.raw[31] !== 7 || !(after.raw[8] & 0x80) || after.body !== before.body)
        fail('record form', 'the raw bytes are not the same from the rebuilt table. Found ' + Array.from(after.raw).join(','));
      else if (!ctx.charFlagOn(after, 7) || ctx.charFlagOn(after, 6) !== !!(before.raw[8] & 0x40))
        fail('record form', 'flag 7 is not bit 7 of byte 8');
      else console.log('  record form: five groups, 32 flags, bytes 22, 25 and 31 and flag 7 written and read back');
    } catch (e) { fail('record form', e); }
    /* Every byte of a save in a labeled field (saveByteMap, 26 September
       2026): on this save, every add-on save the suite unpacks, and every
       save of the playthrough kit when it is on the disk. Each part's leaves
       must cover it exactly, the counted total must be the files' bytes,
       and the total must be on the sheet. The scenario is opened before each
       save, the same as for a visitor, so the map memory has its rows. */
    try {
      const saves = [[savePath, savePath + '/..namedfork/rsrc']];
      const tmp = dirname(dirname(savePath));
      for (const d of ['616_Rocky_the_Flying_Chicken', '618_Teleporter', '619_Tree', '620_Zone']) {
        const walk = dir => { let out = []; try { for (const x of readdirSync(dir, { withFileTypes: true })) { const q = dir + '/' + x.name; if (x.isDirectory()) out = out.concat(walk(q)); else out.push(q); } } catch (e) { return []; } return out; };
        for (const f of walk(tmp + '/' + d)) if (!/\.(txt|rtf|jpg|gif|zip)$/i.test(f)) saves.push([f, f + '/..namedfork/rsrc']);
      }
      const kit = join(dirname(htmlPath), '..', 'playthrough-2026-09-08', 'saves');
      if (existsSync(kit)) for (const d of readdirSync(kit).sort()) saves.push([kit + '/' + d + '/data.fork', kit + '/' + d + '/resource.fork']);
      let opened = 0, bytes = 0, unread = 0;
      const bad = [];
      for (const [data, rsrc] of saves) {
        let b, r = null;
        try { b = new Uint8Array(readFileSync(data)); } catch (e) { continue; }
        if (b.length < 0x888 || b[0x20] < 1) continue;
        try { r = new Uint8Array(readFileSync(rsrc)); if (!r.length) r = null; } catch (e) { r = null; }
        ctx.parseArchiveBytes(archive, 'Cythera Data', { via: 'data fork', rsrc: rsrcFork });
        ctx.parseArchiveBytes(b, data.split('/').pop(), { via: 'data fork', rsrc: r });
        if ((ctx.ARCHIVE_FINDER || {}).type !== 'DelP' || peek('ARCHIVE').bytes.length !== b.length) continue;
        const m = ctx.saveByteMap();
        if (!m) { bad.push(data + ': no map'); continue; }
        opened++; bytes += m.files; unread += m.unread;
        for (const p of m.parts) { const g = ctx.saveByteMapGaps(p); if (g.length) bad.push(data.split('/').slice(-2).join('/') + ' ' + String(p.key) + ': ' + g.slice(0, 2).map(x => x.kind + ' at ' + x.at + ', ' + x.len).join('; ')); }
        if (m.total !== b.length + (r ? r.length : 0)) bad.push(data + ': ' + m.total + ' bytes labeled of ' + (b.length + (r ? r.length : 0)));
        // Every field's meaning is read for every save here (26 September
        // 2026); for a field that is "not read" there is a line with
        // its name.
        for (const p of m.parts) for (const x of ctx.byteMapLeaves(p)) if (x.unread && !x.part) { bad.push(data.split('/').slice(-2).join('/') + ' ' + String(p.key) + ': not read, ' + x.name + ' = ' + x.value); break; }
      }
      ctx.parseArchiveBytes(new Uint8Array(readFileSync(savePath)), 'I.M.Cheater', { via: 'data fork', rsrc: new Uint8Array(readFileSync(savePath + '/..namedfork/rsrc')) });
      ctx.renderSaveSheet();
      const sheet = REGISTRY.get('sheetGrid').innerHTML || '';
      const stream = ctx.saveByteMap().parts.find(p => p.key === 0x400);
      if (bad.length) fail('every byte', bad.slice(0, 6).join(' | '));
      else if (opened < 5) fail('every byte', 'only ' + opened + ' saves were opened');
      else if (!/Every Byte/.test(sheet) || !/every byte in a labeled field\./.test(sheet) || / except for \d+ stretches/.test(sheet))
        fail('every byte', 'the Saved Game sheet is without the word that every byte is labeled');
      else if (!stream || !/the block’s tag<\/td><td>Char</.test(ctx.byteMapTableHTML(stream.fields).replace(/ <span[^>]*>not read<\/span>/g, '')))
        fail('every byte', 'the stream’s first field is not the Char tag');
      else if (!/Every field’s meaning is clear/.test(sheet)) fail('every byte', 'the Saved Game sheet does not say every field is read');
      /* For the site's search a closed part is there by its fields'
         names (byteMapSearchLine), in a .searchOnly line after its
         summary. */
      else if (!/<\/summary><div class="searchOnly"><p>[^<]*the block’s tag[^<]*<\/p><\/div><div class="byteMapBody">/.test(sheet))
        fail('every byte', 'there is no line of the fields for the search in a closed part of the byte map');
      else console.log('  every byte: ' + opened + ' saves, ' + bytes.toLocaleString('en-US') + ' bytes, each in one labeled field whose meaning is read');
    } catch (e) { fail('every byte', e); }
    // Back to the game archive, and the identity goes back with it. With no
    // hash to pass a view across, the landing is the default one.
    ctx.location.hash = '';
    ctx.parseArchiveBytes(archive, 'Cythera Data (after the saved game)', { via: 'data fork', rsrc: rsrcFork });
    if (ctx.ARCHIVE_FINDER.type !== 'DelS') fail('saved game', 'Cythera Data reopened as ' + JSON.stringify(ctx.ARCHIVE_FINDER));
    if (REGISTRY.get('categorySelect').value !== 'WORLD') fail('saved game', 'Cythera Data did not land back on the world');
    // On the scenario the price gives the two shop helpers' starting values,
    // each a link to its line: 0xEA5's for a purchase (a markup under 9 is
    // 20), 0xEA9's for a sale to a merchant (a markup of 0 is 10).
    if (!/A markup under <button[^>]*jumpToScriptAt\(3749,\d+\)[^>]*>9<\/button> counts as <button[^>]*jumpToScriptAt\(3749,\d+\)[^>]*>20<\/button> on a purchase\. A markup of 0 counts as <button[^>]*jumpToScriptAt\(3753,\d+\)[^>]*>10<\/button> on a sale/.test(ctx.charEditHTML(1)))
      fail('record form', 'on the scenario byte 23 does not give the shops’ starting values off their lines');
  } catch (e) { fail('saved game', e); }
}

