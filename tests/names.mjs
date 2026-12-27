// Files that a script names in pieces and that nothing asks for while it is recorded, on a second host, under a content policy that forbids asking there.
import http from 'http'; import {serve} from './site.mjs'; import {archive, launch, file, watch, bin} from './lib.mjs';
let bad = 0; const ok = (n, v) => { if (v !== true) bad++; console.log(v === true ? 'ok  ' : 'FAIL', n, v === true ? '' : JSON.stringify(v)?.slice(0, 900)); };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const good = new Set(['img/first.png', 'img/icons.png', 'img/hat.png', 'img/skyBlue.png', 'img/skyRed.png', 'img/skyGreen.png', 'img/mill.png', 'img/millBack.png', 'img/nana.png', 'img/nurse.png', ...[1, 2, 3, 4, 5, 6, 7].map(n => `snd/click${n}.mp3`), 'snd/tick.mp3', 'snd/boom1.mp3', 'snd/boom2.mp3', 'snd/pop1.mp3', 'snd/buy2.mp3', 'snd/buy4.mp3', 'snd/thud.mp3', 'snd/page.mp3']);
const asked = []; const cdn = http.createServer((q, r) => { const p = q.url.split('?')[0].slice(3); asked.push(p); if (!good.has(p)) return r.writeHead(404).end(); r.writeHead(200, {'content-type': p.endsWith('png') ? 'image/png' : 'audio/mpeg'}); r.end(Buffer.concat([png, Buffer.from(p)])); }); await new Promise(f => cdn.listen(0, f)); const C = `http://127.0.0.1:${cdn.address().port}/g/`;
const code = `var G = {root: '${C}', v: 3, sky: 0}; function choose(a) { return a[Math.floor(Math.random() * a.length)]; }
G.pic = f => { const i = new Image; i.src = G.root + 'img/' + f; return new Promise(d => { i.onload = () => d(true); i.onerror = () => d(false); }); }; G.play = async u => { const a = await fetch(G.root + u).catch(() => 0); return !!a && a.ok; };
G.skies = [{pic:'skyBlue',name:'Blue'},{pic:'skyRed',name:'Red'},{pic:'skyGreen',name:'Green'}]; G.box = {sounds:[
  'tick', // 'gone',
  //'old',
  'thud', /* 'older', */ 'page']};
G.art = {base:'mill'}; G.pic('first.png'); G.pic('skyBlue.png');
G.later = [() => G.pic('icons.png?v='+G.v), () => { const d = '<div style="background:url('+G.root+'img/hat.png?v='+G.v+')">'; return G.pic('hat.png'); }, () => G.pic(G.skies[1].pic+'.png'), () => G.pic(G.skies[2].pic+'.png'), () => G.pic(G.art.base+'.png'), () => G.pic(G.art.base+'Back.png'),
  () => { var list=['nana']; list.push('nurse'); G.pick = () => G.pic(choose(list)+'.png'); return G.pic('nana.png'.replace('', '')); }, () => G.pic(['nu', 'rse.png'].join('')),
  ...[1, 2, 3, 4, 5, 6, 7].map(n => () => G.play('snd/click' + n + '.mp3')), () => G.play('snd/click'+Math.floor(Math.random()*7+1)+'.mp3'), () => G.play('snd/buy'+choose([2,4])+'.mp3'), () => G.play('snd/'+(G.sky?'boom':'pop')+(1)+'.mp3'), () => G.play('snd/boom2.mp3'), () => G.play('snd/'+G.box.sounds[2]+'.mp3'), () => G.play('snd/'+G.box.sounds[1]+'.mp3')];
G.extra = {src:'extra.js'}; G.more = () => new Promise(d => { const s = document.createElement('script'); s.src = G.extra.src + '?r=' + G.v; s.onload = () => d(window.EXTRA === 1); s.onerror = () => d(false); document.body.append(s); });`;
const s = await serve(0, 0, {'/n/': ['text/html', `<!doctype html><meta http-equiv="Content-Security-Policy" content="connect-src 'self'"><title>Names</title><body><script src=game.js></script>`], '/n/game.js': ['text/javascript', code], '/n/extra.js': ['text/javascript', 'window.EXTRA = 1;']});
console.log((await archive(`http://localhost:${s.port}/n/`, 'names.html', '--wait', '5')).trim()); const recorded = asked.length;
const b = await launch(), p = await b.newPage(), w = watch(p); await p.goto(file('names.html')); await p.waitForFunction('window.G && G.later', null, {timeout: 15000});
for (let i = 0, n = await p.evaluate('G.later.length'); i < n; i++) ok('later: ' + (await p.evaluate(`G.later[${i}].toString()`)).slice(0, 90), await p.evaluate(`G.later[${i}]()`));
ok('a script named without a folder', await p.evaluate('G.more()')); ok('no network', !w.net.length && asked.length == recorded || w.net); ok('few wrong guesses', asked.filter(x => !good.has(x)).length < 80 || asked.filter(x => !good.has(x)));
await b.close(); s.close(); cdn.close(); cdn.closeAllConnections(); console.log(bad ? bad + ' PROBLEMS' : 'names all right'); process.exit(bad ? 1 : 0);
