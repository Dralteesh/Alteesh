/**
 * نسخ العدّادات المشفّرة (`lib/countdown/backup.ts`) ذهابًا وإيابًا: npx --yes tsx scripts/test-countdown-backup.ts
 * يحمي قبل أي تعديل على فك AES (`as any` في decryptText، بند 1.3 في ROADMAP-AI.md).
 * الملف المجمّد وُلّد بـ node:crypto لا بـ crypto-js: أي تغيير يجعله لا يُفتح يعني أن نسخ المستخدمين القديمة ستضيع.
 * الشرط: `npm install` (crypto-js). وحدات expo والمتاجر تُستبدل هنا بأخرى وهمية.
 */
import Module from "module";
import { createDecipheriv, createHmac, pbkdf2Sync } from "crypto";

const M: any = Module;
const origLoad = M._load;
let counter = 0;
let imported: { items: any[]; mode: string } | null = null;
const stubs: Record<string, any> = {
  "expo-crypto": { getRandomBytes: (n: number) => new Uint8Array(n).map((_, i) => (i + 1 + counter * 7) & 255) },
  "expo-document-picker": {},
  "expo-file-system/legacy": {},
  "expo-sharing": {},
  "@/lib/countdown/presets": { normalizeCountdown: (x: any) => ({ bg: { kind: "gradient" }, ...x }) },
  "@/lib/countdown/media": { mediaExists: async () => false },
  "@/store/useCountdowns": { useCountdowns: { getState: () => ({ items: [], importItems: (items: any[], mode: string) => (imported = { items, mode }) }) } },
};
M._load = function (req: string, ...rest: any[]) {
  if (req in stubs) return stubs[req];
  return origLoad.call(this, req, ...rest);
};
const { encryptText, decryptText, applyDecrypted } = require("../src/lib/countdown/backup");

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const PW = "كلمة-سر-123";
const big = JSON.stringify({ v: 1, items: Array.from({ length: 200 }, (_, i) => ({ id: `c${i}`, title: `عدّاد ${i} 🦷`, note: "ملاحظة ✓".repeat(4) })) });
const samples = ["a", "عدّاد: العيد — 2027", '{"v":1,"items":[]}', "سطر1\nسطر2\r\n\tتاب", "😀🦷 emoji", " ".repeat(15), "x".repeat(16), "x".repeat(17), big];

for (const s of samples) {
  const r = decryptText(encryptText(s, PW), PW);
  eq(`ذهاب وإياب (${s.length} حرفًا)`, r.ok ? r.plain : r, s);
}
{
  const f = encryptText("بيانات", PW);
  const j = JSON.parse(f);
  eq("الحقول", [j.app, j.enc, j.kdf, j.iter, j.salt.length, j.iv.length], ["dp-countdowns", 1, "pbkdf2-sha256", 10000, 32, 32]);
  counter++;
  eq("ملح/iv جديدان في كل مرة ← ملف مختلف", encryptText("بيانات", PW) !== f, true);
  eq("كلمة خاطئة", decryptText(f, "غلط"), { ok: false, error: "كلمة المرور خاطئة أو الملف تالف." });
  eq("كلمة فارغة خاطئة", decryptText(f, "").ok, false);
  const flip = (t: string, a: string, b: string) => (t[0] === a ? b : a) + t.slice(1);
  const bad = (k: string, v: unknown) => decryptText(JSON.stringify({ ...j, [k]: v }), PW).ok;
  eq("تعديل ct يُرفض", bad("ct", flip(j.ct, "A", "B")), false);
  eq("تعديل iv يُرفض", bad("iv", flip(j.iv, "a", "b")), false);
  eq("تعديل salt يُرفض", bad("salt", flip(j.salt, "a", "b")), false);
  eq("تعديل mac يُرفض", bad("mac", flip(j.mac, "a", "b")), false);
  eq("iter صغير جدًا يُرفض", bad("iter", 1), false);
  eq("iter ضخم يُرفض", bad("iter", 10_000_000), false);
  eq("iter غير صحيح يُرفض", bad("iter", "abc"), false);
  eq("json فاسد", decryptText("{", PW), { ok: false, error: "الملف ليس نسخة صالحة." });
  eq("ملف غريب (تطبيق آخر)", decryptText(JSON.stringify({ ...j, app: "dentist-planner-backup" }), PW), { ok: false, error: "هذا الملف ليس نسخة عدّادات مشفّرة." });
  eq("نص فارغ لا يُفك (سلوك موثّق)", decryptText(encryptText("", PW), PW), { ok: false, error: "تعذّر فك التشفير." });
}

