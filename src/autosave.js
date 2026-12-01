/* v6.19 Auto-save. Replaces the old localStorage timer, which stored the whole design as one string (pictures included) and
   silently stopped for good once a design passed the ~5 MB localStorage quota.
   - Writes to IndexedDB (far larger quota), only when the design actually changed, every 30 s and when the tab is hidden.
   - If a write fails you get a message once (and another when it works again); it is never swallowed.
   - Reads the old localStorage auto-save too, so nothing saved by an earlier version is lost.
   Public: window.__autoSave = { start, load, read, tick, status }. */
(function () {
  'use strict';
  var DB = 'opencut-dsa-autosave', ST = 'kv', KEY = 'sitc_autosave';
  var lastSig = null, busy = false, warned = false, lastOk = 0, lastErr = '', timer = null;

  function open() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('IndexedDB is not available'));
      var r; try { r = indexedDB.open(DB, 1); } catch (e) { return rej(e); }
      r.onupgradeneeded = function () { r.result.createObjectStore(ST); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.onblocked = function () { rej(new Error('database blocked')); };
    });
  }
  function idb(mode, fn) {
    return open().then(function (d) { return new Promise(function (res, rej) {
      var t = d.transaction(ST, mode), q = fn(t.objectStore(ST));
      t.oncomplete = function () { res(q && q.result); d.close(); }; t.onerror = t.onabort = function () { rej(t.error || new Error('write aborted')); d.close(); };
    }); });
  }
  function reason(e) {
    var n = e && e.name; if (n === 'QuotaExceededError') return 'the browser has no storage space left for this design';
    return (e && (e.message || n)) || 'unknown error';
  }
  function fail(e) {
    lastErr = reason(e);
    if (!warned) { warned = true; if (typeof toast === 'function') toast('Auto-save is NOT working (' + lastErr + '). Your work is not being saved automatically: use Projects > Save to file to keep it.'); }
  }
  function ok() {
    lastOk = Date.now(); lastErr = '';
    if (warned) { warned = false; if (typeof toast === 'function') toast('Auto-save is working again'); }
  }
  function write(json) {
    return idb('readwrite', function (s) { return s.put(json, KEY); }).then(function () { try { localStorage.removeItem(KEY); } catch (e) { } },
      function (e) {
        /* IndexedDB itself is unusable (e.g. private window): try the old way before giving up */
        if (e && e.name === 'QuotaExceededError') throw e;
        localStorage.setItem(KEY, json);
      });
  }
  function tick() {
    if (busy || window.__pngMode) return Promise.resolve(false);
    var sig;
    try { sig = snapshotUndo() + '|' + nextId + '|' + matW + 'x' + matH; } catch (e) { return Promise.resolve(false); }
    if (sig === lastSig) return Promise.resolve(false);
    busy = true;
    var json; try { json = '{"objects":' + snapshotObjects() + ',"nextId":' + nextId + ',"ts":' + Date.now() + '}'; } catch (e) { busy = false; fail(e); return Promise.resolve(false); }
    return write(json).then(function () { lastSig = sig; ok(); return true; }, function (e) { fail(e); return false; }).then(function (r) { busy = false; return r; });
  }
  function read() {
    return idb('readonly', function (s) { return s.get(KEY); }).catch(function () { return null; }).then(function (v) {
      if (!v) { try { v = localStorage.getItem(KEY); } catch (e) { v = null; } }
      if (!v) return null; try { return JSON.parse(v); } catch (e) { return null; }
    });
  }
  function load() {
    return read().then(function (p) {
      if (p && p.objects && p.objects.length > 0 && confirm('Restore auto-saved project? (' + p.objects.length + ' objects from ' + new Date(p.ts).toLocaleString() + ')')) {
        objects = restoreObjects(JSON.stringify(p.objects)); nextId = p.nextId || objects.length + 1;
        refreshLayers(); draw(); toast('Auto-save restored!');
      }
    }).catch(function () { });
  }
  function start() {
    if (timer) return; timer = setInterval(tick, 30000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') tick(); });
  }
  window.__autoSave = { start: start, load: load, read: read, tick: tick, status: function () { return { ok: !lastErr, error: lastErr, lastOk: lastOk, warned: warned }; } };
})();
