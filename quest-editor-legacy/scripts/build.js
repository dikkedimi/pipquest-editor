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
if (typeof window.PointerEvent === "undefined") {   // no pointer events before iOS 13 (Safari 12 has touch events only)
  // A touch on a drag handle (a quest's grip, the splitters) becomes pointerdown / pointermove / pointerup on the
  // element the touch began on; that element keeps "capture" until the finger lifts. Other touches are left alone.
  var pdTouchTarget = null;
  var PD_DRAG = ".grip, #splitter, #sideSplitter, #mapSplitter";
  Element.prototype.setPointerCapture = function () {};
  Element.prototype.releasePointerCapture = function () {};
  Element.prototype.hasPointerCapture = function () { return this === pdTouchTarget; };
  function pdSend(type, touch, el) {
    var ev = document.createEvent("Event");
    ev.initEvent(type, true, true);
    ev.pointerId = 1; ev.pointerType = "touch"; ev.isPrimary = true; ev.button = 0;
    ev.buttons = type === "pointerup" ? 0 : 1;
    ev.clientX = touch.clientX; ev.clientY = touch.clientY;
    el.dispatchEvent(ev);
  }
  document.addEventListener("touchstart", function (e) {
    if (e.touches.length !== 1 || !e.target.closest || !e.target.closest(PD_DRAG)) return;
    pdTouchTarget = e.target;
    pdSend("pointerdown", e.touches[0], pdTouchTarget);
  }, true);
  document.addEventListener("touchmove", function (e) {
    if (!pdTouchTarget || e.touches.length !== 1) return;
    e.preventDefault();   // the page does not scroll while a handle is dragged
    pdSend("pointermove", e.touches[0], pdTouchTarget);
  }, { capture: true, passive: false });
  function pdEnd(type) {
    return function (e) {
      if (!pdTouchTarget) return;
      pdSend(type, e.changedTouches[0], pdTouchTarget);
      pdTouchTarget = null;
    };
  }
  document.addEventListener("touchend", pdEnd("pointerup"), true);
  document.addEventListener("touchcancel", pdEnd("pointercancel"), true);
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
  /* old flexbox: the form's check notice takes a full-width row; without a width it pushed the quest and gate forms right */
  #form > .msg { width: 100%; flex: 0 0 100%; flex-shrink: 0; }
  #mapBar #search { overflow: hidden; } #mapBar #search input { min-width: 0; width: 100%; }
  /* native iOS 12 dropdown look off; the map tint per tile (old WebKit ignores a filter on the 3D tile pane) */
  body.pipboy select { -webkit-appearance: none; appearance: none; padding-right: 6px; }
  body.pipboy .leaflet-tile-pane { filter: none; }
  /* green map: the desktop tint (a multiply layer) comes out as an opaque block on iOS 12, so the green is the tile
     filter instead, as amber and blue already are. No tint layer. Tune the numbers on the device. */
  :root { --tile-filter: sepia(1) hue-rotate(110deg) saturate(2.2) brightness(0.5) contrast(1.2); --tile-tint: transparent; }
  /* satellite too: the filter per tile (below), no filter on the pane and no tint layer */
  body.pipboy.mapSatellite .leaflet-tile-pane { filter: none; }
  body.pipboy.mapSatellite .leaflet-tint-pane div { background: transparent; }
  /* file manager: New file / Load file / Save file / Unload stack with a gap (flex gap is Safari 14.1+) */
  #topbar .fileStack > * { margin: 2px 0; }
  /* iPad: the connection message sits at the top of the quest form (above the title bar), not in the top bar */
  body.pipboy.tablet #formCol > #status { position: static; display: block; flex: none; width: auto; height: auto; margin: 0; padding: 4px 10px; font-size: 12px; line-height: 1.2; white-space: normal; text-align: left; transform: none; border-bottom: 1px solid #ccc; }
  body.pipboy.tablet #formCol > #status:empty { display: none; }
  /* iPad (Safari 12): flex gap is ignored, so the form's columns had no spacing and the form ran wider. The spacing is
     margins on the columns instead (the two-column flex layout stays). */
  body.pipboy.tablet #form { gap: 0; }
  body.pipboy.tablet #form > .fcol { margin: 0 9px; }
  body.pipboy.tablet #form > .fcol:first-child { margin-left: 0; }
  body.pipboy.tablet #form > .fcol:last-child { margin-right: 0; }
  /* drag handles on a touch screen: the line stays 6 px, but the touch target is 24 px (the pseudo-element is
     invisible), a grip mark shows where to grab, and the page does not scroll under a finger */
  #sideSplitter, #splitter, #mapSplitter { position: relative; z-index: 1100; touch-action: none; align-self: stretch; }   /* above the map controls (z-index 1000) */
  #sideSplitter::before, #splitter::before { content: ""; position: absolute; top: 0; bottom: 0; left: -9px; right: -9px; }
  #mapSplitter::before { content: ""; position: absolute; left: 0; right: 0; top: -9px; bottom: -9px; }
  #sideSplitter::after, #splitter::after { content: ""; position: absolute; left: 1px; top: 50%; width: 4px; height: 56px; margin-top: -28px; border-radius: 2px; background: #888; pointer-events: none; }
  #mapSplitter::after { content: ""; position: absolute; top: 1px; left: 50%; height: 4px; width: 56px; margin-left: -28px; border-radius: 2px; background: #888; pointer-events: none; }
  body.pipboy #sideSplitter::after, body.pipboy #splitter::after, body.pipboy #mapSplitter::after { background: var(--fg-mid, #888); }
  #sideSplitter.dragging::after, #splitter.dragging::after, #mapSplitter.dragging::after { background: var(--fg, #333); }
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

// The connection message moves from the top bar to the top of the quest form (legacy iPad layout). Its id is kept:
// the script writes into it by id; the form's own contents are rewritten, so it stays outside #form.
const statusLine = '<div class="muted" id="status"></div>';
if (!html.includes(statusLine) || !html.includes('<div id="formBar">')) throw new Error("status or formBar not found");
html = html.replace(statusLine, "");
html = html.replace('<div id="formBar">', statusLine + '\n    <div id="formBar">');

// Upgrade pack re-signs under the phone's key; this build has no phone, so the button stays hidden.
const upgradeShow = '$("packUpgrade").hidden = !legacyKind();';
if (!html.includes(upgradeShow)) throw new Error("packUpgrade visibility line not found");
html = html.replace(upgradeShow, '$("packUpgrade").hidden = true;   // legacy build: no phone key to re-sign with');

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
html = html.replace("</body>", '<script>document.body.classList.add("pipboy"); document.getElementById("pbTitle").hidden = false;</script>\n</body>');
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
