/* v6.17: Text on Path - bend text around a circle, along a line or curve, or around any shape.
   Select one text object and one shape (rectangle, circle, star, polygon, line or path), then use the Text on Path panel.
   The text becomes shapes (like Convert Text to Shapes) laid along the outline; the shape stays. One Undo brings the text back. */
(function () {
  'use strict';
  var rp = document.getElementById('rpanel'), TP = window.TextPaths, SW = window.ShapeWarp, FL = window.FontLib; if (!rp || !TP || !SW || !FL || window.TextOnPath) return;
  var OK = { rect: 1, ellipse: 1, star: 1, polygon: 1, line: 1, path: 1 };

  function pick() {                                           /* {text, shape} when exactly one text and one usable shape are selected */
    var l = selectedObjects(); if (l.length !== 2) return null;
    var t = l.filter(function (o) { return o.type === 'text'; }), s = l.filter(function (o) { return OK[o.type]; });
    return t.length === 1 && s.length === 1 ? { text: t[0], shape: s[0] } : null;
  }
  function polyline(shape) {                                  /* longest outline of the shape, rotation applied, ~2px segments */
    var cs = SW.outline(shape).map(function (c) { return SW.densify(c, 2); }); if (!cs.length) return null;
    var best = cs[0]; cs.forEach(function (c) { if (c.pts.length > best.pts.length) best = c; });
    var pts = best.pts.map(function (p) { return isRot(shape) ? rotPt(shape, p[0], p[1]) : p; });
    return { pts: pts, closed: best.closed };
  }
  function area(P) { var a = 0; for (var i = 0, n = P.length; i < n; i++) { var p = P[i], q = P[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  function prepare(pl, side) {                                /* orient the path, measure it, find the anchor (top for outside, bottom for inside, middle for open) */
    var P = pl.pts.slice(), closed = pl.closed;
    if (closed) { var cw = area(P) > 0; if ((side === 'outside') !== cw) P.reverse(); }
    else if (P[P.length - 1][0] < P[0][0]) P.reverse();       /* open: read left to right */
    var cum = [0], n = P.length, segs = closed ? n : n - 1, i;
    for (i = 0; i < segs; i++) { var a = P[i], b = P[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    var L = cum[segs], anchor = L / 2;
    if (closed) { var bi = 0; for (i = 1; i < n; i++) if (side === 'outside' ? P[i][1] < P[bi][1] : P[i][1] > P[bi][1]) bi = i; anchor = cum[bi]; }
    return { P: P, cum: cum, L: L, closed: closed, n: n, segs: segs, anchor: anchor };
  }
  function at(pa, s) {                                        /* point and unit tangent at arc length s (wraps if closed, extends straight if open) */
    var P = pa.P, cum = pa.cum, n = pa.n, i, lo = 0, hi = pa.segs - 1;
    if (pa.closed) s = ((s % pa.L) + pa.L) % pa.L;
    var idx;
    if (!pa.closed && s <= 0) idx = 0; else if (!pa.closed && s >= pa.L) idx = pa.segs - 1;
    else { while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid - 1; } idx = lo; }
    var a = P[idx], b = P[(idx + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = (s - cum[idx]) / len;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / len, ty: (b[1] - a[1]) / len };
  }
  function norm(c) { return c && c.points ? { points: c.points, closed: c.closed !== false } : { points: c, closed: true }; }
  function dens(P, max) {
    var out = [], n = P.length;
    for (var i = 0; i < n; i++) { var a = P[i], b = P[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(len / max)); for (var j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
    return out;
  }

  /* opt: {side:'outside'|'inside', pos:-50..50 (% of the path length, from the top / bottom / middle)} -> Promise<id|null> */
  function apply(t, shape, opt) {
    opt = opt || {}; var pl = polyline(shape); if (!pl) { toast('That shape has no outline to follow'); return Promise.resolve(null); }
    var flat = Object.assign({}, t, { rot: 0, curve: 0, warp: 'none' });
    return FL.outlineText(flat).then(function (r) {
      var cs = (r.contours || []).map(norm); if (!cs.length) { toast('Nothing to bend (empty text?)'); return null; }
      var b = TP.contoursBounds(cs), cx = (b.minX + b.maxX) / 2, pa = prepare(pl, opt.side === 'inside' ? 'inside' : 'outside'), base = pa.anchor + (+opt.pos || 0) / 100 * pa.L, by = t.y;
      var out = cs.map(function (c) {
        return { closed: true, points: dens(c.points, 1.5).map(function (p) {
          var s = base + (p[0] - cx), v = by - p[1], q = at(pa, s); return [q.x + q.ty * v, q.y - q.tx * v];
        }) };
      });
      var g = TP.makePathGeometry(out); if (!g) return null;
      var idx = objects.indexOf(t); if (idx < 0) return null;
      pushUndo();
      var po = { id: nextId++, type: 'path', name: 'Text on path: ' + String(t.text || '').slice(0, 15), fill: (t.fill && t.fill !== 'none') ? t.fill : (t.stroke && t.stroke !== 'none' ? t.stroke : '#ffffff'),
        stroke: t.stroke && t.stroke !== 'none' ? t.stroke : 'none', strokeW: t.stroke && t.stroke !== 'none' ? (t.strokeW || 1) : 0, alpha: t.alpha == null ? 1 : t.alpha };
      Object.assign(po, g); objects[idx] = po; selectMany([po.id, shape.id]); refreshLayers(); draw(); updateTransform();
      toast('Text placed on the shape; Undo brings the editable text back'); return po.id;
    }, function (e) { toast(String(e && e.message || e).slice(0, 160)); return null; });
  }

  /* ---------- panel ---------- */
  var panel = document.createElement('section'); panel.id = 'textPathPanel'; panel.className = 'spanel'; panel.style.display = 'none';
  panel.innerHTML = '<div class="spanel-head" style="cursor:default"><span>Text on Path</span><span style="font-size:10px;opacity:.7">TEXT + SHAPE</span></div><div class="spanel-body">' +
    '<div class="opt-row"><label for="tpSide">Side</label><select id="tpSide" style="flex:1;min-width:0"><option value="outside">Outside (top of a circle)</option><option value="inside">Inside (bottom of a circle)</option></select></div>' +
    '<div class="opt-row"><label for="tpPos">Position</label><input id="tpPos" type="range" min="-50" max="50" step="1" value="0" style="flex:1;min-width:70px"><span id="tpPosV" style="font:10px var(--mono);color:var(--dim);width:30px;text-align:right">0%</span></div>' +
    '<button type="button" class="mbtn go" id="tpGo" style="width:100%;margin-top:4px">Put text on shape</button>' +
    '<div style="font-size:10px;line-height:1.5;color:var(--dim);margin-top:5px">Select one text and one shape. The text is centred at the top (outside) or bottom (inside) of a closed shape, or the middle of a line; Position slides it along. The text turns into shapes, so set the wording and font first. Side applies to closed shapes only.</div></div>';
  var lay = document.getElementById('layerList'); lay = lay && lay.closest('.spanel');
  if (lay && lay.parentNode) lay.parentNode.insertBefore(panel, lay); else rp.appendChild(panel);
  var $ = function (id) { return panel.querySelector('#' + id); };
  $('tpPos').addEventListener('input', function () { $('tpPosV').textContent = this.value + '%'; });
  $('tpGo').onclick = function () { var p = pick(); if (!p) return toast('Select one text object and one shape'); apply(p.text, p.shape, { side: $('tpSide').value, pos: +$('tpPos').value }); };
  function refresh() { panel.style.display = pick() ? 'block' : 'none'; }
  var baseRefresh = refreshLayers; refreshLayers = function () { baseRefresh.apply(this, arguments); refresh(); };
  window.TextOnPath = { apply: apply, prepare: prepare, polyline: polyline }; refresh();
})();
