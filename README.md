# OpenCut DSA v6.19

A replacement for Cricut Design Space. Read below


## Read this first: what v6 can and cannot do

v6 cannot cut on a real Maker 3 or any other cricut atm. No public, verified protocol for sending cut jobs to a stock Maker 3 exists (see docs/RESEARCH.md), and this app will not send guessed data to a machine. What it does do with real hardware: let you pick a USB/serial device in the browser and read its descriptors (vendor/product ID, interfaces, endpoints). It claims no interface and writes nothing. A Simulator exercises the whole cut workflow in software and is labelled SIMULATION everywhere. Nothing moves.

I AM WORKING ON MAKING THIS WORK, BUT CRICUT IS A SH1T COMPANY AND ENCRYPTS ITS USB AND BLUTOOTH PROTOCOLS SO ITS BEEN DIFFICULT


## New in v6.19
* **Softer, more modern look. Nothing was moved or removed.** Same layout, same buttons, same features. The dark theme is now a calmer graphite with rounded corners, softer shadows and flatter buttons, and the maroon accent is unchanged. The brand name is plain white, and the glowing lines and gradients on the header and status bar are gone.
* **Right-hand panels are easier to read.** Panel titles (Tool Options, Transform, Layers, Shape Warp, Combine, Swatch Library...) are now in normal capitals with a small maroon marker instead of spaced-out capitals, the small sub-headings (Group, Align to Mat) are plain too, the grey labels (Fill, Stroke, Opacity, X, Y...) are brighter, rows have more room, and counts such as the number of layers sit in a small badge. The X, Y, W and H fields no longer cut off their numbers.
* **Fix: auto-save and undo no longer break with large photos** (from a GitHub issue). Before, every Undo step stored a full copy of every picture, so one 4 MB photo cost about 5 MB per step (80 steps kept), and auto-save tried to put the whole design in the browser's ~5 MB localStorage, failed on the first try and never said so. Now: the pixels of a picture are kept once and Undo steps only point to them (30 edits of a 7.5 MB photo went from about 227 MB of history to a few KB); history is also limited by total size, not only by 80 steps; auto-save writes to IndexedDB (much larger), only when something changed, every 30 seconds and when you switch tabs; and if a write ever fails you get a message once ("Auto-save is NOT working ... use Projects > Save to file"), and another when it works again. Auto-saves made by earlier versions are still found. Saving to a file and the Projects library still store the real pixels.
* Dialogs, toasts, the Layers box, the Cut Dashboard cards and the Serial Console got the same treatment.
* `tests/v619.browser.test.js` (7 tests); one older colour test was updated to the new colours.

## New in v6.17
* **Image Trace.** Select a picture and the **Image Trace** panel appears above Layers. Modes: *Outline* (one cut line around the picture, from its transparency or its plain background colour), *Black & white* (one shape from the dark areas, with a Threshold slider and an option to trace the light areas instead) and *Colours* (2 to 12 colour shapes, stacked so there are no gaps between colours). Detail, Remove specks and Smooth corners control how clean the result is; the picture is hidden afterwards (untick "Hide the picture" to keep it) and one Undo brings everything back. The results are ordinary path objects in one group, so Warp, Combine, Offset, Print and export all work on them. A picture with a plain white background gets a white base layer in Colours mode; delete it if you don't want it.
* **Repeat.** A **Repeat** panel (any selection) makes a grid of copies: Columns, Rows and Gap X / Gap Y, or **Fill mat** to fill the mat to the right and down from where the selection is. Groups are copied as groups. One Undo removes all the copies.
* **Auto-arrange.** In the Arrange panel (two or more objects selected), **Pack onto the mat** with a Gap packs the selection tightly in rows (groups move as one piece). Anything too big for the mat stays where it was and you are told. One Undo.
* **Exact size and units.** Under X/Y/W/H in the Transform panel there is a **Units** drop-down (in, mm, cm, px) and **Keep proportions**. Everything you type is in the chosen unit (the Repeat and Auto-arrange gaps too), and your choice is remembered in this browser. Nothing else changed: the mat, rulers and saved projects still use inches/pixels internally.
* **Text on Path.** Select one text and one shape (circle, rectangle, star, polygon, line or path); the **Text on Path** panel appears. Side: Outside or Inside (closed shapes), Position slider, then **Put text on shape**. The text is centred at the top (Outside) or bottom (Inside) of a closed shape, or the middle of a line, and becomes shapes, so set the wording and font first. Undo brings the editable text back.
* Still to come: multi-mat and cut order (then Attach), Print Then Cut calibration marks. Real cutting and Flatten are still not implemented.

