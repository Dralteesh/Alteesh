// مخطط اللثة (B18): npx --yes tsx scripts/tests/dental/test-perio.ts
import { readFileSync } from "fs";
import { EMPTY_TOOTH, parsePd, perioStats, sortedTeeth } from "../../../src/lib/dental/perio";
import type { PerioChart, PerioTooth } from "../../../src/types/extras";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const T = (pd: Array<number | null>, bop = false, extra: Partial<PerioTooth> = {}): PerioTooth => ({ pd, bop, ...extra });
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

// ── سن فارغ
const e1 = EMPTY_TOOTH();
eq("السن الفارغ: 6 مواقع فارغة بلا نزف", e1, { pd: [null, null, null, null, null, null], bop: false });
e1.pd[0] = 9;
eq("كل استدعاء ينتج كائنًا جديدًا (لا تشارك حالة)", EMPTY_TOOTH().pd[0], null);

// ── الإحصاءات
eq("مخطط فارغ: أصفار بلا NaN", perioStats({}), { teeth: 0, avg: 0, deepSites: 0, deepPct: 0, bopPct: 0 });
eq("سن بلا قياس ولا نزف لا يُعدّ مقاسًا", perioStats({ "16": EMPTY_TOOTH() }).teeth, 0);
eq("سن بنزف فقط يُعدّ مقاسًا بلا مواقع", perioStats({ "16": T([null, null, null, null, null, null], true) }), { teeth: 1, avg: 0, deepSites: 0, deepPct: 0, bopPct: 1 });

let s = perioStats({ "16": T([3, 3, 3, 3, 3, 3]), "26": T([4, 4, 2, 2, null, null], true) });
eq("عدد الأسنان المقاسة", s.teeth, 2);
eq("المتوسط على المواقع المقاسة فقط (مجموع 30 على 10 مواقع)", near(s.avg, 3), true);
eq("الحدّ 4: ثلاثة ليست عميقة وأربعة عميقة", [s.deepSites, near(s.deepPct, 2 / 10)], [2, true]);
eq("نسبة النزف من الأسنان المقاسة", s.bopPct, 0.5);

s = perioStats({ "11": T([0, 0, 0, 0, 0, 0]) });
eq("العمق صفر قياس صحيح يُحتسب موقعًا", [s.teeth, s.avg, s.deepSites], [1, 0, 0]);
s = perioStats({ "11": T([0, 4, null, null, null, null]) });
eq("الصفر يدخل في المتوسط", s.avg, 2);
eq("سن بتراجع أو حركة فقط يُحسب مقاسًا", [perioStats({ "11": T([null, null, null, null, null, null], false, { rec: 2 }) }).teeth, perioStats({ "11": T([null, null, null, null, null, null], false, { mob: 0 }) }).teeth], [1, 1]);
s = perioStats({ "11": T([3, 3, 3, 3, 3, 3], true), "12": T([null, null, null, null, null, null], false, { rec: 2 }) });
eq("سن التراجع فقط لا يخفّض نسبة النزف ولا المتوسط", [s.teeth, s.bopPct, s.avg], [2, 1, 3]);

// ── تحويل النص إلى عمق
eq("رقم عادي", parsePd("5"), 5);
eq("أرقام عربية", [parsePd("٥"), parsePd("١٢"), parsePd("٠")], [5, 12, 0]);
eq("فاصلة عشرية تُقرَّب", [parsePd("4,4"), parsePd("4.6")], [4, 5]);
eq("حدّا المجال 0 و15 مقبولان", [parsePd("0"), parsePd("15")], [0, 15]);
eq("خارج المجال مرفوض", [parsePd("16"), parsePd("-1")], [null, null]);
eq("فارغ أو مسافات أو نص مرفوض", [parsePd(""), parsePd("   "), parsePd("abc")], [null, null, null]);

// ── ترتيب الأسنان
const chart = (teeth: Record<string, PerioTooth>): PerioChart => ({ id: "c", patientId: "p", date: "2026-12-21", teeth, createdAt: 1 });
eq("ترتيب رقمي للأسنان", sortedTeeth(chart({ "48": T([1, 1, 1, 1, 1, 1]), "11": T([1, 1, 1, 1, 1, 1]), "31": T([1, 1, 1, 1, 1, 1]), "21": T([1, 1, 1, 1, 1, 1]) })), ["11", "21", "31", "48"]);

// ── الشاشة: عدم فقد بيانات
const scr = readFileSync(`${__dirname}/../../../src/app/clinic/perio.tsx`, "utf8");
const FILTER = "Object.fromEntries(Object.entries(editing.teeth).filter(([, t]) => t.bop || t.pd.some((v) => v != null) || t.rec != null || t.mob != null))";
eq("الحفظ يمرّ بنفس المرشّح المرشّح الوحيد", scr.split(FILTER).length - 1, 1);
eq("المرشّح يستعمل != null لا الصدق (كي لا يضيع عمق 0)", !/pd\.some\(Boolean\)|pd\.some\(\(v\) => v\)/.test(scr), true);
eq("لا حفظ بلا سن مقاس", scr.includes('if (!Object.keys(teeth).length) return toast('), true);
eq("التعديل يغيّر الأسنان والتاريخ فقط (الملاحظات باقية)", /updatePerio\(editing\.id, \{ teeth, date: editing\.date \}\)/.test(scr) && !/updatePerio\([^)]*notes/.test(scr), true);
eq("الحذف قابل للتراجع", scr.includes('deleteWithUndo(useExtras, "perioCharts"'), true);

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات اللثة نجحت");
