// كتالوج التشخيصات (B18): npx --yes tsx scripts/tests/treatment/test-diagnosis-catalog.ts
// يكمّل test-phase2.ts (الذي يغطي makeRecord وplanItemsFor): هنا الكتالوج نفسه وعدم فقد السجلات عند تعديله.
import { readFileSync } from "fs";
import { DEFAULT_DIAGNOSES } from "../../../src/constants/diagnosis";
import { isPlanProcedure } from "../../../src/lib/treatment/clinicLink";
import { diagnosisList, makeRecord, parseOptions, planItemsFor, recordLabel } from "../../../src/lib/treatment/diagnosis";
import type { DiagnosisDef, DiagnosisRecord } from "../../../src/types";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

// ── سلامة الكتالوج الافتراضي
eq("المعرّفات فريدة", new Set(DEFAULT_DIAGNOSES.map((d) => d.id)).size, DEFAULT_DIAGNOSES.length);
eq("الأسماء فريدة (الشاشة ترفض المكرّر)", new Set(DEFAULT_DIAGNOSES.map((d) => d.name.trim())).size, DEFAULT_DIAGNOSES.length);
eq("النوع سنّ أو عام فقط", DEFAULT_DIAGNOSES.every((d) => d.scope === "tooth" || d.scope === "general"), true);
eq("الخيارات بلا تكرار ولا فراغ", DEFAULT_DIAGNOSES.every((d) => !d.options || (new Set(d.options).size === d.options.length && d.options.every((o) => o.trim()))), true);
const bad = DEFAULT_DIAGNOSES.filter((d) => d.procedure && !isPlanProcedure(d.procedure)).map((d) => d.name);
eq("كل إجراء مقترح يُنشئ بند خطة فعلًا", bad, []);
eq("التشخيص العام لا يقترح إجراءً (لا بند لكل سنّ)", DEFAULT_DIAGNOSES.filter((d) => d.scope === "general").every((d) => !d.procedure), true);

// ── خيارات فرعية
eq("فاصلة عربية ولاتينية وسطر جديد", parseOptions("سطحي، متوسط,عميق\nشديد"), ["سطحي", "متوسط", "عميق", "شديد"]);
eq("يزيل التكرار والفراغ والمسافات", parseOptions("  أ ، أ ،، ب ،  "), ["أ", "ب"]);
eq("نص فارغ = لا خيارات", parseOptions("   "), []);

// ── تعديل الكتالوج لا يمسّ السجلات المسجّلة سابقًا
const caries = DEFAULT_DIAGNOSES.find((d) => d.id === "dx-caries")!;
const made = makeRecord(caries, { teeth: ["16", "16", "17"], option: "عميق", note: " ألم بارد ", date: "2026-12-01", id: "r1" });
const rec = "record" in made ? made.record : (null as never);
eq("السجل ينسخ اسم التشخيص (لا يعتمد على الكتالوج بعدها)", [rec.name, rec.teeth, rec.option, rec.note], ["تسوس", ["16", "17"], "عميق", "ألم بارد"]);
eq("وسم السجل بعد حذف تعريفه من الكتالوج كما هو", recordLabel(rec), "تسوس (عميق) • 16، 17");
const renamed: DiagnosisDef = { ...caries, name: "نخر سني", options: ["بسيط"] };
eq("إعادة تسمية التعريف لا تغيّر السجل القديم", recordLabel(rec), "تسوس (عميق) • 16، 17");
eq("خيار حُذف من التعريف لا يُقبل في سجل جديد", "record" in makeRecord(renamed, { teeth: ["16"], option: "عميق", date: "2026-12-02", id: "r2" }) && !("option" in (makeRecord(renamed, { teeth: ["16"], option: "عميق", date: "2026-12-02", id: "r2" }) as { record: DiagnosisRecord }).record), true);
eq("اقتراح الخطة لسجل تعريفه محذوف: لا خطأ ولا بنود", planItemsFor(rec, undefined, [], 1, []), { items: [], skipped: 0, reason: "no-procedure" });

// ── قوائم مخصّصة
const custom: DiagnosisDef[] = [{ id: "c1", name: "حالتي", scope: "general" }];
eq("القائمة المخصّصة تحلّ محل الافتراضية بالكامل", diagnosisList(custom), custom);
eq("null والغائب = الافتراضي", [diagnosisList(null) === DEFAULT_DIAGNOSES, diagnosisList(undefined) === DEFAULT_DIAGNOSES], [true, true]);
eq("حذف آخر تشخيص يترك القائمة فارغة (لا تعود الافتراضيات وحدها)", diagnosisList([]), []);
eq("الحقول الاختيارية لا تُضاف فارغة", (() => { const r = makeRecord({ id: "g", name: "جير", scope: "general" }, { teeth: ["11"], date: "2026-12-01", id: "r3", note: "  " }); return "record" in r ? Object.keys(r.record).sort() : []; })(), ["date", "defId", "id", "name"]);

// ── الشاشة (فحص نصي لقواعدها)
const scr = readFileSync(`${__dirname}/../../../src/app/clinic/diagnosis-catalog.tsx`, "utf8");
eq("الاسم الفارغ مرفوض", scr.includes('if (!name) return toast("اكتب اسم التشخيص"'), true);
eq("الاسم المكرّر مرفوض مع استثناء التشخيص نفسه عند تعديله", scr.includes("d.id !== form.id && d.name.trim() === name"), true);
eq("الخيارات والإجراء تُحفظ اختيارية فقط", scr.includes("...(options.length ? { options } : {})") && scr.includes("...(form.procedure ? { procedure: form.procedure } : {})"), true);
eq("الحذف يسأل ويذكر بقاء السجلات السابقة", scr.includes('"حذف التشخيص"') && scr.includes("تبقى التشخيصات المسجّلة سابقًا"), true);
eq("الاستعادة تسأل قبل فقد التعديلات", scr.includes('"استعادة الافتراضي"') && scr.includes("update({ diagnosisCatalog: null })"), true);
eq("الشاشتان تنبّهان حين يكون الكتالوج فارغًا", scr.includes("list.length === 0") && readFileSync(`${__dirname}/../../../src/app/clinic/diagnosis.tsx`, "utf8").includes("catalog.length === 0"), true);
eq("الشاشة لمن يملك صلاحية المرضى للكتابة", scr.includes('withAccess(DiagnosisCatalogScreen, "clinic_patients", true)'), true);

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات كتالوج التشخيصات نجحت");
