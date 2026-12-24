// PipQuest Editor: the stand-alone laptop app (macOS and Linux). Offline by default; the phone is optional.
// The page (tools/quest-editor/index.html, copied into www/ by scripts/sync.js) is served from pdapp://editor/
// so it runs the same way it does on the phone: fetch, localStorage, the Monofonto font, relative vendor paths.

const { app, BrowserWindow, protocol, ipcMain, dialog, session, net, shell } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url");
const fs = require("fs");

const WWW = path.join(__dirname, "www");
const SCHEME = "pdapp";
const SMOKE = !!process.env.PDAPP_SMOKE;   // `npm run smoke`: load the page, check it, exit

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }
]);

// Serve files from www/ only: anything that resolves outside it is refused.
function serveWww(request) {
  let rel = decodeURIComponent(new URL(request.url).pathname);
  if (rel === "" || rel === "/") rel = "/index.html";
  const file = path.resolve(WWW, "." + rel);
  if (file !== WWW && !file.startsWith(WWW + path.sep)) return new Response("forbidden", { status: 403 });
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return new Response("not found", { status: 404 });
  return net.fetch(pathToFileURL(file).toString());
}

// The phone's API, called from here so the phone needs no CORS headers. Returns {status, body}; status 0 = unreachable.
// Signing diagnostics: one line per step, appended to signing.log in the app's logs folder (macOS: ~/Library/Logs/PipQuest Editor).
ipcMain.handle("pd:log", async (_event, line) => {
  try {
    const dir = app.getPath("logs");
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, "signing.log"), String(line).slice(0, 4000) + "\n");
  } catch (err) { /* logging must never break the editor */ }
});

ipcMain.handle("pd:request", async (_event, url, opts = {}) => {
  let target;
  try { target = new URL(url); } catch (e) { return { status: 0, body: "" }; }
  if (target.protocol !== "http:" && target.protocol !== "https:") return { status: 0, body: "" };
  try {
    const res = await fetch(target, {
      method: opts.method || "GET",
      headers: opts.headers || {},
      body: opts.body,
      signal: AbortSignal.timeout(8000)
    });
    return { status: res.status, body: await res.text() };
  } catch (e) {
    // error: the network error code (e.g. EHOSTUNREACH when macOS Local Network privacy blocks the app), for the page's message
    return { status: 0, body: "", error: (e.cause && e.cause.code) || e.name || "" };
  }
});

// Exports (pack and project files) open a native save dialog instead of silently landing in Downloads.
function askWhereToSave(item) {
  // the filter of the file's own extension comes first, so a project (.piq) is never saved as a pack (.paq)
  const name = item.getFilename();
  const ext = (name.split(".").pop() || "").toLowerCase();
  const all = [{ name: "PipQuest pack", extensions: ["paq"] }, { name: "PipQuest project", extensions: ["piq"] }, { name: "JSON", extensions: ["json"] }, { name: "SVG plaque", extensions: ["svg"] }];
  const picked = dialog.showSaveDialogSync(BrowserWindow.getFocusedWindow(), {
    defaultPath: name,
    filters: [...all.filter((f) => f.extensions.includes(ext)), ...all.filter((f) => !f.extensions.includes(ext))]
  });
  if (picked) item.setSavePath(picked); else item.cancel();
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    title: "PipQuest Editor",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  // web links (e.g. the coffee link) open in the browser, never in a new app window or in this one
  const openOutside = (url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); };
  win.webContents.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(`${SCHEME}://`)) { event.preventDefault(); openOutside(url); }
  });
  win.loadURL(`${SCHEME}://editor/`);
  return win;
}

app.whenReady().then(async () => {
  if (!fs.existsSync(path.join(WWW, "index.html"))) {
    dialog.showErrorBox("PipQuest Editor","The editor page is missing. Run `npm run sync` first.");
    app.quit();
    return;
  }
  protocol.handle(SCHEME, serveWww);
  session.defaultSession.on("will-download", (_event, item) => askWhereToSave(item));
  if (SMOKE) await session.defaultSession.clearStorageData({ storages: ["localstorage"] });   // a clean start: no saved phone address

  const win = createWindow();
  if (SMOKE) runSmokeTest(win);
});

