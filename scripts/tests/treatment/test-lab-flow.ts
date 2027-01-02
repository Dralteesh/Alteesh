/**
 * دفعة crowns1 (و1 وو2 وو3): مراحل التاج، مادة التاج ولون السن ورسالة المخبر، وبطاقة المخبر المتأخر في «اليوم».
 * تشغيل: npx --yes tsx scripts/tests/treatment/test-lab-flow.ts
 */
import { readFileSync } from "node:fs";
import { LAB_FLOW, LAB_NEXT_LABEL, LAB_STATUS_LABEL, LAB_STEP_SHORT, labHasPiece, labIsOpen, labNext, labOrderMessage, labSpecText, labStep } from "../../../src/lib/treatment/labFlow";
import { needsFittingBooking, overdueLabOrders } from "../../../src/lib/patients/patientType";
import { labState } from "../../../src/lib/schedule/dayPrep";
import { GUIDE_ITEMS } from "../../../src/lib/guide/featureGuide";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");

const T = "2026-12-19";
const lab = (o: Record<string, unknown> = {}) => ({ id: "l1", patientId: "p", work: "تاج زركون", sentOn: "2026-12-01", status: "sent", paid: false, createdAt: 1, ...o }) as any;

// ───── المراحل
eq("ترتيب المراحل", LAB_FLOW, ["impression", "sent", "received", "trial", "fitted"]);
eq("التالي: انطباع ← مخبر", labNext("impression"), "sent");
eq("التالي: مخبر ← وصل (كما كان)", labNext("sent"), "received");
eq("التالي: وصل ← تجربة", labNext("received"), "trial");
eq("التالي: تجربة ← رُكّب", labNext("trial"), "fitted");
eq("بعد التركيب لا خطوة", labNext("fitted"), null);
eq("حالة مجهولة لا تنكسر", labNext("zzz" as any), null);
ok("كل مرحلة لها تسمية وتسمية قصيرة", LAB_FLOW.every((s) => LAB_STATUS_LABEL[s] && LAB_STEP_SHORT[s]));
ok("كل مرحلة غير الأخيرة لها نص زر تالٍ", LAB_FLOW.slice(0, -1).every((s) => LAB_NEXT_LABEL[s]));
eq("ترتيب الخطوة", LAB_FLOW.map(labStep), [0, 1, 2, 3, 4]);
eq("القطعة عند الطبيب: وصل وتجربة فقط", LAB_FLOW.map(labHasPiece), [false, false, true, true, false]);
eq("مفتوح حتى التركيب", LAB_FLOW.map(labIsOpen), [true, true, true, true, false]);

// ───── التأخر: عند المخبر فقط
eq("انطباع لم يُرسل لا يُعدّ متأخرًا", overdueLabOrders([lab({ status: "impression", dueOn: "2026-12-10" })], null, T).length, 0);
eq("عند المخبر وتجاوز الموعد: متأخر", overdueLabOrders([lab({ dueOn: "2026-12-10" })], null, T)[0]?.daysLate, 9);
eq("تجربة عند المريض لا تُعدّ متأخرة", overdueLabOrders([lab({ status: "trial", dueOn: "2026-12-10" })], null, T).length, 0);
eq("القديم (sent بلا حقول جديدة) يعمل كما كان", overdueLabOrders([lab({ dueOn: T })], null, T).length, 0);

// ───── حجز التركيب ويوم الزيارة
eq("وصل ولا موعد ← احجز التركيب", needsFittingBooking(lab({ status: "received" }), [], T), true);
eq("تجربة ولا موعد ← احجز التركيب", needsFittingBooking(lab({ status: "trial" }), [], T), true);
eq("عند المخبر ← لا", needsFittingBooking(lab({ status: "sent" }), [], T), false);
eq("انطباع ← لا", needsFittingBooking(lab({ status: "impression" }), [], T), false);
eq("رُكّب ← لا", needsFittingBooking(lab({ status: "fitted" }), [], T), false);
eq("تجربة في «جهّز قبل الموعد» = القطعة وصلت", labState(["crowns"], { patientId: "p" }, [lab({ status: "trial" })], T)?.kind, "received");
eq("انطباع في «جهّز قبل الموعد» = لم يصل", labState(["crowns"], { patientId: "p" }, [lab({ status: "impression" })], T)?.kind, "pending");
eq("وصل: كما كان", labState(["crowns"], { patientId: "p" }, [lab({ status: "received" })], T)?.kind, "received");

