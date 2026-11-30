// A script's functions as the disassembler reads them, one op a line.
//   node utilities/conv_list.mjs <data fork> <resid in hex>
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { makeSandbox } from './dom_stub.mjs';
import { pageSource } from './page_scripts.mjs';
const { sandbox } = makeSandbox();
sandbox.Buffer = Buffer;
const ctx = vm.createContext(sandbox);
new vm.Script(pageSource('index.html')).runInContext(ctx);
sandbox.__a = new Uint8Array(readFileSync(process.argv[2]));
sandbox.__r = parseInt(process.argv[3], 16);
// With a range in hex (from to), the bytes there instead of the listing.
sandbox.__from = process.argv[4] ? parseInt(process.argv[4], 16) : 0;
sandbox.__to = process.argv[5] ? parseInt(process.argv[5], 16) : 0;
vm.runInContext('parseArchiveBytes(__a, {name:"Cythera Data"})', ctx);
console.log(vm.runInContext(`(() => {
  const d = smartDecrypt(getResourceBytes(ARCHIVE, __r), __r).data;
  const o = [];
  if (__from) {
    for (let a = __from; a < __to; a += 16)
      o.push(a.toString(16).padStart(4, '0') + '  ' + [...d.subarray(a, Math.min(a + 16, __to))].map(x => x.toString(16).padStart(2, '0')).join(' ') +
        '  ' + [...d.subarray(a, Math.min(a + 16, __to))].map(x => x >= 32 && x < 127 ? String.fromCharCode(x) : '.').join(''));
    return o.join('\\n');
  }
  for (const [st, en, k] of dvmExtents(d, __r)) {
    o.push('== ' + k + ' ' + st.toString(16) + '-' + en.toString(16));
    if (k !== 'function') continue;
    for (const op of dvmDisassemble(d.subarray(st, en), 3).ops)
      o.push((st + op[0]).toString(16).padStart(4, '0') + '  ' + op[2] + ' ' + (op[3] || ''));
  }
  return o.join('\\n');
})()`, ctx));
