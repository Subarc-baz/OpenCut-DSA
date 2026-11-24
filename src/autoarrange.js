/* v6.17: Auto-arrange - pack the selected objects (groups as one unit) onto the mat in rows to use less material.
   Added to the Arrange panel. Objects that do not fit stay where they are and are reported. One Undo step. */
(function () {
  'use strict';
  var panel = document.getElementById('arrangePanel'); if (!panel || window.AutoArrange) return;
  var body = panel.querySelector('.spanel-body');

  function shelf(us, W, H, gap, m) {                     /* us sorted as wanted; returns {placed:[{u,x,y}], failed:[u], used} */
    var x = m, y = m, rowH = 0, placed = [], failed = [], usedW = 0;
    us.forEach(function (u) {
      if (u.w + 2 * m > W || u.h + 2 * m > H) { failed.push(u); return; }
      if (x + u.w > W - m + 1e-6) { x = m; y += rowH + gap; rowH = 0; }
      if (y + u.h > H - m + 1e-6) { failed.push(u); return; }
      placed.push({ u: u, x: x, y: y }); x += u.w + gap; rowH = Math.max(rowH, u.h); usedW = Math.max(usedW, x - gap);
    });
    return { placed: placed, failed: failed, used: y + rowH };
  }
  function run(gap, margin) {
    var us = window.Arrange.units(); if (us.length < 2) { toast('Select two or more objects to arrange'); return null; }
    var by = function (f) { return us.slice().sort(function (a, b) { return f(b) - f(a) || b.w * b.h - a.w * a.h; }); };
    var tries = [by(function (u) { return u.h; }), by(function (u) { return u.w; }), by(function (u) { return u.w * u.h; })].map(function (o) { return shelf(o, matW, matH, gap, margin); });
    tries.sort(function (a, b) { return a.failed.length - b.failed.length || a.used - b.used; });
    var best = tries[0]; pushUndo();
    best.placed.forEach(function (p) { var dx = p.x - p.u.x, dy = p.y - p.u.y; p.u.items.forEach(function (o) { translateObj(o, dx, dy); }); });
    draw(); updateTransform();
    var r = { placed: best.placed.length, failed: best.failed.length };
    toast(r.failed ? r.placed + ' arranged; ' + r.failed + ' did not fit on the mat and stayed where they were' : 'Arranged ' + r.placed + ' objects on the mat');
    return r;
  }

  var sec = document.createElement('div');
  sec.innerHTML = '<div style="font:700 9px var(--ui);text-transform:uppercase;letter-spacing:1.5px;color:var(--portal);margin:8px 0 4px">Pack onto the mat</div>' +
    '<div class="opt-row"><label for="aaGap">Gap</label><input id="aaGap" type="number" class="ninput" min="0" step="0.01" value="0.1" style="width:62px"><span id="aaU" style="font:10px var(--mono);color:var(--dim)">in</span>' +
    '<button type="button" class="mbtn" id="aaGo" style="flex:1;padding:5px;font-size:10px" title="Pack the selected objects tightly in rows on the mat">Auto-arrange</button></div>';
  body.appendChild(sec);
  var gap = sec.querySelector('#aaGap');
  sec.querySelector('#aaGo').onclick = function () {
    sec.querySelector('#aaU').textContent = window.__unit.name;
    var g = Math.max(0, (parseFloat(gap.value) || 0) * window.__unit.k); run(g, Math.max(g, 0.1 * 96 / 2));
  };
  var baseRefresh = refreshLayers; refreshLayers = function () { baseRefresh.apply(this, arguments); sec.querySelector('#aaU').textContent = window.__unit.name; };
  window.AutoArrange = { run: run };
})();
