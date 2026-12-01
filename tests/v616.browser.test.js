// v6.16 browser tests: ruler guides, smart snapping, project library, arrow nudge, accessibility settings, project file round-trip.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const FILE = process.env.APP_HTML || path.resolve(__dirname, '..', 'index.html');
const EXE = process.env.CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium-1194/chrome-linux/chrome') ? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' : undefined);
let browser;
test.before(async () => { browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }); });
test.after(async () => { await browser.close(); });
async function open() {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + FILE); await p.waitForTimeout(350); p.errs = errs; p.ctx = ctx;
  await p.evaluate(() => { gridOn = false; snapOn = false; }); return p;
}
const S = async p => { const t = await p.evaluate(() => ({ z: zoom, x: panX, y: panY })), b = await p.locator('#cvs').boundingBox(); return (x, y) => [b.x + x * t.z + t.x, b.y + y * t.z + t.y]; };
const drag = async (p, a, b) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...b, { steps: 6 }); await p.mouse.up(); };
async function rect(p, s, x, y, w, h) { await p.keyboard.press('r'); await drag(p, s(x, y), s(x + w, y + h)); await p.keyboard.press('v'); }

test('guides: drag from the top ruler makes a horizontal guide, left ruler a vertical one; dropping back on the ruler deletes', async () => {
  const p = await open(); const b = await p.locator('#cvs').boundingBox(), s = await S(p);
  await drag(p, [b.x + 300, b.y + 10], [b.x + 300, b.y + 260]);
  let g = await p.evaluate(() => Guides.get()); assert.equal(g.h.length, 1); assert.equal(g.v.length, 0);
  assert.ok(Math.abs(g.h[0] - (260 - (await p.evaluate(() => panY))) / (await p.evaluate(() => zoom))) < 1.5, JSON.stringify(g));
  await drag(p, [b.x + 10, b.y + 300], [b.x + 400, b.y + 300]); g = await p.evaluate(() => Guides.get()); assert.equal(g.v.length, 1);
  await drag(p, [b.x + 400, b.y + 300], [b.x + 8, b.y + 300]);                      /* drag the vertical guide back onto the left ruler */
  g = await p.evaluate(() => Guides.get()); assert.equal(g.v.length, 0); assert.equal(g.h.length, 1);
  assert.equal(await p.evaluate(() => objects.length), 0, 'no stray objects were drawn'); assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('smart snapping: a dragged object snaps its edge to a guide and to another object, shows a guide line, and U turns it off', async () => {
  const p = await open(); const s = await S(p);
  await p.evaluate(() => { Guides.set({ v: [500], h: [] }); });
  await rect(p, s, 100, 100, 100, 80);                                                /* A */
  await rect(p, s, 300, 300, 120, 60);                                                /* B */
  await p.evaluate(() => { selIds = [objects[1].id]; sel = objects[1]; selIdx = 1; });
  const w = await p.evaluate(() => objects[1].w);
  await p.mouse.move(...s(360, 330)); await p.mouse.down();
  await p.mouse.move(...s(360 + 500 - 420 + 3, 330), { steps: 8 });                   /* right edge ends 3px short of the guide at x=500 */
  const live = await p.evaluate(() => Guides.lines().length); await p.mouse.up();
  const r = await p.evaluate(() => { const o = objects[1]; return o.x + o.w; }); assert.ok(Math.abs(r - 500) < 0.6, 'right edge snapped to guide: ' + r); assert.ok(live >= 1, 'a snap line was shown');
  assert.equal(await p.evaluate(() => Guides.lines().length), 0, 'snap line cleared after drop');
  /* snap to A's top edge (y=100) */
  const y0 = await p.evaluate(() => objects[1].y);
  await p.mouse.move(...s(430, y0 + 20)); await p.mouse.down(); await p.mouse.move(...s(430, 100 + 20 + 4), { steps: 8 }); await p.mouse.up();
  const ty = await p.evaluate(() => objects[1].y); assert.ok(Math.abs(ty - 100) < 0.6, 'top edge snapped to object A: ' + ty);
  /* U toggles off */
  await p.keyboard.press('u'); assert.equal(await p.evaluate(() => Guides.smart()), false);
  const y1 = await p.evaluate(() => objects[1].y);
  await p.mouse.move(...s(430, y1 + 20)); await p.mouse.down(); await p.mouse.move(...s(430, y1 + 20 + 183), { steps: 8 }); await p.mouse.up();
  const y2 = await p.evaluate(() => objects[1].y); assert.ok(Math.abs(y2 - (y1 + 183)) < 1.5, 'free drag with smart guides off: ' + (y2 - y1));
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('arrow keys nudge 1px, Shift+arrow 10px, a burst is one undo step; ignored while typing in a field', async () => {
  const p = await open(); const s = await S(p); await rect(p, s, 100, 100, 100, 80);
  await p.evaluate(() => { selIds = [objects[0].id]; sel = objects[0]; selIdx = 0; }); const x0 = await p.evaluate(() => objects[0].x), y0 = await p.evaluate(() => objects[0].y);
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Shift+ArrowDown');
  let o = await p.evaluate(() => ({ x: objects[0].x, y: objects[0].y })); assert.equal(o.x, x0 + 2); assert.equal(o.y, y0 + 10);
  await p.evaluate(() => undo()); o = await p.evaluate(() => ({ x: objects[0].x, y: objects[0].y })); assert.equal(o.x, x0); assert.equal(o.y, y0);
  await p.evaluate(() => { selIds = [objects[0].id]; sel = objects[0]; selIdx = 0; });
  await p.evaluate(() => { const i = document.createElement('input'); i.id = 'tmpIn'; document.body.appendChild(i); i.focus(); });
  await p.keyboard.press('ArrowLeft'); assert.equal(await p.evaluate(() => objects[0].x), x0, 'typing field keeps its arrow keys');
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('project library: save, list, rename, open restores objects, guides and name; duplicate and delete work', async () => {
  const p = await open(); const s = await S(p); await rect(p, s, 100, 100, 100, 80); await rect(p, s, 300, 200, 60, 60);
  await p.evaluate(() => Guides.set({ v: [250], h: [140, 400] }));
  await p.click('#btnProjects'); assert.ok(await p.locator('#projDlg').count());
  await p.fill('#projName', 'Sticker sheet'); await p.click('#projSave'); await p.waitForSelector('.projRow');
  assert.equal(await p.locator('.projRow').count(), 1); assert.ok((await p.textContent('#btnProjects')).includes('Sticker sheet'));
  await p.keyboard.press('Escape'); assert.equal(await p.locator('#projDlg').count(), 0);
  await p.evaluate(() => { Guides.clear(); objects.length = 0; refreshLayers(); draw(); });
  await p.keyboard.press('Control+Shift+O'); await p.waitForSelector('.projRow'); await p.click('.projRow [data-a=open]'); await p.waitForTimeout(300);
  const r = await p.evaluate(() => ({ n: objects.length, g: Guides.get(), name: Projects.name() })); assert.equal(r.n, 2); assert.deepEqual(r.g, { v: [250], h: [140, 400] }); assert.equal(r.name, 'Sticker sheet');
  await p.keyboard.press('Control+Shift+O'); await p.waitForSelector('.projRow'); await p.click('.projRow [data-a=dup]'); await p.waitForFunction(() => document.querySelectorAll('.projRow').length === 2);
  p.on('dialog', d => d.accept()); await p.locator('.projRow [data-a=del]').first().click(); await p.waitForFunction(() => document.querySelectorAll('.projRow').length === 1);
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('project file round-trip keeps guides, mat size and name; autosave restore row loads the auto-save', async () => {
  const p = await open(); const s = await S(p); await rect(p, s, 100, 100, 100, 80);
  await p.evaluate(() => { Guides.set({ v: [111], h: [] }); Projects.name('Round trip'); });
  const j = await p.evaluate(() => Projects.serialize()); assert.equal(j.name, 'Round trip'); assert.equal(j.matW, 12); assert.deepEqual(j.guides, { v: [111], h: [] }); assert.equal(j.objects.length, 1);
  await p.evaluate(() => { Guides.clear(); objects.length = 0; Projects.name('x'); });
  await p.evaluate(j => Projects.apply(j), j); assert.equal(await p.evaluate(() => objects.length), 1); assert.deepEqual(await p.evaluate(() => Guides.get()), { v: [111], h: [] }); assert.equal(await p.evaluate(() => Projects.name()), 'Round trip');
  await p.evaluate(() => localStorage.setItem('sitc_autosave', JSON.stringify({ objects: JSON.parse(snapshotObjects()).concat([]), nextId: nextId, ts: Date.now() })));
  await p.evaluate(() => { objects.length = 0; draw(); }); await p.click('#btnProjects'); await p.click('#projAuto'); await p.waitForFunction(() => objects.length === 1, null, { timeout: 5000 }); assert.equal(await p.evaluate(() => objects.length), 1, 'auto-save restored the stored object');
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('accessibility: settings apply classes and persist, labels exist on icon buttons, shortcuts dialog is a dialog with the new entries and closes on Escape', async () => {
  const p = await open(); await p.evaluate(() => showShortcuts());
  assert.equal(await p.locator('#shortcutsDlg[role=dialog]').count(), 1); const txt = await p.textContent('#shortcutsDlg');
  for (const t of ['Nudge selection', 'ruler', 'Smart guides', 'Project library']) assert.ok(txt.includes(t), 'shortcut list mentions ' + t);
  await p.check('#a11yHc'); await p.check('#a11yBig'); await p.check('#a11yRm');
  assert.ok(await p.evaluate(() => ['hc', 'big', 'rm'].every(c => document.documentElement.classList.contains(c))));
  await p.uncheck('#a11ySmart'); assert.equal(await p.evaluate(() => Guides.smart()), false);
  await p.click('#a11yClearG'); await p.keyboard.press('Escape'); assert.equal(await p.locator('#shortcutsDlg').count(), 0);
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('sitc_a11y'))); assert.deepEqual(saved, { hc: true, big: true, rm: true });
  await p.reload(); await p.waitForTimeout(400); assert.ok(await p.evaluate(() => document.documentElement.classList.contains('hc')), 'persisted after reload');
  const unl = await p.evaluate(() => [].filter.call(document.querySelectorAll('button'), b => b.offsetParent && !b.getAttribute('aria-label') && !(b.textContent || '').trim()).map(b => b.id || b.className)); assert.deepEqual(unl, [], 'unlabeled buttons');
  await p.evaluate(() => toast('hi')); assert.equal(await p.locator('.toast[role=status]').count(), 1);
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.tbtn')).outlineStyle !== undefined), true);
  assert.deepEqual(p.errs, []); await p.ctx.close();
});
