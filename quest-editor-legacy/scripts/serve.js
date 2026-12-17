// Serves www/ on the local network (default port 8099) so an old iPad can open it in Safari.
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const WWW = path.resolve(__dirname, "..", "www");
const PORT = Number(process.env.PORT) || 8099;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".ttf": "font/ttf", ".svg": "image/svg+xml" };
http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split("?")[0]);
  if (rel === "/") rel = "/index.html";
  const file = path.resolve(WWW, "." + rel);
  if (!file.startsWith(WWW + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("not found"); return; }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i.family === "IPv4" && !i.internal).map((i) => i.address);
  console.log("Serving on " + ips.map((ip) => "http://" + ip + ":" + PORT + "/").join("  "));
});
