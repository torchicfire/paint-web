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
- Keep zoom option and layers (waiting for device test).
## Broken or limited
- Saved PNGs are flat. Layers survive only in the recovery copy.
- Blend modes missing: Reflect, Glow, Negation, Xor.
- Stylus pressure does not change on the test stylus. Low priority.
- Pictures over 16 million pixels are made smaller when opened.
- Save makes a new PNG copy; it does not overwrite the original.
- Undo history is lost when the app closes.
## Next
- Stage 5: add missing features one at a time, starting with layers.
- Stage 6: plugins.
## Rules
- No analytics, ads or uploads. Never add pictures or plugin files to this repository.
- File access stays in files.js. Based on Univers4craft/paint.software (MIT).
