# Plaque template

`example.svg` is the default plaque the editor's "Make plaque" uses. The editor embeds an identical copy
(`PLAQUE_EXAMPLE_SVG` in `quest-editor/index.html`): keep the two the same.

- Tag outline 22.08 x 52.07 mm (the view is 0.05 mm larger all round so the line is not cut off).
- Required: the QR code (group `id="qr"`, movable and scalable) and one `<text>` with `####CODE####`.
- "PIPQUEST EXPLORER" is Oswald, drawn as outlines. Codes (letters A-Z, digits and - . , : ! ? ' / & +, shown in capitals) are drawn as outlines of Barlow Semi Condensed
  SemiBold (a free stand-in for DIN Alternate), from the glyph table `PLAQUE_DIGITS` in the editor (made by `scripts/gen-plaque-glyphs.js`).
- Both fonts are under the SIL Open Font License 1.1: see `OFL-Oswald.txt` and `OFL-BarlowSemiCondensed.txt`.
