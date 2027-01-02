/**
 * تشفير/فك ذهابًا وإيابًا: npx --yes tsx scripts/tests/security/test-crypto.ts
 * يغطي `vault.ts` (تخزين محلي) و`cryptoText.ts` (نسخ احتياطية بكلمة مرور).
 * يحوي «نسخًا مجمّدة» أُنتجت بالكود الحالي: أي تغيير يجعلها لا تُفتح يعني أن النسخ القديمة عند المستخدمين ستضيع.
 * الشرط: `npm install` (crypto-js). `expo-crypto` يُستبدل هنا بمولّد حتمي.
 */
import Module from "module";
import { createDecipheriv, createHmac } from "crypto";

const M: any = Module;
const origLoad = M._load;
let counter = 0;
M._load = function (req: string, ...rest: any[]) {
  if (req === "expo-crypto") return { getRandomBytes: (n: number) => new Uint8Array(n).map((_, i) => (i + 1 + counter * 7) & 255) };
  return origLoad.call(this, req, ...rest);
};
const { encryptBackupText, decryptBackupText, isEncryptedBackupText, reencryptBackupText } = require("../../../src/lib/security/cryptoText");
const { seal, sealFast, open, isSealed, VAULT_PREFIX, VAULT2_PREFIX, utf8Encode, utf8Decode, b64Encode, b64Decode } = require("../../../src/lib/security/vault");

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const throws = (fn: () => unknown) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

const MASTER = "00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff";
const MASTER2 = "ff".repeat(32);
const IV = "0102030405060708090a0b0c0d0e0f10";
const big = JSON.stringify({ patients: Array.from({ length: 400 }, (_, i) => ({ id: `p${i}`, name: `مريض ${i} ✓`, note: "ضرس العقل 🦷".repeat(5) })) });
const samples = ["a", "مريض: أحمد — 16", "{\"x\":[1,2,3],\"ar\":\"نسخة\"}", "سطر1\nسطر2\r\n\ttab", "😀🦷 emoji", " ".repeat(15), "x".repeat(16), "x".repeat(17), big];

// ───────── vault ─────────
for (const s of samples) {
  const sealed = seal(s, MASTER, IV);
  eq(`vault ذهاب وإياب (${s.length} حرفًا)`, open(sealed, MASTER), s);
}
eq("vault: الصيغة enc1:<iv>.<ct>.<mac>", /^enc1:[0-9a-f]{32}\.[A-Za-z0-9+/=]+\.[0-9a-f]{64}$/.test(seal("x", MASTER, IV)), true);
eq("vault: isSealed", [isSealed(seal("x", MASTER, IV)), isSealed("plain"), VAULT_PREFIX], [true, false, "enc1:"]);
eq("vault: iv مختلف ← نص مشفّر مختلف", seal("x", MASTER, IV) !== seal("x", MASTER, "f".repeat(32)), true);