## New in v6.16
* **Guides and smart snapping.** Drag down from the top ruler for a horizontal guide, or out from the left ruler for a vertical one. Drag a guide to move it; drop it back on its ruler (or double-click it) to remove it. While you drag objects they snap their left/centre/right and top/middle/bottom to other objects, the mat edges and centre, and your guides (6 screen pixels), with a dashed rose line shown. **U** turns smart guides on/off. Grid snap still works as before; when a smart snap applies it takes priority for that move.
* **Project library.** A **Projects** button next to the OpenCut DSA name (also **Ctrl+Shift+O**) opens a list of designs saved in this browser: Save, Save as new, Open, Copy, Delete, rename by editing the name, plus Save to file / Open from file, Restore auto-save and New project. Saved projects and project files now also keep your guides, mat size and project name. Projects live in the browser's own storage only, so use Save to file to back them up.
* **Shortcuts and accessibility.** Arrow keys nudge the selection 1 px (**Shift** = 10 px; a burst of presses is one Undo step). The Keyboard Shortcuts window lists the new keys and has options for **High contrast**, **Larger text** and **Reduce motion** (remembered in this browser), plus Smart guides, Show guides and Clear all guides. Keyboard focus is now clearly outlined, icon-only buttons have labels, toasts are announced to screen readers and dialogs close with Esc.
* Still to come: image trace, multi-mat and cut order (then Attach), Print Then Cut calibration marks. Real cutting and Flatten are still not implemented.

## New in v6.15
* **New colour: maroon.** The bright magenta is gone. Buttons and the selected tool use a maroon gradient with white text/icons; text accents, outlines and handles use a lighter rose-maroon so they stay readable on the dark panels. The logo and the OpenCut DSA name keep their gradient (maroon-rose to light rose to silver). New shapes now start maroon (new text is still black).
* **Pen tool** (new button under the line tool, key **N**): click = corner point, click-and-drag = smooth curve point with handles, click the first point = close the shape, Enter or double-click = finish an open path, Backspace = remove the last point, Esc = finish. Closed shapes take the current Fill; open paths have no fill and use the Stroke colour and width.
* **Node editing**: double-click a rectangle, circle, star, polygon, line or path with the Select tool to edit its points. Drag points and handles, **Alt+click** a point to switch smooth/corner, **double-click the outline** to add a point, **Delete** removes the selected point, **Esc** (or clicking away) finishes. A circle becomes four smooth points, a rounded rectangle keeps its corners, a rotated shape keeps its look (its rotation is baked into the points). Pen shapes are normal paths, so Warp, Combine, Offset, rotation, SVG export, Print and the cut job all work on them. One Undo step per change.
* **Open paths** can now be clicked on the line itself (the old test used the bounding box).
* **Arrange panel** (appears with two or more objects selected, above Layers): align left / centre / right / top / middle / bottom to each other, and space three or more objects evenly across or down. Groups move as one unit. The existing Align to Mat buttons are unchanged.
* Still to come: guides and smart snapping, project library, shortcuts panel and accessibility pass, image trace, multi-mat and cut order, Print Then Cut calibration marks.

## New in v6.14
* **Every shape rotates.** Rectangles, circles, stars, polygons and paths now rotate like images and text: select one and drag the round handle above it (Shift = 15 degree steps, double-click the handle = 0). After rotating, the corner handles resize in the shape's own rotated frame. There is also a **Rot** field in the Transform panel (degrees); for a line it turns the line about its middle. Rotation works with undo, PNG export, Print, the Magic Wand, SVG export (a rotate transform) and the cut job (the outline points are rotated).
* **New Combine panel** (right side, above Layers; it appears when something is selected). It does not change any existing panel.
  * **Weld**: merges the selected shapes into one outline (the lowest shape sets the colours).
  * **Subtract**: cuts the shapes above away from the lowest selected shape.
  * **Intersect**: keeps only the area all selected shapes share.
  * **Slice**: for exactly two overlapping shapes, splits them into three separate pieces (lower only, shared area, upper only), kept together as a group.
  * **Offset (in)**: makes an offset copy on top of the selected shapes, positive grows and negative shrinks, with round corners.
  * **Line to Outline** (shows only when a line is selected): turns a thick line into a real filled outline.
  * Results are normal shapes (they can be moved, warped, rotated, exported or printed) and one Undo brings the originals back. Text works too (it is combined through its font outlines). Images and open lines cannot be combined. Geometry uses the Clipper library (src/vendor/clipper.js, Boost licence).
