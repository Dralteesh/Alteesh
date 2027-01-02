import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { AppState } from "react-native";
import { isSealed, open, seal, sealFast } from "@/lib/security/vault";
import { kvClear, kvGet, kvRemove, kvSet } from "@/lib/data/kvdb";
import { flushDelay } from "@/lib/data/flushTiming";
import { perfRecord } from "@/lib/common/perf";

/**
 * تخزين مشفّر لبيانات المرضى على الهاتف.
 * - المفتاح الرئيسي عشوائي (32 بايت) ويُحفظ في Android Keystore عبر expo-secure-store، لا في AsyncStorage.
 * - القيم تُكتب مشفّرة (enc2:... XChaCha20-Poly1305؛ وتُقرأ enc1 القديمة وتُعاد كتابتها enc2). القيم القديمة غير المشفّرة تُقرأ كما هي ثم يُعاد حفظها مشفّرة تلقائيًا.
 * - الكتابات تُؤجَّل حتى يهدأ المستخدم لحظة (نحو 1.2ث بلا تغيير، وبحدّ أقصى 8ث) ثم تُسلسَل وتُشفَّر مرة واحدة،
 *   وتُفرَّغ فورًا عند خروج التطبيق للخلفية. كان التسلسل يتم عند كل تغيير والتشفير بعد 200ms من أول تغيير، فيجمّد الواجهة أثناء الاستعمال.
 * - الحاوية الفعلية SQLite (kvdb.ts) بلا سقف AsyncStorage. القيم القديمة في AsyncStorage تُقرأ عند غياب القيمة في SQLite،
 *   وتُحذف بعد التحقق من أن النسخة في SQLite قُرئت مطابقة. وعند تعذّر SQLite نعود إلى AsyncStorage كما كان.
 * - إن تعذّر فك التشفير لا نفقد شيئًا: نُبقي نسخة الملف الخام في المفتاح `.unreadable` قبل أن يُكتب شيء جديد.
 */
const KEY_NAME = "dp.vault.master.v1";

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

let masterCache: string | null = null;

async function getMaster(create: boolean): Promise<string | null> {
  if (masterCache) return masterCache;
  let m = await SecureStore.getItemAsync(KEY_NAME);
  if (m && /^[0-9a-f]{64}$/.test(m)) return (masterCache = m);
  if (!create) return null;
  m = hex(Crypto.getRandomBytes(32));
  await SecureStore.setItemAsync(KEY_NAME, m);
  return (masterCache = m);
}

/** نص جاهز، أو دالة تسلسل متأخر (تُنفَّذ عند التفريغ لا عند كل تغيير في المتجر) */
type Pending = string | (() => string) | { pieces: () => string[] };
const resolvePending = (v: Pending): string => (typeof v === "string" ? v : typeof v === "function" ? v() : v.pieces().join(""));

/**
 * تقسيم القيم الكبيرة (قائمة المرضى...) إلى قطع مشفّرة مستقلة: الحفظ لا يعيد تشفير وكتابة إلا القطع التي تغيّرت،
 * فيبقى زمن الحفظ مرتبطًا بحجم التغيير لا بعدد المرضى. المفتاح الأصلي يحمل «فهرسًا» `shards1:{keys:[...]}` وكل قطعة مفتاح مستقل.
 * القراءة (getItem/peekSecure) تعيد دمج القطع في نص JSON واحد مطابق لما كان يُخزَّن، فلا يتغير شيء عند أي قارئ آخر.
 * الفهرس يُكتب أخيرًا (بعد القطع الجديدة)، والقطع القديمة تُحذف بعد نجاحه؛ فانقطاع التطبيق في أي لحظة يترك نسخة سليمة.
 */
const SHARD_PREFIX = "shards1:";
const shardCache = new Map<string, { pieces: string[]; keys: string[] }>();
let shardSeq = 0;

async function removeRawKey(k: string) {
  await kvRemove(k).catch(() => undefined);
  await AsyncStorage.removeItem(k).catch(() => undefined);
}

