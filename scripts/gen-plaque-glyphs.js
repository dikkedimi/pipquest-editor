// Dev tool, not part of the editor: outlines the characters a plaque can carry (PLAQUE_DIGITS in quest-editor/index.html).
// Usage: node scripts/gen-plaque-glyphs.js <path to opentype.js module> <BarlowSemiCondensed-SemiBold.ttf>
// Prints the JS line `const PLAQUE_DIGITS = {...};` (unit em, y down, baseline 0; each entry is [advance, path]).
// opentype.js is only needed to run this; the editor ships the result, no dependency.
const opentype = require(require("path").resolve(process.argv[2]));
const fs = require("fs"), buf = fs.readFileSync(process.argv[3]);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ -.,:!?'/&+";
const f = (n) => n.toFixed(4);
const out = {};
for (const ch of chars) {
  const glyph = font.charToGlyph(ch);
  if (!glyph || glyph.index === 0) { console.error("missing " + ch); process.exit(1); }
  const path = glyph.getPath(0, 0, 1);   // font size 1 = unit em
  const d = path.commands.map((c) => c.type + ({ M: [c.x, c.y], L: [c.x, c.y], Q: [c.x1, c.y1, c.x, c.y], C: [c.x1, c.y1, c.x2, c.y2, c.x, c.y], Z: [] }[c.type] || []).map(f).join(" ")).join("");
  out[ch] = [Number((glyph.advanceWidth / font.unitsPerEm).toFixed(4)), d];
}
console.log("const PLAQUE_DIGITS = " + JSON.stringify(out) + ";");
