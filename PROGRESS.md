# Progress (public file: no personal details here)
## Done
- Stage 1: chose a web app.
- Stage 2: confirmed on device (opens, offline, input, palm rejection).
- Stage 3 (confirmed on device): new, open, draw, undo/redo, save as PNG,
  recovery copy kept on the device, keyboard shortcuts.
- Stage 4 (confirmed on device): pinch zoom, two-finger pan, zoom buttons,
  trackpad and keyboard zoom/pan, grouped toolbar, double-tap zoom fix.
- Fix (waiting for device test): zoom when double-tapping a dimmed Undo/Redo.
- Fix (confirmed on device): view too zoomed in after rotating or returning.
- Stage 5: feature checklist written (FEATURES.md).
- Keep zoom option and layers (confirmed on device).
- Update 2 (waiting for device test): Duplicate label, drag to reorder layers,
  resizable and collapsible panel, rename in place, page scroll fix, new icon.
- Tool picker, eraser, 1-pixel pencil (confirmed on device).
- Long-press layer drag, smoother panel resize, smaller arrow, clearer thumbnails,
  paint bucket, color picker, color window (confirmed on device).
- Picker "Then" option, centre panel handle, selections and move (confirmed on device).
- Tab icon, quicker long press, slimmer handle, "After click" button, Edit window:
  copy/cut/paste, crop, rotate, flip, resize, canvas size (confirmed on device).
- Split buttons, floating paste (resize, rotate, move), paste dialog, movable Edit
  window, units, layer-only rotate/flip, Layers title (confirmed on device).
- Paste stays selected until a gray-area tap, fixed tool options row, Edit window
  bottom right with Merge / Pop out, step switch, no-bounce scroll (confirmed on device).
- History list, Select All with handles, merge icon and divider, gliding scroll,
  step and unit drop-downs, picker option position (confirmed on device).
- Movable selections with moving border (setting), History window, window fixes,
  layer list scroll, double-tap rename, native Edit scrolling (changes requested).
- Edit merged by default, locked steps add equally, bigger cog, settings drop down with
  help, deselect on gray space only (setting for canvas), window order (changes requested).
- 70 ms long press, size box cursor and alignment, unit drop down, setting markers,
  American spelling, bigger sliders, Colors window (changes requested).
- Movable and reorderable windows, layer swipe fix, restore defaults, keyboard fixes,
  one-line Colors window (changes requested).
- v19: window long press 300 ms (layers stay 70 ms), shorter Colors window,
  taps blocked while the keyboard is open (changes requested).
- v20: swipe over window titles, 200 ms window long press, frozen button safeguards,
  compact Colors window, toolbar help, app named paint-web (changes requested).
- v21: light Paint.NET-style theme with dark option, own icons with name bubbles,
  Finger draws and Keep zoom moved to Settings (changes requested).
- v22: new layer button order, Layer Properties, long-press names, button style
  setting, finger and Pencil both draw, undo/redo in History (changes requested).
- v23: redrawn icons, Colors window merged by default and taller when floating
  (changes requested).
- v24: centered wrench, new rename icon, dark mode layer icons inverted, uneven flip
  triangles, Blend tap to cycle and drop down (changes requested).
- v25: blue save icon, clear icon restored, smaller History undo/redo, long centered
  rename button, smaller Settings text, medium blue duplicate in dark (changes requested).
- v26: new icon files everywhere, full-width rename, bolder left-aligned History
  undo/redo, Buttons setting cycles, settings cog top right (changes requested).
- v27: plain icon file names; line, shapes, text, gradient, clone stamp, recolor
  (waiting for device test).
## Broken
- Line has no curve handles yet. Shapes and text cannot be edited after placing.
- Sometimes a button does not respond for a while (cause not confirmed).
- No add/subtract selection yet. Pixels moved off the page are cut off. or limited
- Saved PNGs are flat. Layers survive only in the recovery copy.
- Blend modes missing: Reflect, Glow, Negation, Xor.
- Stylus pressure does not change on the test stylus. Low priority.
- Pictures over 16 million pixels are made smaller when opened.
- Save makes a new PNG copy; it does not overwrite the original.
- Undo history is lost when the app closes.
## Next
- At the very end: fit other devices, starting with iPhone 15 Pro Max (window and text
  sizes, more compact layout).
- Later (requested): several pictures open at once in tabs, like Paint.NET.
- Stage 5: add missing features one at a time, starting with layers.
- Stage 6: plugins.
## Rules
- No analytics, ads or uploads. Never add pictures or plugin files to this repository.
- File access stays in files.js. Based on Univers4craft/paint.software (MIT).
