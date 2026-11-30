// The dialogue scripts (0x18xx) with no topics from the extractor, which the
// viewer shows as flat strings, one line each.
//   node utilities/conv_probe.mjs <Cythera Data data fork>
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
  const o = [];
  for (let n = 1; n < 0x100; n++) {
    const r = 0x1800 | n;
    let raw; try { raw = getResourceBytes(ARCHIVE, r); } catch (e) { continue; }
    if (!raw) continue;
    const d = smartDecrypt(raw, r).data;
    let c = null, err = '';
    try { c = dvmConversation(d, r); } catch (e) { err = String(e.stack || e); }
    if (c && c.entries.length) {
      // The strings in no topic and not in the preamble.
      const got = new Set();
      const walk = e => { for (const t of e.text) got.add(t.off); e.sub.forEach(walk); };
      c.entries.forEach(walk); walk(c.preamble);
      const all = dvmStringObjects(ARCHIVE, d, r).filter(e => /[A-Za-z]{2}/.test(e.str));
      const miss = all.filter(e => ![...got].some(g => Math.abs(g - e.offset) <= 1));
      if (miss.length) o.push(r.toString(16) + ' partial: ' + miss.length + ' of ' + all.length + ' strings outside a topic, first ' + JSON.stringify(miss[0].str.slice(0, 50)));
      continue;
    }
    const s = dvmStringObjects(ARCHIVE, d, r).filter(e => /[A-Za-z]{2}/.test(e.str));
    const objs = dvmExtents(d, r);
    const kinds = objs.map(([st, en, k]) => {
      let ops = null, bad = '';
      if (k === 'function') { try { ops = dvmDisassemble(d.subarray(st, en), 3).ops; } catch (e) { bad = '!' + String(e.message || e).slice(0, 40); } }
      const cr = ops ? ops.filter(x => x[2] === 'conversation_response').length : 0;
      return k[0] + '@' + st.toString(16) + '-' + en.toString(16) + (ops ? '(' + ops.length + ' ops, ' + cr + ' cr)' : '') + bad;
    }).join(' ');
    let hits = 0; for (let i = 0; i < d.length; i++) if (d[i] === 0x2d) hits++;
    o.push(r.toString(16) + ' len=' + d.length + ' ' + kinds + '\\n   ');
    o.push(r.toString(16) + ' ' + (c ? 'empty' : 'null') + ' strings=' + s.length + ' ' +
      (s[0] ? JSON.stringify(s[0].str.slice(0, 70)) : '') + (err ? '\\n   ' + err.split('\\n').slice(0, 3).join(' | ') : ''));
  }
  return o.join('\\n');
})()`, ctx));
