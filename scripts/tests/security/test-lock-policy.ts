/** سياسة قفل التطبيق: npx --yes tsx scripts/tests/security/test-lock-policy.ts */
import { DEFAULT_LOCK_DELAY_SEC, LOCK_DELAYS, normalizeLockDelay, shouldLock } from "../../../src/lib/security/lockPolicy";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const T = 1_000_000;

eq("الافتراضي = السلوك القديم (30 ثانية)", DEFAULT_LOCK_DELAY_SEC, 30);
eq("الافتراضي ضمن الخيارات", LOCK_DELAYS.some((d) => d.sec === DEFAULT_LOCK_DELAY_SEC), true);
eq("لم يُسجَّل غياب ← لا قفل", shouldLock(null, T, 30), false);
eq("غياب أقل من المهلة ← لا قفل", shouldLock(T, T + 29_000, 30), false);
eq("غياب أطول من المهلة ← قفل", shouldLock(T, T + 31_000, 30), true);
eq("عند المهلة بالضبط ← لا قفل (كالسلوك القديم)", shouldLock(T, T + 30_000, 30), false);
eq("فورًا (0): يقفل حتى لو رجع في الحال", shouldLock(T, T, 0), true);
eq("5 دقائق: بعد 4 دقائق لا قفل", shouldLock(T, T + 240_000, 300), false);
eq("5 دقائق: بعد 6 دقائق قفل", shouldLock(T, T + 360_000, 300), true);
eq("15 دقيقة: بعد ساعة قفل", shouldLock(T, T + 3_600_000, 900), true);
eq("ساعة رجعت للوراء ← قفل احتياطًا", shouldLock(T, T - 5_000, 900), true);
eq("قيمة غير معروفة ← الافتراضي: 31 ثانية تقفل", shouldLock(T, T + 31_000, 12345), true);
eq("غير مضبوطة (undefined) ← الافتراضي: 10 ثوان لا تقفل", shouldLock(T, T + 10_000, undefined), false);
eq("نص بدل رقم ← الافتراضي", normalizeLockDelay("0"), 30);
eq("NaN وسالب ← الافتراضي", [normalizeLockDelay(NaN), normalizeLockDelay(-1)], [30, 30]);
eq("كل الخيارات تُقبل كما هي", LOCK_DELAYS.map((d) => normalizeLockDelay(d.sec)), LOCK_DELAYS.map((d) => d.sec));
eq("الخيارات مرتبة تصاعديًا بلا تكرار", LOCK_DELAYS.every((d, i) => i === 0 || d.sec > LOCK_DELAYS[i - 1].sec), true);

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات القفل نجحت");
