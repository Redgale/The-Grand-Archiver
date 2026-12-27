// Names of files in the memory of compiled programs, where they stand readable even if the program came compressed.
function (KINDS) {
  const out = new Set, end = Date.now() + 25000, re = new RegExp('(?:https?://)?[\\w./%~@+&{}:$ -]{0,180}[\\w}]\\.(?:' + KINDS + ')(?![\\w])', 'gi'), wide = /(?:[\x20-\x7e]\0){6,}/g, STEP = 1 << 22;
  const take = t => { for (const m of t.matchAll(re)) { if (out.size < 30000) out.add(m[0].trim()); } };
  for (const m of this) {
    const b = m.buffer, n = b.byteLength;
    for (let i = 0; i < n && Date.now() < end; i += STEP) {
      const part = new Uint8Array(Math.min(STEP + 400, n - i)); part.set(new Uint8Array(b, i, part.length));
      const t = new TextDecoder('latin1').decode(part); take(t);
      for (const w of t.matchAll(wide)) { const s = w[0].replace(/\0/g, ''); if (s.includes('.')) take(s); }
    }
  }
  return JSON.stringify([...out]);
}
