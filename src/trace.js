/* v6.17: Image Trace - turn a picture (PNG/JPG on the mat) into vector shapes you can cut.
   Modes: Outline (one cut line around the subject), Black & white (one shape from dark areas), Colours (2-12 colour shapes, stacked so there are no gaps).
   The result is a group of ordinary path objects placed over the picture; the original picture is hidden (not deleted), and one Undo brings everything back. */
(function () {
  'use strict';
  var rp = document.getElementById('rpanel'), MO = window.MaskOps, TP = window.TextPaths; if (!rp || !MO || !TP || window.ImageTrace) return;
  var MAXPX = 1200;

  function frameOf(o) { var b = objBounds(o); return { x: b.x, y: b.y, w: Math.max(1, b.w), h: Math.max(1, b.h) }; }
  function raster(o) {                                  /* the picture as pixels, rotation included */
    var f = frameOf(o), sc = Math.min(2, MAXPX / Math.max(f.w, f.h)), w = Math.max(1, Math.round(f.w * sc)), h = Math.max(1, Math.round(f.h * sc));
    var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d', { willReadFrequently: true });
    x.scale(w / f.w, h / f.h); x.translate(-f.x, -f.y); drawImageObj(x, o);
    return { d: x.getImageData(0, 0, w, h).data, w: w, h: h, sc: w / f.w, ox: f.x, oy: f.y };
  }
  function hex(r, g, b) { return '#' + [r, g, b].map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }

  /* ---- colour quantising: k-means on a sample, farthest-first start (deterministic) ---- */
  function quantise(R, k) {
    var d = R.d, n = R.w * R.h, idx = [], i, step = Math.max(1, Math.floor(n / 30000));
    for (i = 0; i < n; i += step) if (d[i * 4 + 3] > 128) idx.push(i);
    if (!idx.length) return null;
    var cen = [], p = idx[0] * 4; cen.push([d[p], d[p + 1], d[p + 2]]);
    function dist(a, r, g, b) { return (a[0] - r) * (a[0] - r) + (a[1] - g) * (a[1] - g) + (a[2] - b) * (a[2] - b); }
    while (cen.length < k) {
      var bi = -1, bd = -1;
      idx.forEach(function (j) { var q = j * 4, m = Infinity; cen.forEach(function (c) { var dd = dist(c, d[q], d[q + 1], d[q + 2]); if (dd < m) m = dd; }); if (m > bd) { bd = m; bi = j; } });
      if (bd <= 0) break; cen.push([d[bi * 4], d[bi * 4 + 1], d[bi * 4 + 2]]);
    }
    for (var it = 0; it < 8; it++) {
      var sum = cen.map(function () { return [0, 0, 0, 0]; });
      idx.forEach(function (j) { var q = j * 4, bc = 0, bd2 = Infinity; for (var c = 0; c < cen.length; c++) { var dd = dist(cen[c], d[q], d[q + 1], d[q + 2]); if (dd < bd2) { bd2 = dd; bc = c; } } var s = sum[bc]; s[0] += d[q]; s[1] += d[q + 1]; s[2] += d[q + 2]; s[3]++; });
      cen = cen.map(function (c, ci) { var s = sum[ci]; return s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : c; });
    }
    var lab = new Uint8Array(n).fill(255), cnt = new Array(cen.length).fill(0);
    for (i = 0; i < n; i++) { var q = i * 4; if (d[q + 3] <= 128) continue; var bc2 = 0, bd3 = Infinity; for (var c2 = 0; c2 < cen.length; c2++) { var d2 = dist(cen[c2], d[q], d[q + 1], d[q + 2]); if (d2 < bd3) { bd3 = d2; bc2 = c2; } } lab[i] = bc2; cnt[bc2]++; }
    var order = cen.map(function (_, i2) { return i2; }).filter(function (i2) { return cnt[i2] > 0; }).sort(function (a, b) { return cnt[b] - cnt[a]; });   /* biggest colour first = bottom layer */
    return { lab: lab, cen: cen, order: order, cnt: cnt };
  }

  function loopsOf(mask, R, opt) {
    var eps = Math.max(0.3, 3 - opt.detail * 0.27), minA = Math.max(0, opt.specks) * R.sc * R.sc;
    var L = MO.maskToPaths(mask, R.w, R.h, { eps: eps, smooth: false, minArea: Math.max(1, minA) }) || [];
    if (opt.smooth) L = L.map(function (P) {                /* round the stair-steps, but keep loops that run along the picture's edge square */
      var edge = P.some(function (q) { return q[0] <= 0 || q[1] <= 0 || q[0] >= R.w || q[1] >= R.h; }); return edge ? P : MO.chaikin(P);
    });
    return L;
  }
  function toContours(loops, R) { return loops.map(function (L) { return { points: L.map(function (p) { return [R.ox + p[0] / R.sc, R.oy + p[1] / R.sc]; }), closed: true }; }); }

  /* opt: {mode:'outline'|'bw'|'colour', threshold, invert, colours, detail, specks, smooth, stack, hide} -> {made:[ids], loops:n} | null */
  function trace(o, opt) {
    if (!o || o.type !== 'image') { toast('Select a picture first'); return null; }
    if (!(o.img && o.img.complete && o.img.naturalWidth)) { toast('That picture is still loading'); return null; }
    var R = raster(o), n = R.w * R.h, d = R.d, i, layers = [];
    if (opt.mode === 'outline') {
      var hasAlpha = false; for (i = 3; i < d.length; i += 4) if (d[i] < 250) { hasAlpha = true; break; }
      var m; if (hasAlpha) { m = new Uint8Array(n); for (i = 0; i < n; i++) m[i] = d[i * 4 + 3] > 8 ? 1 : 0; } else m = MO.subjectMask(d, R.w, R.h, 40);
      layers.push({ mask: m, fill: 'none', stroke: '#ff2d95', name: 'Trace outline' });
    } else if (opt.mode === 'bw') {
      var mb = new Uint8Array(n), th = +opt.threshold;
      for (i = 0; i < n; i++) { var q = i * 4; if (d[q + 3] <= 128) continue; var lum = 0.299 * d[q] + 0.587 * d[q + 1] + 0.114 * d[q + 2]; mb[i] = (opt.invert ? lum >= th : lum < th) ? 1 : 0; }
      layers.push({ mask: mb, fill: opt.invert ? '#ffffff' : '#000000', name: 'Trace black' });
    } else {
      var Q = quantise(R, Math.max(2, Math.min(12, Math.round(+opt.colours)))); if (!Q) { toast('That picture is empty'); return null; }
      Q.order.forEach(function (c, rank) {
        var mk = new Uint8Array(n);
        for (i = 0; i < n; i++) { var l = Q.lab[i]; if (l === 255) continue; if (opt.stack ? Q.order.indexOf(l) >= rank : l === c) mk[i] = 1; }
        layers.push({ mask: mk, fill: hex(Q.cen[c][0], Q.cen[c][1], Q.cen[c][2]), name: 'Trace ' + hex(Q.cen[c][0], Q.cen[c][1], Q.cen[c][2]) });
      });
    }
    var made = [], total = 0, objs = [];
    for (var li = 0; li < layers.length; li++) {
      var L = layers[li], loops = loopsOf(L.mask, R, opt); if (!loops.length) continue; total += loops.length;
      if (total > 6000) { toast('Too detailed: lower Detail or Colours, or raise Remove specks'); return null; }
      var g = TP.makePathGeometry(toContours(loops, R)); if (!g) continue;
      var po = { id: 0, type: 'path', name: L.name, fill: L.fill, stroke: L.stroke || 'none', strokeW: L.stroke ? 2 : 0, alpha: 1 }; Object.assign(po, g); objs.push(po);
    }
    if (!objs.length) { toast('Nothing to trace: try a different threshold or mode'); return null; }
    pushUndo(); var gid = objs.length > 1 ? nextGid() : 0, at = objects.indexOf(o) + 1;
    objs.forEach(function (p) { p.id = nextId++; if (gid) p.gid = gid; made.push(p.id); });
    objects.splice.apply(objects, [at, 0].concat(objs));
    if (opt.hide) o.hidden = true;
    selectMany(made); refreshLayers(); draw();
    toast('Traced into ' + objs.length + ' shape' + (objs.length > 1 ? 's' : '') + ' (' + total + ' contours)' + (opt.hide ? '; the picture is hidden, Undo brings it back' : ''));
    return { made: made, loops: total };
  }

  /* ---------- panel ---------- */
  var panel = document.createElement('section'); panel.id = 'tracePanel'; panel.className = 'spanel'; panel.style.display = 'none';
  var rng = function (id, label, min, max, v, step) { return '<div class="opt-row" id="' + id + 'Row"><label for="' + id + '">' + label + '</label><input id="' + id + '" type="range" min="' + min + '" max="' + max + '" step="' + (step || 1) + '" value="' + v + '" style="flex:1;min-width:70px"><span id="' + id + 'V" style="font:10px var(--mono);color:var(--dim);width:26px;text-align:right">' + v + '</span></div>'; };
  panel.innerHTML = '<div class="spanel-head" style="cursor:default"><span>Image Trace</span><span style="font-size:10px;opacity:.7">SELECTED PICTURE</span></div><div class="spanel-body">' +
    '<div class="opt-row"><label for="trMode">Mode</label><select id="trMode" style="flex:1;min-width:0"><option value="outline">Outline (cut line around it)</option><option value="bw">Black &amp; white</option><option value="colour">Colours</option></select></div>' +
    rng('trTh', 'Threshold', 10, 245, 128) + '<div class="opt-row" id="trInvRow"><label style="font-size:11px;cursor:pointer"><input type="checkbox" id="trInv"> Trace the light areas instead</label></div>' +
    rng('trCol', 'Colours', 2, 12, 5) + '<div class="opt-row" id="trStackRow"><label style="font-size:11px;cursor:pointer" title="Each colour sits on the one below, so there are no gaps between colours"><input type="checkbox" id="trStack" checked> Stack colours (no gaps)</label></div>' +
    rng('trDet', 'Detail', 1, 10, 6) + rng('trSpk', 'Remove specks', 0, 100, 12) +
    '<div class="opt-row"><label style="font-size:11px;cursor:pointer"><input type="checkbox" id="trSm" checked> Smooth corners</label><label style="font-size:11px;cursor:pointer;margin-left:6px"><input type="checkbox" id="trHide" checked> Hide the picture</label></div>' +
    '<button type="button" class="mbtn go" id="trGo" style="width:100%;margin-top:4px">Trace image</button>' +
    '<div id="trInfo" style="font-size:10px;line-height:1.5;color:var(--dim);margin-top:5px"></div></div>';
  var lay = document.getElementById('layerList'); lay = lay && lay.closest('.spanel');
  if (lay && lay.parentNode) lay.parentNode.insertBefore(panel, lay); else rp.appendChild(panel);
  var $ = function (id) { return panel.querySelector('#' + id); };
  ['trTh', 'trCol', 'trDet', 'trSpk'].forEach(function (id) { $(id).addEventListener('input', function () { $(id + 'V').textContent = this.value; }); });
  function mode() {
    var m = $('trMode').value; $('trThRow').style.display = $('trInvRow').style.display = m === 'bw' ? '' : 'none'; $('trColRow').style.display = $('trStackRow').style.display = m === 'colour' ? '' : 'none';
    $('trInfo').textContent = m === 'outline' ? 'One cut line around the picture (uses transparency, or the plain background colour).' : m === 'bw' ? 'One shape from the dark areas: good for logos, line art and text. Lower the threshold for less.' : 'Fewer colours trace faster and cut cleaner.';
  }
  $('trMode').onchange = mode;
  $('trGo').onclick = function () {
    trace(sel, { mode: $('trMode').value, threshold: $('trTh').value, invert: $('trInv').checked, colours: $('trCol').value, stack: $('trStack').checked, detail: +$('trDet').value, specks: +$('trSpk').value, smooth: $('trSm').checked, hide: $('trHide').checked });
  };
  function refresh() { panel.style.display = (sel && sel.type === 'image' && selIds.length === 1) ? 'block' : 'none'; mode(); }
  var baseRefresh = refreshLayers; refreshLayers = function () { baseRefresh.apply(this, arguments); refresh(); };
  window.ImageTrace = { trace: trace, quantise: quantise, raster: raster }; refresh();
})();
