/** قوالب الجلسات والوصفات: npx --yes tsx scripts/tests/treatment/test-templates.ts */
import { appendNotes, applyRxTemplate, applySessionTemplate, nameFromText, rxTemplateFrom, sanitizeRxTemplates, sanitizeSessionTemplates, sessionTemplateFrom, uniqueName } from "../../../src/lib/treatment/templates";
import type { RxTemplate, SessionTemplate } from "../../../src/types";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

// ── ملاحظات
eq("ملاحظات فارغة ← نص القالب", appendNotes("", "تخدير موضعي"), "تخدير موضعي");
eq("ملاحظات موجودة ← يُضاف تحتها", appendNotes("المريض متوتر", "تخدير موضعي"), "المريض متوتر\nتخدير موضعي");
eq("النص موجود أصلًا ← لا تكرار", appendNotes("تخدير  موضعي\nحشوة", "تخدير موضعي"), "تخدير  موضعي\nحشوة");
eq("قالب بلا ملاحظات ← لا تغيير", appendNotes("x", undefined), "x");
eq("مسافات القالب فقط ← لا تغيير", appendNotes("x", "   "), "x");

// ── أسماء
eq("اسم جديد", uniqueName("حشوة", []), "حشوة");
eq("اسم مكرر ← (2)", uniqueName("حشوة", [{ name: "حشوة" }]), "حشوة (2)");
eq("اسم مكرر ثلاثًا ← (3)", uniqueName("حشوة", [{ name: "حشوة" }, { name: "حشوة (2)" }]), "حشوة (3)");
eq("التكرار لا يتأثر بالمسافات", uniqueName(" حشوة ", [{ name: "حشوة" }]), "حشوة (2)");
eq("اسم فارغ ← «قالب»", uniqueName("  ", []), "قالب");
eq("اسم من أول سطر", nameFromText("سطر أول\nسطر ثانٍ"), "سطر أول");
eq("اسم من نص طويل ← 24 حرفًا", nameFromText("ا".repeat(60)).length, 24);

// ── قالب جلسة
eq("جلسة بلا ملاحظات ← لا قالب", sessionTemplateFrom("t", "حشوة", "  ", []), null);
eq("اسم القالب = الإجراء", sessionTemplateFrom("t", " حشوة ", " نص ", []), { id: "t", name: "حشوة", procedure: "حشوة", notes: "نص" });
eq("بلا إجراء ← الاسم من الملاحظات", sessionTemplateFrom("t", "", "تنظيف وتلميع\nتفاصيل", [])?.name, "تنظيف وتلميع");
eq("بلا إجراء ← procedure غير معرّف", sessionTemplateFrom("t", "", "نص", [])?.procedure, undefined);
const st: SessionTemplate = { id: "s", name: "حشوة", procedure: "حشوة", notes: "تخدير موضعي\nكومبوزيت" };
eq("تطبيق قالب جلسة: يضع الإجراء ويضيف الملاحظات", applySessionTemplate({ procedure: "", notes: "" }, st), { procedure: "حشوة", notes: "تخدير موضعي\nكومبوزيت" });
eq("قالب بلا إجراء يُبقي الإجراء الحالي", applySessionTemplate({ procedure: "قلع", notes: "" }, { id: "x", name: "n", notes: "أ" }), { procedure: "قلع", notes: "أ" });
eq("قالب بإجراء يستبدل الحالي", applySessionTemplate({ procedure: "قلع", notes: "" }, st).procedure, "حشوة");

// ── قالب وصفة
eq("وصفة بلا أدوية ← لا قالب", rxTemplateFrom("r", [{ drug: " ", dosage: "x" }], "", []), null);
const r1 = rxTemplateFrom("r", [{ drug: " أموكسيسيلين ", dosage: " 3 مرات " }, { drug: "", dosage: "" }, { drug: "بروفين", dosage: "" }], " بعد الأكل ", []);
eq("قالب وصفة: ينظّف الأسطر ويسمّي من أول دواء", r1, { id: "r", name: "أموكسيسيلين +1", lines: [{ drug: "أموكسيسيلين", dosage: "3 مرات" }, { drug: "بروفين", dosage: "" }], notes: "بعد الأكل" });
eq("دواء واحد ← الاسم بلا +", rxTemplateFrom("r", [{ drug: "بروفين", dosage: "" }], "", [])?.name, "بروفين");
eq("تعليمات فارغة ← undefined", rxTemplateFrom("r", [{ drug: "بروفين", dosage: "" }], "  ", [])?.notes, undefined);

const rt: RxTemplate = r1!;
let a = applyRxTemplate({ lines: [], notes: "" }, rt);
eq("وصفة فارغة ← كل الأسطر", [a.lines.length, a.added, a.notes], [2, 2, "بعد الأكل"]);
a = applyRxTemplate({ lines: [{ drug: "أموكسيسيلين", dosage: "500" }], notes: "" }, rt);
eq("دواء موجود لا يتكرر ولا تُستبدل جرعته", [a.lines, a.added], [[{ drug: "أموكسيسيلين", dosage: "500" }, { drug: "بروفين", dosage: "" }], 1]);
a = applyRxTemplate({ lines: [{ drug: "AMOXICILLIN ", dosage: "" }], notes: "" }, { id: "x", name: "n", lines: [{ drug: "amoxicillin", dosage: "1" }] });
eq("مطابقة الاسم لا تحسّس لحالة الأحرف والمسافات", a.added, 0);
a = applyRxTemplate({ lines: [{ drug: "", dosage: "" }, { drug: "س", dosage: "" }], notes: "" }, rt);
eq("الأسطر الفارغة تمامًا تُحذف عند التطبيق", a.lines.map((l) => l.drug), ["س", "أموكسيسيلين", "بروفين"]);
a = applyRxTemplate({ lines: [], notes: "بعد الأكل" }, rt);
eq("تعليمات مطابقة لا تتكرر", a.notes, "بعد الأكل");

// ── لا تعدّل المدخلات
const cur = { lines: [{ drug: "س", dosage: "" }], notes: "ن" };
const snap = JSON.stringify([cur, rt, st]);
applyRxTemplate(cur, rt);
applySessionTemplate({ procedure: "", notes: "" }, st);
eq("لا تعدّل المدخلات", JSON.stringify([cur, rt, st]), snap);

// ── بيانات تالفة
eq("ليس مصفوفة ← فارغ", [sanitizeSessionTemplates(null), sanitizeRxTemplates({})], [[], []]);
eq("عناصر ناقصة تُسقط", sanitizeSessionTemplates([{ id: "a", name: "ب", notes: "ج" }, { id: 1 }, null, "x", { id: "b", name: "n" }]).map((x) => x.id), ["a"]);
eq("وصفة تالفة الأسطر", sanitizeRxTemplates([{ id: "a", name: "ب", lines: [{ drug: "د", dosage: 5 }, { x: 1 }, null] }, { id: "b", name: "n" }]), [{ id: "a", name: "ب", lines: [{ drug: "د", dosage: "" }], notes: undefined }]);

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات القوالب نجحت");
