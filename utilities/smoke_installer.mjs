// smoke_installer.mjs -- one part of the UI smoke: the installer opened through adoptArchive: its views, the executable, the program's figures and keys, the hero portrait, preferences, the dialogue box, the vocabulary, icons, the installer text and its versions.
// Cut out of viewer_smoke.mjs on 18 September 2026 at a point where another
// file is opened, so it runs from a fresh boot (smoke_boot.mjs) as a
// separate
// process. Run alone with
//   node utilities/viewer_smoke.mjs index.html "$TMPDIR/Cythera Data.data" "" <installers .sit> <saved game> installer
// and with the other parts by naming them; with none named the runner drives
// all six in this process, in order.
import { htmlPath, dataPath, onlyCat, visePath, savePath, html, js, archive, rsrcPath, rsrcFork, missingIds,
         El, REGISTRY, catSel, optionSource, CATEGORY_VALUES, body, documentStub, rafQueue, drainRaf, sandbox,
         ctx, peek, fail, t0, status, A, readFileSync, existsSync, tally, withoutApp } from './smoke_boot.mjs';

// The installer. The page's default input is the whole game as one file,
// and three views exist only when it arrived that way: Data › Installer, and
// the two Combat AI tabs. Opened through
// adoptArchive -- the path a dropped file follows -- so that the application's
// fork gallery is also drawn here from the installer, without the fetch the
// bare-archive run above cannot make.
if (visePath && existsSync(visePath) && !onlyCat) {
  try {
    const bin = new Uint8Array(readFileSync(visePath));
    if (!ctx.adoptArchive(bin, 'Cythera.bin', {})) throw new Error(peek('lastArchiveError'));
    if (!ctx.INSTALLER) throw new Error('INSTALLER not set after adopting the installer');
    const drawn = {};
    // The seven views after STRINGS are the homes outside Data
    // (grimoire/fork-homes-b2vtjc): six kinds of the forks, and the
    // program's routines under Components > Functions > Program.
    for (const v of ['INSTALLER', 'AISCRIPTS', 'AIRULES', 'APPRSRC', 'APPPEF', 'APPSND', 'SCREENS', 'FONTS', 'STRINGS',
                     'MENUS', 'DIALOGS', 'CURSORS', 'ICONS', 'ENGINE', 'EDITOR', 'ROUTINES']) {
      if (!ctx.showCategory(v)) { fail('installer view ' + v, 'rejected'); continue; }
      const grid = REGISTRY.get('sheetGrid');
      const n = (grid.children || []).length;
      drawn[v] = n;
      if (!n) fail('installer view ' + v, 'drew nothing: ' + REGISTRY.get('output').textContent.slice(0, 80));
    }
    // The application's data fork is read, v1.32.0: the PEF's libraries
    // and the routines its traceback tables name, with the sheets' citations
    // as chips into it.
    ctx.showCategory('APPPEF');
    const pefhtml = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
    const pef = ctx.appPef();
    if (!pef || !pef.routines || pef.routines.length < 1800 || !pef.loader || pef.loader.libraries.length !== 10)
      fail('executable', 'the PEF was not read. Found ' + JSON.stringify(pef && [pef.sections.length, pef.loader && pef.loader.libraries.length, pef.routines && pef.routines.length]));
    else if (!/InterfaceLib/.test(pefhtml) || !/TGameViewer::DoTicks/.test(pefhtml) || !/notes the compiler left/.test(pefhtml))
      fail('executable', 'the Data Fork sheet is without the libraries and the routines');
    else if (peek('TAB_BY_ID').get('apppef').wip) fail('executable', 'the Data Fork tab is still faded with the application open');
    else {
      ctx.openPefRoutine('TMapWindow::KeyRoutine');
      const one = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
      if (!/0x437B8/.test(one) || !/KeyRoutine\(short\)/.test(one)) fail('executable', 'a routine chip does not land on the routine. Found ' + one.slice(0, 200));
      else console.log(`  executable: ${pef.routines.length} routines named, ${pef.loader.symbols.length} imports from ${pef.loader.libraries.length} libraries. KeyRoutine at 0x437B8`);
    }
    /* The notes on routines, v1.330.0: each routine's work in plain
       words,
       written in the workbench (js/delv-routinenotes.js), each claim citing
       the instructions that show it. In the workbench its addresses are
       checked against the program as read there; here it is against the
       page's reading of the shipped one, the target of a visitor's link.
       Every text's entry must start a routine of its name, and every address
       in a routine's text must lie in that routine or start another; in a
       class's opening it must lie in one of the class's routines. Then
       there must be a text on the page with its addresses as links and its
       callers read from the code. The negative control is a copy of the
       notes with
       one address moved into another routine, which must be caught. */
    try {
      const all = el => (el.innerHTML || '') + (el.children || []).map(all).join('');
      const notes = peek('ROUTINE_NOTES');
      // By the demangled name, or by the mangled one where the page's demangler
      // stops short of the workbench's (a conversion operator, __opPc__8TSegLoadFv).
      // The routines outside a class, under the key '', go by the whole mangled
      // symbol (GetTileName__FsPcUcUc), since two of a name differ only by it.
      const named = (r, name) => {
        if (!r) return false;
        if (r.name === name || r.name.startsWith(name + '(') || r.mangled === name) return true;
        const [cls, fn] = name.split('::');
        return !!fn && r.mangled.includes(cls.length + cls) && (r.mangled.startsWith(fn + '__') || r.mangled.startsWith('__' + fn + '__'));
      };
      const misplaced = set => {
        const bad = [];
        for (const [cls, k] of Object.entries(set)) {
          const ranges = [];
          for (const n of k.routines) {
            const r = ctx.exeRoutineAt(n.entry);
            if (!r || r.offset !== n.entry || !named(r, n.name)) { bad.push(n.name + ' starts no routine of its name at 0x' + n.entry.toString(16)); continue; }
            ranges.push(r);
            for (const m of n.text.matchAll(/`0x([0-9A-F]{6})`/g)) {
              const v = parseInt(m[1], 16), at = ctx.exeRoutineAt(v);
              if (!(v >= r.offset && v < r.offset + r.length) && !(at && at.offset === v)) bad.push(n.name + ' cites 0x' + m[1]);
            }
          }
          for (const m of k.opening.matchAll(/`0x([0-9A-F]{6})`/g)) {
            const v = parseInt(m[1], 16), at = ctx.exeRoutineAt(v);
            if (!ranges.some(r => v >= r.offset && v < r.offset + r.length) && !(at && at.offset === v)) bad.push(cls + "'s opening cites 0x" + m[1]);
          }
        }
        return bad;
      };
      const routines = Object.values(notes).reduce((n, k) => n + k.routines.length, 0);
      const cites = JSON.stringify(notes).match(/`0x[0-9A-F]{6}`/g).length;
      const bad = misplaced(notes);
      const moved = JSON.parse(JSON.stringify(notes));
      const enc = moved.TSegFile.routines.find(n => n.name === 'TSegFile::Encrypt');
      enc.text = enc.text.replace('`0x07BA58`', '`0x07BB0C`');
      ctx.openPefRoutine('TSegFile::Encrypt');
      const page = all(REGISTRY.get('sheetGrid'));
      if (bad.length) fail('notes on routines', bad.length + ' misplaced: ' + bad.slice(0, 4).join('; '));
      else if (!misplaced(moved).some(b => /Encrypt cites 0x07BB0C/.test(b))) fail('notes on routines', 'an address moved into Decrypt was not caught');
      else if (!/>Description</.test(page) || !new RegExp('jumpToExeAt\\(' + 0x07BA58 + '\\)[^>]*>(?:<span class="aiWord">)?0x07BA58<').test(page) || !/>Callers<[\s\S]*TSegFile::Decrypt/.test(page))
        fail('notes on routines', 'the routine page is without the text, its links and its callers (' + page.slice(0, 200) + ')');
      else console.log(`  notes on routines: ${Object.keys(notes).length} classes, ${routines} routines, ${cites} cited addresses, each in its routine, and a moved address caught`);
    } catch (e) { fail('notes on routines', e.stack || e.message); }
    /* The program's figures on the Mechanics sheet, v1.51.0: the clock,
       hunger, healing, poison, the talk balloon, what a command spends and
       who is whose enemy, each read out of the application's code with the
       address of the instruction it is in. The figures are the shipped
       program's. Two negative controls: a link followed rings the line with
       the number in it and the next address rings a line without it, and
       after a change to the hour's shift in a copy of the application
       the hour on the sheet is another one, which would stay put if the
       figure were typed in. */
    try {
      const all = el => (el.innerHTML || '') + (el.children || []).map(all).join('');
      const clk = ctx.exeClockRules(), m = clk && clk.model, bark = ctx.exeBarkRules(), costs = ctx.exeActionCosts(), et = ctx.exeEnemyTable();
      const cost = n => { const c = costs.find(x => x.routine.name.startsWith('TGameSys::' + n + '(')); return c && c.cost ? c.cost.v : null; };
      const inRoutine = (val, name) => { const r = val && ctx.exeRoutineAt(val.exe); return !!(r && r.name.startsWith(name + '(')); };
      ctx.showCategory('MECHANICS');
      const mh = all(REGISTRY.get('sheetGrid'));
      // The balloon's figures went to the Barks sheet with its card on 13
      // September 2026. They are the same figures off the same code, so they
      // are still required -- just read from where they now are.
      ctx.showCategory('BARKS');
      const bh = all(REGISTRY.get('sheetGrid'));
      const ringOf = at => { ctx.jumpToExeAt(at); const h = /<span id="listingHit" class="listingHit">([^\n]*)<\/span>/.exec(all(REGISTRY.get('sheetGrid'))); return h ? h[1] : null; };
      if (!m || JSON.stringify(m) !== JSON.stringify({ unitsPerHour: 4096, periods: [4096, 2048, 1365, 1024, 819, 409, 16], levelShift: 1, levelCap: 4, hungerIndex: 0, poisonIndex: 5, fall: 1, deathAt: 1, poisonStep: 1, regenStep: 1 }))
        fail('program figures', 'the clock was misread. Found ' + JSON.stringify(m));
      else if (!inRoutine(clk.hourShift, 'TGameViewer::DoTicks') || !inRoutine(clk.fall, 'TGameViewer::DoTicks') || !clk.day || clk.day.v !== 98304 || clk.nutritionByte.v !== 27 || clk.levelByte.v !== 19 || clk.healthBytes.map(b => b.v).join() !== '14,15' || clk.magicBytes.map(b => b.v).join() !== '16,17' || clk.statusWord.v !== 6 || !clk.healStep || !inRoutine(clk.healStep, 'TGameViewer::DoTicks'))
        fail('program figures', 'the tick routine’s bytes or the day were misread. Found ' + JSON.stringify([clk.day, clk.nutritionByte, clk.levelByte, clk.healthBytes, clk.magicBytes, clk.statusWord, clk.healStep]));
      else if ([clk.poisonBit, clk.regenBit].map(b => (ctx.exeFlagOfStatusBit(b, clk.statusWord.v) || {}).v).join() !== '9,12')
        fail('program figures', 'the status bits are not flags 9 and 12 by TSpellFX::AddAbility. Found ' + JSON.stringify(ctx.exeAbilityMap()));
      else if (!bark || bark.ticks.v !== 240 || bark.width.v !== 128 || bark.height.v !== 32 || !inRoutine(bark.ticks, 'TBark::SetBark'))
        fail('program figures', 'the balloon was misread. Found ' + JSON.stringify(bark));
      else if (cost('MoveCommand') !== 1 || cost('LookCommand') !== 2 || cost('TakeCommand') !== 4 || costs.length < 15)
        fail('program figures', 'the command costs were misread. Found ' + JSON.stringify(costs.map(c => [c.routine.name, c.cost && c.cost.v])));
      else if (!et || JSON.stringify(et.table.v) !== '[2,2,2,2,2,1,0,0,2,0,1,0,2,0,0,2]' || et.alignmentByte.v !== 25 || !et.enemy || et.enemy.v !== 0 || !et.peace || et.peace.v !== 1)
        fail('program figures', 'the enemy table was misread. Found ' + JSON.stringify(et));
      // The character stat for each unit byte, off the constructor: the
      // order the wiki doubted, byte 0 body, 1 reflex, 2 mind, 5 health.
      else if ((sc => !sc || [[0, 9, 'body'], [1, 10, 'reflex'], [2, 11, 'mind'], [5, 14, 'health']].some(([b, to, nm]) => !sc[b] || sc[b].to.v !== to || sc[b].name !== nm || !inRoutine(sc[b].to, 'TActiveMonster::TActiveMonster')))(ctx.exeMonsterStatCopy()))
        fail('program figures', 'the unit stat copy was misread. Found ' + JSON.stringify(ctx.exeMonsterStatCopy()));
      // The hours a hatching egg is limited to: day from 6 to 18, off HatchEgg's two
      // clock constants over the clock's units an hour.
      else if ((h => !h || h.dawn.v !== 6 || h.dusk.v !== 18 || !inRoutine(h.dawn, 'TActiveMonster::HatchEgg'))(ctx.exeHatchHours()))
        fail('program figures', 'the hatching hours were misread. Found ' + JSON.stringify(ctx.exeHatchHours()));
      // The bands a light's distance falls in (exeLightBands), 13 October
      // 2026: half from 4 squares and a quarter from 8, by the two compares
      // of CalcLighting, and the window's walk for "in view".
      else if ((b => !b || !b.near || b.near.v !== 4 || !b.far || b.far.v !== 8 || !b.view || !inRoutine(b.near, 'TViewer::CalcLighting'))(ctx.exeLightBands()))
        fail('program figures', 'the light bands were misread. Found ' + JSON.stringify(ctx.exeLightBands()));
      // The party bar's colors (exePartyColors), 3 October 2026: palette
      // index by state, in the order DrawCharStatus tests them, poison
      // green 2 to sleep blue 9, then hunger gray 7 below nutrition 4 by
      // HasAbility's constant, and white 0 for none; each figure in the
      // routine it is in.
      else if ((p => !p || p.rows.map(r => r.color.v + ':' + (r.hunger ? 'hunger' : r.flag.v)).join() !== '2:9,6:14,5:21,14:13,13:17,9:22,7:hunger' ||
                  !p.plain || p.plain.v !== 0 || !p.hungry || p.hungry.v !== 4 || !inRoutine(p.rows[0].color, 'TStatusWindow::DrawCharStatus') || !inRoutine(p.hungry, 'TSpellFX::HasAbility'))(ctx.exePartyColors()))
        fail('program figures', 'the party bar\u2019s colors were misread. Found ' + JSON.stringify(ctx.exePartyColors()));
      // The alignment's names: the AI's groups by the value each compares.
      else if ((a => !a || ['neutral', 'evil', 'good', 'feral'].some((n, v) => !a.byValue[v] || a.byValue[v].name !== n || !inRoutine(a.byValue[v].at, 'SCombatAIEntry::CalculateObject')))(ctx.exeAlignmentNames()))
        fail('program figures', 'the alignments were misnamed. Found ' + JSON.stringify(ctx.exeAlignmentNames()));
      // The words for a pair of alignments, by the three cases after the four
      // groups, and the alignment JoinParty stores, for the Alignments card.
      else if (((r, j) => !r || ['enemy', 'ally', 'bystander'].some((n, v) => !r[v] || r[v].name !== n || !inRoutine(r[v].at, 'SCombatAIEntry::CalculateObject')) || !j || j.v !== 2 || !inRoutine(j, 'TActiveMonster::JoinParty'))(ctx.exeRelationNames(), ctx.exeJoinAlignment()))
        fail('program figures', 'wrong pairs of alignments ' + JSON.stringify([ctx.exeRelationNames(), ctx.exeJoinAlignment()]));
      // The files beside the game (exePatchFiles), which Patch Types, on the Patches tab,
      // states: Cythera Data and Cythera Patch by STR 129 and
      // 130 in PostInitMac, the patch list STR# 129 of nine names and User
      // Custom Data in OpenScenFile, each in the routine it is in; and
      // the section drawing all three names.
      else if ((p => !p || !p.data || p.data.name !== 'Cythera Data' || p.data.id.v !== 129 || !p.patch || p.patch.name !== 'Cythera Patch' || p.patch.id.v !== 130 ||
                  !inRoutine(p.patch.id, 'TDelverApp::PostInitMac') || !p.list || p.list.v !== 129 || !p.count || p.count.v !== 9 || !inRoutine(p.list, 'TDelverApp::OpenScenFile') ||
                  !p.custom || p.custom.v !== 'User Custom Data' || !inRoutine(p.custom, 'TDelverApp::OpenScenFile'))(ctx.exePatchFiles()))
        fail('program figures', 'the files beside the game were misread. Found ' + JSON.stringify(ctx.exePatchFiles()));
      else if ((ctx.showCategory('PATCHES'), (h => !/Patch Types/.test(h) || !/Cythera Patch/.test(h) || !/User Custom Data/.test(h) || !/listing up to /.test(h))(all(REGISTRY.get('sheetGrid')))))
        fail('program figures', 'the Patches tab is without the three ways to use a patch in the game');
      // A unit's flags as the creature moves (exeUnitMoveRules): CanMove's
      // five rules, unit bits against square bits, and the two tests of the
      // word through the monster's pointer, each in the routine it is
      // in. Then the names on four units, linked; the harpy's 0x0002 shown
      // for its use in the code and nowhere as flight; and with no
      // application open the same bits left as numbers.
      else if ((r => !r || JSON.stringify(r.map(x => [x.kind, x.unit >>> 0, x.square === undefined ? null : x.square >>> 0])) !==
                  JSON.stringify([['onto', 0x40000008, 0x80000200], ['onto', 0xB, 0x300], ['only', 0x20000000, 0x100], ['off', 0x10000000, 0x40000000],
                                  ['onto', 0x80, 0x10800], ['steps', 2, null], ['doors', 4, null], ['party', 0x80000000, null]]) ||
                  !r.slice(0, 5).every(x => inRoutine({ exe: x.at }, 'TGameSys::CanMove')) || !inRoutine({ exe: r[7].at }, 'TGameSys::CanMove') ||
                  !inRoutine({ exe: r[5].at }, 'TActiveMonster::HandleMove') || !inRoutine({ exe: r[6].at }, 'TActiveMonster::CanMove'))(ctx.exeUnitMoveRules()))
        fail('program figures', 'the movement rules of a unit’s flags were misread. Found ' + JSON.stringify(ctx.exeUnitMoveRules()));
      else if ((() => {
        const flagsText = f => ctx.monsterFlagsHTML(f).replace(/<[^>]+>/g, '');
        const harpy = ctx.monsterFlagsHTML(0x00083042);
        return !/jumpToExeAt\(\d+\)[^>]*>can move onto water or pool</.test(harpy) || !/>sets off nothing it steps on</.test(harpy) || /\bfl(y|ies|ight)\b/.test(harpy) ||
               !/cannot move onto a rope or fence/.test(flagsText(0x10004000)) || !/moves only onto water, shore or pool/.test(flagsText(0x20001001)) ||
               !/can move onto a mousehole/.test(flagsText(0x40084040)) || !/immune to fire · can move onto lava/.test(flagsText(0x000200F2)) ||
               // The king: the party's mark named, and the bits nothing tests marked as such.
               !/can move onto a party member’s square/.test(flagsText(0x800201F4)) || !/\+0x30 \(read by nothing\)/.test(flagsText(0x800201F4)) ||
               // The death script's 0x2000, linked to its test there.
               !/jumpToScriptAt\(3725,\d+\)[^>]*>fades away with its parts when it dies</.test(harpy) ||
               // Over every unit 0x0010, 0x0020 and 0x1000 are unread in the program and the scripts, and
               // nothing else is.
               ctx.parseMonsterStats().filter(u => !u.blank).map(u => /\+0x([0-9A-F]+) \(read by nothing\)/.exec(flagsText(u.flags))).reduce((a, m) => (a | (m ? parseInt(m[1], 16) : 0)) >>> 0, 0) !== 0x1030;
      })())
        fail('program figures', 'a unit’s flags are without their uses in the program. Found ' + ctx.monsterFlagsHTML(0x00083042));
      // A record's byte 31, the size a created creature was made at: the
      // constructor's store of it, and the form's link to that store.
      else if ((c => !c || c.v !== 31 || !inRoutine(c, 'TActiveMonster::TActiveMonster') ||
                     !new RegExp('list was <button[^>]*jumpToExeAt\\(' + c.exe + '\\)[^>]*>made at</button>').test(ctx.charEditHTML(1)))(ctx.exeCreatureSize()))
        fail('program figures', 'byte 31 is not linked to the constructor that stores it. Found ' + JSON.stringify(ctx.exeCreatureSize()));
      else if ((h => /water|steps on|jumpToExeAt|read by nothing/.test(h) || !/\+0x81002 \(unidentified\)/.test(h))(withoutApp(() => ctx.monsterFlagsHTML(0x00083042))))
        fail('program figures', 'with no application open there is still something from the program in a unit’s flags. Found ' + withoutApp(() => ctx.monsterFlagsHTML(0x00083042)));
      // The five 2012 bed measurements, with the program's clock.
      else if ([[4, {}, 12], [4, { regenerating: true }, 42], [4, { fed: false, regenerating: true }, 30], [3, {}, 10], [3, { regenerating: true }, 35]]
        .some(([q, o, expected]) => ctx.mechBedRate(6, q, Object.assign({ fed: true, div: ctx.sleepRules().div.v, clock: m }, o)) !== expected))
        fail('program figures', 'the bed rates on the program’s clock do not reproduce the 2012 measurements');
      else if (/to read the program’s numbers here/.test(mh) || !new RegExp('jumpToExeAt\\(' + clk.hourShift.exe + '\\)').test(mh) || !/flag <button[^>]*>9<\/button>, Poisoned/.test(mh) || !/every <button[^>]*>30 minutes<\/button> at levels 2 and 3/.test(mh))
        fail('program figures', 'the Mechanics sheet is without the program’s figures as links');
      else if (!/<b>4 seconds<\/b>/.test(bh) || !new RegExp('jumpToExeAt\\(' + bark.ticks.exe + '\\)').test(bh))
        fail('program figures', 'the Barks sheet is without the balloon’s figures as links');
      else {
        // The listing is in pseudo-code at first (EXE_VIEW). In words the
        // ringed line is a description of the instruction, and its name is in
        // the code view.
        if (ctx.EXE_VIEW !== 'pseudo') fail('program figures', 'a routine is first shown in ' + ctx.EXE_VIEW + ', not pseudo-code');
        ctx.EXE_VIEW = 'words';
        const flagsText = ringOf(bark.ticks.exe);
        ctx.EXE_VIEW = 'code';
        const hit = ringOf(bark.ticks.exe), miss = ringOf(bark.ticks.exe + 4);
        // The third view folds the instruction into a statement, which still
        // has its figure, and a line of it is ringed.
        ctx.EXE_VIEW = 'pseudo';
        const folded = ringOf(bark.ticks.exe);
        if (!folded || !/240/.test(folded) || /addi 3, 3/.test(folded)) fail('program figures', 'there is no ring in the pseudo-code on a statement with the balloon’s figure. Found ' + JSON.stringify(folded));
        if (!flagsText || !/Add 240 to a value\./.test(flagsText) || /addi/.test(flagsText)) fail('program figures', 'the listing in words does not say what the balloon’s instruction does. Found ' + JSON.stringify(flagsText));
        else if (!hit || !/addi 3, 3, 240/.test(hit) || !miss || /240/.test(miss)) fail('program figures', 'there is no ring on the instruction after a click on the balloon’s link. Found ' + JSON.stringify([hit, miss]));
        else {
          const app = ctx.APP_DATA, img = ctx.appImage();
          const at = img.pef.sections[img.codeIndex].containerOffset + clk.hourShift.exe;
          const copy = app.slice();
          const w = ((copy[at] << 24) | (copy[at + 1] << 16) | (copy[at + 2] << 8) | copy[at + 3]) >>> 0;
          const moved = ((w & ~(0x1F << 11)) | (11 << 11)) >>> 0;
          copy[at] = moved >>> 24; copy[at + 1] = (moved >>> 16) & 255; copy[at + 2] = (moved >>> 8) & 255; copy[at + 3] = moved & 255;
          ctx.APP_DATA = copy; ctx.APP_PEF = null;
          ctx.showCategory('MECHANICS');
          const changed = all(REGISTRY.get('sheetGrid'));
          const hour = (ctx.exeClockRules().unitsPerHour || {}).v;
          ctx.APP_DATA = app; ctx.APP_PEF = null;
          if (hour !== 2048 || !/1\/<button[^>]*>2048<\/button> of an hour/.test(changed)) fail('program figures', 'the hour did not follow a changed shift in the program. Found ' + hour);
          else console.log(`  program figures: the clock, ${costs.length} command costs, the balloon and the enemy table read off the code. The balloon's link is to "${hit.replace(/<[^>]*>/g, '').trim().slice(0, 40)}", and a shift of 11 makes the hour ${hour} units`);
        }
      }
    } catch (e) { fail('program figures', e); }

    /* The per-class cache, computed for every class (classCacheWord) from
       the class table and the map read off FillIntfCache (exeIntfCache).
       Held to two facts the notes established by reading the routine:
       the GetMessage has-bit is set for a class exactly when there is a
       member 21 in its table, and a class whose Weight is a plain
       number has that
       number in the byte side table and does NOT have the tag bit, which
       was set for every class with a weight before 24 September 2026.
       Then the word must be on the item page. */
    try {
      const all = el => (el.innerHTML || '') + (el.children || []).map(all).join('');
      const ic = ctx.exeIntfCache();
      const tiles = ctx.getPropTileList();
      const msgBit = ic && ic.has.find(h => h.key === 21), tagBit = ic && ic.bits.find(b => b.key === 36 && b.tag);
      let classes = 0, listeners = 0, weighed = 0, tagged = 0, bad = null, doorPt = null, doorWord = null;
      if (!ic || !msgBit || !tagBit) bad = 'the map read off FillIntfCache has no GetMessage has-bit or no Weight tag bit. Found ' + JSON.stringify(ic && { has: ic.has.map(h => h.key), tags: ic.bits.filter(b => b.tag).map(b => b.key) });
      for (let pt = 0; pt < tiles.length && !bad; pt++) {
        if (tiles[pt] === undefined) continue;
        const cw = ctx.classCacheWord(pt), cls = ctx.parseItemClass(pt);
        if (!cw || !cls) continue;
        classes++;
        const has = key => cls.data.some(f => f.key === key) || cls.code.some(f => f.key === key) || cls.text.some(f => f.key === key);
        if (!!(cw.value & msgBit.cacheBit.v) !== has(21)) { bad = 'class ' + pt + ': the GetMessage bit differs from the table'; break; }
        if (has(21)) { listeners++; if (doorPt === null) { doorPt = pt; doorWord = cw.value; } }
        const w = cls.data.find(f => f.key === 36);
        if (w && w.words.length === 1 && !(w.words[0] & 0xF0000000)) {
          weighed++;
          const side = cw.tables.find(t => t.key === 36);
          if (!side || side.value !== (w.words[0] & 0xFF)) { bad = 'class ' + pt + ': a plain weight of ' + w.words[0] + ' is not in the byte side table'; break; }
          if (cw.value & tagBit.cacheBit.v) { bad = 'class ' + pt + ': a plain weight has the not-a-plain-number bit'; break; }
        } else if (has(36)) { tagged++; if (!(cw.value & tagBit.cacheBit.v)) { bad = 'class ' + pt + ': a weight that is not a plain number lacks the tag bit'; break; } }
        for (const b of cw.bits) if (!(cw.value & b.bit.v)) { bad = 'class ' + pt + ': a bit listed is not in the word'; break; }
      }
      if (bad) fail('class cache', bad);
      else if (!listeners || !weighed) fail('class cache', 'no class with a GetMessage or a plain weight, so nothing was measured');
      else {
        ctx.showItemDetail(doorPt);
        const ph = all(REGISTRY.get('sheetGrid'));
        const hexw = ctx.propWordHex(doorWord);
        ctx.showPropTypeDetail(doorPt);
        const pp = all(REGISTRY.get('sheetGrid'));
        if (!/In the application/.test(ph) || ph.indexOf(hexw) < 0 || !/FillIntfCache/.test(ph)) fail('class cache', 'the item page for class ' + doorPt + ' does not show its cache word ' + hexw);
        else if (!/In the application/.test(pp) || pp.indexOf(hexw) < 0) fail('class cache', 'the creatures-and-props page for class ' + doorPt + ' does not show its cache word ' + hexw);
        // Stated, not left out (16 October 2026): for a class with nothing
        // noted that is stated beside the subjects of the routine, and a
        // kind with no
        // class script at all states that, on both pages.
        else if ((() => {
          const named = re => { for (let pt = 0; pt < tiles.length; pt++) if (re.test(ctx.propTypeName(pt) || '')) return pt; return -1; };
          const tree = named(/^ancient tree$/i), fume = named(/^fumerole$/i);
          if (tree < 0 || fume < 0) { fail('class cache', 'no ancient tree or fumerole by name to check'); return true; }
          for (const [pt, expected] of [[tree, /None of them applies to this kind/], [fume, /This kind has no class script/]]) {
            ctx.showItemDetail(pt); const a = all(REGISTRY.get('sheetGrid'));
            ctx.showPropTypeDetail(pt); const b = all(REGISTRY.get('sheetGrid'));
            if (!expected.test(a) || !expected.test(b)) { fail('class cache', ctx.propTypeName(pt) + '\u2019s pages do not say ' + expected + ' (item page ' + expected.test(a) + ', creatures-and-props page ' + expected.test(b) + ')'); return true; }
          }
          return false;
        })()) ;
        else console.log(`  class cache: ${classes} classes, ${listeners} with a GetMessage, ${weighed} with a plain weight and ${tagged} with another kind. Class ${doorPt} shows ${hexw}. The ancient tree shows nothing applies and the fumerole that it has no class script`);
      }
    } catch (e) { fail('class cache', e); }

    /* Who tests each bit of the cache (exeTocReaders), held to readings
       made by hand on 7 November 2026 (GRIMOIRE-NOTES.md, under
       `grimoire/hard-coded-2v8am9`). The true readers must be found, and
       they cover each form the walk follows: an unrotated test
       (CanMove on 0x40), a word spilled to the stack and loaded back
       (SetStage on 0x100000), a mask built in a register for the X-form
       AND (SetStage on 0x01000800) and a byte table (LoadLevelProps on
       0x04000000). The false readers are the negative control: each is a test
       of another value in a register that once had the word in it, which the
       scan reported until v1.374.5, and none may come back. */
    try {
      const ic = ctx.exeIntfCache();
      const readers = ic ? ctx.exeTocReaders(ic.cacheDisp.v) : [];
      const tests = (routine, bit) => readers.some(r => r.routine === routine && r.masks.some(m => (m.mask & bit) === bit));
      const must = [['TActiveMonster::CanMove', 0x40], ['TGameSys::DropCommand', 0x08], ['LoadLevelProps', 0x04000000], ['TViewer::SetStage', 0x00100000], ['TViewer::SetStage', 0x01000000], ['TViewer::SetStage', 0x800], ['GetItemCount', 0x100], ['TGameSys::SendSignal', 0x10000]];
      const mustNot = [['TGameSys::MoveCommand', 0x02], ['TViewer::InteractProps', 0x04], ['TViewer::SetStage', 0x10], ['TGameViewer::MagicMap', 0x200], ['TGameViewer::DoTicks', 0x80], ['TActiveMonster::CanMove', 0x20000000]];
      const untested = [0x01, 0x02, 0x04, 0x10, 0x1000, 0x800000].filter(bit => !readers.some(r => r.masks.some(m => m.mask & bit)));
      const missing = must.filter(([r, b]) => !tests(r, b)), extra = mustNot.filter(([r, b]) => tests(r, b));
      const said = list => list.map(([r, b]) => r + ' on ' + ctx.propWordHex(b)).join(', ');
      if (!ic || !readers.length) fail('cache readers', 'no FillIntfCache map or no routine with a load of the cache');
      else if (missing.length) fail('cache readers', 'true readers not found (' + said(missing) + ')');
      else if (extra.length) fail('cache readers', 'a test of another register counted as a reader again (' + said(extra) + ')');
      else console.log(`  cache readers: ${readers.length} routines, the ${must.length} true readers found and none of the ${mustNot.length} false ones, and in no routine is there a test of ${untested.map(b => ctx.propWordHex(b)).join(', ')}`);
    } catch (e) { fail('cache readers', e); }

    /* Who ScheduleTime schedules, read off the routine (exeScheduleRules):
       the four tests as the notes read them on 24 September 2026, the
       behavior 112 traced to its scripts, and the Schedules
       sheet stating the rule only while the application is open. */
    try {
      const all = el => (el.innerHTML || '') + (el.children || []).map(all).join('');
      const inRoutine = (val, name) => { const r = val && ctx.exeRoutineAt(val.exe); return !!(r && r.name.startsWith(name + '(')); };
      const character = ctx.exeScheduleRules();
      const waits = character ? ctx.behaviorSetSites(character.waiting.value.v) : [];
      if (!character) fail('who is scheduled', 'ScheduleTime was not read');
      else if (character.partyBit.byte.v !== 8 || character.partyBit.bit.v !== 0x40 || character.aliveBit.byte.v !== 6 || character.aliveBit.mask.v !== 1 || character.waiting.byte.v !== 22 || character.waiting.value.v !== 112 || character.monsterWord.disp.v !== 28)
        fail('who is scheduled', 'the tests were misread. Found ' + JSON.stringify([character.partyBit, character.aliveBit, character.waiting, character.monsterWord]));
      else if (!inRoutine(character.waiting.value, 'ScheduleTime') || !inRoutine(character.monsterWord.disp, 'ScheduleTime')) fail('who is scheduled', 'a figure is linked outside ScheduleTime');
      else if (waits.length < 2 || !waits.some(w => w.resid === 0x1806) || !waits.some(w => w.resid === 0x1AF6)) fail('who is scheduled', 'behavior 112 is set by ' + waits.map(w => '0x' + w.resid.toString(16)).join(' '));
      else {
        ctx.showCategory('SCHEDULES');
        const sh = all(REGISTRY.get('sheetGrid'));
        const wh = withoutApp(() => { ctx.showCategory('SCHEDULES'); return all(REGISTRY.get('sheetGrid')); });
        if (!/ScheduleTime/.test(sh) || !/told to wait/.test(sh) || !/jumpToExeAt\(/.test(sh)) fail('who is scheduled', 'the Schedules sheet is without the rule with the application open');
        else if (/told to wait|jumpToExeAt\(/.test(wh) || !/not open/.test(wh)) fail('who is scheduled', 'with no application the rule is on the sheet, or there is no word of the program not being open');
        else {
          // And in the day walker are the three tests with an answer in the
          // record:
          // character 96 starts with the alive bit clear and the hero in the
          // party, so each stands at their record's square all day with the
          // reason on the post; without the program, no reason is given.
          const d96 = ctx.scheduleDay(96), d1 = ctx.scheduleDay(1);
          const plain = withoutApp(() => ctx.scheduleDay(96).some(e => e.why));
          if (!(d96.length === 1 && d96[0].fromRecord && d96[0].why === 'dead')) fail('who is scheduled', 'character 96 is not left standing as dead. Found ' + JSON.stringify(d96.slice(0, 2)));
          else if (!(d1.length === 1 && d1[0].why === 'in the party')) fail('who is scheduled', 'the hero is not left standing as in the party. Found ' + JSON.stringify(d1.slice(0, 2)));
          else if (plain) fail('who is scheduled', 'with no application open the day walker still applies the program’s tests');
          else if (!/not scheduled, dead/.test((ctx.characterDossier(96) || {}).notScheduled ? 'not scheduled, ' + ctx.characterDossier(96).notScheduled : '')) fail('who is scheduled', 'the dossier does not say why 96 is not scheduled');
          else console.log(`  who is scheduled: four tests read off ScheduleTime. There are ${waits.length} scripts for behavior 112, the Wait command among them, and it is on the sheet. Character 96 stands dead all day and the hero in the party`);
        }
      }
    } catch (e) { fail('who is scheduled', e); }
    /* What each behavior does, off DoMove (exeBehaviors, 2 October 2026;
       the workbench's doc/behaviors.md is the reading): the table's 171
       cases, a handful of them as the reading has them with their waits,
       each linked inside DoMove; the Schedules sheet giving a behavior by
       the game's word with the number linked; and with no application
       open the game's words alone, no link. */
    try {
      const all = el => (el.innerHTML || '') + (el.children || []).map(all).join('');
      const b = ctx.exeBehaviors();
      const expected = [[0, 'stands still', 8], [1, 'follows the party leader', null], [3, 'fights and attacks the strongest', null], [7, 'retreats', null],
                    [138, 'paces north and south', 12], [141, 'paces east and west', 16], [135, 'stands facing east', 20], [144, 'wanders', 20],
                    [145, 'nothing of its own', null], [147, 'eats', 32], [150, 'comes to the party leader and talks', 8], [200, 'fights by combat program 200', null]];
      const bad = expected.filter(([v, does, wait]) => { const d = ctx.behaviorDoes(v); return !d || d.does !== does || (wait === null ? false : !d.wait || d.wait.v !== wait); });
      const linked = expected.filter(([v]) => { const d = ctx.behaviorDoes(v); return d && d.at; }).every(([v]) => { const r = ctx.exeRoutineAt(ctx.behaviorDoes(v).at.exe); return r && r.name.startsWith('TActiveMonster::DoMove('); });
      if (!b || b.count !== 171) fail('behaviors', 'DoMove’s table was not read. Found ' + JSON.stringify(b && b.count));
      else if (bad.length) fail('behaviors', 'misread: ' + bad.map(([v]) => v + ' ' + JSON.stringify(ctx.behaviorDoes(v))).join('; '));
      else if (!linked) fail('behaviors', 'a behavior is linked outside DoMove');
      else {
        ctx.showCategory('SCHEDULES');
        const sh = all(REGISTRY.get('sheetGrid'));
        const wh = withoutApp(() => { ctx.showCategory('SCHEDULES'); return all(REGISTRY.get('sheetGrid')); });
        if (!/jumpToExeAt\(\d+\)[^>]*>144<\/button> <span title="wanders, waits 20 between turns">working<\/span>/.test(sh) || !/>145 <span title="nothing of its own">sleeping<\/span>/.test(sh) || !/>comes to the party leader and talks</.test(sh))
          fail('behaviors', 'the Schedules sheet does not say the behaviors with their links');
        else if (/comes to the party leader|jumpToExeAt\(\d+\)[^>]*>144</.test(wh) || !/144 <span>working<\/span>/.test(wh))
          fail('behaviors', 'with no application the Schedules sheet shows more than the game’s words, or not them');
        else {
          /* The Behaviors view (9 December 2026): a row for 17, which is
             only in the program (tested in Regroup and set nowhere), and
             for 112 with the Wait command among its scripts; the
             values with neither a handler nor a use as ranges; without the
             program, the file's values alone and no link into DoMove. */
          ctx.showCategory('BEHAVIORS');
          const bv = all(REGISTRY.get('sheetGrid'));
          const bw = withoutApp(() => { ctx.showCategory('BEHAVIORS'); return all(REGISTRY.get('sheetGrid')); });          const row = (html, v) => (html.split('<tr>').find(r => new RegExp('^<td class="num">(<button[^>]*>)?' + v + '<').test(r)) || '');
          if (!/follows the party leader/.test(row(bv, 17)) || !/jumpToExeAt\(/.test(row(bv, 17)))
            fail('behaviors view', 'no linked row for 17');
          else if (!/0x1AF6|Wait/i.test(row(bv, 112)) || !/schedule posts?/.test(row(bv, 145)))
            fail('behaviors view', 'the uses of 112 or 145 are missing');
          else if (!/no handler and no use in the file are [^<]*18 to /.test(bv))
            fail('behaviors view', 'the unused values are missing at the end');
          else if (row(bw, 17) || /jumpToExeAt\(/.test(bw) || !/Open the program/.test(bw))
            fail('behaviors view', 'with no application the program’s rows or links are in the view');
          else console.log(`  behaviors: ${b.count} cases off DoMove, ${expected.length} pinned with their waits. They are linked on the Schedules sheet. In the Behaviors view is a row for each with its uses`);
        }
      }
    } catch (e) { fail('behaviors', e); }
    /* The sky of the hour, off DrawSky, CalcLocations and gXPos (exeSkyRules).
       The hour table is black at midnight, cyan ("white") at noon and
       half and half ("gray") in the sunrise and sunset hours; the sun at noon
       stands in the middle of the strip; a strip painted at noon and at
       midnight differs, and one painted twice at the same time is the same. */
    try {
      const r = ctx.exeSkyRules();
      const rise = r && Math.floor(r.sunrise.v / (1 << r.hourUnit.v)), set = r && Math.floor(r.sunset.v / (1 << r.hourUnit.v));
      const Q = r && r.quarters.v, noon = r && ctx.skyScene(r, 0, Q / 2);
      const paint = q => { const cv = ctx.document.createElement('canvas'); ctx.paintStripSky(cv, 0x8400, true, r, 0, q);
                           const d = cv.getContext('2d').getImageData(0, 0, 288, 32); return Array.from((d.data || d).subarray(0, 288 * 32 * 4)).join(','); };
      if (!r) fail('sky', 'the sky was not read out of DrawSky');
      else if (r.hours[0].name !== 'black' || r.hours[12].name !== 'white' || r.hours[rise].name !== 'gray' || r.hours[set].name !== 'gray')
        fail('sky', 'the wrong hour table. Found ' + r.hours.map(h => h.name).join(' '));
      else if (!(rise < set) || !r.moons.length) fail('sky', 'sunrise ' + rise + ', sunset ' + set + ', ' + r.moons.length + ' moons');
      else if (Math.abs(noon.bodies[0].x + 16 - 144) > 16) fail('sky', 'the sun at noon is at x ' + noon.bodies[0].x);
      else if (paint(Q / 2) === paint(0) || paint(Q / 2) !== paint(Q / 2)) fail('sky', 'the strip does not change between noon and midnight, or changes by itself');
      else console.log('  sky: sunrise ' + rise + ':00, sunset ' + set + ':00, ' + r.moons.length + ' moons. Black at midnight, the sun overhead at noon');
    } catch (e) { fail('sky', e); }
    /* Which syscalls take a character, read off their handlers
       (exeSyscallCharacterArgs): JoinParty's first argument indexes the
       character table, so Aethon's "join party 97" names him, and
       TalkParticipant's reaches it two calls down. PlaySound's never reaches
       it. */
    try {
      const ca = ctx.exeSyscallCharacterArgs();
      const SYM = peek('DVM_SYM').syscall, op = nm => +Object.keys(SYM).find(k => SYM[k] === nm);
      ctx.jumpToResource(0x1861); ctx.setScriptPane('read');
      const h = REGISTRY.get('textContent').innerHTML;
      ctx.setScriptFold('structured');
      if (!ca || !ca.get(op('JoinParty')) || !ca.get(op('TalkParticipant')) || ca.get(op('PlaySound'))) fail('read view', 'the syscalls that take a character were misread. Found ' + JSON.stringify(ca && [...ca].map(([k, v]) => [k, [...v]])));
      else if (!/partyjoin Aethon \(97\)/i.test(h) || !/setportrait Meleager \(34\), 1/i.test(h)) fail('read view', 'a character given by number to a syscall is not named');
      else console.log('  read view: ' + ca.size + ' syscalls take a character by the program. Aethon joins by name');
    } catch (e) { fail('read view', e); }
    /* The program's names, read out of the application at every render
       (programNames), and nothing when it is not open. The syscalls against
       the handler table read here, a listing and the Read view printing
       them; the flags against the ObjectFlags list at AddAbility's range;
       the two bits against the AI's tests. Then the application is
       cleared and the same three must fall back -- delvmod's name, a
       number, nothing -- which is the control that the names are read and
       not kept. */
    try {
      const st = ctx.exeSyscallTable(), pn = ctx.programNames();
      const syscallNames = new Map((st ? st.entries : []).filter(x => x.name).map(x => [x.op, x.name]));
      ctx.jumpToResource(0x1861); ctx.setScriptFold(false);
      const raw = REGISTRY.get('textContent').innerHTML;
      ctx.setScriptFold('structured');
      const folded = REGISTRY.get('textContent').innerHTML;
      if (!pn || !pn.syscalls || !syscallNames.size) fail('program names', 'the handler table was not read');
      else if ([...syscallNames].some(([op, n]) => pn.syscalls.get(op) !== n)) fail('program names', 'programNames and the handler table differ');
      // The name is a link to its handler since v1.380.0 (handlerLink).
      else if (!/sys (<a [^>]*>)?nearby/.test(raw) || /sys (<a [^>]*>)?IsInParty/.test(raw) || !/\bnearby(<\/a>)?\(/.test(folded)) fail('program names', 'the listing is without the program\u2019s names');
      else if (ctx.dvmFlagName(9) !== 'Poisoned' || ctx.dvmFlagName(18) !== 'Night Vision' || ctx.dvmFlagName(0) !== null || ctx.dvmFlagName(24) !== null)
        fail('program names', 'the flags are misnamed. Found ' + [9, 18, 0, 24].map(ctx.dvmFlagName).join(', '));
      else if (ctx.dvmBitFlagName(6) !== 'InParty' || ctx.dvmBitFlagName(7) !== 'BeenMet') fail('program names', 'the byte-8 bits are misnamed');
      else {
        const keep = [ctx.APP_DATA, ctx.APP_RSRC];
        ctx.APP_DATA = null; ctx.APP_RSRC = null;
        const off = [ctx.dvmSyscallShown('IsInParty'), ctx.dvmFlagName(9), ctx.dvmBitFlagName(6)];
        [ctx.APP_DATA, ctx.APP_RSRC] = keep;
        if (off[0] !== 'IsInParty' || off[1] !== null || off[2] !== null) fail('program names', 'without the application the names do not fall back. Found ' + JSON.stringify(off));
        else console.log('  program names: ' + syscallNames.size + ' syscalls, ' + Object.keys(pn.flags || {}).length + ' flags and ' + Object.keys(pn.bits || {}).length + ' bits read out of the application. Without it, delvmod\u2019s names and numbers');
      }
    } catch (e) { fail('program names', e); }
    /* The senders of every signal, theft and the resistances, 31 December
       2026. The signals from 256 up are in the scripts except for the theft's,
       which is TakeCommand's, so all of it is read with the program open. The
       lever's and the pedestal's signals are in the records of the map, the
       egg's is by the kind with a call of SendSignal, and each of the five
       ways of sending has a line here. */
    try {
      const s = ctx.signalSenders(), has = (zone, signal, how) => s.some(x => x.zone === zone && x.signal === signal && x.how === how);
      const cr = ctx.crimeRules(), th = ctx.theftRules(), rr = ctx.resistRules();
      const left = [[2, 1, 'placed'], [2, 1, 'script'], [9, 216, 'pedestal'], [19, 205, 'placed'], [25, 101, 'egg'], [25, 32, 'pedestal'], [null, 134, 'item'], [null, 256, 'theft'], [null, 321, 'script']].filter(k => !has(...k));
      const gone = [...ctx.signalReceivers().props].flatMap(([v, l]) => l.filter(p => !s.some(x => x.signal === v && (x.zone === null || x.zone === p.zone))).map(p => p.zone + ':' + v)).sort().join();
      if (left.length) fail('signal senders', 'not found ' + JSON.stringify(left));
      else if (gone !== '11:200,24:1,25:13,25:14,25:4') fail('signal senders', 'the things with no sender are ' + gone);
      else if (!cr || cr.attack.v !== 321 || cr.theft.v !== 320 || !cr.karma || cr.karma.v !== 1 || !cr.companionAttack || !cr.goodAttack || !cr.goodTheft) fail('signal senders', 'the replies to a theft or an attack were misread. Found ' + JSON.stringify(cr));
      else if (!/Alaric.*and.*Magpie/.test(ctx.goodPeople())) fail('signal senders', 'the people of a good kind are ' + ctx.goodPeople());
      else if (!th || th.thievery.v !== 214 || th.awareness.v !== 205 || th.sides !== 6 || th.zones.length !== 16 || th.flags.map(f => f.v).join() !== '0,8') fail('theft', 'misread. Found ' + JSON.stringify(th));
      else if (!rr || rr.rules.map(r => r.factor).join() !== '0,0,0,0.5,2,0,0.5,0,0') fail('resistances', 'misread. Found ' + JSON.stringify(rr));
      // A skeleton (0x8400) halves an edge, not one that is also blunt. A demon
      // (0x0980) is hurt only by magic, and half by a spell.
      else if ([[0x8400, 1], [0x8400, 5], [0x8400, 32], [0x980, 1], [0x980, 0x42], [0x980, 0x81], [0x200, 8]].map(([f, t]) => ctx.resistFactor(rr.rules, f, t)).join() !== '0.5,1,0,0,0.5,1,2') fail('resistances', 'the grid is worked out wrong');
      else console.log('  signals, theft and resistances. ' + s.length + ' senders, ' + th.zones.length + ' places without theft, ' + rr.rules.length + ' rules for damage');
    } catch (e) { fail('signal senders', e); }
    /* What a signal reaches, 12 September 2026. These figures are the
       APPLICATION's, so they are pinned here and not in the puzzles block.
       signalRules() returns null until the application is adopted, and the
       first version of these pins sat up there guarded by `sg &&`, which
       meant every one of them was skipped and the suite went green having
       tested nothing. Here the application is open, so the reader MUST
       return something: a null is a failure, not a skip.

       The 256 threshold is the figure that matters to the scenario. Every
       signal in it is below the threshold (34 and 35 for the bells, 129 and
       131 for the music locks, 201 to 211 in the Hall of Truth), which is
       why props answer a signal at all; if it were ever read as a smaller
       number the sheet would quietly stop explaining any of those puzzles. */
    try {
      const sg = ctx.signalRules();
      if (!sg) fail('program signals', 'the dispatcher was not read even with the application open');
      else if (!/TGameSys::SendSignal/.test(sg.name)) fail('program signals', 'the wrong routine was read. Found ' + sg.name);
      else if (!sg.method || sg.method.v !== 21) fail('program signals', 'the message is not method 21, GetMessage. Found ' + JSON.stringify(sg.method));
      else if (!sg.under || sg.under.v !== 256) fail('program signals', 'the threshold below which things are visited was misread. Found ' + JSON.stringify(sg.under));
      else if (!sg.slots || sg.slots.v !== 512) fail('program signals', 'the character slot count was misread. Found ' + JSON.stringify(sg.slots));
      else if (!sg.mask || sg.mask.v !== 0x5D) fail('program signals', 'the flags mask was misread. Found ' + JSON.stringify(sg.mask));
      else if (sg.sends < 3) fail('program signals', 'only ' + sg.sends + ' dispatches, so the walk through the routine is wrong');
      else if (!sg.gremlin || !/OnSignal/.test(sg.gremlin.name)) fail('program signals', 'the tail call was not found. Found ' + JSON.stringify(sg.gremlin));
      else if (typeof sg.method.exe !== 'number' || typeof sg.under.exe !== 'number')
        fail('program signals', 'a figure has no address, so it cannot link to its instruction');
      else console.log(`  program signals: GetMessage to the zone and the room, then things below ${sg.under.v} by Data1, then ${sg.slots.v} character slots, then ${sg.gremlin.name}. ${sg.sends} dispatches`);
    } catch (e) { fail('program signals', e); }
    /* The hero's portrait off the program, v1.111.0: the slot arithmetic in
       TCreatePlayerDialog::GetPortrait and the two ids in CreatePlayer, and
       the hero's page stating them as links with the file's twelve choices,
       each an image that opens its resource. The application is open here,
       so a null is a failure. Since 1 October 2026 the count the dialog
       offers is read too, the picker list's rows times its columns from the
       constructor and the six-a-column stride from its LDEFDraw, and the
       sentence states both sixes as links: offered, and in the file but
       never drawn. */
    try {
      const pc = ctx.exePortraitChoice();
      const inRoutine = (val, name) => { const r = val && ctx.exeRoutineAt(val.exe); return !!(r && r.name.startsWith(name + '(')); };
      if (!pc || pc.perRow.v !== 6 || pc.first.v !== 240 || pc.base.v !== 0x87FF || pc.writes.v !== 0x8800)
        fail('hero portrait', 'the portrait choice was misread. Found ' + JSON.stringify(pc));
      else if (!inRoutine(pc.first, 'TCreatePlayerDialog::GetPortrait') || !inRoutine(pc.writes, 'CreatePlayer'))
        fail('hero portrait', 'the source of a figure is another routine than its link. Found ' + JSON.stringify(pc));
      else if (!pc.offered || pc.offered.rows !== 3 || pc.offered.cols !== 2 || pc.offered.count.v !== 6 || pc.offered.stride.v !== 6 ||
               !inRoutine(pc.offered.count, 'TCreatePlayerDialog::TCreatePlayerDialog') || !inRoutine(pc.offered.stride, 'TPortraitList::LDEFDraw'))
        fail('hero portrait', 'the portraits offered were misread. Found ' + JSON.stringify(pc.offered));
      else {
        ctx.showCharacterDetail(1);
        const grid = REGISTRY.get('sheetGrid');
        const html = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(grid);
        const titles = []; (function w(el) { if (el.title) titles.push(el.title); (el.children || []).forEach(w); })(grid);
        const opens = titles.filter(t => /^portrait 0x88[0-9A-F]{2}, tap to open$/.test(t));
        const flagsText = html.replace(/<[^>]+>/g, '');
        if (!new RegExp('jumpToExeAt\\(' + pc.writes.exe + '\\)').test(html) || !/There are 6 choices at character creation\./.test(flagsText) || /not displayed/.test(flagsText) ||
            !new RegExp('jumpToExeAt\\(' + pc.offered.count.exe + '\\)').test(html))
          fail('hero portrait', 'the hero’s page is without the program’s figures as links. Found ' + html.replace(/<[^>]+>/g, '').slice(0, 300));
        else if (opens.length !== 7 || !opens.includes('portrait 0x8800, tap to open') || !opens.includes('portrait 0x88F0, tap to open'))
          fail('hero portrait', 'the portraits do not open their resources. Found ' + JSON.stringify(opens));
        else console.log(`  hero portrait: slot ${pc.first.v} + ${pc.perRow.v} a column past ${pc.base.v.toString(16)}, written as ${pc.writes.v.toString(16)}. ${pc.offered.rows} rows by ${pc.offered.cols} offered. ${opens.length - 1} portraits offered on the hero’s page, each opening its resource`);
      }
    } catch (e) { fail('hero portrait', e); }
    /* The text styles and the codes in a line of text, v1.359.0: every
       figure from exeTextStyles, pinned at the shipped program's value and
       in the routine it is read from, and the Fonts page's section stating
       them as links. A shape the reader misses makes it null, and the
       application is open here, so a null is a failure. */
    try {
      const ts = ctx.exeTextStyles();
      const inR = (val, name) => { const r = val && ctx.exeRoutineAt(val.exe); return !!(r && r.name.startsWith(name)); };
      const want = { first: 128, count: 23, fallFont: 1, fallSize: 12, plain: 5, open: 60, step: 3, shift: 5, bare: 8, close: 62, back: 5, convBase: 1, pause: 42, keyword: 64, hide: 38 };
      const wrong = ts ? Object.keys(want).filter(k => !ts[k] || ts[k].v !== want[k]) : ['all'];
      if (wrong.length) fail('text styles', 'misread ' + wrong.join(', ') + ' ' + JSON.stringify(ts));
      else if (!inR(ts.first, 'LoadFontInfo') || !inR(ts.step, 'TTextContext::TTextContext') || !inR(ts.convBase, 'TConversation::ShowTalking') || !inR(ts.pause, 'TConversation::myprintstr'))
        fail('text styles', 'a figure is not in the routine it comes from');
      else {
        const box = ctx.textStylesPanel(), html = box.innerHTML, text = html.replace(/<[^>]+>/g, '');
        if (!new RegExp('jumpToExeAt\\(' + ts.step.exe + '\\)').test(html) || !/so its text is style 6, &lt;1 is style 9 \(Seldane, 12 pt, plain\)/.test(text) || !/TxSt 150/.test(text))
          fail('text styles', 'the Fonts section is without the figures (' + text.slice(0, 400) + ')');
        else console.log(`  text styles: ${ts.count.v} from TxSt ${ts.first.v}, a missing one font ${ts.fallFont.v} at ${ts.fallSize.v}, and "<d" is s + ${ts.shift.v} + ${ts.step.v}d with a conversation's s ${ts.convBase.v}`);
      }
    } catch (e) { fail('text styles', e); }
    /* The Cheats sheet off the program, v1.52.0: the gate, every case of the
       key routine's switch, the preferences record out of a scan of the
       whole program, what the game stores and the file's keys. The figures
       pinned
       are the shipped program's; three of them corrected the typed table
       this replaced (option-l, the four-bit frame-rate field, byte 1's
       startup-dialog bits). Negative control: after a change to the cheat
       code's compare in a copy of the program the code on the sheet is
       another one. */
    try {
      const all = el => (el.innerHTML || '') + (el.children || []).map(all).join('');
      const kr = ctx.exeKeyRoutine(), fields = ctx.exePrefFields(), defaults = ctx.exePrefDefaults(), keys = ctx.exePrefKeys();
      ctx.showCategory('CHEATS');
      const html = all(REGISTRY.get('sheetGrid'));
      const rows = (html.match(/<td class="cheatCombo">/g) || []).length;
      const caseOf = k => kr.cases.find(c => c.keys.some(x => x.v === k));
      const field = (b, lo, hi) => fields.find(f => f.byte === b && f.lo === lo && f.hi === hi);
      const inRoutine = (exe, name) => { const r = ctx.exeRoutineAt(exe); return !!(r && r.name.startsWith(name + '(')); };
      if (!kr || !kr.gate || kr.gate.word.v !== '©gra' || kr.gate.byte.v !== 3 || kr.gate.bit.v !== 0 || !/^Cheat mode activated/.test(kr.gate.on.v))
        fail('program keys', 'the gate was misread. Found ' + JSON.stringify(kr && kr.gate));
      else if (kr.cases.filter(c => c.gated).length !== 17 || kr.cases.filter(c => !c.gated).length !== 5 || !caseOf(0xC2) || caseOf(0xC1) || !caseOf(0xB9).fallsInto || caseOf(0xB9).fallsInto !== caseOf(0xA8).at)
        fail('program keys', 'the switch was misread. Found ' + kr.cases.map(c => c.keys[0].v.toString(16) + (c.gated ? 'g' : '')).join(' '));
      else if (kr.words.slice(1).map(w => w.v).join() !== 'play,stop,paus,next,prev,ejec' || kr.volume.map(v => v.step.v + '/' + (v.bound && v.bound.v)).join() !== '-10/0,10/255')
        fail('program keys', 'the CD words or the volume were misread. Found ' + JSON.stringify([kr.words.map(w => w.v), kr.volume]));
      else if (!field(0, 2, 5) || field(0, 2, 5).writers.map(w => w.value.v).join() !== '4,6,8' || !field(1, 5, 5) || !field(1, 5, 5).writers.some(w => w.item && w.item.texts[0] === 'Switch to 256 Colors') || !field(1, 4, 4) || field(3, 0, 0).writers.length)
        fail('program keys', 'the preferences record was misread. Found ' + JSON.stringify(fields.map(f => [f.byte, f.lo, f.hi, f.writers.length, f.readers.length])));
      else if (!defaults || [...new Set(defaults.words.map(w => w.v.toString(16)))].join() !== '18800000,99800000,dbc80000' || defaults.selectors.map(t => t.v).join() !== 'cput,proc')
        fail('program keys', 'the stored defaults were misread. Found ' + JSON.stringify(defaults));
      else if (keys.map(e => e.key.v).sort().join() !== 'Ambient,Backdrop,CurPlayer,CurScen,Map Window Loc,Music,UI Prefs,Volume')
        fail('program keys', 'the file’s keys were misread. Found ' + keys.map(e => e.key.v).join());
      else if (rows !== kr.cases.length + 2 || !/option-l/.test(html) || !/Look coordinates/.test(html) || /Everyone is hostile/.test(html) || !/enemy/.test(html) || !/0x0864/.test(html) || !/1,024 × aspect/.test(html) || !/fights as a spear/.test(html) || !/Motion Filters/.test(html) || !/Map Window Loc/.test(html) || !/DBC80000/.test(html) || !/2 to 5/.test(html) || !/Don't Ask Again/.test(html))
        fail('program keys', `the Cheats sheet is without the figures that were read. There are ${rows} key rows for ${kr.cases.length} cases`);
      else if (!new RegExp('jumpToExeAt\\(' + kr.gate.word.exe + '\\)').test(html) || !inRoutine(kr.gate.word.exe, 'TMapWindow::KeyRoutine') || !new RegExp('jumpToExeAt\\(' + caseOf(0xA0).calls.find(c => /DoTicks/.test(c.v)).args[4].exe + '\\)').test(html))
        fail('program keys', 'the gate’s code or option-t’s 1024 is not a link to its instruction');
      else {
        // The control: the code's compare in a copy of the program.
        const app = ctx.APP_DATA, img = ctx.appImage();
        const at = img.pef.sections[img.codeIndex].containerOffset + kr.gate.word.exe;
        const copy = app.slice();
        copy[at + 3] = (copy[at + 3] + 1) & 255;         // cmplwi 0, 0x7261 -> 0x7262: ©grb
        ctx.APP_DATA = copy; ctx.APP_PEF = null;
        ctx.showCategory('CHEATS');
        const changed = all(REGISTRY.get('sheetGrid'));
        ctx.APP_DATA = app; ctx.APP_PEF = null;
        if (!/©grb/.test(changed) || /©gra/.test(changed.replace(/type ©gra/g, ''))) fail('program keys', 'the sheet is the same after a changed code in the program');
        else console.log(`  program keys: the ©gra gate at byte ${kr.gate.byte.v} bit ${kr.gate.bit.v}, ${kr.cases.length} cases (${kr.cases.filter(c => c.gated).length} gated), ${fields.length} fields of the record, ${keys.length} keys of the file. A changed compare prints ©grb`);
      }
    } catch (e) { fail('program keys', e); }
    // The Preferences tab's file, from the program's layout of the
    // record: the switches wear the game's labels, and the bytes are the
    // ones in the game's trial of the file.
    try {
      ctx.showCategory('PREFS');
      const tools = (function all(el) { return (el.innerHTML || '') + (el.children || []).map(all).join(''); })(REGISTRY.get('sheetGrid'));
      const switches = ['prefCheats', 'prefLiveDrag', 'prefManualContainers', 'prefMotionFilters', 'prefWalkAround', 'prefZoomRects', 'prefSwitch256', 'prefDontAsk', 'prefMouseButtons'];
      // The settings that are a choice rather than a switch, and the file's
      // other keys. Named by what they say rather than by an element id,
      // since a field's id is its bit positions.
      // The record's choices wear the game's menu text. The backdrop's
      // options are checked by the values they write, not by their labels:
      // a graphic is labeled by the page's labelFor, with one answer when
      // an archive is open and another when none is, and either is the
      // name of that resource on the rest of the page.
      const choices = ['Smoother Movement', 'Fastest Movement', 'Limit to 10 FPS'];
      const missingChoices = choices.filter(t => !tools.includes(t));
      /* The fallback for a file written with nothing open, held to every
         release Ambrosia shipped. It exists because all four match; if
         one of them ever does not, or the constant is edited, this goes red
         rather than a visitor getting a file for the wrong build. The
         installer in hand has all four, so each is opened in turn. */
      const strip = L => JSON.stringify({
        key: L.key, bytes: L.bytes, base: L.base, type: L.type, gate: L.gate, controls: L.controls,
        smooth: L.smooth, smoothLabel: L.smoothLabel,
        startup: L.startup.map(x => ({ byte: x.byte, bit: x.bit, text: x.text, value: x.value })),
        choices: L.choices.map(c => ({ opt: c.opt, options: c.options.map(o => ({ text: o.text, sets: o.sets })) })),
        ordinals: L.ordinals.map(o => ({ key: o.key, index: o.index, code: o.code, shipped: o.shipped, dflt: o.dflt })),
        backdrop: L.backdrop.map(b => ({ value: b.value, what: b.what, resid: b.resid })) });
      /* The one part of the layout the four releases do not share: in
         1.0.1's event routine there is no test of the multi-button mouse
         bit, and in 1.0.2 to 1.0.4 there is one of byte 1 bit 2 (read 1
         October 2026). So it is held apart
         from the drift check: absent on 1.0.1, PREF_SHIPPED's on the rest. */
      const buttonsSeen = {};
      let shippedDrift = null;
      {
        const expected = strip(ctx.cytheraShippedLayout());
        const opened = ctx.INSTALLER && ctx.INSTALLER.picked;
        let seen = 0;
        for (const inst of (ctx.INSTALLER ? ctx.INSTALLER.installers : [])) {
          const name = inst.name || inst.title;
          try {
            if (name !== ctx.INSTALLER.picked) ctx.switchInstaller(name);
            const actual = strip(ctx.cytheraPrefsLayout());
            buttonsSeen[name] = JSON.stringify(ctx.cytheraPrefsLayout().buttons);
            seen++;
            if (actual !== expected && !shippedDrift) shippedDrift = name + ' reads differently from PREF_SHIPPED';
          } catch (e) { shippedDrift = shippedDrift || (name + ': ' + e.message); }
        }
        if (!shippedDrift && seen < 2) shippedDrift = 'only ' + seen + ' release(s) were opened';
        if (opened && ctx.INSTALLER.picked !== opened) { try { ctx.switchInstaller(opened); } catch (e) { /* leave it */ } }
      }
      const back = ctx.cytheraPrefsLayout().backdrop || [];
      const backWrong = back.map(b => b.value).join() !== '0,1,-1,-2' ||
        back.filter(b => b.what === 'ppat').map(b => b.resid).join() !== '128,129' ||
        !back.every(b => new RegExp(`value="${b.value}"`).test(tools));
      const ords = ['prefOrd_Volume', 'prefOrd_Music', 'prefOrd_Ambient', 'prefOrd_Backdrop'].filter(id => !new RegExp(`id="${id}"`).test(tools));
      const missing = switches.filter(id => !new RegExp(`id="${id}"`).test(tools));
      const rec = o => [...ctx.cytheraPrefsRecord(o)];
      const bitsWrong = rec({ liveDrag: true })[0] !== 0x19 || rec({ manualContainers: true })[0] !== 0x58 ||
        rec({ motionFilters: true })[1] !== 0x88 || rec({ walkAround: true })[1] !== 0xC0 || rec({ zoomRects: false })[1] !== 0x00 ||
        rec({ smooth: true, cheats: true }).join() !== [0x9A, 0x80, 0, 1].join() ||
        rec({ switch256: true })[1] !== 0xB0 ||
        // Each half of the startup question by itself, so "don't ask, and
        // keep the screen's colors" can be written (byte 1 bits 5 and 4).
        rec({ startup: { 'Switch to 256 Colors': true } })[1] !== 0xA0 ||
        rec({ startup: { "Don't Ask Again": true } })[1] !== 0x90 ||
        // The frame-rate field is for any number of ticks, not only the
        // menu's 4, 6 and 8: 0 clears it, 2 is bits 2-5 holding 2.
        rec({ c0_2: 'raw:0' })[0] !== 0x00 || rec({ c0_2: 'raw:2' })[0] !== 0x08 ||
        rec({ c0_2: 'Limit to 16 FPS' })[0] !== 0x10 ||
        // The multi-button mouse switch, byte 1 bit 2, not written anywhere
        // in the game: read off the event routine, held to PREF_SHIPPED by
        // the drift check above.
        rec({ mouseButtons: true })[1] !== 0x84 ||
        // The presets: Default is the record a new copy stores first, and
        // Enable Everything every bit with a switch in the record: byte 0
        // is both movement bits, Manually Place Containers, four ticks a
        // frame (16 FPS) and Live Dragging; byte 1 is ZoomRects, Walk
        // around obstacles, both startup answers, Motion Filters and the
        // mouse buttons; and its Ambient ordinal is on.
        rec(ctx.cytheraPrefsPreset('default')).join() !== [0x18, 0x80, 0, 0].join() ||
        rec(ctx.cytheraPrefsPreset('everything')).join() !== [0xD3, 0xFC, 0, 1].join() ||
        ctx.cytheraPrefsPreset('everything').Ambient !== 1;
      // A file with one ordinal set has two resources, not one, and an
      // ordinal left at what a fresh install reads is not written at all.
      const forkOf = o => ctx.openResourceFork(ctx.buildCytheraPreferences(o));
      const names = o => forkOf(o).all().map(x => x.entry.name).join(',');
      const ordWrong = names({}) !== 'UI Prefs' || names({ Backdrop: -2 }) !== 'UI Prefs,Backdrop' ||
        names({ Volume: 5 }) !== 'UI Prefs' ||
        [...forkOf({ Backdrop: -2 }).dataOf('Pref', forkOf({ Backdrop: -2 }).resourcesByType['Pref'][1])].join() !== [255, 255, 255, 254].join();
      if (missing.length) fail('preferences', 'switches missing from the Tools tab. Found ' + missing.join(', '));
      else if (ords.length) fail('preferences', 'ordinal choosers missing from the Preferences tab. Found ' + ords.join(', '));
      else if (missingChoices.length) fail('preferences', 'the Preferences tab is without ' + missingChoices.join(', '));
      else if (backWrong) fail('preferences', 'the backdrop choices are not the four of the program and the two files. Found ' + JSON.stringify(back));
      else if (shippedDrift) fail('preferences', 'PREF_SHIPPED does not match the program. Found ' + shippedDrift);
      else if (Object.entries(buttonsSeen).some(([n, b]) => b !== (/1\.0\.1/.test(n) ? 'null' : JSON.stringify(ctx.cytheraShippedLayout().buttons))))
        fail('preferences', 'the multi-button mouse bit is not absent on 1.0.1 and PREF_SHIPPED\u2019s on the rest. Found ' + JSON.stringify(buttonsSeen));
      else if (ordWrong) fail('preferences', 'an ordinal key is written when it should not be, or with the wrong bytes');
      else if (!/Manually Place Containers/.test(tools) || !/Smoother Movement/.test(tools)) fail('preferences', 'the switches do not wear the game’s labels');
      else if (bitsWrong) fail('preferences', 'the bit of a switch is not the one written for it in the program. Found ' + JSON.stringify(ctx.cytheraPrefsLayout()));
      else if (/never been tried|untried/.test(tools)) fail('preferences', 'the file is still called untried in the section');
      else if (!/in place of the one there/.test(tools)) fail('preferences', 'the section no longer states the file replaces the stored settings');
      else if (!/©gra/.test(tools)) fail('preferences', 'the section is without the code');
      // The 256-color answer is the one switch that is on here and off in
      // the game's defaults, so it has to start ticked or the file people
      // download is not the one in the section's description.
      else if (!/id="prefSwitch256" checked/.test(tools)) fail('preferences', 'the 256-color answer is not ticked by default');
      else if (!/id="prefDontAsk" checked/.test(tools)) fail('preferences', 'the "don\u2019t ask again" switch is not ticked by default');
      else if (/id="prefMouseButtons" checked/.test(tools)) fail('preferences', 'the extra mouse buttons switch starts on, though it is never set in the game');
      else if (/value="raw:/.test(tools)) fail('preferences', 'the frame-rate chooser offers values the game\u2019s menu does not');
      else if (!/Switch to 256 Colors/.test(tools) || !/Don't Ask Again/.test(tools)) fail('preferences', 'the 256-color switch does not wear the dialog\u2019s labels');
      else if (ctx.buildCytheraPreferences({ cheats: true }).length < 280) fail('preferences', 'the fork is too small to be one');
      else console.log(`  preferences: ${switches.length} switches and ${ctx.cytheraPrefsLayout().choices.length + ctx.cytheraPrefsLayout().ordinals.length} choosers on the Preferences tab with the game's labels, each bit at its place in the program, ${ctx.buildCytheraPreferences({ smooth: true, cheats: true }).length}-byte fork`);
    } catch (e) { fail('preferences', e); }
    // The dialogue box, drawn now the application is here. The frame is a
    // PNG encoded asynchronously, so it is waited for rather than timed.
    for (let waited = 0; waited < 3000 && !((ctx.__peek('window.DIALOGUE_BOX') || {}).frame); waited += 50) await new Promise(r => setTimeout(r, 50));
    {
      const box = ctx.__peek('window.DIALOGUE_BOX');
      const css = (box && box.css) || '', rd = box && box.read;
      if (!rd || rd.tile.v !== 0x19D || rd.top.v !== 4 || rd.side.v !== 8 || !rd.clut || rd.clut.v !== 256 || !rd.offset || rd.offset.v !== 18) fail('dialogue box', 'the box’s constants were misread from the program. Found ' + JSON.stringify(rd));
      else if (!box.blue || box.blue.join(',') !== '0,0,168' || !/--boxBlue:rgba\(0,0,168,\.5\)/.test(css)) fail('dialogue box', 'the blue was not read from the clut the program names. Found ' + JSON.stringify(box) + ' ' + css.slice(0, 80));
      else if (!box.frame || !/border-image-source:url\(data:image\/png;base64,iVBOR/.test(css) || !/border-image-slice:4 8/.test(css)) fail('dialogue box', 'the frame was not built from the tile and bands the program names. Found ' + css.slice(0, 120));
      else console.log('  dialogue box: blue ' + box.blue.join(',') + ' from clut ' + rd.clut.v + ' at byte ' + rd.offset.v + ', frame from tile 0x' + rd.tile.v.toString(16).toUpperCase() + ' sliced ' + rd.top.v + ' ' + rd.side.v + ', all read off the program');
    }
    /* Build a Patch's Apply to Site Data with a program fix (17 October
       2026): the site's program is then the fixed one, to be parsed by the
       program's readers; Replacement Files has that same program; a
       second Apply builds again from the program as it arrived, since on
       a fixed program there is an error from each fix; and Apply
       with no program fix chosen puts the program as it arrived back. */
    {
      const r = ctx.__peek(`(() => {
        const was = APP_DATA;
        fixPreset('none'); appFixToggle('option-p', true);
        const first = basketApply(), fixed = APP_DATA;
        const parsed = !!appPef();
        const files = basketFiles();
        const prog = files && files.entries.find(e => e.name === 'Cythera');
        const same = !!prog && prog.data.length === fixed.length && prog.data.every((x, i) => x === fixed[i]);
        const second = basketApply();
        fixPreset('none');
        const third = basketApply(), back = APP_DATA === was;
        fixPreset('tested');
        return { first, changed: !!fixed && fixed !== was && (fixed.length !== was.length || fixed.some((x, i) => x !== was[i])), parsed, same, second, third, back, note: (document.getElementById('patchBarNote') || {}).textContent || '' };
      })()`);
      if (!r.first || !r.changed || !r.parsed) fail('apply to site', 'the program was not replaced by the fixed one. Found ' + JSON.stringify(r));
      else if (!r.same) fail('apply to site', 'the program in Replacement Files is not the one on the site. Found ' + JSON.stringify(r));
      else if (!r.second) fail('apply to site', 'a second Apply did not build. Found ' + JSON.stringify(r));
      else if (!r.third || !r.back) fail('apply to site', 'the first program is not back after Apply with no program fix. Found ' + JSON.stringify(r));
      else console.log('  apply to site: option-p applied to the site\u2019s program and parsed, the same program in Replacement Files, applied again, and the program as it arrived put back');
    }
    /* The program is not dropped by an edit (21 October 2026). For a tune replaced
       with a MIDI file there is a call of applyResourceEdit, and in it the rebuilt
       file is parsed again; that parse dropped the program taken out of the
       installer, so Replacement Files with a program fix chosen showed "No
       program is open." The edit here writes the tune's bytes back unchanged, and
       the file and the dirty list are put back afterwards. */
    {
      const r = ctx.__peek(`(() => {
        const bytes = ARCHIVE.bytes, dirty = new Set(window.EDITED_RESIDS), name = window.ARCHIVE_SOURCE_NAME;
        const edited = applyResourceEdit(0x9000, getResourceBytes(ARCHIVE, 0x9000));
        const kept = !!(window.APP_DATA && window.APP_RSRC_RAW);
        fixPreset('none'); appFixToggle('option-p', true);
        const files = basketFiles();
        const prog = !!files && files.entries.some(e => e.name === 'Cythera');
        const note = (document.getElementById('patchBarNote') || {}).textContent || '';
        fixPreset('tested');
        parseArchiveBytes(bytes, name, { rsrc: window.CYTHERA_RSRC_RAW, via: 'edit' });
        window.EDITED_RESIDS = dirty;
        return { edited, kept, prog, note };
      })()`);
      if (!r.edited) fail('program after an edit', 'the tune was not written back. Found ' + JSON.stringify(r));
      else if (!r.kept || !r.prog) fail('program after an edit', 'the program is gone after the edit. Found ' + JSON.stringify(r));
      else console.log('  program after an edit. It is still in Replacement Files after a new tune, with option-p chosen');
    }
    /* An image in the program's fork replaced from a PNG (21 October 2026):
       icl8 128 with a block painted in goes into the program; with no
       program fix chosen, Replacement Files has the program, with the new
       icl8 and hasBundle set, and the MacBinary written from it has the
       flag at bytes 73 and 101; with Put the Original Back the program is out
       of Replacement Files again. The PNG is made here with node's zlib. */
    {
      const { deflateSync, crc32 } = await import('node:zlib');
      const png = (W, H, rgba) => {
        const chunk = (tag, body) => { const len = Buffer.alloc(4); len.writeUInt32BE(body.length); const tb = Buffer.concat([Buffer.from(tag), body]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(tb)); return Buffer.concat([len, tb, crc]); };
        const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
        const raw = Buffer.alloc((W * 4 + 1) * H);
        for (let y = 0; y < H; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * W * 4, W * 4).copy(raw, y * (W * 4 + 1) + 1);
        return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
      };
      const was = ctx.__peek(`(() => { const e = APP_RSRC.resourcesByType.icl8.find(x => x.id === 128); const d = APP_RSRC.dataOf('icl8', e); const a = exportArtifacts(APP_RSRC, 'icl8', e, d)[0]; return { d, px: a.canvas._px.data }; })()`);
      const px = new Uint8Array(was.px);
      for (let y = 12; y < 20; y++) for (let x = 12; x < 20; x++) { px.set([0, 0, 0, 255], (y * 32 + x) * 4); }
      ctx.SMOKE_ICON_PNG = png(32, 32, px);
      const r = ctx.__peek(`(() => {
        fixPreset('none');
        replaceForkImage('app', 'icl8', 128, window.SMOKE_ICON_PNG, 'icon.png');
        showMacRsrcDetail('icl8', 128, 'app');
        const text = (function all(el) { return (el.textContent || '') + (el.children || []).map(all).join(''); })(document.getElementById('sheetGrid'));
        const now = APP_RSRC.dataOf('icl8', APP_RSRC.resourcesByType.icl8.find(x => x.id === 128));
        const files = basketFiles();
        const prog = files && files.entries.find(e => e.name === 'Cythera');
        const inProg = !!prog && (() => { const f = openResourceFork(prog.rsrc); const d = f.dataOf('icl8', f.resourcesByType.icl8.find(x => x.id === 128)); return d.length === now.length && d.every((x, i) => x === now[i]); })();
        const bin = prog ? writeMacBinary(prog) : null;
        const left = basketLeftOut('disk');
        forkPictureRestore('app', 'icl8', 128);
        const back = APP_RSRC.dataOf('icl8', APP_RSRC.resourcesByType.icl8.find(x => x.id === 128));
        const after = basketFiles();
        fixPreset('tested');
        return { buttons: /Replace with a PNG/.test(text) && /Put the Original Back/.test(text) && /with the program/.test(text),
                 maskNote: /A new shape needs ICN# 128 replaced as well/.test(text),
                 now: Array.from(now), inProg, flags: prog ? prog.finderFlags : null, bin73: bin ? bin[73] : null, bin101: bin ? bin[101] : null,
                 left: left.some(t => /icl8 128/.test(t)), back: Array.from(back), afterProg: !!after && after.entries.some(e => e.name === 'Cythera'), note: (document.getElementById('patchBarNote') || {}).textContent || '' };
      })()`);
      const sameAs = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
      if (!r.buttons) fail('program image', 'the icl8\u2019s page is without Replace with a PNG and Put the Original Back with the name of the program');
      else if (!r.maskNote) fail('program image', 'the icl8\u2019s page does not say that a new shape needs ICN# 128 replaced as well');
      else if (sameAs(r.now, Array.from(was.d))) fail('program image', 'the icl8 did not change');
      else if (!r.inProg) fail('program image', 'Replacement Files has no program with the new icl8. Found ' + r.note);
      else if (r.flags !== 0x2000 || r.bin73 !== 0x20 || r.bin101 !== 0) fail('program image', 'the program is not written with hasBundle. Found ' + JSON.stringify([r.flags, r.bin73, r.bin101]));
      else if (!r.left) fail('program image', 'the icl8 is not in the disk image\u2019s list of what it leaves out');
      else if (!sameAs(r.back, Array.from(was.d)) || r.afterProg) fail('program image', 'after Put the Original Back the icl8 is not the shipped one, or the program is still in Replacement Files');
      else console.log('  program image: icl8 128 from a PNG, in Replacement Files with the program and hasBundle (MacBinary bytes 73 and 101), on the list of what is left off the disk, the page’s line on ICN# 128, and the shipped bytes again after the undo');
    }
    ctx.showCategory('AIRULES');
    const rows = (REGISTRY.get('sheetGrid').children || []);
    // On the Rules tab is the vocabulary out of the application's fork.
    ctx.showCategory('AIRULES');
    const vocab = REGISTRY.get('sheetGrid').children.find(c => /vocabTable/.test(c.innerHTML || ''));
    if (!vocab || !/HasSpell|IsSpecies/.test(vocab.innerHTML)) fail('combat vocabulary', 'the Rules tab is without the AI string lists');
    // And shows which words are scripts, with a chip to the first test and
    // the first action, and how a file is added and debugged.
    else if (!/Edit User Strategies/.test(vocab.innerHTML) || !/0x0?901/i.test(vocab.innerHTML) || !/0x0?981/i.test(vocab.innerHTML))
      fail('combat vocabulary', 'the Rules tab does not say which words are scripts, or does not link them');
    // The same lists name the scripted tests and actions, in order: with the
    // application's fork open 0x906 is the sixth test and 0x981 the first
    // action, and the class rule from the executable puts 0x1E20 among the
    // rooms and 0x19xx among the monsters. The helper names are the static
    // table, fork or no fork.
    {
      const n906 = ctx.dvmResourceName(0x906), n981 = ctx.dvmResourceName(0x981), nF00 = ctx.dvmResourceName(0xF00);
      const c1E = ctx.dvmClassName(0x1E20), c19 = ctx.dvmClassName(0x1901), c98 = ctx.dvmClassName(0x981);
      if (!/OutOfAmmo/.test(n906) || !/CastSpell/.test(n981) || !/SetCharacterFlag/.test(nF00) || c1E !== 'Room' || c19 !== 'Monster' || c98 !== 'AIAction')
        fail('script names', JSON.stringify({ n906, n981, nF00, c1E, c19, c98 }));
      else console.log(`  script names: 0x906 is ${n906}, 0x981 is ${n981} off the application's lists; 0x1E20 is a Room and 0x1901 a Monster by the executable's rule`);
      const lbl = ctx.labelForUnnormalized(0x98D);
      if (!/SetProtecting/.test(lbl)) fail('script names', 'the gallery label for 0x98D is ' + JSON.stringify(lbl));
    }
    // A Finder icon on the installer's rows for the four bundled types.
    const icons = { APPL: ctx.finderIconFor('APPL'), DelS: ctx.finderIconFor('DelS'), DelP: ctx.finderIconFor('DelP'), TEXT: ctx.finderIconFor('TEXT') };
    if (!icons.APPL || !icons.DelS || !icons.DelP) fail('finder icons', 'bundle gave ' + JSON.stringify(Object.fromEntries(Object.entries(icons).map(([k, v]) => [k, !!v]))));
    else if (icons.TEXT) fail('finder icons', 'a TEXT file got an icon the bundle does not give it');
    else console.log('  finder icons: application, data file and saved game drawn from the bundle. TEXT has none');
    /* The Data tabs wearing the icons of the files themselves, 14 September
       2026. This is the half that needs the application open, and it can only
       run here: navIconFromFork answers null without window.APP_RSRC, which
       adoptArchive above is what sets. In the bare-archive run earlier in
       this file there is no application at all, which is the fallback case --
       every one
       of these nodes has a tile beside its file icon for exactly that, and
       the tabs draw there without any of this.

       The two cursors are required to differ, and it is worth being exact
       about what that proves. rsrcArtifacts memoizes per type:id, so two
       distinct ids always yield two distinct canvas objects: comparing them
       by identity catches both forks NAMING THE SAME ID -- the easy mistake,
       since both cursors are 16x16 and 2-bit -- and nothing more. Two
       different ids that happened to draw the same picture would pass. */
    {
      const byId = peek('TAB_BY_ID');
      const node = id => (byId && byId.get ? byId.get(id) : null);
      const art = id => { const n = node(id); return n ? ctx.navIconFromFork({ tile: n.tile, finder: n.finder, crsr: n.crsr, installed: n.installed }) : null; };
      // Combat AI comes out of the installer rather than the game: the custom
      // icon of the folder, which on a classic Mac is an invisible Icon file
      // inside it, at -16455.
      // License wears Register Cythera's icon, the program in the installer
      // that makes a license, which must not be Cythera's.
      const artIds = ['cytheradata', 'cythera', 'savegame', 'apppef', 'apprsrc', 'combatai', 'license'];
      /* The VISE mark is in the installer's resource fork, and whether
         that fork is in hand depends on the container it arrived in. A
         MacBinary has it; archive.org's four-in-one StuffIt compressed it
         with method 15 (Arsenic), which this page does not decompress, so
         through the page's default source there is no mark to draw and
         the tile is still on the tab. Both outcomes are correct; which
         one is
         asserted follows what the caller passed, as in vise_check.mjs. */
      const viseFork = ctx.INSTALLER && ctx.INSTALLER.container && ctx.INSTALLER.container.rsrc;
      const haveVise = !!(viseFork && viseFork.length);
      if (haveVise) artIds.push('installer');
      const drawn = {};
      for (const id of artIds) { const a = art(id); drawn[id] = !!(a && a.width); }
      const lacking = artIds.filter(id => !drawn[id]);
      // The two that name no file icon at all, so they must fall through to
      // the tile: the Combat AI scripts and the rules they are written
      // against are TEXT files, which no bundle here claims.
      const plain = ['aiscripts', 'airules'].concat(haveVise ? [] : ['installer']).filter(id => art(id));
      const c257 = art('apppef'), c259 = art('apprsrc');
      const sameCursor = c257 && c259 && c257 === c259;
      if (!byId || !byId.get) fail('data tab icons', 'TAB_BY_ID is not reachable, so the tabs cannot be read');
      else if (lacking.length) fail('data tab icons', 'there is no icon from the open application on a Data tab. Found ' + lacking.join(', '));
      else if (plain.length) fail('data tab icons', 'there is a file icon on a tab with none set. Found ' + plain.join(', '));
      else if (sameCursor) fail('data tab icons', 'both application forks resolved to the same cursor, so one of the two ids is wrong');
      else if (art('license') === art('cythera') || (haveVise && art('license') === art('installer'))) fail('data tab icons', 'the License tab wears another program\u2019s icon, not Register Cythera\u2019s');
      else console.log('  data tab icons: ' + artIds.length + ' Data tabs drawn from the file itself (' +
        node('apppef').crsr + ' and ' + node('apprsrc').crsr + ' for the application’s two forks, the CombatAI folder, Register Cythera' +
        (haveVise ? ' and the VISE mark' : '') + ' out of the installer), the two TEXT tabs' +
        (haveVise ? '' : ' and the installer, whose fork this container compressed with Arsenic,') + ' on their tiles');
    }
    // Read the license through the button in the table, then take a file away.
    ctx.showCategory('INSTALLER');
    const arc = ctx.INSTALLER.archive;
    const lic = arc.entries.find(e => /License/.test(e.name));
    ctx.showInstallerText(lic.index);
    const pre = REGISTRY.get('installerText');
    if (!pre || !/Cythera/.test(pre.textContent)) fail('installer text', 'there is no text of the license');
    const saved = ctx.__downloads ? ctx.__downloads.length : -1;
    ctx.downloadInstallerFile(arc.entries.find(e => /Notes/.test(e.name)).index);
    const tabs = ['combatai', 'aiscripts', 'airules'].map(id => peek('TAB_BY_ID').get(id).wip);
    if (tabs.some(Boolean)) fail('installer tabs', 'the Combat AI tabs are still faded with the files present');
    // The open release is named on the tab, on the Data file button and at
    // the head of the sheet; Installer stands first under Data, and Data
    // still opens on Cythera Data.
    ctx.showCategory('INSTALLER');
    const badge = REGISTRY.get('installerVersionBadge');
    const btn = REGISTRY.get('archiveMenuBtn');
    if (!badge || !/^\d+(\.\d+)+$/.test(badge.textContent)) fail('installer version', 'no version badge on the Installer tab');
    if (!btn || btn.textContent !== 'Settings') fail('installer version', 'the Settings button has another name. Found ' + (btn && btn.textContent));
    const opened = (REGISTRY.get('sheetGrid').children || []).find(c => c.className && /installerOpen/.test(c.className));
    if (!opened) fail('installer version', 'the sheet does not say which installer is open');
    const dataNode = peek('TAB_BY_ID').get('data');
    if (dataNode.children[0].id !== 'installer') fail('installer tab', 'Installer is not first under Data');
    // A folder reopens where it was left (here: the Installer tab, just
    // visited), and its declared starting point is Cythera Data, not the
    // first child -- that is the purpose of `last:` in the tree.
    ctx.showCategory('135');
    ctx.selectTab('data');
    if (REGISTRY.get('categorySelect').value !== 'INSTALLER') fail('installer tab', 'Data did not reopen where it was left. Found ' + REGISTRY.get('categorySelect').value);
    if (!/id: 'data',[^\n]*last: 'cytheradata'/.test(js)) fail('installer tab', 'the Data folder no longer declares Cythera Data as where it opens first');
    // A file with several versions: the chips are drawn and one of them
    // opens another release through the whole load path.
    if (ctx.INSTALLER.installers.length > 1) {
      ctx.showCategory('INSTALLER');
      const chips = (REGISTRY.get('sheetGrid').children || []).filter(c => c.className && /installerVersions/.test(c.className));
      if (!chips.length) fail('installer versions', 'no version row drawn for a file with ' + ctx.INSTALLER.installers.length + ' installers');
      const before = peek('ARCHIVE.bytes').length;
      /* One release against another out of the same file, with no second
         file chosen (compareWithRelease, 7 October 2026). Three things are
         held, and the third is the one a reader would be misled by: the
         report puts the earlier release first whichever of the two is
         open, so 1.0.1 with 1.0.4 is requested from both ends and must
         name its sides alike and count the same changes. The control is
         1.0.3 with 1.0.4, whose data is the same: a `pick` that did not
         reach the extractor would compare 1.0.4 with itself for every
         release and report nothing changed for all three, which only a
         comparison expected to differ can distinguish from the truth. */
      const picked0 = ctx.INSTALLER.picked;
      const relNames = ctx.compareReleases().map(it => it.name);
      const sides = () => { const r = peek('window.COMPARE_REPORT'); return r ? [r.aName, r.bName, r.changed.length + r.added.length + r.removed.length] : null; };
      const from104 = ctx.compareWithRelease('Cythera 1.0.1 Installer') ? sides() : null;
      const same = ctx.compareWithRelease('Cythera 1.0.3 Installer') ? sides() : null;
      ctx.switchInstaller('Cythera 1.0.1 Installer');
      const from101 = ctx.compareWithRelease('Cythera 1.0.4 Installer') ? sides() : null;
      ctx.compareForget();
      if (picked0 !== 'Cythera 1.0.4 Installer') fail('release comparison', 'the open installer is not 1.0.4. Found ' + picked0);
      else if (relNames.length !== ctx.INSTALLER.installers.length - 1 || relNames.includes(picked0)) fail('release comparison', 'the releases offered are ' + JSON.stringify(relNames));
      else if (!from104 || !from101 || !same) fail('release comparison', 'a comparison was rejected. Found ' + JSON.stringify([from104, same, from101]));
      else if (from104[0] !== 'Cythera 1.0.1' || from104[1] !== 'Cythera 1.0.4' || JSON.stringify(from104) !== JSON.stringify(from101)) fail('release comparison', '1.0.1 with 1.0.4 reads differently from the two ends. Found ' + JSON.stringify([from104, from101]));
      else if (!from104[2]) fail('release comparison', '1.0.1 and 1.0.4 compare as the same, so the release requested was not the one read');
      else if (same[2]) fail('release comparison', '1.0.3 and 1.0.4 differ in ' + same[2] + ' resources, where their data is the same');
      else console.log(`  release comparison: ${relNames.length} other releases offered; 1.0.1 with 1.0.4 is ${from104[2]} resources from either end, earlier first; 1.0.3 with 1.0.4 none`);
      const after = peek('ARCHIVE.bytes').length;
      if (ctx.INSTALLER.picked !== 'Cythera 1.0.1 Installer' || after === before)
        fail('installer versions', `switch to 1.0.1 left ${ctx.INSTALLER.picked} open (${before} -> ${after} bytes)`);
      else console.log(`  installer versions: ${ctx.INSTALLER.installers.length} in the file; 1.0.1 opened, ${before} -> ${after} bytes, status "${REGISTRY.get('sourceStatus').textContent.slice(0, 70)}"`);
      // Every gallery again, on the oldest release.
      let bad = 0;
      for (const v of CATEGORY_VALUES) { try { if (!ctx.showCategory(v)) bad++; } catch (e) { bad++; if (bad <= 2) fail('1.0.1 gallery ' + v, e); } }
      if (bad) fail('installer versions', bad + ' galleries failed on 1.0.1');
    }
    // A disk image from this page is opened here again, both forks the same,
    // bare and with Disk Copy 4.2's 84 bytes before it. A disk without the
    // game is an error with its name. Before 28 December 2026 you could not
    // open a disk image here at all.
    {
      const data = peek('ARCHIVE.bytes').slice(), rsrc = ctx.CYTHERA_RSRC_RAW;
      const disk = entries => ctx.writeHfsImage({ volumeName: 'Smoke Disk', entries });
      const text = { name: 'Read Me', type: 'TEXT', creator: 'ttxt', data: new Uint8Array(9) };
      const image = disk([text, { name: 'Cythera Data', type: 'DelS', creator: 'Delv', data, rsrc }]);
      const longer = new Uint8Array(image.length + 84);
      longer.set(image, 84);
      const same = (a, b) => !!a && !!b && Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
      for (const [what, bytes] of [['bare', image], ['Disk Copy 4.2', longer]]) {
        const file = await ctx.fileFromDiskImage(bytes);
        const got = ctx.extractDelverArchive(file);
        if (!same(got.bytes, data) || !same(got.forks.rsrc, rsrc)) fail('disk image', what + ': the forks differ from what was written');
      }
      if (await ctx.fileFromDiskImage(data) !== data) fail('disk image', 'a file that is not a disk image was changed');
      let said = '';
      try { await ctx.fileFromDiskImage(disk([text])); } catch (e) { said = e.message; }
      if (!/Smoke Disk/.test(said)) fail('disk image', 'a disk without the game is ' + (said || 'no error'));
      console.log(`  disk image: ${image.length} bytes written and opened again, bare and as Disk Copy 4.2`);
    }
    // The editor's zone names after a spelling fix to the resource fork, which
    // were the old ones until the file was opened again.
    {
      const before = ctx.editorZoneName(0x8021);
      const raw0 = ctx.CYTHERA_RSRC_RAW, fork0 = ctx.CYTHERA_RSRC;
      ctx.CYTHERA_RSRC_RAW = ctx.applyDataRsrcFixes(raw0, peek('DATA_RSRC_FIXES').map(f => f.id)).rsrc;
      ctx.CYTHERA_RSRC = ctx.openResourceFork(ctx.CYTHERA_RSRC_RAW);
      const after = ctx.editorZoneName(0x8021);
      ctx.CYTHERA_RSRC_RAW = raw0; ctx.CYTHERA_RSRC = fork0;
      if (!before || before === after || ctx.editorZoneName(0x8021) !== before) fail('zone names after a fix', JSON.stringify([before, after, ctx.editorZoneName(0x8021)]));
      else console.log(`  zone names after a fix, ${before} is ${after}`);
    }
    console.log(`  installer: ${arc.entries.length} files. Drawn in the views are ${Object.entries(drawn).map(([k, n]) => k + '=' + n).join(' ')}. License read. A .bin offered${saved >= 0 ? ' (' + (ctx.__downloads.length - saved) + ' download)' : ''}`);
  } catch (e) { fail('installer', e); }
}

