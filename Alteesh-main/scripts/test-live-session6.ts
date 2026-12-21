/**
 * «الجلسة الجارية» — الدفعة 6 (الوصفة داخل الورقة): npx --yes tsx scripts/test-live-session6.ts
 */
import { readFileSync } from "node:fs";
import { clearRxDraft, getRxDraft, linesToSave, rxDraftPending, rxDrugsLine, rxSetsFor, rxStamp, setRxDraft, visitRx, RX_SUGGEST_MAX } from "../src/lib/liveRx";
import { liveCardsFor, type LiveCtx } from "../src/lib/liveSession";
import { RX_SETS } from "../src/lib/rxCatalog";
import type { Appointment, Prescription } from "../src/types";

let fails = 0;
const ok = (name: string, cond: boolean) => {
  if (cond) console.log("✓", name);
  else {
    console.error("✗", name);
    fails++;
  }
};
const read = (p: string) => readFileSync(p, "utf8");
const appt = (o: Partial<Appointment> = {}) => ({ id: "x", patientId: "a", procedure: "حشوة", date: "2026-12-20", ...o }) as unknown as Appointment;
const ctx = (o: Partial<LiveCtx> = {}): LiveCtx => ({ appt: appt(), canPhotos: true, canStock: true, hasSupplies: true, canPatients: true, canLab: true, ...o });
const keys = (c: LiveCtx) => liveCardsFor(c).map((d) => d.key);
const rx = (o: Partial<Prescription>): Prescription => ({ id: "r", patientId: "a", date: "2026-12-20", lines: [{ drug: "أموكسيسيلين 500", dosage: "x" }], createdAt: 1, ...o });
const ids = (a: Partial<Appointment>, by?: number) => rxSetsFor(appt(a), by).map((s) => s.id);

// ───── ظهور البطاقة بالصلاحية
ok("بلا صلاحية الوصفات: لا بطاقة", !keys(ctx()).includes("rx"));
ok("بصلاحية الوصفات: تظهر", keys(ctx({ canRx: true })).includes("rx"));
ok("تأتي بعد الصور (آخر الجلسة)", keys(ctx({ canRx: true })).join() === "notes,supplies,photos,rx");
ok("الملاحظات تبقى وحدها بلا صلاحيات", keys(ctx({ canPhotos: false, canStock: false, hasSupplies: false })).join() === "notes");

// ───── الاقتراح حسب الإجراء
ok("قلع بسيط ← بعد قلع بسيط", ids({ procedure: "قلع سن" }).join() === "ext_simple");
ok("قلع جراحي ← قلع جراحي فقط (لا بسيط)", ids({ procedure: "قلع جراحي" }).join() === "ext_surgical");
ok("ضرس عقل ← جراحي", ids({ procedure: "قلع ضرس عقل" })[0] === "ext_surgical");
ok("خراج ← خراج/التهاب حاد", ids({ procedure: "تصريف خراج" }).join() === "abscess");
ok("عصب (إجراء) ← ألم لب", ids({ procedure: "حشو عصب" }).join() === "pulpitis");
ok("عصب من إعدادات الموعد ← ألم لب", ids({ procedure: "جلسة", extra: { endo: { stage: "فتح وتنظيف" } } }).join() === "pulpitis");
ok("حشوة عادية ← لا اقتراح (لا تخمين)", ids({ procedure: "حشوة تجميلية" }).length === 0);
ok("كشف ← لا اقتراح", ids({ procedure: "كشف" }).length === 0);
ok("لا يتجاوز الحد", ids({ procedure: "قلع جراحي خراج لثة قرح فطار" }).length <= RX_SUGGEST_MAX);
ok("كل معرّف مقترح موجود في الكتالوج", ids({ procedure: "قلع جراحي خراج لثة قرح فطار عصب" }).every((i) => RX_SETS.some((s) => s.id === i)));
ok("بلا تكرار", new Set(ids({ procedure: "قلع جراحي" })).size === ids({ procedure: "قلع جراحي" }).length);

// ───── ختم الوصفة بمعرّف الزيارة
ok("الختم بمعرّف الزيارة", rxStamp(appt({ sessionId: "v1" })).sessionId === "v1");
ok("بلا معرّف ← لا ختم", Object.keys(rxStamp(appt())).length === 0);
const all = [rx({ id: "1", sessionId: "v1" }), rx({ id: "2", sessionId: "v2" }), rx({ id: "3", sessionId: "v1", patientId: "b" }), rx({ id: "4" })];
ok("وصفات الزيارة: بمعرّفها ولمريضها فقط", visitRx(all, appt({ sessionId: "v1" })).map((p) => p.id).join() === "1");
ok("بلا معرّف زيارة ← لا وصفات (لا تخمين بالتاريخ)", visitRx(all, appt()).length === 0);

