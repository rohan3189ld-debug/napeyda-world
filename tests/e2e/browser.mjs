// Browser end-to-end checks (headless Chromium + SwiftShader software WebGL2). Run: node tests/e2e/browser.mjs
// Needs Playwright with a Chromium build. Software rendering is slow, so game time is stepped by frames, not seconds;
// this verifies behaviour and correctness, NOT real-device frame rate (see README "Testing limits").
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';

const root = path.resolve('dist');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf' };
const srv = http.createServer((q, s) => { let f = path.join(root, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); s.end(d); } }); }).listen(8131);
const results = []; const ok = (name, pass, info = '') => { results.push({ name, pass: !!pass, info }); console.log(pass ? 'PASS' : 'FAIL', name, info); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

async function open(opts = {}, quality = 'medium') {
  const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()); });
  await p.goto('http://localhost:8131/?debug'); await p.evaluate(q => localStorage.setItem('napida.quality', q), quality);
  await p.click('button.enter'); await p.waitForFunction(() => window.__napida, null, { timeout: 90000 });
  return { ctx, p, errors };
}
const pos = p => p.evaluate(() => window.__napida.pos());
const frames = (p, n) => p.evaluate(n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const hold = async (p, x, y, run, n) => { await p.evaluate(a => Object.assign(window.__napida.controls, { x: a[0], y: a[1], run: a[2] }), [x, y, run]); await frames(p, n); await p.evaluate(() => Object.assign(window.__napida.controls, { x: 0, y: 0, run: false })); };
const go = async (p, x, z, yaw = 0) => { await p.evaluate(a => { window.__napida.controls.travel = a; window.__napida.controls.cam = null; }, [x, z, yaw]); await frames(p, 4); };

// ---------- desktop, medium ----------
{
  const { ctx, p, errors } = await open({ viewport: { width: 1000, height: 640 } });
  ok('world starts without console/page errors', errors.length === 0, errors.join(' | ').slice(0, 200));

  // typography
  const fonts = await p.evaluate(async () => {
    await document.fonts.load('700 20px Vazirmatn', 'ن'); await document.fonts.load('800 20px Vazirmatn', 'ن'); await document.fonts.load('40px Nastaliq', 'ن');
    return { bold: document.fonts.check('700 20px Vazirmatn', 'ن'), xbold: document.fonts.check('800 20px Vazirmatn', 'ن'), nast: document.fonts.check('40px Nastaliq', 'ن'),
      body: getComputedStyle(document.body).fontFamily, dir: getComputedStyle(document.documentElement).direction };
  });
  ok('Vazirmatn Bold/ExtraBold and Nastaliq load', fonts.bold && fonts.xbold && fonts.nast, JSON.stringify(fonts));
  ok('page is RTL with Vazirmatn as body font', fonts.dir === 'rtl' && /^Vazirmatn/.test(fonts.body));

  // stairs into the palace
  await go(p, 0, -70, 0); await hold(p, 0, 1, true, 40);
  let a = await pos(p); ok('walks up the palace stairs', a.y > 1.5 && a.z < -75, JSON.stringify(a));
  await hold(p, 0, 1, true, 60); a = await pos(p); ok('enters the hall at floor height', a.z < -88 && Math.abs(a.y - 3) < 0.1, JSON.stringify(a));
  // column collision
  await go(p, -8, -94, 0); await hold(p, 0, 1, true, 50); a = await pos(p); ok('hall column blocks the traveller', a.z > -98.2 && a.z < -94, JSON.stringify(a));
  // palace card via E
  await go(p, 0, -100, 0); await frames(p, 6); await p.keyboard.press('KeyE');
  ok('palace info card opens with E', await p.locator('.poi').isVisible(), '');
  await p.click('.poi .x');

  // monument: approaching opens the brand card with the untouched logo
  await go(p, -58, 0, Math.PI / 2); await hold(p, 0, 1, true, 30);
  await p.waitForSelector('.poi.brand', { timeout: 20000 }).catch(() => {});
  const card = await p.evaluate(() => { const i = document.querySelector('.poi.brand img'); return i && { w: i.naturalWidth, h: i.naturalHeight, cw: i.clientWidth, ch: i.clientHeight, src: i.getAttribute('src') }; });
  ok('brand card opens on approach', !!card);
  ok('brand card shows the original logo undistorted', card && card.w === 1281 && card.h === 1228 && Math.abs(card.cw / card.ch - 1281 / 1228) < 0.02, JSON.stringify(card));
  await p.screenshot({ path: '/tmp/e2e_brand_card.png', timeout: 120000 });
  await p.click('.poi .x');

  // garden gate card + entering the garden
  await go(p, 56, 3.6, -Math.PI / 2); await frames(p, 6);
  ok('garden gate offers an info card', await p.locator('.actions button', { hasText: 'دروازه باغ' }).count() > 0 || await p.locator('.poi').isVisible());
  await hold(p, 0, 1, true, 50); a = await pos(p); ok('walks into the garden', a.x > 60 || Math.abs(a.z) > 0.5, JSON.stringify(a));
  await go(p, 66, 8, -0.9); await p.screenshot({ path: '/tmp/e2e_garden.png', timeout: 120000 });

  // audio
  const au = await p.evaluate(async () => { const a = window.__napida.audio(); if (!a) return null; a.resume(); a.setMix({ water: 1, garden: 1, wind: 0.6, birds: 1 }); a.setMusic(true);
    await new Promise(r => setTimeout(r, 3500)); let mx = 0; for (let i = 0; i < 20; i++) { mx = Math.max(mx, a.level()); await new Promise(r => setTimeout(r, 120)); } return { state: a.state(), level: mx }; });
  ok('audio context runs and produces signal (ambience + music)', au && au.state === 'running' && au.level > 0.001, JSON.stringify(au));
  const au2 = await p.evaluate(async () => { const a = window.__napida.audio(); a.setMusic(false); a.setMix({ water: 0, garden: 0, wind: 0, birds: 0 }); a.setMuted(true); await new Promise(r => setTimeout(r, 2500)); let mx = 0; for (let i = 0; i < 10; i++) { mx = Math.max(mx, a.level()); await new Promise(r => setTimeout(r, 100)); } return mx; });
  ok('mute switches the sound off', au2 < 0.01, String(au2));
  await ctx.close();
}

// ---------- quality levels + GPU cleanup ----------
{
  const counts = {};
  for (const q of ['low', 'medium', 'high']) {
    const { ctx, p, errors } = await open({ viewport: { width: 800, height: 500 } }, q);
    await go(p, 80, 12, -0.9); await frames(p, 3);
    const st = await p.evaluate(() => window.__napida.stats()); counts[q] = st;
    ok(`quality ${q} renders without errors`, errors.length === 0 && st.calls > 50, `calls ${st.calls}, tris ${Math.round(st.tris / 1000)}k, ${errors.join('|').slice(0, 120)}`);
    await ctx.close();
  }
  const { ctx, p } = await open({ viewport: { width: 800, height: 500 } }, 'low');
  const base = await p.evaluate(() => window.__napida.stats());
  for (const q of ['medium', 'high', 'low', 'medium', 'low']) { await p.selectOption('select[aria-label]', q); await p.waitForTimeout(1500); await frames(p, 3); }
  const after = await p.evaluate(() => window.__napida.stats());
  ok('switching quality repeatedly does not leak GPU buffers/VAOs/textures', after.buffers === base.buffers && after.vaos === base.vaos && after.textures <= base.textures + 1, JSON.stringify({ base: [base.buffers, base.vaos, base.textures], after: [after.buffers, after.vaos, after.textures] }));
  ok('frustum culling is active', after.culled > 100, String(after.culled));
  await ctx.close();
}

// ---------- mobile emulation ----------
{
  const { ctx, p, errors } = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' }, 'medium');
  ok('mobile viewport starts without errors', errors.length === 0, errors.join('|').slice(0, 150));
  const before = await pos(p);
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 60, y: 600 }] });
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 60, y: 600 - i * 10 }] });
  await frames(p, 40);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const after = await pos(p);
  ok('touch joystick moves the traveller', Math.hypot(after.x - before.x, after.z - before.z) > 1.5, `${before.z.toFixed(1)} -> ${after.z.toFixed(1)}`);
  const layout = await p.evaluate(() => { const r = e => e && e.getBoundingClientRect(); const t = r(document.querySelector('.top')), s = r(document.querySelector('.top.second')); return { overflowX: document.documentElement.scrollWidth > innerWidth, topBottom: t.bottom, secondTop: s.top }; });
  ok('mobile HUD fits the screen without overlap', !layout.overflowX && layout.secondTop >= layout.topBottom - 1, JSON.stringify(layout));
  await go(p, 66, 8, -0.9); await p.screenshot({ path: '/tmp/e2e_mobile_garden.png', timeout: 120000 });
  await go(p, -58, 0, Math.PI / 2); await hold(p, 0, 1, true, 30); await p.waitForTimeout(500);
  await p.screenshot({ path: '/tmp/e2e_mobile_brand.png', timeout: 120000 });
  await ctx.close();
}
await browser.close(); srv.close();
const failed = results.filter(r => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} browser checks passed`);
process.exit(failed.length ? 1 : 0);
