#!/usr/bin/env python3
"""Reproducibly derive src/app.html from the untouched original.
Every replacement asserts it matched exactly the expected number of times."""
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
orig = next((root / 'original').glob('*.html')).read_text(encoding='utf-8')
s = orig

def rep(old, new, count=1):
    global s
    n = s.count(old)
    assert n == count, f'expected {count} match(es), found {n}: {old[:70]!r}'
    s = s.replace(old, new)

def rx(pattern, new, count=1, flags=re.S):
    global s
    found = re.findall(pattern, s, flags)
    assert len(found) == count, f'regex expected {count}, found {len(found)}: {pattern[:70]!r}'
    s = re.sub(pattern, lambda m: new, s, flags=flags)

# 1. state + the undeclared variable (ReferenceError on every mouse move/up)
rep('var undoStack=[],redoStack=[],nextId=1;',
    'var undoStack=[],redoStack=[],nextId=1;\nvar resizingText=null; /* FIX: was read in onMove/onUp but never declared -> ReferenceError on every mouse move/up */\n/*@@CORE_ENGINE@@*/')

# 2. every place that clears selection must clear selIds too
n = s.count('sel=null;selIdx=-1;')
assert n == 9, n
s = s.replace('sel=null;selIdx=-1;', 'sel=null;selIdx=-1;selIds=[];')

# 3. snapshot-based undo/redo/save/autosave (JSON of an <img> element is {} -> draw() threw after undo)
assert s.count('JSON.stringify(objects)') == 3
s = s.replace('JSON.stringify(objects)', 'snapshotObjects()')
rep('objects=JSON.parse(undoStack.pop())', 'objects=restoreObjects(undoStack.pop())')
rep('objects=JSON.parse(redoStack.pop())', 'objects=restoreObjects(redoStack.pop())')
rep('objects:objects,matW', 'objects:JSON.parse(snapshotObjects()),matW')
rep('objects=p.objects||[];', 'objects=restoreObjects(JSON.stringify(p.objects||[]));')
rep('JSON.stringify({objects:objects,nextId:nextId,ts:Date.now()})',
    'JSON.stringify({objects:JSON.parse(snapshotObjects()),nextId:nextId,ts:Date.now()})')
rep('objects=p.objects;nextId=p.nextId||objects.length+1;',
    'objects=restoreObjects(JSON.stringify(p.objects));nextId=p.nextId||objects.length+1;')
rep("type:'image',img:img,", "type:'image',img:img,src:img.src,", 4)
rep("else if(o.type==='image'&&o.img){ctx.drawImage",
    "else if(o.type==='image'&&o.img&&o.img.complete&&o.img.naturalWidth){ctx.drawImage")

# 4. remove the old versions of functions now provided by the engine
for name in ['copySelected', 'pasteClipboard', 'duplicateSelected', 'selectAll', 'selectObj', 'updateTransform']:
    rx(r'\nfunction ' + name + r'\([^\n]*\n', '\n')
rx(r'\n// === OBJECT ALIGNMENT ===\nfunction alignObjects\(dir\)\{.*?\n\}\n', '\n// === OBJECT ALIGNMENT === (moved to core engine)\n')

# 5. pointer handling
rep('    // Text has draggable corner handles.', '    if(tryBeginResize(pt))return;\n    // Text has draggable corner handles.')
rep('if(hit>=0){selectObj(hit);if(!objects[hit].locked)dragging=true;dragOX=pt.x-objects[hit].x;dragOY=pt.y-objects[hit].y;}',
    'if(hit>=0){beginObjectDrag(hit,pt,e);}')
rep('if(dragging&&sel){sel.x=snap(pt.x-dragOX);sel.y=snap(pt.y-dragOY);updateTransform();draw();return;}',
    'if(resizeOp){doResize(pt,e);return;}\n  if(dragging&&sel){doDrag(pt);return;}')
rep('if(dragging){pushUndo();dragging=false;return;}',
    'if(resizeOp){endResize();return;}\n  if(dragging){endDrag(e);return;}')

# 6. draw(): selection overlay
rx(r'\n  if\(sel\)\{\n    var sb=sel\.type', '\n  if(selIds.length>1){drawMultiSelection();}\n  if(sel&&selIds.length<2){\n    var sb=sel.type')

