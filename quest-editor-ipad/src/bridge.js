// The iPad app's bridge to the editor page: the same window.pdApp the laptop app's preload.js exposes, plus saveFile.
// request(url, opts) -> {status, body} runs natively (CapacitorHttp), so the phone needs no CORS headers;
// status 0 = unreachable. saveFile(name, text) writes the export to the cache and opens the Share sheet
// (Save to Files, AirDrop, ...). Bundled into www/bridge.js by scripts/sync.js and loaded before the page script.

import { CapacitorHttp } from "@capacitor/core";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

window.pdApp = {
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

  async saveFile(name, text) {
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: name, files: [uri] });
  }
};
