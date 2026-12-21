// نسخة احتياطية مشفّرة بكلمة مرور تُنقل بين الأجهزة: scrypt لاشتقاق المفتاح + AES-256-GCM (كشف أي عبث).
const crypto = require("node:crypto");

const KDF = { N: 1 << 15, r: 8, p: 1 };
const derive = (password, salt, kdf) =>
  crypto.scryptSync(String(password).normalize("NFKC"), salt, 32, { N: kdf.N, r: kdf.r, p: kdf.p, maxmem: 256 * 1024 * 1024 });

function seal(obj, password) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", derive(password, salt, KDF), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return JSON.stringify({ app: "planner-backup", v: 1, kdf: KDF, salt: salt.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), ct: ct.toString("base64") });
}

function open(text, password) {
  let b;
  try {
    b = JSON.parse(text);
  } catch {
    throw new Error("هذا ليس ملف نسخة Planner");
  }
  if (!b || b.app !== "planner-backup" || b.v !== 1 || !b.kdf || !b.salt || !b.iv || !b.tag || !b.ct) throw new Error("هذا ليس ملف نسخة Planner");
  // حدّ على كلفة الاشتقاق حتى لا يُستعمل ملف خبيث لإنهاك الجهاز
  if (b.kdf.N > 1 << 17 || b.kdf.r > 16 || b.kdf.p > 4) throw new Error("إعدادات الملف غير مقبولة");
  try {
    const d = crypto.createDecipheriv("aes-256-gcm", derive(password, Buffer.from(b.salt, "base64"), b.kdf), Buffer.from(b.iv, "base64"));
    d.setAuthTag(Buffer.from(b.tag, "base64"));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(b.ct, "base64")), d.final()]).toString("utf8"));
  } catch {
    throw new Error("كلمة المرور خاطئة أو الملف تالف");
  }
}
module.exports = { seal, open };