# 7. marquee: multi-select, shift adds, handles keep priority
rep('if(!isSelectedTextHandle(pt)){', 'if(!isSelectedTextHandle(pt)&&resizeHandleAt(pt)<0){')
rx(r"rubberBand=\{sx:mx,sy:my,ex:mx,ey:my,active:true\};\n\s*sel=null;selIdx=-1;selIds=\[\];refreshLayers\(\);draw\(\);",
   "rubberBand={sx:mx,sy:my,ex:mx,ey:my,active:true,base:e.shiftKey?selIds.slice():[]};\n        if(!e.shiftKey){sel=null;selIdx=-1;selIds=[];}\n        refreshLayers();draw();")
a = s.index('    for(var i=objects.length-1;i>=0;i--){\n      var o=objects[i];if(o.hidden)continue;\n      var mb=')
b = s.index('// Select first found (multi-select is phase 2)\n      }\n    }') + len('// Select first found (multi-select is phase 2)\n      }\n    }')
s = s[:a] + ("    var hits=rubberBand.base.slice();\n"
 "    objects.forEach(function(o){\n"
 "      if(o.hidden)return;\n"
 "      var mb=objBounds(o);\n"
 "      if(mb.x>=p1.x&&mb.x+mb.w<=p2.x&&mb.y>=p1.y&&mb.y+mb.h<=p2.y)hits.push(o.id);\n"
 "    });\n"
 "    if(hits.length)selectMany(hits);else{sel=null;selIdx=-1;selIds=[];refreshLayers();}") + s[b:]

# 8. keyboard
rep("if(e.key==='a'){e.preventDefault();selectAll();}",
    "if(e.key==='a'){e.preventDefault();selectAll();}\n      if(e.key==='g'||e.key==='G'){e.preventDefault();if(e.shiftKey)ungroupSelected();else groupSelected();}")
rep("if((e.key==='Delete'||e.key==='Backspace')&&sel){e.preventDefault();pushUndo();objects.splice(selIdx,1);sel=null;selIdx=-1;selIds=[];refreshLayers();draw();}",
    "if((e.key==='Delete'||e.key==='Backspace')&&sel){e.preventDefault();deleteSelected();}")
rep("['Ctrl+A','Select All'],", "['Ctrl+A','Select All'],['Ctrl+G','Group'],['Ctrl+Shift+G','Ungroup'],['Shift+Click','Add/remove from selection'],")

# 9. context menu (Copy passed a *string* -> TypeError; Delete/z-order/lock only handled one object)
rep("cmBtn('Copy','copySelected','Ctrl+C')", "cmBtn('Copy',copySelected,'Ctrl+C')")
rx(r"menu\.appendChild\(cmBtn\('Delete',function\(\)\{[^\n]*?\},'Del'\)\);",
   "menu.appendChild(cmBtn('Delete',deleteSelected,'Del'));\n      menu.appendChild(cmBtn('Group',groupSelected,'Ctrl+G'));\n      menu.appendChild(cmBtn('Ungroup',ungroupSelected,'Ctrl+Shift+G'));")
rx(r"menu\.appendChild\(cmBtn\('Bring to Front',function\(\)\{[^\n]*?\}\)\);", "menu.appendChild(cmBtn('Bring to Front',bringToFront));")
rx(r"menu\.appendChild\(cmBtn\('Send to Back',function\(\)\{[^\n]*?\}\)\);", "menu.appendChild(cmBtn('Send to Back',sendToBack));")
rep("menu.appendChild(cmBtn(sel.locked?'Unlock':'Lock',function(){sel.locked=!sel.locked;refreshLayers();}));",
    "menu.appendChild(cmBtn(sel.locked?'Unlock':'Lock',function(){var v=!sel.locked;selectedObjects().forEach(function(o){o.locked=v;});refreshLayers();}));")
rep("menu.appendChild(cmBtn(sel.hidden?'Show':'Hide',function(){sel.hidden=!sel.hidden;refreshLayers();draw();}));",
    "menu.appendChild(cmBtn(sel.hidden?'Show':'Hide',function(){var v=!sel.hidden;selectedObjects().forEach(function(o){o.hidden=v;});refreshLayers();draw();}));")

