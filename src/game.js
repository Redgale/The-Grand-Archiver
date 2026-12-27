// Runs beside a page, in a world of its own, to find the game on it, and what a button or a picture of the page needs to show up without the rest.
(() => {
  const X = globalThis.GA_GAME = {};
  const box = e => e.getBoundingClientRect(), area = e => { const r = box(e); return r.width * r.height; }, up = e => e.assignedSlot || e.parentElement || (e.getRootNode() instanceof ShadowRoot ? e.getRootNode().host : null);
  const every = (root, sel, out = []) => { for (const e of root.querySelectorAll('*')) { if (e.matches(sel)) out.push(e); if (e.shadowRoot) every(e.shadowRoot, sel, out); } return out; };
  const inside = (a, b) => { for (let e = a; e; e = up(e)) if (e === b) return true; return false; };
  const ADS = /doubleclick|googlesyndication|adservice|amazon-adsystem|google_ads|aswift|recaptcha|consent|captcha/i;
  // The game: the largest frame or canvas. If the page draws it itself, the box around it comes along, with its score and buttons.
  X.find = () => {
    let best = null, size = 0;
    for (const e of every(document, 'iframe,canvas,embed,object,ruffle-player,ruffle-embed,ruffle-object')) {
      const s = getComputedStyle(e); if (s.visibility == 'hidden' || s.display == 'none') continue;
      const words = [e.id, e.getAttribute('name'), e.getAttribute('class'), e.getAttribute('src')].join(' '); if (ADS.test(words)) continue;
      const n = area(e) * (/game|play|embed|unity|emulator/i.test(words) ? 3 : 1); if (area(e) >= 40000 && n > size) { size = n; best = e; }
    }
    if (!best || best.localName == 'iframe') return best;
    for (let p = up(best); p; p = up(p)) { if (area(p) > area(best) * 1.25) break; best = p; }
    return best;
  };
  // Ways to find an element again, the surest first. Shadow roots are marked with >>>.
  const ways = e => {
    const root = e.getRootNode(), one = s => { try { const l = root.querySelectorAll(s); return l.length == 1 && l[0] === e; } catch { return false; } }, out = [], add = s => { if (out.length < 6 && !out.includes(s) && one(s)) out.push(s); }, q = CSS.escape, t = q(e.localName);
    if (e.id && !/\d{4}|:|^radix/.test(e.id)) add('#' + q(e.id));
    for (const n of ['data-testid', 'data-test-id', 'aria-label', 'title', 'name', 'alt', 'src']) { const v = e.getAttribute(n); if (v && v.length < 300) add(`${t}[${n}=${JSON.stringify(v)}]`); }
    const c = [...e.classList]; if (c.length) add(t + c.map(x => '.' + q(x)).join('')); for (const x of c) add(t + '.' + q(x));
    let path = '', p = e; for (; p && p.parentElement; p = p.parentElement) { if (p !== e && p.id && !/\d{4}|:/.test(p.id)) { add('#' + q(p.id) + path); break; } path = '>' + q(p.localName) + ':nth-of-type(' + ([...p.parentElement.children].filter(x => x.localName == p.localName).indexOf(p) + 1) + ')' + path; }
    if (p && !p.parentElement) add(q(p.localName) + path);
    if (root instanceof ShadowRoot) { const h = ways(root.host); return out.flatMap(s => h.slice(0, 2).map(x => x + ' >>> ' + s)); }
    return out;
  };
  const urls = (text, base, to) => text.replace(/url\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^)"']*))\s*\)/g, (all, a, b, c) => { const u = (a ?? b ?? c).trim(); if (!u || /^(data|blob):|^#/.test(u)) return all; try { const f = new URL(u, base).href; to && to.push(f.split('#')[0]); return `url("${f}")`; } catch { return all; } });
  const own = e => [e, ...e.querySelectorAll('*')], INHERITED = /^(--|color$|font|line-height|letter-spacing|word-spacing|text-(align|transform|shadow|rendering)|white-space|direction|cursor)/;
  // What the elements refer to by themselves.
  const files = list => {
    const out = new Set, add = u => { try { const x = new URL(u, document.baseURI); if (/^https?:/.test(x.protocol)) { x.hash = ''; out.add(x.href); } } catch {} };
    for (const e of list) { const g = n => e.getAttribute(n);
      if (/^(img|source|video|audio|track|input|embed)$/.test(e.localName)) { if (g('src')) add(g('src')); if (e.currentSrc) add(e.currentSrc); if (g('poster')) add(g('poster')); for (const m of (g('srcset') || '').matchAll(/\s*([^\s,]\S*[^\s,])(?:\s+[^,]*)?(?:,|$)/g)) add(m[1]); }
      if (e.localName == 'image' || e.localName == 'use') { const h = g('href') || g('xlink:href'); if (h && h[0] != '#') add(h); }
      if (g('style')) { const l = []; urls(g('style'), document.baseURI, l); l.forEach(add); } }
    return out;
  };
  // Every rule of the page's style sheets, each with the @media and such around it. Other sites' sheets can't be read, so their text is given.
  const collect = (texts, need) => {
    const rules = [];
    const walk = (list, base, wrap) => { for (const r of list) {
      if (r instanceof CSSStyleRule) rules.push({r, base, wrap});
      else if (r instanceof CSSImportRule) { try { if (r.styleSheet) walk(r.styleSheet.cssRules, r.styleSheet.href || base, wrap); } catch { need.push(r.styleSheet?.href || r.href); } }
      else if (r instanceof CSSFontFaceRule) rules.push({face: r.style.getPropertyValue('font-family').replace(/["']/g, '').toLowerCase(), text: r.cssText, base, wrap: []});
      else if (r instanceof CSSKeyframesRule) rules.push({frames: r.name, text: r.cssText, base, wrap: []});
      else if (r.cssRules) { const head = r.cssText.slice(0, r.cssText.indexOf('{')).trim(); walk(r.cssRules, base, head == '@layer' ? wrap : [...wrap, head]); }
      else if (/^@(layer|property)/.test(r.cssText)) rules.push({always: true, text: r.cssText, base, wrap: []});
    } };
    for (const s of [...document.styleSheets, ...document.adoptedStyleSheets]) {
      if (s.disabled) continue; let list; const base = s.href || document.baseURI, media = s.media && s.media.mediaText;
      try { list = s.cssRules; } catch { const t = texts[s.href]; if (t == null) { need.push(s.href); continue; } const n = new CSSStyleSheet({baseURL: s.href}); try { n.replaceSync(t); } catch { continue; } list = n.cssRules; }
      walk(list, base, media && media != 'all' ? ['@media ' + media] : []);
    }
    return rules;
  };
  // The colour that an element stands on.
  const behind = e => { for (; e; e = up(e)) { const c = getComputedStyle(e).backgroundColor; if (!/^rgba\(.*, 0(\.\d+)?\)$|^transparent$/.test(c)) return c; } return '#fff'; };
  const calm = s => s.replace(/::?(?:before|after|hover|focus(?:-visible|-within)?|active|visited|placeholder|selection|marker|backdrop|checked|disabled|enabled|target|fullscreen|-(?:webkit|moz|ms)-[\w-]+)(?:\([^()]*\))?/g, (m, i, all) => i && /[\w\])*-]/.test(all[i - 1]) ? '' : '*');
  X.report = texts => {
    const game = X.find(), need = [], R = {kind: '', need, refs: [], parts: [], rules: [], own: [], title: document.title};
    if (!game) return R;
    const g = box(game), frame = game.localName == 'iframe';
    R.w = Math.round(g.width); R.h = Math.round(g.height); R.ways = ways(game);
    if (frame) { R.kind = /^https?:/.test(game.src) && !game.hasAttribute('srcdoc') ? 'frame' : 'page'; R.frame = true; R.src = game.src; R.near = R.kind == 'frame' && new URL(game.src).origin == location.origin; for (const n of ['allow', 'name', 'sandbox', 'referrerpolicy']) if (game.hasAttribute(n)) (R.attrs ||= {})[n] = game.getAttribute(n); }
    else R.kind = game === document.body || game === document.documentElement ? 'whole' : 'page';
    if (R.kind == 'whole') return R;
    const all = collect(texts || {}, need); if (need.length && !texts) return R;
    for (const r of all) if (r.r) r.sel = calm(r.r.selectorText);
    const text = (r, body) => r.wrap.reduceRight((t, w) => w + '{' + t + '}', body), index = new Map, put = (key, order, body) => { if (!index.has(key)) { index.set(key, R.rules.length); R.rules.push([order, body]); } return index.get(key); };
    const hit = (e, s) => { try { return e.matches(s); } catch { return false; } };
    // The rules that some elements need, and only what is inherited of the rules for those around them.
    const styles = (e, faces) => {
      const mine = own(e), around = []; for (let p = up(e); p; p = up(p)) around.push(p);
      const fonts = mine.map(x => getComputedStyle(x).fontFamily).join().replace(/["']/g, '').toLowerCase(), out = [], assets = []; let said = '';
      all.forEach((r, i) => {
        if (!r.r) return;
        if (mine.some(x => hit(x, r.sel))) { const t = urls(r.r.cssText, r.base, assets); said += t; out.push(put(i + 'a', i, text(r, t))); }
        else if (!/::/.test(r.r.selectorText) && around.some(x => hit(x, r.sel))) {
          if (r.r.cssRules && r.r.cssRules.length) { out.push(put(i + 'a', i, text(r, urls(r.r.cssText, r.base)))); return; }
          const s = r.r.style, d = [...s].filter(n => INHERITED.test(n)).map(n => `${n}:${s.getPropertyValue(n)}${s.getPropertyPriority(n) && '!important'}`); if (d.length) out.push(put(i + 'b', i, text(r, r.r.selectorText + '{' + d.join(';') + '}')));
        }
      });
      all.forEach((r, i) => { if (r.r) return; if (r.always || (r.frames && said.includes(r.frames)) || (r.face && (faces || fonts.includes(r.face)))) out.push(put(i + 'a', i, urls(r.text, r.base, r.face ? assets : null))); });
      return {rules: out, assets};
    };
    if (!frame) { const s = styles(game, true); R.own = s.rules; R.assets = [...new Set([...s.assets, ...files(own(game))])]; }
    const rest = every(document, '*').filter(e => !inside(e, game)), used = files(rest); for (const r of all) if (r.r) { const l = []; urls(r.r.cssText, r.base, l); l.forEach(u => used.add(u)); } R.refs = [...used];
    // Buttons and pictures outside of the game, which can be kept beside it.
    const done = new Map, part = (e, file) => {
      const r = box(e); if (r.width < 6 || r.height < 6 || inside(game, e) || inside(e, game)) return;
      let p = done.get(e);
      if (!p) {
        if (done.size >= 250) return; const find = ways(e); if (!find.length) return;
        const name = (e.ariaLabel || e.title || e.innerText || e.getAttribute('alt') || e.querySelector('[alt]')?.alt || e.querySelector('svg title')?.textContent || e.value || e.id || e.getAttribute('class') || e.localName || '').toString().trim().replace(/\s+/g, ' ').slice(0, 80);
        const s = styles(e); p = {label: name, ways: find, w: Math.ceil(r.width), h: Math.ceil(r.height), back: behind(up(e)), solid: /^(img|svg|canvas|video|picture)$/.test(e.localName), hidden: getComputedStyle(e).display == 'none', button: false, files: [], rules: s.rules, assets: [...new Set([...s.assets, ...files(own(e))])]};
        done.set(e, p); R.parts.push(p);
      }
      if (file) p.files.push(file); else p.button = true;
    };
    const CONTROL = 'button,[role=button],input[type=button],input[type=submit],select,summary';
    for (const e of rest) if (e.matches(CONTROL)) part(e);
    for (const e of rest) { if (area(e) < 36) continue; const f = [...files([e])], b = []; for (const w of ['', '::before', '::after']) { const s = getComputedStyle(e, w || null); urls(s.backgroundImage + ' ' + s.maskImage + (w ? s.content : ''), document.baseURI, b); } for (const u of [...f, ...b]) part(e.closest(CONTROL + ',a[href]') || (e.closest('picture,svg') ?? e), u); }
    return R;
  };
  // What tells one kind of message from another.
  const open = d => { if (typeof d == 'string' && /^\s*[{[]/.test(d)) try { return JSON.parse(d); } catch {} return d; };
  const sign = d => { const out = [], walk = (x, n) => { if (x && typeof x == 'object' && n < 4) for (const k in x) { if (/^(type|event|action|command|method|cmd)$/i.test(k) && typeof x[k] != 'object') out.push(k + '=' + x[k]); else walk(x[k], n + 1); } }; walk(d, 0); return out.join() || (d && typeof d == 'object' ? Object.keys(d).join() : String(d)); };
  const leaves = d => { const out = [], walk = (x, at) => { if (x && typeof x == 'object') for (const k in x) walk(x[k], [...at, k]); else if (typeof x == 'string' && x.length > 5) out.push([x, at]); }; walk(d, []); return out; };
  // A script that answers the game as the page did. Each answer belongs to the message whose id it repeats, or else to the last one before it.
  X.stand = (heard, said) => {
    heard = heard.map(([t, from, text]) => { const d = open(JSON.parse(text)); return {t, from, d, sign: sign(d), leaves: leaves(d), out: []}; }).sort((a, b) => a.t - b.t); said.sort((a, b) => a[0] - b[0]);
    const often = new Map; for (const h of heard) for (const v of new Set(h.leaves.map(x => x[0]))) often.set(v, (often.get(v) || 0) + 1);
    for (const [t, to, text] of said) {
      const raw = JSON.parse(text), d = open(raw), ids = leaves(d), before = heard.filter(h => h.from == to && h.t <= t); if (!before.length) before.push(...heard.filter(h => h.from == to).slice(0, 1)); if (!before.length) continue;
      const h = before.findLast(h => h.leaves.some(x => often.get(x[0]) <= 3 && ids.some(y => y[0] == x[0]))) || before[before.length - 1], links = [];
      for (const [v, at] of ids) { const x = h.leaves.find(x => x[0] == v); if (x && at.length) links.push([at, x[1]]); }
      h.out.push([Math.min(60, Math.max(0, t - h.t)), d, links, typeof raw == 'string' && d !== raw ? 1 : 0]);
    }
    const table = {}; for (const h of heard) (table[h.sign] ||= []).push(h.out); for (const k in table) if (!table[k].some(x => x.length)) delete table[k];
    if (!Object.keys(table).length) return '';
    return `(()=>{const open=${open},sign=${sign},T=new Map(Object.entries(${JSON.stringify(table).replace(/</g, '\\u003c')})),seen=new Map;addEventListener('message',e=>{if(!e.source||e.source===self)return;const d=open(e.data),s=sign(d),l=T.get(s);if(!l)return;const n=seen.get(s)||0;seen.set(s,n+1);let r=l[n];if(!r){const w=l.filter(x=>x.length),z=w[w.length-1];if(w.length==l.length||z.some(o=>o[2].length))r=z}for(const [t,o,links,text] of r||[])setTimeout(()=>{const c=JSON.parse(JSON.stringify(o));for(const [to,from] of links){const v=from.reduce((x,k)=>x&&x[k],d),p=to.slice(0,-1).reduce((x,k)=>x[k],c);if(v!==undefined)p[to[to.length-1]]=v}e.source.postMessage(text?JSON.stringify(c):c,'*')},t)})})()`;
  };
})()