// ───── و2: المادة واللون ورسالة المخبر
eq("مواصفات بلا شيء", labSpecText(lab()), "");
eq("مادة فقط", labSpecText(lab({ material: "زركون" })), "زركون");
eq("لون فقط", labSpecText(lab({ shade: "A2" })), "لون A2");
eq("مادة ولون", labSpecText(lab({ material: " E-max ", shade: " B1 " })), "E-max • لون B1");
const msg = labOrderMessage(lab({ tooth: "36", material: "زركون", shade: "A2", dueOn: "2026-12-25", labName: "مخبر النور", notes: "قبضة عميقة" }), { patient: "سعد", clinic: "عيادة الأمل" });
ok("الرسالة فيها العمل والسن", msg.includes("تاج زركون (سن 36)"));
ok("الرسالة فيها المريض والمادة واللون والتسليم", msg.includes("سعد") && msg.includes("المادة: زركون") && msg.includes("اللون: A2") && msg.includes("2026-12-25"));
ok("الرسالة فيها اسم المخبر والعيادة والملاحظة", msg.includes("مخبر النور") && msg.includes("عيادة الأمل") && msg.includes("قبضة عميقة"));
ok("رسالة الطلب الجديد", msg.includes("طلب عمل جديد") && !msg.includes("تذكير"));
ok("رسالة التذكير للمتأخر", labOrderMessage(lab(), { late: true }).includes("تذكير بعمل لم يصلنا"));
ok("بلا مادة ولا لون لا تظهر أسطرهما", !labOrderMessage(lab(), {}).includes("المادة") && !labOrderMessage(lab(), {}).includes("اللون"));

// ───── حرّاس الشاشات والتركيب
const labBento = read("src/components/bento/screens/LabBento.tsx");
const labTable = read("src/components/clinic/tables/LabTable.tsx");
for (const [n, src] of [["bento", labBento]] as const) {
  ok(`${n}: حقول المادة واللون`, src.includes("<LabSpecFields") && src.includes("material: material.trim()") && src.includes("shade: shade.trim()"));
  ok(`${n}: خيار «الانطباع لم يُرسل بعد»`, src.includes('notSent ? "impression" : "sent"'));
  ok(`${n}: زر واتساب للمخبر برسالة جاهزة`, src.includes("labOrderMessage(") && src.includes("whatsappLink("));
  ok(`${n}: الخطوة التالية من labNext`, src.includes("labNext(o.status)"));
}
ok("الجدول: واتساب وفرز بالمرحلة", labTable.includes("labOrderMessage(") && labTable.includes("labStep(o.status)") && labTable.includes("labNext(o.status)"));
ok("لا خرائط حالات قديمة مكرّرة", ![labBento, labTable].some((s) => s.includes('sent: "received", received: "fitted"')));
const panel = read("src/components/clinic/patient/PatientTypePanel.tsx");
ok("قسم التيجان في ملف المريض يعرض كل المراحل", panel.includes("LAB_FLOW.map") && panel.includes("labSpecText(o)"));
const today = read("src/components/clinic/today/TodayFlow.tsx");
ok("«اليوم» فيها بطاقة المخبر المتأخر لمن يملك صلاحية المخبر", today.includes("<LateLabCard") && today.includes("seesLab ? overdueLabOrders"));
const card = read("src/components/clinic/lab/LateLabCard.tsx");
ok("البطاقة: واتساب وفتح المخبر في الشكلين", card.includes("labOrderMessage(") && card.includes('router.push("/clinic/lab"') && card.includes("if (bento)"));
const types = read("src/types/extras.ts");
ok("النوع: المرحلتان الجديدتان مع بقاء القديم", /LabStatus =[^;]*"impression"[^;]*"sent"[^;]*"trial"[^;]*"received"[^;]*"fitted"/.test(types));
ok("النوع: shade وmaterial اختياريان", /shade\?: string/.test(types) && /material\?: string/.test(types));
ok("دليل الميزات: بندا الدفعة", GUIDE_ITEMS.some((i) => i.id === "crown-lab-flow") && GUIDE_ITEMS.some((i) => i.id === "late-lab-today"));

console.log(fail ? `\n✗ ${fail} فشل` : "\n✓ كل الفحوص نجحت");
process.exit(fail ? 1 : 0);
