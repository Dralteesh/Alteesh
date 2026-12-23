// ويندوز (المرحلة 3): بديل expo-file-system/legacy.
// cache:// في الذاكرة (ملفات مؤقتة)، و doc:// يُحفظ على القرص عبر جسر التخزين (صور المرضى وغيرها).
const mem = new Map();
const idb = require("./idbStore");
const kv = () => (globalThis.planner && globalThis.planner.kv) || (idb.available() ? idb : null);
const enc = new TextEncoder();
const dec = new TextDecoder();

const b64ToBytes = (s) => {
  const bin = atob(s);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
};
const bytesToB64 = (u) => {
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
};
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const persistent = (uri) => uri.startsWith("doc://") && !!kv();
const keyOf = async (uri) => "dp.file." + (await sha(uri));

async function load(uri) {
  if (mem.has(uri)) return mem.get(uri);
  if (persistent(uri)) {
    const v = await kv().get(await keyOf(uri));
    if (v != null) {
      const b = b64ToBytes(v);
      mem.set(uri, b);
      return b;
    }
  }
  if (/^(blob:|data:|https?:)/.test(uri)) return new Uint8Array(await (await fetch(uri)).arrayBuffer());
  return null;
}
async function store(uri, bytes) {
  mem.set(uri, bytes);
  if (persistent(uri)) await kv().set(await keyOf(uri), bytesToB64(bytes));
}
async function remove(uri) {
  mem.delete(uri);
  if (persistent(uri)) await kv().remove(await keyOf(uri));
}

module.exports = {
  __esModule: true,
  documentDirectory: "doc://",
  cacheDirectory: "cache://",
  EncodingType: { UTF8: "utf8", Base64: "base64" },
  writeAsStringAsync: async (uri, content, o) => store(uri, o && o.encoding === "base64" ? b64ToBytes(content) : enc.encode(content)),
  readAsStringAsync: async (uri, o) => {
    const b = await load(uri);
    if (!b) throw new Error("File not found: " + uri);
    return o && o.encoding === "base64" ? bytesToB64(b) : dec.decode(b);
  },
  deleteAsync: async (uri) => remove(uri),
  getInfoAsync: async (uri) => {
    if (uri.endsWith("/")) return { exists: true, isDirectory: true, uri };
    const b = await load(uri);
    return b ? { exists: true, isDirectory: false, size: b.length, uri } : { exists: false, isDirectory: false, uri };
  },
  makeDirectoryAsync: async () => undefined,
  readDirectoryAsync: async () => [],
  copyAsync: async ({ from, to }) => {
    const b = await load(from);
    if (!b) throw new Error("File not found: " + from);
    await store(to, b);
  },
  moveAsync: async ({ from, to }) => {
    const b = await load(from);
    if (!b) throw new Error("File not found: " + from);
    await store(to, b);
    await remove(from);
  },
  // داخلية لبدائل المشاركة والاختيار والطباعة
  _load: load,
  _store: store,
  _b64ToBytes: b64ToBytes,
  _bytesToB64: bytesToB64,
};
