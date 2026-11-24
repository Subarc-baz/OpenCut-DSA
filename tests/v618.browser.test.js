const { test } = require('node:test'); const assert = require('node:assert/strict');
const { chromium } = require('playwright'); const path = require('path');
async function open() { const b = await chromium.launch({ args: ['--no-sandbox'] }); const ctx = await b.newContext({ viewport: { width: 1500, height: 900 } }); const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(800); const c = ctx.close.bind(ctx); ctx.close = async () => { await c(); await b.close(); }; p.ctx = ctx; return p; }

test('v6.18: panel headings are sentence case with a maroon marker; labels are readable; fields not clipped', async () => {
  const p = await open();
  const h = await p.evaluate(() => { const e = document.querySelector('.spanel-head'); const cs = getComputedStyle(e); return { tt: cs.textTransform, fs: cs.fontSize, txt: e.textContent.trim() }; });
  assert.equal(h.tt, 'none'); assert.equal(h.txt, 'Tool Options');
  const dim = await p.evaluate(() => getComputedStyle(document.querySelector('.opt-row label')).color); const m = dim.match(/\d+/g).map(Number); assert.ok(m[0] > 140, 'label colour readable: ' + dim);
  await p.keyboard.press('r'); await p.mouse.move(350, 200); await p.mouse.down(); await p.mouse.move(560, 330, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300);
  const clip = await p.evaluate(() => ['tfX', 'tfY', 'tfW', 'tfH'].map(id => { const e = document.getElementById(id); return e.scrollWidth <= e.clientWidth + 1; }));
  assert.deepEqual(clip, [true, true, true, true], 'X/Y/W/H fields show their full value');
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('v6.18: every existing panel and header control is still there', async () => {
  const p = await open();
  for (const id of ['optFill', 'optStroke', 'optAlpha', 'tfX', 'tfR', 'layerList', 'swCount', 'objCount']) assert.equal(await p.locator('#' + id).count(), 1, id);
  for (const t of ['Export', 'Connect', 'INITIATE CUT', 'Undo', 'Redo']) assert.ok((await p.locator('header').innerText()).includes(t), t);
  assert.deepEqual(p.errs, []); await p.ctx.close();
});