// ───── الحفظ: تنظيف ومنع التكرار
const r1 = linesToSave([{ drug: "  إيبوبروفين 400 ", dosage: " حبة " }, { drug: "", dosage: "ما" }], []);
ok("ينظّف الأسطر ويحذف الفارغ", r1.lines.length === 1 && r1.lines[0].drug === "إيبوبروفين 400" && r1.lines[0].dosage === "حبة" && r1.skipped === 0);
const r2 = linesToSave([{ drug: "أموكسيسيلين  500", dosage: "y" }, { drug: "باراسيتامول", dosage: "z" }], [rx({})]);
ok("لا يعيد دواءً وُصف في هذه الزيارة", r2.lines.length === 1 && r2.lines[0].drug === "باراسيتامول" && r2.skipped === 1);
ok("تكرار داخل المسودة نفسها يُحذف", linesToSave([{ drug: "A", dosage: "" }, { drug: "a", dosage: "" }], []).lines.length === 1);
ok("كلها مكرّرة ← لا أسطر", linesToSave([{ drug: "أموكسيسيلين 500", dosage: "" }], [rx({})]).lines.length === 0);
ok("سطر الوصفة المحفوظة", rxDrugsLine(rx({ lines: [{ drug: "أموكسيسيلين Amoxicillin 500 ملغ كبسولة", dosage: "" }, { drug: "إيبوبروفين", dosage: "" }] })) === "أموكسيسيلين Amoxicillin، إيبوبروفين");

// ───── المسودة
clearRxDraft("d1");
ok("لا مسودة ← فارغة", getRxDraft("d1").lines.length === 0 && !rxDraftPending("d1"));
setRxDraft("d1", { lines: [{ drug: "دواء", dosage: "" }], notes: "" });
ok("المسودة تبقى وتُنبَّه", getRxDraft("d1").lines.length === 1 && rxDraftPending("d1"));
setRxDraft("d1", { lines: [{ drug: "  ", dosage: "" }], notes: "" });
ok("سطر فارغ فقط ← تُحذف", !rxDraftPending("d1") && getRxDraft("d1").lines.length === 0);
setRxDraft("d2", { lines: [{ drug: "x", dosage: "" }], notes: "" });
setRxDraft("d3", { lines: [], notes: "تعليمات" });
ok("مسودات الجلسات مستقلة", rxDraftPending("d2") && !rxDraftPending("d3") && getRxDraft("d3").notes === "تعليمات");
clearRxDraft("d2");
ok("المسح يزيلها", !rxDraftPending("d2"));

// ───── ربط الواجهة والأنواع
const card = read("src/components/clinic/live/LiveRxCard.tsx");
ok("البطاقة تعيد استعمال RxAssist ولا تكرّر المنطق", card.includes("<RxAssist") && card.includes("buildSet(") && card.includes("applyRxTemplate("));
ok("الحفظ بمعرّف الزيارة", card.includes("rxStamp(") && card.includes("add({ patientId: patient.id, date: appt.date"));
ok("تعارض الحساسية بتأكيد صريح", card.includes("drugAllergyConflicts") && card.includes("حفظ رغم التحذير"));
ok("حرس الضغطة المزدوجة", card.includes("saving.current"));
ok("الحذف بتراجع", card.includes("deleteWithUndo(useClinic, \"prescriptions\""));
const sheet = read("src/components/clinic/LiveSessionSheet.tsx");
ok("الورقة تعرض البطاقة وتمرّر الصلاحية", sheet.includes("LiveRxCard") && sheet.includes('can("clinic_prescriptions", true)') && sheet.includes("canRx"));
ok("تنبيه وصفة غير محفوظة قبل الإنهاء مرة واحدة", sheet.includes("rxDraftPending(apptId)") && sheet.includes("warnedRx"));
ok("لم تُغيَّر الشاشة المنفصلة", read("src/app/clinic/prescription-form.tsx").includes("PrescriptionFormClassic") && !read("src/app/clinic/prescription-form.tsx").includes("liveRx"));
ok("اختبار الدفعة 6 ضمن npm test", read("package.json").includes("test-live-session6.ts"));
ok("بند دليل الميزات live-session-rx", read("src/lib/featureGuide.ts").includes('id: "live-session-rx"'));

if (fails) {
  console.error(`\n${fails} فشل`);
  process.exit(1);
}
console.log("\nكل فحوصات الدفعة 6 نجحت");