# 10. layers panel: highlight whole selection, mark groups, keep groups valid on delete
rep("d.className='litem'+(idx===selIdx?' sel':'');", "d.className='litem'+(selIds.indexOf(o.id)>=0?' sel':'');")
rep("+(o.name||o.type)+'</span>'", "+(o.gid?'\\u25A3 ':'')+(o.name||o.type)+'</span>'")
rep("pushUndo();objects.splice(idx,1);sel=null;", "pushUndo();objects.splice(idx,1);normalizeGroups();sel=null;")

# 10b. give the status-bar connection text an id so the machine layer can update it
rep('<span class="dot" id="stDot"></span> Disconnected</span>', '<span class="dot" id="stDot"></span> <span id="stConnTxt">Disconnected</span></span>')

# 10c. exportSVG silently dropped star/polygon/line objects
rep("else if(o.type==='ellipse')s+='<ellipse cx=\"'", "else if(o.type==='star'||o.type==='polygon'||o.type==='line')s+=svgOtherShape(o);\n    else if(o.type==='ellipse')s+='<ellipse cx=\"'")


# 10d. v6: path objects in draw()/PNG export, panel sync, export menu/shortcuts
rep("else if(o.type==='image'&&o.img&&o.img.complete&&o.img.naturalWidth){ctx.drawImage",
    "else if(o.type==='path'){drawPathObj(ctx,o);}\n    else if(o.type==='image'&&o.img&&o.img.complete&&o.img.naturalWidth){ctx.drawImage")
rep("else if(o.type==='line'){ex.beginPath();ex.moveTo(o.x1,o.y1);ex.lineTo(o.x2,o.y2);ex.stroke();}",
    "else if(o.type==='line'){ex.beginPath();ex.moveTo(o.x1,o.y1);ex.lineTo(o.x2,o.y2);ex.stroke();}\n    else if(o.type==='path'){drawPathObj(ex,o);}\n    else if(o.type==='image'&&o.img&&o.img.complete&&o.img.naturalWidth){ex.drawImage(o.img,o.x,o.y,o.w,o.h);}")
rep("var o=sel&&sel.type==='text'?sel:null;", "var o=sel&&sel.type==='text'&&selIds.length<2?sel:null;")
rep("curveSlider.addEventListener('input',", "window.__refreshTextPanel=refresh;\n  curveSlider.addEventListener('input',")
rep("menu.appendChild(cmBtn('Export PNG',exportPNG,'Ctrl+E'));",
    "menu.appendChild(cmBtn('Export PNG',exportPNG,'Ctrl+E'));\n    menu.appendChild(cmBtn('Export SVG\\u2026',function(){openExportDialog('svg');},'Ctrl+Shift+E'));")
rep("menu.appendChild(cmBtn('Ungroup',ungroupSelected,'Ctrl+Shift+G'));",
    "menu.appendChild(cmBtn('Ungroup',ungroupSelected,'Ctrl+Shift+G'));\n      if(selectedObjects().some(function(t){return t.type==='text';}))menu.appendChild(cmBtn('Convert Text to Shapes',convertSelectedTextToShapes));")
rep("if(e.key==='e'){e.preventDefault();exportPNG();}",
    "if(e.key==='e'||e.key==='E'){e.preventDefault();if(e.shiftKey)openExportDialog('svg');else exportPNG();}")
rep("['Ctrl+E','Export PNG'],", "['Ctrl+E','Export PNG'],['Ctrl+Shift+E','Export dialog (SVG / PNG)'],")

# 10e. v6.1: configurable mat colour (was hard-coded dark navy, black objects were invisible)
rep("ctx.fillStyle='#0c0c20';ctx.fillRect(0,0,matW,matH);", "ctx.fillStyle=matColor;ctx.fillRect(0,0,matW,matH);", 2)
rep("ex.fillStyle='#0c0c20';ex.fillRect(0,0,matW,matH);", "ex.fillStyle=matColor;ex.fillRect(0,0,matW,matH);")
rep("ctx.strokeStyle='rgba(255,255,255,0.04)';", "ctx.strokeStyle=matInk(0.04);")
rep("ctx.strokeStyle='rgba(255,255,255,0.12)';", "ctx.strokeStyle=matInk(0.12);")

# 10g. v4 latent bug: the empty-canvas message wrapper used ctx before it existed (hit when an image finished loading early)
rep("  _origDraw2();\n  if(objects.length===0&&tool==='select'){", "  _origDraw2();\n  if(ctx&&objects.length===0&&tool==='select'){")

