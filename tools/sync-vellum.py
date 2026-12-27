#!/usr/bin/env python3
"""sync-vellum.py PATH: takes the compressor from a checkout of Vellum into src, in Rattle's dialect. Run its build.sh first."""
import re, shutil, sys, pathlib
src = pathlib.Path(sys.argv[1]) / 'src'; out = pathlib.Path(__file__).resolve().parent.parent / 'src'
(out / 'vellum').mkdir(exist_ok=True)
def derive(s):
    def f(m):
        d = m.group(1) or ''
        if 'Copy' in d: return m.group(0)
        return (d.replace(')]', ', Drop)]') if d else '#[derive(Drop)]\n') + m.group(2)
    return re.sub(r'(#\[derive\([^)]*\)\]\n)?((?:pub )?(?:struct|enum) )', f, s)
for name in ['model', 'contexts', 'wasm']:
    s = (src / f'{name}.rs').read_text()
    s = re.sub(r'crate::(contexts|model|wasm)', r'crate::vellum::\1', s)
    s = re.sub(r'^#\[allow\(dead_code\)\] const _.*\n', '', s, flags=re.M)
    if '/// Settings to try' in s: s = s[:s.index('/// Settings to try')] + s[s.index('// Sums in a fixed order'):]
    s = re.sub(r'tune\(\d+, ([0-9.]+)\)', r'\1', s)
    (out / 'vellum' / f'{name}.rt').write_text(derive(s))
s = (src / 'lib.rs').read_text()
s = s.replace('#[cfg(target_arch = "wasm32")]\npub mod ffi;\n', '').replace('use model::', 'use crate::vellum::model::').replace('//! ', '// ').replace('//!', '//')
(out / 'vellum.rt').write_text(derive(s))
for n in ['vellum.wasm', 'vellum.js']: shutil.copy(pathlib.Path(sys.argv[1]) / 'dist' / n, out / 'runtime' / n)
