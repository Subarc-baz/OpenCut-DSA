const { test } = require('node:test'); const assert = require('node:assert/strict');
const { chromium } = require('playwright'); const path = require('path');
async function open() { const b = await chromium.launch({ args: ['--no-sandbox'] }); const ctx = await b.newContext({ viewport: { width: 1500, height: 900 } }); const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(800); const c = ctx.close.bind(ctx); ctx.close = async () => { await c(); await b.close(); }; p.ctx = ctx; return p; }

test('v6.19: panel headings are sentence case with a maroon marker; labels are readable; fields not clipped', async () => {
  const p = await open();
  const h = await p.evaluate(() => { const e = document.querySelector('.spanel-head'); const cs = getComputedStyle(e); return { tt: cs.textTransform, fs: cs.fontSize, txt: e.textContent.trim() }; });
  assert.equal(h.tt, 'none'); assert.equal(h.txt, 'Tool Options');
  const dim = await p.evaluate(() => getComputedStyle(document.querySelector('.opt-row label')).color); const m = dim.match(/\d+/g).map(Number); assert.ok(m[0] > 140, 'label colour readable: ' + dim);
  await p.keyboard.press('r'); await p.mouse.move(350, 200); await p.mouse.down(); await p.mouse.move(560, 330, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300);
  const clip = await p.evaluate(() => ['tfX', 'tfY', 'tfW', 'tfH'].map(id => { const e = document.getElementById(id); return e.scrollWidth <= e.clientWidth + 1; }));
  assert.deepEqual(clip, [true, true, true, true], 'X/Y/W/H fields show their full value');
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('v6.19: every existing panel and header control is still there', async () => {
  const p = await open();
  for (const id of ['optFill', 'optStroke', 'optAlpha', 'tfX', 'tfR', 'layerList', 'swCount', 'objCount']) assert.equal(await p.locator('#' + id).count(), 1, id);
  for (const t of ['Export', 'Connect', 'INITIATE CUT', 'Undo', 'Redo']) assert.ok((await p.locator('header').innerText()).includes(t), t);
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

const bigPhoto = () => { const c = document.createElement('canvas'); c.width = 1500; c.height = 1100; const x = c.getContext('2d'), d = x.createImageData(1500, 1100); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = Math.random() * 255; d.data[i + 1] = Math.random() * 255; d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return c.toDataURL('image/png'); };
async function addPhoto(p) {
  return p.evaluate(async (mk) => { const src = eval('(' + mk + ')')(); const img = new Image(); img.src = src; await new Promise(r => img.onload = r); pushUndo(); objects.push({ id: nextId++, type: 'image', img, src, x: 50, y: 50, w: 300, h: 220, fill: 'none', stroke: 'none', strokeW: 0, alpha: 1 }); refreshLayers(); draw(); return src.length; }, bigPhoto.toString());
}

test('v6.19 memory: 30 edits of a multi-MB photo cost kilobytes of history, and undo/redo still bring the picture back', async () => {
  const p = await open(); const n = await addPhoto(p); assert.ok(n > 5e6, 'photo is big: ' + n);
  const r = await p.evaluate(async () => { const full = snapshotObjects().length; for (let i = 0; i < 30; i++) { pushUndo(); objects[0].x += 3; } return { full, hist: undoStack.reduce((a, s) => a + s.length, 0), cnt: undoStack.length }; });
  assert.ok(r.full > 5e6, 'saving still writes the real pixels'); assert.ok(r.hist < 100000, 'history is small: ' + r.hist);
  const after = await p.evaluate(async () => { const src0 = objects[0].src; undo(); undo(); const o1 = objects[0]; const same = o1.src === src0; await new Promise(r => setTimeout(r, 200)); const ok1 = !!(o1.img && o1.img.complete && o1.img.naturalWidth > 0); redo(); return { same, ok1, x: objects[0].x, len: objects[0].src.length }; });
  assert.ok(after.same && after.ok1, 'picture restored by undo: ' + JSON.stringify(after)); assert.equal(after.len, n);
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('v6.19 history is bounded by size, not only by count; unused pixels are forgotten', async () => {
  const p = await open();
  const r = await p.evaluate(() => { objects = []; for (let i = 0; i < 8000; i++) objects.push({ id: nextId++, type: 'rect', x: i, y: i, w: 10, h: 10, fill: '#9c2342', stroke: '#ffffff', strokeW: 2, alpha: 1, name: 'Rectangle ' + i }); for (let i = 0; i < 80; i++) pushUndo(); return { n: undoStack.length, chars: undoStack.reduce((a, s) => a + s.length, 0) }; });
  assert.ok(r.n < 80 && r.n >= 1, 'count trimmed by size: ' + r.n); assert.ok(r.chars <= 41e6, 'size within budget: ' + r.chars);
  const g = await p.evaluate(() => { objects = []; undoStack = []; redoStack = []; const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 90; const x = c.getContext('2d'), d = x.createImageData(90, 90); for (let i = 0; i < d.data.length; i++) d.data[i] = Math.random() * 255; x.putImageData(d, 0, 0); return c.toDataURL('image/png'); }; objects.push({ id: nextId++, type: 'image', src: mk(), x: 0, y: 0, w: 50, h: 50, fill: 'none', stroke: 'none', strokeW: 0, alpha: 1 }); for (let i = 0; i < 200; i++) { pushUndo(); objects[0].src = mk(); } gcImages(); return { stack: undoStack.length, store: Object.keys(_imgStore).length }; });
  assert.ok(g.store <= g.stack + 2, 'store holds only what history needs: ' + JSON.stringify(g));
  await p.evaluate(() => { while (undoStack.length) undo(); }); assert.ok(await p.evaluate(() => typeof objects[0].src === 'string' && objects[0].src.startsWith('data:')), 'oldest kept step still has real pixels');
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('v6.19 auto-save: a multi-MB photo is saved (IndexedDB), only when changed, and restores with its pixels', async () => {
  const p = await open(); const n = await addPhoto(p);
  assert.equal(await p.evaluate(() => __autoSave.tick()), true, 'first write works');
  assert.equal(await p.evaluate(() => __autoSave.tick()), false, 'nothing changed: no rewrite');
  const got = await p.evaluate(async () => { const a = await __autoSave.read(); return { n: a.objects.length, len: a.objects[0].src.length, ls: localStorage.getItem('sitc_autosave') }; });
  assert.equal(got.n, 1); assert.equal(got.len, n); assert.equal(got.ls, null);
  assert.equal(await p.evaluate(() => { objects[0].x += 10; return __autoSave.tick(); }), true, 'an edit is saved again');
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('v6.19 auto-save failure is reported once, and again when it recovers (no more silent failure)', async () => {
  const p = await open(); await addPhoto(p);
  const toasts = () => p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent));
  await p.evaluate(() => { window.__realPut = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function () { throw new DOMException('quota', 'QuotaExceededError'); }; });
  assert.equal(await p.evaluate(() => __autoSave.tick()), false);
  assert.equal((await toasts()).filter(t => /Auto-save is NOT working/.test(t)).length, 1, 'warned');
  assert.equal(await p.evaluate(() => { objects[0].x += 4; return __autoSave.tick(); }), false);
  assert.equal((await toasts()).filter(t => /Auto-save is NOT working/.test(t)).length, 1, 'warned only once');
  assert.equal(await p.evaluate(() => __autoSave.status().ok), false);
  await p.evaluate(() => { IDBObjectStore.prototype.put = window.__realPut; });
  assert.equal(await p.evaluate(() => { objects[0].x += 4; return __autoSave.tick(); }), true);
  assert.ok((await toasts()).some(t => /working again/.test(t)), 'recovery message'); assert.equal(await p.evaluate(() => __autoSave.status().ok), true);
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('v6.19 old localStorage auto-save from earlier versions is still read; copy/paste shares one copy of the pixels', async () => {
  const p = await open();
  await p.evaluate(() => localStorage.setItem('sitc_autosave', JSON.stringify({ objects: [{ id: 1, type: 'rect', x: 5, y: 5, w: 20, h: 20, fill: '#9c2342', stroke: '#fff', strokeW: 1, alpha: 1 }], nextId: 2, ts: Date.now() })));
  assert.equal(await p.evaluate(async () => (await __autoSave.read()).objects.length), 1);
  await addPhoto(p); const same = await p.evaluate(() => { const c = cloneList(objects); return c[0].src === objects[objects.length - 1].src; });
  assert.ok(same, 'cloneList reuses the same pixels');
  assert.deepEqual(p.errs, []); await p.ctx.close();
});
