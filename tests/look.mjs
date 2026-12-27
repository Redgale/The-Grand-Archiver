// look.mjs FILE.html...  opens archives with the network cut and says what is there; pictures go to tests/out.
import path from 'path'; import {pathToFileURL} from 'url'; import {launch, out, watch} from './lib.mjs';
const b = await launch();
for (const f of process.argv.slice(2)) {
  const c = await b.newContext({viewport: {width: 1200, height: 800}, offline: true}), p = await c.newPage(), w = watch(p), net = []; p.on('request', r => { if (/^(https?|wss?):/.test(r.url())) net.push(r.url()); });
  const t = Date.now(); await p.goto(pathToFileURL(path.resolve(f)).href); await p.waitForTimeout(5000); const n = path.basename(f, '.html');
  await p.screenshot({path: out + 'look-' + n + '.png'});
  const r = await p.evaluate(() => { const i = [...document.images].filter(x => x.getBoundingClientRect().width > 1 && x.loading != 'lazy' || x.complete && x.currentSrc); return {title: document.title, text: document.body.innerText.length, images: i.length, broken: i.filter(x => x.complete && !x.naturalWidth).map(x => x.getAttribute('src')?.slice(0, 90)).slice(0, 4), css: document.styleSheets.length, height: document.documentElement.scrollHeight}; });
  console.log(n, JSON.stringify(r), 'network:', net.length, net.slice(0, 2), 'errors:', w.errors.slice(0, 4).map(x => String(x).slice(0, 160))); await c.close();
}
await b.close();
