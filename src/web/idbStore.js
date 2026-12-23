// نسخة الويب في المتصفح (آيفون) — المرحلة 1: مخزن مفتاح/قيمة مشفّر فوق IndexedDB.
// كل قيمة تُشفَّر AES-GCM بمفتاح غير قابل للتصدير يُحفظ في القاعدة نفسها.
// حدود هذا: يمنع القراءة النصية للتخزين، لا من يفتح التطبيق على الجهاز. ربط المفتاح بكلمة مرور في المرحلة 2.
// لا يُستعمل في ويندوز (هناك جسر globalThis.planner) ولا في أندرويد.
const DB = "dp-web";
const KV = "kv";
const META = "meta";
const KEY_ID = "aes";

const available = () => !globalThis.planner && !!globalThis.indexedDB && !!(globalThis.crypto && globalThis.crypto.subtle);

let dbP = null;
let keyP = null;

function openDb() {
  if (!dbP) {
    dbP = new Promise((res, rej) => {
      const r = globalThis.indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore(KV);
        r.result.createObjectStore(META);
      };
      r.onsuccess = () => {
        const db = r.result;
        db.onclose = () => (dbP = null); // Safari يغلق الاتصال أحيانًا بعد الخلفية
        db.onversionchange = () => {
          db.close();
          dbP = null;
        };
        // طلب تخزين دائم حتى لا يمسحه المتصفح عند ضيق المساحة
        try {
          globalThis.navigator?.storage?.persist?.().catch(() => {});
        } catch {}
        res(db);
      };
      r.onerror = () => rej(r.error);
    }).catch((e) => {
      dbP = null;
      throw e;
    });
  }
  return dbP;
}

/** ينتظر اكتمال المعاملة (لا مجرد نجاح الطلب) كي يكون الحفظ مؤكدًا. ومحاولة ثانية إن كان الاتصال مغلقًا */
async function run(store, mode, fn, retried) {
  const db = await openDb();
  try {
    return await new Promise((res, rej) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => res(req.result);
      tx.onerror = tx.onabort = () => rej(tx.error || req.error || new Error("IndexedDB failed"));
    });
  } catch (e) {
    if (retried || (e && e.name !== "InvalidStateError")) throw e;
    dbP = null;
    return run(store, mode, fn, true);
  }
}

function cryptoKey() {
  if (!keyP) {
    keyP = (async () => {
      const old = await run(META, "readonly", (s) => s.get(KEY_ID));
      if (old) return old;
      const fresh = await globalThis.crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      try {
        await run(META, "readwrite", (s) => s.add(fresh, KEY_ID)); // add لا يستبدل مفتاحًا أنشأه تبويب آخر
        return fresh;
      } catch (e) {
        const other = await run(META, "readonly", (s) => s.get(KEY_ID));
        if (other) return other;
        throw e;
      }
    })().catch((e) => {
      keyP = null;
      throw e;
    });
  }
  return keyP;
}

let warned = false;
function warnSaveFailed() {
  if (warned) return;
  warned = true;
  try {
    globalThis.alert?.("تعذّر الحفظ على هذا الجهاز. تأكد من وجود مساحة فارغة ثم أعد فتح التطبيق.");
  } catch {}
}

async function get(k) {
  const row = await run(KV, "readonly", (s) => s.get(k));
  if (!row) return null;
  const plain = await globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv: row.iv, additionalData: new TextEncoder().encode(k) }, await cryptoKey(), row.data);
  return new TextDecoder().decode(plain);
}

async function set(k, v) {
  try {
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const data = await globalThis.crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(k) }, await cryptoKey(), new TextEncoder().encode(String(v)));
    await run(KV, "readwrite", (s) => s.put({ iv, data }, k));
  } catch (e) {
    warnSaveFailed();
    throw e;
  }
}

const remove = async (k) => void (await run(KV, "readwrite", (s) => s.delete(k)));
const clear = async () => void (await run(KV, "readwrite", (s) => s.clear()));

module.exports = { available, get, set, remove, clear };