# 10f. v6.2: bucket + wand tools, pattern fills
rep("  if(e.button!==0)return;\n  if(tool==='select'){", "  if(e.button!==0)return;\n  if(window.__toolHandlers&&window.__toolHandlers[tool]){window.__toolHandlers[tool](pt,e);return;}\n  if(tool==='select'){")
rep("ctx.fillStyle=o.fill||'none';ctx.strokeStyle=o.stroke||'#fff';", "ctx.fillStyle=(o.pattern&&window.patFill&&window.patFill(ctx,o))||o.fill||'none';ctx.strokeStyle=o.stroke||'#fff';")
rep("ex.fillStyle=o.fill||'none';ex.strokeStyle=o.stroke||'#fff';", "ex.fillStyle=(o.pattern&&window.patFill&&window.patFill(ex,o))||o.fill||'none';ex.strokeStyle=o.stroke||'#fff';")
rep("c.fillStyle=o.fill==='none'?(o.stroke||'#fff'):o.fill;c.textBaseline", "c.fillStyle=(o.pattern&&window.patFill&&window.patFill(c,o))||(o.fill==='none'?(o.stroke||'#fff'):o.fill);c.textBaseline")
rep("{id:'text',icon:'T',key:'T'},null,{id:'hand'", "{id:'text',icon:'T',key:'T'},null,{id:'bucket',icon:'B',key:'B',svg:'<svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 11l6-6 8 8-6 6a2 2 0 0 1-2.8 0L5 13.8A2 2 0 0 1 5 11z\"/><path d=\"M11 5L9 3\"/><path d=\"M20.5 15.5c1 1.5 1.5 2.5 1.5 3.2a1.6 1.6 0 0 1-3.2 0c0-.7.7-1.7 1.7-3.2z\" fill=\"currentColor\"/></svg>'},{id:'wand',icon:'W',key:'W',svg:'<svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 20L15 9\"/><path d=\"M14 6l1-3 1 3 3 1-3 1-1 3-1-3-3-1z\" fill=\"currentColor\"/><path d=\"M19 14l.5-1.5L21 12l-1.5-.5L19 10l-.5 1.5L17 12l1.5.5z\" fill=\"currentColor\"/></svg>'},null,{id:'hand'")
rep("b.title=t.id+' ('+t.key+')';b.textContent=t.icon;", "b.title=t.id+' ('+t.key+')';if(t.svg)b.innerHTML=t.svg;else b.textContent=t.icon;")
rep("['Ctrl+Z','Undo']", "['B','Bucket (fill with colour or swatch)'],['W','Magic wand'],['Ctrl+Z','Undo']")

# 10h. v6.3: remove game + webcam, new logo and name (see tools/patch_v63.py)
import patch_v63
s = patch_v63.apply(s)

# 10i. v6.5: palette swatches paint an active wand selection; rulers recoloured for the lighter theme; soft shadow under the mat
rep("document.getElementById('optFill').value=c;if(sel){pushUndo();sel.fill=c;draw();}", "document.getElementById('optFill').value=c;if(window.WandTool&&WandTool.fillSelection(c))return;if(sel){pushUndo();sel.fill=c;draw();}")
rep("ctx.fillStyle='#0f1528';ctx.fillRect(0,0,W,22);ctx.fillRect(0,0,22,H);", "ctx.fillStyle='#2b3550';ctx.fillRect(0,0,W,22);ctx.fillRect(0,0,22,H);")
rep("ctx.strokeStyle='#1a2848';ctx.fillStyle='#607090';ctx.font='9px monospace';", "ctx.strokeStyle='#8d9bc2';ctx.fillStyle='#d3dbf0';ctx.font='9px monospace';")
rep("ctx.fillStyle='#0f1528';ctx.fillRect(0,0,22,22);", "ctx.fillStyle='#2b3550';ctx.fillRect(0,0,22,22);")
rep("ctx.save();ctx.translate(panX,panY);ctx.scale(zoom,zoom);\n  ctx.fillStyle=matColor;ctx.fillRect(0,0,matW,matH);", "ctx.save();ctx.translate(panX,panY);ctx.scale(zoom,zoom);\n  ctx.save();ctx.shadowColor='rgba(6,10,24,0.55)';ctx.shadowBlur=26;ctx.shadowOffsetY=5;ctx.fillStyle=matColor;ctx.fillRect(0,0,matW,matH);ctx.restore();\n  ctx.fillStyle=matColor;ctx.fillRect(0,0,matW,matH);")

