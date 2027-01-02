/** مرحلة 1 (الطبيب المسؤول + حالة الخطة): npx --yes tsx scripts/tests/treatment/test-phase1.ts */
import { doctorLabel, doctorOptions, matchesDoctor, NO_DOCTOR, patientDoctorName } from "../../../src/lib/patients/doctors";
import { planStatus, planStatusCounts } from "../../../src/lib/treatment/planStatus";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` → ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`}`);
};

// الأطباء
const members = [
  { uid: "o1", role: "owner", name: "د. هدى", email: null },
  { uid: "d1", role: "doctor", name: "", email: "sami@x.com" },
  { uid: "d2", role: "doctor", name: "", email: null },
  { uid: "s1", role: "secretary", name: "رنا", email: null },
  { uid: "n1", role: "nurse", name: "ليلى", email: null },
];
const opts = doctorOptions(members);
eq("المالك والأطباء فقط", opts.map((o) => o.uid), ["o1", "d1", "d2"]);
eq("اسم من البريد", doctorLabel(members[1]), "sami");
eq("اسم افتراضي", doctorLabel(members[2]), "طبيب");
eq("اسم الطبيب من الأعضاء", patientDoctorName({ doctorId: "o1", doctorName: "قديم" }, opts), "د. هدى");
eq("نسخة الاسم عند غياب العضو", patientDoctorName({ doctorId: "gone", doctorName: "د. سابق" }, opts), "د. سابق");
eq("بلا طبيب", patientDoctorName({}, opts), undefined);
eq("فلتر الكل", matchesDoctor({}, "all"), true);
eq("فلتر بلا طبيب (مريض بلا طبيب)", matchesDoctor({}, NO_DOCTOR), true);
eq("فلتر بلا طبيب (مريض له طبيب)", matchesDoctor({ doctorId: "d1" }, NO_DOCTOR), false);
eq("فلتر طبيب مطابق", matchesDoctor({ doctorId: "d1" }, "d1"), true);
eq("فلتر طبيب آخر", matchesDoctor({ doctorId: "d1" }, "d2"), false);

// حالة الخطة
const it = (done: boolean) => ({ id: "i", procedure: "حشوة", cost: 1, done });
eq("خطة قديمة بلا حالة = مسودة", planStatus({ items: [it(false)] }), "draft");
eq("خطة فارغة = مسودة", planStatus({ items: [] }), "draft");
eq("موافق عليها", planStatus({ status: "approved", items: [it(false)] }), "approved");
eq("بند منجز = قيد التنفيذ", planStatus({ status: "approved", items: [it(true), it(false)] }), "active");
eq("كل البنود منجزة = منتهية", planStatus({ items: [it(true), it(true)] }), "done");
eq("الملغاة تتقدّم على المنجز", planStatus({ status: "cancelled", items: [it(true)] }), "cancelled");
eq("عدّ الحالات", planStatusCounts([{ items: [it(false)] }, { status: "approved", items: [it(false)] }, { items: [it(true)] }, { status: "cancelled", items: [] }]), { draft: 1, approved: 1, active: 0, done: 1, cancelled: 1 });

if (failed) process.exit(1);
console.log("كل الفحوص نجحت");
