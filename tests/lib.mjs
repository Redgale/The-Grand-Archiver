import {chromium, firefox} from 'playwright-core'; import fs from 'fs'; import os from 'os'; import path from 'path'; import {spawnSync, spawn} from 'child_process'; import {fileURLToPath, pathToFileURL} from 'url';
export const root = fileURLToPath(new URL('..', import.meta.url)), out = root + 'tests/out/'; fs.mkdirSync(out, {recursive: true});
export const bin = process.env.GA_BIN || root + 'build/grand-archiver';
export function archive(url, name, ...args) { return new Promise((r, j) => { const p = spawn(bin, [url, '-o', out + name, ...args]); let t = ''; p.stdout.on('data', d => t += d); p.stderr.on('data', d => t += d); p.on('close', c => c ? j(Error(t)) : r(t)); }); }
const cache = os.homedir() + '/.cache/ms-playwright/', dir = fs.readdirSync(cache).filter(d => /^chromium-/.test(d)).sort().pop();
export const chrome = process.env.CHROME || cache + dir + '/' + fs.readdirSync(cache + dir).find(d => d.startsWith('chrome-linux')) + '/chrome';
export const launch = (o = {}) => chromium.launch({executablePath: chrome, headless: true, args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'], ...o});
export const file = name => pathToFileURL(out + name).href;
export function watch(page) { const seen = {net: [], errors: [], log: []}; page.on('request', r => { if (/^(https?|wss?):/.test(r.url())) seen.net.push(r.url()); }); page.on('pageerror', e => seen.errors.push(e.message)); page.on('console', m => seen.log.push(m.type() + ': ' + m.text())); return seen; }
