/**
 * «الجلسة الجارية» — الدفعة 4 (بطاقة التعويضات): npx --yes tsx scripts/tests/visit/test-live-session4.ts
 */
import { readFileSync } from "node:fs";
import { crownLabTarget, crownSpec, labLockedNote, labSyncPatch, withExtra } from "../../../src/lib/visit/liveExtra";
import { liveCardsFor, type LiveCtx } from "../../../src/lib/visit/liveSession";
import type { Appointment } from "../../../src/types";
import type { LabOrder } from "../../../src/types/extras";

let fails = 0;
const ok = (name: string, cond: boolean) => {
  if (cond) console.log("✓", name);
  else {
    console.error("✗", name);
    fails++;
  }
};
const read = (p: string) => readFileSync(p, "utf8");
const appt = (o: Partial<Appointment> = {}) => ({ id: "x", patientId: "a", procedure: "حشوة", ...o }) as unknown as Appointment;
const lab = (o: Partial<LabOrder> = {}) => ({ id: "l1", patientId: "a", work: "تاج زركون", tooth: "36", sentOn: "2026-12-01", status: "impression", ...o }) as unknown as LabOrder;
const ctx = (o: Partial<LiveCtx> = {}): LiveCtx => ({ appt: appt(), canPhotos: true, canStock: true, hasSupplies: true, canPatients: true, canLab: true, ...o });
const keys = (c: LiveCtx) => liveCardsFor(c).map((d) => d.key);

// ───── ظهور البطاقة
ok("موعد تاج: بطاقة التعويضات بعد الملاحظات", keys(ctx({ appt: appt({ procedure: "تاج زركون", teeth: ["36"] }) })).slice(0, 2).join() === "notes,crowns");
ok("إعدادات تيجان في الموعد تُظهرها", keys(ctx({ appt: appt({ extra: { crowns: { stage: "تجربة" } } }) })).includes("crowns"));
ok("حشوة عادية: لا بطاقة تعويضات", !keys(ctx()).includes("crowns"));
ok("بلا صلاحية المخبر تبقى البطاقة (المرحلة/اللون في الموعد)", keys(ctx({ appt: appt({ procedure: "تاج" }), canLab: false })).includes("crowns"));

// ───── withExtra: دمج دون مساس بالباقي
const e1 = withExtra({ ortho: { wire: ".016 NiTi" } }, "crowns", { stage: "تجربة", material: " زركون ", shade: "A2" });
ok("يدمج ويقصّ الفراغات", e1.crowns?.material === "زركون" && e1.crowns?.shade === "A2" && e1.crowns?.stage === "تجربة");
ok("لا يمسّ نمطًا آخر", e1.ortho?.wire === ".016 NiTi");
ok("null يمسح حقلًا ويُبقي الباقي", withExtra(e1, "crowns", { shade: null }).crowns?.shade === undefined && withExtra(e1, "crowns", { shade: null }).crowns?.material === "زركون");
ok("نص فارغ بعد القصّ يمسح", withExtra(e1, "crowns", { material: "   " }).crowns?.material === undefined);
ok("undefined يُهمل (لا يمسح)", withExtra(e1, "crowns", { shade: undefined }).crowns?.shade === "A2");
ok("فراغ النمط يحذفه من extra", withExtra({ crowns: { shade: "A2" } }, "crowns", { shade: null }).crowns === undefined);
ok("بقاء labOrderId عند تعديل اللون", withExtra({ crowns: { labOrderId: "l9", shade: "A2" } }, "crowns", { shade: "B1" }).crowns?.labOrderId === "l9");
ok("الطول الأقصى 60 حرفًا", (withExtra(undefined, "crowns", { material: "ز".repeat(100) }).crowns?.material ?? "").length === 60);

