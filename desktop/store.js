// تخزين المرحلة 2: ملف لكل مفتاح بكتابة ذرّية، وأسرار مشفّرة عبر دوال تُمرَّر (safeStorage/DPAPI في Electron).
// وحدة Node نقية بلا اعتماد على electron حتى تُختبر خارج ويندوز.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const KEY_RE = /^[A-Za-z0-9_.:\-]{1,200}$/;
const MAX = 64 * 1024 * 1024;

const FILE_RE = /^[0-9a-f]{64}\.kv$|^secrets\.json$/;
function inspect(srcDir) {
  let m;
  try {
    m = JSON.parse(fs.readFileSync(path.join(srcDir, "MANIFEST.json"), "utf8"));
  } catch {
    throw new Error("هذا ليس مجلد نسخة احتياطية (اختر مجلدًا باسم تاريخ مثل 2026-12-16_10-00-00)");
  }
  if (!m || !Array.isArray(m.files) || m.files.length === 0 || !m.files.every((n) => typeof n === "string" && FILE_RE.test(n))) throw new Error("بيان النسخة غير صالح");
  const h = crypto.createHash("sha256");
  for (const n of [...m.files].sort()) {
    let buf;
    try {
      buf = fs.readFileSync(path.join(srcDir, n));
    } catch {
      throw new Error("النسخة ناقصة: ملف مفقود");
    }
    h.update(n).update(buf);
  }
  if (h.digest("hex") !== m.hash) throw new Error("النسخة تالفة أو عُدّلت: لن تُستعاد");
  return { at: m.at, files: m.files };
}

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
    // نسخة احتياطية دورية لمجلد البيانات (ملفات مشفّرة كما هي) داخل rootDir/<تاريخ>. تُتخطّى إن لم يتغيّر شيء، ويُحتفَظ بآخر `keep` نسخة.
    // تُستعاد على الحساب نفسه في ويندوز فقط (المفتاح الرئيسي مرتبط بحماية الحساب)؛ تحمي من الحذف والتلف، لا من ضياع الجهاز.
    backupTo: (rootDir, { keep = 14, now = new Date() } = {}) => {
      const names = fs.readdirSync(dir).filter((f) => f.endsWith(".kv") || f === "secrets.json");
      if (names.length === 0) return { created: false, reason: "empty" };
      const h = crypto.createHash("sha256");
      for (const n of names.sort()) h.update(n).update(fs.readFileSync(path.join(dir, n)));
      const hash = h.digest("hex");
      fs.mkdirSync(rootDir, { recursive: true });
      const existing = fs.readdirSync(rootDir).filter((d) => /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/.test(d)).sort();
      const last = existing[existing.length - 1];
      if (last) {
        try {
          if (JSON.parse(fs.readFileSync(path.join(rootDir, last, "MANIFEST.json"), "utf8")).hash === hash) return { created: false, reason: "unchanged" };
        } catch {}
      }
      const p2 = (n) => String(n).padStart(2, "0");
      const stamp = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}_${p2(now.getHours())}-${p2(now.getMinutes())}-${p2(now.getSeconds())}`;
      const tmp = path.join(rootDir, stamp + ".partial");
      fs.rmSync(tmp, { recursive: true, force: true });
      fs.mkdirSync(tmp);
      for (const n of names) fs.copyFileSync(path.join(dir, n), path.join(tmp, n));
      fs.writeFileSync(path.join(tmp, "MANIFEST.json"), JSON.stringify({ at: now.toISOString(), hash, files: names }));
      fs.renameSync(tmp, path.join(rootDir, stamp));
      const all = [...existing, stamp].sort();
      for (const d of all.slice(0, Math.max(0, all.length - keep))) fs.rmSync(path.join(rootDir, d), { recursive: true, force: true });
      return { created: true, dir: path.join(rootDir, stamp) };
    },
    // يتحقق من نسخة احتياطية (بيان + أسماء ملفات + بصمة المحتوى) ويعيد معلوماتها، أو يرمي خطأ بسبب مفهوم
    inspectBackup: (srcDir) => inspect(srcDir),
    // استبدال بيانات البرنامج بنسخة احتياطية. تُحفَظ الحالية أولًا في safetyRoot/before-restore-<تاريخ>.
    // استدعِها بعد إغلاق نوافذ البرنامج حتى لا يكتب بعدها شيئًا فوق المستعاد.
    restoreFrom: (srcDir, safetyRoot, { now = new Date() } = {}) => {
      const info = inspect(srcDir);
      const current = fs.readdirSync(dir).filter((f) => f.endsWith(".kv") || f === "secrets.json");
      let safety = null;
      if (current.length) {
        const p2 = (n) => String(n).padStart(2, "0");
        safety = path.join(safetyRoot, `before-restore-${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}_${p2(now.getHours())}-${p2(now.getMinutes())}-${p2(now.getSeconds())}`);
        fs.mkdirSync(safety, { recursive: true });
        for (const n of current) fs.copyFileSync(path.join(dir, n), path.join(safety, n));
      }
      // انسخ إلى ملفات مؤقتة أولًا: فشل النسخ لا يمسّ البيانات الحالية
      for (const n of info.files) fs.copyFileSync(path.join(srcDir, n), path.join(dir, n + ".restore"));
      for (const n of current) fs.rmSync(path.join(dir, n), { force: true });
      for (const n of info.files) fs.renameSync(path.join(dir, n + ".restore"), path.join(dir, n));
      return { restored: info.files.length, safety };
    },
    secretGet: (k) => {
      fileOf(k);
      const enc = readSecrets()[k];
      return enc == null ? null : decrypt(enc);
    },
    secretSet: (k, v) => {
      fileOf(k);
      if (typeof v !== "string" || v.length > 100000) throw new Error("سر غير صالح");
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
