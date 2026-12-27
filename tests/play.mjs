// node play.mjs ARCHIVE.html STEP...  steps: wait:SECONDS  click:X,Y  key:NAME  hold:NAME,MS  shot:NAME
import {launch, file, watch, out} from './lib.mjs';
const [name, ...steps] = process.argv.slice(2), b = await launch(), p = await b.newPage({viewport: {width: 1366, height: 850}}), s = watch(p);
await p.goto(file(name));
for (const x of steps) { const [k, v] = x.split(':'); if (k == 'wait') await p.waitForTimeout(v * 1000); if (k == 'click') await p.mouse.click(...v.split(',').map(Number)); if (k == 'key') await p.keyboard.press(v); if (k == 'hold') { const [n, ms] = v.split(','); await p.keyboard.down(n); await p.waitForTimeout(+ms); await p.keyboard.up(n); } if (k == 'shot') await p.screenshot({path: out + v + '.png'}); }
console.log('page errors:', [...new Set(s.errors)].slice(0, 10)); console.log('blocked:', [...new Set(s.net)].slice(0, 15)); console.log('runtime log:', await p.evaluate('[...new Set(window.__GA?.log||[])].slice(0,40)')); await b.close();