# 10j. v6.6: "Deselect" in the right-click menu while a wand selection exists
rep("    menu.appendChild(cmSep());\n    menu.appendChild(cmBtn('Zoom to Fit',zoomFit,'Ctrl+0'));",
    "    if(window.WandTool&&WandTool.hasSelection())menu.appendChild(cmBtn('Deselect wand selection',WandTool.deselect,'Esc'));\n    menu.appendChild(cmSep());\n    menu.appendChild(cmBtn('Zoom to Fit',zoomFit,'Ctrl+0'));")

# 10k. v6.7: PNG canvas mode (transparent checkerboard, orange boundary, PNG export at chosen DPI, no autosave over the mat)
rep("var ec=document.createElement('canvas');ec.width=matW*2;ec.height=matH*2;\n  var ex=ec.getContext('2d');ex.scale(2,2);\n  ex.fillStyle=matColor;ex.fillRect(0,0,matW,matH);",
    "var __k=window.__pngMode?window.__pngDpi/96:2;var ec=document.createElement('canvas');ec.width=Math.round(matW*__k);ec.height=Math.round(matH*__k);\n  var ex=ec.getContext('2d');ex.scale(ec.width/matW,ec.height/matH);\n  if(!window.__pngMode){ex.fillStyle=matColor;ex.fillRect(0,0,matW,matH);}")
rep("a.download='design.png'", "a.download=window.__pngMode?'canvas.png':'design.png'")
rep("ctx.restore();\n  ctx.fillStyle=matColor;ctx.fillRect(0,0,matW,matH);\n  if(gridOn){",
    "ctx.restore();\n  if(window.__pngMode&&window.__paintChecker)window.__paintChecker(ctx);else{ctx.fillStyle=matColor;ctx.fillRect(0,0,matW,matH);}\n  if(gridOn){")
rep("ctx.strokeStyle='#44ff66';ctx.lineWidth=2;ctx.setLineDash([8,4]);ctx.strokeRect(0,0,matW,matH);",
    "ctx.strokeStyle=window.__pngMode?'#ff9f1c':'#44ff66';ctx.lineWidth=window.__pngMode?3:2;ctx.setLineDash([8,4]);ctx.strokeRect(0,0,matW,matH);")
rep("      var data=JSON.stringify({objects:JSON.parse(snapshotObjects()),nextId:nextId,ts:Date.now()});",
    "      if(window.__pngMode)return;\n      var data=JSON.stringify({objects:JSON.parse(snapshotObjects()),nextId:nextId,ts:Date.now()});")

# 10l. v6.8: text fixes
#  - corner-drag font-size resize used a regex with doubled backslashes (never matched), so the font reset to "bold sans-serif"
rep(r"match(/^(.*?)(\\d+(?:\\.\\d+)?)px(.*)$/)", r"match(/^(.*?)(\d+(?:\.\d+)?)px(.*)$/)")
rep("ro.obj.font=ro.fontPrefix+newSize+'px'+ro.fontSuffix;", "ro.obj.font=ro.fontPrefix+Math.round(newSize)+'px'+ro.fontSuffix;")
#  - new text is black unless a colour was actually picked (the Fill picker's factory colour is green, which is for shapes)
rep("text:txt,fill:getFill(),font:'bold '", "text:txt,fill:(function(){var f=getFill();return f==='#44ff66'?'#000000':f;})(),font:'bold '")
#  - no empty font value when no font is loaded yet
rep("(document.getElementById('optFont')||{value:'sans-serif'}).value,name:'Text: '", "((document.getElementById('optFont')||{}).value||'sans-serif'),name:'Text: '")

# 10m. v6.10: "Print..." (print sheet with cut lines) in the right-click menu, next to the export items
rep("menu.appendChild(cmBtn('Export SVG\\u2026',function(){openExportDialog('svg');},'Ctrl+Shift+E'));",
    "menu.appendChild(cmBtn('Export SVG\\u2026',function(){openExportDialog('svg');},'Ctrl+Shift+E'));\n    menu.appendChild(cmBtn('Print\\u2026',function(){if(window.PrintSheet)PrintSheet.open();},'Ctrl+P'));")

