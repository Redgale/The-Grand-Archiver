// Unpacks files that Vellum packed, several at once, each in a worker of its own.
//
//   const files = await Vellum.unpack([Uint8Array, ...], wasm, share => bar.value = share);
//
// Each worker takes up to about 150 MB while it runs, so there are fewer of them where memory is short.
// `wasm` holds the bytes of vellum.wasm. `share` goes from 0 to 1.
const Vellum = {
  worker: function () {
    let m;
    onmessage = async e => {
      const {wasm, id, data} = e.data;
      try {
        m ||= (await WebAssembly.instantiate(wasm, {})).instance.exports;
        const at = m.room(data.length); new Uint8Array(m.memory.buffer).set(data, at);
        const size = m.open(); if (size < 0) throw Error('not packed by Vellum, or damaged');
        for (let n = 0, was = -1; n < size;) { n = m.run(16384); if (n == was) throw Error('damaged'); was = n; postMessage({id, n}); }
        if (!m.good()) throw Error('damaged');
        const out = new Uint8Array(m.memory.buffer, m.at(), size).slice();
        postMessage({id, out}, [out.buffer]);
      } catch (x) { postMessage({id, error: String(x && x.message || x)}); }
    };
  },
  // The size that a packed file will have.
  size(d) { let i = 1, n = 0, k = 1; if (d[0] != 15 && d[0] & 8) while (d[i++] > 127); for (;; k *= 128) { const b = d[i++]; n += (b & 127) * k; if (b < 128) return n; } },
  unpack(list, wasm, progress = () => {}, most = Math.min(navigator.hardwareConcurrency || 4, navigator.deviceMemory || 8, 8)) {
    if (!list.length) return Promise.resolve([]);
    const url = URL.createObjectURL(new Blob(['(' + Vellum.worker + ')()'], {type: 'text/javascript'})), sizes = list.map(Vellum.size), total = sizes.reduce((a, b) => a + b, 0) || 1, got = list.map(() => 0), out = [];
    // The longest first, so that no worker is left alone with it at the end.
    const order = list.map((_, i) => i).sort((a, b) => sizes[b] - sizes[a]), workers = [];
    return new Promise((done, fail) => {
      let left = list.length;
      const end = () => { for (const w of workers) w.terminate(); URL.revokeObjectURL(url); };
      const next = w => { const id = order.shift(); if (id == null) { w.terminate(); return; } w.postMessage({wasm, id, data: list[id]}); };
      for (let i = 0; i < Math.min(most, list.length); i++) {
        const w = new Worker(url); workers.push(w);
        w.onmessage = ({data: {id, n, out: o, error}}) => {
          if (error) { end(); fail(Error(error)); return; }
          got[id] = o ? o.length : n; progress(got.reduce((a, b) => a + b, 0) / total);
          if (o) { out[id] = o; if (!--left) { end(); done(out); } else next(w); }
        };
        w.onerror = e => { end(); fail(Error(e.message || 'the worker failed')); };
        next(w);
      }
    });
  }
};
