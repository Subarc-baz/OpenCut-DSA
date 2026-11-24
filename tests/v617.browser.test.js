// v6.17 browser tests: Image Trace, Repeat, Auto-arrange, units + proportion lock, Text on Path.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const FILE = process.env.APP_HTML || path.resolve(__dirname, '..', 'index.html');
const EXE = process.env.CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium-1194/chrome-linux/chrome') ? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' : undefined);
const REG = process.env.FONT_TTF || '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
let browser;
test.before(async () => { browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }); });
test.after(async () => { await browser.close(); });
async function open() {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + FILE); await p.waitForTimeout(350); p.errs = errs; p.ctx = ctx;
  await p.evaluate(() => { gridOn = false; snapOn = false; }); return p;
}
const rect = (x, y, w, h, extra) => Object.assign({ type: 'rect', x, y, w, h, fill: '#9c2342', stroke: 'none', strokeW: 0, alpha: 1, name: 'r' }, extra || {});
async function add(p, o) { return p.evaluate(o => { o.id = nextId++; objects.push(o); refreshLayers(); draw(); return o.id; }, o); }
const sel = (p, ids) => p.evaluate(ids => selectMany(ids), ids);
const bounds = p => p.evaluate(() => objects.map(o => { const b = objBounds(o); return { id: o.id, x: b.x, y: b.y, w: b.w, h: b.h, type: o.type, fill: o.fill, gid: o.gid, hidden: o.hidden }; }));