// ملف مجمّد (مولَّد بـ node:crypto): يجب أن يُفتح دائمًا ويطابقه الإنتاج بعشوائية ثابتة
const FROZEN_PLAIN = 'عدّاد ✓ {"a":1}';
const FROZEN =
  '{"app":"dp-countdowns","enc":1,"kdf":"pbkdf2-sha256","iter":10000,"salt":"0102030405060708090a0b0c0d0e0f10","iv":"0102030405060708090a0b0c0d0e0f10","ct":"sE48tRsgvWm0py9tc+mEY5A0iMv3Sb1ZEslt6zCfVlU=","mac":"2e6351087ec177a969a24c4bb4c2ca2b21d423b3076182126f5aedddcc741e71"}';
{
  const r = decryptText(FROZEN, PW);
  eq("ملف مجمّد قديم يُفتح", r.ok ? r.plain : r, FROZEN_PLAIN);
  counter = 0;
  eq("الإنتاج الحالي (بعشوائية ثابتة) يطابق المجمّد حرفيًا", encryptText(FROZEN_PLAIN, PW), FROZEN);
}
{
  // تحقق مستقل بـ node:crypto: الصيغة معيارية (PBKDF2 ← HMAC "enc"/"mac" ← AES-256-CBC + HMAC)
  const j = JSON.parse(encryptText("نص مستقل ✓", PW));
  const master = pbkdf2Sync(Buffer.from(PW, "utf8"), Buffer.from(j.salt, "hex"), j.iter, 32, "sha256");
  const encKey = createHmac("sha256", master).update("enc").digest();
  const macKey = createHmac("sha256", master).update("mac").digest();
  eq("node:crypto: MAC صحيح", createHmac("sha256", macKey).update(`${j.salt}.${j.iv}.${j.ct}`).digest("hex"), j.mac);
  const d = createDecipheriv("aes-256-cbc", encKey, Buffer.from(j.iv, "hex"));
  eq("node:crypto: فك AES يعطي النص الأصلي", Buffer.concat([d.update(Buffer.from(j.ct, "base64")), d.final()]).toString("utf8"), "نص مستقل ✓");
}

// applyDecrypted
(async () => {
  imported = null;
  eq("applyDecrypted: json فاسد", await applyDecrypted("{", "merge"), { error: "المحتوى تالف." });
  eq("applyDecrypted: بلا items", await applyDecrypted('{"v":1}', "merge"), { error: "لا توجد عدّادات في الملف." });
  const plain = JSON.stringify({ v: 1, items: [{ id: "a", bg: { kind: "image", uri: "file:///x.jpg" } }, { bad: true }, { id: "b", bg: { kind: "gradient" } }] });
  const r = await applyDecrypted(plain, "replace");
  eq("applyDecrypted: يتجاهل العنصر بلا id ويعدّ الباقي", r, { count: 2 });
  eq("applyDecrypted: الوضع يمرَّر كما هو", imported && (imported as any).mode, "replace");
  eq("applyDecrypted: خلفية صورة مفقودة تصير تدرّجًا", imported && (imported as any).items[0].bg, { kind: "gradient", gradient: "auto", dim: 0.35 });
  eq("applyDecrypted: التدرّج يبقى", imported && (imported as any).items[1].bg, { kind: "gradient" });

  console.log(failed ? `\n${failed} فشل` : "\nكل اختبارات نسخ العدّادات نجحت");
  process.exit(failed ? 1 : 0);
})();
