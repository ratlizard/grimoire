// smoke_atlas.mjs -- one part of the UI smoke: the arrival on a link, the conversation and detail views, the atlas and the world tab end to end, the gate, the brand line, the square card, skills and spells, the GIF and dither tools, the animation modes.
// Cut out of viewer_smoke.mjs on 18 September 2026 at a point where another
// file is opened, so it runs from a fresh boot (smoke_boot.mjs) as a
// separate
// process. Run alone with
//   node utilities/viewer_smoke.mjs index.html "$TMPDIR/Cythera Data.data" "" <installers .sit> <saved game> atlas
// and with the other parts by naming them; with none named the runner drives
// all six in this process, in order.
import { htmlPath, dataPath, onlyCat, visePath, savePath, html, js, archive, rsrcPath, rsrcFork, missingIds,
         El, REGISTRY, catSel, optionSource, CATEGORY_VALUES, body, documentStub, rafQueue, drainRaf, sandbox,
         ctx, peek, fail, t0, status, A, readFileSync, existsSync, tally } from './smoke_boot.mjs';


// "Where is this art used?" — reverse and forward must be the same:
// every sheet listed for a map must really be in that map.
try {
  const t = Date.now();
  const idx = ctx.buildTileSheetUsage();
  const sheets = Object.keys(idx).map(Number).sort((a, b) => a - b);
  const withMaps = sheets.filter(s => idx[s].maps.length);
  const withProps = sheets.filter(s => idx[s].props.length);
  console.log(`  art usage: ${sheets.length} sheets referenced (${withMaps.length} by maps, ` +
              `${withProps.length} by prop types) in ${Date.now() - t} ms`);
  const mapsCovered = new Set();
  for (const s2 of withMaps) for (const r of idx[s2].maps) mapsCovered.add(r);
  // subindex 127 declares 256 slots; only some are populated, and the gallery
  // records which -- that is the number every map should be accounted for in.
  ctx.showCategory('127');
  const realMaps = (ctx.CUR_RESIDS || []).length;
  console.log(`  art usage: ${mapsCovered.size} of ${realMaps} maps contributed tiles`);
  if (!withMaps.length || !withProps.length) fail('art usage', 'index is empty');
  if (mapsCovered.size < realMaps)
    fail('art usage', `${realMaps - mapsCovered.size} maps contributed nothing — the decrypt fallback is probably failing`);

  // Cross-check one claim the hard way: re-read the map and look for the sheet.
  const sheet = withMaps[0], mapResid = idx[sheet].maps[0];
  const raw = ctx.getResourceBytes(A(), mapResid);
  let data = ctx.smartDecrypt(raw, mapResid).data;
  let m = ctx.parseDelverMap(data);
  if (!m) { const alt = ctx.decryptResource(raw, mapResid); const m2 = ctx.parseDelverMap(alt); if (m2) { data = alt; m = m2; } }
  let found = false;
  for (let i = 0; m && i < m.width * m.height && !found; i++) {
    const o = m.mapDataOffset + i * 2;
    const tile = (data[o] << 8) | data[o + 1];
    if (tile && tile < 0x1000 && peek('sheetResidForTile')(tile) === sheet) found = true;
  }
  if (!found) fail('art usage', `claims map 0x${mapResid.toString(16)} draws sheet 0x${sheet.toString(16)}, but no tile in it does`);

  // And the rendered panel names something.
  ctx.showCategory('141');
  ctx.openResource(sheet);
  const panel = REGISTRY.get('artUsage').innerHTML;
  if (!/Maps|Prop types|Composite/.test(panel)) fail('art usage', 'the wrong text in the panel. Found ' + panel.slice(0, 80));
} catch (e) { fail('art usage', e); }

