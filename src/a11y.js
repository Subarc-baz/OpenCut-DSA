/* v6.16: shortcuts and accessibility pass.
   - Arrow keys nudge the selection (1 px, Shift = 10 px); one undo step per burst of key presses.  U toggles smart guides.
   - Options in the Keyboard Shortcuts window: high contrast, larger text, reduce motion, smart guides, show guides, clear guides.
   - Visible keyboard focus, labels on icon-only buttons, dialogs announced as dialogs. Settings are remembered in this browser. */
(function () {
  'use strict';
  if (window.A11y) return;
  var KEY = 'sitc_a11y', st = { hc: false, big: false, rm: false };
  try { var s = JSON.parse(localStorage.getItem(KEY) || '{}'); st.hc = !!s.hc; st.big = !!s.big; st.rm = !!s.rm; } catch (e) { }
  if (!st.rm) { try { st.rm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) && localStorage.getItem(KEY) === null; } catch (e) { } }
  function applyClasses() { var c = document.documentElement.classList; c.toggle('hc', st.hc); c.toggle('big', st.big); c.toggle('rm', st.rm); }
  function set(k, v) { st[k] = !!v; applyClasses(); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } if (typeof draw === 'function') draw(); }
  applyClasses();

  /* ----- arrow-key nudge ----- */
  var lastNudge = 0;
  function typing(t) { var n = t && t.tagName; return n === 'INPUT' || n === 'TEXTAREA' || n === 'SELECT' || (t && t.isContentEditable); }
  window.addEventListener('keydown', function (e) {
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey || window.__nodeEdit) return;
    if (document.getElementById('projDlg') || document.getElementById('shortcutsDlg')) return;
    var k = e.key;
    if (k === 'u' || k === 'U') { if (e.shiftKey) return; e.preventDefault(); e.stopImmediatePropagation(); if (window.Guides) { var v = !window.Guides.smart(); window.Guides.smart(v); toast('Smart guides ' + (v ? 'on' : 'off')); } return; }
    var dx = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, dy = k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0;
    if (!dx && !dy) return;
    var list = selectedObjects(); if (!list.length) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var step = e.shiftKey ? 10 : 1, now = Date.now();
    if (now - lastNudge > 700) pushUndo(); lastNudge = now;
    list.forEach(function (o) { translateObj(o, dx * step, dy * step); });
    if (typeof updateTransform === 'function') updateTransform(); draw();
  }, true);

  /* ----- labels for icon-only controls ----- */
  function labelAll() {
    [].forEach.call(document.querySelectorAll('button, [role=button]'), function (b) {
      if (b.getAttribute('aria-label')) return;
      var t = (b.title || '').trim(); if (!t && !(b.textContent || '').trim()) t = b.id || ''; if (t) b.setAttribute('aria-label', t);
      if (b.classList.contains('tbtn') && b.hasAttribute('aria-pressed') === false) b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false');
    });
    var cv = document.getElementById('cvs'); if (cv && !cv.getAttribute('aria-label')) { cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', 'Design canvas. Arrow keys move the selected object; press Shift for larger steps.'); }
  }
  function syncPressed() { [].forEach.call(document.querySelectorAll('.tbtn'), function (b) { b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false'); }); }
  var baseSetTool = setTool; setTool = function () { var r = baseSetTool.apply(this, arguments); syncPressed(); return r; };
  document.addEventListener('DOMContentLoaded', function () { labelAll(); syncPressed(); });
  setTimeout(function () { labelAll(); syncPressed(); }, 800);
  new MutationObserver(function (m) { if (m.some(function (r) { return r.addedNodes.length; })) labelAll(); }).observe(document.body, { childList: true, subtree: true });

  /* ----- settings block inside the Shortcuts window ----- */
  var baseShow = showShortcuts;
  showShortcuts = function () {
    baseShow.apply(this, arguments);
    var dlg = document.getElementById('shortcutsDlg'); if (!dlg) return;
    var card = dlg.firstElementChild, G = window.Guides;
    var box = document.createElement('div'); box.id = 'a11yBox'; box.style.cssText = 'margin-top:14px;padding-top:12px;border-top:1px solid var(--bdr);display:grid;gap:6px;font-size:12px';
    box.innerHTML = '<div style="font:11px var(--mono);color:var(--dim)">ACCESSIBILITY &amp; GUIDES</div>';
    function row(id, label, val, fn) {
      var l = document.createElement('label'); l.style.cssText = 'display:flex;gap:8px;align-items:center;cursor:pointer';
      var c = document.createElement('input'); c.type = 'checkbox'; c.id = id; c.checked = !!val; c.onchange = function () { fn(c.checked); };
      l.appendChild(c); l.appendChild(document.createTextNode(label)); box.appendChild(l);
    }
    row('a11yHc', 'High contrast', st.hc, function (v) { set('hc', v); });
    row('a11yBig', 'Larger text', st.big, function (v) { set('big', v); });
    row('a11yRm', 'Reduce motion', st.rm, function (v) { set('rm', v); });
    if (G) {
      row('a11ySmart', 'Smart guides (snap to other objects, mat edges and guides)', G.smart(), function (v) { G.smart(v); });
      row('a11yShowG', 'Show ruler guides', G.visible(), function (v) { G.visible(v); });
      var b = document.createElement('button'); b.type = 'button'; b.className = 'hbtn'; b.id = 'a11yClearG'; b.textContent = 'Clear all guides'; b.style.justifySelf = 'start'; b.onclick = function () { G.clear(); toast('Guides cleared'); }; box.appendChild(b);
    }
    card.appendChild(box);
    var x = card.querySelector('button'); if (x) { x.setAttribute('aria-label', 'Close'); x.focus(); }
    function esc(e) { if (e.key === 'Escape') { e.stopPropagation(); dlg.remove(); document.removeEventListener('keydown', esc, true); } }
    document.addEventListener('keydown', esc, true);
  };
  window.A11y = { get: function () { return { hc: st.hc, big: st.big, rm: st.rm }; }, set: set };
})();