// Smoke test: the page loads with the app bridge, the gate is off, and no script errors were logged.
function runSmokeTest(win) {
  const errors = [];
  win.webContents.on("console-message", (_e, level, message) => { if (level >= 3) errors.push(message); });
  win.webContents.once("did-finish-load", async () => {
    await new Promise((r) => setTimeout(r, 1500));   // let the map and the first render settle
    const checks = await win.webContents.executeJavaScript(`({
      bridge: typeof window.pdApp === "object" && typeof window.pdApp.request === "function",
      laptopMode: document.body.classList.contains("laptop"),
      gateHidden: document.getElementById("gate").hidden === true,
      leaflet: typeof window.L === "object",
      list: !!document.getElementById("list"),
      notConnected: document.getElementById("phoneStatus").textContent === "Not connected"
    })`);
    const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([k]) => k);
    if (!checks.notConnected) failed.push("chip reads " + await win.webContents.executeJavaScript(`document.getElementById("phoneStatus").textContent`));
    // Optional: PDAPP_SMOKE_PHONE=http://host:port (a phone or a stand-in answering /api/ping and /api/packs).
    // Connects through the page's own Connect button and expects CONNECTED.
    const phone = process.env.PDAPP_SMOKE_PHONE;
    if (phone) {
      await win.webContents.executeJavaScript(`document.getElementById("appAddr").value = ${JSON.stringify(phone)}; document.getElementById("appConnect").click();`);
      await new Promise((r) => setTimeout(r, 2000));
      const chip = await win.webContents.executeJavaScript(`document.getElementById("phoneStatus").textContent`);
      if (chip !== "Connected") failed.push("phone chip is " + chip);
      else console.log("PHONE OK: connected to " + phone);
      // Connect/Disconnect, pack rename, the storyline panel (local rename, None, local delete) and SYNC, through the buttons.
      const check = await win.webContents.executeJavaScript(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const btn = document.getElementById("appConnect");
        const chip = () => document.getElementById("phoneStatus").textContent;
        const out = {};
        out.connectWhileOn = btn.textContent + "|" + btn.classList.contains("danger");
        btn.click(); await wait(300);
        out.afterDisconnect = chip() + "|" + btn.textContent + "|" + btn.classList.contains("danger");
        btn.click(); await wait(1500);
        out.afterReconnect = chip();
        document.getElementById("phoneRename").click(); await wait(200);
        document.getElementById("askInput").value = "Renamed pack"; document.getElementById("askOk").click(); await wait(800);
        out.packMsg = document.getElementById("status").textContent;
        window.confirm = () => true;
        document.getElementById("new").click(); await wait(300);
        storyNames["STO-AAAAAAAA"] = "Old name"; quests[selected].chainId = "STO-AAAAAAAA"; quests[selected].chainIndex = 1;
        refreshAll(); await wait(200);
        document.getElementById("phoneStory").value = "STO-AAAAAAAA";
        document.getElementById("storyRename").click(); await wait(200);
        document.getElementById("askInput").value = "New name"; document.getElementById("askOk").click(); await wait(200);
        out.renamed = storyNames["STO-AAAAAAAA"];
        const f = document.getElementById("f_chain"); f.value = ""; f.dispatchEvent(new Event("input")); f.dispatchEvent(new Event("change")); await wait(150);
        out.none = quests[selected].chainId === "";
        quests[selected].chainId = "STO-AAAAAAAA"; quests[selected].chainIndex = 1; refreshAll(); await wait(200);
        document.getElementById("phoneStory").value = "STO-AAAAAAAA";
        document.getElementById("storyDelete").click(); await wait(200);
        out.pendingStory = pendingDeletes.storylines.includes("STO-AAAAAAAA");
        out.questGone = !quests.some((q) => q.chainId === "STO-AAAAAAAA");
        document.getElementById("syncBtn").click(); await wait(1200);
        out.pendingAfterSync = pendingDeletes.storylines.length + pendingDeletes.quests.length;
        out.syncMsg = document.getElementById("status").textContent;
        out.syncedGreen = document.getElementById("syncBtn").classList.contains("in-sync");
        return out;
      })()`);
      const want = { connectWhileOn: "Disconnect|true", afterDisconnect: "Not connected|Connect|false", afterReconnect: "Connected",
        renamed: "New name", none: true, pendingStory: true, questGone: true, pendingAfterSync: 0, syncedGreen: true };
      const bad = Object.keys(want).filter((k) => check[k] !== want[k]);
      if (!/renamed in the editor/.test(check.packMsg)) bad.push("packMsg");
      if (!/Synced \d+ pack/.test(check.syncMsg)) bad.push("syncMsg");
      if (bad.length) failed.push("phone checks: " + bad.map((k) => k + "=" + JSON.stringify(check[k])).join(", "));
      else console.log("PHONE CHECKS OK: connect toggle, pack rename, storyline rename, None, local delete, sync");
    }
    // Optional: PDAPP_EVAL="js" runs a snippet in the page and prints its JSON result (for checking behaviour).
    if (process.env.PDAPP_EVAL) {
      const out = await win.webContents.executeJavaScript(`(async () => { ${process.env.PDAPP_EVAL} })()`);
      console.log("EVAL: " + JSON.stringify(out));
    }
    // Optional: PDAPP_SHOT=/path/file.png saves a screenshot with a new quest open (for checking the layout).
    if (process.env.PDAPP_SHOT) {
      await win.webContents.executeJavaScript(`if (!quests.length) document.getElementById("new").click(); new Promise((r) => setTimeout(r, 500))`);
      const img = await win.webContents.capturePage();
      fs.writeFileSync(process.env.PDAPP_SHOT, img.toPNG());
      await win.webContents.executeJavaScript(`document.getElementById("form").scrollTop = 99999; new Promise((r) => setTimeout(r, 300))`);
      fs.writeFileSync(process.env.PDAPP_SHOT.replace(/\.png$/, "-scrolled.png"), (await win.webContents.capturePage()).toPNG());
      console.log("screenshots: " + process.env.PDAPP_SHOT);
    }
    if (errors.length) failed.push("console errors: " + errors.join(" | "));
    console.log(failed.length ? "SMOKE FAILED: " + failed.join(", ") : "SMOKE OK " + JSON.stringify(checks));
    app.exit(failed.length ? 1 : 0);
  });
}

app.on("window-all-closed", () => app.quit());