async function readSharded(raw: string, m: string): Promise<{ text: string; pieces: string[]; keys: string[] }> {
  const man = JSON.parse(raw.slice(SHARD_PREFIX.length));
  const keys: string[] = man?.keys;
  if (!Array.isArray(keys) || !keys.length) throw new Error("bad shard manifest");
  const pieces: string[] = [];
  for (const k of keys) {
    const r = await readRaw(k);
    if (r == null) throw new Error("missing shard");
    pieces.push(isSealed(r) ? open(r, m) : r);
  }
  return { text: pieces.join(""), pieces, keys };
}

/** يقرأ قيمة مقسَّمة مع محاولة ثانية (قد يكون كاتب آخر بدّل الفهرس أثناء القراءة) */
async function readShardedRetry(key: string, raw: string, m: string) {
  try {
    return await readSharded(raw, m);
  } catch {
    const again = await readRaw(key);
    if (again == null || !again.startsWith(SHARD_PREFIX)) throw new Error("shard read failed");
    return readSharded(again, m);
  }
}
const pending = new Map<string, Pending>();
let firstPendingAt = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let chain: Promise<void> = Promise.resolve();

/** يقرأ النص الخام: SQLite أولًا ثم AsyncStorage (بيانات ما قبل الترحيل أو وضع الاحتياط) */
async function readRaw(key: string): Promise<string | null> {
  try {
    const v = await kvGet(key);
    if (v != null) return v;
  } catch (e) {
    console.warn("secureStore: sqlite read failed, using AsyncStorage", (e as Error)?.message);
  }
  return AsyncStorage.getItem(key);
}

/** يكتب النص الخام في SQLite؛ بعد التحقق من القراءة الراجعة نحذف النسخة القديمة من AsyncStorage. عند الفشل نكتب في AsyncStorage */
async function writeRaw(key: string, out: string): Promise<void> {
  try {
    await kvSet(key, out);
    if ((await kvGet(key)) !== out) throw new Error("readback mismatch");
    await AsyncStorage.removeItem(key).catch(() => undefined);
  } catch (e) {
    console.warn("secureStore: sqlite write failed, falling back to AsyncStorage", (e as Error)?.message);
    await AsyncStorage.setItem(key, out);
    // لا نترك نسخة SQLite أقدم تُقرأ قبل الأحدث
    await kvRemove(key).catch(() => undefined);
  }
}

async function writeOne(key: string, value: string) {
  const t0 = Date.now();
  let tSeal = t0;
  let out = value;
  try {
    const m = await getMaster(true);
    if (m) {
      try {
        out = sealFast(value, m, hex(Crypto.getRandomBytes(24)));
      } catch (e) {
        // احتياط: إن تعذّر enc2 لأي سبب نعود إلى enc1 (الأبطأ) كي لا تُفقد الكتابة
        console.warn("secureStore: enc2 failed, using enc1", (e as Error)?.message);
        out = seal(value, m, hex(Crypto.getRandomBytes(16)));
      }
    }
  } catch (e) {
    // لا نخسر البيانات إن تعذّر Keystore على جهاز غريب: نكتب كما كان قبل التشفير ونعيد المحاولة لاحقًا في الكتابة التالية
    console.warn("secureStore: encryption unavailable, writing plain", (e as Error)?.message);
  }
  tSeal = Date.now();
  await writeRaw(key, out);
  const t2 = Date.now();
  // نسجّل فقط ما يستغرق مدة محسوسة، حتى لا تغرق قائمة القياس
  if (t2 - t0 >= 50) perfRecord(`حفظ مشفّر ${key}`, t2 - t0, `${Math.round(value.length / 1024)}ك • تشفير ${tSeal - t0}ms • كتابة ${t2 - tSeal}ms`);
}

async function dropShards(key: string, keep: string[]) {
  const prev = shardCache.get(key);
  if (!prev) return;
  for (const k of prev.keys) if (!keep.includes(k)) await removeRawKey(k);
  if (!keep.length) shardCache.delete(key);
}

