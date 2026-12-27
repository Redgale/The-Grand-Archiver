// node index.mjs ARCHIVE.html [regex]: lists what an archive holds.
import fs from 'fs'; import {out} from './lib.mjs';
const h = fs.readFileSync(out + process.argv[2], 'latin1'), i = h.indexOf('id="ga-index">') + 14, x = JSON.parse(Buffer.from(h.slice(i, h.indexOf('</script>', i)), 'latin1').toString()), re = new RegExp(process.argv[3] || '');
for (const r of x.res) if (re.test(r.u)) console.log(r.m || 'GET', r.s || 200, r.t || '', r.d || '', Math.abs(x.sizes[r.b] ?? 0), r.u.slice(0, 200), r.r ? '-> ' + r.r : ''); console.log({pages: x.pages, isolated: x.isolated, files: x.sizes.length});