* Still to come from the plan: pen tool and node editing, alignment/distribute and guides, project library, image trace, multi-mat and cut order, Print Then Cut calibration marks. Real cutting and Flatten are not part of this plan yet.

## New in v6.13
* **Colour palette moved** to sit just left of the PNG / Mat buttons. The space between the OpenCut DSA name and the palette is left empty for future additions.
* **Line thickness, no new button.** Select a line and two small square handles appear, one on each side of its middle. Drag one away from the line to make it thicker, toward the line to make it thinner (the line itself does not move; one Undo step per drag). A uniform scale of a line (Shift + corner handle, or the same value in W and H) now scales the thickness too; stretching only the length keeps the thickness.
* **Lines are easier to pick.** Clicking on a line now selects it (the old test was the whole bounding box, which for a flat line was a hairline and for a diagonal line was an empty rectangle).
* **Rotate images and text.** Select an image or a text object and a round handle appears above its box. Drag it to rotate (hold Shift for 15 degree steps; the angle is shown while dragging), double-click the handle to put it back to 0. After rotating, the image corner handles resize it in its own rotated frame (Shift keeps the proportions) and text keeps its corner font-size handle. Rotation works with undo, save, SVG export (images keep a rotate transform; text outlines are rotated), the cut job, Convert Text to Shapes, PNG export, Print and the Magic Wand. Rectangles, circles, stars, polygons, lines and paths are not rotated by this (they have no rotation field); that is not part of this build.

## New in v6.12
* **Created and tested on Linux Bazzite** in the **Brave** browser, as well as **Chrome** and **Firefox**.
* Cut dashboard: the cut button now says **Make Cut**.
* **New colours: magenta and grey.** Every green highlight is now magenta (selected tool backdrop, tabs, buttons, sliders, selection outlines, the wand tint, the swatch Solid tile). The OpenCut logo and name keep their gradient but are now magenta to silver. Selected tool icons are dark on the magenta backdrop so they stay readable. Green is kept only where it is a real colour: the colour dots, the mat presets and fonts. New shapes now start with a magenta fill (new text is still black).
* The support (moneybag) button and its pop-up are removed. A support button that points to something you own can be added later.
* **QR code generator fixed.** It was not a real QR code (it drew a placeholder pattern). It now makes a real QR code (the MIT-licensed qrcode-generator library, error correction M, UTF-8 text) with a proper quiet zone. The tests decode the generated codes and check they read back the exact text.
* **Shape Warp.** Select a rectangle, circle, polygon, star, line or path and use the new Shape Warp panel (above Layers): a Warp style dropdown (None, Arch, Inverted arch, Bulge, Wave, Slant, Squeeze) and an Amount slider (-100 to 100), like the text warp. The original shape is kept, so choosing None gives back the exact original; undo, move, resize, SVG export, print and the machine layer all work with a warped shape. Lines bend with Arch, Inverted arch, Bulge and Wave (Slant and Squeeze need a shape with height). One object at a time. Images and text are not changed by it (text has its own warp).
* **Header layout.** The Colors palette (same dots, same look) moved to the top, right of the logo and name. Undo / Redo and PNG / Mat are now compact stacked pairs. Nothing was removed.

## New in v6.11
* **Print sheet: show cut lines without printing them.** "Print cut lines" is now "Show cut lines around each sticker" plus a second tick box, "Print the cut lines on the paper". Untick the second one and the preview still shows the cut lines and their offset from the image (and Save cut-line SVG still works), but the printed page has no cut lines on it. The offset still moves the sticker the same way, so the printed art matches the SVG.
* After printing, keyboard focus returns to the app, so Ctrl+P works again straight away.

