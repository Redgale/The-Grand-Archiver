// Files as raw bytes in the page: each byte comes back, whatever encoding a server claims.
import fs from 'fs'; import http from 'http'; import os from 'os'; import {firefox} from 'playwright-core'; import {serve} from './site.mjs'; import {archive, launch, file, watch, out} from './lib.mjs';
let bad = 0; const ok = (n, v) => { if (v !== true) bad++; console.log(v === true ? 'ok  ' : 'FAIL', n, v === true ? '' : JSON.stringify(v)); };
const all = Buffer.alloc(256 * 256); for (let i = 0; i < all.length; i++) all[i] = i % 256 ^ (i >> 8) * 7; // never compresses to less
const noise = Buffer.from(all); for (let i = 0, x = 1; i < noise.length; i++) { x = Math.imul(x, 1103515245) + 12345 >>> 0; noise[i] = x >>> 16; }
const s = await serve(0, 0, {'/b/': ['text/html;charset=utf-8', `<!doctype html><meta charset=utf-8><title>Ünïcode “quotes” 日本 🎮</title><link rel=stylesheet href=s.css><body><p id=w>naïve 日本 🎮</p><a id=l href="?q=é日">x</a><script src=s.js></script><script>(async()=>{const sum=async u=>{const b=new Uint8Array(await (await fetch(u)).arrayBuffer());let h=0;for(const c of b)h=Math.imul(h,31)+c|0;return b.length+':'+h};window.R={a:await sum('a.bin'),n:await sum('n.bin'),word:window.word,css:getComputedStyle(document.body,'::before').content,set:document.characterSet,href:document.getElementById('l').href,title:document.title}})().catch(e=>window.R={error:''+e})</script>`],
  '/b/s.js': ['text/javascript', 'window.word = "é日🎮";'], '/b/s.css': ['text/css', 'body::before{content:"é日"}'], '/b/a.bin': ['application/octet-stream', all], '/b/n.bin': ['application/octet-stream', noise]});
const b = await launch(), u = `http://localhost:${s.port}/b/`, look = async (b, a) => { const p = await b.newPage(), w = watch(p); await p.goto(a); await p.waitForFunction('window.R', null, {timeout: 8000}).catch(() => 0); const r = await p.evaluate('window.R'); if (!r) console.log(w.errors, w.log, await p.textContent('body').then(t => t.slice(0, 200))); r && (r.text = await p.textContent('#w')); await p.close(); return JSON.stringify(r); };
const want = await look(b, u); console.log(want);
await archive(u, 'bytes.html', '--wait', '5'); await archive(u, 'bytes64.html', '--wait', '5', '--base64');
ok('from a file', await look(b, file('bytes.html')) == want || await look(b, file('bytes.html')));
ok('base64', await look(b, file('bytes64.html')) == want);
const sizes = ['bytes.html', 'bytes64.html'].map(f => fs.statSync(out + f).size); ok('smaller than base64', sizes[0] < sizes[1] - 15000 || sizes);
for (const type of ['text/html; charset=utf-8', 'text/html']) { const h = http.createServer((q, r) => { r.setHeader('content-type', type); r.end(fs.readFileSync(out + 'bytes.html')); }).listen(0); await new Promise(f => h.on('listening', f)); const a = `http://localhost:${h.address().port}/x.html`; ok('served as ' + type, await look(b, a) == want || await look(b, a)); h.close(); }
const dir = (process.env.PLAYWRIGHT_BROWSERS_PATH || os.homedir() + '/.cache/ms-playwright') + '/', ff = fs.readdirSync(dir).filter(d => d.startsWith('firefox-')).sort().pop();
if (ff) { const f = await firefox.launch({executablePath: dir + ff + '/firefox/firefox'}); ok('Firefox', await look(f, file('bytes.html')) == want || await look(f, file('bytes.html'))); await f.close(); }
await b.close(); s.close(); console.log(bad ? bad + ' PROBLEMS' : 'bytes all right'); process.exit(bad ? 1 : 0);
