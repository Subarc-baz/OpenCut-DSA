/* v6.17: units and proportion lock for the Transform fields. A row under X/Y/W/H: unit dropdown (in, mm, cm, px) and "Keep proportions".
   Geometry stays in pixels (96 per inch); only what the fields show and accept changes. The choice is remembered in this browser. */
(function () {
  'use strict';
  var U = window.__unit, tfH = document.getElementById('tfH'); if (!U || !tfH || document.getElementById('tfUnit')) return;
  var UNITS = { in: { k: 96, dec: 2, step: 0.01 }, mm: { k: 96 / 25.4, dec: 1, step: 0.1 }, cm: { k: 96 / 2.54, dec: 2, step: 0.01 }, px: { k: 1, dec: 1, step: 1 } };
  var grid = tfH.parentNode, body = grid.parentNode, row = document.createElement('div');
  row.className = 'opt-row'; row.style.cssText = 'margin:-2px 0 8px;gap:8px;flex-wrap:wrap';
  row.innerHTML = '<label for="tfUnit" style="font-size:11px;color:var(--dim)">Units</label><select id="tfUnit" title="Units for X, Y, W and H" style="min-width:0">' +
    '<option value="in">in</option><option value="mm">mm</option><option value="cm">cm</option><option value="px">px</option></select>' +
    '<label style="font-size:11px;cursor:pointer;display:flex;gap:4px;align-items:center" title="Changing W or H changes the other one by the same ratio"><input type="checkbox" id="tfLock"> Keep proportions</label>';
  grid.parentNode.insertBefore(row, grid.nextSibling);
  var sel = row.querySelector('#tfUnit'), lock = row.querySelector('#tfLock');
  function apply(name) {
    var d = UNITS[name] || UNITS.in; U.name = UNITS[name] ? name : 'in'; U.k = d.k; U.dec = d.dec; sel.value = U.name;
    ['tfX', 'tfY', 'tfW', 'tfH'].forEach(function (id) { var el = document.getElementById(id); if (el) el.step = d.step; });
    if (typeof selectionBounds === 'function' && selectionBounds()) updateTransform();
    else ['tfX', 'tfY', 'tfW', 'tfH'].forEach(function (id) { var el = document.getElementById(id); if (el && el.value !== '') el.value = ''; });
  }
  try { var p = JSON.parse(localStorage.getItem('sitc_prefs') || '{}'); if (p.unit && UNITS[p.unit]) { apply(p.unit); } if (p.lock) { U.lock = true; lock.checked = true; } } catch (e) { }
  sel.onchange = function () { apply(sel.value); try { var p = JSON.parse(localStorage.getItem('sitc_prefs') || '{}'); p.unit = U.name; localStorage.setItem('sitc_prefs', JSON.stringify(p)); } catch (e) { } };
  lock.onchange = function () { U.lock = lock.checked; try { var p = JSON.parse(localStorage.getItem('sitc_prefs') || '{}'); p.lock = U.lock; localStorage.setItem('sitc_prefs', JSON.stringify(p)); } catch (e) { } };
  window.SizeUnits = { set: apply, get: function () { return { unit: U.name, lock: U.lock }; }, UNITS: UNITS };
})();
