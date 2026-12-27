// node probe.mjs ARCHIVE.html [seconds] [js]: opens an archive and tells what happened. PNG next to it.
import {launch, file, watch, out} from './lib.mjs';
const [name, secs = 3, js] = process.argv.slice(2), b = await launch(), p = await b.newPage({viewport: {width: 1366, height: 850}}), s = watch(p);
await p.goto(name.startsWith('/') ? 'file://' + encodeURI(name) : file(name)); await p.waitForTimeout(secs * 1000);
console.log({title: await p.title(), net: s.net.slice(0, 20), errors: [...new Set(s.errors)].slice(0, 20), log: [...new Set(s.log)].slice(0, 40)});
console.log('runtime log:', await p.evaluate('[...new Set(window.__GA?.log||[])].slice(0,60)'));
if (js) console.log(await p.evaluate(js));
await p.screenshot({path: out + name.split('/').pop() + '.png'}); await b.close();
