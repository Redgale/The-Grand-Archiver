// Runs in each frame once it has loaded, with "Look for everything". Has engines and bundlers load what they know of, or tells the addresses.
(async () => {
  const urls = new Set(), did = [], base = document.baseURI, end = Date.now() + 45000, wait = t => new Promise(r => setTimeout(r, t)), T = (p, t) => Promise.race([Promise.resolve(p).catch(() => 0), wait(t)]);
  const add = (u, b = base) => { try { if (typeof u == 'string' && u && u.length < 2000 && !/undefined|\[object/.test(u)) { const x = new URL(u, b); if (/^https?:$/.test(x.protocol)) urls.add(x.href); } } catch {} };
  const step = async (name, f) => { try { const n = urls.size, r = await f(); if (r || urls.size > n) did.push(name); } catch {} };
  const text = async u => { const r = await fetch(u); if (!r.ok) throw 0; return r.text(); };
  // ---- what the browser was given to keep
  await step('cache storage', async () => { if (typeof caches == 'object') for (const k of await T(caches.keys(), 2000) || []) for (const q of await (await caches.open(k)).keys()) add(q.url); });
  await step('service worker', async () => { for (const r of await T(navigator.serviceWorker.getRegistrations(), 2000) || []) { const w = r.active || r.waiting || r.installing; if (!w) continue; add(w.scriptURL); const t = await text(w.scriptURL); for (const m of t.matchAll(/["']?url["']?\s*:\s*["']([^"'\n]+)["']/g)) add(m[1], w.scriptURL); } });
  // ---- webpack: every chunk
  await step('webpack', () => {
    for (const k of Object.getOwnPropertyNames(window)) {
      if (!/^webpack(Chunk|Jsonp)/.test(k) || !Array.isArray(window[k])) continue;
      let q; const id = 'ga' + Math.random(); window[k].push([[id], {}, r => { q = r; }]); if (!q || !q.m) continue;
      const ids = new Set(), src = [q.u, q.miniCssF, q.k].filter(Boolean).map(String).join(), from = t => { for (const m of t.matchAll(/\.e\(\s*(\d+|"[^"]{1,80}"|'[^']{1,80}')\s*\)/g)) ids.add(m[1].replace(/["']/g, '')); };
      for (const m of src.matchAll(/[{,](\d+|"[^"]{1,80}"):/g)) ids.add(m[1].replace(/"/g, '')); for (const m of src.matchAll(/(\d+)===\w/g)) ids.add(m[1]); for (const f of Object.values(q.m)) from(String(f));
      const css = src.includes('css') ? new Set([...String(q.miniCssF || '').matchAll(/[{,](\d+|"[^"]{1,80}"):/g)].map(m => m[1].replace(/"/g, ''))) : new Set;
      const root = new URL(typeof q.p == 'string' && q.p != 'auto' ? q.p : '', base).href;
      for (const i of [...ids].slice(0, 3000)) { try { if (q.u) add(q.u(i), root); } catch {} try { if (q.miniCssF && css.has(i)) add(q.miniCssF(i), root); } catch {} }
    }
  });
  await step('Next.js', () => { const m = window.__BUILD_MANIFEST; if (m) for (const l of Object.values(m)) if (Array.isArray(l)) for (const u of l) if (/\.(js|css)$/.test(u)) add('/_next/' + u); });
  // ---- game engines
  await step('PlayCanvas', () => { const a = window.pc && (pc.app || pc.Application?.getApplication?.() || pc.AppBase?.getApplication?.()); if (!a) return; for (const x of a.assets.list()) { try { add(x.getFileUrl()); } catch {} for (const v of Object.values(x.file?.variants || {})) add(v.url); } for (const s of a.scenes?.list?.() || []) add(s.url); });
  await step('Howler', () => { for (const h of window.Howler?._howls || []) for (const u of [].concat(h._src)) add(u); });
  await step('Pixi', async () => { const A = window.PIXI?.Assets; if (!A) return; const R = A.resolver; for (const l of Object.values(R?._assetMap || {})) for (const x of l) add(x.src); const b = Object.keys(R?._bundles || {}); if (b.length) { A.backgroundLoadBundle(b); return true; } });
  await step('RPG Maker', async () => {
    if (!window.DataManager || !window.$dataSystem) return;
    const res = performance.getEntriesByType('resource').map(e => e.name), end = (re, d) => { for (const u of res) { const m = re.exec(u); if (m) return m[1]; } return d; };
    const img = end(/\/img\/.*?(\.(?:rpgmvp|png_|png|webp))(?:\?|$)/, '.png'), snd = end(/\/audio\/.*?(\.(?:rpgmvo|rpgmvm|ogg_|m4a_|ogg|m4a))(?:\?|$)/, '.ogg'), files = (DataManager._databaseFiles || []).map(f => f.src);
    for (const m of await text('data/MapInfos.json').then(JSON.parse).catch(() => []) || []) if (m) files.push('Map' + String(m.id).padStart(3, '0') + '.json');
    const pic = (d, n) => { if (typeof n == 'string' && n) add(`img/${d}/${encodeURIComponent(n)}${img}`); }, DIR = {characterName: ['characters'], faceName: ['faces'], battleback1Name: ['battlebacks1'], battleback2Name: ['battlebacks2'], parallaxName: ['parallaxes'], title1Name: ['titles1'], title2Name: ['titles2'], battlerName: ['enemies', 'sv_enemies', 'sv_actors'], animation1Name: ['animations'], animation2Name: ['animations']};
    const sound = o => { if (o && typeof o.name == 'string' && o.name && 'volume' in o) for (const d of ['bgm', 'bgs', 'me', 'se']) add(`audio/${d}/${encodeURIComponent(o.name)}${snd}`); };
    const walk = o => { if (!o || typeof o != 'object') return; sound(o); if (o.code == 231) pic('pictures', o.parameters?.[1]); if (o.code == 322) { pic('characters', o.parameters?.[1]); pic('faces', o.parameters?.[3]); } if (o.code == 101) pic('faces', o.parameters?.[0]); if (o.code == 283) { pic('battlebacks1', o.parameters?.[0]); pic('battlebacks2', o.parameters?.[1]); } if (o.code == 284) pic('parallaxes', o.parameters?.[0]); if (o.tilesetNames) for (const n of o.tilesetNames) pic('tilesets', n); for (const [k, v] of Object.entries(o)) { if (typeof v == 'string') { for (const d of DIR[k] || []) pic(d, v); } else walk(v); } };
    for (const f of files) { add('data/' + f); try { walk(JSON.parse(await text('data/' + f))); } catch {} }
    for (const n of ['Window', 'IconSet', 'Balloon', 'Shadow1', 'Shadow2', 'Damage', 'States', 'Weapons1', 'Weapons2', 'Weapons3', 'ButtonSet', 'GameOver', 'Loading']) pic('system', n);
  });
  await step('Cocos', async () => {
    const M = window.cc?.assetManager; if (!M) return; const names = new Set(['resources', 'main', 'internal']);
    for (const k of ['projectBundles', 'preloadBundles', 'remoteBundles']) for (const b of cc.settings?.querySettings?.('assets', k) || []) names.add(b.bundle || b); for (const b of Object.keys(window._CCSettings?.bundleVers || {})) names.add(b);
    for (const n of names) if (!M.bundles.has(n)) await T(new Promise(f => M.loadBundle(n, f)), 4000);
    const all = []; M.bundles.forEach(b => { all.push(new Promise(f => b.loadDir('', f))); const s = b._config?.scenes || b.config?.scenes; s?.forEach?.((_, k) => all.push(new Promise(f => b.preloadScene(k, f)))); }); await T(Promise.all(all), 20000); return true;
  });
  // Scenes are started one after the other, since each loads its files when it starts.
  await step('Phaser', async () => {
    const games = new Set, look = o => { for (const k of Object.getOwnPropertyNames(o)) { let v; try { v = o[k]; } catch { continue; } if (v && typeof v == 'object' && v !== window && (v.scene?.keys && v.cache && v.textures || v.state?.states && v.load && v.cache)) games.add(v); } };
    look(window); for (const k of ['game', 'app', 'Game', 'App']) try { if (window[k] && typeof window[k] == 'object') look(window[k]); } catch {}
    for (const g of games) { const m = g.scene?.keys ? g.scene : g.state, keys = Object.keys(m.keys && g.scene?.keys ? m.keys : m.states); for (const k of keys.slice(0, 60)) { if (Date.now() > end) break; try { if (m.isActive?.(k)) continue; m.start(k); } catch {} await wait(700); } }
    return games.size > 0;
  });
  return JSON.stringify({url: base, urls: [...urls].slice(0, 20000), did});
})()
