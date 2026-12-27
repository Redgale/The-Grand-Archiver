// The runtime of an archive. GA_archive finds files, GA_install makes a window or a worker use them, and GA_boot starts it all.
// The functions are also sent as text to frames and workers, so each may only use what it is given.

function GA_archive(index, blobs) {
  'use strict';
  const A = {index, blobs, exact: new Map, posts: new Map, paths: new Map, urls: new Map, back: new Map, given: new Map, jar: new Map};
  const bare = u => { const i = u.indexOf('#'); return i < 0 ? u : u.slice(0, i); };
  const path = u => { const i = u.indexOf('?'); return (i < 0 ? u : u.slice(0, i)).replace(/^https?:/, '').replace(/\/(index\.html?)?$/, ''); };
  for (const e of index.res) {
    const m = e.m || 'GET', k = m + ' ' + e.u;
    if (e.p != null) A.posts.set(k + ' ' + e.p, e);
    const old = A.exact.get(k); if (!old || (old.s >= 400 && !(e.s >= 400))) A.exact.set(k, e);
    const p = m + ' ' + path(e.u), l = A.paths.get(p); l ? l.push(e) : A.paths.set(p, [e]);
  }
  const words = u => { const i = u.indexOf('?'); return i < 0 ? [] : u.slice(i + 1).split('&'); };
  // The file for a request. Addresses that differ only in their query match the most alike, since many carry a time or a random number.
  // The same picture in another size, as when a page picks one for a sharper or wider screen than the one it was recorded with.
  const shape = u => { const p = path(u); if (!/\.(png|jpe?g|webp|avif|gif)$/i.test(p)) return ''; const s = p.split('/').filter(x => !/(^|,)(w|h|width|height)[=_]\d+(,|$)|^\d+x\d+$/.test(x)).join('/').replace(/-\d+x\d+(?=\.\w+$)/, ''); return s; };
  let shapes; A.sized = u => {
    const s = shape(u); if (!s) return null;
    if (!shapes) { shapes = new Map; for (const e of A.index.res) if (e.b != null && (e.m || 'GET') == 'GET' && !(e.s >= 400)) { const k = shape(e.u); if (k) { if (!shapes.has(k)) shapes.set(k, []); shapes.get(k).push(e); } } }
    const l = shapes.get(s), wide = x => +(/(?:^|[\/,])(?:w|width)[=_](\d+)/.exec(x) || /(\d+)x\d+/.exec(x) || [0, 0])[1]; return l ? l.reduce((a, b) => wide(b.u) > wide(a.u) ? b : a) : null;
  };
  A.find = (method, url, body, strict) => {
    let m = (method || 'GET').toUpperCase(); if (m == 'HEAD') m = 'GET';
    let u = bare(url), e;
    for (let hop = 0; hop < 12; hop++) {
      const k = m + ' ' + u;
      e = (body != null && A.posts.get(k + ' ' + body)) || A.exact.get(k);
      if (!e) {
        const l = A.paths.get(m + ' ' + path(u));
        if (l && (!strict || l.length == 1 || !u.includes('?'))) {
          const w = new Set(words(u)); let best = -1e9;
          for (const x of l) { const v = words(x.u); let n = 0; for (const y of v) n += w.has(y) ? 2 : -1; if (x.s >= 400) n -= 50; if (n > best) { best = n; e = x; } }
        }
      }
      if (!e && m == 'GET') e = A.sized(u);
      if (!e && u.startsWith('http:')) { u = 'https:' + u.slice(5); continue; }
      if (!e) return null;
      if (!e.r) return e;
      u = bare(e.r); if (hop == 0 && m == 'POST') m = 'GET';
    }
    return null;
  };
  A.bytes = e => {
    if (e.b == null) return new Uint8Array(0);
    const b = A.blobs[e.b];
    if (!(b instanceof Blob)) return b;
    if (typeof FileReaderSync != 'undefined') { const d = new Uint8Array(new FileReaderSync().readAsArrayBuffer(b)); if (b.size < 4e6) A.blobs[e.b] = d; return d; }
    const t = readNow(b, 'x-user-defined'), out = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) out[i] = t.charCodeAt(i); return out;
  };
  // A window has no other way to read a file of a folder without waiting.
  const X = globalThis.XMLHttpRequest, drop = URL.revokeObjectURL.bind(URL), readNow = (b, set) => { const u = make(b), x = new X; try { x.open('GET', u, false); x.overrideMimeType('text/plain; charset=' + set); x.send(); return x.responseText; } finally { drop(u); } };
  A.blob = i => { const b = A.blobs[i]; return b instanceof Blob ? b : (A.asBlob ||= [])[i] ||= new Blob([b]); };
  A.text = e => { const b = e.b == null ? null : A.blobs[e.b]; return b instanceof Blob && typeof FileReaderSync == 'undefined' ? readNow(b, 'utf-8') : new TextDecoder().decode(A.bytes(e)); };
  // The same without reading it, for those who can wait.
  A.raw = e => e.b != null && A.blobs[e.b] instanceof Blob ? A.blobs[e.b] : A.bytes(e);
  // Some scripts find their own folder in the trace of an error, which shows this name instead of the blob's.
  const mark = u => /\s/.test(u) ? '' : '\n//# sourceURL=' + u;
  const make = (URL.__ga_make || URL.createObjectURL).bind(URL);
  A.make = make;
  // A blob: address for a file. Style sheets get their own addresses mapped first.
  A.toURL = e => {
    let u = A.urls.get(e);
    if (u) return u;
    if (e.d == 3) { A.urls.set(e, 'data:text/css,'); u = make(new Blob([A.css(A.text(e), e.u)], {type: 'text/css;charset=utf-8'})); }
    else u = make(new Blob([e.b == null ? '' : A.blobs[e.b], /^text\/javascript/.test(e.t) ? mark(e.u) : ''], {type: e.t || ''}));
    A.urls.set(e, u); A.back.set(u, e.u);
    return u;
  };
  A.map = u => { // null if the archive doesn't have it
    if (!/^https?:/i.test(u)) return null;
    const e = A.find('GET', u);
    if (!e || e.s >= 400) return null;
    const i = u.indexOf('#');
    return A.toURL(e) + (i < 0 ? '' : u.slice(i));
  };
  const join = (u, b) => { try { return new URL(u, b).href; } catch { return null; } };
  A.join = join;
  A.css = (text, base) => /url\(|@import/i.test(text) ? text.replace(/url\(\s*(?:"((?:[^"\\]|\\[^])*)"|'((?:[^'\\]|\\[^])*)'|((?:[^\s()"'\\]|\\[^])*))\s*\)|(@import\s*)(?:"([^"]*)"|'([^']*)')/gi, (all, a, b, c, imp, d, e) => {
    const raw = (a ?? b ?? c ?? d ?? e).replace(/\\([^0-9a-fA-F\n])/g, '$1');
    if (!raw || /^(data|blob|about):|^#/i.test(raw)) return all;
    const full = join(raw, base); if (!full) return all;
    return (imp || '') + 'url("' + (A.map(full) || full).replace(/"/g, '%22') + '")';
  }) : text;
  A.set = (text, base) => text.replace(/(\s*,?\s*)([^\s,]\S*[^\s,]|[^\s,])(\s+[^,]*)?(?=,|$)/g, (all, pre, u, size) => {
    if (/^(data|blob):/i.test(u)) return all;
    const full = join(u, base); return full ? pre + (A.map(full) || full) + (size || '') : all;
  });
  // What an attribute has to become, or undefined if it can stay.
  const SRC = {img: 1, script: 1, source: 1, video: 1, audio: 1, track: 1, embed: 1, input: 1};
  A.watches = (tag, name) => name == 'src' ? tag in SRC || tag == 'iframe' || tag == 'frame' : name == 'srcset' ? tag == 'img' || tag == 'source' : name == 'href' ? tag == 'link' || tag == 'image' || tag == 'use' || tag == 'feimage'
    : name == 'xlink:href' ? tag == 'image' || tag == 'use' || tag == 'feimage' : name == 'poster' ? tag == 'video' : name == 'data' ? tag == 'object' : name == 'imagesrcset' ? tag == 'link' : name == 'background';
  A.attribute = (tag, name, value, base) => {
    if (name == 'style') return /url\(/i.test(value) ? A.css(value, base) : undefined;
    if (!A.watches(tag, name)) return;
    if (name == 'srcset' || name == 'imagesrcset') return A.set(value, base);
    const v = value.trim();
    if (!v || v[0] == '#' || /^(data|blob|about|javascript):/i.test(v)) return;
    const full = join(v, base); if (!full) return;
    return A.map(full) || full;
  };
  const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const plain = s => s.includes('&') ? s.replace(/&(amp|quot|apos|lt|gt|#x?[0-9a-f]+);?/gi, (a, n) => n[0] == '#' ? String.fromCodePoint(+(n[1] == 'x' || n[1] == 'X' ? '0' + n.slice(1) : n.slice(1)) || 65533) : {amp: '&', quot: '"', apos: "'", lt: '<', gt: '>'}[n.toLowerCase()] ?? a) : s;
  // A frame of a file has no origin of its own, so what the page lets it do has to be let to all.
  const may = ['accelerometer', 'autoplay', 'clipboard-read', 'clipboard-write', 'encrypted-media', 'fullscreen', 'gamepad', 'gyroscope', 'keyboard-map', 'magnetometer', 'picture-in-picture', 'pointer-lock', 'screen-wake-lock', 'web-share', 'cross-origin-isolated'];
  A.allow = v => [...new Set([...may, ...(v || '').split(';').map(x => x.trim().split(/\s+/)[0]).filter(Boolean)])].map(x => x + ' *').join('; ');
  A.frameBoot = '<script>parent.__GA&&parent.__GA.frame(window)<\/script>';
  // Maps the addresses in markup. The originals stay beside them in data-ga-*.
  const SCRIPT = A.script = /^\s*(|module|(text|application)\/(x-)?(java|ecma)script|text\/(javascript1\.[0-5]|jscript|livescript))\s*$/i;
  A.html = (text, base, maps) => {
    let out = '', at = 0, m;
    const tags = /<!--[^]*?(?:-->|$)|<([a-zA-Z][^\s\/>]*)((?:\s+|\/|[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>][^\s>]*))?|=|"|')*)>/g;
    while (m = tags.exec(text)) {
      if (!m[1]) continue;
      const tag = m[1].toLowerCase(), raw = tag == 'script' || tag == 'style' || tag == 'textarea' || tag == 'title' || tag == 'xmp';
      let attrs = m[2], extra = '', type = '', allow = '';
      // A page's own policy would block the archive's addresses. The archive has a stricter one, which holds in frames as well.
      if (tag == 'meta' && /http-equiv\s*=\s*["']?\s*content-security-policy/i.test(attrs)) attrs = attrs.replace(/http-equiv/i, 'data-ga-off');
      if (attrs.trim()) {
        const link = tag == 'link' ? (/\brel\s*=\s*["']?([^"'>]*)/i.exec(attrs)?.[1] || '').toLowerCase() : '';
        const off = !/stylesheet/.test(link) && /^(preconnect|dns-prefetch|prefetch|prerender|preload|modulepreload|manifest)/.test(link);
        attrs = attrs.replace(/([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>][^\s>]*)))?/g, (all, name, a, b, c) => {
          const n = name.toLowerCase(), v = plain(a ?? b ?? c ?? '');
          if (n == 'type') type = v.trim().toLowerCase();
          if (n == 'integrity' || n == 'crossorigin' || n == 'nonce' || n == 'csp') return '';
          if (tag == 'link') { if (off && n == 'rel') return 'rel="ga-off"'; if (off || /canonical|alternate|next|prev|author|license/.test(link) && !/stylesheet/.test(link)) return all; }
          if (tag == 'iframe' || tag == 'frame') {
            if (n == 'sandbox') { extra += ` data-ga-sandbox="${esc(v)}"`; return ''; }
            if (n == 'allow') { allow = v; return ''; }
            if (n == 'srcdoc') { extra += ` srcdoc="${esc('<script>parent.__GA&&parent.__GA.adopt(window)<\/script>' + A.html(v, base))}"`; return ''; }
            if (n == 'src') {
              const full = join(v, base);
              if (!full || !/^https?:/.test(full)) return all;
              extra += ` data-ga-src="${esc(v)}"` + (/\ssrcdoc\s*=/i.test(m[2]) ? '' : ` srcdoc="${esc(A.frameBoot)}"`); return '';
            }
            return all;
          }
          if (!maps && /^on/.test(n)) return `${name}="${esc(A.code(v, base))}"`;
          const to = A.attribute(tag, n, v, base);
          if (to === undefined || to === v) return all;
          if (n != 'style') extra += ` data-ga-${n.replace(':', '-')}="${esc(v)}"`;
          return `${name}="${esc(to)}"`;
        });
      }
      if (tag == 'iframe') extra += ` allow="${A.allow(allow)}"`;
      let end = tags.lastIndex, body = '';
      if (raw) {
        const close = new RegExp('</' + tag + '(?=[\\s/>])', 'gi'); close.lastIndex = end;
        const c = close.exec(text), stop = c ? c.index : text.length;
        body = text.slice(end, stop); end = stop;
        if (tag == 'style') body = A.css(body, base);
        if (tag == 'script' && type == 'importmap') { if (maps) maps.push(body); body = ''; attrs = ' type="ga-off"'; }
        else if (tag == 'script' && !maps && SCRIPT.test(type)) body = A.code(body, base);
      }
      const self = /\/\s*$/.test(attrs) && extra; if (self) attrs = attrs.replace(/\/\s*$/, '');
      out += text.slice(at, m.index) + '<' + m[1] + attrs + extra + (self ? ' />' : '>') + body;
      at = tags.lastIndex = end;
    }
    return out + text.slice(at);
  };
  A.unhtml = text => text.includes('data-ga-') || text.includes('blob:') ? text.replace(/<[a-zA-Z][^\s>]*(?:"[^"]*"|'[^']*'|[^"'>])*>/g, tag => {
    const had = {}; tag = tag.replace(/ data-ga-([a-z-]+)="([^"]*)"/g, (_, n, v) => (had[n.replace('xlink-', 'xlink:')] = v, ''));
    for (const n in had) { if (/^<i?frame/i.test(tag)) tag = tag.replace(/ srcdoc="[^"]*"/, ''); tag = tag.includes(` ${n}="`) ? tag.replace(new RegExp(` ${n}="[^"]*"`), () => ` ${n}="${had[n]}"`) : tag.replace(/\s*\/?>$/, x => ` ${n}="${had[n]}"${x}`); }
    return tag;
  }) : text;
  // Rewrites code that only comes to be while the page runs, as js.rt does for code that was captured. What it did already stays.
  // The other way round: what a script looked like before, for those that read their own text.
  A.source = t => {
    if (!t.includes('__ga_')) return t;
    const token = /\s+|\/\/[^\n]*|\/\*[^]*?(?:\*\/|$)|"(?:[^"\\\n]|\\[^])*"?|'(?:[^'\\\n]|\\[^])*'?|[\w$\u0080-\uffff]+|[^]/y, regex = /\/(?:[^\/\\\[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/[a-z]*/y, piece = /(?:[^`\\$]|\\[^]|\$(?!\{))*(`|\$\{|$)/y;
    const stack = [], at = s => t.startsWith(s, i); let out = '', i = 0, p = '';
    const template = () => { piece.lastIndex = i; const m = piece.exec(t); out += m[0]; i = piece.lastIndex; if (m[1] == '${') { stack.push('$'); p = '{'; } else p = '`'; };
    while (i < t.length) {
      if (t[i] == '/' && t[i + 1] != '/' && t[i + 1] != '*' && (!p || BEFORE.has(p) || !/[\w$\u0080-\uffff)\]}"'`]$/.test(p))) { regex.lastIndex = i; const m = regex.exec(t); if (m) { out += m[0]; i = regex.lastIndex; p = '`'; continue; } }
      if (at('[__ga_key(')) { i += 10; stack.push('K'); out += '['; p = '['; continue; }
      if (at('eval(__ga_code(')) { i += 15; stack.push('E'); out += 'eval('; p = '('; continue; }
      if (at('__ga_pm(__ga_self).postMessage')) { i += 30; out += p = 'postMessage'; continue; }
      if (at('location:__ga_location')) { i += 22; out += p = 'location'; continue; }
      if (at('__ga_import(')) { const m = /__ga_import\("(?:[^"\\]|\\.)*",?/y; m.lastIndex = i; const x = m.exec(t); if (x) { i = m.lastIndex; stack.push('('); out += 'import('; p = '('; continue; } }
      token.lastIndex = i; const w = token.exec(t)[0]; i = token.lastIndex;
      if (/^(\s|\/\/|\/\*)/.test(w)) { out += w; continue; }
      if (w == '`') { out += w; template(); continue; }
      let to = w;
      if (w == '{' || w == '(' || w == '[') stack.push(w);
      else if (w == '}' || w == ')' || w == ']') {
        const c = stack.pop();
        if (c == '$' && w == '}') { out += w; template(); continue; }
        if ((c == 'K' || c == 'E') && w == ')') { i++; to = c == 'K' ? ']' : ')'; }
      }
      else if (w == '__ga_location') to = 'location'; else if (w == '__ga_eval') to = 'eval'; else if (w == '"__ga_location"') to = '"location"';
      out += to; p = to;
    }
    return out;
  };
  const WINDOWS = new Set(['window', 'self', 'top', 'parent', 'globalThis', 'document', 'frames']), BEFORE = new Set('return typeof case in of delete void throw new else do instanceof yield await'.split(' '));
  A.code = (t, base) => {
    if (typeof t != 'string' || !/location|postMessage|\beval\b|\bimport\s*\(|\b(?:window|self|top|parent|globalThis|document|frames)\s*\[/.test(t)) return t;
    const token = /\s+|\/\/[^\n]*|\/\*[^]*?(?:\*\/|$)|"(?:[^"\\\n]|\\[^])*"?|'(?:[^'\\\n]|\\[^])*'?|[\w$\u0080-\uffff]+|\?\.|[^]/y, regex = /\/(?:[^\/\\\[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/[a-z]*/y, piece = /(?:[^`\\$]|\\[^]|\$(?!\{))*(`|\$\{|$)/y;
    const stack = []; let out = '', i = 0, p = '', pp = '', ppp = '', closed = '';
    const next = k => { for (;;) { const m = /\s+|\/\/[^\n]*|\/\*[^]*?\*\//y; m.lastIndex = k; const x = m.exec(t); if (!x) return k; k = m.lastIndex; } };
    // name(..) { defines a method.
    const method = k => { let d = 0; const m = /"(?:[^"\\\n]|\\[^])*"|'(?:[^'\\\n]|\\[^])*'|`(?:[^`\\]|\\[^])*`|[()]/g; m.lastIndex = k; for (let x; x = m.exec(t);) { if (x[0] == '(') d++; else if (x[0] == ')' && !--d) return t[next(m.lastIndex)] == '{'; } return false; };
    const template = () => { piece.lastIndex = i; const m = piece.exec(t); out += m[0]; i = piece.lastIndex; if (m[1] == '${') { stack.push('$'); p = '{'; } else p = '`'; };
    while (i < t.length) {
      if (t[i] == '/' && t[i + 1] != '/' && t[i + 1] != '*' && (!p || BEFORE.has(p) || !/[\w$\u0080-\uffff)\]}"'`]$/.test(p))) { regex.lastIndex = i; const m = regex.exec(t); if (m) { out += m[0]; i = regex.lastIndex; ppp = pp; pp = p; p = '`'; continue; } }
      token.lastIndex = i; const w = token.exec(t)[0]; i = token.lastIndex;
      if (/^(\s|\/\/|\/\*)/.test(w)) { out += w; continue; }
      const keep = [p, pp]; let to = w;
      if (w == '`') { ppp = pp; pp = p; out += w; template(); continue; }
      if (w == '{' || w == '(') stack.push(w);
      else if (w == '[') {
        if ((WINDOWS.has(p) || (p == ']' && closed == 'K')) && !t.startsWith('__ga_key', next(i)) && t[next(i)] != ']') { to = '[__ga_key('; stack.push('K'); } else stack.push(w);
      } else if (w == '}' || w == ')' || w == ']') {
        closed = stack.pop() || '';
        if (closed == '$' && w == '}') { out += w; template(); continue; }
        if (closed == 'K') to = ')]'; if (closed == 'E') to = '))';
      } else if (/^[a-z]/.test(w)) {
        const member = p == '.' || p == '?.', at = next(i), n = t[at], key = !member && (p == '{' || p == ',') && stack[stack.length - 1] == '{';
        if (w == 'location') { if (member) to = '__ga_location'; else if (key && n == ':' || n == '(' && (key || p == '}')) ; else to = key && (n == ',' || n == '}') ? 'location:__ga_location' : '__ga_location'; }
        else if (w == 'postMessage') { if (member && n == '(' && pp != ')' || member && n == '(' && !/__ga_pm\(__ga_self\)\.$/.test(out.trimEnd())) to = '__ga_pm(__ga_self).postMessage'; }
        else if (w == 'eval') {
          if (member) { if (WINDOWS.has(pp)) to = '__ga_eval'; }
          else if (n == '(' && (p == 'function' || method(at))) ;
          else if (n == '(') { if (!t.startsWith('__ga_code', next(at + 1))) { to = 'eval(__ga_code('; i = at + 1; stack.push('E'); out += to; ppp = pp; pp = p; p = '('; continue; } }
          else if (!(key && n == ':') && p != 'function') to = '__ga_eval';
        } else if (w == 'import' && !member && n == '(' && !method(at)) { to = `__ga_import(${JSON.stringify(base || '')},`; i = at + 1; stack.push('('); out += to; ppp = pp; pp = p; p = '('; continue; }
      }
      out += to; pp = keep[0]; ppp = keep[1]; p = w;
    }
    return out;
  };
  // Import maps can't be followed inside workers, so there each module's imports are replaced by blob: addresses.
  A.module = (e, busy = new Set) => {
    const have = (A.modules ||= new Map).get(e); if (have) return have;
    busy.add(e);
    const code = A.text(e).replace(/\b(from|import)\s*("https?:[^"\n]*")/g, (all, w, s) => { const x = A.find('GET', JSON.parse(s)); return x && !busy.has(x) ? w + JSON.stringify(A.module(x, busy)) : all; });
    busy.delete(e);
    const u = make(new Blob([code, mark(e.u)], {type: 'text/javascript;charset=utf-8'})); A.modules.set(e, u); A.back.set(u, e.u); return u;
  };
  return A;
}

function GA_install(A, me) {
  'use strict';
  const G = globalThis, W = me.kind == 'window', nothing = () => {};
  // Pages have been seen to use these names for things of their own.
  const {Event, ProgressEvent, MessageEvent, HashChangeEvent, ErrorEvent, CloseEvent, EventTarget, MessageChannel, DOMException, Blob, Map, Set, Promise, URLSearchParams, FormData, MutationObserver, TextDecoder, TextEncoder} = G;
  if (G.__ga_me) { G.__ga_me.url = me.url; return; }
  const def = (o, k, v) => { try { Object.defineProperty(o, k, {value: v, writable: true, configurable: true, enumerable: false}); } catch {} };
  const acc = (o, k, get, set) => { try { Object.defineProperty(o, k, {get, set, configurable: true, enumerable: true}); } catch {} };
  const wrap = (o, k, f) => { const old = o && o[k]; if (typeof old == 'function') { const n = f(old); try { Object.defineProperty(n, 'name', {value: k}); } catch {} def(o, k, n); } };
  const I = A.index, live = I.live, N = {fetch: G.fetch, URL: G.URL, XHR: G.XMLHttpRequest, Worker: G.Worker, Response: G.Response, Request: G.Request, timeout: G.setTimeout.bind(G), open: G.open, loc: G.location, make: G.URL.createObjectURL.bind(G.URL)};
  let url = new URL(/^https?:/.test(me.url) ? me.url : 'https://archive.invalid/');
  const M = {get url() { return url.href; }, set url(v) { url = new N.URL(v); }, get origin() { return url.origin; }, kind: me.kind, imports: me.imports || null};
  def(G, '__ga_me', M); def(G, '__ga_self', G);
  const base = () => { if (W) { const b = document.baseURI; if (/^https?:/.test(b)) return b; } return url.href; };
  const abs = u => { u = String(u); try { return new N.URL(u, base()).href; } catch { return u; } };
  const isWindow = t => { try { return !!W && t != null && typeof t == 'object' && t.window === t && 'postMessage' in t; } catch { return true; } };
  const isMain = W && G === G.top;
  const debug = (...x) => { (A.log ||= []).push(x.join(' ')); if (A.log.length > 500) A.log.shift(); };

  // ---- location, and names that scripts were rewritten to use
  const same = (a, b) => a.split('#')[0] == b.split('#')[0];
  const hashFor = u => N.loc.href.split('#')[0] + '#ga:' + encodeURIComponent(u).replace(/%(2F|3A|3F|3D|26|2C)/gi, decodeURIComponent);
  let state = null;
  const setHash = (to, replace) => {
    const old = url.href; url = new N.URL(to);
    if (W) {
      try { (replace ? N.replace : N.push).call(history, {__ga: url.href, s: null}, '', isMain ? hashFor(url.href) : undefined); } catch {}
      N.timeout(() => {
        const id = decodeURIComponent(url.hash.slice(1)), el = id && (document.getElementById(id) || document.getElementsByName(id)[0]);
        if (el) el.scrollIntoView(); else if (!id || id == 'top') G.scrollTo(0, 0);
        if (old != url.href) G.dispatchEvent(Object.assign(new HashChangeEvent('hashchange', {oldURL: old, newURL: url.href}), {__ga: 1}));
      });
    }
  };
  // Goes to another address: within the page, to another page of the archive, or nowhere.
  const go = (to, how = {}) => {
    to = String(to);
    if (/^\s*javascript:/i.test(to)) { (0, eval)(A.code(decodeURIComponent(to.replace(/^\s*javascript:/i, '')), base())); return true; }
    const full = abs(to);
    if (/^(blob|data|mailto|tel|sms):/i.test(full)) { if (how.user) N.open.call(G, full); return true; }
    if (!W) return false;
    if (same(full, url.href) && full.includes('#')) { setHash(full, how.replace); return true; }
    const e = A.find('GET', full, null, true);
    if (e && e.d == 1) {
      const frame = !isMain && G.frameElement;
      if (frame) { frame.setAttribute('src', full); return true; }
      A.leaving = true;
      try { (how.replace ? N.replace : N.push).call(history, {__ga: full, s: null}, '', hashFor(full)); } catch { N.loc.href = hashFor(full); }
      N.loc.reload(); return true;
    }
    if (I.links || live) { if (how.user) N.open.call(G, full, '_blank', 'noopener'); else debug('blocked', full); return false; }
    debug('left out', full);
    if (how.user) (A.notice || nothing)('This link leads out of the archive', full);
    return false;
  };
  A.go ||= {};
  const L = {};
  for (const k of ['protocol', 'host', 'hostname', 'port', 'pathname', 'search', 'hash', 'origin', 'href'])
    acc(L, k, () => url[k], v => { if (k == 'origin') return; if (k == 'href') return void go(v); const u = new N.URL(url.href); u[k] = v; k == 'hash' ? (u.href != url.href && setHash(u.href)) : u.href != url.href && go(u.href); });
  def(L, 'assign', u => void go(u)); def(L, 'replace', u => void go(u, {replace: true}));
  def(L, 'reload', () => { if (isMain) { A.leaving = true; N.loc.reload(); } else if (W && G.frameElement) A.start(G, url.href); });
  def(L, 'toString', () => url.href); def(L, 'valueOf', () => L); def(L, Symbol.toPrimitive, () => url.href); def(L, Symbol.toStringTag, 'Location');
  if (W) def(L, 'ancestorOrigins', (() => { const l = []; try { for (let w = G; w !== w.top;) { w = w.parent; l.push(w.__ga_me ? w.__ga_me.origin : 'null'); } } catch {} l.item = i => l[i] ?? null; l.contains = x => l.includes(x); return l; })());
  const locGet = {get() { return L; }, set(v) { go(v); }, configurable: true, enumerable: false};
  Object.defineProperty(G, '__ga_location', locGet);
  def(G, '__ga_key', function (k) { if (arguments.length > 1) k = arguments[arguments.length - 1]; return k === 'location' ? '__ga_location' : k === 'eval' && W ? '__ga_eval' : k; });
  def(G, '__ga_code', c => A.code(c, base()));
  // Protected scripts take their own text as the key to the rest of them, so they have to see it as it was sent.
  const text = Function.prototype.toString, own = {toString() { return this === own ? 'function toString() { [native code] }' : A.source(text.call(this)); }}.toString; def(Function.prototype, 'toString', own);
  const pureEval = G.eval; def(G, '__ga_eval', {eval(c) { return pureEval(A.code(c, base())); }}.eval);
  const Fn = G.Function, code = a => a.length ? [...a.slice(0, -1), A.code(String(a[a.length - 1]), base())] : a;
  G.Function = new Proxy(Fn, {apply: (T, me, a) => T(...code(a)), construct: (T, a, n) => Reflect.construct(T, code(a), n)}); def(Fn.prototype, 'constructor', G.Function);
  for (const k of ['setTimeout', 'setInterval']) { const old = G[k]; def(G, k, function (f, ...r) { return old.call(G, typeof f == 'string' ? A.code(f, base()) : f, ...r); }); }
  Object.defineProperty(Object.prototype, '__ga_location', {configurable: true, enumerable: false,
    get() { if (this == null) return L; if (this === G) return L; if (isWindow(this)) return this.location; return this.location; },
    set(v) { if (this === G) go(v); else if (isWindow(this)) { try { this.location.href = v; } catch {} } else this.location = v; }});
  if (W) Object.defineProperty(Document.prototype, '__ga_location', {get() { return this === document ? L : this.defaultView ? this.defaultView.__ga_location : null; }, set(v) { go(v); }, configurable: true});

  // Firefox goes by the blob's address there.
  const trace = Object.getOwnPropertyDescriptor(Error.prototype, 'stack');
  if (trace && trace.get) Object.defineProperty(Error.prototype, 'stack', {...trace, get() { const t = trace.get.call(this); return typeof t == 'string' && t.includes('blob:') ? t.replace(/blob:[^\s:)]*?[0-9a-f-]{36}/g, u => A.back.get(u) || u) : t; }});

  // Whether there is a network makes no difference here, but some pages show nothing without one.
  if (!live) { acc(Object.getPrototypeOf(G.navigator), 'onLine', () => true); G.addEventListener('offline', e => e.stopImmediatePropagation(), true); }

  // ---- messages between windows
  def(G, '__ga_send', (to, data, where, transfer) => {
    let o = where; if (o && typeof o == 'object' && !Array.isArray(o)) { transfer = o.transfer; o = o.targetOrigin; }
    if (Array.isArray(o)) { transfer = o; o = '*'; }
    try { if (o && o != '*' && o != '/' && to.__ga_me && new N.URL(o).origin != to.__ga_me.origin) return; } catch {}
    return N.post ? N.post.call(to, data, '*', transfer || []) : to.postMessage(data, '*', transfer || []);
  });
  Object.defineProperty(Object.prototype, '__ga_pm', {configurable: true, enumerable: false, writable: true, value: function (from) {
    const t = this;
    if (!t || !isWindow(t)) return t;
    return {postMessage: (a, b, c) => (from && from.__ga_send || G.__ga_send)(t, a, b, c)};
  }});
  if (W) {
    N.post = G.postMessage;
    def(G, 'postMessage', function postMessage(a, b, c) { return G.__ga_send(G, a, b, c); });
  }
  // Pages put what they don't trust into a sandboxed frame, and know its messages by their having no origin.
  if (W) try { const f = G !== G.parent && G.frameElement, t = f && f.getAttribute('data-ga-sandbox'); M.cut = typeof t == 'string' && !/allow-same-origin/i.test(t); } catch {}
  const eventOrigin = Object.getOwnPropertyDescriptor(MessageEvent.prototype, 'origin');
  acc(MessageEvent.prototype, 'origin', function () { const o = eventOrigin.get.call(this); try { const s = this.source; if (s && s.__ga_me) return s.__ga_me.cut ? 'null' : s.__ga_me.origin; } catch {} return o == 'null' || o == 'file://' ? url.origin : o; });

  // ---- the network
  const nullBody = s => s == 204 || s == 205 || s == 304 || s < 200;
  const type = e => e.t || (e.h && e.h['content-type']) || 'application/octet-stream';
  const respond = (e, method, range, wait) => {
    const h = new Headers(e.h || {}); if (e.t) h.set('content-type', e.t);
    let status = e.s || 200, body = method == 'HEAD' || nullBody(status) ? null : wait ? A.raw(e) : A.bytes(e);
    const long = b => b instanceof Blob ? b.size : b.length;
    if (body) h.set('content-length', long(body));
    const r = range && status == 200 && body && /bytes=(\d*)-(\d*)/.exec(range);
    if (r) { const n = long(body), from = r[1] ? +r[1] : n - +r[2], to = r[1] && r[2] ? Math.min(+r[2], n - 1) : n - 1; body = body instanceof Blob ? body.slice(from, to + 1) : body.subarray(from, to + 1); status = 206; h.set('content-range', `bytes ${from}-${to}/${n}`); h.set('content-length', long(body)); }
    return {status, headers: h, body, url: e.u};
  };
  const asResponse = (r, asked) => {
    const dress = x => { for (const [k, v] of [['url', r.url], ['type', 'basic'], ['redirected', r.url != asked]]) def(x, k, v); def(x, 'clone', () => dress(N.Response.prototype.clone.call(x))); return x; };
    return dress(new N.Response(r.body, {status: r.status, headers: r.headers}));
  };
  const given = u => A.given.get(u.split('#')[0]);
  const textOf = async b => b == null ? null : typeof b == 'string' ? b : b instanceof URLSearchParams ? String(b) : b instanceof Blob ? await b.text() : b instanceof ArrayBuffer || ArrayBuffer.isView(b) ? new TextDecoder().decode(b) : null;
  def(G, 'fetch', async function fetch(input, init) {
    const q = input instanceof N.Request ? input : null, u = q ? q.url : abs(input);
    const signal = init?.signal || q?.signal; if (signal?.aborted) throw signal.reason;
    if (/^(blob|data):/i.test(u)) { const b = given(u); return b ? new N.Response(b, {headers: {'content-type': b.type}}) : N.fetch.call(G, u); }
    const method = (init?.method || q?.method || 'GET').toUpperCase();
    const body = method == 'GET' || method == 'HEAD' ? null : init?.body != null ? await textOf(init.body) : q ? await q.clone().text() : null;
    const e = A.find(method, u, body);
    if (e) { const range = new Headers(init?.headers || q?.headers || {}).get('range'); return asResponse(respond(e, method, range, true), u); }
    if (live) return N.fetch.call(G, q || u, init);
    debug('missing', method, u); throw new TypeError('Failed to fetch');
  });
  if (!W) { // relative addresses in a worker would be taken from its blob:
    def(G, 'Request', class Request extends N.Request { constructor(i, o) { super(typeof i == 'string' || i instanceof N.URL ? abs(i) : i, o); } });
  }
  class XHR extends EventTarget {
    constructor() { super(); this.upload = new EventTarget; this._ = {h: {}, state: 0, status: 0, headers: null, body: null, url: '', type: '', mime: '', text: null, id: 0}; this.timeout = 0; this.withCredentials = false; }
    get readyState() { return this._.state; } get status() { return this._.status; } get statusText() { return this._.status == 200 ? 'OK' : ''; } get responseURL() { return this._.url; }
    get responseType() { return this._.type; } set responseType(v) { if (['', 'text', 'json', 'blob', 'arraybuffer', 'document'].includes(v)) { this._.type = v; } }
    get responseText() { const _ = this._; if (_.type && _.type != 'text') throw new DOMException("The value is only accessible if the object's 'responseType' is '' or 'text'", 'InvalidStateError'); return _.state < 3 || !_.body ? '' : _.text ??= this._decode(); }
    get response() {
      const _ = this._; if (!_.type || _.type == 'text') return this.responseText;
      if (_.state != 4 || !_.body) return null;
      return _.value ??= _.type == 'arraybuffer' ? (_.own ? _.body : _.body.slice()).buffer : _.type == 'blob' ? new Blob([_.body], {type: _.mime || _.headers.get('content-type') || ''}) : _.type == 'json' ? (() => { try { return JSON.parse(new TextDecoder().decode(_.body)); } catch { return null; } })() : this._xml();
    }
    get responseXML() { return this._.state == 4 && this._.body && typeof DOMParser != 'undefined' ? this._.xml ??= this._xml() : null; }
    _xml() { try { const t = this._.mime || this._.headers.get('content-type') || ''; return new DOMParser().parseFromString(this._decode(), /html/.test(t) ? 'text/html' : 'text/xml'); } catch { return null; } }
    _decode() { const c = /charset=["']?([\w-]+)/i.exec(this._.mime || this._.headers.get('content-type') || ''); let d; try { d = new TextDecoder(c ? c[1] : 'utf-8'); } catch { d = new TextDecoder; } const b = this._.body;
      if (c && /x-user-defined/i.test(c[1])) { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...Array.from(b.subarray(i, i + 8192), x => x > 127 ? 0xF700 + x : x)); return s; } return d.decode(b); }
    open(method, u, async = true) { this._.id++; Object.assign(this._, {method: String(method).toUpperCase(), ask: abs(u), async: async !== false, h: {}, status: 0, headers: null, body: null, text: null, value: null, xml: null, url: '', state: 1}); this._fire('readystatechange'); }
    setRequestHeader(k, v) { this._.h[String(k).toLowerCase()] = v; }
    overrideMimeType(m) { this._.mime = m; }
    getResponseHeader(k) { return this._.headers ? this._.headers.get(k) : null; }
    getAllResponseHeaders() { let s = ''; if (this._.headers) for (const [k, v] of this._.headers) s += k + ': ' + v + '\r\n'; return s; }
    abort() { const _ = this._; _.id++; if (_.state > 0 && _.state < 4 && _.sent) { _.state = 4; _.status = 0; _.body = null; this._fire('readystatechange'); this._fire('abort', 1); this._fire('loadend', 1); } _.state = 0; _.sent = false; }
    _fire(t, p) { const n = this._.body ? this._.body.length : 0; const e = p ? new ProgressEvent(t, {lengthComputable: n > 0, loaded: n, total: n}) : new Event(t); this.dispatchEvent(e); }
    _finish(r) {
      const _ = this._; _.sent = false;
      if (!r) { _.state = 4; _.status = 0; if (!_.async) throw new DOMException(`Failed to execute 'send' on 'XMLHttpRequest': Failed to load '${_.ask}'.`, 'NetworkError'); this._fire('readystatechange'); this._fire('error', 1); this._fire('loadend', 1); return; }
      _.status = r.status; _.headers = r.headers; _.url = r.url; _.body = r.body || new Uint8Array(0); _.own = r.own;
      if (_.async) { const id = _.id; for (const s of [2, 3]) { _.state = s; this._fire('readystatechange'); if (_.id != id) return; } this._fire('progress', 1); if (_.id != id) return; }
      _.state = 4; this._fire('readystatechange'); this._fire('load', 1); this._fire('loadend', 1);
    }
    send(body) {
      const _ = this._, id = _.id; if (_.state != 1) throw new DOMException("The object's state must be OPENED.", 'InvalidStateError');
      _.sent = true;
      const get = _.method == 'GET' || _.method == 'HEAD';
      const outside = async () => { const r = await N.fetch.call(G, given(_.ask) ? N.make(given(_.ask)) : _.ask, {method: _.method, headers: _.h, body: get ? undefined : body}); return {status: r.status, headers: r.headers, url: _.ask, body: new Uint8Array(await r.arrayBuffer())}; };
      const special = /^(blob|data):/i.test(_.ask);
      if (!_.async) {
        if (special) { const b = given(_.ask), x = new N.XHR; x.open('GET', b ? N.make(b) : _.ask, false); if (W) x.overrideMimeType('text/plain; charset=x-user-defined'); else x.responseType = 'arraybuffer'; x.send(); return this._finish({status: 200, headers: new Headers({'content-type': b ? b.type : ''}), url: _.ask, body: W ? Uint8Array.from(x.responseText, c => c.charCodeAt(0)) : new Uint8Array(x.response)}); }
        const e = A.find(_.method, _.ask, typeof body == 'string' ? body : null); if (!e) debug('missing', _.method, _.ask);
        return this._finish(e ? respond(e, _.method, _.h.range) : null);
      }
      this._fire('loadstart', 1);
      (async () => {
        let r = null;
        if (special) r = await outside();
        else { const e = A.find(_.method, _.ask, get ? null : await textOf(body)); if (e) { r = respond(e, _.method, _.h.range, true); if (r.body instanceof Blob) { if (_.type == 'blob') { _.value = r.body.slice(0, r.body.size, _.mime || r.headers.get('content-type') || ''); r.body = {length: r.body.size}; } else { r.body = new Uint8Array(await r.body.arrayBuffer()); r.own = true; } } } else if (live) r = await outside(); else debug('missing', _.method, _.ask); }
        await new Promise(f => N.timeout(f)); return r;
      })().catch(() => null).then(r => { if (_.id == id && _.sent) this._finish(r); });
    }
  }
  for (const [i, k] of ['UNSENT', 'OPENED', 'HEADERS_RECEIVED', 'LOADING', 'DONE'].entries()) { def(XHR, k, i); def(XHR.prototype, k, i); }
  const handlers = (P, list) => { for (const t of list) { const k = Symbol(t); acc(P, 'on' + t, function () { return this[k]?.f || null; }, function (f) { if (this[k]) this.removeEventListener(t, this[k].l); this[k] = typeof f == 'function' ? {f, l: e => { if (f.call(this, e) === false) e.preventDefault(); }} : null; if (this[k]) this.addEventListener(t, this[k].l); }); } };
  handlers(XHR.prototype, ['readystatechange', 'loadstart', 'progress', 'abort', 'error', 'load', 'timeout', 'loadend']);
  if (N.XHR) { Object.defineProperty(XHR, 'name', {value: 'XMLHttpRequest'}); def(G, 'XMLHttpRequest', XHR); }
  if (!live) {
    class Socket extends EventTarget { constructor(u) { super(); this.url = abs(u).replace(/^http/, 'ws'); this.readyState = 0; this.bufferedAmount = 0; this.protocol = this.extensions = ''; this.binaryType = 'blob'; N.timeout(() => { this.readyState = 3; this.dispatchEvent(new Event('error')); this.dispatchEvent(new CloseEvent('close', {code: 1006, wasClean: false})); }, 50); } send() { if (this.readyState == 0) throw new DOMException('Still in CONNECTING state.', 'InvalidStateError'); } close() { this.readyState = 3; } }
    class Source extends EventTarget { constructor(u) { super(); this.url = abs(u); this.readyState = 0; this.withCredentials = false; N.timeout(() => { this.readyState = 2; this.dispatchEvent(new Event('error')); }, 50); } close() { this.readyState = 2; } }
    handlers(Socket.prototype, ['open', 'message', 'error', 'close']); handlers(Source.prototype, ['open', 'message', 'error']);
    for (const [C, n, names] of [[Socket, 'WebSocket', ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']], [Source, 'EventSource', ['CONNECTING', 'OPEN', 'CLOSED']]]) { names.forEach((k, i) => { def(C, k, i); def(C.prototype, k, i); }); Object.defineProperty(C, 'name', {value: n}); if (G[n]) def(G, n, C); }
    if (G.navigator) def(Object.getPrototypeOf(navigator), 'sendBeacon', () => true);
  }

  // ---- blobs, modules and workers
  if (!G.URL.__ga_make) {
    def(G.URL, '__ga_make', N.make);
    wrap(G.URL, 'createObjectURL', old => function (b) { const u = old.call(N.URL, b); if (b instanceof Blob) A.given.set(u, b); return u; });
    wrap(G.URL, 'revokeObjectURL', old => function (u) { N.timeout(() => { A.given.delete(u); old.call(N.URL, u); }, 20000); });
  }
  // What a module's name for another stands for: an address, or a name from the page's import map.
  const resolve = (from, spec) => {
    if (/^(\.{0,2}\/|[a-z][a-z0-9+.-]*:)/i.test(spec)) return new N.URL(spec, /^https?:/.test(from) ? from : base()).href;
    const m = M.imports || {}; if (m[spec]) return m[spec];
    const k = Object.keys(m).filter(k => k.endsWith('/') && spec.startsWith(k)).sort((a, b) => b.length - a.length)[0]; return k ? m[k] + spec.slice(k.length) : null;
  };
  def(G, '__ga_resolve', from => spec => { const u = resolve(from, String(spec)); if (u == null) throw new TypeError(`Failed to resolve module specifier '${spec}'`); return u; });
  def(G, '__ga_import', async (from, spec, options) => {
    spec = String(spec);
    const full = resolve(from, spec) ?? spec;
    const e = /^https?:/.test(full) && A.find('GET', full);
    if (e) return import(W ? A.toURL(e) : A.module(e));
    if (/^https?:/.test(full) && !live) { debug('missing module', full); throw new TypeError('Failed to fetch dynamically imported module: ' + full); }
    return options ? import(full, options) : import(full);
  });
  // What a worker needs to go on with: the files as blobs, which are cheap to hand over.
  const luggage = u => ({index: I, blobs: A.blobs.map((_, i) => A.blob(i)), given: [...A.given], me: {kind: 'worker', url: u, imports: M.imports, fake: M.fake || null}, src: A.src});
  A.luggage = luggage;
  if (N.Worker) {
    const start = `(()=>{let q=[];const h=e=>{e.stopImmediatePropagation();if(e.data&&e.data.__ga){const d=e.data.__ga;(0,eval)(d.src);const A=GA_archive(d.index,d.blobs);A.src=d.src;for(const[u,b]of d.given)A.given.set(u,b);GA_install(A,d.me);
if(d.shared){let f=null;Object.defineProperty(self,'onconnect',{get:()=>f,set:v=>{if(f)removeEventListener('connect',f);f=v;if(v)addEventListener('connect',v)}});addEventListener('message',e=>{if(e.data&&e.data.__ga_connect){e.stopImmediatePropagation();dispatchEvent(new MessageEvent('connect',{data:'',ports:[...e.ports],source:e.ports[0]}))}})}
const done=()=>{removeEventListener('message',h,true);const l=q;q=null;for(const m of l)dispatchEvent(new MessageEvent('message',{data:m.data,ports:[...m.ports]}))};GA_run(A,d).then(done,x=>{done();setTimeout(()=>{throw x})})}else if(q)q.push(e)};addEventListener('message',h,true)})()`;
    let boot;
    class Worker extends N.Worker {
      constructor(u, o = {}) {
        const full = abs(u);
        super(boot ||= N.make(new Blob([start], {type: 'text/javascript;charset=utf-8'})), {name: o.name || ''});
        const d = luggage(/^blob:|^data:/.test(full) ? url.href : full); d.main = full; d.module = o.type == 'module'; d.shared = !!o.__ga_shared;
        super.postMessage({__ga: d});
      }
    }
    const Fake = A.Threads && A.Threads(G, A, abs, luggage);
    def(G, 'Worker', Fake || Worker);
    // One worker for all that ask for the same script and name, with a port for each.
    if (G.SharedWorker) def(G, 'SharedWorker', class SharedWorker extends EventTarget {
      constructor(u, o) {
        super(); if (typeof o != 'object' || !o) o = {name: o === undefined ? '' : String(o)};
        const k = abs(u) + '\n' + (o.name || ''), all = A.shared ||= new Map; let w = all.get(k); if (!w) all.set(k, w = new Worker(u, {...o, __ga_shared: true}));
        const c = new MessageChannel; def(this, 'port', c.port1); this.onerror = null; w.addEventListener('error', e => { const x = new ErrorEvent('error', {message: e.message}); this.dispatchEvent(x); if (typeof this.onerror == 'function') this.onerror(x); });
        w.postMessage({__ga_connect: 1}, [c.port2]);
      }
    });
  }
  if (!W && G.importScripts) {
    N.importScripts = G.importScripts;
    def(G, 'importScripts', (...list) => { for (const u of list) { const f = abs(u), b = given(f), e = !b && A.find('GET', f); if (!b && !e) { if (/^https?:/.test(f) && !live) { debug('missing', f); throw new DOMException(`The script at '${f}' failed to load.`, 'NetworkError'); } N.importScripts.call(G, f); } else N.importScripts.call(G, b ? N.make(b) : A.toURL(e)); } });
  }
  if (typeof FontFace != 'undefined') def(G, 'FontFace', class FontFace extends G.FontFace { constructor(n, s, d) { super(n, typeof s == 'string' ? A.css(s, base()) : s, d); } });
  if (W && typeof AudioWorklet != 'undefined') wrap(Worklet.prototype, 'addModule', old => function (u, o) {
    const f = abs(u), e = A.find('GET', f), b = given(f);
    const send = async t => old.call(this, 'data:text/javascript;charset=utf-8,' + encodeURIComponent(t), o);
    return e ? send(A.text(e)) : b ? b.text().then(send) : old.call(this, f, o);
  });

  // ---- storage. Every file:// page shares one, so names are kept apart by archive and site.
  const mark = 'ga:' + I.id + ':' + url.host + ':';
  const storage = name => {
    let real = null; try { real = G[name]; real.getItem('x'); } catch { real = null; }
    const mem = (A.mem ||= {})[name + url.host] ||= new Map;
    const S = real ? {get: k => real.getItem(mark + k), set: (k, v) => real.setItem(mark + k, v), del: k => real.removeItem(mark + k), keys: () => Object.keys(real).filter(k => k.startsWith(mark)).map(k => k.slice(mark.length))} : {get: k => mem.has(k) ? mem.get(k) : null, set: (k, v) => mem.set(k, v), del: k => mem.delete(k), keys: () => [...mem.keys()]};
    const api = {getItem: k => S.get(String(k)), setItem: (k, v) => S.set(String(k), String(v)), removeItem: k => S.del(String(k)), clear: () => S.keys().forEach(S.del), key: i => S.keys()[i] ?? null};
    const P = new Proxy(Object.create(G.Storage ? Storage.prototype : {}), {
      get: (t, k) => k == 'length' ? S.keys().length : typeof k == 'symbol' ? t[k] : Object.hasOwn(api, k) ? api[k] : S.get(k) ?? (k in Object.prototype ? Object.prototype[k] : undefined),
      set: (t, k, v) => (S.set(String(k), String(v)), true), deleteProperty: (t, k) => (S.del(String(k)), true), has: (t, k) => Object.hasOwn(api, k) || S.get(String(k)) != null,
      ownKeys: () => S.keys(), getOwnPropertyDescriptor: (t, k) => { const v = typeof k == 'string' ? S.get(k) : null; return v == null ? undefined : {value: v, writable: true, enumerable: true, configurable: true}; }});
    acc(G, name, () => P);
  };
  if (W) { storage('localStorage'); storage('sessionStorage'); }
  if (typeof IDBFactory != 'undefined') { for (const k of ['open', 'deleteDatabase']) wrap(IDBFactory.prototype, k, old => function (n, ...r) { return old.call(this, mark + n, ...r); }); wrap(IDBFactory.prototype, 'databases', old => async function () { return (await old.call(this)).filter(d => d.name.startsWith(mark)).map(d => ({...d, name: d.name.slice(mark.length)})); }); }
  { // The cache API isn't there for files; a small one in memory does.
    const stores = (A.stores ||= new Map), K = r => abs(r && r.url || r);
    const cache = m => ({match: async r => m.get(K(r))?.clone(), matchAll: async r => r ? [m.get(K(r))?.clone()].filter(Boolean) : [...m.values()].map(x => x.clone()), put: async (r, s) => void m.set(K(r), s.clone()), delete: async r => m.delete(K(r)), keys: async () => [...m.keys()].map(u => new N.Request(u)), add: async r => void m.set(K(r), await G.fetch(r)), addAll: async l => { for (const r of l) m.set(K(r), await G.fetch(r)); }});
    const get = n => cache(stores.get(n) || stores.set(n, new Map).get(n));
    acc(G, 'caches', () => ({open: async n => get(n), has: async n => stores.has(n), delete: async n => stores.delete(n), keys: async () => [...stores.keys()], match: async r => { for (const n of stores.keys()) { const x = await get(n).match(r); if (x) return x; } }}));
  }
  if (I.threads != 'off' && A.fakeThreads && A.shareable) { acc(G, 'crossOriginIsolated', () => true); if (!G.SharedArrayBuffer) def(G, 'SharedArrayBuffer', A.shareable(G)); }
  if (!W) { def(G, 'origin', url.origin); return; }

  // ==== the rest is for windows
  acc(G, 'origin', () => url.origin, nothing);
  const D = Document.prototype;
  // The archive's own page is in windows-1252, which neither scripts nor the addresses of links may notice.
  for (const k of ['characterSet', 'charset', 'inputEncoding']) { const o = Object.getOwnPropertyDescriptor(D, k); if (o) Object.defineProperty(D, k, {...o, get() { const v = o.get.call(this); return v == 'windows-1252' ? 'UTF-8' : v; }}); }
  for (const P of [HTMLAnchorElement.prototype, HTMLAreaElement.prototype]) for (const k of ['href', 'search', 'toString']) {
    const o = Object.getOwnPropertyDescriptor(P, k), old = o && (o.get || o.value); if (!old) continue;
    const now = function () { const a = Element.prototype.getAttribute.call(this, 'href'); if (a && /\?.*[^\0-\x7f]/.test(a)) try { const u = new URL(a, this.baseURI); return k == 'search' ? u.search : u.href; } catch {} return old.call(this); };
    Object.defineProperty(P, k, o.get ? {...o, get: now} : {...o, value: now});
  }
  acc(D, 'URL', function () { return this === document ? url.href : 'about:blank'; }); acc(D, 'documentURI', () => url.href);
  acc(D, 'domain', () => url.hostname, nothing); acc(D, 'referrer', () => { try { return isMain ? A.referrer || '' : G.parent.__ga_me ? G.parent.__ga_me.origin + '/' : ''; } catch { return ''; } });
  acc(D, 'cookie', () => [...A.jar].map(([k, v]) => k ? k + '=' + v : v).join('; '), v => { const [first, ...rest] = String(v).split(';'), i = first.indexOf('='), k = i < 0 ? '' : first.slice(0, i).trim(), w = first.slice(i + 1).trim(); let gone = false; for (const r of rest) { const [n, x = ''] = r.trim().split('='); if (/^max-age$/i.test(n)) gone = +x <= 0; else if (/^expires$/i.test(n)) gone = Date.parse(x) < Date.now(); } gone ? A.jar.delete(k) : A.jar.set(k, w); });
  const H = History.prototype, S0 = Object.getOwnPropertyDescriptor(H, 'state').get; N.push = H.pushState; N.replace = H.replaceState;
  const unpack = s => s && typeof s == 'object' && '__ga' in s ? s.s : s;
  acc(H, 'state', function () { return unpack(S0.call(this)); });
  for (const [k, old] of [['pushState', N.push], ['replaceState', N.replace]]) def(H, k, function (s, t, u) {
    const to = u == null ? url.href : abs(u); if (new N.URL(to).origin != url.origin) throw new DOMException(`A history state object with URL '${to}' cannot be created in a document with origin '${url.origin}'.`, 'SecurityError');
    old.call(this, {__ga: to, s}, '', isMain ? hashFor(to) : undefined); url = new N.URL(to);
  });
  const P0 = Object.getOwnPropertyDescriptor(PopStateEvent.prototype, 'state').get; acc(PopStateEvent.prototype, 'state', function () { return unpack(P0.call(this)); });
  if (G.navigator && 'serviceWorker' in navigator) { const sw = Object.assign(new EventTarget, {controller: null, ready: new Promise(nothing), oncontrollerchange: null, onmessage: null, startMessages: nothing, register: async () => { throw new DOMException('Service workers are off in an archive', 'SecurityError'); }, getRegistration: async () => undefined, getRegistrations: async () => []}); acc(Object.getPrototypeOf(navigator), 'serviceWorker', () => sw); }
  def(G, 'open', function open(u, target, f) {
    if (!u || u == 'about:blank') return null;
    const full = abs(u); if (/^(blob|data):/.test(full)) return N.open.call(G, full, target, f);
    if (/^_(self|top|parent)$/.test(target || '')) { go(full); return G; }
    const e = A.find('GET', full, null, true);
    if (e && e.d == 1) return N.open.call(G, hashFor(full), target, f);
    if (I.links || live) return N.open.call(G, full, target, f);
    debug('left out', full); (A.notice || nothing)('This link leads out of the archive', full); return null;
  });

  // ---- elements
  const E = Element.prototype, get = E.getAttribute, set = E.setAttribute, has = E.hasAttribute, del = E.removeAttribute, setNS = E.setAttributeNS;
  const shadow = n => 'data-ga-' + n.replace(':', '-');
  const assign = (el, name, value, native) => {
    const tag = el.localName, n = name.toLowerCase();
    if (/^on/.test(n)) return native(A.code(String(value), base()));
    if (n == 'integrity' || n == 'crossorigin' || n == 'nonce') return;
    if (tag == 'iframe' || tag == 'frame') {
      if (n == 'sandbox') return void set.call(el, 'data-ga-sandbox', value);
      if (n == 'allow') return native(A.allow(value));
      if (n == 'srcdoc') return native(A.frameBoot.replace('.frame(', '.adopt(') + A.html(value, base()));
      if (n == 'src') {
        const full = abs(value);
        if (!/^https?:/.test(full)) { del.call(el, 'data-ga-src'); if (get.call(el, 'srcdoc') != null) del.call(el, 'srcdoc'); return native(value); }
        if (!has.call(el, 'allow')) set.call(el, 'allow', A.allow(''));
        set.call(el, 'data-ga-src', value); return set.call(el, 'srcdoc', A.frameBoot + '<!--' + (A.turn = (A.turn || 0) + 1) + '-->');
      }
      return native(value);
    }
    if (n == 'style' && /url\(/i.test(value)) return native(A.css(value, base()));
    if (tag == 'link' && n == 'href' && /canonical|alternate/i.test(el.rel) && !/stylesheet/i.test(el.rel)) return native(value);
    const to = A.attribute(tag, n, value, base());
    if (to === undefined) { if (A.watches(tag, n)) del.call(el, shadow(n)); return native(value); }
    set.call(el, shadow(n), value); native(to);
  };
  def(E, 'setAttribute', function setAttribute(n, v) { n = String(n); v = v == null ? String(v) : typeof v == 'object' && !(v instanceof String) ? String(v) : String(v); return assign(this, n, v, x => set.call(this, n, x)); });
  def(E, 'setAttributeNS', function setAttributeNS(ns, n, v) { n = String(n); v = String(v); return assign(this, n, v, x => setNS.call(this, ns, n, x)); });
  def(E, 'getAttribute', function getAttribute(n) { const s = shadow(String(n).toLowerCase()); return has.call(this, s) ? get.call(this, s) : get.call(this, n); });
  def(E, 'removeAttribute', function removeAttribute(n) { const s = shadow(String(n).toLowerCase()); if (has.call(this, s)) { del.call(this, s); if (/^i?frame$/.test(this.localName) && s == 'data-ga-src') del.call(this, 'srcdoc'); } return del.call(this, n); });
  wrap(E, 'hasAttribute', old => function (n) { return old.call(this, n) || old.call(this, shadow(String(n).toLowerCase())); });
  for (const [C, k, multi] of [['HTMLImageElement', 'src'], ['HTMLScriptElement', 'src'], ['HTMLSourceElement', 'src'], ['HTMLMediaElement', 'src'], ['HTMLTrackElement', 'src'], ['HTMLEmbedElement', 'src'], ['HTMLInputElement', 'src'], ['HTMLIFrameElement', 'src'], ['HTMLFrameElement', 'src'],
    ['HTMLObjectElement', 'data'], ['HTMLVideoElement', 'poster'], ['HTMLLinkElement', 'href'], ['HTMLImageElement', 'srcset', 1], ['HTMLSourceElement', 'srcset', 1], ['HTMLIFrameElement', 'srcdoc', 1]]) {
    const P = G[C]?.prototype, d = P && Object.getOwnPropertyDescriptor(P, k); if (!d) continue;
    acc(P, k, function () { const s = get.call(this, shadow(k)); return s == null ? d.get.call(this) : multi ? s : abs(s); }, function (v) { this.setAttribute(k, v); });
  }
  const mapped = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'currentSrc');
  if (mapped) acc(HTMLImageElement.prototype, 'currentSrc', function () { const u = mapped.get.call(this); return A.back.get(u) || u; });
  if (G.Audio) { const O = G.Audio; def(G, 'Audio', function Audio(u) { const a = new O; if (u !== undefined) { a.preload = 'auto'; a.src = u; } return a; }); G.Audio.prototype = O.prototype; }
  const markup = v => A.html(String(v), base());
  for (const [P, k] of [[E, 'innerHTML'], [E, 'outerHTML'], [ShadowRoot.prototype, 'innerHTML']]) {
    const d = Object.getOwnPropertyDescriptor(P, k); if (!d) continue;
    acc(P, k, function () { return A.unhtml(d.get.call(this)); }, function (v) { const t = this.localName; d.set.call(this, v == null ? '' : k == 'innerHTML' && t == 'script' ? v : k == 'innerHTML' && t == 'style' ? A.css(String(v), base()) : markup(v)); });
  }
  wrap(E, 'insertAdjacentHTML', old => function (p, v) { return old.call(this, p, markup(v)); });
  wrap(E, 'setHTMLUnsafe', old => function (v, o) { return old.call(this, markup(v), o); });
  wrap(Range.prototype, 'createContextualFragment', old => function (v) { return old.call(this, markup(v)); });
  wrap(DOMParser.prototype, 'parseFromString', old => function (v, t) { return old.call(this, t == 'text/html' ? markup(v) : v, t); });
  N.write = D.write; N.docOpen = D.open; N.docClose = D.close; M.N = N;
  def(D, 'write', function write(...x) { return N.write.call(this, markup(x.join(''))); }); def(D, 'writeln', function writeln(...x) { return N.write.call(this, markup(x.join('')) + '\n'); });
  def(D, 'open', function open(...x) { if (x.length > 2) return G.open(...x); const r = N.docOpen.call(this); if (this === document) M.attach(); return r; });
  const query = s => /\[\s*(src|href|srcset|data|poster)\s*[~|^$*]?=/i.test(s) ? s.replace(/\[\s*(src|href|srcset|data|poster)(\s*[~|^$*]?=\s*(?:"[^"]*"|'[^']*'|[^\]]*)\s*)\]/gi, (all, n, r) => `:is(${all},[data-ga-${n.toLowerCase()}${r}])`) : s;
  for (const P of [E, D, DocumentFragment.prototype]) for (const k of ['querySelector', 'querySelectorAll', 'matches', 'closest']) wrap(P, k, old => function (s) { return old.call(this, query(String(s))); });
  // A frame that a script looks into has to know the same names as this window.
  for (const k of ['contentWindow', 'contentDocument']) { const d = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, k); acc(HTMLIFrameElement.prototype, k, function () { const v = d.get.call(this); try { const w = k == 'contentWindow' ? v : v?.defaultView; if (w && !w.__ga_me && w.document) A.adopt(w); } catch {} return v; }); }
  for (const k of ['insertRule', 'replace', 'replaceSync']) wrap(CSSStyleSheet.prototype, k, old => function (t, ...r) { return old.call(this, A.css(String(t), base()), ...r); });
  wrap(CSSStyleDeclaration.prototype, 'setProperty', old => function (k, v, ...r) { return old.call(this, k, typeof v == 'string' && v.includes('url(') ? A.css(v, base()) : v, ...r); });
  const fixStyle = s => { const t = s.textContent; if (/url\(|@import/i.test(t)) { const n = A.css(t, base()); if (n != t) s.textContent = n; } };
  const fixLook = t => { const s = get.call(t, 'style'); if (s && s.includes('url(')) { const n = A.css(s, base()); if (n != s) set.call(t, 'style', n); } };
  const watch = new MutationObserver(list => {
    for (const m of list) {
      if (m.type == 'attributes') { fixLook(m.target); continue; }
      if (m.target.localName == 'style') fixStyle(m.target);
      for (const x of m.addedNodes) if (x.localName == 'style') fixStyle(x); else if (x.nodeType == 1) { fixLook(x); if (x.firstElementChild) for (const s of x.querySelectorAll('style,[style*="url("]')) s.localName == 'style' ? fixStyle(s) : fixLook(s); }
    }
  });
  // A style sheet starts to load the moment it is inserted, so it is mapped before that.
  const fixScript = s => { if (!has.call(s, 'src') && A.script.test(get.call(s, 'type') || '')) { const t = s.textContent, n = A.code(t, base()); if (n != t) s.textContent = n; } };
  const early = x => { if (x && x.nodeType == 1) fixLook(x); if (x && x.localName == 'style') fixStyle(x); else if (x && x.localName == 'script') fixScript(x); else if (x && x.firstElementChild && (x.nodeType == 11 || x.nodeType == 1)) for (const s of x.querySelectorAll('style,script')) s.localName == 'style' ? fixStyle(s) : fixScript(s); };
  for (const k of ['appendChild', 'insertBefore', 'replaceChild']) wrap(Node.prototype, k, old => function (x, y) { early(x); return arguments.length < 2 ? old.call(this, x) : old.call(this, x, y); });
  for (const P of [E, D, DocumentFragment.prototype]) for (const k of ['append', 'prepend', 'before', 'after', 'replaceWith', 'replaceChildren']) wrap(P, k, old => function (...l) { l.forEach(early); return old.apply(this, l); });
  wrap(E, 'attachShadow', old => function (o) { const r = old.call(this, o); watch.observe(r, {childList: true, subtree: true, attributes: true, attributeFilter: ['style']}); return r; });

  if (navigator.getGamepads) wrap(Object.getPrototypeOf(navigator), 'getGamepads', old => function () { try { return old.call(this); } catch { return []; } });

  // ---- links and forms
  const follow = (full, target, user) => {
    if (target == '_blank') return void G.open(full, '_blank');
    let w = G; try { if (target == '_top') w = G.top; else if (target == '_parent') w = G.parent; else if (target && target != '_self') { const f = document.getElementsByName(target)[0]; if (f && f.localName == 'iframe') return void f.setAttribute('src', full); } } catch {}
    (w.__ga_go || G.__ga_go)(full, {user});
  };
  def(G, '__ga_go', go);
  const onClick = e => {
    if (e.defaultPrevented || e.button) return;
    const a = e.composedPath().find(x => x.nodeType == 1 && (x.localName == 'a' || x.localName == 'area') && (get.call(x, 'href') ?? get.call(x, 'xlink:href')) != null); if (!a) return;
    const raw = get.call(a, 'href') ?? get.call(a, 'xlink:href'), full = abs(raw.trim());
    if (/^(mailto|tel|sms|blob|data):/i.test(full)) return;
    e.preventDefault();
    if (/^javascript:/i.test(raw.trim())) { try { go(raw); } catch (x) { console.error(x); } return; }
    if (a.hasAttribute('download')) { const x = A.find('GET', full); if (x) { const d = document.createElement('a'); d.href = A.toURL(x); d.download = a.download || full.split(/[?#]/)[0].split('/').pop(); d.click(); return; } }
    follow(full, e.ctrlKey || e.metaKey ? '_blank' : get.call(a, 'target') || document.querySelector('base[target]')?.target, true);
  };
  const submit = (f, by) => {
    const to = new N.URL(abs(by?.getAttribute('formaction') || get.call(f, 'action') || url.href.split('#')[0]));
    if ((by?.getAttribute('formmethod') || get.call(f, 'method') || 'get').toLowerCase() == 'get') { to.search = new URLSearchParams([...new FormData(f, by && by.form == f ? by : undefined)].filter(x => typeof x[1] == 'string')); follow(to.href, get.call(f, 'target'), true); }
    else (A.notice || nothing)('Forms need the original site', to.href);
  };
  def(HTMLFormElement.prototype, 'submit', function () { submit(this); });
  const onPop = e => { const s = P0.call(e); if (s && s.__ga) { const old = url.href; if (!same(s.__ga, old)) { const x = A.find('GET', s.__ga, null, true); if (isMain && x && x.d == 1 && M.doc && x !== M.doc) { A.leaving = true; N.loc.reload(); return; } } url = new N.URL(s.__ga); if (old != s.__ga && same(old, s.__ga)) N.timeout(() => G.dispatchEvent(Object.assign(new HashChangeEvent('hashchange', {oldURL: old, newURL: s.__ga}), {__ga: 1}))); } };
  // document.open() drops every listener, so these are added again after each.
  M.attach = () => {
    G.addEventListener('popstate', onPop, true);
    G.addEventListener('hashchange', e => { if (!e.__ga && isMain) e.stopImmediatePropagation(); }, true);
    G.addEventListener('click', onClick); G.addEventListener('auxclick', e => { if (e.button == 1) { const a = e.composedPath().find(x => x.localName == 'a' && x.href); if (a) { e.preventDefault(); follow(abs(get.call(a, 'href') || ''), '_blank', true); } } });
    G.addEventListener('submit', e => { if (e.defaultPrevented) return; e.preventDefault(); submit(e.target, e.submitter); });
    document.addEventListener('load', e => { const f = e.target; if (f.localName == 'iframe' && has.call(f, 'data-ga-src') && !f.__ga_ready) e.stopImmediatePropagation(); }, true);
    watch.disconnect(); watch.observe(document, {childList: true, subtree: true, attributes: true, attributeFilter: ['style']});
  };
  // The last line of defence: whatever still tries to leave the page is stopped.
  if (G.navigation && navigation.addEventListener) navigation.addEventListener('navigate', e => { if (e.hashChange || e.destination.sameDocument || e.navigationType == 'reload' || A.leaving || e.downloadRequest != null) return; const u = e.destination.url; if (/^(blob|about|data):/.test(u)) return; if (e.cancelable) e.preventDefault(); debug('stopped', u); });
}

// Runs a worker's main script, once everything is in place.
async function GA_run(A, d) {
  const own = A.given.get(d.main), e = own ? null : A.find('GET', d.main);
  if (d.module) { await import(own ? URL.__ga_make(own) : e ? A.module(e) : d.main); return; }
  if (own) importScripts(URL.__ga_make(new Blob([A.code(await own.text(), d.me.url)], {type: 'text/javascript;charset=utf-8'})));
  else importScripts(d.main);
}

// Unpacks what was packed with Vellum. That takes a while, so the browser keeps the outcome for the next time.
async function GA_unpack(index, blobs, read, show, bar) {
  const ids = index.packed, sizes = ids.map(i => index.sizes[i]), total = sizes.reduce((a, b) => a + b, 0);
  const ask = r => new Promise((f, j) => { r.onsuccess = () => f(r.result); r.onerror = r.onblocked = () => j(r.error); });
  let db, all;
  try {
    const r = indexedDB.open('grand-archiver-unpacked', 1); r.onupgradeneeded = () => { r.result.createObjectStore('files'); r.result.createObjectStore('used'); };
    db = await Promise.race([ask(r), new Promise(f => setTimeout(f, 3000))]);
    const b = db && await ask(db.transaction('files').objectStore('files').get(index.key)); if (b && b.size == total) all = new Uint8Array(await b.arrayBuffer());
  } catch {}
  if (!all) {
    show.textContent = 'Unpacking. The next time will be quicker.'; const from = performance.now();
    const packs = []; for (let i = 0; i < index.packs; i++) packs.push(read('p' + i));
    const wasm = await new Response(new Blob([read('wasm')]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
    const parts = await Vellum.unpack(packs, wasm, x => bar.style.width = x * 100 + '%');
    all = new Uint8Array(total); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
    if (at != total) throw Error('it is damaged');
    // Kept up to 400 MB, the oldest going first.
    if (db && performance.now() - from > 1500 && total < 2e8) try {
      const t = db.transaction(['files', 'used'], 'readwrite'), files = t.objectStore('files'), used = t.objectStore('used'), keys = await ask(used.getAllKeys()), list = (await ask(used.getAll())).map((u, i) => ({...u, key: keys[i]})).sort((a, b) => b.when - a.when);
      let sum = total; for (const x of list) if ((sum += x.size) > 4e8) { files.delete(x.key); used.delete(x.key); }
      files.put(new Blob([all]), index.key); used.put({when: Date.now(), size: total}, index.key);
    } catch (e) { console.warn(e); }
  }
  let at = 0; ids.forEach((id, i) => { blobs[id] = all.slice(at, at += sizes[i]); });
}

// Shows the game and what was kept beside it, and nothing else of the page. The page's own code still runs underneath.
function GA_only(A, w, base) {
  const O = A.index.only, d = w.document, later = w.setTimeout.bind(w), start = Date.now(), deep = s => s.split(' >>> ').reduce((r, x) => { try { return r && (r.nodeType == 1 ? r.shadowRoot : r)?.querySelector(x); } catch { return null; } }, d);
  const bare = u => u.split(/[?#]/)[0], look = (ways, src) => { if (src) { const l = [...d.querySelectorAll('iframe')]; const f = l.find(e => e.src == src) || l.find(e => e.src && bare(e.src) == bare(src)); if (f) return f; } for (const x of ways) { const e = deep(x); if (e) return e; } return null; };
  const still = 'position:static!important;transform:none!important;translate:none!important;scale:none!important;rotate:none!important;filter:none!important;backdrop-filter:none!important;perspective:none!important;contain:none!important;container-type:normal!important;content-visibility:visible!important;will-change:auto!important;clip-path:none!important;mask:none!important;opacity:1!important;animation:none!important;transition:none!important;overflow:visible!important;margin:0!important;padding:0!important;border:0!important;width:auto!important;height:auto!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;background:none!important;box-shadow:none!important';
  const seen = 'visibility:visible!important;opacity:1!important;margin:0!important;transform:none!important;translate:none!important;';
  const rules = `[ga-k=a]{display:block!important;visibility:hidden!important;${still}}html[ga-k=a]{background:${O.picks[0]?.back || '#101114'}!important;overflow:auto!important}[ga-k=a]>:not([ga-k]),:host([ga-k=a])>:not([ga-k]){display:none!important}[ga-k=a]::before,[ga-k=a]::after{content:none!important}[ga-k=g]{${seen}position:absolute!important;z-index:1!important;max-width:none!important;max-height:none!important;min-width:0!important;min-height:0!important}iframe[ga-k=g]{border:0!important;display:block!important}[ga-k=p]{${seen}position:absolute!important;z-index:2147483000!important;right:auto!important;bottom:auto!important;box-sizing:border-box!important;pointer-events:auto!important;max-width:100vw!important}`;
  const page = new w.CSSStyleSheet, hide = new w.CSSStyleSheet, place = new w.CSSStyleSheet; page.replaceSync(A.css(O.css || '', base)); hide.replaceSync(rules);
  const wear = (root, list) => { const have = [...root.adoptedStyleSheets], rest = have.filter(s => s !== page && s !== hide && s !== place), want = [...rest, ...list]; if (want.length != have.length || want.some((s, i) => s !== have[i])) root.adoptedStyleSheets = want; };
  let marked = new Map, roots = new Set([d]), said = '', pressed = false;
  const tick = () => {
    const game = look(O.ways, O.src), waited = Date.now() - start;
    if (!game) {
      // It may only come after a press of play.
      if (waited > 2500 && !pressed) { const b = [...d.querySelectorAll('button,[role=button],#play,.play,[class*=play i]')].find(e => !e.closest('a') && /^\W*(play|start|run game|launch|tap to|click to|continue)/i.test((e.innerText || e.ariaLabel || '').trim())); if (b) { pressed = true; b.click(); } }
      if (waited > 6000) { for (const r of roots) wear(r, [page]); for (const e of marked.keys()) e.removeAttribute('ga-k'); marked = new Map; }
      else { d.documentElement?.setAttribute('ga-k', 'a'); wear(d, [page, hide]); }
      return;
    }
    const want = new Map, chain = e => { for (let p = e.parentNode; p; p = p.parentNode || p.host) { if (p.nodeType == 11 && p.host) { roots.add(p); } else if (p.nodeType == 1 && !want.has(p)) want.set(p, 'a'); } };
    const picks = O.picks.map(p => ({p, e: look(p.ways)})).filter(x => x.e && x.e !== game && !game.contains(x.e) && !x.e.contains(game));
    chain(game); for (const x of picks) chain(x.e); want.set(game, 'g'); for (const x of picks) want.set(x.e, 'p');
    for (const e of marked.keys()) if (!want.has(e)) { e.removeAttribute('ga-k'); e.removeAttribute('ga-n'); }
    for (const [e, k] of want) if (e.getAttribute('ga-k') != k) e.setAttribute('ga-k', k);
    picks.forEach((x, i) => { if (x.e.getAttribute('ga-n') != i) x.e.setAttribute('ga-n', i); }); marked = want;
    for (const r of roots) wear(r, [page, hide, place]);
    // The game on top, the rest in rows below it. Whatever is outside of an element that fills the screen doesn't count.
    const full = d.fullscreenElement, W = w.innerWidth, H = w.innerHeight, shown = picks.map((x, n) => ({...x, n})).filter(x => !full || full.contains(x.e)), rows = []; let row = null;
    for (const x of shown) { const a = Math.min(x.p.w, W), b = x.p.h; if (!row || row.w + a + 10 > W) rows.push(row = {w: 10, h: 0, l: []}); row.l.push([x, row.w, a]); row.w += a + 10; row.h = Math.max(row.h, b); }
    const strip = rows.reduce((n, r) => n + r.h + 10, rows.length ? 10 : 0), high = O.frame ? (strip > H * .4 ? Math.round(H * .85) : H - strip) : O.h, wide = O.frame ? W : O.w;
    let css = `[ga-k=g]{left:${Math.max(0, (W - wide) >> 1)}px!important;top:${O.frame ? 0 : Math.max(0, (H - strip - high) >> 1)}px!important;width:${wide}px!important;height:${high}px!important}`, y = Math.max(high, H - strip) + 10;
    for (const r of rows) { const x0 = (W - r.w) >> 1; for (const [x, left, a] of r.l) css += `[ga-n="${x.n}"]{left:${Math.max(0, x0) + left}px!important;top:${y + ((r.h - x.p.h) >> 1)}px!important;width:${a}px!important;${x.p.solid ? 'height' : 'min-height'}:${x.p.h}px!important${x.p.hidden ? ';display:block!important' : ''}}`; y += r.h + 10; }
    if (css != said) { said = css; place.replaceSync(css); }
  };
  let soon = false; const ask = () => { if (!soon) { soon = true; later(() => { soon = false; tick(); }, 30); } };
  new w.MutationObserver(ask).observe(d, {childList: true, subtree: true}); w.addEventListener('resize', ask); d.addEventListener('fullscreenchange', ask);
  const keep = () => { tick(); later(keep, 500); }; keep();
}

// Gets the files of an archive from the folder beside it. The browser has to be shown the folder once, and Chrome and its like remember it.
async function GA_folder(index, show, bar) {
  const {name, key, files} = index.folder, MARK = 'grand-archiver.json', ask = r => new Promise((f, j) => { r.onsuccess = () => f(r.result); r.onerror = r.onblocked = () => j(r.error); });
  const store = async (mode, f) => { const r = indexedDB.open('grand-archiver-folders', 1); r.onupgradeneeded = () => r.result.createObjectStore('folders'); const db = await Promise.race([ask(r), new Promise((_, j) => setTimeout(j, 3000, Error('no store')))]); try { return await ask(f(db.transaction('folders', mode).objectStore('folders'))); } finally { db.close(); } };
  const right = t => { try { return JSON.parse(t).key == key; } catch { return false; } };
  // The folder itself, or the one that it is in.
  const find = async h => { const ok = async d => { try { return right(await (await (await d.getFileHandle(MARK)).getFile()).text()); } catch { return false; } }; if (await ok(h)) return h; try { const d = await h.getDirectoryHandle(name); if (await ok(d)) return d; } catch {} return null; };
  const each = async get => {
    const out = Array(files.length); let next = 0, done = 0, lost = [];
    await Promise.all(Array.from({length: 32}, async () => { while (next < files.length) { const i = next++; try { out[i] = await get(files[i]); } catch {} if (!out[i]) { lost.push(files[i]); out[i] = new Blob([]); } if (!(++done % 50)) bar.style.width = done / files.length * 100 + '%'; } }));
    if (lost.length == files.length) throw Error('its folder is empty');
    if (lost.length) { console.warn('Missing from the folder:', lost); const gone = new Set(lost); for (const e of index.res) if (e.b != null && gone.has(files[e.b])) { e.s = 404; delete e.b; } }
    return out;
  };
  const read = h => { const dirs = new Map([['', Promise.resolve(h)]]), dir = p => { if (!dirs.has(p)) { const i = p.lastIndexOf('/'); dirs.set(p, dir(i < 0 ? '' : p.slice(0, i)).then(d => d.getDirectoryHandle(p.slice(i + 1)))); } return dirs.get(p); }; return each(async p => { const i = p.lastIndexOf('/'); return (await (await dir(i < 0 ? '' : p.slice(0, i))).getFileHandle(p.slice(i + 1))).getFile(); }); };
  const kept = await store('readonly', s => s.get(key)).catch(() => null);
  if (kept) try { if (await kept.queryPermission({mode: 'read'}) == 'granted' && await find(kept)) return await read(kept); } catch {}
  // Now someone has to press a button, since no page may look into folders unasked.
  return new Promise((done, fail) => {
    const box = document.getElementById('ga-load'), bars = document.getElementById('ga-bar'), b = document.createElement('button'), more = document.createElement('div'), pick = typeof showDirectoryPicker == 'function'; let known = kept;
    b.style.cssText = 'font:600 16px system-ui,sans-serif;padding:12px 22px;border:0;border-radius:9px;background:#e0a84a;color:#20190b;cursor:pointer'; more.style.cssText = 'max-width:440px;line-height:1.5;color:#9aa1ad;font-size:14px';
    bars.hidden = true; box.append(b, more);
    const say = t => { show.textContent = t; }, use = async h => { const d = await find(h); if (!d) { say(`That isn't the folder “${name}” of this archive.`); known = null; label(); return; } await store('readwrite', s => s.put(d, key)).catch(() => 0); start(read(d)); };
    const start = p => { b.remove(); more.remove(); bars.hidden = false; say('Opening the archive'); window.ondrop = window.ondragover = null; p.then(done, fail); };
    const label = () => { b.textContent = known ? 'Open' : 'Choose the folder'; more.textContent = known ? 'The browser asks whether this page may see its files.' : `Its files are in “${name}”, next to this page. Choose that folder${pick ? ', or drop it here' : ''}. Nothing is sent anywhere.`; };
    say(document.title); label(); b.focus();
    const input = document.createElement('input'); input.type = 'file'; input.webkitdirectory = true; input.hidden = true; box.append(input);
    input.onchange = async () => {
      const map = new Map([...input.files].map(f => [f.webkitRelativePath || f.name, f])); let at = null;
      for (const [p, f] of map) if (p.endsWith('/' + MARK) && right(await f.text())) { at = p.slice(0, -MARK.length); break; }
      if (at == null) say(`That isn't the folder “${name}” of this archive.`); else start(each(async p => map.get(at + p)));
    };
    b.onclick = async () => {
      if (known) { try { if (await known.requestPermission({mode: 'read'}) == 'granted') { if (await find(known)) return await use(known); known = null; label(); say(`The folder “${name}” isn't where it was.`); } } catch { known = null; label(); } return; }
      if (!pick) return input.click();
      try { await use(await showDirectoryPicker({id: 'grand-archiver', mode: 'read'})); } catch (e) { if (e.name != 'AbortError') input.click(); }
    };
    window.ondragover = e => e.preventDefault();
    window.ondrop = async e => { e.preventDefault(); const x = e.dataTransfer.items[0]; try { const h = await x?.getAsFileSystemHandle?.(); if (h && h.kind == 'directory') await use(h); else say('Drop the whole folder.'); } catch { say('That folder can\'t be read. Use the button.'); } };
  });
}

async function GA_boot() {
  const $ = id => document.getElementById(id), show = $('ga-say'), bar = document.querySelector('#ga-bar i');
  try {
    // Files are in the page as they are, one character for each byte, which takes a page in windows-1252. Some servers
    // say that every page is in UTF-8. Then the page has asked for itself again, to take the bytes from there.
    const again = globalThis.__ga_again && new Uint8Array(await __ga_again), places = {};
    if (again) for (let i = 0, k; (i = again.indexOf(60, i)) >= 0; i++) if (again[i + 1] == 115 && (k = /^<script type="text\/plain" id="ga-(\w+)"[^>]*>/.exec(String.fromCharCode(...again.subarray(i, i + 80))))) places[k[1]] = i + k[0].length;
    const chars = new Uint8Array(8483); for (let i = 0; i < 256; i++) chars[new TextDecoder('windows-1252').decode(Uint8Array.of(i)).charCodeAt()] = i;
    const read = id => {
      const el = $('ga-' + id);
      if (!el.hasAttribute('data-raw')) { const t = el.textContent; el.remove(); return Uint8Array.fromBase64 ? Uint8Array.fromBase64(t) : Uint8Array.from(atob(t), c => c.charCodeAt()); }
      let n = 0;
      if (again) { const from = places[id], to = again.indexOf(60, from), out = new Uint8Array(to - from); for (let i = from; i < to; i++) { let c = again[i]; if (c == 27) c = again[++i] - 64; out[n++] = c; } el.remove(); return out.subarray(0, n); }
      const t = el.textContent, out = new Uint8Array(t.length); el.remove();
      for (let i = 0; i < t.length; i++) { let c = chars[t.charCodeAt(i)]; if (c == 27) c = chars[t.charCodeAt(++i)] - 64; out[n++] = c; }
      return out.subarray(0, n);
    };
    const index = JSON.parse($('ga-index').textContent), n = index.folder ? 0 : index.sizes.length, blobs = Array(n), inside = new Set(index.packed);
    if (index.folder) blobs.push(...await GA_folder(index, show, bar));
    let done = 0, next = 0;
    const unpack = async i => {
      if (inside.has(i)) return;
      const size = index.sizes[i]; let b = await read(i);
      if (size > 0) {
        const out = new Uint8Array(size), r = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); let at = 0;
        for (;;) { const x = await r.read(); if (x.done) break; out.set(x.value, at); at += x.value.length; } b = out;
      }
      blobs[i] = b; if (!index.packs) bar.style.width = ++done / n * 100 + '%';
    };
    await Promise.all(Array.from({length: 8}, async () => { while (next < n) await unpack(next++); }));
    if (index.packs) await GA_unpack(index, blobs, read, show, bar);
    const A = GA_archive(index, blobs);
    A.src = [GA_archive, GA_install, GA_run, GA_threads].map(String).join('\n') + '\nglobalThis.GA_archive=GA_archive;globalThis.GA_install=GA_install;globalThis.GA_run=GA_run;globalThis.GA_threads=GA_threads;';
    GA_threads(A, globalThis);
    const doc = u => { const e = A.find('GET', u, null, true) || A.find('GET', u); return e && e.d == 1 ? e : null; };
    // Writes a page into a window, as if the browser had loaded it from its site.
    A.start = (w, u) => {
      const e = doc(u), real = e ? e.u + (u.includes('#') ? u.slice(u.indexOf('#')) : '') : u;
      w.eval(A.src);
      const has = !!w.__ga_me, html = e ? A.text(e) : '<!DOCTYPE html><title></title>';
      const b = /<base\s[^>]*?href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(html.slice(0, 200000)), at = b && A.join(b[1] ?? b[2] ?? b[3], real) || real;
      const maps = [], body = A.html(html, at, maps), own = {};
      for (const m of maps) try { const j = JSON.parse(m); for (const k in j.imports || {}) own[/^(\.{0,2}\/|https?:)/.test(k) ? A.join(k, at) : k] = A.join(j.imports[k], at); } catch {}
      const table = {};
      if (!index.snapshot) {
        for (const x of index.res) { if (x.m) continue; const f = x.r ? A.find('GET', x.u) : x; if (f && f.d == 2 && !x.u.endsWith('/')) table[x.u] = A.toURL(f); }
        for (const k in own) { const v = own[k]; if (!v) continue; if (k.endsWith('/')) { for (const x of index.res) if (x.u.startsWith(v) && x.d == 2) table[k + x.u.slice(v.length)] = A.toURL(x); } else table[k] = A.map(v) || v; }
      }
      if (has) w.__ga_me.url = real; else w.GA_install(A, {kind: 'window', url: real});
      const M = w.__ga_me; M.imports = own; M.doc = e;
      const N = M.N, d = w.document;
      N.docOpen.call(d); M.attach();
      def(w, '__GA', A);
      const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
      // The first <base> counts. The page's own may lack the scheme or be relative, which would lead to file: here.
      const head = `<base href="${attr(at)}">` + (Object.keys(table).length ? '<script type="importmap">' + JSON.stringify({imports: table}).replace(/</g, '\\u003c') + '<\/script>' : '');
      // Right after <head>, or where one would begin.
      const m = /<head(?:\s[^>]*)?>/i.exec(body) || /<html(?:\s[^>]*)?>/i.exec(body) || /^\s*(?:<!--[^]*?-->\s*)*<!doctype[^>]*>/i.exec(body), i = m ? m.index + m[0].length : 0;
      if (index.only && w === globalThis) GA_only(A, w, at);
      N.write.call(d, body.slice(0, i) + head + body.slice(i));
      N.docClose.call(d);
      return e;
    };
    const def = (o, k, v) => Object.defineProperty(o, k, {value: v, writable: true, configurable: true, enumerable: false});
    A.adopt = w => { try { if (A.quiet || w.__ga_me) return; w.eval(A.src); const up = w.parent.__ga_me; w.GA_install(A, {kind: 'window', url: up ? up.url : 'about:blank'}); def(w, '__GA', A); w.__ga_me.attach(); } catch (e) { console.warn(e); } };
    A.frame = w => {
      const el = w.frameElement, parent = w.parent; if (!el) return;
      el.__ga_ready = false;
      const src = el.getAttribute('src'), full = A.join(src, parent.document.baseURI) || src;
      // Not while this document's own parser is running: it would ignore document.open().
      w.addEventListener('load', () => w.setTimeout(() => { el.__ga_ready = true; if (!A.start(w, full)) (A.log ||= []).push('missing frame ' + full); }));
    };
    A.notice = (text, link) => {
      let host = document.getElementById('ga-notice'); if (host) host.remove();
      host = document.createElement('div'); host.id = 'ga-notice'; host.style.cssText = 'all:initial;position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647';
      const r = host.attachShadow({mode: 'closed'}), box = document.createElement('div'); box.style.cssText = 'background:#15171c;color:#e8eaf0;font:14px system-ui,sans-serif;padding:10px 16px;border-radius:8px;box-shadow:0 4px 20px #0006;max-width:80vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      box.textContent = text + (link ? ': ' + link : ''); r.append(box); (document.body || document.documentElement).append(host); setTimeout(() => host.remove(), 3500);
    };
    let want = index.pages[0].u; const h = /^#ga:(.*)/.exec(location.hash); if (h) { const u = decodeURIComponent(h[1]); if (doc(u)) want = u; }
    try { history.replaceState({__ga: want, s: null}, '', h ? location.hash : undefined); } catch {}
    def(globalThis, '__GA', A);
    // The loader's own page has to be done loading, or document.open() does nothing.
    if (document.readyState != 'complete') await new Promise(f => addEventListener('load', f));
    await new Promise(f => setTimeout(f));
    A.start(globalThis, want);
  } catch (e) { console.error(e); if (show) show.textContent = 'This archive could not be opened: ' + e.message; }
}
GA_boot();