const V_FROZEN = "enc1:0102030405060708090a0b0c0d0e0f10.EnbkRT9uAU0LF8p6gAHK91mbjKJjJFcGzMapOcUNzMg=.97ec9bbca9aa34687aa9aa41d9b5ee31c4b5f59140c9163daab44a32163f7111";
eq("vault: نسخة مجمّدة قديمة تُفتح", open(V_FROZEN, MASTER), "مريض: أحمد — 16");
eq("vault: الإنتاج الحالي يطابق المجمّد حرفيًا (الصيغة لم تتغيّر)", seal("مريض: أحمد — 16", MASTER, IV), V_FROZEN);
{
  // تحقق مستقل بـ node:crypto (AES-256-CBC + HMAC) لا بـ crypto-js: يثبت أن الصيغة معيارية
  const [iv, ct, mac] = V_FROZEN.slice(5).split(".");
  const master = Buffer.from(MASTER, "hex");
  // crypto-js: HmacSHA256("enc", master) ← الرسالة "enc" والمفتاح master
  const encKey = createHmac("sha256", master).update("enc").digest();
  const macKey = createHmac("sha256", master).update("mac").digest();
  eq("node:crypto: MAC صحيح", createHmac("sha256", macKey).update(`${iv}.${ct}`).digest("hex"), mac);
  const d = createDecipheriv("aes-256-cbc", encKey, Buffer.from(iv, "hex"));
  eq("node:crypto: فك AES-256-CBC يعطي النص الأصلي", Buffer.concat([d.update(Buffer.from(ct, "base64")), d.final()]).toString("utf8"), "مريض: أحمد — 16");
}
eq("vault: مفتاح خاطئ يُرفض", throws(() => open(seal("سري", MASTER, IV), MASTER2)), true);
{
  const s = seal("سري جدًا", MASTER, IV);
  const [iv, ct, mac] = s.slice(5).split(".");
  const flip = (t: string) => (t[0] === "A" ? "B" : "A") + t.slice(1);
  eq("vault: تعديل النص المشفّر يُرفض", throws(() => open(`enc1:${iv}.${flip(ct)}.${mac}`, MASTER)), true);
  eq("vault: تعديل iv يُرفض", throws(() => open(`enc1:${flip(iv)}.${ct}.${mac}`, MASTER)), true);
  eq("vault: تعديل mac يُرفض", throws(() => open(`enc1:${iv}.${ct}.${flip(mac)}`, MASTER)), true);
  eq("vault: بنية ناقصة تُرفض", throws(() => open(`enc1:${iv}.${ct}`, MASTER)), true);
  eq("vault: نص غير مختوم يُرفض", throws(() => open("plain", MASTER)), true);
}

// ───────── vault enc2 (XChaCha20-Poly1305) ─────────
const NONCE = "0102030405060708090a0b0c0d0e0f101112131415161718";
for (const s of samples) {
  const sealed = sealFast(s, MASTER, NONCE);
  eq(`enc2 ذهاب وإياب (${s.length} حرفًا)`, open(sealed, MASTER), s);
}
eq("enc2: الصيغة enc2:<nonce48>.<ct>", /^enc2:[0-9a-f]{48}\.[A-Za-z0-9+/=]+$/.test(sealFast("x", MASTER, NONCE)), true);
eq("enc2: isSealed وبادئته", [isSealed(sealFast("x", MASTER, NONCE)), VAULT2_PREFIX], [true, "enc2:"]);
eq("enc2: nonce مختلف ← نص مختلف", sealFast("x", MASTER, NONCE) !== sealFast("x", MASTER, "f".repeat(48)), true);
const V2_FROZEN = sealFast("مريض: أحمد — 16", MASTER, NONCE);
eq("enc2: نسخة مجمّدة تُفتح (إن تغيّرت الصيغة تضيع البيانات)", open("enc2:0102030405060708090a0b0c0d0e0f101112131415161718.jzMGjVb30kLj4fxxrHhTuoxIxyAresbW61/sSUf8DE5zpN+g9JTSJ3I=", MASTER), "مريض: أحمد — 16");
void V2_FROZEN;
eq("enc2: مفتاح خاطئ يُرفض", throws(() => open(sealFast("سري", MASTER, NONCE), MASTER2)), true);
{
  const s = sealFast("سري جدًا", MASTER, NONCE);
  const [nonce, ct] = s.slice(5).split(".");
  const flip = (t: string) => (t[0] === "A" ? "B" : "A") + t.slice(1);
  eq("enc2: تعديل النص المشفّر يُرفض", throws(() => open(`enc2:${nonce}.${flip(ct)}`, MASTER)), true);
  eq("enc2: تعديل nonce يُرفض", throws(() => open(`enc2:${flip(nonce)}.${ct}`, MASTER)), true);
  eq("enc2: بنية ناقصة تُرفض", throws(() => open(`enc2:${nonce}`, MASTER)), true);
  eq("enc2: nonce بطول خاطئ يُرفض", throws(() => open(`enc2:${nonce.slice(2)}.${ct}`, MASTER)), true);
  eq("enc2: base64 تالف يُرفض", throws(() => open(`enc2:${nonce}.@@@@`, MASTER)), true);
  eq("enc2: nonce خاطئ الطول عند التشفير يُرفض", throws(() => sealFast("x", MASTER, "00")), true);
}
{
  // الترحيل: قيمة enc1 قديمة تُفتح ثم تُعاد enc2 بنفس المحتوى
  const old = seal("مريض: أحمد — 16", MASTER, IV);
  const again = sealFast(open(old, MASTER), MASTER, NONCE);
  eq("ترحيل enc1 ← enc2 يحفظ المحتوى", [old.startsWith("enc1:"), again.startsWith("enc2:"), open(again, MASTER)], [true, true, "مريض: أحمد — 16"]);
}
{
  // أدوات الترميز: UTF-8 يدويًا يطابق TextEncoder، وbase64 بالحلقة يطابق الأصلي
  const strs = ["", "a", "مريض أحمد", "😀🦷 emoji", "\ud800 منفرد", "x".repeat(20000), big];
  for (const t of strs) {
    const enc = utf8Encode(t);
    const ok = utf8Decode(enc) === t && (t.includes("\ud800") || Buffer.from(enc).equals(Buffer.from(t, "utf8")));
    if (!ok) failed++;
    console.log(`${ok ? "✓" : "✗"} utf8 يدوي (${t.length} حرفًا)`);
  }
  const raw = new Uint8Array(100_003).map((_, i) => (i * 31 + 7) & 255);
  for (const n of [0, 1, 2, 3, 4, 5, 100_003]) {
    const part = raw.subarray(0, n);
    const a = b64Encode(part), b = b64Encode(part, true);
    const ok = a === b && a === Buffer.from(part).toString("base64") && Buffer.from(b64Decode(a, true)).equals(Buffer.from(part)) && Buffer.from(b64Decode(a)).equals(Buffer.from(part));
    if (!ok) failed++;
    console.log(`${ok ? "✓" : "✗"} base64 أصلي = حلقة JS (${n} بايت)`);
  }
}

