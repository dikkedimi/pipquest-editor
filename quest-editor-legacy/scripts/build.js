// Builds www/: the editor page (../quest-editor/index.html) for old browsers such as Safari 12 on iOS 12.
// The inline script is lowered with esbuild (optional chaining, ??, etc.), a few missing APIs are polyfilled,
// and CSS the old engines do not know is rewritten. Phone sync is not available here (a browser cannot call the
// phone without CORS); editing, the map and opening/saving files work.

const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");

const REPO = path.resolve(__dirname, "..", "..");
const APP = path.resolve(__dirname, "..");
const WWW = path.join(APP, "www");
const SOURCE = path.join(REPO, "quest-editor");
const FONT = path.join(REPO, "quest-editor-app", "assets", "Monofonto.ttf");
const TARGET = "safari12";

// Polyfills, loaded before the page script.
const POLYFILLS = `
if (typeof AbortSignal !== "undefined" && !AbortSignal.timeout) {
  AbortSignal.timeout = function (ms) { var c = new AbortController(); setTimeout(function () { c.abort(); }, ms); return c.signal; };
}
if (typeof window.PointerEvent === "undefined") {   // no pointer events before iOS 13: splitters fall back to touch
  Element.prototype.setPointerCapture = Element.prototype.setPointerCapture || function () {};
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture || function () {};
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture || function () { return false; };
}
if (typeof Blob !== "undefined" && !Blob.prototype.text) {   // Safari 14+: Load file and Import read files with it
  Blob.prototype.text = function () { var b = this; return new Promise(function (ok, fail) {
    var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { fail(r.error); }; r.readAsText(b); }); };
}
window.L_DISABLE_3D = true;   // read by Leaflet at load: plain positioning, so old WebKit draws the tile filter
window.PDLEGACY = true;
window.__errs = [];   // startup errors, readable from Web Inspector
window.addEventListener("error", function (e) { window.__errs.push(String(e.message) + " @" + e.lineno + ":" + e.colno); });
window.addEventListener("unhandledrejection", function (e) { window.__errs.push("rejection: " + String(e.reason && (e.reason.stack || e.reason))); });
`;

let html = fs.readFileSync(path.join(SOURCE, "index.html"), "utf8");

