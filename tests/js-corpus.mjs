// Runs the rewriter over real JavaScript and compares its tokens with the original's.
// usage: node js-corpus.mjs FILE.js...   (or a file with one path a line, as @list)
import * as acorn from 'acorn'; import fs from 'fs'; import {execFileSync} from 'child_process'; import os from 'os'; import {fileURLToPath} from 'url';
const bin = fileURLToPath(new URL('../build/grand-archiver', import.meta.url)), tmp = fs.mkdtempSync(os.tmpdir() + '/ga-');
let files = process.argv.slice(2).flatMap(f => f[0] == '@' ? fs.readFileSync(f.slice(1), 'utf8').trim().split('\n') : [f]);
const opts = t => ({ecmaVersion: 'latest', sourceType: t, allowHashBang: true, allowReturnOutsideFunction: true});
// Undoes the renames on the rewritten token list, guided by the original's.
const undo = (a, b) => {
  const o = [], is = (k, ...w) => w.every((x, i) => b[k + i]?.endsWith(':' + x) || b[k + i]?.startsWith(x + ':'));
  for (let k = 0; k < b.length; k++) {
    const want = a[o.length];
    if (b[k] == 'name:location' && b[k + 1] == '::undefined' && b[k + 2] == 'name:__ga_location' && a[o.length + 1] != '::undefined') { o.push('name:location'); k += 2; }
    else if (is(k, 'location', 'as', '__ga_location') && a[o.length + 1] != 'name:as') { o.push('name:location'); k += 2; }
    else if (is(k, '__ga_location', 'as', 'location') && a[o.length + 1] != 'name:as') { o.push('name:location'); k += 2; }
    else if (b[k] == 'name:__ga_pm') k += 4;
    else if (b[k] == 'name:__ga_key' || b[k] == 'name:__ga_code') { k++; let d = 1, j = k + 1; for (; d; j++) { if (b[j] == '(:undefined' || b[j].startsWith('(')) d++; else if (b[j].startsWith(')')) d--; } b[j - 1] = 'gone'; }
    else if (b[k] == 'gone') {}
    else if (b[k] == 'name:__ga_import') { o.push('import:import', '(:undefined'); k += 2; if (b[k + 1] == ',:undefined') k++; }
    else o.push(b[k].replace('__ga_location', 'location').replace('__ga_eval', 'eval'));
    if (/^string:https:/.test(o.at(-1)) && /^string:[./]/.test(want)) o[o.length - 1] = want;
    if (o.at(-1) == 'string:https://x.test/dir/app.js' && want == 'import:import') o.splice(-1, 1, ...a.slice(o.length - 1, o.length + 4));
  }
  return o; };
// RUNTIME=1 tests the runtime's own rewriter instead, for code that is made while a page runs.
let code = null;
if (process.env.RUNTIME) { const t = fs.readFileSync(new URL('../src/runtime/runtime.js', import.meta.url), 'utf8'); const A = (0, eval)(t.slice(t.indexOf('function GA_archive'), t.indexOf('\nfunction GA_install')) + '\nGA_archive')({res: [], sizes: []}, []); code = A.code; }
let ok = 0, bad = 0, skip = 0;
for (const f of files) {
  if (!fs.statSync(f).isFile()) continue;
  const src = fs.readFileSync(f, 'utf8'); let type = 'script';
  const parse = (s, t) => acorn.parse(s, {...opts(t), onToken: undefined});
  try { parse(src, 'script'); } catch { try { parse(src, 'module'); type = 'module'; } catch { skip++; continue; } }
  let out;
  if (code) { out = code(src, 'https://x.test/dir/app.js'); if (code(out, 'https://x.test/dir/app.js') !== out) { console.log('BAD', f, 'changes its own output'); bad++; continue; } }
  else { execFileSync(bin, ['js', f, tmp + '/o.js']); out = fs.readFileSync(tmp + '/o.js', 'utf8'); }
  const list = (s) => { const o = []; acorn.parse(s, {...opts(type), onToken: k => o.push(k.type.label + ':' + (typeof k.value == 'object' ? k.value?.pattern + '/' + k.value?.flags : k.value))}); return o; };
  try {
    parse(out, type);
    const a = list(src), b = undo(a, list(out));
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    if (i < a.length || a.length != b.length) throw Error(`token ${i}: ${a.slice(Math.max(0, i - 4), i + 3).join(' ').slice(0, 200)}  =>  ${b.slice(Math.max(0, i - 4), i + 3).join(' ').slice(0, 200)}`);
    ok++;
  } catch (e) { bad++; console.log('BAD', f, String(e.message).slice(0, 600)); }
}
console.log({ok, bad, skip}); process.exit(bad ? 1 : 0);