// The conversation view: a dialogue resource must render structured topic
// cards (not the flat string list), with the inheritance chain as chips and
// @keywords as live links -- and the generic-prompt archetypes must render
// too. This is the only check that would notice the conversation pane
// rendering nothing while the extractor stays green.
try {
  ctx.jumpToResource(0x180B);                     // Naxos, the canonical case
  const wrap = REGISTRY.get('dlgWrap');
  const cards = (wrap.innerHTML.match(/convCard/g) || []).length;
  const chips = (wrap.innerHTML.match(/convKw/g) || []).length;
  if (cards < 10) fail('conversation', `Naxos rendered ${cards} topic cards, expected 12`);
  if (chips < 10) fail('conversation', 'keyword chips missing');
  if (!/>0x804<\/button>/.test(wrap.innerHTML)) fail('conversation', 'inheritance chain chips missing');
  if (!/convLink/.test(wrap.innerHTML)) fail('conversation', '@keyword links missing');
  // On a card are the conditions of its answer in the words of the Read view, with a
  // helper's test among them: in Aethon's "demo" there is a call of 0xF13 to test
  // whether he is in the party (bit 0x40 of byte 8), missing from the old badge, a
  // list of test names.
  ctx.jumpToResource(0x1861);
  const demo = (/id="conv-6241-651"[\s\S]*?<\/div>/.exec(REGISTRY.get('dlgWrap').innerHTML) || [''])[0];
  if (!/convBadge">if its bit flags has bit 6 \(InParty\)</.test(demo) || /calls InParty/.test(demo))
    fail('conversation', 'Aethon\u2019s "demo" card does not say its condition. Found ' + demo.replace(/<[^>]+>/g, ' ').slice(0, 200));
  // And with each line are its conditions, an otherwise as the
  // negation of the if before it, without a double negative.
  const aeText = REGISTRY.get('dlgWrap').innerHTML.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"');
  if (!/if not \(its bit flags has bit 6 \(InParty\)\): "Fine, be that way\."/.test(aeText) || !/if its bit flags has bit 6 \(InParty\): "Maybe it is time/.test(aeText) || /not \(not/.test(aeText))
    fail('conversation', 'Aethon\u2019s lines are not tied to their conditions. Found ' + (/[^\n]{0,80}Fine, be that way[^\n]{0,80}/.exec(aeText) || [''])[0]);
  ctx.jumpToResource(0x801);                      // the Human archetype
  if (!/Generic prompts/.test(REGISTRY.get('dlgWrap').innerHTML))
    fail('conversation', 'the Human generic-prompt page did not render as a conversation');
  const found = ctx.convFindEntry(ctx.conversationFor(0x801).entries, 'Alaric');
  if (!found) fail('conversation', 'four-letter prefix lookup found nothing for "Alaric"');
  console.log('  conversation: Naxos renders ' + cards + ' topics. Generic prompts and prefix lookup work');
} catch (e) { fail('conversation', e); }

/* Everything together (23 September 2026, convEverythingHtml): Aethon's view
   includes his groups' topics under an "Answers as" heading, a group topic he
   answers himself is not repeated (Cademia's "job" never shows under
   Cademia when Aethon has one), and a stored four-letter keyword is shown
   with the word the game's text spells it as ("demo", DEMODOCUS). */
try {
  ctx.jumpToResource(0x1861);
  const h = REGISTRY.get('dlgWrap').innerHTML;
  const conv = ctx.conversationFor(0x1861);
  const own = new Set(conv.entries.flatMap(e => String(e.kw).split(',')));
  const groupHtml = h.slice(h.indexOf('class="convAs"'));
  const repeated = [...own].filter(k => k !== '*' && new RegExp('<span class="convKw"[^>]*>' + k.replace(/[^a-z]/gi, '') + '</span>').test(groupHtml));
  if (!/Answers as/.test(h) || !conv.groups.every(g => h.includes('jumpToResource(' + g + ')'))) fail('conversation', 'Aethon\'s groups are not in his view');
  else if (repeated.length) fail('conversation', 'topics Aethon answers are repeated under his groups. Found ' + repeated.join(', '));
  else if (!/convAsk">DEMODOCUS</.test(h)) fail('conversation', '"demo" is not shown as DEMODOCUS');
  else if (!/convFace/.test(h)) fail('conversation', 'Aethon\'s portrait is not at the head of his conversation');
  else console.log('  conversation: Aethon answers ' + (h.match(/convCard/g) || []).length + ' topics together, his groups\' under their names, none twice. The word demo is DEMODOCUS');
} catch (e) { fail('conversation', e); }

// The detail lens: zoomed into the world map (whose base canvas is budgeted
// well below native tile size), the visible window must re-render at TS=32
// into a viewport-sized canvas. This is the only check that would notice the
// lens painting nothing -- or crashing in one of the layer painters it
// shares with the full-size layers.
try {
  ctx.jumpToResource(0x8001);
  // The stub's elements report a fixed 300x300 client size, which is a
  // perfectly good viewport for the lens.
  const mv = peek('mapView');
  mv.scale = 4; mv.x = -2000; mv.y = -2000;
  if (!peek('lensActive')()) fail('detail lens', 'not active at 4x on the world map');
  peek('paintDetailLens')();
  const lens = REGISTRY.get('mapDetailLens');
  if (!lens || !lens.width) fail('detail lens', 'lens canvas was not sized');
  else if (lens.style.display === 'none') fail('detail lens', 'painted but not shown');
  else console.log('  detail lens: world map window repainted at TS=32 into ' +
                   lens.width + 'x' + lens.height);
  // Geometry. The lens is painted with a margin on every side -- as much as
  // lensGeometry's device-pixel budget will pay for -- so its CSS box is
  // larger than the viewport and offset up-left by that margin. It shipped
  // squashed: #appShell's blanket max-width:100% reached it (the stylesheet's
  // exemption named #mapCanvasWrap, and the lens is a child of #mapViewport),
  // so the painted detail was compressed horizontally, drifting further left
  // the further right you looked, with the rightmost part of the viewport
  // showing bare base. Nothing in a DOM stub can resolve a percentage, so
  // what is checked is the two halves the page itself owns: that the box it
  // requests is the box it painted, and that the inline max-width now
  // outranks any sheet rule.
  if (lens) {
    const vp = REGISTRY.get('mapViewport');
    const vw = vp.clientWidth, vh = vp.clientHeight;
    const mx = -parseFloat(lens.style.left), my = -parseFloat(lens.style.top);
    if (!(mx > 0 && my > 0))
      fail('detail lens', `no painted margin: left=${lens.style.left} top=${lens.style.top}`);
    else if (lens.style.width !== (vw + 2 * mx) + 'px' || lens.style.height !== (vh + 2 * my) + 'px')
      fail('detail lens', `CSS box ${lens.style.width}x${lens.style.height} is not the ` +
                          `painted box ${vw + 2 * mx}x${vh + 2 * my}`);
    else if (!/max-width\s*:\s*none/.test(lens.style.cssText || ''))
      fail('detail lens', 'no inline max-width:none -- a stylesheet rule can squash the lens again');
    else if (!/transform-origin\s*:\s*0 0/.test(lens.style.cssText || ''))
      fail('detail lens', 'no transform-origin:0 0 -- slideLens scales about the wrong point');
    else console.log(`  detail lens: ${vw + 2 * mx}x${vh + 2 * my} box over a ${vw}x${vh} ` +
                     `viewport (margin ${Math.round(100 * mx / vw)}%), unclampable`);
  }
  // The base map and everything drawn over it must share one origin. The
  // terrain canvas alone once had a `10px auto` margin from when maps
  // rendered inline, and #mapCanvasWrap is absolutely positioned so the
  // margin could not collapse out of it -- which put the terrain 10px below
  // the layers, the hit test and the lens, times the zoom. At the zoom the
  // lens engages at, that is what made the sharp window look shifted against
  // the blurry base under it.
  {
    const margin = String((peek('CUR_MAP').canvas.style.margin) || '0');
    if (!/^0(px)?$/.test(margin.trim()))
      fail('detail lens', `terrain canvas has margin "${margin}" -- it must share the ` +
                          'wrap origin with the overlay layers, the lens and mapSquareFromClient');
  }
  // Zooming must not throw the painted detail away. The lens is slid AND
  // scaled to stay registered until the repaint lands; hiding it (which is
  // what it used to do) is what made a pinch revert to the blurriest version
  // of the map and then jump when the sharp one came back.
  if (lens) {
    mv.scale = 8;
    peek('scheduleLensPaint')(0);                 // the repaint is a timer; inspect the slide now
    if (lens.style.display === 'none')
      fail('detail lens', 'the lens is hidden after a zoom instead of the painted pixels being scaled');
    else if (!/scale\(2\b/.test(lens.style.transform || ''))
      fail('detail lens', `zoom 4x -> 8x should slide at scale(2), got "${lens.style.transform}"`);
    else {
      const busy = REGISTRY.get('mapLensBusy');
      if (!busy || !busy.classList.contains('on'))
        fail('detail lens', 'nothing shows the reader a sharper view is on its way');
      else {
        peek('paintDetailLens')();
        if (lens.style.transform) fail('detail lens', 'repaint left a stale slide transform');
        else if (busy.classList.contains('on')) fail('detail lens', 'the badge outlived its repaint');
        else console.log('  detail lens: a zoom slides the painted pixels and shows it, ' +
                         'then repaints clean');
      }
    }
  }
  mv.scale = 0.5;
  peek('scheduleLensPaint')(0);
} catch (e) { fail('detail lens', e); }

/* The atlas: the world as one scene rather than a sequence of views.

   What is worth checking is exactly the 425 lines of arrangements in the old
   renderer, and what must NOT be necessary here: no crossing, no landing,
   no stack, no held gateway. A place is a node that got big, "which place am
   I in" is read off the view, and every position on screen comes from one
   transform -- so the checks are about that transform being the only one. */
try {
  /* Regions, as it is before the atlas has ever touched the panel. The two
     share one, and this snapshot is the requirement -- "Entities > Regions
     does not change" -- stated as something a machine can check. It has to be
     taken here, before the first showCategory('WORLD'): taken later it would
     be comparing two post-atlas states, a test without a way to fail. */
  const watch = ['mapLabel', 'mapParts', 'charControls', 'markLegend', 'mapSaveRow',
                 'singleControls', 'propFilterWrap', 'resourceNav', 'mapCanvasWrap',
                 'mapPreview', 'mapViewport', 'mapStage', 'mapInspect'];
  const snapRegions = () => watch.map(id => {
    // The stub answers with null for an id the markup does not have; the
    // point here is the comparison, and an absent element compares equal.
    const el = ctx.document.getElementById(id) || { style: {} };
    return id + '=' + el.style.display + '/' + (el.style.height || '') +
           '/' + (el.style.padding || '');
  });
  ctx.ATLAS = true;
  ctx.jumpToResource(0x8002);
  const regionsBefore = snapRegions();

  ctx.showCategory('WORLD');
  const sc = peek('atlasScene')();
  const av = peek('atlasView');
  // v1.48.0: the two memory switches are gone, the selection bar shows it
  // until a square is picked, the atlas bar's place name is not styled as a
  // link, and an egg is any record with flags 0x42 or 0x44 -- the one at
  // Hall of Truth (8,38) has no argument and 18 more on that map do.
  {
    const all = (function walk(el) { return (el.innerHTML || '') + (el.textContent || '') + (el.children || []).map(walk).join(''); })(REGISTRY.get('atlasPanel') || { children: [] });
    const insp = ctx.document.getElementById('atlasInspect');
    if (/Full resolution|Keep every place/.test(all) || ctx.document.getElementById('atlasSettings') && !missingIds.has('atlasSettings')) fail('atlas', 'the memory switches are still offered');
    else if (!insp || !/Nothing selected/.test(insp.innerHTML || '')) fail('atlas', 'the selection bar does not say Nothing selected before a pick. Found ' + (insp && insp.innerHTML || '').slice(0, 60));
    else if (!/#atlasBar \.wbWhere \{ color:#fff/.test(html)) fail('atlas', 'the atlas bar’s place name is still gold');
    else if (!ctx.atlasEggAt({ resid: 0x8013 }, 8, 38) || !ctx.atlasEggAt({ resid: 0x8013 }, 27, 37) || ctx.atlasEggAt({ resid: 0x8013 }, 9, 38)) fail('atlas', 'the eggs at Hall of Truth (8,38) and (27,37) are not both read as eggs');
    else if (!/if \(card && card\.person\) appendFaceOrSprite/.test(js)) fail('atlas', 'the hover still reads card.person on a square with only an egg');
    else if (peek('applyNamesDefault')(true) !== undefined || peek('window.SHOW_BUILTIN_LABELS') !== false || (peek('applyNamesDefault')(false), peek('window.SHOW_BUILTIN_LABELS') !== true)) fail('names', 'the switch does not default off for a supplied file and on for a fetched one');
    else console.log('  atlas: no memory switches, the bar starts empty, eggs with an argument are eggs, the names default follows the source');
  }
  // v1.49.0: a link out of the World tab is one step -- the gallery the
  // category switch renders is not a history entry -- and the picked square
  // is ringed until it is tapped again.
  {
    const worldHash = peek('location.hash');
    const before = peek('window.VIEW_TRAIL').length;
    ctx.openVia('ITEMS', () => ctx.showItemDetail(151));
    const trail = peek('window.VIEW_TRAIL'), dv = peek('window.DETAIL_VIEW');
    if (peek('window.CUR_SUBN') !== 'ITEMS' || !dv || dv.kind !== 'item' || dv.id !== 151) fail('open via', 'the item is not open after Open cloth in Items from the World tab. Found ' + JSON.stringify([peek('window.CUR_SUBN'), dv]));
    else if (!worldHash || trail[trail.length - 1] !== worldHash || trail.slice(before).some(h => /c=ITEMS(&|$)/.test(h))) fail('open via', 'the trail did not record the World page as the one step back. Found ' + JSON.stringify([worldHash, trail.slice(-3)]));
    else {
      ctx.showCategory('WORLD');
      const sc2 = peek('atlasScene')(), av2 = peek('atlasView');
      const cad = sc2.nodes.find(n => /cademia/i.test(n.name));
      peek('atlasFit')(); peek('atlasZoomAround')(av2.Z * 4, 200, 200);
      const rr = peek('atlasRect')(cad, av2);
      ctx.atlasInspect(rr.x + rr.w / 2, rr.y + rr.h / 2);
      const s1 = peek('window.ATLAS_SEL');
      ctx.atlasInspect(rr.x + rr.w / 2, rr.y + rr.h / 2);
      const s2 = peek('window.ATLAS_SEL'), insp = ctx.document.getElementById('atlasInspect');
      if (!s1 || s1.resid !== cad.resid || s2 !== null || !/Nothing selected/.test(insp.innerHTML || '')) fail('atlas pick', 'the picked square is not ringed and cleared by a second tap. Found ' + JSON.stringify([s1, s2]));
      else if (!/spoilers abound!!/.test(html)) fail('gate', 'the gate lacks the spoiler line');
      else console.log('  atlas: Open in Items from the World tab is one step back. A tap picks a square and a second clears it. The gate warns of spoilers');
    }
  }
  // 11 September 2026: lifting out of a pinch is not a tap. Every pointerdown
  // used to reset the movement count, the second finger's included, and a
  // pinch added nothing to it, so the lift picked the square under the last
  // finger. The stub's addEventListener records nothing, so the World tab's
  // own handlers are taken off a second wiring of the viewport and driven by
  // hand: a one-finger tap on open ground must pick (the positive control,
  // without which a handler that never picks would pass), a second must
  // clear, and a pinch whose fingers barely move must leave nothing picked.
  {
    ctx.showCategory('WORLD');
    const vp = ctx.document.getElementById('atlasViewport');
    const on = {};
    const saved = vp.addEventListener;
    vp.addEventListener = (type, fn) => { on[type] = fn; };
    delete vp.dataset.atlasWired;
    ctx.setupAtlasInteraction();
    vp.addEventListener = saved;
    const ev = (id, x, y) => ({ pointerId: id, pointerType: 'touch', clientX: x, clientY: y, preventDefault() {} });
    peek('atlasFit')();
    const av3 = peek('atlasView'), sc3 = peek('atlasScene')();
    const world = sc3.nodes.find(n => !n.depth);
    // Open ground: a square of the world that no town's rectangle covers.
    let spot = null;
    const wr = peek('atlasRect')(world, av3);
    for (let fy = 0.3; fy <= 0.7 && !spot; fy += 0.05) for (let fx = 0.3; fx <= 0.7 && !spot; fx += 0.05) {
      const x = wr.x + wr.w * fx, y = wr.y + wr.h * fy, hit = peek('atlasAt')(x, y);
      if (hit && !hit.node.depth && !peek('atlasTownAt')(x, y) &&
          !(peek('window.ATLAS_MOUTHS') || []).some(q => Math.hypot(x - q.x, y - q.y) <= q.rad + 4)) spot = { x, y };
    }
    peek('window.ATLAS_SEL = null');
    // The stub's clock stands at 0, and two taps at one moment are a double
    // tap (atlasDoubleTapZoom); this clock moves 4 ms a reading, and the
    // second tap here comes a second after the first.
    const clock = ctx.performance, stoppedNow = clock.now;
    let T = 1e6; clock.now = () => (T += 4);
    const tap = (x, y) => { on.pointerdown(ev(1, x, y)); on.pointerup(ev(1, x, y)); return peek('window.ATLAS_SEL'); };
    // A tap opens the square's popup and puts away the hover card, which
    // covered it on a phone (the maintainer, 30 November 2026). The card is
    // up before the tap, so a tap that left it alone fails.
    const hov = ctx.document.getElementById('atlasHover');
    if (hov) hov.style.display = 'flex';
    const picked = spot && tap(spot.x, spot.y);
    const cardAfterTap = hov ? hov.style.display : 'no card';
    if (hov && cardAfterTap !== 'none') fail('atlas tap card', 'a tap left the hover card up over the square’s popup (' + cardAfterTap + ')');
    else if (hov) console.log('  atlas: a tap puts the hover card away and opens only the square’s popup');
    T += 1000;
    const cleared = spot && tap(spot.x, spot.y);
    T += 1000;
    let afterPinch = 'not run';
    if (spot) {
      on.pointerdown(ev(1, spot.x, spot.y));
      on.pointerdown(ev(2, spot.x + 60, spot.y + 60));
      on.pointermove(ev(2, spot.x + 63, spot.y + 62));
      on.pointerup(ev(2, spot.x + 63, spot.y + 62));
      on.pointerup(ev(1, spot.x, spot.y));
      afterPinch = peek('window.ATLAS_SEL');
    }
    if (!on.pointerdown || !on.pointerup || !on.pointermove) fail('atlas pinch', 'the World tab wired no pointer handlers. Found ' + Object.keys(on).join(', '));
    else if (!spot) fail('atlas pinch', 'no open ground on the fitted world to tap');
    else if (!picked || cleared !== null) fail('atlas pinch', 'a one-finger tap did not pick and a second clear, so the pinch check proves nothing. Found ' + JSON.stringify([picked, cleared]));
    else if (afterPinch !== null) fail('atlas pinch', 'lifting out of a pinch picked a square. Found ' + JSON.stringify(afterPinch));
    else console.log('  atlas: a tap picks, a second clears, and lifting out of a pinch picks nothing');
    // A double tap on open ground zooms in twice about the point; a drag let
    // go moving flings on past where the finger stopped, and stops; one let
    // go still does not (the maintainer, 17 October 2026). Tried: with the
    // double tap's branch taken out the first fails, and with atlasFling
    // never called the second.
    if (spot) {
      peek('atlasFit')(); peek('window.ATLAS_SEL = null'); T += 1000;
      ctx.ATLAS_NO_ANIM = true;
      const z0 = av3.Z;
      tap(spot.x, spot.y); tap(spot.x, spot.y);
      const zDouble = av3.Z / z0;
      ctx.ATLAS_NO_ANIM = false;
      T += 1000;
      // A drag at 1 px/ms, to the right, let go moving.
      const drag = (speed) => {
        on.pointerdown(ev(1, spot.x, spot.y));
        let x = spot.x;
        for (let k = 0; k < 8; k++) { T += 16; x += speed * 16; on.pointermove(ev(1, x, spot.y)); }
        const before = av3.x;
        on.pointerup(ev(1, x, spot.y));
        for (let i = 0; i < 10; i++) { drainRaf(); if (!peek('_atlasFling')) break; }
        return { carried: av3.x - before, still: !peek('_atlasFling') && !av3.touching };
      };
      // Over the middle of the island, so the bounds do not stop it.
      { const lb = peek('atlasLandBounds')(), vpf = REGISTRY.get('atlasViewport');
        const Zf = av3.Z * 8, w = (vpf && vpf.clientWidth) || 300, h = (vpf && vpf.clientHeight) || 300;
        av3.Z = Zf; av3.x = w / 2 - (lb.x0 + lb.x1) / 2 * Zf; av3.y = h / 2 - (lb.y0 + lb.y1) / 2 * Zf; }
      const fl = drag(1);
      T += 1000;
      const fl0 = drag(0.05);
      peek('atlasFit')(); ctx.paintAtlas();
      if (Math.abs(zDouble - 2) > 0.01) fail('atlas', 'a double tap on open ground zoomed ' + zDouble.toFixed(2) + 'x, not 2x');
      else if (!(fl.carried > 20) || !fl.still) fail('atlas', `a drag let go at 1 px/ms carried on ${fl.carried.toFixed(1)} px and ${fl.still ? 'stopped' : 'is still going'}`);
      else if (Math.abs(fl0.carried) > 0.5) fail('atlas', 'a drag let go slowly carried on ' + fl0.carried.toFixed(1) + ' px');
      else console.log(`  atlas: a double tap zooms in 2x, a drag let go moving continues ${fl.carried.toFixed(0)} px and stops, and a slow one does not`);
    }
    clock.now = stoppedNow;
    /* A tap anywhere in a town's circle goes in (29 September 2026), not
       only inside its map's rectangle: a point in the circle's rim beside
       the rectangle is tapped, and the town flies in; a point just past the
       circle leaves the view alone. Testing the rectangle again (atlasAt) fails it. */
    {
      // Near enough that the towns are drawn, each still ringed.
      peek('atlasFit')();
      const cadT = sc3.nodes.find(n => n.resid === 0x8008);
      for (let k = 0; k < 12 && peek('atlasRect')(cadT, av3).w < 100; k++) {
        const rc = peek('atlasRect')(cadT, av3);
        peek('atlasZoomAround')(av3.Z * 1.5, rc.x + rc.w / 2, rc.y + rc.h / 2);
      }
      // A town and its ring are drawn from its miniature, which the
      // stub's canvas cannot draw; so the list a paint leaves is set as a
      // paint
      // with Cademia on screen leaves it, and nothing paints before the tap.
      drainRaf();
      const cadR = peek('atlasRect')(cadT, av3);
      ctx.ATLAS_DRAWN = [{ node: cadT, r: cadR, ppt: peek('atlasNodePpt')(cadT, av3), alpha: 1 }];
      ctx.ATLAS_MOUTHS = [];
      const vpw = vp.clientWidth || 300, vph = vp.clientHeight || 300;
      let target = null;
      for (const { node, r } of (peek('window.ATLAS_DRAWN') || [])) {
        if (!node.depth || r.w >= 540) continue;
        const c = peek('atlasTownRing')(r), R = Math.max(c.rad, 11);
        // Halfway between the rectangle's edge and the circle, on each side;
        // and for each, a point just past the circle the same way.
        for (const [ux, uy, half] of [[1, 0, r.w / 2], [-1, 0, r.w / 2], [0, 1, r.h / 2], [0, -1, r.h / 2]]) {
          const d = (half + R) / 2 + 1, x = c.cx + ux * d, y = c.cy + uy * d;
          if (x < 0 || x > vpw || y < 0 || y > vph) continue;
          if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) continue;
          if (peek('atlasTownAt')(x, y) !== node) continue;
          target = { node, x, y, ox: c.cx + ux * (R + 3), oy: c.cy + uy * (R + 3) };
          break;
        }
        if (target) break;
      }
      let flew = null;
      const realFly = ctx.atlasZoomIntoTown;
      ctx.atlasZoomIntoTown = n => { flew = n; };
      if (target) tap(target.x, target.y);
      const inCircle = flew;
      flew = null;
      if (target && !peek('atlasTownAt')(target.ox, target.oy)) tap(target.ox, target.oy);
      const pastIt = flew;
      ctx.atlasZoomIntoTown = realFly;
      peek('window.ATLAS_SEL = null');
      if (!target) fail('atlas', 'Cademia\'s circle has no rim beside its rectangle on screen to tap');
      else if (inCircle !== target.node) fail('atlas', 'a tap in ' + target.node.name + '\'s circle, beside its rectangle, did not go in');
      else if (pastIt) fail('atlas', 'a tap past ' + target.node.name + '\'s circle went into ' + pastIt.name);
      else console.log('  atlas: a tap anywhere in a town\'s circle goes in (' + target.node.name + ', beside its rectangle), and one past it does not');
    }
  }
  const vpA = REGISTRY.get('mapViewport');
  if (!sc) fail('atlas', 'no scene was built');
  else if (sc.nodes.some(n => n.depth && !ctx.mapIsSurface(n.resid)))
    /* In the scene are the places on the surface in the archive and no
       more: a map whose edge leads to the world, with a horizon rather
       than an indoor backdrop in its entry script, and drawn on the world
       map as a place rather than a way in (mapIsSurface). A stair or a
       cave mouth
       shows where you go in, not where the place reaches, so drawing the
       Sewers under nine squares of Cademia, or the Temple beside its cave,
       was a claim the archive does not support. */
    fail('atlas', 'there is a map in the scene that is not on the surface in the archive. Found ' +
                  sc.nodes.filter(n => n.depth && !ctx.mapIsSurface(n.resid))
                     .map(n => n.name).join(', '));
  else {
    const cad = sc.nodes.find(n => n.resid === 0x8008);
    const b = peek('contentBox')(0x8008);
    const gwC = ctx.worldGateways().find(g => g.destResid === 0x8008);
    /* One transform, the same one as in the three separate expressions for
       the miniature, the country and the landing. Cademia's built part
       has to land on Cademia's pictogram: that is the whole claim, and in the
       old renderer it was made three times and two of them disagreed. */
    const cx = cad.ox + ((b.x0 + b.x1 + 1) / 2) * cad.s;
    const expected = (gwC.x0 + gwC.x1 + 1) / 2;
    if (Math.abs(cx - expected) > 0.01)
      fail('atlas', `Cademia's middle sits at world ${cx.toFixed(2)}, its icon at ${expected}`);
    else if (Math.abs((b.x1 - b.x0 + 1) * cad.s - (gwC.x1 - gwC.x0 + 1)) > 1.2)
      fail('atlas', 'Cademia does not cover its pictogram');
    else console.log('  atlas: ' + sc.nodes.length + ' nodes. Cademia sits on its icon ' +
                     'through one transform');

    // Fit, then zoom: the view is three numbers and a node's place on screen
    // follows from them. Nothing is "entered", so nothing can be out of step.
    peek('atlasFit')();
    const wide = peek('atlasRect')(cad, av);
    peek('atlasZoomAround')(av.Z * 4, vpA.clientWidth / 2, vpA.clientHeight / 2);
    const close = peek('atlasRect')(cad, av);
    if (!(close.w > wide.w * 3.5))
      fail('atlas', `zooming 4x grew Cademia from ${wide.w.toFixed(0)} to ${close.w.toFixed(0)}`);
    else console.log('  atlas: zoom is one number. Cademia goes ' + wide.w.toFixed(0) +
                     'px to ' + close.w.toFixed(0) + 'px with nothing entered');

    /* "Which place am I in" is read off the view rather than stored. Put
       Cademia's middle under a point and the deepest node covering it is
       Cademia -- no state, so no way for it to differ from what is drawn. */
    const r = peek('atlasRect')(cad, av);
    const hit = peek('atlasAt')(r.x + r.w / 2, r.y + r.h / 2);
    if (!hit) fail('atlas', 'nothing was found under the middle of Cademia');
    else if (hit.node.resid !== 0x8008)
      fail('atlas', `the deepest node under Cademia is 0x${hit.node.resid.toString(16)}`);
    else if (hit.tx < 0 || hit.tx >= cad.w)
      fail('atlas', `the square under it is ${hit.tx},${hit.ty}, outside a ${cad.w}-square map`);
    else console.log('  atlas: what is under the pointer is derived, not stored — ' +
                     'square ' + hit.tx + ',' + hit.ty + ' of Cademia');

    // And zooming out again puts the world back under the same point, which
    // is the whole of "up a level" in this renderer.
    peek('atlasFit')();
    const out = peek('atlasAt')(vpA.clientWidth / 2, vpA.clientHeight / 2);
    if (!out || out.node.depth !== 0)
      fail('atlas', 'zooming out did not come back to the world');
    else console.log('  atlas: zooming out is the way back up — no stack, no held gateway');

    /* Everything on the surface IS in the scene -- the rule cuts both ways
       -- and what is located but not on the surface is a mouth somewhere on
       the surface: the Temple at its cave and the bridge at the square its
       own edge names, on the world; the springs under Catamarca and the
       upstairs of Pnyx as rings inside those towns, since 6 September 2026,
       not out on the world at the square their edge happens to name. */
    let surface = 0, edgeMouths = 0, states = 0;
    const worldMouths = sc.nodes.flatMap(n => peek('atlasMouths')(n));
    const pairs = peek('mapStates')();
    for (let n = 0; n < 0x100; n++) {
      const rid = 0x8000 | n;
      if (rid === 0x8001 || !ctx.refExists(rid) || !ctx.mapIsLocated(rid)) continue;
      if (ctx.mapIsSurface(rid)) {
        surface++;
        if (!sc.nodes.some(q => q.resid === rid))
          fail('atlas', `0x${rid.toString(16)} is on the surface by the archive and missing from the scene`);
      } else if (pairs.has(rid)) {
        // For another state of a place on the surface there is a link
        // on that place's card and no ring (28 September 2026).
        states++;
        if (worldMouths.some(m => m.dest.resid === rid))
          fail('atlas', `0x${rid.toString(16)} is another state of 0x${pairs.get(rid).place.toString(16)} and still a ring`);
        if (!sc.nodes.some(q => q.resid === pairs.get(rid).place))
          fail('atlas', `0x${rid.toString(16)} is another state of a place missing from the scene`);
      } else {
        edgeMouths++;
        if (!worldMouths.some(m => m.dest.resid === rid))
          fail('atlas', `0x${rid.toString(16)} is located but not on the surface. It is not a mouth anywhere on the surface either`);
      }
    }
    if (ctx.mapIsSurface(0x801A)) fail('atlas', 'the Temple is on the surface, with an indoor backdrop in its script');
    if (ctx.mapIsSurface(0x8026)) fail('atlas', 'the bridge is on the surface, with nothing drawn for it in the world');
    if (!ctx.mapIsSurface(0x8008) || !ctx.mapIsSurface(0x8016)) fail('atlas', 'Cademia or the Flax Farm is off the surface');
    if (new Set(sc.nodes.map(n => n.key)).size !== sc.nodes.length)
      fail('atlas', 'two nodes share a key');
    else console.log('  atlas: ' + sc.nodes.length + ' nodes — the world and the ' + surface +
                     ' maps it puts on the surface; ' + edgeMouths + ' located maps are mouths instead, the Temple and the bridge among them, and ' + states + ' another state of a place there');
    /* Tavara's island: the fortress (0x8024) is drawn, and the island
       without it (0x8025) is its other state, read from the fortress's
       Enter (0x1424): flag 28, the hero's, and the printed line.
       Its card offers the other, which is drawn in the same place and
       back again. Putting the ring back on the world fails the loop above. */
    {
      const tv = pairs.get(0x8025);
      const card = peek('atlasStateCard')(0x8024);
      if (!tv || tv.place !== 0x8024 || !tv.flag || tv.flag.v !== 28 || tv.flag.resid !== 0x1424 || !tv.without || !/shimmers and then fades/.test(tv.message))
        fail('atlas', 'Tavara No Fortress is not read as the fortress\'s other state: ' + JSON.stringify(tv));
      else if (!/Show Tavara No Fortress/.test(card) || !/jumpToScriptAt|srcNum/.test(card) || !/ring gives the flag/.test(card))
        fail('atlas', 'the fortress\'s card does not offer the island without it, link the flag, and say what gives it. Found ' + card.replace(/<[^>]+>/g, ' '));
      else {
        const surf = peek('DERIVED').ATLAS_SCENE;       // the page's, which the swap edits
        const before = surf.nodes.find(q => q.resid === 0x8024);
        peek('atlasShowState')(0x8024);
        const swapped = surf.nodes.find(q => q.resid === 0x8025);
        const gone = !surf.nodes.some(q => q.resid === 0x8024);
        peek('atlasShowState')(0x8025);
        const back = surf.nodes.find(q => q.resid === 0x8024);
        if (!swapped || !gone || swapped.s !== before.s || swapped.ox !== before.ox || swapped.oy !== before.oy || back !== before)
          fail('atlas', 'showing Tavara without its fortress did not draw it in the fortress\'s place and back');
        else console.log('  atlas: Tavara No Fortress is the fortress\'s other state (flag 28, read from 0x1424), offered from its card and drawn in its place');
      }
    }
    // The roofs fade over a band rather than cut at a step.
    const rt = peek('atlasRoofT');
    if (!(rt(200) === 1 && rt(700) === 0 && rt(450) > 0.3 && rt(450) < 0.7 && rt(400) > rt(500)))
      fail('atlas', 'the roof fade is not a band around the old step. Found ' + [200, 400, 450, 500, 700].map(w => rt(w).toFixed(2)).join(' '));
    else console.log('  atlas: roofs fade from 360 to 540 px across, centered on the old 448 px step');
    // The version, at the top.
    const brand = REGISTRY.get('brand');
    if (!brand || !/Grimoire/.test(brand.innerHTML) || !/v\d+\.\d+\.\d+/.test(brand.innerHTML))
      fail('brand', 'the page does not say its name and version at the top. Found ' + (brand && brand.innerHTML));
    else console.log('  brand: ' + brand.innerHTML.replace(/<[^>]+>/g, ''));

    /* The 17 it does not locate are reached through a mouth: a ring on the
       square from the archive, and a step rather than a zoom, because in
       the file there is a doorway and no position. */
    {
      const cadN = sc.nodes.find(n => n.resid === 0x8008);
      const mouths = peek('atlasMouths')(cadN);
      if (!mouths.length) fail('atlas', 'Cademia has no way down');
      else if (mouths.some(m => ctx.mapIsSurface(m.dest.resid)))
        fail('atlas', 'a mouth leads somewhere already in the scene');
      else {
        const sewers = mouths.find(m => m.dest.resid === 0x8015);
        if (!sewers) fail('atlas', 'the Sewers are not a mouth in Cademia');
        else {
          ctx.atlasDescend(sewers, cadN);
          const bs = peek('atlasScene')();
          if (!bs || bs.root.resid !== 0x8015)
            fail('atlas', 'taking the mouth did not land in the Sewers');
          else if (bs.surface !== false)
            fail('atlas', 'an unlocated place was shown as part of the surface');
          else if (!peek('DERIVED').ATLAS_BELOW.length)
            fail('atlas', 'nothing recorded how the Sewers were reached');
          else {
            // and back out again, to exactly where it was left
            const before = { x: peek('DERIVED').ATLAS_BELOW[0].view.x, Z: peek('DERIVED').ATLAS_BELOW[0].view.Z };
            ctx.atlasAscend();
            const now = peek('atlasView');
            if (peek('atlasScene')().root.resid !== 0x8001)
              fail('atlas', 'coming back up did not reach the surface');
            else if (Math.abs(now.Z - before.Z) > 0.001 || Math.abs(now.x - before.x) > 0.001)
              fail('atlas', 'coming back up did not restore the view it left');
            else console.log('  atlas: ' + mouths.length + ' ways down from Cademia. The Sewers ' +
                             'are a step through a mouth and back to the same view');
          }
        }
      }
      peek('DERIVED').ATLAS_BELOW = [];
    }

    /* People are drawn on whichever node they stand on. charactersOnLevel is
       written against the open map, so the atlas lends it one -- and has to
       put it back, or in the panel there is a map it never opened. */
    {
      const before = peek('CUR_MAP');
      const cadN = peek('atlasScene')().nodes.find(n => n.resid === 0x8002);   // Odemia
      let painted = 0;
      // A real stub context, since the people now have balloons with text.
      const spy = ctx.document.createElement('canvas').getContext('2d');
      const realDraw = spy.drawImage;
      spy.drawImage = function () { painted++; return realDraw.apply(this, arguments); };
      // The render the people stand on, made now: on the tab it is made a
      // slice at a time over frames (atlasRenderStep), which is not the
      // subject of this pin.
      ctx.mapRenderFor(0x8002, true);
      peek('atlasPeople')(spy, cadN, { x: 0, y: 0, w: 2000, h: 2000 }, 40);
      if (!painted) fail('atlas', 'nobody was drawn on a populated node');
      else if (peek('CUR_MAP') !== before)
        fail('atlas', 'drawing people left the borrowed map behind');
      else console.log('  atlas: ' + painted + ' people drawn on Odemia, ' +
                       'and the borrowed CUR_MAP put back');
    }

    /* The World tab neither walks the day nor draws barks (28 September
       2026: the maintainer took both off it, on its jerk, and left them to
       the Zones view). Its time row has the hour and nothing else; with the
       day walking in Zones its people stand at the whole hour reached, so a
       walker is where the same hour shows them with the walk off; and with
       the barks on, painting its people draws none. With the barks back in
       atlasPeople the last fails, with a walk tick back the first. */
    {
      const cadW = peek('atlasScene')().nodes.find(n => n.resid === 0x8008);
      const avW = peek('atlasView');
      peek('atlasFit')();
      for (let k = 0; k < 16 && peek('atlasNodePpt')(cadW, avW) < 12; k++) {
        const rc = peek('atlasRect')(cadW, avW);
        peek('atlasZoomAround')(avW.Z * 2, rc.x + rc.w / 2, rc.y + rc.h / 2);
      }
      drainRaf();
      ctx.mapRenderFor(0x8008, true);
      const controls = ['atlasChkWalk', 'atlasWalkSpeed', 'atlasChkBarks'].filter(id => REGISTRY.get(id));
      const ticker = typeof ctx.atlasWalkTick === 'function';
      // An hour just before a post, when somebody on Cademia would be on the move.
      const at = hr => peek('atlasFolk')(cadW).map(c => c.index + '@' + c.fx + ',' + c.fy).sort().join(' ');
      ctx.toggleMapWalk(true);
      let walking = null, still = null;
      for (let h = 1; h <= 23 && walking === null; h++) {
        ctx.MAP_TIME = h - 0.1;
        const shown = at();
        ctx.toggleMapWalk(false); ctx.MAP_HOUR = h - 1; const posted = at(); ctx.toggleMapWalk(true);
        if (shown !== posted) walking = h; else if (still === null) still = h;
      }
      ctx.toggleMapWalk(false);
      let barks = 0;
      const realBarks = ctx.drawBarks;
      ctx.drawBarks = function () { barks++; return realBarks.apply(this, arguments); };
      ctx.toggleBarks(true);
      peek('atlasPaintFolk')();
      ctx.drawBarks = realBarks;
      const drawn = (ctx.ATLAS_DRAWN || []).some(d => d.node.resid === 0x8008);
      if (controls.length) fail('world walk', 'still on the World tab are ' + controls.join(', '));
      else if (ticker) fail('world walk', 'there is still a walk tick on the World tab');
      else if (walking !== null) fail('world walk', 'with the day walking in Zones, Cademia\'s people are not at their posts at ' + (walking - 0.1));
      else if (!drawn) fail('world walk', 'Cademia was not drawn, so the barks were not tried');
      else if (barks) fail('world walk', 'painting the World tab\'s people drew barks ' + barks + ' times');
      else console.log('  world walk: the hour is alone on the World tab. In Zones people are at their posts for a day of walking, with no barks');
    }

    /* The largest place's render is made ahead of the tap (29 September
       2026): with the whole world in view and Cademia's render not made,
       the background starts it; with a town on screen that draws from its
       own render (Odemia here) it starts nothing, since what it would evict
       is in use.
       Dropping that guard fails the second half. atlasWhenStill is run at
       once here, as a still view would. */
    {
      const realStill = ctx.atlasWhenStill;
      ctx.atlasWhenStill = fn => fn();
      const cache = peek('zoneMapCache');
      const jobOf = () => ctx.ATLAS_RENDER_JOB && ctx.ATLAS_RENDER_JOB.resid;
      // Odemia large on screen and drawn from its render, Cademia's not made.
      const odeP = peek('atlasScene')().nodes.find(n => n.resid === 0x8002), avP = peek('atlasView');
      ctx.mapRenderFor(0x8002, true);
      peek('atlasFit')();
      for (let k = 0; k < 16 && peek('atlasNodePpt')(odeP, avP) < 12; k++) {
        const rc = peek('atlasRect')(odeP, avP);
        peek('atlasZoomAround')(avP.Z * 2, rc.x + rc.w / 2, rc.y + rc.h / 2);
      }
      drainRaf();
      cache.delete(0x8008);
      peek('paintAtlas')();
      ctx.ATLAS_RENDER_JOB = null;
      const inUse = peek('atlasRendersInUse')();
      peek('atlasPrefetchRender')();
      const whileInUse = jobOf();
      ctx.ATLAS_RENDER_JOB = null;
      peek('atlasFit')(); peek('paintAtlas')();
      const freeNow = !peek('atlasRendersInUse')();
      peek('atlasPrefetchRender')();
      const atRest = jobOf();
      ctx.__peek('atlasMovedAt = 0; atlasBusyUntil = 0');
      for (let i = 0; i < 50 && ctx.ATLAS_RENDER_JOB; i++) drainRaf();
      ctx.atlasWhenStill = realStill;
      if (!inUse || whileInUse) fail('atlas', 'the largest place\'s render was started while a town on screen drew from its render (' + inUse + ', ' + whileInUse + ')');
      else if (!freeNow || atRest !== 0x8008) fail('atlas', 'with the whole world in view the largest place\'s render was not started. Found ' + atRest);
      else if (!cache.has(0x8008)) fail('atlas', 'the largest place\'s render was started and not kept');
      else console.log('  atlas: Cademia\'s render is made ahead of the tap with the world in view, and not while a town draws from its render');
    }

    /* For the panel its rules are as necessary as its markup.

     A sweep that deleted an old full-bleed CSS block ran from one comment to
     the next and took the atlas panel's rules with it. Nothing failed: the
     markup was there, the script was there, every id resolved and the suite
     stayed green -- but the height was gone from #atlasViewport, so the
     World tab
     collapsed to a zoom slider and an empty box. Style is not checkable the
     way script is, so the rules the panel cannot live without are checked the
     only way they can be: by looking for them. */
  {
    const requiredPatterns = [/#atlasViewport\s*\{[^}]*height\s*:/, /#atlasHover\s*\{[^}]*display\s*:\s*none/];
    if (requiredPatterns.some(re => !re.test(html)))
      fail('atlas', 'the atlas panel has lost its stylesheet rules — ' +
                    'a viewport with no height shows nothing');
    else console.log('  atlas: the rules for the panel are all there');
  }

  /* The atlas has a separate container, and that is the fix for the seam that
       produced every regression this tab has had -- CUR_MAP, then the panel's
       own elements, then the class that unframed the sheet. Sharing was the
       cause each time, so the check is that nothing is shared: a full pass
       through the atlas must leave Entities > Regions bit for bit as it was,
       and the baseline has to be taken before the atlas has ever run or it
       compares two post-atlas states and cannot fail. */
    {
      peek('DERIVED').ATLAS_BELOW = [];
      ctx.showCategory('WORLD');
      const ap = ctx.document.getElementById('atlasPanel');
      const sheet = ctx.document.getElementById('tabSheet');
      if (!ap || ap.style.display !== 'block') fail('atlas', 'the atlas panel is not open');
      else if (!sheet || sheet.style.display !== 'none')
        fail('atlas', 'the sheet did not step aside for the atlas');
      else {
        ctx.jumpToResource(0x8002);
        const after = snapRegions();
        const diff = after.filter((v, i) => v !== regionsBefore[i]);
        if (diff.length)
          fail('atlas', 'the atlas left residue in Regions. Found ' + diff.join(', '));
        else if (ctx.document.getElementById('atlasPanel').style.display !== 'none')
          fail('atlas', 'the atlas panel outstayed the tab');
        else if (ctx.document.getElementById('tabSheet').style.display === 'none')
          fail('atlas', 'the sheet is not back');
        else {
          /* The panel must be gone from EVERY other tab, not just the one
             checked above. It has a zoom slider, and a stray zoom slider
             under a gallery of portraits is how this was reported. */
          const showing = [];
          for (const v of ['CHARACTERS', '135', 'TOOLS', 'DATAFORK', '127', '23']) {
            if (!ctx.showCategory(v)) continue;
            const ap2 = ctx.document.getElementById('atlasPanel');
            if (ap2 && ap2.style.display !== 'none') showing.push(v);
          }
          if (showing.length)
            fail('atlas', 'the atlas panel is showing under ' + showing.join(', '));
          else console.log('  atlas: a separate panel — gone from every other tab, and Regions ' +
                           'comes back bit for bit');
          ctx.showCategory('WORLD');
        }
      }
      ctx.showCategory('WORLD');
    }

    /* TEMPORARY, with the tuning strip: every number the strip offers has to
       be one the renderer actually reads, or moving it does nothing and the
       answer that comes back is about the wrong thing. */
    {
      // The tuning strip is gone (v1.35.0); the numbers are consts, but
      // they still have to be the ones in the renderer.
      {
        // and moving one has to change what is drawn. A town is drawn from
        // its miniature and from nothing else below 448 px (v1.37.1), so the
        // miniatures are built here first; on the page that is done on idle.
        for (const gw of ctx.worldGateways().slice(0, 8)) { try { ctx.buildThumbsFor(gw, [peek('THUMB_LEVELS')[0]]); } catch (e) {} }
        const before = peek('atlasScene')().nodes.filter(n => n.depth).length;
        ctx.ATLAS_TUNE.nodeFadeFrom = 1;
        peek('paintAtlas')();
        const wide = (ctx.ATLAS_DRAWN || []).length;
        ctx.ATLAS_TUNE.nodeFadeFrom = 4000;
        peek('paintAtlas')();
        const none = (ctx.ATLAS_DRAWN || []).filter(d => d.node.depth).length;
        ctx.ATLAS_TUNE = Object.assign({}, peek('ATLAS_TUNE_DEFAULTS'));
        peek('paintAtlas')();
        if (!(wide > 1) || none !== 0)
          fail('atlas', `the tuning knob did not reach the renderer (${wide} then ${none})`);
        else console.log('  atlas: the fade threshold reaches the renderer');
      }
    }

    // Painting must not throw. It must reach the canvas.
    peek('paintAtlas')();
    const cvA = REGISTRY.get('atlasCanvas');
    if (!cvA || !cvA.width) fail('atlas', 'the scene painted nothing');
    else console.log('  atlas: the scene paints into one ' + cvA.width + 'x' + cvA.height +
                     ' canvas, redrawn rather than slid');

    // A pan requests a paint rather than painting: many moves in one frame
    // are one paint, drawn when the frame comes.
    let paints = 0;
    const realPaint = ctx.paintAtlas;
    ctx.paintAtlas = function () { paints++; return realPaint.apply(this, arguments); };
    drainRaf(); paints = 0;
    for (let i = 0; i < 5; i++) peek('atlasPanBy')(1, 0);
    const before = paints;
    drainRaf();
    if (before !== 0 || paints !== 1) fail('atlas', `five pans painted ${before} times before the frame and ${paints} after`);
    else console.log('  atlas: five pans in a frame are one paint, at the frame');
    ctx.paintAtlas = realPaint;

    // Magnified past its render, a node's native art is tiles
    // (paintAtlasTiles, 28 September 2026), and three rules keep them from
    // being the jerk the one window of native art was: with a finger down
    // no art is painted and no tile is made; a paint never paints art, the
    // frames after it make the tiles; and once made they are what a small
    // pan draws. Painting art inside the paint again fails the second;
    // making tiles with a finger down fails the first. Cademia's render is
    // made now, since on the tab one is made a slice at a time.
    ctx.mapRenderFor(0x8008, true);
    const av2 = peek('atlasView');
    const cad2 = peek('atlasScene')().nodes.find(n => n.resid === 0x8008);
    const tileTS = n => peek('atlasTileTS')(n, peek('atlasNodePpt')(n, av2));
    peek('atlasFit')();
    for (let k = 0; k < 16 && !tileTS(cad2); k++) {
      const rc = peek('atlasRect')(cad2, av2);
      peek('atlasZoomAround')(av2.Z * 2, rc.x + rc.w / 2, rc.y + rc.h / 2);
    }
    ctx.__peek('atlasMovedAt = 0');
    drainRaf();
    const TSc = tileTS(cad2);
    if (TSc) {
      let regions = 0;
      const realRegion = ctx.paintMapBaseRegion;
      ctx.paintMapBaseRegion = function () { regions++; return realRegion.apply(this, arguments); };
      const tiles = peek('atlasTiles');
      const countQueuedOnScreen = () => peek('atlasTileQueue').filter(w => !w.tile && w.d < 1e6).length;
      peek('atlasTilesClear')();
      av2.touching = true;
      peek('paintAtlas')(); drainRaf();
      const moving = regions + tiles.size;
      av2.touching = false;
      ctx.__peek('atlasMovedAt = 0');
      peek('paintAtlas')();
      const inPaint = regions, queuedCount = countQueuedOnScreen();
      drainRaf();
      const made = tiles.size, madeRegions = regions, left = countQueuedOnScreen();
      peek('atlasPanBy')(3, 2);
      peek('paintAtlas')();
      const panRegions = regions - madeRegions, queuedAfterPan = countQueuedOnScreen();
      ctx.__peek('atlasMovedAt = 0');
      drainRaf();
      ctx.paintMapBaseRegion = realRegion;
      if (moving || inPaint || !queuedCount || !made || madeRegions !== made || left || panRegions || queuedAfterPan)
        fail('atlas', `native art: ${moving} painted or made with a finger down, ${inPaint} in the paint, ` +
                      `${queuedCount} queued, ${made} tiles from ${madeRegions} paintings, ${left} left, ` +
                      `${panRegions} painted and ${queuedAfterPan} queued by a small pan`);
      else console.log(`  atlas: Cademia's native art is ${made} tiles at ${TSc} px a square, made after the paint ` +
                       'and none with a finger down, and a small pan draws from them');
      // The people on the node are worked out once for the hour.
      const folkKeys = peek('atlasFolkCache').size;
      peek('paintAtlas')();
      if (peek('atlasFolkCache').size !== folkKeys) fail('atlas', 'a repaint recomputed the schedules');
    } else console.log('  note: could not magnify Cademia past its render in a 300px panel. Native art not exercised' +
                       ` (Z ${av2.Z.toFixed(2)}, s ${cad2.s}, ppt ${peek('atlasNodePpt')(cad2, av2).toFixed(1)}, ts ${cad2.ts}, maxZ ${peek('atlasMaxZ')().toFixed(1)}, below ${(peek('DERIVED').ATLAS_BELOW || []).length})`);
    // The world itself, at the closest zoom: the art's native 32 px a square.
    {
      const root = peek('atlasScene')().root;
      const was = { x: av2.x, y: av2.y, Z: av2.Z };
      peek('atlasFit')();
      const vpw = REGISTRY.get('atlasViewport');
      const cxw = (vpw && vpw.clientWidth || 300) / 2, cyw = (vpw && vpw.clientHeight || 300) / 2;
      for (let k = 0; k < 24 && av2.Z < peek('atlasMaxZAt')(cxw, cyw) * 0.99; k++) peek('atlasZoomAround')(av2.Z * 2, cxw, cyw);
      ctx.__peek('atlasMovedAt = 0');
      drainRaf();
      const wTS = tileTS(root);
      const worldTiles = Array.from(peek('atlasTiles').values()).filter(t => t.key.startsWith(root.resid + ':'));
      if (wTS !== 32 || !worldTiles.length || worldTiles.some(t => t.TS !== 32) || countQueuedOnScreenWorld())
        fail('atlas', `the world at its closest zoom (${peek('atlasNodePpt')(root, av2).toFixed(1)} px a square) needs tiles of ${wTS} px and has ${worldTiles.length}`);
      else console.log(`  atlas: the world at its closest zoom is ${worldTiles.length} tiles of its native 32 px a square`);
      function countQueuedOnScreenWorld() { return peek('atlasTileQueue').filter(w => !w.tile && w.d < 1e6 && w.node === root).length; }
      Object.assign(av2, was);
      ctx.__peek('atlasMovedAt = 0');
      peek('paintAtlas')(); drainRaf();
    }
    // The end of the zoom. Over open ground, the world's ceiling (maxPpt,
    // 64 px a square); over a town, the town's, far past it. Until
    // 16 October 2026 the end of every zoom was the deepest town's
    // ceiling, some 1,700 px a world square, so open country zoomed on
    // into a wash
    // of magnified grass. A pinch already past the ceiling is held, never
    // pulled back. Tried against the old ceiling: a failure on the
    // first line.
    {
      const was = { x: av2.x, y: av2.y, Z: av2.Z };
      const cap = ctx.ATLAS_TUNE.maxPpt;
      const vpz = REGISTRY.get('atlasViewport');
      const W = (vpz && vpz.clientWidth) || 300, H = (vpz && vpz.clientHeight) || 300;
      const climb = (x, y) => { for (let k = 0; k < 40; k++) peek('atlasZoomAround')(av2.Z * 2, x, y); return av2.Z; };
      // A point of the fitted view outside every town's map.
      peek('atlasFit')();
      let open = null;
      for (let y = H * 0.3; y < H * 0.7 && !open; y += 7) for (let x = W * 0.3; x < W * 0.7; x += 7)
        if (peek('atlasMaxZAt')(x, y) === cap) { open = { x, y }; break; }
      const openZ = open ? climb(open.x, open.y) : NaN;
      // The middle of Cademia, from the fitted view.
      peek('atlasFit')();
      const r = peek('atlasRect')(cad2, av2);
      const townZ = climb(r.x + r.w / 2, r.y + r.h / 2);
      // Inside the town, past the open ground's ceiling, a pinch centered just
      // outside the town's map does not zoom further in, nor back to 64.
      const r2 = peek('atlasRect')(cad2, av2);
      const offX = r2.x - 4, offY = r2.y - 4;
      const held = av2.Z;
      if (peek('atlasMaxZAt')(offX, offY) === cap) peek('atlasZoomAround')(av2.Z * 1.5, offX, offY);
      const heldZ = peek('atlasMaxZAt')(offX, offY) === cap ? av2.Z : NaN;
      if (!open || Math.abs(openZ - cap) > 1e-6 || !(townZ > cap * 4) || heldZ !== held)
        fail('atlas', `zoom ceiling: open ground stopped at ${openZ}, Cademia at ${townZ}, a pinch off the town past its ceiling ${held} -> ${heldZ} (want ${cap}, past ${cap * 4}, unchanged)`);
      else console.log(`  atlas: the end of the zoom is ${cap} px a square over open ground and ${townZ.toFixed(0)} over Cademia, held off the town`);
      // Past the world's art the world is not drawn, and the town is drawn
      // with its margin and the game's border on all sides, not the world's
      // one square for it blown up (the maintainer, 16 October 2026, the
      // red at
      // 133 px a square). Then a drag that leaves the town backs out to the
      // ceiling there. Tried: with the world drawn at any zoom the first
      // half fails, and with no back-out the second.
      peek('mapRenderFor')(cad2.resid, true);
      av2.Z = cap * 2; { const rr = peek('atlasRect')(cad2, av2); av2.x += W / 2 - (rr.x + rr.w / 2); av2.y += H / 2 - (rr.y + rr.h / 2); }
      peek('paintAtlas')(); drainRaf();
      const drawnNow = (ctx.ATLAS_DRAWN || []).map(d => d.node);
      const worldDrawn = drawnNow.some(n => !n.depth);
      // Through a hole the world is drawn at any zoom: the fall into a
      // cave goes into the mouth's sprite (the maintainer, 17 October 2026:
      // it turned gray too early). Tried: without the flag this fails.
      ctx._atlasHole = true; peek('paintAtlas')(); drainRaf();
      const worldInHole = (ctx.ATLAS_DRAWN || []).some(d => !d.node.depth);
      ctx._atlasHole = false; peek('paintAtlas')(); drainRaf();
      if (!worldInHole) fail('atlas', 'through a hole at twice the ceiling the world was not drawn');
      else console.log(`  atlas: through a hole the world is drawn at ${cap * 2} px a square`);
      const rC = peek('atlasRect')(cad2, av2);
      const borderOn = peek('atlasBorderAlpha')(cad2, rC, peek('atlasNodePpt')(cad2, av2), 1);
      peek('atlasPanBy')(-rC.w * 2, 0);
      ctx.ATLAS_NO_ANIM = true; peek('atlasSettleZoom')(); ctx.ATLAS_NO_ANIM = false;
      const backZ = av2.Z;
      if (worldDrawn || !(borderOn > 0.9) || Math.abs(backZ - cap) > 1e-6)
        fail('atlas', `past the world's art the world drawn is ${worldDrawn}, Cademia's border at ${borderOn}, a drag off the town left the zoom at ${backZ} (want false, 1, ${cap})`);
      else console.log(`  atlas: past ${cap} px a square the world is not drawn and Cademia's border is, and a drag off the town backs out to ${cap}`);
      // The circle hint waits for a circle on the screen (none at the whole
      // island's zoom), and a tap into a town makes its render on the way
      // in; the largest place's render is kept whatever else is rendered
      // (the maintainer, 17 October 2026, Cademia blurred after a tap).
      // Tried: with the hint shown from the first paint the first part
      // fails; with atlasRenderTick holding off for the fly-in the second;
      // and with zoneCachePut evicting Cademia the third.
      {
        ctx.__peek('_atlasEnterShown = false');
        peek('atlasFit')(); peek('paintAtlas')(); drainRaf();
        const atFit = peek('_atlasEnterShown');
        const rC2 = peek('atlasRect')(cad2, av2);
        av2.Z *= 3; { const r3 = peek('atlasRect')(cad2, av2); av2.x += W / 2 - (r3.x + r3.w / 2); av2.y += H / 2 - (r3.y + r3.h / 2); }
        peek('paintAtlas')(); drainRaf();
        const nearer = peek('_atlasEnterShown');
        void rC2;
        // The render during a fly-in.
        const cache = peek('zoneMapCache');
        cache.delete(cad2.resid); ctx.ATLAS_RENDER_JOB = null;
        ctx._atlasAnimating = true; ctx._atlasFlyTo = cad2.resid;
        peek('atlasRenderStep')(cad2.resid);
        for (let i = 0; i < 4000 && !cache.has(cad2.resid); i++) peek('atlasRenderTick')();
        const madeInFlight = cache.has(cad2.resid);
        ctx._atlasAnimating = false; ctx._atlasFlyTo = null; ctx.ATLAS_RENDER_JOB = null; drainRaf();
        // Kept against five other places rendered after it.
        const others = peek('atlasScene')().nodes.filter(n => n.depth && n.resid !== cad2.resid).slice(0, 5);
        for (const n of others) peek('mapRenderFor')(n.resid, true);
        const kept = cache.has(cad2.resid) && cache.has(peek('WORLD_MAP_RESID'));
        peek('atlasFit')(); peek('paintAtlas')(); drainRaf();
        if (atFit || !nearer) fail('atlas', `the circle hint is ${atFit} at the whole island and ${nearer} with circles on screen (false and true expected)`);
        else if (!madeInFlight) fail('atlas', 'a fly-in to Cademia did not make its render on the way');
        else if (!kept) fail('atlas', 'rendering five other places evicted Cademia\'s render or the world\'s');
        else console.log('  atlas: the circle hint waits for a circle on the screen. A fly-in makes the town\'s render on the way, and Cademia\'s is kept');
      }
      // On a screen taller than the island, the circle hint is shown from
      // the start in the sea below the land (the maintainer, 17 October
      // 2026); on one the island fills, it stays hidden. Tried: with an
      // immediate return in atlasEnterHintAtFit the first part fails,
      // and without its room test the second.
      {
        const vpH = REGISTRY.get('atlasViewport'), hint = REGISTRY.get('atlasEnterHint');
        const atFit = (h) => {
          Object.defineProperty(vpH, 'clientWidth', { value: 308, configurable: true });
          Object.defineProperty(vpH, 'clientHeight', { value: h, configurable: true });
          ctx.__peek('_atlasEnterShown = false'); hint.classList.remove('shown', 'inGap'); hint.style.top = '';
          peek('atlasFit')(); peek('atlasEnterHintAtFit')();
          const lb = peek('atlasLandBounds')(), land = av2.y + lb.y1 * av2.Z;
          const out = { shown: hint.classList.contains('shown'), top: parseFloat(hint.style.top), land };
          delete vpH.clientWidth; delete vpH.clientHeight;
          return out;
        };
        const tall = atFit(640), square = atFit(308);
        peek('atlasEnterHintHide')(); hint.classList.remove('inGap'); hint.style.top = ''; hint.style.bottom = '';
        if (!tall.shown || !(tall.top > tall.land && tall.top < 640) || square.shown)
          fail('atlas', `the wrong circle hint at the start. On a 308 by 640 map it is ${tall.shown} at ${tall.top} (land ends at ${tall.land}). On a 308 by 308 map it is ${square.shown} (true below the land and false expected)`);
        else console.log(`  atlas: on a 308 by 640 map the circle hint opens at ${tall.top} px, below the land's ${Math.round(tall.land)}. On a square map it waits`);
      }
      Object.assign(av2, was);
      ctx.__peek('atlasMovedAt = 0');
      peek('paintAtlas')(); drainRaf();
    }

    // The card over a square: who, what, and -- only when asked -- the ground.
    const ode = peek('atlasScene')().nodes.find(n => n.resid === 0x8002) || cad2;
    const eO = peek('mapRenderFor')(ode.resid, true);
    const folk = peek('atlasFolk')(ode);
    const someone = folk[0];
    const cardP = someone && ctx.squareCard(ode.resid & 0xFF, eO, Math.round(someone.x), Math.round(someone.y), ode.name, false);
    if (!cardP || !cardP.html.includes(ctx.svEsc(someone.name))) fail('square card', 'a square with somebody on it did not show their name');
    else if (!ctx.characterFace(someone.index)) fail('square card', someone.name + ' has no face to show');
    let bare = null;
    for (let y = 0; y < ode.h && !bare; y++) for (let x = 0; x < ode.w; x++) {
      if (folk.some(c => Math.round(c.x) === x && Math.round(c.y) === y)) continue;
      if ((eO.result.props || []).some(p => p.cells.some(c => c[0] === x && c[1] === y))) continue;
      bare = { x, y }; break;
    }
    if (bare) {
      const quiet = ctx.squareCard(ode.resid & 0xFF, eO, bare.x, bare.y, ode.name, false);
      const touchCard = ctx.squareCard(ode.resid & 0xFF, eO, bare.x, bare.y, ode.name, true);
      if (quiet) fail('square card', 'a passing pointer got a card over bare ground');
      else if (!touchCard || !/hvWhat/.test(touchCard.html)) fail('square card', 'a held finger got no ground');
      else console.log('  square card: names ' + someone.name + '. Quiet over bare ground. A held finger shows the ground');
    }
    const propSq = (eO.result.props || []).find(p => p.cells.length && !folk.some(c => Math.round(c.x) === p.cells[0][0] && Math.round(c.y) === p.cells[0][1]));
    if (propSq) {
      const cardQ = ctx.squareCard(ode.resid & 0xFF, eO, propSq.cells[0][0], propSq.cells[0][1], ode.name, false);
      if (!cardQ || !/hvName/.test(cardQ.html)) fail('square card', 'a square with a prop on it got no card');
    }

    // Full screen, in a browser with no element full screen: the panel is
    // pinned over the page, with the way out on the button.
    ctx.atlasToggleFull();
    const fullOn = ctx.document.body.classList.contains('atlasFull') && /Full screen off/.test(REGISTRY.get('atlasFullBtn').textContent);
    ctx.atlasToggleFull();
    const fullOff = !ctx.document.body.classList.contains('atlasFull') && !/off/.test(REGISTRY.get('atlasFullBtn').textContent);
    if (!fullOn || !fullOff) fail('atlas', 'full screen did not pin and unpin the panel');
    else console.log('  atlas: full screen pins the panel where the browser offers no better, and unpins');
    // The gate before a download: shown until answered, and the answer is
    // what the caller receives.
    {
      const pr = ctx.landingGate();
      const shown = REGISTRY.get('landingGate').style.display === 'flex';
      ctx.landingGateAnswer('own');
      const ans = await pr;
      const hidden = REGISTRY.get('landingGate').style.display === 'none';
      if (!shown || !hidden || ans !== 'own') fail('gate', 'the landing gate did not show, hide, or answer. Found ' + JSON.stringify([shown, hidden, ans]));
      else console.log('  gate: stands before the download, and answers with the button pressed');
      // The gate explains why it is the whole installer and not the one file in
      // use here: Ambrosia's license allows the work to be passed on only
      // complete and unmodified (NOTICE quotes it). Read off the markup, since
      // the stub does not populate innerHTML from the page source.
      const gateSrc = html.slice(html.indexOf('id="landingGate"'), html.indexOf('id="atlasPanel"'));
      if (!/downloads its installer from archive\.org/.test(gateSrc) || !/28&nbsp;MB/.test(gateSrc) || !/read directly from the supplied file/.test(gateSrc)) fail('gate', 'the gate no longer shows what is downloaded and what is read');
      else console.log('  gate: shows what is downloaded, how big it is, and what is read from the file');
    }
    // The names are the game's: the mouth into Land King Hall reads so,
    // not the editor's "LKH"; and two "Ruins" are distinguished by the
    // editor's name after the game's.
    {
      const sc2 = peek('surfaceScene')();
      const wm = peek('atlasMouths')(sc2.root);
      const lkh = wm.find(m => m.dest.resid === 0x8003);
      const names = sc2.nodes.map(n => n.name).concat(wm.map(m => m.name));
      if (!lkh || lkh.name !== 'Land King Hall' || names.some(n => /\bLKH\b/.test(n))) fail('atlas', 'the world still reads LKH. Found ' + (lkh && lkh.name));
      // (This section runs without the fork -- the deep-link check above
      // re-opened the data fork alone -- so the editor's name is only
      // expected when the fork is there.)
      else if (!sc2.nodes.some(n => n.name === (peek('window.CYTHERA_RSRC') ? 'Headwater Ruins' : 'Ruins')) || names.some(n => / · /.test(n))) fail('atlas', 'a shared name is doubled up, or the editor’s does not stand in for it. Found ' + names.join(', '));
      else {
        // Through the arch into the hall, then zoomed onto the hole at
        // (50,5) at 24 px a square -- nowhere near the last notch of the
        // zoom -- goes down into the Underground. Full screen's overlay
        // names where you are.
        ctx.ATLAS_TUNE.animMs = 0;                 // the stub has no frames to animate in
        const vp2 = REGISTRY.get('atlasViewport');
        const vw = vp2.clientWidth || 300, vh = vp2.clientHeight || 300;
        const av = peek('atlasView');
        // A zoom onto the hole into the hall goes nowhere by itself
        av.Z = 40; av.x = vw / 2 - 163.5 * 40; av.y = vh / 2 - 20.5 * 40; ctx.paintAtlas();
        peek('atlasGesture').active = true; peek('atlasGesture').z0 = 20; ctx.atlasGestureEnd();
        const stayedUp = !peek('atlasBelowTop')();
        // A tap on its ring falls in from that view and lands at half the zoom
        const q = (peek('ATLAS_MOUTHS') || []).find(q => q.m.dest.resid === 0x8003);
        if (q) ctx.atlasTakeMouth(q.m, q.node);
        const inHall = peek('atlasBelowTop')();
        const arrivedZ = av.Z;
        // In the hall the arch to the world is a blue ring; the hole down is gold
        av.Z = 24; av.x = vw / 2 - 50.5 * 24; av.y = vh / 2 - 5.5 * 24; ctx.paintAtlas();
        const hallRoot = peek('atlasScene')().root;
        const rings = peek('atlasMouths')(hallRoot).map(m => ({ m, node: hallRoot }));   // the arch is off screen at this view
        const hole = rings.find(q => q.m.dest.resid === 0x8009), arch = rings.find(q => q.m.dest.resid === 0x8001);
        if (hole) ctx.atlasTakeMouth(hole.m, hole.node);
        const top = peek('atlasBelowTop')();
        // and a tap on a blue ring rises to the map it names
        ctx.paintAtlas();
        const ugRoot = peek('atlasScene')().root;
        const upRing = peek('atlasMouths')(ugRoot).filter(m => m.up && m.dest.resid === 0x8003).map(m => ({ m, node: ugRoot }))[0];
        let rose = null;
        if (upRing) { ctx.atlasTakeMouth(upRing.m, upRing.node); rose = peek('atlasBelowTop')(); }
        if (!stayedUp) fail('atlas', 'a zoom onto the hole went through it by itself');
        else if (!q || !inHall || inHall.resid !== 0x8003) fail('atlas', 'tapping the ring into the hall did not go in. Found ' + (inHall && inHall.resid.toString(16)));
        else if (Math.abs(arrivedZ - 20) > 0.5) fail('atlas', 'did not land at half of its zoom on the way in. Found ' + arrivedZ);
        else if (!hole || !arch || !arch.m.up || hole.m.up) fail('atlas', 'the hall’s rings are not one gold down and one blue up. Found ' + JSON.stringify(rings.map(r => [r.m.name, !!r.m.up])));
        else if (!top || top.resid !== 0x8009) fail('atlas', 'tapping the hole did not go down. Found ' + (top && top.resid.toString(16)));
        else if (!upRing || !rose || rose.resid !== 0x8003) fail('atlas', 'tapping the blue ring did not rise to the hall. Found ' + (rose && rose.resid.toString(16)));
        // back down for the overlay check
        if (hole && rose && rose.resid === 0x8003) { const r2 = peek('atlasScene')().root; const h2 = peek('atlasMouths')(r2).find(m => m.dest.resid === 0x8009); if (h2) ctx.atlasTakeMouth(h2, r2); }
        const top2 = peek('atlasBelowTop')();
        if (!top2 || top2.resid !== 0x8009) fail('atlas', 'the hole did not open again on a second tap');
        ctx.atlasToggleFull();
        const where = REGISTRY.get('atlasFullWhere').textContent;
        ctx.atlasToggleFull();
        if (!top || top.resid !== 0x8009) fail('atlas', 'zooming onto the hole in Land King Hall did not go down. Found the place ' + (top && top.resid.toString(16)) + ', mouths ' + holes.join(' '));
        else if (where !== 'Underground') fail('atlas', 'the full-screen overlay does not say where you are. Found ' + JSON.stringify(where));
        else console.log('  atlas: the world reads Land King Hall, not LKH. A zoom goes nowhere, a tap on a gold ring falls in at half the zoom, a tap on a blue ring rises. Full screen shows the place');
        // Below ground, a zoom out that begins at the floor and goes on out
        // rises one level, to the hall; one that begins above the floor
        // stops at it (the maintainer, 17 October 2026). Tried: with the
        // rise taken out of atlasGestureEnd the first half fails, and
        // without the floor test the second.
        {
          const g = peek('atlasGesture'), cxr = vw / 2, cyr = vh / 2;
          peek('atlasFit')();
          const floorZ = av.Z * 0.6;
          ctx.atlasGestureBegin(); peek('atlasZoomAround')(av.Z * 0.7, cxr, cyr); peek('atlasZoomAround')(av.Z * 0.3, cxr, cyr); ctx.atlasGestureEnd();
          const stayed = peek('atlasBelowTop')();
          const atFloor = Math.abs(av.Z - floorZ) < floorZ * 0.01;
          ctx.atlasGestureBegin(); peek('atlasZoomAround')(av.Z * 0.8, cxr, cyr); ctx.atlasGestureEnd();
          const after = peek('atlasBelowTop')();
          if (!stayed || stayed.resid !== 0x8009 || !atFloor) fail('atlas', `a zoom out from above the floor below ground left the level or missed the floor. Found ${stayed && stayed.resid.toString(16)}, Z ${av.Z} against ${floorZ}`);
          else if (!after || after.resid !== 0x8003) fail('atlas', 'a zoom out past the floor below ground did not rise to the hall. Found ' + (after ? after.resid.toString(16) : 'the surface'));
          else console.log('  atlas: below ground a zoom out stops at the floor, and one more rises to the map above');
          void g;
        }
        while (peek('atlasBelowTop')()) ctx.atlasAscend();
        ctx.atlasFitAndPaint();
        // The view's middle stays over the island however far it is dragged,
        // and a finger held down moves the pick from square to square
        // without clearing it on the square it starts on.
        {
          const land = peek('atlasLandBounds')();
          peek('atlasPanBy')(1e6, -1e6);
          const mx = (vw / 2 - av.x) / av.Z, my = (vh / 2 - av.y) / av.Z;
          const inside = land && mx >= land.x0 - 1e-6 && mx <= land.x1 + 1e-6 && my >= land.y0 - 1e-6 && my <= land.y1 + 1e-6;
          ctx.atlasFitAndPaint();
          av.Z = 600; av.x = vw / 2 - 172 * 600; av.y = vh / 2 - 97 * 600; ctx.paintAtlas();
          ctx.ATLAS_SEL = null;
          peek('atlasPickUnder')(vw / 2, vh / 2); const s1 = ctx.ATLAS_SEL && { ...ctx.ATLAS_SEL };
          peek('atlasPickUnder')(vw / 2 + 2, vh / 2); const s2 = ctx.ATLAS_SEL && { ...ctx.ATLAS_SEL };
          peek('atlasPickUnder')(vw / 2 + 60, vh / 2); const s3 = ctx.ATLAS_SEL && { ...ctx.ATLAS_SEL };
          ctx.ATLAS_SEL = null; ctx.atlasFitAndPaint();
          if (!inside) fail('atlas', `a drag took the view's middle off the island. Found ${mx.toFixed(1)}, ${my.toFixed(1)} against ${JSON.stringify(land)}`);
          else if (!s1 || !s2 || s2.tx !== s1.tx || s2.ty !== s1.ty || !s3 || (s3.tx === s1.tx && s3.ty === s1.ty))
            fail('atlas', 'a held finger did not move the pick. Found ' + JSON.stringify([s1, s2, s3]));
          else console.log('  atlas: a drag stops with the view over the island, and a held finger moves the pick');
        }
      }
    }
    drainRaf();
  }
} catch (e) { fail('atlas', e); }