// CSS: inset: 0 -> top/right/bottom/left (Safari 14.1+); :has() rules are dropped by old engines anyway.
html = html.replace(/inset:\s*0;/g, "top: 0; right: 0; bottom: 0; left: 0;");
// Flex gap is Safari 14.1+: give the main flex rows a margin fallback.
html = html.replace("</style>", `  /* legacy build: flex gap fallback */
  #topbar > *, #side .group > *, #side .bar > *, #mapBar > *, #formBar > *, #phoneTop .connRow > * { margin: 2px 3px; }
  /* old flexbox: column children must not shrink below their content (rows overlapped) */
  #side > *, #formCol > *, #right > * { flex-shrink: 0; }
  #mapBar #search { overflow: hidden; } #mapBar #search input { min-width: 0; width: 100%; }
  /* native iOS 12 dropdown look off; the map tint per tile (old WebKit ignores a filter on the 3D tile pane) */
  body.pipboy select { -webkit-appearance: none; appearance: none; padding-right: 6px; }
  body.pipboy .leaflet-tile-pane { filter: none; }
  /* green map: the desktop tint (a multiply layer) comes out as an opaque block on iOS 12, so the green is the tile
     filter instead, as amber and blue already are. No tint layer. Tune the numbers on the device. */
  :root { --tile-filter: sepia(1) hue-rotate(110deg) saturate(2.2) brightness(0.5) contrast(1.2); --tile-tint: transparent; }
  /* header: the title sits above the phone box at the top left, the status line at the right, so the bar is shorter
     and the controls keep the middle. The phone box keeps the left strip (padding-left) the bar reserves for it. */
  body.pipboy #topbar { padding-left: 8px; padding-right: 8px; min-height: 100px; }   /* tall enough for the phone box and the theme box */
  body.pipboy #topbar .fileBox { display: flex; flex-direction: column; align-items: center; padding: 0; margin-top: 0; }
  body.pipboy #topbar #titleBlock { padding: 0; }
  body.pipboy #topbar .projBox { position: relative; display: block; }
  body.pipboy #topbar .projLabel { position: absolute; bottom: 100%; left: 0; right: 0; text-align: center; white-space: nowrap; }
  body.pipboy #topbar .fileRow { padding: 14px 14px 0; border-left: 2px solid var(--fg); border-right: 2px solid var(--fg); }   /* the lines frame the file manager: its buttons and project name */
  body.pipboy #topbar .fileRow { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; }
  body.pipboy #topbar .fileRow .saveDivider { border-right: 0; padding-right: 0; align-self: center; }
  body.pipboy #topbar #titleBlock { order: 0; position: static; flex: none; width: auto; padding: 0; align-items: center; }
  body.pipboy #topbar #pbTitle { width: auto; text-align: center; border-right: 0; padding: 0; }
  body.pipboy #topbar #pbTitle .pbVersion { display: inline; margin-left: 8px; vertical-align: baseline; }   /* version after the title, on the same line */
  body.pipboy #topbar #pbCounts { text-align: center; }
  body.pipboy #topbar .dividerBefore { border-left: 2px solid var(--fg); padding-left: 14px; }   /* the line before Load file */
  body.pipboy #topbar #phoneTop { top: -8px; left: 8px; }   /* the termlink box at the very top, its legend on the border */   /* the termlink at the top, like the file box */
  body.pipboy #topbar .themeGroup { position: absolute; right: 8px; top: 68px; }   /* theme under the player block, out of the centred row */

  body.pipboy #topbar #coffee { display: block; text-align: center; margin-top: 0; font-size: 11px; }   /* inside the termlink box, under CONNECT */
  /* FIND and the coordinates: black fill, readable on the map; the search box, its buttons and the GPS button share one height */
  body.pipboy #search button, body.pipboy #search button:hover { background: #000; color: var(--fg); height: 32px; }
  body.pipboy #search input { height: 32px; box-sizing: border-box; }
  body.pipboy #mapBar .viewGroup { display: flex; align-items: center; gap: 6px; margin-left: auto; margin-right: auto; }   /* VIEW: centred between the map style and Hide map */
  body.pipboy #mapBar #toggleMap { margin-left: 0 !important; }
  body.pipboy #map .leaflet-top.leaflet-right { top: 8px; right: 8px; }
  body.pipboy #map .leaflet-top.leaflet-right .leaflet-control { margin-top: 0; margin-right: 0; }   /* Leaflet's own 10px margin is removed: the button is level with the search box */   /* the GPS button on the same line as the search box */
  body.pipboy #topbar { row-gap: 0; align-items: flex-start; padding-top: 0; }   /* boxes start at the top, none is centred down by a taller neighbour */
  body.pipboy #topbar > .fileBox { margin-top: 0; }
  body.pipboy #topbar #status { position: absolute; top: 70px; left: 50%; transform: translateX(-50%); height: 30px; line-height: 30px; margin: 0; flex: none; text-align: center; font-size: 14px; white-space: nowrap; }   /* same height as the theme box; never changes the bar height */
  body.pipboy #map #search { position: absolute; top: 8px; left: 64px; width: 360px; z-index: 1000; border: 0; padding: 0; background: transparent; }   /* the search, FIND and the coordinates overlaid on the map */
  /* iOS zooms the whole page in when a field is tapped and its text is under 16px: fields stay at 16px */
  input, select, textarea { font-size: 16px !important; }
  /* no double-tap zoom on the app's controls */
  html, body, button, a, input, select, textarea { touch-action: manipulation; }
</style>`);

// The page is an app, not a web page: no pinch or double-tap zoom (iOS 12 WKWebView honours this).
const viewport = 'content="width=device-width, initial-scale=1, viewport-fit=cover"';
if (!html.includes(viewport)) throw new Error("viewport meta not found");
html = html.replace(viewport, 'content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"');


