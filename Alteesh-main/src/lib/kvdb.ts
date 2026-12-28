/**
 * مخزن مفتاح/قيمة فوق SQLite (expo-sqlite) لبيانات العيادة المشفّرة.
 * لماذا: AsyncStorage في أندرويد له سقف حجم (~6MB للقاعدة) وكتاباته غير ذرّية عبر المفاتيح؛
 * SQLite بلا هذا السقف وكل كتابة معاملة ذرّية.
 * تُحمَّل الوحدة عند الحاجة: إن غابت (APK قديم) أو فشلت، تُرمى استثناءات يلتقطها secureStore فيعود إلى AsyncStorage.
 */
let dbPromise: Promise<any> | null = null;

function open(): Promise<any> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const SQLite = require("expo-sqlite");
      const db = await SQLite.openDatabaseAsync("dp.db");
      await db.execAsync("PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);");
      return db;
    })().catch((e) => {
      dbPromise = null; // نسمح بإعادة المحاولة لاحقًا
      throw e;
    });
  }
  return dbPromise;
}

export async function kvGet(key: string): Promise<string | null> {
  const db = await open();
  const row = await db.getFirstAsync("SELECT value FROM kv WHERE key = ?", [key]);
  return row ? (row.value as string) : null;
}

export async function kvSet(key: string, value: string): Promise<void> {
  const db = await open();
  await db.runAsync("INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)", [key, value]);
}

export async function kvRemove(key: string): Promise<void> {
  const db = await open();
  await db.runAsync("DELETE FROM kv WHERE key = ?", [key]);
}

/** يمسح كل القيم (مسح الجهاز كاملًا، G1) */
export async function kvClear(): Promise<void> {
  const db = await open();
  await db.runAsync("DELETE FROM kv");
}