test('units and exact size: mm / cm / px in the Transform fields, typed sizes are exact, Keep proportions follows the edited field, choice is remembered', async () => {
  const p = await open(); await add(p, rect(96, 96, 192, 96)); await sel(p, [await p.evaluate(() => objects[0].id)]);
  assert.equal(await p.inputValue('#tfW'), '2.00'); assert.equal(await p.inputValue('#tfUnit'), 'in');
  await p.selectOption('#tfUnit', 'mm'); assert.equal(await p.inputValue('#tfW'), '50.8'); assert.equal(await p.inputValue('#tfH'), '25.4'); assert.equal(await p.inputValue('#tfX'), '25.4');
  await p.fill('#tfW', '25.4'); await p.press('#tfW', 'Tab'); let o = await p.evaluate(() => ({ w: objects[0].w, h: objects[0].h })); assert.ok(Math.abs(o.w - 96) < 0.05 && Math.abs(o.h - 96) < 0.05, 'W typed in mm, H untouched: ' + JSON.stringify(o));
  await p.check('#tfLock'); await p.fill('#tfH', '50.8'); await p.press('#tfH', 'Tab'); o = await p.evaluate(() => ({ w: objects[0].w, h: objects[0].h })); assert.ok(Math.abs(o.h - 192) < 0.1 && Math.abs(o.w - 192) < 0.1, 'locked: editing H scales W the same: ' + JSON.stringify(o));
  assert.equal(await p.inputValue('#tfW'), '50.8');
  await p.uncheck('#tfLock'); await p.selectOption('#tfUnit', 'px'); assert.equal(await p.inputValue('#tfW'), '192.0'); await p.fill('#tfW', '100'); await p.press('#tfW', 'Tab'); assert.ok(Math.abs(await p.evaluate(() => objects[0].w) - 100) < 0.05);
  await p.selectOption('#tfUnit', 'cm'); assert.equal(await p.inputValue('#tfW'), '2.65');
  await p.evaluate(() => { undo(); undo(); }); await p.reload(); await p.waitForTimeout(400);
  assert.equal(await p.inputValue('#tfUnit'), 'cm', 'unit remembered after reload');
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('Repeat: grid of copies with exact gaps, groups copied as groups, one undo, Fill mat counts, panel follows the selection', async () => {
  const p = await open(); assert.equal(await p.locator('#repeatPanel').isVisible(), false);
  const id = await add(p, rect(50, 50, 100, 50)); await sel(p, [id]); assert.equal(await p.locator('#repeatPanel').isVisible(), true);
  await p.fill('#rpCols', '3'); await p.fill('#rpRows', '2'); await p.fill('#rpGx', '0.1'); await p.fill('#rpGy', '0.1'); await p.click('#rpGo');
  let b = await bounds(p); assert.equal(b.length, 6); const xs = [...new Set(b.map(o => Math.round(o.x * 10) / 10))].sort((a, c) => a - c), ys = [...new Set(b.map(o => Math.round(o.y * 10) / 10))].sort((a, c) => a - c);
  assert.deepEqual(xs, [50, 159.6, 269.2]); assert.deepEqual(ys, [50, 109.6]); assert.equal(await p.evaluate(() => selIds.length), 6);
  await p.evaluate(() => undo()); assert.equal(await p.evaluate(() => objects.length), 1, 'one undo removes every copy');
  /* groups */
  await p.evaluate(() => { objects.length = 0; }); const a = await add(p, rect(50, 50, 40, 40)), c = await add(p, rect(100, 50, 40, 40)); await sel(p, [a, c]); await p.evaluate(() => groupSelected());
  await p.fill('#rpCols', '2'); await p.fill('#rpRows', '1'); await p.click('#rpGo'); b = await bounds(p); assert.equal(b.length, 4); assert.equal(new Set(b.map(o => o.gid)).size, 2, 'copy is its own group');
  /* mm gap */
  await p.evaluate(() => { objects.length = 0; }); const d = await add(p, rect(50, 50, 100, 50)); await sel(p, [d]); await p.selectOption('#tfUnit', 'mm');
  await p.fill('#rpCols', '2'); await p.fill('#rpRows', '1'); await p.fill('#rpGx', '10'); await p.click('#rpGo'); b = await bounds(p); assert.ok(Math.abs(b[1].x - (150 + 10 * 96 / 25.4)) < 0.2, 'gap typed in mm: ' + b[1].x);
  /* fill mat */
  await p.selectOption('#tfUnit', 'in'); await p.evaluate(() => { objects.length = 0; }); const e = await add(p, rect(50, 50, 100, 50)); await sel(p, [e]);
  await p.fill('#rpGx', '0.1'); await p.fill('#rpGy', '0.1'); await p.click('#rpFill'); b = await bounds(p);
  assert.equal(b.length, 10 * 18); assert.ok(b.every(o => o.x + o.w <= 1152.01 && o.y + o.h <= 1152.01), 'nothing past the mat edge');
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

test('Auto-arrange: packs units inside the mat without overlap, keeps groups together, reports what does not fit, undo restores', async () => {
  const p = await open(); const ids = [], sizes = [[200, 120], [90, 90], [300, 60], [150, 150], [80, 200], [120, 40], [60, 60], [250, 100]];
  let k = 0; for (const [w, h] of sizes) { ids.push(await add(p, rect(30 + (k * 97) % 700, 40 + (k * 61) % 800, w, h))); k++; }
  await sel(p, [ids[0], ids[1]]); await p.evaluate(() => groupSelected());
  const before = await bounds(p); await sel(p, ids); assert.equal(await p.locator('#aaGo').isVisible(), true);
  await p.fill('#aaGap', '0.1'); await p.click('#aaGo'); const b = await bounds(p);
  assert.ok(b.every(o => o.x >= -0.01 && o.y >= -0.01 && o.x + o.w <= 1152.01 && o.y + o.h <= 1152.01), 'inside the mat');
  const g = b.filter(o => o.gid), gx0 = Math.min(...g.map(o => o.x)), gx1 = Math.max(...g.map(o => o.x + o.w)), gy0 = Math.min(...g.map(o => o.y)), gy1 = Math.max(...g.map(o => o.y + o.h));
  const orig = before.filter(o => o.gid), ow = Math.max(...orig.map(o => o.x + o.w)) - Math.min(...orig.map(o => o.x)); assert.ok(Math.abs((gx1 - gx0) - ow) < 0.01, 'the group moved as one piece');
  const units = []; b.forEach(o => { if (o.gid) return; units.push(o); }); units.push({ x: gx0, y: gy0, w: gx1 - gx0, h: gy1 - gy0 });
  for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) { const A = units[i], B = units[j]; const sep = A.x + A.w <= B.x - 9 || B.x + B.w <= A.x - 9 || A.y + A.h <= B.y - 9 || B.y + B.h <= A.y - 9; assert.ok(sep, 'units ' + i + ' and ' + j + ' keep the gap'); }
  await p.evaluate(() => undo()); const back = await bounds(p); assert.deepEqual(back.map(o => [o.x, o.y]), before.map(o => [o.x, o.y]), 'undo puts everything back');
  /* does not fit: bigger than the mat stays put */
  await p.evaluate(() => { objects.length = 0; }); const big = await add(p, rect(10, 10, 1300, 100)), sm = await add(p, rect(500, 500, 50, 50)); await sel(p, [big, sm]); await p.click('#aaGo');
  const r = await bounds(p); assert.equal(r[0].x, 10); assert.ok(r[1].x < 100 && r[1].y < 100, 'the small one was packed to the corner'); assert.ok(/did not fit/.test(await p.locator('.toast').last().textContent()));
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

async function addPicture(p) {
  return p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 200; c.height = 200; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 200, 200); g.fillStyle = '#000'; g.fillRect(40, 40, 60, 60); g.fillStyle = '#ffe000'; g.beginPath(); g.arc(150, 150, 30, 0, 7); g.fill();
    const img = new Image(); img.src = c.toDataURL(); await new Promise(r => { img.onload = r; });
    const o = { id: nextId++, type: 'image', img, src: img.src, x: 100, y: 100, w: 200, h: 200, fill: 'none', stroke: 'none', strokeW: 0, alpha: 1, name: 'pic' }; objects.push(o); selectMany([o.id]); draw(); return o.id;
  });
}
test('Image Trace: black & white makes one shape from the dark square only, undo restores, picture hidden not deleted', async () => {
  const p = await open(); const id = await addPicture(p); assert.equal(await p.locator('#tracePanel').isVisible(), true);
  await p.selectOption('#trMode', 'bw'); assert.equal(await p.locator('#trThRow').isVisible(), true); await p.click('#trGo'); await p.waitForTimeout(200);
  let b = await bounds(p); const t = b.filter(o => o.type === 'path'); assert.equal(t.length, 1); assert.equal(t[0].fill, '#000000');
  assert.ok(Math.abs(t[0].x - 140) < 2 && Math.abs(t[0].y - 140) < 2 && Math.abs(t[0].w - 60) < 3 && Math.abs(t[0].h - 60) < 3, 'square found where it is: ' + JSON.stringify(t[0]));
  assert.equal(b.find(o => o.id === id).hidden, true, 'picture hidden'); await p.evaluate(() => undo()); b = await bounds(p); assert.equal(b.length, 1); assert.ok(!b[0].hidden);
  /* light areas instead + threshold */
  await sel(p, [id]); await p.selectOption('#trMode', 'bw'); await p.check('#trInv'); await p.uncheck('#trHide'); await p.click('#trGo'); b = await bounds(p);
  const lt = b.filter(o => o.type === 'path'); assert.equal(lt.length, 1); assert.equal(lt[0].fill, '#ffffff'); assert.ok(lt[0].w > 150, 'the white background is traced'); assert.ok(!b.find(o => o.id === id).hidden, 'picture kept when asked');
  assert.deepEqual(p.errs, []); await p.ctx.close();
});
test('Image Trace: colours mode finds the three colours, stacks them as one group with no gaps, outline mode gives one cut contour per piece', async () => {
  const p = await open(); await addPicture(p);
  await p.selectOption('#trMode', 'colour'); await p.fill('#trCol', '3'); await p.evaluate(() => document.getElementById('trCol').dispatchEvent(new Event('input'))); await p.click('#trGo'); await p.waitForTimeout(300);
  let b = await bounds(p); const t = b.filter(o => o.type === 'path'); assert.equal(t.length, 3, 'three colour layers: ' + JSON.stringify(t.map(o => o.fill)));
  const fills = t.map(o => o.fill).sort(), near = (f, r, g, bl) => { const v = [1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16)); return Math.hypot(v[0] - r, v[1] - g, v[2] - bl) < 12; };
  assert.ok(fills.some(f => near(f, 0, 0, 0)) && fills.some(f => near(f, 255, 255, 255)) && fills.some(f => near(f, 255, 224, 0)), 'colours: ' + fills);
  assert.equal(new Set(t.map(o => o.gid)).size, 1); assert.ok(t[0].w > 190, 'the biggest colour is the base layer under the others');
  /* unstacked: the base layer has holes instead (its bounds are the same, but the black square is its own layer) */
  await p.evaluate(() => { undo(); }); await sel(p, [await p.evaluate(() => objects[0].id)]);
  await p.selectOption('#trMode', 'outline'); await p.click('#trGo'); b = await bounds(p); const ot = b.filter(o => o.type === 'path'); assert.equal(ot.length, 1);
  const n = await p.evaluate(() => objects.find(o => o.type === 'path').contours.length); assert.equal(n, 2, 'square and circle are two contours');
  assert.ok(Math.abs(ot[0].x - 140) < 3 && Math.abs(ot[0].x + ot[0].w - 280) < 3, 'outline spans both pieces: ' + JSON.stringify(ot[0]));
  assert.deepEqual(p.errs, []); await p.ctx.close();
});

const needFont = fs.existsSync(REG) ? false : 'DejaVu fonts not installed';
async function withText(p, text) {
  const b64 = fs.readFileSync(REG).toString('base64');
  await p.evaluate(async b => { await FontLib.addFiles([new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'DejaVuSans.ttf')]); }, b64);
  return add(p, { type: 'text', x: 100, y: 800, text, fill: '#000000', stroke: 'none', strokeW: 0, alpha: 1, font: '64px "DejaVu Sans", sans-serif', name: 'Text: ' + text, w: 0, h: 52, curve: 0, warp: 'none' });
}
test('Text on Path: text follows a circle (outside: centred on top, inside: centred at the bottom) and a line; undo brings the text back', { skip: needFont }, async () => {
  const p = await open(); const tid = await withText(p, 'HELLO');
  const cid = await add(p, { type: 'ellipse', cx: 400, cy: 400, rx: 150, ry: 150, x: 250, y: 250, w: 300, h: 300, fill: 'none', stroke: '#fff', strokeW: 2, alpha: 1, name: 'ring' });
  await sel(p, [tid, cid]); assert.equal(await p.locator('#textPathPanel').isVisible(), true); await p.click('#tpGo'); await p.waitForTimeout(400);
  let o = await p.evaluate(() => { const t = objects.find(q => q.type === 'path'); const P = TextPaths.pathObjectPolylines(t), pts = [].concat(...P.map(c => c.points)); return { n: objects.length, ys: pts.map(q => Math.hypot(q[0] - 400, q[1] - 400)), cx: (Math.min(...pts.map(q => q[0])) + Math.max(...pts.map(q => q[0]))) / 2, minY: Math.min(...pts.map(q => q[1])), name: t.name }; });
  assert.equal(o.n, 2); assert.ok(Math.min(...o.ys) > 146 && Math.max(...o.ys) < 150 + 64, 'letters sit outside the ring: ' + [Math.min(...o.ys), Math.max(...o.ys)]); assert.ok(Math.abs(o.cx - 400) < 8, 'centred at the top: ' + o.cx); assert.ok(o.minY < 250 - 20, 'letters are above the circle: ' + o.minY);
  await p.evaluate(() => undo()); assert.deepEqual(await p.evaluate(() => objects.map(q => q.type)), ['text', 'ellipse']);
  await sel(p, [tid, cid]); await p.selectOption('#tpSide', 'inside'); await p.click('#tpGo'); await p.waitForTimeout(400);
  o = await p.evaluate(() => { const t = objects.find(q => q.type === 'path'); const pts = [].concat(...TextPaths.pathObjectPolylines(t).map(c => c.points)); return { r: pts.map(q => Math.hypot(q[0] - 400, q[1] - 400)), cx: (Math.min(...pts.map(q => q[0])) + Math.max(...pts.map(q => q[0]))) / 2, maxY: Math.max(...pts.map(q => q[1])) }; });
  assert.ok(Math.max(...o.r) < 154 && Math.min(...o.r) > 150 - 64, 'letters inside the ring: ' + [Math.min(...o.r), Math.max(...o.r)]); assert.ok(Math.abs(o.cx - 400) < 8 && o.maxY > 400 + 80, 'centred at the bottom');
  /* line: text sits on the line, centred on its middle */
  await p.evaluate(() => { undo(); objects.length = 0; }); const t2 = await withText(p, 'LINE'), ln = await add(p, { type: 'line', x1: 100, y1: 500, x2: 500, y2: 500, x: 100, y: 500, w: 400, h: 0, fill: 'none', stroke: '#fff', strokeW: 2, alpha: 1, name: 'ln' });
  await sel(p, [t2, ln]); await p.click('#tpGo'); await p.waitForTimeout(300);
  const L = await p.evaluate(() => { const t = objects.find(q => q.type === 'path'); return { x: t.x, w: t.w, y: t.y, h: t.h }; }); assert.ok(Math.abs(L.x + L.w / 2 - 300) < 6, 'centred on the line: ' + JSON.stringify(L)); assert.ok(L.y + L.h <= 501 && L.h > 30, 'text stands on the line');
  assert.deepEqual(p.errs, []); await p.ctx.close();
});