// Served from a computer, not from the phone: never show the phone gate (there is no phone API here).
const gate = 'const SERVED_BY_PHONE = location.protocol.startsWith("http") && !PHONE_APP;';
if (!html.includes(gate)) throw new Error("SERVED_BY_PHONE line not found");
html = html.replace(gate, "const SERVED_BY_PHONE = false;   // legacy build: served by a computer, no phone API");

// iOS 12 Safari has no download attribute: open the export in a new tab (Share > Save to Files from there).
const dl = "  a.download = name;";
if (!html.includes(dl)) throw new Error("saveFile download line not found");
html = html.replace(dl, dl + '\n  if (!("download" in a)) a.target = "_blank";   // legacy build: old Safari opens it in a tab');

// Inline scripts: lower each one (external <script src> ones, i.e. Leaflet, are already ES5).
let count = 0;
html = html.replace(/<script>([\s\S]*?)<\/script>/g, (m, code) => {
  count++;
  const out = esbuild.transformSync(code, { loader: "js", target: TARGET, legalComments: "none" }).code;
  return "<script>" + out + "</script>";
});
if (!count) throw new Error("no inline script found in index.html");
html = html.replace("<head>", "<head>\n<script>" + esbuild.transformSync(POLYFILLS, { target: TARGET }).code + "</script>");

// The Pip-Boy look (themes, font) is switched on by the phone link; here there is none, so switch it on at load.
html = html.replace("</body>", '<script>document.body.classList.add("pipboy"); document.getElementById("pbTitle").hidden = false; var fbFirst = document.getElementById("openProject").parentNode, fbLast = document.getElementById("saveProject").parentNode; var fileBox = document.createElement("div"), fileRow = document.createElement("div"); fileBox.className = "fileBox"; fileRow.className = "fileRow"; fbFirst.parentNode.insertBefore(fileBox, fbFirst); fileBox.appendChild(document.getElementById("titleBlock")); fileBox.appendChild(fileRow); for (var n = fbFirst, moved = []; n; n = n.nextElementSibling) { moved.push(n); if (n === fbLast) break; } moved.forEach(function (e) { fileRow.appendChild(e); }); document.getElementById("themeSel").parentNode.classList.add("themeGroup"); document.getElementById("phoneTop").appendChild(document.getElementById("coffee")); var viewLabel = document.createElement("span"); viewLabel.className = "muted"; viewLabel.textContent = "VIEW:"; var viewGroup = document.createElement("div"); viewGroup.className = "viewGroup"; var viewSelect = document.getElementById("mapView"); document.getElementById("mapBar").insertBefore(viewGroup, viewSelect); viewGroup.appendChild(viewLabel); viewGroup.appendChild(viewSelect); document.getElementById("map").appendChild(document.getElementById("search"));</script>\n</body>');
// Safari 12 ignores var() inside filter: write the theme's tile filter out as a plain rule, again on every theme change.
html = html.replace("</body>", `<script>(function () {
  var st = document.createElement("style"); document.head.appendChild(st);
  function apply() {
    var f = getComputedStyle(document.body).getPropertyValue("--tile-filter").trim();
    st.textContent = f ? "body.pipboy .leaflet-tile { -webkit-filter: " + f + "; filter: " + f + "; }" : "";
  }
  apply(); new MutationObserver(apply).observe(document.body, { attributes: true, attributeFilter: ["class"] });
})();</script>
</body>`);

fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(path.join(WWW, "fonts"), { recursive: true });
fs.writeFileSync(path.join(WWW, "index.html"), html);
fs.cpSync(path.join(SOURCE, "vendor"), path.join(WWW, "vendor"), { recursive: true });
fs.copyFileSync(FONT, path.join(WWW, "fonts", "Monofonto.ttf"));
console.log("Built " + path.relative(REPO, WWW) + " for " + TARGET + " (" + count + " script block(s) lowered)");