// ───────── cryptoText (النسخ الاحتياطية) ─────────
const PW = "كلمة-سر-123";
for (const s of samples) {
  const f = encryptBackupText(s, PW);
  const r = decryptBackupText(f, PW);
  eq(`نسخة: ذهاب وإياب (${s.length} حرفًا)`, r.ok ? r.plain : r, s);
}
{
  const f = encryptBackupText("بيانات", PW);
  const j = JSON.parse(f);
  eq("نسخة: الحقول", [j.app, j.enc, j.kdf, j.iter, j.salt.length, j.iv.length], ["dentist-planner-backup", 1, "pbkdf2-sha256", 10000, 32, 32]);
  eq("نسخة: isEncryptedBackupText", [isEncryptedBackupText(f), isEncryptedBackupText("{}"), isEncryptedBackupText("ليس json")], [true, false, false]);
  counter++;
  eq("نسخة: ملح/iv جديدان في كل مرة ← ملف مختلف", encryptBackupText("بيانات", PW) !== f, true);
  eq("نسخة: كلمة خاطئة", decryptBackupText(f, "غلط"), { ok: false, error: "كلمة المرور خاطئة أو الملف تالف." });
  eq("نسخة: كلمة فارغة خاطئة", decryptBackupText(f, "").ok, false);
  const bad = (k: string, v: unknown) => decryptBackupText(JSON.stringify({ ...j, [k]: v }), PW).ok;
  eq("نسخة: تعديل ct يُرفض", bad("ct", (j.ct[0] === "A" ? "B" : "A") + j.ct.slice(1)), false);
  eq("نسخة: تعديل iv يُرفض", bad("iv", (j.iv[0] === "a" ? "b" : "a") + j.iv.slice(1)), false);
  eq("نسخة: تعديل salt يُرفض", bad("salt", (j.salt[0] === "a" ? "b" : "a") + j.salt.slice(1)), false);
  eq("نسخة: تعديل mac يُرفض", bad("mac", (j.mac[0] === "a" ? "b" : "a") + j.mac.slice(1)), false);
  eq("نسخة: iter صغير جدًا يُرفض (تخفيض التكرارات)", bad("iter", 1), false);
  eq("نسخة: iter ضخم يُرفض (تجميد الواجهة)", bad("iter", 10_000_000), false);
  eq("نسخة: iter غير صحيح يُرفض", bad("iter", "abc"), false);
  eq("نسخة: json فاسد", decryptBackupText("{", PW), { ok: false, error: "الملف ليس نسخة صالحة." });
  eq("نسخة: ملف غريب", decryptBackupText(JSON.stringify({ app: "x", enc: 1, ct: "a" }), PW), { ok: false, error: "هذا الملف ليس نسخة مشفّرة من Dentist Planner." });
}
{
  // قاعدة معروفة: النص الفارغ يُشفَّر لكنه يُرفض عند الفك (plain فارغ = «تعذّر فك التشفير»). النسخ الحقيقية JSON فلا تكون فارغة.
  eq("نسخة: نص فارغ لا يُفك (سلوك موثّق)", decryptBackupText(encryptBackupText("", PW), PW), { ok: false, error: "تعذّر فك التشفير." });
}
const B_FROZEN =
  '{"app":"dentist-planner-backup","enc":1,"kdf":"pbkdf2-sha256","iter":10000,"salt":"0102030405060708090a0b0c0d0e0f10","iv":"0102030405060708090a0b0c0d0e0f10","ct":"a5SiCPmQw5EGIZE5UHoyIAdh68gVRWRyGBpGggCkYGo=","mac":"f79b4d9fda6c00e7796ffd9025b01db272c4cb19a6ffe384d210b29472764e84"}';
{
  const r = decryptBackupText(B_FROZEN, "كلمة-سر-123");
  eq("نسخة: ملف مجمّد قديم يُفتح", r.ok ? r.plain : r, 'نسخة قديمة ✓ {"a":1}');
  counter = 0;
  eq("نسخة: الإنتاج الحالي (بعشوائية ثابتة) يطابق المجمّد حرفيًا", encryptBackupText('نسخة قديمة ✓ {"a":1}', "كلمة-سر-123"), B_FROZEN);
}
{
  // تدوير كلمة المرور: الجديدة تفتح، القديمة لا تفتح، والمحتوى نفسه، والملح/iv جديدان
  const plain = '{"patients":["أحمد 🦷"]}';
  const old = encryptBackupText(plain, "كلمة-قديمة-123");
  counter = 5;
  const r = reencryptBackupText(old, "كلمة-قديمة-123", "كلمة-جديدة-456");
  eq("تدوير: ينجح", r.ok, true);
  if (r.ok) {
    const n = decryptBackupText(r.text, "كلمة-جديدة-456");
    eq("تدوير: الجديدة تفتح المحتوى نفسه", n.ok ? n.plain : n, plain);
    eq("تدوير: القديمة لا تفتح الملف الجديد", decryptBackupText(r.text, "كلمة-قديمة-123").ok, false);
    eq("تدوير: الملف القديم يبقى يُفتح بقديمته", decryptBackupText(old, "كلمة-قديمة-123").ok, true);
    eq("تدوير: ملح وiv جديدان", [JSON.parse(r.text).salt !== JSON.parse(old).salt, JSON.parse(r.text).iv !== JSON.parse(old).iv], [true, true]);
  }
  eq("تدوير: كلمة قديمة خاطئة تُرفض", reencryptBackupText(old, "خاطئة-خاطئة", "كلمة-جديدة-456").ok, false);
  eq("تدوير: جديدة قصيرة تُرفض", reencryptBackupText(old, "كلمة-قديمة-123", "قصيرة").ok, false);
  eq("تدوير: جديدة مطابقة للقديمة تُرفض", reencryptBackupText(old, "كلمة-قديمة-123", "كلمة-قديمة-123").ok, false);
}

console.log(failed ? `\n${failed} فشل` : "\nكل اختبارات التشفير نجحت");
process.exit(failed ? 1 : 0);
