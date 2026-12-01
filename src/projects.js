/* v6.16: project library. Projects are kept in this browser (IndexedDB) so you can keep several designs and switch between them.
   Header "Projects" button (Ctrl+Shift+O): save current, open, rename, duplicate, delete, plus file Save/Open and the auto-save restore.
   Saved projects (library and .json files) also keep ruler guides, mat size and the project name. */
(function () {
  'use strict';
  if (window.Projects) return;
  var DB = 'opencut_projects', STORE = 'projects', name = 'Untitled', curId = null;

  function db() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('IndexedDB not available'));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function tx(mode, fn) {
    return db().then(function (d) { return new Promise(function (res, rej) {
      var t = d.transaction(STORE, mode), s = t.objectStore(STORE), q = fn(s);
      t.oncomplete = function () { res(q && q.result); d.close(); }; t.onerror = t.onabort = function () { rej(t.error); d.close(); };
    }); });
  }
  var api = {
    list: function () { return tx('readonly', function (s) { return s.getAll(); }).then(function (a) { return (a || []).sort(function (x, y) { return y.ts - x.ts; }); }); },
    get: function (id) { return tx('readonly', function (s) { return s.get(id); }); },
    put: function (rec) { return tx('readwrite', function (s) { return s.put(rec); }); },
    del: function (id) { return tx('readwrite', function (s) { return s.delete(id); }); }
  };

  function serialize() {
    return { name: name, objects: JSON.parse(snapshotObjects()), matW: matW / 96, matH: matH / 96, nextId: nextId, ts: Date.now(),
      guides: window.Guides ? window.Guides.get() : { v: [], h: [] } };
  }
  function apply(p) {
    pushUndo();
    if (!window.__pngMode && p.matW > 0 && p.matH > 0) { matW = p.matW * 96; matH = p.matH * 96; }
    objects = restoreObjects(JSON.stringify(p.objects || [])); nextId = p.nextId || objects.length + 1;
    sel = null; selIdx = -1; selIds = [];
    if (window.Guides) window.Guides.set(p.guides);
    name = p.name || 'Untitled';
    refreshLayers(); if (typeof zoomFit === 'function') zoomFit(); draw(); updateBtn();
  }
  function thumb() {
    try {
      var c = document.createElement('canvas'), w = 120, h = 90, k = Math.min(w / matW, h / matH), g = c.getContext('2d');
      c.width = w; c.height = h; g.fillStyle = '#e8e8ee'; g.fillRect(0, 0, w, h); g.scale(k, k);
      g.fillStyle = (typeof matColor !== 'undefined' ? matColor : '#fff'); g.fillRect(0, 0, matW, matH);
      objects.forEach(function (o) { if (o.hidden) return; g.fillStyle = (o.fill && o.fill !== 'none') ? o.fill : 'rgba(138,28,56,.35)'; g.fillRect(o.x, o.y, Math.max(o.w, 3 / k), Math.max(o.h, 3 / k)); });
      return c.toDataURL('image/png');
    } catch (e) { return ''; }
  }
  function saveCurrent(asNew) {
    if (window.__pngMode) { toast('Switch back to the mat to save projects'); return Promise.resolve(); }
    var rec = serialize(); rec.id = (asNew || !curId) ? 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : curId;
    rec.thumb = thumb(); curId = rec.id;
    return api.put(rec).then(function () { toast('Saved "' + rec.name + '" to Projects'); updateBtn(); }, function (e) { toast('Save failed: ' + e.message); });
  }
  function openId(id) {
    return api.get(id).then(function (r) { if (!r) return toast('Project not found'); if (window.__pngMode) return toast('Switch back to the mat to open projects'); apply(r); curId = r.id; updateBtn(); toast('Opened "' + r.name + '"'); },
      function (e) { toast('Open failed: ' + e.message); });
  }

  /* file Save / Open now carry guides, mat size and name */
  saveProject = function () {
    var p = serialize(), b = new Blob([JSON.stringify(p)], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = (name || 'project').replace(/[^\w\- ]+/g, '_') + '.json'; a.click(); toast('Project saved!');
  };
  loadProject = function () {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json';
    inp.onchange = function () { if (!inp.files[0]) return; var r = new FileReader(); r.onload = function (e) {
      try { var p = JSON.parse(e.target.result); apply(p); curId = null; toast('Project loaded!'); } catch (err) { toast('Load failed: ' + err.message); }
    }; r.readAsText(inp.files[0]); }; inp.click();
  };

  /* ----- dialog ----- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function open() {
    var old = document.getElementById('projDlg'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'projDlg'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Projects');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.8);display:flex;align-items:center;justify-content:center;z-index:500;backdrop-filter:blur(8px)';
    ov.innerHTML = '<div style="background:var(--bg3);border:1px solid var(--bdr2);border-radius:16px;padding:24px;max-width:560px;width:94%;position:relative;box-shadow:0 20px 60px rgba(0,0,0,0.8);color:var(--txt)">' +
      '<button type="button" id="projX" aria-label="Close" style="position:absolute;top:10px;right:16px;background:none;border:none;color:var(--dim);font-size:20px;cursor:pointer">✕</button>' +
      '<h2 style="margin:0 0 12px;font-size:20px;background:linear-gradient(90deg,var(--portal),var(--acid));-webkit-background-clip:text;-webkit-text-fill-color:transparent">Projects</h2>' +
      '<div class="opt-row" style="margin-bottom:10px"><label for="projName">Name</label><input id="projName" class="ninput" type="text" style="flex:1;width:auto" maxlength="60" value="' + esc(name) + '">' +
      '<button type="button" class="hbtn" id="projSave">Save</button><button type="button" class="hbtn" id="projSaveNew" title="Save as a new project">Save as new</button></div>' +
      '<div id="projList" style="max-height:46vh;overflow-y:auto;display:grid;gap:6px"></div>' +
      '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button type="button" class="hbtn" id="projFileSave">Save to file…</button><button type="button" class="hbtn" id="projFileOpen">Open from file…</button><button type="button" class="hbtn" id="projAuto">Restore auto-save</button>' +
      '<button type="button" class="hbtn" id="projNew">New project</button></div>' +
      '<div style="font:10px var(--mono);color:var(--dim);margin-top:10px">Projects are stored in this browser only. Use “Save to file” to back them up or move them.</div></div>';
    document.body.appendChild(ov);
    function close() { ov.remove(); document.removeEventListener('keydown', esc2, true); }
    function esc2(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    document.addEventListener('keydown', esc2, true);
    ov.onclick = function (e) { if (e.target === ov) close(); };
    ov.querySelector('#projX').onclick = close;
    var nm = ov.querySelector('#projName'); nm.oninput = function () { name = nm.value.trim() || 'Untitled'; updateBtn(); };
    ov.querySelector('#projSave').onclick = function () { name = nm.value.trim() || 'Untitled'; saveCurrent(false).then(render); };
    ov.querySelector('#projSaveNew').onclick = function () { name = nm.value.trim() || 'Untitled'; saveCurrent(true).then(render); };
    ov.querySelector('#projFileSave').onclick = function () { saveProject(); };
    ov.querySelector('#projFileOpen').onclick = function () { close(); loadProject(); };
    ov.querySelector('#projNew').onclick = function () { if (window.__pngMode) return toast('Switch back to the mat first'); apply({ name: 'Untitled', objects: [], guides: { v: [], h: [] } }); curId = null; close(); };
    ov.querySelector('#projAuto').onclick = function () {
      var rd = window.__autoSave ? window.__autoSave.read() : Promise.resolve(JSON.parse(localStorage.getItem('sitc_autosave') || 'null'));
      rd.then(function (p) { if (!p || !p.objects || !p.objects.length) return toast('No auto-save found');
        apply(p); curId = null; toast('Auto-save restored (' + new Date(p.ts).toLocaleString() + ')'); close(); }, function () { toast('Auto-save unreadable'); });
    };
    function render() {
      var box = ov.querySelector('#projList');
      api.list().then(function (rows) {
        if (!rows.length) { box.innerHTML = '<div style="font-size:12px;color:var(--dim);padding:8px">No saved projects yet. Name this one and press Save.</div>'; return; }
        box.innerHTML = rows.map(function (r) {
          return '<div class="projRow" data-id="' + r.id + '" style="display:flex;align-items:center;gap:10px;padding:6px;border:1px solid ' + (r.id === curId ? 'var(--portal)' : 'var(--bdr)') + ';border-radius:8px">' +
            (r.thumb ? '<img alt="" src="' + r.thumb + '" width="60" height="45" style="border-radius:4px;flex:none">' : '<span style="width:60px;flex:none"></span>') +
            '<div style="flex:1;min-width:0"><div style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(r.name) + '</div><div style="font:10px var(--mono);color:var(--dim)">' + (r.objects || []).length + ' objects · ' + new Date(r.ts).toLocaleString() + '</div></div>' +
            '<button type="button" class="hbtn" data-a="open">Open</button><button type="button" class="hbtn" data-a="dup" title="Duplicate">Copy</button><button type="button" class="hbtn" data-a="del" title="Delete" aria-label="Delete ' + esc(r.name) + '">✕</button></div>';
        }).join('');
        [].forEach.call(box.querySelectorAll('button[data-a]'), function (b) { b.onclick = function () {
          var id = b.closest('.projRow').getAttribute('data-id'), a = b.getAttribute('data-a');
          if (a === 'open') openId(id).then(close);
          else if (a === 'dup') api.get(id).then(function (r) { r.id = 'p' + Date.now().toString(36); r.name += ' copy'; r.ts = Date.now(); return api.put(r); }).then(render);
          else if (a === 'del') { if (confirm('Delete this saved project?')) api.del(id).then(function () { if (id === curId) curId = null; render(); }); }
        }; });
      }, function (e) { box.innerHTML = '<div style="font-size:12px;color:var(--dim);padding:8px">Project library unavailable: ' + esc(e.message) + '. File Save/Open still work.</div>'; });
    }
    render(); nm.focus();
  }

  /* ----- header button ----- */
  var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'hbtn'; btn.id = 'btnProjects'; btn.title = 'Project library (Ctrl+Shift+O)';
  function updateBtn() { btn.textContent = '📁 ' + (name.length > 18 ? name.slice(0, 17) + '…' : name); }
  updateBtn(); btn.onclick = open;
  var brand = document.querySelector('.brand'); if (brand && brand.parentNode) brand.parentNode.insertBefore(btn, brand.nextSibling); else document.querySelector('header').appendChild(btn);
  window.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'O' || e.key === 'o')) { e.preventDefault(); e.stopImmediatePropagation(); open(); }
  }, true);

  window.Projects = { api: api, open: open, save: saveCurrent, openId: openId, serialize: serialize, apply: apply, name: function (n) { if (n !== undefined) { name = n; updateBtn(); } return name; }, thumb: thumb };
})();
