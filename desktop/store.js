// تخزين المرحلة 2: ملف لكل مفتاح بكتابة ذرّية، وأسرار مشفّرة عبر دوال تُمرَّر (safeStorage/DPAPI في Electron).
// وحدة Node نقية بلا اعتماد على electron حتى تُختبر خارج ويندوز.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const KEY_RE = /^[A-Za-z0-9_.:\-]{1,200}$/;
const MAX = 64 * 1024 * 1024;

function createStore(dir, { encrypt, decrypt }) {
  fs.mkdirSync(dir, { recursive: true });
  const fileOf = (k) => {
    if (typeof k !== "string" || !KEY_RE.test(k)) throw new Error("مفتاح غير صالح");
    return path.join(dir, crypto.createHash("sha256").update(k).digest("hex") + ".kv");
  };
  // اكتب في ملف مؤقت ثم بدّل: انقطاع الكهرباء لا يترك ملفًا نصف مكتوب
  const writeAtomic = (f, data) => {
    const tmp = f + ".tmp";
    const fd = fs.openSync(tmp, "w");
    try {
      fs.writeSync(fd, data);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmp, f);
  };
  const readOrNull = (f) => {
    try {
      return fs.readFileSync(f, "utf8");
    } catch (e) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  };

  const secretsFile = path.join(dir, "secrets.json");
  // ملف أسرار تالف لا يُعامَل كفارغ أبدًا: وإلا يُولَّد مفتاح جديد وتصير البيانات القديمة غير مقروءة
  const readSecrets = () => {
    const raw = readOrNull(secretsFile);
    if (raw === null) return {};
    const o = JSON.parse(raw);
    if (!o || typeof o !== "object" || Array.isArray(o)) throw new Error("ملف الأسرار تالف");
    return o;
  };

  return {
    get: (k) => readOrNull(fileOf(k)),
    set: (k, v) => {
      if (typeof v !== "string" || v.length > MAX) throw new Error("قيمة غير صالحة");
      writeAtomic(fileOf(k), v);
    },
    remove: (k) => {
      try {
        fs.unlinkSync(fileOf(k));
      } catch (e) {
        if (e.code !== "ENOENT") throw e;
      }
    },
    secretGet: (k) => {
      fileOf(k);
      const enc = readSecrets()[k];
      return enc == null ? null : decrypt(enc);
    },
    secretSet: (k, v) => {
      fileOf(k);
      if (typeof v !== "string" || v.length > 10000) throw new Error("سر غير صالح");
      const all = readSecrets();
      all[k] = encrypt(v);
      writeAtomic(secretsFile, JSON.stringify(all));
    },
    secretDelete: (k) => {
      fileOf(k);
      const all = readSecrets();
      delete all[k];
      writeAtomic(secretsFile, JSON.stringify(all));
    },
  };
}
module.exports = { createStore };