# 10n. v6.12: magenta + grey theme. Every green UI accent in the page becomes magenta (the colour palette dots, which are your drawing colours, are left alone).
_REPL = [('linear-gradient(135deg,var(--portal),#2ecc71)', 'linear-gradient(135deg,var(--portal),#c2189a)'), ('#44ff66', '#ff3fc8'), ('#b5ff3b', '#ff8ae6'), ('rgba(68,255,102', 'rgba(255,63,200')]
_lines = s.split('\n')
for _i, _l in enumerate(_lines):
    if "var colors=['" in _l or 'LOGO_URI=' in _l or 'rel="icon"' in _l: continue
    for _a, _b in _REPL: _l = _l.replace(_a, _b)
    _lines[_i] = _l
s = '\n'.join(_lines)


# 10o. v6.12: Make Cut text, remove donate button + modal
rep('<button class="mbtn go" disabled>WUBBA LUBBA CUT CUT</button>','<button class="mbtn go" disabled>Make Cut</button>')
rep('  <button class="hbtn donate" id="btnDonate">&#128176;</button>\n','')
_a = s.index('<div class="modal-bg" id="donateModal">')
_b = s.index('<div class="dragover" id="dragOverlay">')
s = s[:_a] + s[_b:]
rep("""  document.getElementById('btnDonate').onclick=function(){document.getElementById('donateModal').classList.add('show')};
  document.getElementById('donateModal').onclick=function(e){if(e.target.id==='donateModal')e.target.classList.remove('show')};
""","")


# 10p. v6.12: header layout (Colours palette moves into the header; JS stacks Undo/Redo and PNG/Mat)
rep("""      <div class="spanel">
        <div class="spanel-head">Colors</div>
        <div class="spanel-body"><div class="swatches" id="swatches"></div></div>
      </div>
""","""      <div id="swatchAnchor"></div>
""")
rep('  <span class="brand">OpenCut DSA</span>\n','  <span class="brand">OpenCut DSA</span>\n  <div class="swatches" id="swatches" title="Colours"></div>\n')
rep('</style>','.hstack{display:flex;flex-direction:column;gap:3px}.hstack .hbtn{padding:3px 12px;font-size:11px;line-height:1.2;transform:none}#app>header>.swatches{max-width:215px;flex:0 0 auto;margin-left:6px}\n</style>')


# 10q. v6.12: real QR encoder (vendored qrcode-generator, MIT) replaces the old placeholder pattern
_a = s.index('// Minimal QR encoder (version 1')
_b = s.index('// === FULLSCREEN ===')
s = s[:_a] + """// Real QR Code (ISO 18004) via the vendored qrcode-generator library (src/vendor/qrcode.js, MIT). Byte mode, UTF-8, error correction M.
function qrEncode(text){
  try{
    if(typeof qrcode==='undefined')return null;
    qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];
    var q=qrcode(0,'M');q.addData(text,'Byte');q.make();
    var n=q.getModuleCount(),m=[];
    for(var y=0;y<n;y++){m[y]=[];for(var x=0;x<n;x++)m[y][x]=q.isDark(y,x)?1:0;}
    return m;
  }catch(e){return null;}
}

""" + s[_b:]
# render with a proper 4-module quiet zone and whole-pixel modules
rep("""  var px=Math.floor(200/size);
  var c=document.createElement('canvas');c.width=size*px+20;c.height=size*px+20;""","""  var px=Math.max(4,Math.floor(400/(size+8)));
  var c=document.createElement('canvas');c.width=(size+8)*px;c.height=(size+8)*px;""")
rep("if(modules[y][x])cx.fillRect(10+x*px,10+y*px,px,px);","if(modules[y][x])cx.fillRect((x+4)*px,(y+4)*px,px,px);")


# 10r. v6.13: rotation of images/text, line hit-testing
rep("function drawTextObject(c,o){\n  var f=o.font","""function drawTextObject(c,o){
  if(isRot(o)){var _rc=rotCenter(o);c.save();c.translate(_rc.x,_rc.y);c.rotate(rotRad(o));c.translate(-_rc.x,-_rc.y);try{_drawTextObjectBase(c,o);}finally{c.restore();}return;}
  _drawTextObjectBase(c,o);
}
function _drawTextObjectBase(c,o){
  var f=o.font""")
