/**
 * ضمان «لا ضياع» في ترتيب شاشة المريض: كل عنصر كان في «نظرة» ما زال موجودًا في الكود (حتى لو انتقل أو انطوى).
 * يُضاف هنا عنصر جديد كلما أُضيف إلى الشاشة. npx tsx scripts/test-patient-screen-inventory.ts
 */
import { readFileSync } from "node:fs";

const overview = readFileSync("src/components/clinic/patient/OverviewSection.tsx", "utf8");
const screen = readFileSync("src/components/clinic/patient/PatientView.tsx", "utf8");

const inOverview = [
  "PatientStatusHeader", "PatientTypePanel", "احجز موعدًا لبنود الخطة", "المستحق", "المدفوع", "المتبقي",
  "التقويم", "اللثة", "المخبر والتعويضات", "إضافة ملف", "patient.notes", "الموعد القادم",
  "الهاتف", "العمر", "الجنس", "أسنان مسجّلة", "نسخ الرقم", "نسخ ملخص الرصيد",
  "قيد المعالجة — اضغط لإنهاء العلاج", "أنهى العلاج — اضغط لإعادة التفعيل", "appts.slice(0, 8)",
  "STATUS_META", "مستندات PDF", "حذف المريض", "onDelete", "/clinic/patient-docs",
];
const inScreen = [
  "MedicalAlertBar", "TagPills", "ملف رقم", "مواليد", "اتصال", "واتساب", "موعد", "عليه",
  "تعديل المريض", "OverviewSection", "TeethSection", "PhotosSection", "SessionsSection", "PaymentsSection",
];

let failed = 0;
const check = (name: string, src: string, items: string[]) => {
  for (const x of items) {
    if (!src.includes(x)) {
      failed++;
      console.log(`✗ ${name}: فُقد «${x}»`);
    }
  }
  console.log(`✓ ${name}: ${items.length} عنصرًا فُحص`);
};
check("نظرة", overview, inOverview);
check("شاشة المريض", screen, inScreen);
// الأقسام المطويّة لا تُخفي معلومة أساسية: الهاتف والعمر يظهران في سطر الملخص وهو مطويّ
if (!/summary=\{infoSummary/.test(overview)) {
  failed++;
  console.log("✗ سطر ملخص المعلومات (الهاتف والعمر) مفقود");
}
console.log(failed ? `\n✗ فشل ${failed}` : "\n✓ لا شيء ضاع من شاشة المريض");
process.exit(failed ? 1 : 0);
