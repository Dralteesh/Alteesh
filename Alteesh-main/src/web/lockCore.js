// قفل Planner على ويندوز: منطق كلمة المرور فقط (بلا واجهة) حتى يُختبر في Node.
// PBKDF2-SHA256 مع ملح عشوائي؛ ورمز استرداد يُعرض مرة واحدة عند الإنشاء.
const enc = new TextEncoder();
const ITER = 150000;
const MIN_LEN = 6;
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const toHex = (u) => [...u].map((b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (h) => Uint8Array.from(h.match(/../g) || [], (x) => parseInt(x, 16));
const rand = (n) => toHex(crypto.getRandomValues(new Uint8Array(n)));

async function derive(secret, saltHex, iter) {
  const key = await crypto.subtle.importKey("raw", enc.encode(String(secret).normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations: iter }, key, 256);
  return toHex(new Uint8Array(bits));
}
const same = (a, b) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
const normCode = (c) => String(c).toUpperCase().replace(/[^A-Z0-9]/g, "");

function makeRecoveryCode() {
  let out = "";
  while (out.length < 12) {
    for (const b of crypto.getRandomValues(new Uint8Array(24))) {
      if (b < 248 && out.length < 12) out += CODE_CHARS[b % 31]; // 248 = 31*8: بلا انحياز
    }
  }
  return `${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8)}`;
}

function checkPassword(pw) {
  if (typeof pw !== "string" || pw.length < MIN_LEN) return `كلمة المرور ${MIN_LEN} أحرف على الأقل`;
  return null;
}

async function createRecord(password) {
  const bad = checkPassword(password);
  if (bad) throw new Error(bad);
  const code = makeRecoveryCode();
  const [ps, rs] = [rand(16), rand(16)];
  return {
    recoveryCode: code,
    record: { v: 1, iter: ITER, pw: { salt: ps, hash: await derive(password, ps, ITER) }, rec: { salt: rs, hash: await derive(normCode(code), rs, ITER) } },
  };
}
async function verifyPassword(record, pw) {
  return same(await derive(pw, record.pw.salt, record.iter), record.pw.hash);
}
async function verifyRecovery(record, code) {
  return same(await derive(normCode(code), record.rec.salt, record.iter), record.rec.hash);
}
async function withNewPassword(record, password) {
  const bad = checkPassword(password);
  if (bad) throw new Error(bad);
  const salt = rand(16);
  return { ...record, pw: { salt, hash: await derive(password, salt, record.iter) } };
}

// تأخير تصاعدي بعد 5 محاولات خاطئة: 30ث، 60ث، 120ث... حتى 5 دقائق
function createLimiter(now = () => Date.now()) {
  let fails = 0;
  let until = 0;
  return {
    waitMs: () => Math.max(0, until - now()),
    fail: () => {
      fails++;
      if (fails >= 5) until = now() + Math.min(300000, 30000 * 2 ** (fails - 5));
    },
    ok: () => {
      fails = 0;
      until = 0;
    },
  };
}

module.exports = { MIN_LEN, checkPassword, createRecord, verifyPassword, verifyRecovery, withNewPassword, createLimiter, makeRecoveryCode };
