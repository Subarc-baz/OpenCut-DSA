/* v6.17: Repeat panel - make a grid of copies of the selection (columns x rows with a gap), or fill the mat from the selection's position.
   Groups are copied as groups. One Undo step. Shown whenever something is selected; gaps use the unit chosen under Transform. */
(function () {
  'use strict';
  var rp = document.getElementById('rpanel'); if (!rp || window.Repeat) return;
  var MAX = 400;

  function gapPx(el) { var v = parseFloat(el.value); return isFinite(v) ? Math.max(0, v * window.__unit.k) : 0; }
  function plan(cols, rows) { return Math.max(1, Math.min(200, Math.floor(+cols) || 1)) * Math.max(1, Math.min(200, Math.floor(+rows) || 1)); }

  /* copies of the selection on a cols x rows grid; the selection itself stays at cell (0,0) */
  function make(cols, rows, gx, gy) {
    var base = selectedObjects(); if (!base.length) { toast('Select something to repeat first'); return 0; }
    cols = Math.max(1, Math.min(200, Math.floor(cols) || 1)); rows = Math.max(1, Math.min(200, Math.floor(rows) || 1));
    var n = cols * rows - 1; if (n < 1) { toast('Choose more than 1 column or row'); return 0; }
    if (objects.length + n * base.length > MAX * 5) { toast('That would add too many objects'); return 0; }
    var b = selectionBounds(), stepX = b.w + gx, stepY = b.h + gy, made = [], ids = base.map(function (o) { return o.id; });
    pushUndo(); var gnext = nextGid();
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      if (!r && !c) continue;
      var copies = cloneList(base), gmap = {};
      copies.forEach(function (o) {
        o.id = nextId++; translateObj(o, c * stepX, r * stepY); o.name = (o.name || o.type) + ' ' + (r * cols + c + 1);
        if (o.gid) { if (!gmap[o.gid]) gmap[o.gid] = gnext++; o.gid = gmap[o.gid]; }
        objects.push(o); made.push(o.id);
      });
    }
    selectMany(ids.concat(made)); draw(); updateTransform(); return n;
  }
  /* how many copies fit right and down from the selection's top-left corner before the mat edge */
  function fit(gx, gy) {
    var b = selectionBounds(); if (!b) return { cols: 1, rows: 1 };
    return { cols: Math.max(1, Math.floor((matW - b.x + gx) / (b.w + gx) + 1e-9)), rows: Math.max(1, Math.floor((matH - b.y + gy) / (b.h + gy) + 1e-9)) };
  }

  var panel = document.createElement('section'); panel.id = 'repeatPanel'; panel.className = 'spanel'; panel.style.display = 'none';
  var num = function (id, v, min, w) { return '<input id="' + id + '" type="number" class="ninput" min="' + min + '" step="' + (min === 1 ? 1 : 0.01) + '" value="' + v + '" style="width:' + w + 'px">'; };
  panel.innerHTML = '<div class="spanel-head" style="cursor:default"><span>Repeat</span><span style="font-size:10px;opacity:.7">COPIES IN A GRID</span></div><div class="spanel-body">' +
    '<div class="opt-row"><label for="rpCols">Columns</label>' + num('rpCols', 3, 1, 56) + '<label for="rpRows" style="margin-left:6px">Rows</label>' + num('rpRows', 2, 1, 56) + '</div>' +
    '<div class="opt-row"><label for="rpGx">Gap X</label>' + num('rpGx', 0.1, 0, 62) + '<label for="rpGy" style="margin-left:6px">Gap Y</label>' + num('rpGy', 0.1, 0, 62) + '<span id="rpU" style="font:10px var(--mono);color:var(--dim)">in</span></div>' +
    '<div style="display:flex;gap:3px;margin-top:4px"><button type="button" class="mbtn" id="rpGo" style="flex:1;padding:5px;font-size:10px" title="Make the copies">Make copies</button>' +
    '<button type="button" class="mbtn" id="rpFill" style="flex:1;padding:5px;font-size:10px" title="Fill the mat with copies to the right and down from where the selection is">Fill mat</button></div>' +
    '<div id="rpInfo" style="font-size:10px;line-height:1.5;color:var(--dim);margin-top:5px"></div></div>';
  var lay = document.getElementById('layerList'); lay = lay && lay.closest('.spanel');
  if (lay && lay.parentNode) lay.parentNode.insertBefore(panel, lay); else rp.appendChild(panel);
  var $ = function (id) { return panel.querySelector('#' + id); };
  function info() {
    var c = plan($('rpCols').value, 1) , r = plan(1, $('rpRows').value), n = c * r - 1; $('rpU').textContent = window.__unit.name;
    $('rpInfo').textContent = n >= 1 ? 'Adds ' + n + ' cop' + (n > 1 ? 'ies' : 'y') + ' of the selection. The selection stays in the top-left cell.' : 'Choose 2 or more columns or rows.';
  }
  ['rpCols', 'rpRows', 'rpGx', 'rpGy'].forEach(function (id) { $(id).addEventListener('input', info); });
  $('rpGo').onclick = function () { var n = make($('rpCols').value, $('rpRows').value, gapPx($('rpGx')), gapPx($('rpGy'))); if (n) toast('Made ' + n + ' cop' + (n > 1 ? 'ies' : 'y')); };
  $('rpFill').onclick = function () {
    var gx = gapPx($('rpGx')), gy = gapPx($('rpGy')), f = fit(gx, gy); $('rpCols').value = f.cols; $('rpRows').value = f.rows;
    var n = make(f.cols, f.rows, gx, gy); if (n) toast('Filled the mat: ' + f.cols + ' x ' + f.rows); else toast('Only one fits from here; move the selection towards the top-left first'); info();
  };
  function refresh() { panel.style.display = selIds.length >= 1 ? 'block' : 'none'; info(); }
  var baseRefresh = refreshLayers; refreshLayers = function () { baseRefresh.apply(this, arguments); refresh(); };
  window.Repeat = { make: make, fit: fit }; refresh();
})();