## New in v6.10
* **Print sheet** (Ctrl+P, right-click > Print..., or the Print... button in the Export window). Prints your design to any printer from the browser's own print dialog, at exact paper size (US Letter or A4, drawn at 300 dpi), so stickers come out at real size. Options: printer margin, Size %, shrink to fit, centre or top-left, selected objects only. Choose your printer and print at 100% (no "fit to page") in the browser's dialog.
* **Cut lines for stickers:** optional dashed pink cut line around each sticker (each object or group), with an offset (default 0.04 in) and "outline only" (holes filled). **Save cut-line SVG** writes the same cut lines at the same position on the same paper size (96 units = 1 inch), so you can cut that sheet in other cutting software or by hand.
* **What this is not:** it does not print Cricut sensor marks and it cannot cut. The Maker still cannot be driven from this app (see the top of this file). Print Then Cut as Design Space does it needs both halves; this is the print half plus matching cut lines.

## New in v6.9
* Fill now works on empty (blank) wand selections. Select the empty space around a pasted cut-out, or a blank PNG canvas or mat, with the wand and fill it (Bucket click inside the selection, a Colors swatch, a Swatch Library tile or the Fill button): the empty space has no object to recolour, so a new shape named "Filled empty area" is created behind your objects with the colour or swatch. Before, only the thin anti-aliased edge of the neighbouring picture was recoloured while the message still said it changed the fill, so nothing visible happened. Positive space (the object itself) still changes the object's own fill, with no extra shape.
* Fonts folder: fonts that load every time you open the app, even when you just double-click index.html. A web page cannot read a folder next to it, but it can load one script file, so the app writes that file for you: Fonts... > add your fonts (Add font folder..., for example C:\Windows\Fonts) > Save fonts to app folder... > move the downloaded fonts-bundle.js into the fonts folder next to index.html. After that those fonts load on every start in any browser, without relying on browser storage. Fonts from the folder are marked "fonts folder" in the Fonts window. Re-save and replace the file whenever you add more. Keep it under about 160 MB; hundreds of fonts make start-up slower, so add the ones you use.
* If your browser will not keep added fonts (Brave Shields, clear-on-exit, private mode), the Fonts window now says so and points you to the fonts folder, and asks the browser to keep them permanently.

## New in v6.8

