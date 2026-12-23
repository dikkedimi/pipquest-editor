// Copies assets/plaque/example.svg into the editor as PLAQUE_EXAMPLE_SVG (the default plaque template).
// Run after editing the example: node scripts/embed-plaque.js
const fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const svg = fs.readFileSync(path.join(root, "assets/plaque/example.svg"), "utf8");
if (/[`\\]|\$\{/.test(svg)) throw new Error("example.svg has a backtick, backslash or ${ in it: remove it");
const file = path.join(root, "quest-editor/index.html");
const html = fs.readFileSync(file, "utf8");
const a = html.indexOf("const PLAQUE_EXAMPLE_SVG = `"), b = html.indexOf("`;\n", a);
if (a < 0 || b < 0) throw new Error("PLAQUE_EXAMPLE_SVG not found in quest-editor/index.html");
fs.writeFileSync(file, html.slice(0, a) + "const PLAQUE_EXAMPLE_SVG = `" + svg + html.slice(b));
console.log("Embedded assets/plaque/example.svg (" + svg.length + " bytes) in quest-editor/index.html");
