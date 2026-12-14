// Copies the editor page from the one source (tools/quest-editor) into www/, next to the app's font.
// Run by `npm start`, `npm run smoke` and the build scripts. www/ is generated and gitignored.

const fs = require("fs");
const path = require("path");

const REPO = path.resolve(__dirname, "..", "..");
const APP = path.resolve(__dirname, "..");
const WWW = path.join(APP, "www");
const SOURCE = path.join(REPO, "quest-editor");
const FONT = path.join(APP, "assets", "Monofonto.ttf");

fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(path.join(WWW, "fonts"), { recursive: true });
fs.copyFileSync(path.join(SOURCE, "index.html"), path.join(WWW, "index.html"));
fs.cpSync(path.join(SOURCE, "vendor"), path.join(WWW, "vendor"), { recursive: true });
fs.copyFileSync(FONT, path.join(WWW, "fonts", "Monofonto.ttf"));
console.log("Synced editor page to " + path.relative(REPO, WWW));