async function writeSharded(key: string, pieces: string[]) {
  if (pieces.length < 2) {
    await writeOne(key, pieces.join(""));
    await dropShards(key, []);
    return;
  }
  const t0 = Date.now();
  const m = await getMaster(true).catch(() => null);
  if (!m) {
    await writeOne(key, pieces.join(""));
    await dropShards(key, []);
    return;
  }
  let prev = shardCache.get(key);
  let oldKeys = prev?.keys;
  if (!prev) {
    // لا ذاكرة لما كُتب سابقًا: نقرأ الفهرس القديم (إن وُجد) لنحذف قطعه اليتيمة بعد النجاح
    const old = await readRaw(key).catch(() => null);
    if (old && old.startsWith(SHARD_PREFIX)) {
      try {
        oldKeys = JSON.parse(old.slice(SHARD_PREFIX.length)).keys;
      } catch {}
    }
  }
  const gen = `${Date.now().toString(36)}${(shardSeq++).toString(36)}`;
  const keys: string[] = [];
  let written = 0;
  for (let i = 0; i < pieces.length; i++) {
    if (prev && prev.pieces[i] === pieces[i] && prev.keys[i]) {
      keys.push(prev.keys[i]);
      continue;
    }
    const k = `${key}#${gen}.${i}`;
    let sealed: string;
    try {
      sealed = sealFast(pieces[i], m, hex(Crypto.getRandomBytes(24)));
    } catch {
      sealed = seal(pieces[i], m, hex(Crypto.getRandomBytes(16)));
    }
    await writeRaw(k, sealed);
    keys.push(k);
    written++;
  }
  await writeRaw(key, SHARD_PREFIX + JSON.stringify({ v: 1, keys }));
  for (const k of oldKeys ?? []) if (!keys.includes(k)) await removeRawKey(k);
  shardCache.set(key, { pieces, keys });
  const ms = Date.now() - t0;
  if (ms >= 50) perfRecord(`حفظ مقسَّم ${key}`, ms, `${written}/${pieces.length} قطعة`);
}

function flush(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  firstPendingAt = 0;
  chain = chain.then(async () => {
    const entries = Array.from(pending.entries());
    for (const [k, v] of entries) {
      // قد تُحدَّث القيمة أثناء الانتظار؛ نكتب الأحدث ونحذف من الطابور فقط إن لم تتغيّر
      try {
        if (typeof v === "object") {
          await writeSharded(k, v.pieces());
          if (pending.get(k) === v) pending.delete(k);
          continue;
        }
        const s0 = Date.now();
        const text = resolvePending(v);
        const sMs = Date.now() - s0;
        if (sMs >= 30) perfRecord(`تسلسل ${k}`, sMs, `${Math.round(text.length / 1024)}ك`);
        await writeOne(k, text);
        await dropShards(k, []);
        if (pending.get(k) === v) pending.delete(k);
      } catch (e) {
        console.warn("secureStore: write failed", k, (e as Error)?.message);
      }
    }
    if (pending.size && !timer) timer = setTimeout(() => void flush(), 2000);
  });
  return chain;
}

function schedule() {
  const now = Date.now();
  if (!firstPendingAt) firstPendingAt = now;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flush(), flushDelay(now, firstPendingAt));
}

let hooked = false;
function hook() {
  if (hooked) return;
  hooked = true;
  AppState.addEventListener("change", (s) => {
    if (s !== "active") void flush();
  });
}

/** يقرأ قيمة (مشفّرة أو قديمة) دون أي كتابة جانبية ودون إنشاء مفتاح. للودجات التي تعمل والتطبيق مغلق. */
export async function peekSecure(key: string): Promise<string | null> {
  const raw = await readRaw(key);
  if (raw != null && raw.startsWith(SHARD_PREFIX)) {
    const m0 = await getMaster(false);
    if (!m0) return null;
    try {
      return (await readShardedRetry(key, raw, m0)).text;
    } catch {
      return null;
    }
  }
  if (raw == null || !isSealed(raw)) return raw;
  const m = await getMaster(false);
  if (!m) return null;
  try {
    return open(raw, m);
  } catch {
    return null;
  }
}

