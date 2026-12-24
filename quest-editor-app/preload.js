// The only bridge between the editor page and the app. The page gets one call: request(url, opts) -> {status, body}.
// The request itself runs in main.js, so the phone needs no CORS headers.

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pdApp", {
  request: (url, opts = {}) => ipcRenderer.invoke("pd:request", url, {
    method: opts.method,
    headers: opts.headers,
    body: opts.body
  }),
  log: (line) => ipcRenderer.invoke("pd:log", line)   // signing diagnostics (see main.js)
});
