/** node scripts/test-idb-store.js — مخزن الويب المشفّر فوق IndexedDB وهمية */
const stores = {};
const db = {
  createObjectStore: (n) => (stores[n] = new Map()),
  transaction: (n) => {
    const tx = {};
    const req = (result) => (setTimeout(() => tx.oncomplete()), { result });
    const m = stores[n];
    tx.objectStore = () => ({
      get: (k) => req(m.get(k)),
      put: (v, k) => req(void m.set(k, v)),
      add: (v, k) => req(void m.set(k, v)),
      delete: (k) => req(void m.delete(k)),
      clear: () => req(void m.clear()),
    });
    return tx;
  },
};
globalThis.indexedDB = {
  open: () => {
    const r = { result: db };
    setTimeout(() => {
      r.onupgradeneeded();
      r.onsuccess();
    });
    return r;
  },
};
const idb = require("../src/web/idbStore.js");
let failed = 0;
const ok = (name, c) => {
  if (!c) failed++;
  console.log(`${c ? "✓" : "✗"} ${name}`);
};
(async () => {
  ok("متاح في المتصفح", idb.available());
  await idb.set("a", "مريض وهمي");
  ok("يقرأ ما كتب", (await idb.get("a")) === "مريض وهمي");
  const row = stores.kv.get("a");
  ok("المخزَّن ليس نصًا صريحًا", !Buffer.from(row.data).toString("utf8").includes("مريض"));
  ok("المفتاح غير قابل للتصدير", stores.meta.get("aes").extractable === false);
  stores.kv.set("b", row);
  ok("قيمة منقولة لمفتاح آخر تُرفض", await idb.get("b").then(() => false, () => true));
  await idb.remove("a");
  ok("الحذف", (await idb.get("a")) === null);
  await idb.clear();
  ok("المسح", stores.kv.size === 0 && stores.meta.size === 1);
  globalThis.planner = {};
  ok("لا يُستعمل في ويندوز", !idb.available());
  process.exit(failed ? 1 : 0);
})();
