/* v6.16: guides and smart snapping.
   - Drag from the top ruler for a horizontal guide, from the left ruler for a vertical one. Drag a guide to move it; drop it back on the ruler (or double-click it) to delete it.
   - While you drag objects they snap to other objects' edges/centres, the mat edges/centre and your guides (within 6 screen pixels), with a dashed guide line shown.
   - Smart guides can be switched off (key U, or Accessibility & guides in the shortcuts window). Guides are saved in project files. */
(function () {
  'use strict';
  var cv = document.getElementById('cvs'); if (!cv || window.Guides) return;
  var data = { v: [], h: [] }, show = true, smart = true, lines = [], gd = null, RULER = 22, THR = 6;
  try { var pr = JSON.parse(localStorage.getItem('sitc_prefs') || '{}'); if (pr.smartGuides === false) smart = false; if (pr.showGuides === false) show = false; } catch (e) { }

  function mpos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function guideAt(m) {                                   /* screen-space hit test of a guide */
    for (var i = 0; i < data.v.length; i++) if (Math.abs(m.x - (panX + data.v[i] * zoom)) <= 4 && m.y > RULER) return { axis: 'v', i: i };
    for (var j = 0; j < data.h.length; j++) if (Math.abs(m.y - (panY + data.h[j] * zoom)) <= 4 && m.x > RULER) return { axis: 'h', i: j };
    return null;
  }

  /* ----- creating / moving / deleting guides ----- */
  cv.addEventListener('mousedown', function (e) {
    if (e.button !== 0 || e.altKey || (typeof tool !== 'undefined' && tool === 'hand') || window.__nodeEdit) return;
    var m = mpos(e), g = null;
    if (m.x < RULER && m.y >= RULER) { data.v.push(0); g = { axis: 'v', i: data.v.length - 1, isNew: true }; }
    else if (m.y < RULER && m.x >= RULER) { data.h.push(0); g = { axis: 'h', i: data.h.length - 1, isNew: true }; }
    else if (show) { var hit = guideAt(m); if (hit && hitTest(s2c(m.x, m.y).x, s2c(m.x, m.y).y) < 0) g = hit; }
    if (!g) return;
    e.stopImmediatePropagation(); e.preventDefault(); gd = g; place(e); cv.style.cursor = g.axis === 'v' ? 'ew-resize' : 'ns-resize';
  }, true);
  function place(e) { var m = mpos(e), p = s2c(m.x, m.y); if (gd.axis === 'v') data.v[gd.i] = p.x; else data.h[gd.i] = p.y; show = true; draw(); }
  window.addEventListener('mousemove', function (e) { if (!gd) return; e.stopImmediatePropagation(); place(e); }, true);
  window.addEventListener('mouseup', function (e) {
    if (!gd) return; e.stopImmediatePropagation(); var m = mpos(e), g = gd; gd = null;
    var inRuler = g.axis === 'v' ? m.x < RULER : m.y < RULER;
    if (inRuler) (g.axis === 'v' ? data.v : data.h).splice(g.i, 1);
    if (typeof setTool === 'function') setTool(tool); draw();
  }, true);
  cv.addEventListener('dblclick', function (e) {
    if (!show) return; var m = mpos(e), g = guideAt(m); if (!g) return; var p = s2c(m.x, m.y);
    if (hitTest(p.x, p.y) >= 0) return; e.stopImmediatePropagation(); e.preventDefault(); (g.axis === 'v' ? data.v : data.h).splice(g.i, 1); draw();
  }, true);

  /* ----- smart snapping while dragging objects ----- */
  function targets(axis) {
    var out = axis === 'x' ? [0, matW / 2, matW] : [0, matH / 2, matH];
    objects.forEach(function (o) {
      if (o.hidden || selIds.indexOf(o.id) >= 0) return; var b = objBounds(o); if (!(b.w > 0 || b.h > 0)) return;
      if (axis === 'x') out.push(b.x, b.x + b.w / 2, b.x + b.w); else out.push(b.y, b.y + b.h / 2, b.y + b.h);
    });
    return out.concat(axis === 'x' ? data.v : data.h);
  }
  function best(srcs, tgts) {
    var thr = THR / zoom, b = null;
    srcs.forEach(function (s) { tgts.forEach(function (t) { var d = t - s; if (Math.abs(d) <= thr && (!b || Math.abs(d) < Math.abs(b.d))) b = { d: d, t: t }; }); });
    return b;
  }
  var baseDoDrag = doDrag;
  doDrag = function (pt) {
    lines = [];
    if (!smart || !dragStartPt || !dragAnchor || !sel || (!dragMoved && Math.hypot(pt.x - dragStartPt.x, pt.y - dragStartPt.y) * zoom < 3)) return baseDoDrag(pt);
    var B = selectionBounds(); if (!B) return baseDoDrag(pt);
    var tx = dragAnchor.x + (pt.x - dragStartPt.x) - sel.x, ty = dragAnchor.y + (pt.y - dragStartPt.y) - sel.y;
    var L = B.x + tx, T = B.y + ty, bx = best([L, L + B.w / 2, L + B.w], targets('x')), by = best([T, T + B.h / 2, T + B.h], targets('y'));
    if (!bx && !by) return baseDoDrag(pt);
    var was = snapOn; snapOn = false;
    try { baseDoDrag({ x: pt.x + (bx ? bx.d : 0), y: pt.y + (by ? by.d : 0) }); } finally { snapOn = was; }
    if (bx) lines.push({ axis: 'v', pos: bx.t }); if (by) lines.push({ axis: 'h', pos: by.t });
    draw();
  };
  var baseEnd = endDrag; endDrag = function () { lines = []; return baseEnd.apply(this, arguments); };

  /* ----- overlay ----- */
  var baseDraw = draw;
  draw = function () {
    baseDraw.apply(this, arguments);
    if (!show && !lines.length) return;
    ctx.save(); ctx.beginPath(); ctx.rect(RULER, RULER, W - RULER, H - RULER); ctx.clip(); ctx.lineWidth = 1;
    function ln(axis, pos, col, dash) {
      ctx.strokeStyle = col; ctx.setLineDash(dash); ctx.beginPath();
      if (axis === 'v') { var x = Math.round(panX + pos * zoom) + .5; ctx.moveTo(x, RULER); ctx.lineTo(x, H); } else { var y = Math.round(panY + pos * zoom) + .5; ctx.moveTo(RULER, y); ctx.lineTo(W, y); }
      ctx.stroke();
    }
    if (show) { data.v.forEach(function (x) { ln('v', x, '#6fd0ff', []); }); data.h.forEach(function (y) { ln('h', y, '#6fd0ff', []); }); }
    lines.forEach(function (l) { ln(l.axis, l.pos, '#f0a8bb', [5, 4]); });
    ctx.restore();
  };

  window.Guides = {
    data: data, clear: function () { data.v.length = 0; data.h.length = 0; draw(); },
    set: function (g) { data.v = (g && g.v || []).slice(); data.h = (g && g.h || []).slice(); window.Guides.data = data; draw(); },
    get: function () { return { v: data.v.slice(), h: data.h.slice() }; },
    smart: function (v) { if (v !== undefined) { smart = !!v; try { var p = JSON.parse(localStorage.getItem('sitc_prefs') || '{}'); p.smartGuides = smart; localStorage.setItem('sitc_prefs', JSON.stringify(p)); } catch (e) { } } return smart; },
    visible: function (v) { if (v !== undefined) { show = !!v; try { var p = JSON.parse(localStorage.getItem('sitc_prefs') || '{}'); p.showGuides = show; localStorage.setItem('sitc_prefs', JSON.stringify(p)); } catch (e) { } draw(); } return show; },
    lines: function () { return lines.slice(); }
  };
  /* Guides.set replaces the arrays: keep `data` pointing at the live ones */
  Object.defineProperty(window.Guides, 'data', { get: function () { return data; } });
  window.Guides.set = function (g) { data.v.length = 0; data.h.length = 0; (g && g.v || []).forEach(function (x) { data.v.push(x); }); (g && g.h || []).forEach(function (y) { data.h.push(y); }); draw(); };
})();