rep("else if(o.type==='image'&&o.img&&o.img.complete&&o.img.naturalWidth){ex.drawImage(o.img,o.x,o.y,o.w,o.h);}","else if(o.type==='image'){drawImageObj(ex,o);}")
rep("else if(o.type==='image'&&o.img&&o.img.complete&&o.img.naturalWidth){ctx.drawImage(o.img,o.x,o.y,o.w,o.h);}","else if(o.type==='image'){drawImageObj(ctx,o);}")
rep("""    var b=o.type==='text'?textBounds(o):{x:o.x,y:o.y,w:o.w,h:o.h};
    if(px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h)return i;""","""    if(o.type==='line'){if(distToSeg(px,py,o.x1,o.y1,o.x2,o.y2)<=Math.max((o.strokeW||2)/2+2/zoom,6/zoom))return i;continue;}
    var b=baseBox(o),q=isRot(o)?unrotPt(o,px,py):[px,py];
    if(q[0]>=b.x&&q[0]<=b.x+b.w&&q[1]>=b.y&&q[1]<=b.y+b.h)return i;""")
rep("  if(sel&&selIds.length<2){\n    var sb=sel.type==='text'","  if(sel&&selIds.length<2&&!isRot(sel)){\n    var sb=sel.type==='text'")
rep("    if(sel&&sel.type==='text'&&!sel.locked){\n      var sb=textBounds(sel),handleRadius","    if(sel&&sel.type==='text'&&!sel.locked&&!isRot(sel)){\n      var sb=textBounds(sel),handleRadius")
rep("  if(!sel||sel.type!=='text'||sel.locked)return false;\n  var b=textBounds(sel)","  if(!sel||sel.type!=='text'||sel.locked||isRot(sel))return false;\n  var b=textBounds(sel)")


# 10s. v6.14: rotation of every shape, Rot field in Transform
rep("objects.forEach(function(o){if(o.hidden)return;ex.save();ex.globalAlpha=o.alpha||1;","objects.forEach(function(o){if(o.hidden)return;ex.save();rotShapeCtx(ex,o);ex.globalAlpha=o.alpha||1;")
rep("    if(o.hidden)return;ctx.save();ctx.globalAlpha=o.alpha||1;ctx.fillStyle=(o.pattern","    if(o.hidden)return;ctx.save();rotShapeCtx(ctx,o);ctx.globalAlpha=o.alpha||1;ctx.fillStyle=(o.pattern")
rep("""<label style="font-size:11px;color:var(--dim);text-align:right">H</label><input type="number" class="ninput" id="tfH" step="0.01" min="0">
""","""<label style="font-size:11px;color:var(--dim);text-align:right">H</label><input type="number" class="ninput" id="tfH" step="0.01" min="0">
            <label style="font-size:11px;color:var(--dim);text-align:right" title="Rotation in degrees">Rot</label><input type="number" class="ninput" id="tfR" step="1" title="Rotation in degrees">
""")


# 10t. v6.15: magenta -> maroon (fill defaults stay a true maroon, UI accents use a lighter rose-maroon so they read on the dark panels)
for _a,_b in [('id="optFill" value="#ff3fc8"','id="optFill" value="#9c2342"'),("f==='#ff3fc8'?'#000000':f","f==='#9c2342'?'#000000':f")]:
    rep(_a,_b)
_lines = s.split('\n')
for _i, _l in enumerate(_lines):
    if "var colors=['" in _l or 'LOGO_URI=' in _l or 'rel="icon"' in _l: continue
    _l = _l.replace('--portal:#ff3fc8;--acid:#ff8ae6;','--portal:#d9506f;--acid:#f0a8bb;')
    _l = _l.replace('#ff3fc8','#d9506f').replace('#ff8ae6','#f0a8bb').replace('rgba(255,63,200','rgba(217,80,111')
    _lines[_i] = _l
s = '\n'.join(_lines)