// ───── الطلب الهدف: لا تخمين
const a1 = appt({ patientId: "a", teeth: ["36"] });
ok("طلب مفتوح وحيد للسن ← هدف", crownLabTarget([lab()], a1)?.id === "l1");
ok("طلبان مفتوحان لنفس السن ← لا تخمين", crownLabTarget([lab(), lab({ id: "l2" })], a1) === undefined);
ok("طلب لسن آخر لا يُستهدف", crownLabTarget([lab({ tooth: "11" })], a1) === undefined);
ok("طلب مريض آخر لا يُستهدف", crownLabTarget([lab({ patientId: "b" })], a1) === undefined);
ok("طلب مركَّب (fitted) لا يُستهدف", crownLabTarget([lab({ status: "fitted" })], a1) === undefined);
ok("المربوط صراحةً يُفضَّل ولو تعدّدت الطلبات", crownLabTarget([lab(), lab({ id: "l2" })], appt({ teeth: ["36"], extra: { crowns: { labOrderId: "l2" } } }))?.id === "l2");
ok("موعد بلا أسنان ← الطلب المفتوح الوحيد للمريض", crownLabTarget([lab()], appt())?.id === "l1");

// ───── نسخ المواصفات لطلب المخبر
ok("انطباع: تُنسخ المادة واللون المتغيّران فقط", JSON.stringify(labSyncPatch(lab({ material: "زركون" }), { material: "زركون", shade: "A2" })) === JSON.stringify({ shade: "A2" }));
ok("لا تغيير ← undefined", labSyncPatch(lab({ shade: "A2" }), { shade: " A2 " }) === undefined);
ok("مسح اللون ينسخ مسحًا", !!labSyncPatch(lab({ shade: "A2" }), { shade: null }) && "shade" in (labSyncPatch(lab({ shade: "A2" }), { shade: null }) ?? {}));
ok("مُرسَل للمخبر: لا نسخ أبدًا", labSyncPatch(lab({ status: "sent" }), { shade: "A3" }) === undefined);
ok("وصل/تجربة/رُكّب: لا نسخ", (["received", "trial", "fitted"] as const).every((s) => labSyncPatch(lab({ status: s }), { shade: "A3" }) === undefined));
ok("حقل لم يُذكر لا يُمسّ", !!labSyncPatch(lab({ material: "E-max" }), { shade: "A2" }) && !("material" in (labSyncPatch(lab({ material: "E-max" }), { shade: "A2" }) ?? {})));

// ───── التنبيه عند اختلاف ما أُرسل
const sent = lab({ status: "sent", material: "زركون", shade: "A2" });
ok("مُرسَل ومواصفات مختلفة ← ملاحظة", !!labLockedNote(sent, { material: "زركون", shade: "A3" }));
ok("المواصفات نفسها ← لا ملاحظة", labLockedNote(sent, { material: "زركون", shade: "A2" }) === undefined);
ok("انطباع لا ملاحظة (يُنسخ)", labLockedNote(lab({ shade: "A2" }), { material: "", shade: "A3" }) === undefined);
ok("بلا طلب لا ملاحظة", labLockedNote(undefined, { material: "x", shade: "y" }) === undefined);

// ───── العرض: ما في الموعد ثم الطلب
ok("crownSpec: الموعد يغلب الطلب", crownSpec({ extra: { crowns: { shade: "B1" } } }, lab({ shade: "A2", material: "E-max" })).shade === "B1");
ok("crownSpec: يُكمل من الطلب", crownSpec({ extra: { crowns: { shade: "B1" } } }, lab({ material: "E-max" })).material === "E-max");
ok("crownSpec: فارغ بلا شيء", crownSpec({ extra: undefined }, undefined).material === "");

// ───── ربط الواجهة والدليل
const sheet = read("src/components/clinic/live/LiveSessionSheet.tsx");
ok("الورقة تعرض بطاقة التعويضات وتمرّر صلاحية المخبر", sheet.includes("LiveCrownCard") && sheet.includes('can("clinic_lab_orders", true)'));
const card = read("src/components/clinic/live/LiveCrownCard.tsx");
ok("البطاقة تعيد استعمال LabSpecFields ولا تكرّر الحقلين", card.includes("LabSpecFields") && card.includes("labSyncPatch"));
ok("النسخ لا يكتب إلا بصلاحية المخبر", card.includes("if (!canLab) return"));
ok("نوع extra.crowns يحوي المادة واللون", read("src/types/index.ts").includes("material?: string; shade?: string"));
ok("بند دليل الميزات live-session-crowns", read("src/lib/guide/featureGuide.ts").includes('id: "live-session-crowns"'));
ok("اختبار الدفعة 4 ضمن npm test", read("package.json").includes("test-live-session4.ts"));

if (fails) {
  console.error(`\n${fails} فشل`);
  process.exit(1);
}
console.log("\nكل فحوصات الدفعة 4 نجحت");
