// Programs with real pthreads, recorded from an isolated site and run from a file, where there is no SharedArrayBuffer.
import fs from 'fs'; import {serve} from './site.mjs'; import {archive, launch, file, watch} from './lib.mjs';
const dir = new URL('./threads/', import.meta.url), read = n => fs.readFileSync(new URL(n, dir)), extra = {};
const want = {simple: 'sum=3000', proxy: 'sum=820 jobs=40 ball=100', proxyO0: 'sum=820 jobs=40 ball=100'};
const only = process.argv[2];
for (const n in want) { extra[`/${n}.html`] = ['text/html', `<!doctype html><title>${n}</title><body><script>window.OUT=[];var Module={print:t=>OUT.push(t),printErr:t=>OUT.push('E '+t)};window.ENV=typeof SharedArrayBuffer+self.crossOriginIsolated</script><script src="${n}.js"></script>`]; extra[`/${n}.js`] = ['text/javascript', read(n + '.js')]; extra[`/${n}.wasm`] = ['application/wasm', read(n + '.wasm')]; }
extra['/raw.html'] = ['text/html', `<!doctype html><title>raw</title><script>const w = new Worker('raw.js'), s = new SharedArrayBuffer(16), a = new Int32Array(s); w.onmessage = e => { if (e.data == 'ready') { w.postMessage({a, n: 5}); } else window.RESULT = [e.data, a[0], a[1], s instanceof SharedArrayBuffer].join(); }; w.onerror = e => window.RESULT = 'error ' + e.message;</script>`];
extra['/raw.js'] = ['text/javascript', `const top_ = 1; onmessage = ({data: {a, n}}) => { Atomics.add(a, 0, n); a[1] = 7; Atomics.notify(a, 0); postMessage([typeof window, typeof document, a.buffer instanceof SharedArrayBuffer, self.name, typeof WorkerGlobalScope].join('|')); }; postMessage('ready');`];
want.raw = 'undefined|undefined|true||function,5,7,true';
const s = await serve(0, 0, extra, {'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'cross-origin'}); let bad = 0; const b = await launch();
for (const n in want) {
  if (only && n != only) continue;
  await archive(`http://localhost:${s.port}/${n}.html`, `t-${n}.html`, '--wait', '8');
  for (const [where, u] of [['live', `http://localhost:${s.port}/${n}.html`], ['file', file(`t-${n}.html`)]]) {
    const p = await b.newPage(), seen = watch(p); await p.goto(u).catch(() => 0); const t = Date.now();
    await p.waitForFunction('window.RESULT', null, {timeout: 8000}).catch(() => 0);
    const r = await Promise.race([p.evaluate('({r:window.RESULT,env:window.ENV,out:window.OUT})'), new Promise(f => setTimeout(() => f({r: 'HUNG'}), 3000))]), ok = r.r === want[n]; if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', n, where, r.env || '', r.r, Date.now() - t + 'ms', ok ? '' : JSON.stringify({out: r.out, errors: seen.errors, log: seen.log.slice(0, 6)}, null, 1)); await Promise.race([p.close(), new Promise(f => setTimeout(f, 2000))]);
  }
}
s.close(); console.log(bad ? bad + ' PROBLEMS' : 'threads all right'); setTimeout(() => process.exit(bad ? 1 : 0), 200); b.close();
