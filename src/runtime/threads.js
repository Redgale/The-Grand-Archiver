// Imaginary threads, for sites that need SharedArrayBuffer, which a file can't have.
//
// A page that isn't cross-origin isolated can still make shared memory, by way of WebAssembly; it just can't send it to a worker.
// So a worker here is a hidden frame on the page's own thread, to which memory goes by reference. What is left is waiting: a thread
// that blocks would stop all others, including the one that should wake it. The WebAssembly of such a site therefore has each
// `memory.atomic.wait` replaced by a call to `wait` below. It first runs whatever other threads have to do, right there. If that
// doesn't bring the change, it suspends the waiting thread's stack (JavaScript Promise Integration) until it is notified.
function GA_threads(A, G) {
  'use strict';
  const mode = A.index.threads;
  if (mode == 'off' || (mode != 'on' && !A.index.isolated) || G.crossOriginIsolated || !G.document) return;
  const WA = G.WebAssembly, waitAsync = Atomics.waitAsync, tag = x => Object.prototype.toString.call(x).slice(8, -1);
  try { new WA.Memory({initial: 1, maximum: 1, shared: true}); } catch { return; }
  A.fakeThreads = true;
  A.shareable = g => {
    const C = new g.WebAssembly.Memory({initial: 1, maximum: 1, shared: true}).buffer.constructor;
    Object.defineProperty(C, Symbol.hasInstance, {value: x => tag(x) == 'SharedArrayBuffer', configurable: true}); return C;
  };

  // ---- the scheduler: a queue of things for threads to do, run from the event loop or by a thread that waits
  const queue = [], channel = new MessageChannel; let running = 0, calls = 0;
  const step = skip => {
    const i = queue.findIndex(j => j.to !== skip && !j.to.busy); if (i < 0) return false;
    const [j] = queue.splice(i, 1); running++;
    try { j.run(); } catch (e) { G.setTimeout(() => { throw e; }); } finally { running--; }
    return true;
  };
  channel.port1.onmessage = () => { calls = 0; step(null); };
  const post = (to, run) => { queue.push({to, run}); channel.port2.postMessage(0); };
  const main = {name: 'main', busy: 0};
  const same = (m, i, was) => m instanceof BigInt64Array ? Atomics.load(m, i) === was : Atomics.load(m, i) === Number(BigInt.asIntN(32, BigInt(was)));
  // 0: woken, 1: the value had changed, 2: timed out, 3: nothing left to run, so the thread has to sleep.
  const work = (me, m, i, was, ns) => {
    if (!same(m, i, was)) return 1;
    if (me) me.busy++;
    try { for (let n = 0; n < 1e5 && step(me); n++) if (!same(m, i, was)) return 0; } finally { if (me) me.busy--; }
    return ns >= 0n && ns < 1000n ? 2 : 3;
  };
  // A promise of 0, 1 or 2. Calls like these can't be made with JavaScript in between, so `work` comes first, as a plain call.
  const sleep = (m, i, was, ns) => {
    if (!same(m, i, was)) return 1;
    const left = ns < 0n ? Infinity : Number(ns) / 1e6, end = G.performance.now() + left;
    if (!waitAsync) return new Promise(f => { const t = () => !same(m, i, was) ? f(0) : G.performance.now() > end ? f(2) : post({busy: 0}, t); t(); });
    const w = left == Infinity ? waitAsync(m, i, m instanceof BigInt64Array ? was : was | 0) : waitAsync(m, i, m instanceof BigInt64Array ? was : was | 0, left);
    if (!w.async) return w.value == 'not-equal' ? 1 : 2;
    return w.value.then(x => x == 'timed-out' ? 2 : 0);
  };

  // ---- rewriting WebAssembly
  const patch = bytes => {
    const b = bytes instanceof Uint8Array ? bytes : ArrayBuffer.isView(bytes) ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : new Uint8Array(bytes);
    let p = 8;
    const u = () => { let r = 0, s = 0, c; do { c = b[p++]; r += (c & 127) * 2 ** s; s += 7; } while (c & 128); return r; }, skip = () => { while (b[p++] & 128); };
    const leb = n => { const o = []; do { let c = n % 128; n = Math.floor(n / 128); o.push(n ? c | 128 : c); } while (n); return o; };
    const sleb = n => { const o = []; for (;;) { const c = n & 127; n >>= 7; if ((n == 0 && !(c & 64)) || (n == -1 && c & 64)) { o.push(c); return o; } o.push(c | 128); } };
    const secs = []; while (p < b.length) { const id = b[p++], n = u(); secs.push({id, from: p, to: p + n}); p += n; }
    const at = id => secs.find(s => s.id == id), count = id => { const s = at(id); if (!s) return 0; p = s.from; return u(); };
    let funcs = 0, tables = 0, shared = false;
    const limits = () => { const f = b[p++]; if (f & 2) shared = true; skip(); if (f & 1) skip(); };
    const reftype = () => { if (b[p] == 0x63 || b[p] == 0x64) p++; skip(); };
    if (at(2)) { p = at(2).from; for (let n = u(); n--;) { for (let x = 0; x < 2; x++) { const l = u(); p += l; } const k = b[p++]; if (k == 0) { skip(); funcs++; } else if (k == 1) { reftype(); limits(); tables++; } else if (k == 2) limits(); else if (k == 3) { reftype(); p++; } else { p++; skip(); } } }
    if (at(5)) { p = at(5).from; for (let n = u(); n--;) limits(); }
    if (!shared || !at(10)) return b;
    const types = count(1), own = count(3), shim = funcs + own, table = tables + count(4);
    const memarg = () => { const a = u(); if (a & 64) skip(); return u(); };
    const out = []; let hits = 0;
    p = at(10).from; const n = u();
    for (let i = 0; i < n; i++) {
      const size = u(), start = p, end = p + size, parts = []; let done = start;
      for (let k = u(); k--;) { skip(); reftype(); }
      while (p < end) {
        const from = p, op = b[p++];
        if (op == 2 || op == 3 || op == 4 || op == 6) reftype();
        else if (op == 0x41 || op == 0x42 || op == 0xd0 || op == 0xd2 || op == 0xd5 || op == 0xd6) skip();
        else if ((op >= 7 && op <= 9) || op == 0x0c || op == 0x0d || op == 0x10 || op == 0x12 || op == 0x14 || op == 0x15 || op == 0x18 || (op >= 0x20 && op <= 0x26) || op == 0x3f || op == 0x40) skip();
        else if (op >= 0x28 && op <= 0x3e) memarg();
        else if (op == 0x43) p += 4; else if (op == 0x44) p += 8;
        else if (op == 0x0e) { for (let k = u() + 1; k--;) skip(); }
        else if (op == 0x11 || op == 0x13) { skip(); skip(); }
        else if (op == 0x1c) { for (let k = u(); k--;) reftype(); }
        else if (op == 0x1f) { reftype(); for (let k = u(); k--;) { if (b[p++] < 2) skip(); skip(); } }
        else if (op == 0xfc) { const s = u(); if (s == 8 || s == 10 || s == 12 || s == 14) { skip(); skip(); } else if (s > 7) skip(); }
        else if (op == 0xfd) { const s = u(); if (s < 12 || s == 92 || s == 93) memarg(); else if (s == 12 || s == 13) p += 16; else if (s >= 21 && s <= 34) p++; else if (s >= 84 && s <= 91) { memarg(); p++; } }
        else if (op == 0xfe) {
          const s = u(); if (s == 3) p++; else {
            const o = memarg();
            if (s == 1 || s == 2) { parts.push(b.subarray(done, from), [0x41, ...sleb(o | 0), 0x10, ...leb(shim + s - 1)]); done = p; hits++; }
          }
        } else if (op == 0xfb) return b; // garbage-collected types, which no threaded program uses yet
      }
      if (p != end) return b;
      if (parts.length) { parts.push(b.subarray(done, end)); out.push(leb(parts.reduce((a, x) => a + x.length, 0)), ...parts); } else out.push(leb(size), b.subarray(start, end));
    }
    if (!hits) return b;
    // Two functions, wait32 and wait64, which call through a table that is filled in once the instance is there.
    const I = 0x7f, L = 0x7e, call = (k, n) => [0x20, 0, 0x20, 1, 0x20, 2, 0x20, 3, 0x41, n, 0x11, ...leb(types + k), ...leb(table)];
    const body = k => { const c = [1, 1, I, 0x41, k, 0x25, ...leb(table), 0xd1, 0x04, 0x40, 0x41, 2, 0x0f, 0x0b, ...call(k, k), 0x22, 4, 0x41, 3, 0x46, 0x04, 0x40, ...call(k, k + 2), 0x0f, 0x0b, 0x20, 4, 0x0b]; return [...leb(c.length), ...c]; };
    const name = s => [s.length, ...s].map(c => typeof c == 'string' ? c.charCodeAt(0) : c);
    const more = {1: [2, [0x60, 4, I, I, L, I, 1, I, 0x60, 4, I, L, L, I, 1, I]], 3: [2, [...leb(types), ...leb(types + 1)]], 4: [1, [0x70, 0, 4]], 7: [2, [...name('__ga_t'), 1, ...leb(table), ...name('__ga_m'), 2, 0]]};
    const order = [1, 2, 3, 4, 5, 13, 6, 7, 8, 9, 12, 10, 11], list = secs.slice();
    for (const id of [4, 7]) if (!at(id)) { const k = list.findIndex(s => s.id && order.indexOf(s.id) > order.indexOf(id)); list.splice(k, 0, {id, from: 0, to: 0, none: 1}); }
    const chunks = [b.subarray(0, 8)], put = (id, parts) => chunks.push([id, ...leb(parts.reduce((a, x) => a + x.length, 0))], ...parts);
    for (const s of list) {
      if (s.id == 10) put(10, [leb(n + 2), ...out, body(0), body(1)]);
      else if (s.id in more) { const [k, add] = more[s.id]; let old = 0; if (!s.none) { p = s.from; old = u(); } put(s.id, [leb(old + k), s.none ? [] : b.subarray(p, s.to), add]); }
      else put(s.id, [b.subarray(s.from, s.to)]);
    }
    let size = 0; for (const c of chunks) size += c.length; const r = new Uint8Array(size); let q = 0; for (const c of chunks) { r.set(c, q); q += c.length; } return r;
  };
  A.patchWasm = patch;
  // Makes functions of WebAssembly out of JavaScript's, as tables only hold those: a and b plain, c and d suspending.
  const relay = (() => { const t = [[96, 4, 127, 127, 126, 127, 1, 127], [96, 4, 127, 126, 126, 127, 1, 127]], n = [97, 98, 99, 100]; const sec = (id, l) => { const f = l.flat(); return [id, f.length + 1, l.length, ...f]; };
    return new WA.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, ...sec(1, t), ...sec(2, n.map((c, i) => [1, 109, 1, c, 0, i & 1])), ...sec(7, n.map((c, i) => [1, c, 0, i]))])); })();
  // Calls f and tells its result right away. A promise of it would only settle once the page's own thread is idle, which it isn't
  // while it spins to wait for this very thread.
  const teller = new WA.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 10, 2, 96, 1, 127, 1, 127, 96, 1, 127, 0, 2, 13, 2, 1, 109, 1, 102, 0, 0, 1, 109, 1, 100, 0, 1, 3, 2, 1, 0, 7, 5, 1, 1, 114, 0, 2, 10, 16, 1, 14, 1, 1, 127, 32, 0, 16, 0, 34, 1, 16, 1, 32, 1, 11]));
  const notice = () => {
    if (A.noticed) return; A.noticed = true; const d = G.document.createElement('div'), x = G.document.createElement('button');
    d.style.cssText = 'all:initial;position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647;max-width:min(560px,90vw);padding:12px 14px;border-radius:9px;background:#222428;color:#e9e6df;font:14px/1.45 system-ui,sans-serif;box-shadow:0 2px 14px #0006;display:flex;gap:12px;align-items:center';
    d.textContent = 'Part of this site needs real threads, which a file can\u2019t have. In The Grand Archiver, choose \u201cOpen with real threads\u201d for this archive.';
    x.textContent = 'OK'; x.style.cssText = 'all:initial;font:600 14px system-ui,sans-serif;color:#e0a84a;cursor:pointer;padding:4px 8px'; x.onclick = () => d.remove(); d.append(x); (G.document.body || G.document.documentElement).append(d);
  };
  const patched = new WeakSet;
  const hook = (inst, me) => {
    const e = inst.exports; if (!e.__ga_t || patched.has(e.__ga_t)) return inst; patched.add(e.__ga_t);
    const small = (at, off) => [new Int32Array(e.__ga_m.buffer), (at + off >>> 0) >>> 2], big = (at, off) => [new BigInt64Array(e.__ga_m.buffer), (at + off >>> 0) >>> 3], S = f => WA.Suspending ? new WA.Suspending(f) : () => 2;
    const r = new WA.Instance(relay, {m: {a: (at, was, ns, off) => work(me, ...small(at, off), was, ns), b: (at, was, ns, off) => work(me, ...big(at, off), was, ns), c: S((at, was, ns, off) => sleep(...small(at, off), was, ns)), d: S((at, was, ns, off) => sleep(...big(at, off), was, ns))}});
    const set = Object.getPrototypeOf(e.__ga_t).__ga_set || e.__ga_t.set; ['a', 'b', 'c', 'd'].forEach((k, i) => set.call(e.__ga_t, i, r.exports[k]));
    // Rayon, for Rust, has callers wait for threads that sleep, and nothing can wake those while the one real thread is waiting.
    // The page would freeze, so the pool isn't started, and whoever opened the file is told what does work.
    const starts = Object.keys(e).filter(k => /rayon_start_worker$|^wasi_thread_start$|^__wbindgen_thread_main/.test(k));
    if (!starts.length) return inst;
    const own = Object.create(null); for (const k of Object.keys(e)) own[k] = e[k];
    for (const k of starts) {
      if (/rayon/.test(k)) { own[k] = () => { notice(); throw Error('These threads need shared memory between real workers'); }; if (e[k.replace('start_worker', 'poolbuilder_build')]) own[k.replace('start_worker', 'poolbuilder_build')] = own[k]; }
      else if (me !== main && WA.promising) { const f = WA.promising(e[k]); own[k] = (...a) => { f(...a).catch(x => { if (!me.dead) me.w.reportError(x); }); }; }
    }
    return Object.create(inst, {exports: {value: own}});
  };
  const wasm = (g, me) => {
    const W = g.WebAssembly, N = {compile: W.compile, instantiate: W.instantiate, Module: W.Module, Instance: W.Instance}, isModule = x => tag(x) == 'WebAssembly.Module';
    const bytesOf = async r => patch(new Uint8Array(await (await r).arrayBuffer()));
    W.compile = async (x, ...o) => N.compile.call(W, patch(x), ...o); W.compileStreaming = async (r, ...o) => N.compile.call(W, await bytesOf(r), ...o);
    W.instantiate = async (x, i, ...o) => { if (isModule(x)) return hook(await N.instantiate.call(W, x, i), me); const r = await N.instantiate.call(W, patch(x), i, ...o); return {module: r.module, instance: hook(r.instance, me)}; };
    W.instantiateStreaming = async (r, i, ...o) => { const x = await N.instantiate.call(W, await bytesOf(r), i, ...o); return {module: x.module, instance: hook(x.instance, me)}; };
    W.Module = new Proxy(N.Module, {construct: (T, [x, ...o], n) => Reflect.construct(T, [patch(x), ...o], n)}); W.Instance = new Proxy(N.Instance, {construct: (T, a, n) => hook(Reflect.construct(T, a, n), me)});
    // A thread's messages have to go by its mailbox, not by promises, which can't settle while another thread waits.
    if (g.Atomics.waitAsync) g.Atomics.waitAsync = undefined;
    // Programs try this on the page's own thread to learn that they can't wait there, so there it stays as it is.
    if (me !== main) g.Atomics.wait = (m, i, was, ms = Infinity) => { const r = work(me, m, i, was, 0n); if (r === 2 && ms > 0 && ms < 50) { const t = G.performance.now() + ms; while (G.performance.now() < t); } return r === 1 ? 'not-equal' : r === 0 ? 'ok' : 'timed-out'; };
  };
  const readyFor = new WeakSet;

  // Copies a message as the browser would, but lets shared memory through.
  const copy = (g, x, transfer) => {
    try { return g.structuredClone(x, transfer && transfer.length ? {transfer} : undefined); } catch (e) { if (e.name != 'DataCloneError') throw e; }
    const seen = new Map, go = v => {
      if (typeof v == 'function' || typeof v == 'symbol') throw new g.DOMException('A function could not be cloned.', 'DataCloneError');
      if (v === null || typeof v != 'object') return v; if (seen.has(v)) return seen.get(v);
      const t = tag(v), keep = r => (seen.set(v, r), r);
      if (ArrayBuffer.isView(v)) { const C = g[t]; if (tag(v.buffer) != 'SharedArrayBuffer') return keep(g.structuredClone(v)); return keep(new C(v.buffer, v.byteOffset, t == 'DataView' ? v.byteLength : v.length)); }
      if (t == 'Array') { const r = keep(new g.Array(v.length)); for (const k in v) r[k] = go(v[k]); return r; }
      if (t == 'Map') { const r = keep(new g.Map); for (const [a, b] of v) r.set(go(a), go(b)); return r; } if (t == 'Set') { const r = keep(new g.Set); for (const a of v) r.add(go(a)); return r; }
      const proto = Object.getPrototypeOf(v); if (t == 'Object' && (proto === null || Object.getPrototypeOf(proto) === null)) { const r = keep(new g.Object); for (const k of Object.keys(v)) r[k] = go(v[k]); return r; }
      if (t == 'SharedArrayBuffer' || t.startsWith('WebAssembly.') || (transfer && transfer.includes(v))) return keep(v);
      try { return keep(g.structuredClone(v)); } catch { return keep(v); }
    };
    return go(x);
  };
  const patchCode = t => t.replace(/\b(typeof\s+|(?:globalThis|self)\.)(window|document)\b/g, '$1__ga_none');

  A.Threads = (g, A2, abs, luggage) => {
    if (!A.fakeThreads || !g.document) return null;
    if (!readyFor.has(g)) {
      readyFor.add(g); if (!g.__ga_thread) wasm(g, main);
      // The page's own thread may not wait, so programs have it spin and look at the clock. That's where the others get their turn.
      if (!g.__ga_thread) for (const [o, k] of [[g.Performance.prototype, 'now'], [g.Date, 'now']]) { const old = o[k]; Object.defineProperty(o, k, {writable: true, configurable: true, value: function () { if (++calls > 200 && !running && queue.length) { main.busy++; try { step(main); } finally { main.busy--; } } return old.call(this); }}); }
    }
    class Worker extends g.EventTarget {
      constructor(u, o = {}) {
        super();
        const full = abs(u), f = g.document.createElement('iframe'), me = this._ = {name: o.name || '', busy: 0, frame: f};
        f.style.cssText = 'position:fixed;width:1px;height:1px;left:-9px;top:-9px;border:0;opacity:0;pointer-events:none'; f.setAttribute('aria-hidden', 'true');
        (g.document.body || g.document.documentElement).append(f);
        A.quiet = true; const w = me.w = f.contentWindow; A.quiet = false; const def = (k, v) => Object.defineProperty(w, k, {value: v, writable: true, configurable: true});
        def('__ga_thread', me);
        w.eval(A.src); wasm(w, me);
        const url = /^(blob|data):/.test(full) ? g.__ga_me.url : full;
        w.GA_install(A, {kind: 'worker', url, imports: g.__ga_me.imports});
        def('__GA', A);
        // What makes a worker a worker.
        def('name', me.name); def('WorkerGlobalScope', class WorkerGlobalScope { static [Symbol.hasInstance](x) { return x === w; } }); def('DedicatedWorkerGlobalScope', w.WorkerGlobalScope);
        const tell = (type, init) => { const e = type == 'error' ? new g.ErrorEvent('error', {...init, cancelable: true}) : new g.MessageEvent('message', init); this.dispatchEvent(e); return e; };
        def('postMessage', (d, t) => { const c = copy(g, d, Array.isArray(t) ? t : t?.transfer); if (!me.dead) post(g.__ga_thread || main, () => { if (!me.dead) tell('message', {data: c}); }); });
        Object.defineProperty(w.Object.prototype, '__ga_pm', {value: function () { return this; }, configurable: true, writable: true});
        def('close', () => this.terminate()); def('requestAnimationFrame', c => G.requestAnimationFrame(c)); def('cancelAnimationFrame', i => G.cancelAnimationFrame(i));
        w.addEventListener('error', e => { e.preventDefault(); if (e.error === 'unwind') return; if (!tell('error', {message: e.message, filename: e.filename, lineno: e.lineno, error: e.error}).defaultPrevented) console.error(e.error || e.message); });
        w.addEventListener('unhandledrejection', e => { if (e.reason === 'unwind') e.preventDefault(); });
        const read = f => { const b = A.given.get(f); if (b) { const x = new G.XMLHttpRequest; x.open('GET', f, false); x.send(); return x.responseText; } if (/^data:/.test(f)) { const x = new G.XMLHttpRequest; x.open('GET', f, false); x.send(); return x.responseText; } const e = A.find('GET', f); return e ? A.text(e) : null; };
        const load = f => { const t = read(f); if (t == null) throw new w.DOMException(`The script at '${f}' failed to load.`, 'NetworkError'); const s = w.document.createElement('script'); s.text = patchCode(t); w.document.head.append(s); s.remove(); };
        def('importScripts', (...l) => l.forEach(x => load(new w.URL(x, url).href)));
        this.entry(w, me);
        const start = async () => {
          if (o.type != 'module') return load(full);
          // A module can hide the window from itself.
          const own = 'const window=undefined,document=undefined;', e = A.find('GET', full), t = read(full); if (t == null) throw Error('missing ' + full);
          const code = own + patchCode(t).replace(/\b(from|import)\s*("https?:[^"\n]*")/g, (all, k, s) => { const x = A.find('GET', JSON.parse(s)); return x ? k + JSON.stringify(x === e ? full : A.module(x)) : all; });
          await w.eval('u=>import(u)')(A.make(new Blob([code], {type: 'text/javascript;charset=utf-8'})));
        };
        me.waiting = [];
        post(me, () => { if (me.dead) return; const fail = x => { me.waiting = []; tell('error', {message: String(x), error: x}); }, go = () => { const l = me.waiting; me.waiting = null; for (const m of l) post(me, m); };
          if (o.type == 'module') start().then(go, fail); else { try { load(full); go(); } catch (x) { fail(x); } } });
      }
      // The function that a thread runs has to be able to suspend, so it is called through WebAssembly.promising. Its caller expects a
      // result at once: if the thread went to sleep, it is sent off with 'unwind', which such programs know, and called again later.
      entry(w, me) {
        const T = w.WebAssembly.Table.prototype, get = T.get, set = T.set, real = new WeakMap, made = new WeakMap;
        Object.defineProperty(T, '__ga_set', {value: set, configurable: true});
        T.set = function (i, f) { return set.call(this, i, real.get(f) || f); };
        T.get = function (i) {
          const f = get.call(this, i); if (f && made.has(f)) return made.get(f); if (!me.starting || !f || !WA.promising) return f;
          const x = (...a) => {
            const s = me.starting; if (!s) return f(...a);
            me.starting = null;
            if ('result' in s) return s.result;
            const again = r => { me.busy = Math.max(0, me.busy); post(me, () => { me.starting = {result: r}; try { w.dispatchEvent(new w.MessageEvent('message', {data: s.data})); } finally { me.starting = null; } }); };
            let done = false, result, g = f;
            try { g = new WA.Instance(teller, {m: {f, d: r => { done = true; result = r; }}}).exports.r; } catch {} // of another type
            const p = WA.promising(g)(...a);
            if (done) return result;
            p.then(again, e => { if (e !== 'unwind' && !me.dead) w.reportError(e); });
            throw 'unwind';
          };
          real.set(x, f); made.set(f, x); return x;
        };
      }
      postMessage(d, t) {
        const me = this._, c = copy(me.w, d, Array.isArray(t) ? t : t?.transfer);
        const run = () => { if (me.dead) return; const cmd = c && typeof c == 'object' && c.cmd; me.starting = cmd == 'run' || (c && c.start_routine) || (c && typeof c == 'object' && 'wasi_thread_start' in c) ? {data: c} : null; try { me.w.dispatchEvent(new me.w.MessageEvent('message', {data: c})); } finally { me.starting = null; } };
        if (me.waiting) me.waiting.push(run); else post(me, run);
      }
      terminate() { const me = this._; if (me.dead) return; me.dead = true; for (let i = queue.length; i--;) if (queue[i].to === me) queue.splice(i, 1); G.setTimeout(() => me.frame.remove()); }
    }
    for (const t of ['message', 'error', 'messageerror']) { const k = Symbol(t); Object.defineProperty(Worker.prototype, 'on' + t, {configurable: true, get() { return this[k] || null; }, set(f) { this.removeEventListener(t, this[k]); this[k] = f; if (f) this.addEventListener(t, f); }}); }
    return Worker;
  };
}
