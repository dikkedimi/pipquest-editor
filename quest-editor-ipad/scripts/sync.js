// Copies the editor page from the one source (quest-editor/) into www/, with the app's font, and bundles the
// native bridge (src/bridge.js) into www/bridge.js, loaded in <head> so window.pdApp exists before the page runs.
// Run by `npm run sync` (which then runs `cap sync ios`). www/ is generated and gitignored.

const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");

const REPO = path.resolve(__dirname, "..", "..");
const APP = path.resolve(__dirname, "..");
const WWW = path.join(APP, "www");
const SOURCE = path.join(REPO, "quest-editor");
const FONT = path.join(REPO, "quest-editor-app", "assets", "Monofonto.ttf");

fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(path.join(WWW, "fonts"), { recursive: true });
const html = fs.readFileSync(path.join(SOURCE, "index.html"), "utf8");
if (!html.includes("<head>")) throw new Error("index.html has no <head> to load the bridge from");
// PDIPAD_SMOKE_PHONE=http://host:port also injects src/smoke.js (see there). Never set it for a release build.
const smoke = process.env.PDIPAD_SMOKE_PHONE;
const head = "<head>\n<script src=\"bridge.js\"></script>" +
  (smoke ? "\n<script>window.PDIPAD_SMOKE_PHONE = " + JSON.stringify(smoke) + ";</script>\n<script src=\"smoke.js\"></script>" : "");
// The page is an app here: no pinch or double-tap zoom of the whole page (the map still zooms).
const viewport = 'content="width=device-width, initial-scale=1, viewport-fit=cover"';
if (!html.includes(viewport)) throw new Error("viewport meta not found in index.html");
const appHtml = html.replace(viewport, 'content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"');
fs.writeFileSync(path.join(WWW, "index.html"), appHtml.replace("<head>", head));
if (smoke) fs.copyFileSync(path.join(APP, "src", "smoke.js"), path.join(WWW, "smoke.js"));
fs.cpSync(path.join(SOURCE, "vendor"), path.join(WWW, "vendor"), { recursive: true });
fs.copyFileSync(FONT, path.join(WWW, "fonts", "Monofonto.ttf"));
esbuild.buildSync({
  entryPoints: [path.join(APP, "src", "bridge.js")],
  bundle: true, format: "iife", target: "safari16", outfile: path.join(WWW, "bridge.js"), logLevel: "warning"
});
console.log("Synced editor page and bridge to " + path.relative(REPO, WWW));
