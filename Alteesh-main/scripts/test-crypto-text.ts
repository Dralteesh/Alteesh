/**
 * تشفير النسخ الاحتياطية ذهابًا وإيابًا: npx --yes tsx scripts/test-crypto-text.ts
 * يُستبدل expo-crypto بمولّد عشوائي من node (الأصلي لا يعمل خارج الهاتف). يحمي من كسر الصيغة:
 * أي تعديل على cryptoText.ts (مثل إزالة `as any` في فك AES) يجب أن يبقي ملفات اليوم تُفتح.
 */
import Module from "node:module";
import { randomBytes } from "node:crypto";

let seq: Buffer[] | null = null; // بايتات حتمية للمتجه الذهبي
const M = Module as unknown as { _load: (req: string, ...a: unknown[]) => unknown };
const orig = M._load;
M._load = function (this: unknown, req: string, ...a: unknown[]) {
  if (req === "expo-crypto") return { getRandomBytes: (n: number) => new Uint8Array(seq?.length ? seq.shift()!.subarray(0, n) : randomBytes(n)) };
  return orig.call(this, req, ...a);
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { encryptBackupText, decryptBackupText, isEncryptedBackupText, BACKUP_ENC_APP } = require("../src/lib/cryptoText") as typeof import("../src/lib/cryptoText");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { makeBackup, parseBackup } = require("../src/lib/backupFormat") as typeof import("../src/lib/backupFormat");

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const dec = (t: string, p: string) => decryptBackupText(t, p);
const flip = (s: string) => (s[0] === "A" ? "B" : "A") + s.slice(1);

// ── ذهاب وإياب ──
for (const [name, plain] of [
  ["ASCII", "hello world"],
  ["عربي وإيموجي", "د. سعد — مريض 🦷 ١٢٣ \u0000 \n\t"],
  ["حرف واحد", "x"],
  ["16 بايت بالضبط (حد الحشو)", "0123456789abcdef"],
] as const) {
  const r = dec(encryptBackupText(plain, "كلمة-سر ١٢٣"), "كلمة-سر ١٢٣");
  eq(`ذهاب وإياب: ${name}`, r, { ok: true, plain });
}
const big = JSON.stringify({ rows: Array.from({ length: 20000 }, (_, i) => ({ id: `p${i}`, name: "مريض " + i })) });
{
  const r = dec(encryptBackupText(big, "pw"), "pw");
  eq(`ذهاب وإياب: نسخة كبيرة (${(big.length / 1e6).toFixed(1)}MB)`, r.ok && r.plain === big, true);
}

// ── عشوائية ──
const a = encryptBackupText("same", "pw");
const b = encryptBackupText("same", "pw");
eq("ملحان وIV مختلفان في كل تشفير", [JSON.parse(a).salt !== JSON.parse(b).salt, JSON.parse(a).iv !== JSON.parse(b).iv, a !== b], [true, true, true]);
eq("النص المشفّر لا يحوي النص الأصلي", a.includes("same"), false);

// ── رفض ──
eq("كلمة مرور خاطئة", dec(a, "pw2"), { ok: false, error: "كلمة المرور خاطئة أو الملف تالف." });
eq("كلمة مرور فارغة مقابل غير فارغة", dec(a, "").ok, false);
for (const f of ["ct", "iv", "salt", "mac"] as const) {
  const j = JSON.parse(a);
  j[f] = f === "salt" || f === "iv" || f === "mac" ? j[f].replace(/^./, j[f][0] === "a" ? "b" : "a") : flip(j[f]);
  eq(`ملف معدَّل (${f}) يُرفض قبل فك التشفير`, dec(JSON.stringify(j), "pw").ok, false);
}
{
  const j = JSON.parse(a);
  eq("تعديل iter يُرفض (المفتاح يتغيّر)", dec(JSON.stringify({ ...j, iter: j.iter + 1 }), "pw").ok, false);
  for (const it of [0, 999, 1_000_001, 1.5, NaN, "abc", null]) eq(`iter غير صالح (${String(it)})`, dec(JSON.stringify({ ...j, iter: it }), "pw"), { ok: false, error: "إعدادات التشفير غير صالحة." });
  eq("ct غير نصي", dec(JSON.stringify({ ...j, ct: 5 }), "pw").ok, false);
  eq("ليس JSON", dec("{{{", "pw").ok, false);
  eq("تطبيق آخر", dec(JSON.stringify({ ...j, app: "other" }), "pw").ok, false);
  eq("enc غير 1", dec(JSON.stringify({ ...j, enc: 2 }), "pw").ok, false);
}

// ── التعرّف على الملف ──
eq("isEncryptedBackupText: مشفّر", isEncryptedBackupText(a), true);
eq("isEncryptedBackupText: نسخة عادية/نص/تطبيق آخر", [isEncryptedBackupText(JSON.stringify({ app: "dentist-planner", version: 1 })), isEncryptedBackupText("xx"), isEncryptedBackupText(JSON.stringify({ app: "x", enc: 1 }))], [false, false, false]);
eq("اسم التطبيق في الملف", JSON.parse(a).app, BACKUP_ENC_APP);

// ── المتجه الذهبي: ملف أنتجته الصيغة الحالية؛ يجب أن يُفتح دائمًا (نسخ المستخدمين القديمة) ──
const GOLD_PW = "golden-pass-١٢٣";
const GOLD_PLAIN = "نسخة ذهبية — golden 🦷";
const GOLDEN = "{\"app\":\"dentist-planner-backup\",\"enc\":1,\"kdf\":\"pbkdf2-sha256\",\"iter\":10000,\"salt\":\"11111111111111111111111111111111\",\"iv\":\"22222222222222222222222222222222\",\"ct\":\"8Nt8fnO+s5qnF5xnycLcVEF74ZDjgD+AjJMiHFDz/ySR9niYlOB+lK9Irx0GHld9\",\"mac\":\"5d027e5df68516b6f9fbd6ae2657ce7a9484c970a5a21e29233ef1c7586aeec5\"}";
/** لإعادة التوليد عند تغيير الصيغة عمدًا فقط: اجعلها "__GOLDEN__" وشغّل الاختبار ليطبع المتجه */
if ((GOLDEN as string) === "__GOLDEN__") {
  // وضع التوليد: يطبع المتجه ليُلصق أعلاه
  seq = [Buffer.alloc(16, 0x11), Buffer.alloc(16, 0x22)];
  console.log("GOLDEN=" + encryptBackupText(GOLD_PLAIN, GOLD_PW));
  seq = null;
  failed++;
} else {
  eq("متجه ذهبي: ملف بصيغة اليوم يُفتح", dec(GOLDEN, GOLD_PW), { ok: true, plain: GOLD_PLAIN });
  eq("متجه ذهبي: كلمة خاطئة تُرفض", dec(GOLDEN, "x").ok, false);
}

// ── نسخة كاملة: makeBackup ← تشفير ← فك ← parseBackup (مع سجلات النوم) ──
{
  const bk = makeBackup({ events: [{ id: "e1" }] }, { patients: [{ id: "p1", name: "سعد" }] }, [{ id: "al1" }], { theme: "dark" }, {}, new Date(0), [{ id: "s1", date: "2026-12-01", bed: "23:00", wake: "06:00", quality: 4 }]);
  const r = dec(encryptBackupText(JSON.stringify(bk), "pw"), "pw");
  const p = r.ok ? parseBackup(r.plain) : null;
  eq("نسخة كاملة مشفّرة تعود كما هي (مع النوم)", p && p.ok && p.backup.data, bk.data);
}

console.log(failed ? `\n✗ فشل ${failed}` : "\n✓ كل اختبارات التشفير نجحت");
process.exit(failed ? 1 : 0);
