// The tile flag bits that pick TViewer::Render's sprite pass, for every
// seat's tiles and every seated frame (column 3) of a figure.
//   node utilities/seat_flags.mjs <Cythera Data data fork>
// Render draws a prop in pass 0 when its tile's flag word (0xF002) has
// 0x100000, in pass 1 when it has 0x200 and neither 0x100000 nor 0x10, in
// pass 3 when it has none of the three, and again in pass 5, after the
// missiles, when it has 0x10. Within a pass the visible prop list goes from
// its end to its start.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { makeSandbox } from './dom_stub.mjs';
import { pageSource } from './page_scripts.mjs';
const { sandbox } = makeSandbox();
sandbox.Buffer = Buffer;
const ctx = vm.createContext(sandbox);
new vm.Script(pageSource('index.html')).runInContext(ctx);
sandbox.__a = new Uint8Array(readFileSync(process.argv[2]));
vm.runInContext('parseArchiveBytes(__a, {name:"Cythera Data"})', ctx);
console.log(vm.runInContext(`(() => {
  const tiles = getPropTileList(), attrs = getTileAttributes(ARCHIVE);
  const pass = f => (f & 0x100000) ? 0 : (f & 0x10) ? 5 : (f & 0x200) ? 1 : 3;
  const o = [], tally = {};
  for (let pt = 0; pt < tiles.length; pt++) {
    const nm = propTypeName(pt) || '';
    const b = tiles[pt];
    if (b === undefined) continue;
    if (/chair|throne|bench|stool|seat/i.test(nm)) {
      const fs = [0, 1, 2, 3].map(a => attrs[(b + a) & 0x1FFF] >>> 0);
      o.push('seat ' + pt + ' ' + nm + ': ' + fs.map(f => '0x' + f.toString(16) + ' pass ' + pass(f)).join(', '));
    }
    const f11 = attrs[(b + 11) & 0x1FFF] >>> 0, f3 = attrs[(b + 3) & 0x1FFF] >>> 0;
    const k = 'pass ' + pass(f3) + '/' + pass(attrs[(b + 7) & 0x1FFF]) + '/' + pass(f11) + '/' + pass(attrs[(b + 15) & 0x1FFF]);
    if (pt === 0x22) o.push('king (0x22) seated frames 3,7,11,15: ' + [3, 7, 11, 15].map(a => '0x' + (attrs[(b + a) & 0x1FFF] >>> 0).toString(16)).join(' '));
    (tally[k] = tally[k] || []).push(pt);
  }
  o.push('every prop type, frames 3/7/11/15 by pass:');
  for (const k of Object.keys(tally)) o.push('  ' + k + ': ' + tally[k].length + ' types, e.g. ' + tally[k].slice(0, 6).map(p => p + ' ' + (propTypeName(p) || '')).join('; '));
  return o.join('\\n');
})()`, ctx));
