// نسخة الويب في المتصفح (آيفون) — المرحلة 1: مخزن مفتاح/قيمة مشفّر فوق IndexedDB.
// كل قيمة تُشفَّر AES-GCM بمفتاح بيانات عشوائي. المرحلة 2: المفتاح لا يُخزَّن إلا ملفوفًا بكلمة المرور وبرمز الاسترداد
// (PBKDF2)، ويبقى في الذاكرة غير قابل للتصدير. كل قراءة أو كتابة قبل الفتح تنتظر حتى يُفتح القفل.
// لا يُستعمل في ويندوز (هناك جسر globalThis.planner) ولا في أندرويد.
const DB = "dp-web";
const KV = "kv";
const META = "meta";
const VAULT = "vault";
const OLD_KEY = "aes"; // مفتاح المرحلة 1 المخزَّن بلا كلمة مرور: يُحذف مع بياناته عند الإعداد
const ITER = 600000;
const { checkPassword, makeRecoveryCode } = require("./lockCore");

const available = () => !globalThis.planner && !!globalThis.indexedDB && !!(globalThis.crypto && globalThis.crypto.subtle);

let dbP = null;
let dataKey = null;
let release;
const unlocked = new Promise((res) => (release = res));
const cryptoKey = () => unlocked;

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

const enc = (s) => new TextEncoder().encode(s);
const random = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const normCode = (c) => String(c).toUpperCase().replace(/[^A-Z0-9]/g, "");

async function derive(secret, salt, iter) {
  const base = await globalThis.crypto.subtle.importKey("raw", enc(String(secret).normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return globalThis.crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function wrap(raw, secret) {
  const salt = random(16);
  const iv = random(12);
  const data = await globalThis.crypto.subtle.encrypt({ name: "AES-GCM", iv }, await derive(secret, salt, ITER), raw);
  return { salt, iv, data, iter: ITER };
}
/** بايتات مفتاح البيانات، أو null إن كان السر خاطئًا */
async function unwrap(box, secret) {
  const k = await derive(secret, box.salt, box.iter);
  try {
    return new Uint8Array(await globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv: box.iv }, k, box.data));
  } catch {
    return null;
  }
}
async function openWith(raw) {
  if (!dataKey) {
    dataKey = await globalThis.crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
    release(dataKey);
  }
  raw.fill(0);
}
const readVault = () => run(META, "readonly", (s) => s.get(VAULT));
const writeVault = (v) => run(META, "readwrite", (s) => s.put(v, VAULT));

const isOpen = () => !!dataKey;
/** "none" لم تُنشأ كلمة مرور بعد، "locked" أو "open" */
const state = async () => (dataKey ? "open" : (await readVault()) ? "locked" : "none");

/** يجهّز الخزنة ولا يكتب شيئًا حتى commit (بعد أن يدوّن المستخدم رمز الاسترداد) */
async function setup(password) {
  const bad = checkPassword(password);
  if (bad) throw new Error(bad);
  const raw = random(32);
  const recoveryCode = makeRecoveryCode();
  const vault = { v: 1, pw: await wrap(raw, password), rec: await wrap(raw, normCode(recoveryCode)) };
  return {
    recoveryCode,
    commit: async () => {
      if (await readVault()) throw new Error("كلمة المرور أُنشئت من نافذة أخرى. أعد فتح التطبيق.");
      await run(KV, "readwrite", (s) => s.clear());
      await run(META, "readwrite", (s) => s.delete(OLD_KEY));
      await writeVault(vault);
      await openWith(raw);
    },
  };
}
/** يتحقق من كلمة المرور ويفتح الخزنة إن كانت مقفلة */
async function unlock(password) {
  const v = await readVault();
  const raw = v && (await unwrap(v.pw, password));
  if (!raw) return false;
  await openWith(raw);
  return true;
}
async function reset(code, password) {
  const bad = checkPassword(password);
  if (bad) throw new Error(bad);
  const v = await readVault();
  const raw = v && (await unwrap(v.rec, normCode(code)));
  if (!raw) return false;
  await writeVault({ ...v, pw: await wrap(raw, password) });
  await openWith(raw);
  return true;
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

module.exports = { available, get, set, remove, clear, isOpen, state, setup, unlock, reset };