* Wand copy: with a wand selection active (and the Wand tool, or nothing else selected), Ctrl+C / right-click Copy copies only the selected pixels, as a picture that is transparent outside the selection. Paste (Ctrl+V) it on any tab. It copies what you see (all visible objects flattened), at 2x resolution. With no wand selection, Copy works as before.
* Text resize keeps the font. Dragging the corner handle of a text object used to reset it to bold sans-serif (a bug inherited from v4); it now keeps family, bold and italic and rounds the size.
* Only real fonts are listed. The built-in entries (Sans-serif, Arial, Serif, Georgia, Monospace, Courier New, Cursive, Impact) had no font file behind them, which is why converting them said to pick a font. The Font dropdowns now list only fonts you loaded (Fonts...: system fonts, files or a folder); with none loaded they show "No fonts yet - click Fonts...". Text already in an old generic font keeps showing as "(current)".
* New text is black (unless you picked a Fill colour; the Fill picker's own default stays green for shapes). Black is hard to see on the dark mat, so use the Mat button to lighten the mat.

## New in v6.7

* Blank PNG canvas. Click PNG in the header, enter the width and height in inches, pick a resolution (dpi) or a preset (4x4, 6x4, 5x7, 8.5x11, 12x12) and Create. It opens in its own tab next to the mat (tabs appear at the top-left of the canvas); you can open several. The background is always transparent, shown as a checkerboard, and the boundary is an orange dashed frame plus an orange PNG CANVAS bar showing size in inches, exported pixel size and dpi, with Resize..., Export PNG and Back to mat.
* Copy and paste between tabs. Copy on any tab (mat or PNG canvas), click another tab, paste (same clipboard, groups are kept). Each tab keeps its own objects, zoom and undo history. All tools (wand, bucket, text, layers...) work on a PNG canvas.
* Export PNG on a PNG canvas gives exactly width x dpi by height x dpi pixels with a transparent background (canvas.png). The mat's own PNG export (design.png) is unchanged. PNG canvases are not auto-saved over your mat design and are not cut (cutting belongs to the mat); closing a tab with the x asks first if it has objects.

## New in v6.6

* Filling a wand selection now changes the object itself, not a layer on top. Select the "T" of converted "TEXT" with the Wand, then fill it (Bucket click inside the selection, a Colors swatch, a Swatch Library tile, or the Fill button): the T is split off as its own object (<name> (part)) with the new colour/pattern and the rest of the text is untouched. If the selection covers a whole object, that object's fill is simply changed. On an image, the selected pixels are recoloured. One Undo step. A partly selected plain shape (e.g. part of a rectangle) is not split; you get a message instead.
* Fill in new layer button (wand bar and Wand Options): the old behaviour, a new filled shape placed on top.
* Convert: one object per letter button under the text properties, next to "Convert text to shapes": every letter becomes its own object, kept in one group. (The dot of an i or j is its own piece.)
* Layers panel (bottom-left of the canvas, collapsible): every object, top of the stack first, with show/hide, lock, colour chip, rename (double-click), select (Shift+click adds), move up/down and delete. The right-hand Layers list is unchanged.
* Easier deselect: a Deselect button on the wand bar, Esc in any tool, Ctrl+Shift+A, clicking empty canvas with the Select tool, and "Deselect wand selection" in the right-click menu.

## New in v6.5

* Painting a wand selection. With a selection active, the Bucket (click inside the selection), a Colors palette swatch, the Fill button on the canvas bar / in Wand Options, or a Swatch Library tile all paint only the selected region: they add a new filled shape on top (the original image/text is untouched, and the new shape is cuttable and undoable). With no selection everything works as before (whole shape / whole object).
* The selection now persists when you switch to Bucket, Select or Hand, and is dropped by Text and the drawing tools (rectangle, circle, polygon, star, line). Esc clears it.
* Selection mode buttons New / Add / Subtract / Intersect are on a bar at the top of the canvas (visible while the Wand is active or a selection exists) and in the Wand Options panel, as well as the Shift+click (add) and Ctrl+click (subtract) shortcuts.
* Fonts: new Add font folder... button (pick e.g. C:\Windows\Fonts), clearer messages when your browser cannot list installed fonts (see Limitations for why).
* New colour theme: a lighter slate workspace, brighter toolbar icons, softer mat shadow; the right-hand Tool Options panel is unchanged.

## New in v6.4

* Magic Wand rewritten to select individual parts of anything you can see (see the Magic Wand entry below), instead of whole objects.
* Choose folder now works in every browser (it was greyed out in Brave, which hides the special folder API; it now uses the standard folder picker).

## New in v6.3

* Renamed OpenCut DSA ("DSA" = design space alternative) with a new vector logo and favicon. The name deliberately avoids the Cricut trademark; this project is independent and is not affiliated with or endorsed by Cricut, Inc. Mentions of "Cricut Maker 3" in the docs are factual compatibility statements.
* Removed the Cricket Splat game and the Webcam capture button (nothing else depended on them).
* Swatches load from inside the app (Add images / Choose folder / drag-and-drop, remembered), no commands needed.
* Magic Wand: Select subject button: for a sticker or clip-art on a plain or transparent background, one click selects everything except the background; then Make cut path.

## New in v6

* SVG export (Export button or Ctrl+Shift+E; Ctrl+E is still a quick PNG). Real vector output, 96 units = 1 inch, size in in / mm / px, optional crop-to-design and selected-objects-only. Right-click also offers "Export SVG...". Rectangles, ellipses, stars, polygons, lines, text and converted shapes are exported; raster images are embedded as images.
* Fonts... (Text tool options): Load system fonts (Chromium's Local Font Access API; the browser asks permission) and Add font file(s) (.ttf / .otf / .woff, remembered in this browser). WOFF2 and .ttc are rejected with a message.
* Text becomes cut paths: the export dialog's "Convert text to paths" outlines text with the font file; Convert Text to Shapes turns selected text into an editable compound path object you can move and resize. Curved/warped text effects are outlined as drawn. Needs the actual font file: system fonts are read from the installed font, uploaded fonts from the file.
* Machine tab "Export Cut Paths (SVG, mm)" now includes text outlines too.
* exportSVG() is now asynchronous.
* Swatch library + Bucket tool (B). In the Swatch Library panel (right side) click + Add images... and pick any number of image files (png, jpg, gif, webp, svg), or Choose folder... to load a whole folder and its sub-folders (works in Brave, Chrome, Edge and Firefox), or just drag image files onto the panel. They appear immediately and are remembered in this browser (IndexedDB), so there is nothing to run. Pick a swatch, press B, click inside a shape (rectangle, ellipse, star, polygon, text, converted-text shapes, wand outlines). Tile size sets the tile width in inches and also resizes the tiles of the selected filled shapes. Choose Solid to fill with the Fill colour instead; Remove deletes a swatch you added. Fills are saved in projects, survive undo/copy, show in PNG export and are written to SVG as embedded <pattern> fills. (Optional, advanced: a swatches/ folder next to index.html plus python3 tools/make-swatches.py or node tools/make-swatches.js bakes a permanent built-in library; the app does not need it.)
* Magic Wand (W), like Photoshop's with "Sample All Layers". It looks at what you see (every visible object flattened), so it works the same on images, text, shapes and converted text, and it picks individual parts: click one letter, the inside of an "O", one piece of a picture. Click selects the touching pixels of similar colour (Tolerance 0-255, default 32; raise it to include more); marching ants outline the selection. Options: Contiguous on/off, Point/3x3/5x5 sample, New / Add / Subtract / Intersect (or Shift+click = add, Ctrl+click = subtract; Alt+click still pans). Make cut path (or Enter) traces the selection into an editable cut outline (holes kept, optional edge smoothing). Invert flips the selection (click the background, invert, get everything that is drawn). Select subject (selected sticker/clip-art on a plain or transparent background) and Whole object (the selected object's silhouette) are one-click shortcuts. "Only the object under the click" ignores overlapping objects; "Select whole objects instead of regions" gives the old whole-object/same-fill selection. Clicking an empty part of the mat selects the empty background region (as Photoshop does on a transparent layer); press Esc or Clear to drop it.
* Mat colour (header "Mat" button): presets (dark, charcoal, light gray, white, Cricut green/blue, cream), a custom colour and Reset, so black objects are visible. The grid switches to dark lines on light mats. It is a display setting only: it is remembered in this browser, is not saved in project files and never appears in SVG cut files; PNG export uses it as the background.
* Undo / Redo buttons in the header (v4 only had Ctrl+Z / Ctrl+Y, with no visible control). They grey out when there is nothing to undo or redo. Ctrl+Shift+Z also redoes. Undo keeps up to 80 steps.
* If Load system fonts is unavailable in a browser, use Add font file(s); fonts on Bazzite are usually in ~/.local/share/fonts or /usr/share/fonts.

## What changed from v4 (summary; full list in docs/CHANGES.md)

| Area | v4 problem (verified in Chromium) | v5 |
|---|---|---|
| Drawing/dragging | resizingText was never declared, so every mouse move/release threw a ReferenceError; shapes could not be drawn or dragged | Declared |
| Dragging shapes | Only x/y changed; ellipse/star/polygon/line draw from cx/cy/x1..y2, so the hit-box moved but the drawing stayed | One translateObj() moves every coordinate field |
| Undo of a drag | Undo snapshot was taken after the move, so undo did nothing | Snapshot taken at drag start, one undo step per drag, none for plain clicks |
| Images | <img> serialised to {} by undo/save/autosave, so drawImage threw afterwards | Images stored by src, rehydrated on undo/redo/load/paste |
| Context menu | "Copy" passed a string, not a function | Fixed |
| Selection | Marquee selected only the first object | Multi-select, Shift-click, marquee, Group / Ungroup (Ctrl+G / Ctrl+Shift+G), group move/resize/copy/delete |
| Resizing | Only text had a handle | Corner handles for every shape and any selection; numeric X/Y/W/H panel now works |
| Machine tab | Stub button, no code | Connect (USB / serial, read-only), Simulator, stage report, diagnostics, cut-path SVG export |

## Machine tab

* Connect USB Device (WebUSB) and Select Serial Port (Web Serial) open the browser's own chooser. Both are read-only.
* Use SIMULATED Machine runs jobs against a virtual device: progress, cancel, and injectable faults.
* Export Cut Paths (SVG, mm) writes the design's cut lines in millimetres, so you can cut with any other tool that is known to work with your machine.
* Copy Diagnostics copies the device IDs and browser info. Send these with any compatibility report.
* The Stage panel shows which of the 8 connectivity stages are real, simulated, or not implemented.
* Text is exported as outlines when the font file is available; raster images are skipped with a warning.

## Linux access (developed and tested on Bazzite in Brave, Chrome and Firefox; no real Cricut)

* Use a Chromium-based browser. WebUSB works in Chrome/Chromium/Brave. Web Serial is off by default in Brave: enable brave://flags/#brave-web-serial-api. Firefox supports neither API.
* Without a udev rule the browser usually gets "permission denied". After you have the vendor/product ID (lsusb, or Copy Diagnostics), generate a rule that grants your logged-in desktop user access without root or group changes: ./tools/make-udev-rule.sh 0xVVVV 0xPPPP prints the rule. To install it: sudo tee /etc/udev/rules.d/70-cricut.rules, then sudo udevadm control --reload && sudo udevadm trigger. It is reversible by deleting that file. On Bazzite /etc is writable and survives updates.
* If the kernel has bound a driver to the device (for example cdc_acm creating /dev/ttyACM0), WebUSB may be unable to open it; use Web Serial instead. This is a hypothesis to verify with lsusb -v and dmesg.
* Flatpak browsers sandbox device access. A native or layered install is the simplest first test.

## Tests

```
npm install                       # installs Playwright (dev only)
npx playwright install chromium   # or set CHROMIUM=/path/to/chrome
npm test                          # 191 tests: unit 22 + 17 + 12, real-browser 20 + 20 + 2 + 4 + 22 + 7 + 8 + 5 + 4 + 3 + 3 + 5 + 7 + 6 + 6 + 6 + 6 + 6
# font tests need DejaVu fonts or FONT_TTF / FONT_BOLD_TTF=/path/to.ttf
npm run build                     # rebuilds index.html from src/
```

Everything involving a device uses mocks or the simulator. See docs/TEST_REPORT.md for exactly what was and was not run.

## Layout

```
index.html            built single-file app (open this)
original/             your untouched v4 file
src/png-canvas.js     PNG canvas tabs (v6.7)
src/layers-panel.js   floating Layers panel (v6.6)
src/app.html          v4 with minimal patches (tools/patch_core.py derives it from original/)
src/core-engine.js    selection, grouping, transforms, drag/resize, path objects
src/textpaths.js      glyph outlines -> polylines, curve/warp placement
src/svgexport.js      SVG builder
src/fonts.js          system fonts, font upload, text-to-shapes
src/export-ui.js      Export dialog
src/undo-ui.js        Undo / Redo header buttons
src/mat-ui.js         Mat colour picker
src/shape-warp.js     Shape Warp panel (v6.12)
src/header-layout.js  header: palette beside PNG/Mat, stacked Undo/Redo and PNG/Mat (v6.12/v6.13)
src/transform-handles.js  line thickness handles, rotation handle and Rot field (v6.13/v6.14)
src/trace.js          Image Trace (v6.17)
src/repeat.js         Repeat panel (v6.17)
src/autoarrange.js    Auto-arrange (in the Arrange panel, v6.17)
src/size-units.js     units and Keep proportions for the Transform fields (v6.17)
src/text-on-path.js   Text on Path panel (v6.17)
src/autosave.js       Auto-save to IndexedDB with failure messages (v6.19)
src/guides.js         ruler guides and smart snapping (v6.16)
src/projects.js       project library (IndexedDB) and project file format (v6.16)
src/a11y.js           arrow-key nudge, accessibility options and labels (v6.16)
src/pen.js            Pen tool and node editing (v6.15)
src/arrange.js        Arrange panel: align to each other, space evenly (v6.15)
src/boolops.js        Combine panel: Weld, Subtract, Intersect, Slice, Offset, Line to Outline (v6.14)
src/theme.css         colour theme overrides (maroon + grey)
src/maskops.js        wand algorithms (flood fill, outline tracing)
src/swatches.js       swatch library panel + Bucket tool
src/wand.js           Magic Wand tool
swatches/             optional built-in library (see Swatch section)
fonts/                put fonts-bundle.js here (made by Fonts... > Save fonts to app folder)
src/vendor/           opentype.js 1.3.4, qrcode-generator 1.4.4 (both MIT) and clipper-lib 6.4.2 (Boost licence), all inlined
src/machine.js        hardware layer: job preparation, simulator, read-only USB/serial probes
src/machine-ui.js     Cut tab + Console wiring
tools/                make-swatches.py/.js, build.js, patch_core.py, serve.sh, make-udev-rule.sh
tests/                unit + browser tests, screenshot helper, original-baseline probe
docs/                 RESEARCH, CHANGES, TEST_REPORT, LIMITATIONS, screenshots
```

## Troubleshooting

* "WebUSB is not available": use Chromium/Brave over localhost or file://.
* "Permission denied": install the udev rule (above), replug the device.
* "Device could not be opened (busy)": close Design Space or anything else using the device.
* Chooser shows nothing: the device is not enumerated; check the cable and lsusb.
* Cut button says protocol unknown: expected for real hardware; see the box at the top.