# 10u. v6.15: pen tool button, node-edit selection box, open-path hit-testing
rep("{id:'line',icon:'\\u2572',key:'L'},","{id:'line',icon:'\\u2572',key:'L'},{id:'pen',icon:'\\u2712',key:'N',svg:'<svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 19l7-7 3 3-7 7z\"/><path d=\"M18 13l-1.5-7.5L2 2l3.5 14.5L13 18z\"/><path d=\"M2 2l7.6 7.6\"/><circle cx=\"11\" cy=\"11\" r=\"2\"/></svg>'},")
rep("  if(sel&&selIds.length<2&&!isRot(sel)){\n    var sb=sel.type==='text'","  if(sel&&selIds.length<2&&!isRot(sel)&&!window.__nodeEdit){\n    var sb=sel.type==='text'")
rep("    if(o.type==='line'){if(distToSeg(px,py,o.x1,o.y1,o.x2,o.y2)<=Math.max((o.strokeW||2)/2+2/zoom,6/zoom))return i;continue;}","""    if(o.type==='line'){if(distToSeg(px,py,o.x1,o.y1,o.x2,o.y2)<=Math.max((o.strokeW||2)/2+2/zoom,6/zoom))return i;continue;}
    if(o.type==='path'&&o.open&&o.contours){var _fx=o.w/(o.bw||1),_fy=o.h/(o.bh||1),_tol=Math.max((o.strokeW||2)/2+2/zoom,6/zoom),_hit=false;
      o.contours.forEach(function(ct){for(var _k=1;_k<ct.length&&!_hit;_k++){if(distToSeg(px,py,o.x+ct[_k-1][0]*_fx,o.y+ct[_k-1][1]*_fy,o.x+ct[_k][0]*_fx,o.y+ct[_k][1]*_fy)<=_tol)_hit=true;}});
      if(_hit)return i;continue;}""")
rep("['B','Bucket (fill with colour or swatch)'],","['N','Pen tool (points and curves; double-click a shape to edit its points)'],['B','Bucket (fill with colour or swatch)'],")

# 10v. v6.16: fuller shortcut list, toast announced to screen readers, shortcuts dialog is a labelled dialog
rep("['Dbl-Click Text','Edit Text'],","['Arrows','Nudge selection 1 px (Shift = 10 px)'],['Drag from ruler','Pull out a guide (drop it back on the ruler to remove)'],['U','Smart guides on/off'],['Ctrl+Shift+O','Project library'],['Alt+Click point','Pen: toggle smooth/corner point'],['Dbl-Click Text','Edit Text'],")
rep("var t=document.createElement('div');t.className='toast';t.textContent=msg;","var t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.setAttribute('aria-live','polite');t.textContent=msg;")
rep("overlay.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.8);display:flex;align-items:center;justify-content:center;z-index:500;backdrop-filter:blur(8px)';","overlay.id='shortcutsDlg';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Keyboard shortcuts');overlay.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.8);display:flex;align-items:center;justify-content:center;z-index:500;backdrop-filter:blur(8px)';")

# 10w. v6.19: undo history keeps pixels once (snapshotUndo/pushSnap/histTrim in core-engine.js); auto-save moves to src/autosave.js (IndexedDB, reports failures)
rep("function pushUndo(){undoStack.push(snapshotObjects());if(undoStack.length>80)undoStack.shift();redoStack=[];}",
    "function pushUndo(){pushSnap(snapshotUndo());}")
rep("function undo(){if(!undoStack.length)return;redoStack.push(snapshotObjects());objects=restoreObjects(undoStack.pop());",
    "function undo(){if(!undoStack.length)return;redoStack.push(snapshotUndo());objects=restoreObjects(undoStack.pop());histTrim();")
rep("function redo(){if(!redoStack.length)return;undoStack.push(snapshotObjects());objects=restoreObjects(redoStack.pop());",
    "function redo(){if(!redoStack.length)return;undoStack.push(snapshotUndo());objects=restoreObjects(redoStack.pop());histTrim();")
rx(r"// === AUTO-SAVE ===.*?setTimeout\(function\(\)\{loadAutoSave\(\);startAutoSave\(\);\},500\);",
   "// === AUTO-SAVE (v6.19: the work is done by src/autosave.js: IndexedDB, only when something changed, and failures are reported) ===\n"
   "function startAutoSave(){if(window.__autoSave)window.__autoSave.start();}\n"
   "function loadAutoSave(){if(window.__autoSave)window.__autoSave.load();}\n"
   "setTimeout(function(){loadAutoSave();startAutoSave();},500);")

# 11. machine layer markers + title
rep('</script>\n</body>', '</script>\n<!--@@MACHINE@@-->\n</body>')
rep('<title>Stick-it-too-Cricut — RICKET MAKER C-137</title>', '<title>OpenCut DSA</title>')

out = root / 'src' / 'app.html'
out.write_text(s, encoding='utf-8')
print('wrote', out, len(s), 'bytes')
