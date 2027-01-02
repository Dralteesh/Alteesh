/** node scripts/tests/desktop/test-idb-store.js — مخزن الويب المشفّر فوق IndexedDB وهمية */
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
const idb = require("../../../src/web/idbStore.js");
let failed = 0;
const ok = (name, c) => {
  if (!c) failed++;
  console.log(`${c ? "✓" : "✗"} ${name}`);
};
(async () => {
  ok("متاح في المتصفح", idb.available());
  ok("بلا كلمة مرور بعد", (await idb.state()) === "none");
  let wrote = false;
  const early = idb.set("early", "x").then(() => (wrote = true));
  const s = await idb.setup("123456");
  await new Promise((r) => setTimeout(r, 20));
  ok("لا كتابة ولا خزنة قبل تأكيد الرمز", !wrote && !stores.meta.has("vault"));
  await s.commit();
  await early;
  ok("الكتابة المنتظرة تتم بعد الفتح", wrote);
  ok("كلمة خاطئة تُرفض", (await idb.unlock("000000")) === false);
  ok("الكلمة الصحيحة تُقبل", await idb.unlock("123456"));
  ok("رمز خاطئ يُرفض", (await idb.reset("AAAA-AAAA-AAAA", "654321")) === false);
  ok("رمز الاسترداد يغيّر الكلمة", (await idb.reset(s.recoveryCode, "654321")) && (await idb.unlock("654321")) && !(await idb.unlock("123456")));
  await idb.set("a", "مريض وهمي");
  ok("يقرأ ما كتب", (await idb.get("a")) === "مريض وهمي");
  const row = stores.kv.get("a");
  ok("المخزَّن ليس نصًا صريحًا", !Buffer.from(row.data).toString("utf8").includes("مريض"));
  ok("لا مفتاح صريح في التخزين", [...stores.meta.keys()].join() === "vault");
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
