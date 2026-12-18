// The iPad app's bridge to the editor page: the same window.pdApp the laptop app's preload.js exposes, plus saveFile.
// request(url, opts) -> {status, body} runs natively (CapacitorHttp), so the phone needs no CORS headers;
// status 0 = unreachable. saveFile(name, text) writes the export to the cache and opens the Share sheet
// (Save to Files, AirDrop, ...). Bundled into www/bridge.js by scripts/sync.js and loaded before the page script.

import { CapacitorHttp } from "@capacitor/core";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Geolocation } from "@capacitor/geolocation";

let locateWatch = null;   // the running position watch (locate)

window.pdApp = {
  tablet: true,   // the page uses its tablet layout (applyTabletLayout in index.html)

  async request(url, opts = {}) {
    let target;
    try { target = new URL(url); } catch (e) { return { status: 0, body: "" }; }
    if (target.protocol !== "http:" && target.protocol !== "https:") return { status: 0, body: "" };
    try {
      const res = await CapacitorHttp.request({
        url: target.toString(),
        method: opts.method || "GET",
        headers: opts.headers || {},
        data: opts.body,
        responseType: "text",
        connectTimeout: 8000,
        readTimeout: 8000
      });
      const body = typeof res.data === "string" ? res.data : JSON.stringify(res.data ?? "");
      return { status: res.status, body };
    } catch (e) {
      return { status: 0, body: "" };
    }
  },

  // Live location for the map's GPS button (the same contract as the iOS 12 app's PhoneBridge.swift):
  // locate(true) asks permission and starts watching -> {ok} or {ok: false, error}; each fix goes to
  // window.__pdLocation({lat, lng, accuracy}), a failure to window.__pdLocation({error}). locate(false) stops.
  async locate(on) {
    if (!on) {
      if (locateWatch !== null) { const id = locateWatch; locateWatch = null; await Geolocation.clearWatch({ id }).catch(() => {}); }
      return { ok: true };
    }
    try {
      let perm = await Geolocation.checkPermissions();
      if (perm.location !== "granted") perm = await Geolocation.requestPermissions({ permissions: ["location"] });
      if (perm.location !== "granted") return { ok: false, error: "Location is off for PipQuest Editor: Settings > Privacy & Security > Location Services." };
      if (locateWatch !== null) return { ok: true };
      locateWatch = await Geolocation.watchPosition({ enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }, (pos, err) => {
        if (!window.__pdLocation) return;
        if (err || !pos) { window.__pdLocation({ error: "Location is not available: " + ((err && err.message) || "no fix") }); return; }
        window.__pdLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
      });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: "Location is not available: " + ((e && e.message) || e) };
    }
  },

  async saveFile(name, text) {
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: name, files: [uri] });
  }
};