export const secureStateStorage = {
  getItem: async (key: string): Promise<string | null> => {
    hook();
    const queued = pending.get(key);
    if (queued !== undefined) return resolvePending(queued);
    const r0 = Date.now();
    const raw = await readRaw(key);
    const readMs = Date.now() - r0;
    if (raw == null) return null;
    if (raw.startsWith(SHARD_PREFIX)) {
      try {
        const m = await getMaster(false);
        if (!m) throw new Error("no key");
        const d0 = Date.now();
        const r = await readShardedRetry(key, raw, m);
        shardCache.set(key, { pieces: r.pieces, keys: r.keys });
        const ms = Date.now() - d0;
        if (ms >= 50 || readMs >= 50) perfRecord(`فك تشفير ${key}`, ms, `${Math.round(r.text.length / 1024)}ك • ${r.keys.length} قطعة • قراءة ${readMs}`);
        return r.text;
      } catch (e) {
        console.warn("secureStore: unreadable shards", key, (e as Error)?.message);
        await AsyncStorage.setItem(`${key}.unreadable`, raw).catch(() => undefined);
        return null;
      }
    }
    if (!isSealed(raw)) {
      // بيانات قديمة غير مشفّرة: نقرؤها ونعيد حفظها مشفّرة
      pending.set(key, raw);
      schedule();
      return raw;
    }
    try {
      const m = await getMaster(false);
      if (!m) throw new Error("no key");
      const d0 = Date.now();
      const phases: string[] = [];
      const plain = open(raw, m, (l, ms) => phases.push(`${l} ${ms}`));
      if (!plain) throw new Error("empty");
      const openMs = Date.now() - d0;
      if (openMs >= 50 || readMs >= 50)
        perfRecord(
          `فك تشفير ${key}`,
          openMs,
          `${Math.round(plain.length / 1024)}ك • ${raw.startsWith("enc2:") ? "enc2" : "enc1"} • قراءة SQLite ${readMs}${phases.length ? ` • ${phases.join(" • ")}` : ""}`,
        );
      return plain;
    } catch (e) {
      console.warn("secureStore: unreadable", key, (e as Error)?.message);
      await AsyncStorage.setItem(`${key}.unreadable`, raw).catch(() => undefined);
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    hook();
    pending.set(key, value);
    schedule();
  },
  /** كـ setItem لكن النص يُنتَج عند التفريغ لا الآن (انظر storage.ts) */
  setItemLazy: (key: string, make: () => string): void => {
    hook();
    pending.set(key, make);
    schedule();
  },
  /** كـ setItemLazy لكن القيمة تُنتَج قطعًا (انظر shardJson.ts) فيُعاد تشفير ما تغيّر منها فقط */
  setItemPieces: (key: string, make: () => string[]): void => {
    hook();
    pending.set(key, { pieces: make });
    schedule();
  },
  removeItem: async (key: string): Promise<void> => {
    pending.delete(key);
    const sc = shardCache.get(key);
    if (sc) {
      for (const k of sc.keys) await removeRawKey(k);
      shardCache.delete(key);
    }
    await kvRemove(key).catch(() => undefined);
    await AsyncStorage.removeItem(key);
  },
};

/** يفرّغ الكتابات المؤجَّلة الآن (قبل التصدير أو الاستعادة) */
export const flushSecure = flush;

/**
 * تشفير/فك نص بمفتاح الجهاز (Keystore) لملفات كبيرة مثل صور المرضى.
 * يرمي إن تعذّر المفتاح: لا نحفظ صورة بلا تشفير أبدًا (بخلاف نصوص الحالة التي تُكتب خامًا ثم تُعاد مشفّرة).
 */
export async function sealWithDeviceKey(plain: string): Promise<string> {
  const m = await getMaster(true);
  if (!m) throw new Error("device key unavailable");
  return seal(plain, m, hex(Crypto.getRandomBytes(16)));
}

export async function openWithDeviceKey(sealed: string): Promise<string> {
  const m = await getMaster(false);
  if (!m) throw new Error("device key unavailable");
  return open(sealed, m);
}

/**
 * مسح كل ما خُزّن على الجهاز (G1): يلغي الكتابات المؤجَّلة، يفرّغ SQLite وAsyncStorage، ثم يحذف المفتاح الرئيسي من Keystore
 * (فلو بقي أي أثر مشفّر لا يُفتح). لا يُستدعى إلا من eraseAll بعد تصفير المتاجر في الذاكرة.
 */
export async function eraseAllSecure(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  firstPendingAt = 0;
  pending.clear();
  await chain.catch(() => undefined); // كتابة جارية الآن تنتهي قبل المسح
  pending.clear();
  shardCache.clear();
  await kvClear().catch(() => undefined);
  await AsyncStorage.clear().catch(() => undefined);
  masterCache = null;
  await SecureStore.deleteItemAsync(KEY_NAME).catch(() => undefined);
}
