// Records the test site, opens the archive with the servers gone, and compares each check with what the live site gave.
import {serve} from './site.mjs'; import {archive, launch, file, watch} from './lib.mjs';
const s = await serve(), url = `http://localhost:${s.port}/`; let bad = 0;
const b = await launch(), live = await b.newPage();
await live.goto(url); await live.waitForFunction('window.DONE', null, {timeout: 20000}).catch(() => console.log('LIVE NOT DONE'));
const want = await live.evaluate('R'); await live.close();
console.log((await archive(url, 'basic.html', '--scope', 'host', '--wait', '10', ...(process.env.ARGS ? process.env.ARGS.split(' ') : []))).trim());
const before = s.log.length;
const p = await b.newPage(), seen = watch(p);
await p.goto(file('basic.html')); await p.waitForFunction('window.DONE', null, {timeout: 20000}).catch(() => { console.log('ARCHIVE NOT DONE'); bad++; });
const got = await p.evaluate('window.R || {}');
if (Object.keys(want).length < 50) { bad++; console.log('  FAIL only', Object.keys(want).length, 'checks ran on the site itself'); }
const allowed = {}; // differences by design
for (const k in want) if (JSON.stringify(want[k]) !== JSON.stringify(got[k]) && !(k in allowed)) { bad++; console.log(`  DIFF ${k}\n    live:    ${want[k]}\n    archive: ${got[k]}`); }
const expect = async (n, f) => { let r; try { r = await f(); } catch (e) { r = String(e).slice(0, 300); } if (r !== true) { bad++; console.log('  FAIL', n, r); } };
await expect('doctype kept', () => p.evaluate('document.compatMode == "CSS1Compat"'));
await expect('external link stays', async () => { await p.click('#lx'); await p.waitForTimeout(300); return await p.evaluate('!!document.getElementById("h")') || 'left'; });
await expect('link to page two', async () => { await p.click('#l2'); await p.waitForSelector('#p2', {timeout: 5000}); return await p.waitForFunction('window.loaded2 == "/page2.html"', null, {timeout: 3000}).then(() => true); });
await expect('title', async () => (await p.title()) == 'Second' || await p.title());
await expect('back button', async () => { await p.goBack(); await p.waitForSelector('#h', {timeout: 5000}); return true; });
await expect('forward button', async () => { await p.goForward(); await p.waitForSelector('#p2', {timeout: 5000}); return true; });
await expect('third page', async () => { await p.click('text=three'); await p.waitForSelector('#p3', {timeout: 5000}); await p.waitForTimeout(200); return await p.evaluate('document.images[0].naturalWidth == 2'); });
await expect('no network', () => s.log.length == before || s.log.slice(before).join('\n').slice(0, 1500));
console.log('page errors:', seen.errors, seen.log.filter(l => !/Failed to load resource/.test(l)).slice(0, 10));
await b.close(); s.close(); console.log(bad ? `${bad} PROBLEMS` : `all ${Object.keys(want).length} checks agree`); process.exit(bad ? 1 : 0);
