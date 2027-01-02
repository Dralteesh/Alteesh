/** npx --yes tsx scripts/tests/desktop/test-async-storage-web.ts */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const g = globalThis as any;
const kv = new Map<string, string>();
const ls = new Map<string, string>();
g.localStorage = { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => void ls.set(k, v), removeItem: (k: string) => void ls.delete(k), key: () => null, get length() { return ls.size; } };
g.planner = { kv: { get: async (k: string) => kv.get(k) ?? null, set: async (k: string, v: string) => void kv.set(k, v), remove: async (k: string) => void kv.delete(k) } };
const AS = createRequire(import.meta.url)("../../../src/web/asyncStorage.js").default;

(async () => {
  await AS.setItem("dp.settings.v1", "{\"a\":1}");
  ok("الحفظ يذهب إلى جسر kv بالبادئة as:", kv.get("as:dp.settings.v1") === "{\"a\":1}" && !ls.has("dp.settings.v1"));
  ok("القراءة من kv", (await AS.getItem("dp.settings.v1")) === "{\"a\":1}");
  ls.set("dp.old.v1", "legacy");
  ok("قديم في localStorage يُقرأ", (await AS.getItem("dp.old.v1")) === "legacy");
  ok("وينتقل إلى kv ويُحذف من localStorage", kv.get("as:dp.old.v1") === "legacy" && !ls.has("dp.old.v1"));
  await AS.removeItem("dp.old.v1");
  ok("الحذف نهائي (لا يعود القديم)", (await AS.getItem("dp.old.v1")) === null && !kv.has("as:dp.old.v1"));
  await AS.setItem("bad key/with slash", "x");
  ok("مفتاح غير مسموح لجسر kv يذهب إلى localStorage", ls.get("bad key/with slash") === "x" && kv.size === 1);
  ok("getItem لمفتاح غائب = null", (await AS.getItem("nope")) === null);
  await AS.mergeItem("dp.settings.v1", "{\"b\":2}");
  ok("mergeItem", (await AS.getItem("dp.settings.v1")) === "{\"a\":1,\"b\":2}");
  ok("multiGet", JSON.stringify(await AS.multiGet(["dp.settings.v1", "nope"])) === JSON.stringify([["dp.settings.v1", "{\"a\":1,\"b\":2}"], ["nope", null]]));
  delete g.planner;
  await AS.setItem("dev.key", "v");
  ok("بلا جسر (متصفح/تطوير): localStorage", ls.get("dev.key") === "v");
  ok("metro يحوّل AsyncStorage للويب إلى البديل", readFileSync("metro.config.js", "utf8").includes('"@react-native-async-storage/async-storage": path.join(__dirname, "src/web/asyncStorage.js")'));
  if (failed) process.exit(1);
})();
