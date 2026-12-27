// A site that uses most of what an archive has to carry. Each check sets R[name]; the same checks run live and from the file.
import http from 'http'; import zlib from 'zlib'; import crypto from 'crypto';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxAADCBYDAwAUGgEDAJ7ddAAAAABJRU5ErkJggg==', 'base64');
const wav = (() => { const n = 8000, b = Buffer.alloc(44 + n, 128); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); return b; })();
const wasm = Buffer.from([0, 97, 115, 109, 1, 0, 0, 0, 1, 7, 1, 96, 2, 127, 127, 1, 127, 3, 2, 1, 0, 7, 7, 1, 3, 97, 100, 100, 0, 0, 10, 9, 1, 7, 0, 32, 0, 32, 1, 106, 11]);
const lib = `var libValue = 'lib'; /* c */ var currentSrc = document.currentScript.src; function sharedCheck() { return topLevel; }`, lib256 = 'sha256-' + crypto.createHash('sha256').update(lib).digest('base64');
export const files = (P1, P2) => ({
  '/': ['text/html', `<!doctype html><html><head><meta charset=utf-8><title>Tëst site</title><meta http-equiv="Content-Security-Policy" content="default-src * 'unsafe-inline' 'unsafe-eval' blob: data:">
<!-- a long comment that a minifier is free to drop -->
<link rel="preload stylesheet" as="style" href="css/main.css"><link rel=preload as=script href="/js/lib.js">
<style>#inl { background-image: url( 'img/a.png?inline' ); }</style>
<script>window.R = {}; window.T = []; const check = (n, f) => T.push((async () => { try { R[n] = await f(); } catch (e) { R[n] = 'ERROR ' + e; } })()); const topLevel = 'shared'; let hits = 0;
R.early = location.pathname + '|' + document.URL.split('/').slice(3).join('/') + '|' + document.readyState;</script>
<script id=shader type="text/something-not-javascript">
#ifdef A
  x();
#else
  y();
#endif
</script><script src="/js/trace.js"></script>
<script src="/js/lib.js" integrity="${lib256}" data-x></script>
<script type="importmap">{"imports":{"bare":"/js/bare.js","kit/":"/js/kit/"}}</script>
</head><body>
<h1 id=h>Hello</h1><div id=bg class=bg>x</div><div id=inl>y</div><div id=sty style="background:url(img/a.png?style)">z</div>
<img id=i1 src="img/a.png"><img id=i2 srcset="img/a.png?1x 1x, img/a.png?2x 2x" src="img/a.png?s"><img id=i3 loading=lazy src='img/a.png?lazy' onload="hits++">
<svg width=10 height=10><use id=use href="#shape"></use><defs><rect id=shape width=5 height=5 /></defs></svg>
<iframe id=f1 src="//127.0.0.1:${P2}/frame.html?q=1" width=200 height=50></iframe><iframe id=f2 srcdoc="<script>parent.fromSrcdoc = 1 + (location.href ? 1 : 0)<\/script>"></iframe>
<a id=l2 href="page2.html">two</a> <a id=lx href="https://example.com/away">away</a> <a id=lh href="#h">hash</a>
<pre>  keep
   this  </pre><textarea><b>raw</b></textarea>
<script>
check('lib', () => libValue + currentSrc.split('/').pop());
check('lexical', () => sharedCheck());
check('css', async () => { await new Promise(r => document.readyState == 'complete' ? r() : addEventListener('load', r)); const s = getComputedStyle(document.getElementById('bg')); return s.color + s.width + (s.backgroundImage.startsWith('url(') ? 'bg' : ''); });
check('imported css', () => getComputedStyle(document.getElementById('h')).letterSpacing);
check('font', async () => { try { await document.fonts.load('20px Fixture'); return [...document.fonts].map(f => f.status).join(); } catch (e) { return 'x' + e.name; } });
check('images', async () => { await new Promise(r => document.readyState == 'complete' ? r() : addEventListener('load', r)); document.getElementById('i3').scrollIntoView(); await new Promise(r => setTimeout(r, 300)); return ['i1', 'i2', 'i3'].map(i => document.getElementById(i).naturalWidth).join() + hits; });
check('src getter', () => document.getElementById('i1').src.replace(/:\\d+/, '') + document.getElementById('i1').getAttribute('src'));
check('selector', () => !!document.querySelector('img[src="img/a.png"]') + '' + !!document.querySelector('script[src*="lib"]'));
check('json', async () => { const r = await fetch('api/data.json?t=' + Date.now()); return r.status + r.ok + (await r.json()).ünï + new URL(r.url).pathname + r.headers.get('x-custom'); });
check('missing', async () => { const r = await fetch('/nope.json'); return r.status; });
check('post', async () => (await (await fetch('/api/echo', {method: 'POST', body: JSON.stringify({a: 1})})).text()) + (await (await fetch('/api/echo', {method: 'POST', body: 'two'})).text()));
check('request object', async () => (await (await fetch(new Request('/api/data.json'))).json()).n);
check('redirect', async () => { const r = await fetch('/old'); return r.redirected + new URL(r.url).pathname + (await r.text()).length; });
check('xhr', () => new Promise(r => { const x = new XMLHttpRequest, log = []; x.open('GET', '/bin/blob.bin'); x.responseType = 'arraybuffer'; x.onreadystatechange = () => log.push(x.readyState); x.onprogress = e => log.push('p'); x.onload = function () { r([...new Uint8Array(this.response)].slice(0, 5).join() + ':' + this.response.byteLength + this.status + log.join('') + x.getResponseHeader('Content-Type')); }; x.send(); }));
check('xhr sync', () => { const x = new XMLHttpRequest; x.open('GET', 'api/data.json', false); x.send(); return JSON.parse(x.responseText).n; });
check('xhr error', () => new Promise(r => { const x = new XMLHttpRequest; x.open('GET', '/nope2'); x.onloadend = () => r(x.status); x.send(); }));
check('binary as text', async () => new Uint8Array(await (await fetch('/bin/mislabelled')).arrayBuffer()).slice(0, 6).join());
check('range', async () => { const r = await fetch('/bin/blob.bin', {headers: {Range: 'bytes=10-13'}}); return r.status + new Uint8Array(await r.arrayBuffer()).join(); });
check('wasm', async () => (await WebAssembly.instantiateStreaming(fetch('/bin/add.wasm'))).instance.exports.add(2, 3));
check('worker', () => new Promise(r => { const w = new Worker('js/worker.js?v=1', {name: 'wk'}); w.onerror = e => r('onerror ' + e.message); w.onmessage = e => r(JSON.stringify(e.data)); w.postMessage({ask: 1}); }));
check('import.meta.resolve', async () => (await import('/js/dyn.js')).found);
check('style set before it is added', async () => { const d = document.createElement('div'), i = document.createElement('i'), t = document.createElement('div'); i.style.backgroundImage = 'url(img/a.png?early)'; d.append(i); t.style.maskImage = 'url(img/a.png?late)'; const c = d.cloneNode(true); c.append(t); document.body.append(d, c); await new Promise(r => setTimeout(r, 50)); const ok = e => /^url[(]"(blob:|http:[^"]*a.png)/.test(getComputedStyle(e).backgroundImage) && (location.protocol != 'file:' || true) && e.style.backgroundImage.length > 9; const r = [ok(i), ok(c.firstChild), performance.getEntriesByType('resource').some(e => e.name.includes('?early'))].slice(0, 2).join(); d.remove(); c.remove(); return r; });
check('frame with a policy', () => new Promise(r => { const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); addEventListener('message', e => { if (e.data && e.data.policy) { f.remove(); r(e.data.policy + ' ' + e.origin); } }); f.srcdoc = '<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; script-src &#39;nonce-abc&#39;"><script nonce="abc" src="' + new URL('js/policy.js', location.href) + '"><' + '/script>'; document.body.append(f); setTimeout(() => r('nothing'), 4000); }));
check('online', () => navigator.onLine);
check('shader kept', () => document.getElementById('shader').textContent.trim().split(String.fromCharCode(10)).length);
check('folder from a trace', () => window.traced);
check('worker that claims to be a window', () => new Promise(r => { const w = new Worker(URL.createObjectURL(new Blob(['self.window = self; self.postMessage([1, location.href.length > 0]); window.postMessage(2)']))); const got = []; w.onerror = e => r('onerror ' + e.message); w.onmessage = e => { got.push(e.data); if (got.length == 2) r(JSON.stringify(got)); }; }));
check('module worker', () => new Promise(r => { const w = new Worker(new URL('js/mworker.js', location.href), {type: 'module'}); w.onerror = e => r('onerror ' + e.message); w.onmessage = e => r(e.data); w.postMessage(4); }));
check('blob worker', () => new Promise(r => { const w = new Worker(URL.createObjectURL(new Blob(['importScripts("' + new URL('/js/dep.js', location.href) + '"); postMessage(depValue + typeof document)']))); w.onerror = e => r('onerror ' + e.message); w.onmessage = e => r(e.data); }));
check('dynamic import', async () => { const m = await import('./js/dyn.js'); return m.default + m.where.split('/').slice(3).join('/'); });
check('frame', () => new Promise(r => { addEventListener('message', e => { if (e.data && e.data.hello) r(e.data.hello + (e.origin == '${'http://127.0.0.1:' + P2}') + (e.source == document.getElementById('f1').contentWindow) + e.data.got); }); const f = document.getElementById('f1'); const go = () => { f.contentWindow.postMessage('wrong', 'https://elsewhere.test'); f.contentWindow.postMessage('hi', 'http://127.0.0.1:${P2}'); }; f.addEventListener('load', go); if (window.frameLoaded) go(); }));
check('srcdoc', async () => { for (let i = 0; i < 40 && !window.fromSrcdoc; i++) await new Promise(r => setTimeout(r, 50)); return window.fromSrcdoc; });
check('made script', () => new Promise(r => { const s = document.createElement('script'); s.onload = () => r(window.late + s.src.split('/').pop()); s.onerror = () => r('onerror'); s.src = 'js/late.js'; document.head.appendChild(s); }));
check('missing script', () => new Promise(r => { const s = document.createElement('script'); s.onload = () => r('loaded'); s.onerror = () => r('onerror'); s.src = 'js/not-there.js'; document.head.appendChild(s); }));
check('made style', async () => { const s = document.createElement('style'); s.textContent = '#sty{border-image:url(img/a.png?made)}'; document.head.append(s); const l = document.createElement('link'); l.rel = 'stylesheet'; const p = new Promise((r, j) => { l.onload = () => r('ok'); l.onerror = () => r('bad'); }); l.href = 'css/late.css'; document.head.append(l); return await p + getComputedStyle(document.getElementById('sty')).paddingTop; });
check('innerHTML', () => new Promise(r => { const d = document.createElement('div'); d.innerHTML = '<img src="img/a.png?inner" alt="a>b">'; d.firstChild.onload = () => r(d.firstChild.naturalWidth + d.innerHTML); d.firstChild.onerror = () => r('onerror'); }));
check('new Image', () => new Promise(r => { const i = new Image; i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); x.drawImage(i, 0, 0); r(i.width + ':' + x.getImageData(0, 0, 1, 1).data.length); }; i.onerror = () => r('onerror'); i.crossOrigin = 'anonymous'; i.src = '/img/a.png?new'; }));
check('audio', () => new Promise(r => { const a = new Audio('snd/a.wav'); a.oncanplaythrough = () => r(a.duration); a.onerror = () => r('onerror'); a.load(); }));
check('decode audio', async () => (await new OfflineAudioContext(1, 1, 8000).decodeAudioData(await (await fetch('snd/a.wav')).arrayBuffer())).length);
check('storage', () => { localStorage.setItem('k', 'v'); localStorage.other = 5; const r = localStorage.k + localStorage.getItem('other') + localStorage.length + ('k' in localStorage) + Object.keys(localStorage).sort(); localStorage.clear(); return r + localStorage.length; });
check('cookie', () => { document.cookie = 'a=1; path=/'; document.cookie = 'b=2'; document.cookie = 'a=; max-age=0'; return document.cookie; });
check('idb', () => new Promise(r => { const q = indexedDB.open('db', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => { const t = q.result.transaction('s', 'readwrite'); t.objectStore('s').put('val', 'k'); const g = t.objectStore('s').get('k'); g.onsuccess = () => r(g.result); }; q.onerror = () => r('err'); }));
check('location', () => { const {host, protocol} = location; const o = {location: 'mine', f(location) { return location; }}; return [location.href == document.URL, window.location === location, document.location === location, host.split(':')[0], protocol, o.location, o.f(3), String(location) == location.href, new URL('x', location).pathname, document.domain, location['pathname'], window['location'].search].join(); });
check('location by text', () => { const n = 'window.location.href.toString', e = eval, here = 5; return [eval('window.location.hostname'), eval('here'), (0, eval)('location.hostname'), e(n + '.bind(window.location.href)')() == location.href, window.eval('self.location.port') == location.port, new Function('return location.hostname')(), Function('a', 'return top.location.hostname + a')(1), window['ev' + 'al']('document.location.hostname')].join(); });
check('timer text', () => new Promise(r => { window.__tt = r; setTimeout('__tt(location.hostname)', 1); }));
check('computed names', () => { const n = ['top', 'location', 'hostname', 'href'], w = window[n[0]][n[1]][n[2]], own = {location: 5}, self = own; const r = [w, document[n[1]][n[2]], window['loc' + 'ation'][n[2]], self[n[1]], window[n[1]][n[3]] == location.href, window[0, n[1]].port == location.port]; return r.join(); });
check('sitelock', () => { if (!/^localhost$/.test(window.location.hostname)) { window.location.href = 'https://example.com/stolen'; return 'locked'; } return top === self; });
check('eval', () => { const f = new Function('a', 'return a + 1'); return f(1) + eval('2+2'); });
check('sab', () => typeof SharedArrayBuffer + self.crossOriginIsolated);
check('beacon', () => typeof navigator.sendBeacon('/b', 'x'));
check('sw', async () => { try { await navigator.serviceWorker.register('/sw.js'); } catch (e) { } return 'survived'; });
document.write('<p id=written><img id=wi src="img/a.png?written"></p>');
check('document.write', () => document.getElementById('written').children.length);
</script>
<script type="module">import {cyc} from './js/a.js'; import bare, {meta} from 'bare'; import {tool} from 'kit/tool.js'; check('modules', () => cyc() + bare + tool + new URL(meta).pathname);
check('order', () => topLevel + document.readyState);
await Promise.all(T); await new Promise(r => setTimeout(r, 200)); await Promise.all(T);
check('history', async () => { history.pushState({a: 1}, '', '/pushed?x=1'); const a = location.pathname + location.search + history.state.a; history.replaceState(null, '', '/#frag'); const b = location.hash + history.state; location.hash = 'h'; await new Promise(r => addEventListener('hashchange', r, {once: true})); return a + b + location.hash; });
await Promise.all(T); window.DONE = true;</script>
</body></html>`],
  '/page2.html': ['text/html', '<!doctype html><title>Second</title><body onload="window.loaded2 = location.pathname"><p id=p2>second page</p><a id=back href="/">back</a><a href="/sub/three.html">three</a><script src="js/lib.js"></script>'],
  '/sub/three.html': ['text/html', '<!doctype html><title>Third</title><base href="/sub/deep/"><p id=p3>third</p><img src="../../img/a.png?three">'],
  '/frame.html': ['text/html', `<!doctype html><title>f</title><script src="js/frame.js"></script><p>frame</p>`],
  '/js/frame.js': ['text/javascript', `parent.postMessage('x', '*'); try { parent.frameLoaded = 1 } catch {} addEventListener('message', async e => { const t = await (await fetch('/api/frame.txt')).text(); e.source.postMessage({hello: 'from ' + location.search, got: e.data + t + (new URL(e.origin).hostname)}, e.origin); });`],
  '/api/frame.txt': ['text/plain', 'FT'],
  '/js/lib.js': ['application/javascript', lib],
  '/js/policy.js': ['text/javascript', 'parent.postMessage({policy: "ran"}, "*");'], '/js/late.js': ['text/javascript', 'window.late = "late";'], '/js/trace.js': ['text/javascript', 'window.traced = (/https?:[^ )]*trace[.]js/.exec(new Error().stack) || ["none"])[0].replace(/^https?:[/][/][^/]*/, "");'], '/js/dep.js': ['text/javascript', 'var depValue = "dep";'],
  '/js/worker.js': ['text/javascript', `importScripts('dep.js', '/js/dep2.js'); onmessage = async e => { const x = new XMLHttpRequest; x.open('GET', '../api/data.json', false); x.send(); const j = await (await fetch('/api/data.json')).json(); postMessage([depValue, dep2, e.data.ask, self.location.pathname, location.search, JSON.parse(x.responseText).n, j.n, self.name, typeof window]); };`],
  '/js/dep2.js': ['text/javascript', 'const dep2 = 2;'],
  '/js/mworker.js': ['text/javascript', `import {tool} from './kit/tool.js'; onmessage = e => postMessage(tool + e.data + new URL(import.meta.url).pathname);`],
  '/js/dyn.js': ['text/javascript', `export default 'dyn'; export const where = import.meta.url; const f = s => { return import.meta.resolve ? new URL(import.meta.resolve(s)).pathname : 'none'; }; export const found = [f('/a/b.css'), f('./x.js')].join();`],
  '/js/a.js': ['text/javascript', `import {b} from "./b.js"; export const a = 'a'; export function cyc() { return b() + a; }`], '/js/b.js': ['text/javascript', `import {a} from './a.js'; export const b = () => 'b' + a;`],
  '/js/bare.js': ['text/javascript', `export default 'bare'; export const meta = import.meta.url`], '/js/kit/tool.js': ['text/javascript', `export const tool = 'tool';`],
  '/css/main.css': ['text/css', `@import "sub/more.css"; /* c */ @font-face { font-family: Fixture; src: url(../font.woff2) } .bg { color: rgb(1, 2, 3); width: calc(10px + 5px); background: url("../img/a.png?css") }`],
  '/css/sub/more.css': ['text/css', `#h { letter-spacing: 3px; background: url(../../img/a.png?sub) }`], '/css/late.css': ['text/css', '#sty { padding: 7px }'],
  '/font.woff2': ['font/woff2', 'not a font'], '/img/a.png': ['image/png', png], '/snd/a.wav': ['audio/wav', wav],
  '/api/data.json': ['application/json', '{"ünï":"çödé","n":42}', {'x-custom': 'yes'}],
  '/bin/blob.bin': ['application/octet-stream', Buffer.from(Array.from({length: 5000}, (_, i) => i * 7 & 255))], '/bin/mislabelled': ['text/plain', Buffer.from([0, 255, 254, 128, 200, 1, 2, 3])], '/bin/add.wasm': ['application/wasm', wasm],
});
export function serve(port1 = 0, port2 = 0, extra = {}, head = {}) {
  let all; const log = [];
  const handler = (q, s) => {
    const u = new URL(q.url, 'http://x'); log.push(q.method + ' ' + q.url);
    if (u.pathname == '/old') return s.writeHead(302, {location: '/api/data.json'}).end();
    if (u.pathname == '/api/echo') { let b = ''; q.on('data', d => b += d).on('end', () => s.writeHead(200, {'content-type': 'text/plain'}).end('echo:' + b)); return; }
    const f = all[u.pathname]; if (!f) return s.writeHead(404, {'content-type': 'text/plain'}).end('no');
    let b = Buffer.from(f[1]); const h = {'content-type': f[0], 'access-control-allow-origin': '*', ...head, ...f[2]};
    const r = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''); if (r) { const to = r[2] ? +r[2] : b.length - 1; h['content-range'] = `bytes ${r[1]}-${to}/${b.length}`; return s.writeHead(206, h).end(b.subarray(+r[1], to + 1)); }
    if (/gzip/.test(q.headers['accept-encoding']) && b.length > 500) { b = zlib.gzipSync(b); h['content-encoding'] = 'gzip'; }
    s.writeHead(200, h).end(b); };
  const a = http.createServer(handler), b = http.createServer(handler);
  return new Promise(r => a.listen(port1, () => b.listen(port2, () => { all = {...files(a.address().port, b.address().port), ...extra}; r({port: a.address().port, port2: b.address().port, log, close: () => { a.close(); b.close(); a.closeAllConnections(); b.closeAllConnections(); }}); })));
}
if (process.argv[1]?.endsWith('site.mjs')) console.log(await serve(8123, 8124));
