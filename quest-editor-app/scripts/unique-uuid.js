// electron-builder afterPack hook (runs before signing): give the app's main executable its own Mach-O LC_UUID.
// The stock Electron binary carries the same UUID in every app built on that Electron version, and macOS Local
// Network privacy (macOS 15+) tracks apps by that UUID, so the app never got its own permission prompt.
// The UUID is derived from the app ID and the architecture: it stays the same across rebuilds, so a permission
// the user gave keeps working after an update.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const LC_UUID = 0x1b;
const MH_MAGIC_64 = 0xfeedfacf;

function stableUuid(seed) {
  const b = crypto.createHash("sha256").update(seed).digest().subarray(0, 16);
  b[6] = (b[6] & 0x0f) | 0x50;   // version 5 style (name-based)
  b[8] = (b[8] & 0x3f) | 0x80;   // RFC 4122 variant
  return b;
}

function patchThin(buf, offset, uuid) {
  if (buf.readUInt32LE(offset) !== MH_MAGIC_64) throw new Error("not a 64-bit Mach-O at offset " + offset);
  const ncmds = buf.readUInt32LE(offset + 16);
  let p = offset + 32;   // after mach_header_64
  for (let i = 0; i < ncmds; i++) {
    const cmd = buf.readUInt32LE(p), size = buf.readUInt32LE(p + 4);
    if (cmd === LC_UUID) { uuid.copy(buf, p + 8); return true; }
    p += size;
  }
  return false;
}

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== "darwin") return;
  const appName = context.packager.appInfo.productFilename;
  const exe = path.join(context.appOutDir, appName + ".app", "Contents", "MacOS", appName);
  const buf = fs.readFileSync(exe);
  const arch = ["ia32", "x64", "armv7l", "arm64", "universal"][context.arch] || String(context.arch);
  const uuid = stableUuid(context.packager.appInfo.id + "/" + arch);
  if (!patchThin(buf, 0, uuid)) throw new Error("no LC_UUID in " + exe);
  fs.writeFileSync(exe, buf);
  console.log("  • unique executable UUID  arch=" + arch + " uuid=" + uuid.toString("hex"));
};
