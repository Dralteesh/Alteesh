/**
 * «الجلسة الجارية» — الدفعة 7 (الخطوة التالية عند الإنهاء): npx --yes tsx scripts/tests/visit/test-live-session7.ts
 */
import { readFileSync } from "node:fs";
import { liveDetail, liveDetailLine, LIVE_DETAIL_MAX } from "../../../src/lib/visit/liveDetail";
import { crownLabDrafts, crownLabLine, linkedItemIds, nextLines, visitNextSteps } from "../../../src/lib/visit/liveFinish";
import { liveCardsFor, type LiveCtx } from "../../../src/lib/visit/liveSession";
import { planVisit, type VisitState } from "../../../src/lib/visit/visitPlan";
import type { Appointment, Patient, TreatmentPlan } from "../../../src/types";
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
const appt = (o: Partial<Appointment> = {}) => ({ id: "a1", patientId: "p1", procedure: "تاج زركون", date: "2026-12-20", startTime: "10:00", durationMin: 45, status: "arrived", ...o }) as unknown as Appointment;
const order = (o: Partial<LabOrder> = {}) => ({ id: "L1", patientId: "p1", work: "تاج", tooth: "36", sentOn: "2026-12-01", status: "impression", paid: false, ...o }) as unknown as LabOrder;
const item = (id: string, procedure: string, extra: Record<string, unknown> = {}) => ({ id, procedure, cost: 100, done: false, ...extra }) as any;
const plan = (items: any[]): TreatmentPlan => ({ id: "pl1", patientId: "p1", title: "خطة", items, createdAt: 1 }) as any;
const ctx = (o: Partial<LiveCtx> = {}): LiveCtx => ({ appt: appt(), canPhotos: true, canStock: true, hasSupplies: true, canPatients: true, canLab: true, ...o });
const keys = (c: LiveCtx) => liveCardsFor(c).map((d) => d.key);
const crowns = (c: Record<string, unknown>, o: Partial<Appointment> = {}) => appt({ teeth: ["36"], extra: { crowns: { stage: "تحضير وطبعة", ...c } } as any, ...o });

// ───── 1) تجميع البطاقات
ok("بلا بطاقات مكتوبة ← فارغ", liveDetail(appt()) === "" && liveDetailLine(appt()) === undefined);
ok("مرحلة التاج وحدها لا تدخل (تذكرها الجلسة)", liveDetail(appt({ extra: { crowns: { stage: "تجربة" } } })) === "");
ok("عصب: قنوات ومادة", liveDetail(appt({ extra: { endo: { stage: "حشو قنوات", canals: "MB 20.5 K25", material: "غوتا بيركا" } } })) === "قنوات: MB 20.5 K25 • مادة الحشو: غوتا بيركا");
ok("تاج: مادة ولون", liveDetail(appt({ extra: { crowns: { material: "زركون", shade: "A2" } } })) === "مادة التاج: زركون • اللون: A2");
ok("زرع: عزم وLot دون النظام والقياس", liveDetail(appt({ extra: { implant: { system: "X", size: "4.1", torque: "35 Ncm", lot: "L77" } } })) === "العزم: 35 Ncm • Lot: L77");
ok("السطر بصيغة «من الجلسة»", liveDetailLine(appt({ extra: { crowns: { shade: "B1" } } })) === "من الجلسة: اللون: B1");
ok("طول السطر محدود", liveDetail(appt({ extra: { endo: { canals: "x".repeat(500) } } })).length <= LIVE_DETAIL_MAX);

const st = (a: Appointment, items: any[] = [item("i1", "تاج", { tooth: "36" })]): VisitState => ({ appointments: [a], plans: [plan(items)], orthoCases: [], priceList: [], usdRate: 15000 });
const run = (a: Appointment, items?: any[], note?: string) => planVisit(st(a, items), "a1", { itemIds: ["i1"], note }, () => "g", () => "2026-12-20")!;
const withLive = appt({ extra: { crowns: { stage: "تجربة", material: "زركون", shade: "A2" } } as any });
ok("ملاحظة أول بند منجز تحمل تفاصيل الجلسة", run(withLive).complete[0].note === "من الجلسة: مادة التاج: زركون • اللون: A2");
ok("وتُلحق بملاحظة الطبيب لا تحلّ محلها", run(withLive, undefined, "ثبّتنا").complete[0].note === "ثبّتنا\nمن الجلسة: مادة التاج: زركون • اللون: A2");
ok("بند ثانٍ لا يكرّرها", planVisit(st(withLive, [item("i1", "تاج", { tooth: "36" }), item("i2", "حشوة")]), "a1", { itemIds: ["i1", "i2"] }, () => "g", () => "2026-12-20")!.complete[1].note === undefined);
ok("ملاحظة الموعد لا تتغير بها", run(withLive).apptPatch.notes === undefined);
ok("بلا بطاقات: السلوك القديم (لا ملاحظة)", run(appt()).complete[0].note === undefined);
const noItems = planVisit(st(appt({ procedure: "زرع - جراحة", extra: { implant: { stage: "جراحة", system: "X", torque: "35 Ncm" } } as any }), []), "a1", { itemIds: [] }, () => "g", () => "2026-12-20")!;
ok("جلسة بلا تكلفة: التفاصيل بعد سطر الموعد", noItems.session?.notes === "من الموعد: جراحة • X\nمن الجلسة: العزم: 35 Ncm");

// ───── 2) لون التاج ← طلب مخبر
const d1 = crownLabDrafts(crowns({ material: "زركون", shade: "A2" }), [], []);
ok("طبعة + لون ومادة بلا طلب مفتوح ← مسودة", d1.length === 1 && d1[0].work === "تاج زركون" && d1[0].tooth === "36" && d1[0].shade === "A2" && d1[0].material === "زركون");
ok("وصف المسودة", crownLabLine(d1[0]) === "تاج زركون • A2 • سن 36");
ok("لون فقط يكفي (العمل «تاج»)", crownLabDrafts(crowns({ shade: "B1" }), [], [])[0]?.work === "تاج");
ok("لا لون ولا مادة ← لا مسودة", crownLabDrafts(crowns({}), [], []).length === 0);
ok("مرحلة تجربة ← لا مسودة", crownLabDrafts(crowns({ stage: "تجربة", shade: "A2" }), [], []).length === 0);
ok("مرحلة تركيب نهائي ← لا مسودة", crownLabDrafts(crowns({ stage: "تركيب نهائي", shade: "A2" }), [], []).length === 0);
ok("المرحلة من اسم الإجراء إن لم تُكتب", crownLabDrafts(appt({ procedure: "تاج - تحضير وطبعة", teeth: ["36"], extra: { crowns: { shade: "A2" } } as any }), [], []).length === 1);
ok("طلب مفتوح لنفس السن ← لا مسودة (لا تكرار)", crownLabDrafts(crowns({ shade: "A2" }), [order()], []).length === 0);
ok("طلب مفتوح لسنّ آخر ← مسودة", crownLabDrafts(crowns({ shade: "A2" }), [order({ tooth: "46" })], []).length === 1);
ok("طلب مركَّب (fitted) لا يمنع", crownLabDrafts(crowns({ shade: "A2" }), [order({ status: "fitted" })], []).length === 1);
ok("طلب مفتوح لمريض آخر لا يمنع", crownLabDrafts(crowns({ shade: "A2" }), [order({ patientId: "zz" })], []).length === 1);
ok("طلب مربوط بالموعد موجود ← لا مسودة", crownLabDrafts(crowns({ shade: "A2", labOrderId: "L1" }), [order({ id: "L1", tooth: "99" })], []).length === 0);
ok("طلبان مفتوحان للسن ← لا مسودة (لا تخمين)", crownLabDrafts(crowns({ shade: "A2" }), [order(), order({ id: "L2" })], []).length === 0);
const two = crownLabDrafts(crowns({ shade: "A2" }, { teeth: ["36", "37"] }), [order({ tooth: "37" })], []);
ok("عدة أسنان: لكل سنّ غير مغطّى طلب", two.length === 1 && two[0].tooth === "36");
ok("بلا أسنان وبلا أي طلب مفتوح ← مسودة واحدة بلا سنّ", (() => { const r = crownLabDrafts(crowns({ shade: "A2" }, { teeth: undefined }), [], []); return r.length === 1 && r[0].tooth === undefined; })());
ok("بلا أسنان ومع طلب مفتوح ← لا مسودة", crownLabDrafts(crowns({ shade: "A2" }, { teeth: undefined }), [order()], []).length === 0);
const pl = [plan([item("c1", "تاج زركون", { tooth: "36", teeth: ["36"] })])];
ok("يربط بند الخطة المطابق الوحيد", (() => { const r = crownLabDrafts(crowns({ shade: "A2" }), [], pl)[0]; return r.planId === "pl1" && r.planItemId === "c1"; })());
ok("بلا بند مطابق ← بلا ربط", crownLabDrafts(crowns({ shade: "A2" }), [], [])[0].planItemId === undefined);

// ───── 3) المتابعة التالية
const pat = { id: "p1", name: "م", status: "active", followUps: [] } as unknown as Patient;
const baseIn = { patient: pat, appt: appt({ procedure: "حشوة", date: "2026-12-20" }), appointments: [] as Appointment[], sessions: [], plans: [plan([item("n1", "تنظيف")])], doneItemIds: [] as string[], today: "2026-12-20" };
const steps = visitNextSteps(baseIn);
ok("بلا دورية ولا نمط: بند الخطة التالي", steps.followUps.length === 0 && steps.typeSuggestions.length === 0 && steps.planFollowUp?.itemId === "n1");
ok("البند المُنجَز الآن لا يُقترح", visitNextSteps({ ...baseIn, doneItemIds: ["n1"] }).planFollowUp === undefined);
const crownSteps = visitNextSteps({ ...baseIn, appt: crowns({ stage: "تحضير وطبعة" }, { procedure: "تاج - تحضير وطبعة" }) });
ok("نمط التاج: متابعة «تجربة» وتخفي بند الخطة", crownSteps.typeSuggestions.length === 1 && crownSteps.planFollowUp === undefined);
const lines = nextLines(crownSteps, [{ label: "تاج - تجربة", teeth: ["36"], dueOn: "2026-12-30" }]);
ok("أسطر المعاينة: المرحلة ثم النمط", lines.length === 2 && lines[0].title === "تاج - تجربة • سن 36" && lines[1].hint.length > 0);
ok("لا اقتراحات ← لا أسطر", nextLines({ followUps: [], typeSuggestions: [] }).length === 0);
ok("المراحل لا تزيد عن اثنتين", nextLines({ followUps: [], typeSuggestions: [] }, [1, 2, 3].map((i) => ({ label: `م${i}`, teeth: [] }))).length === 2);
ok("البنود المربوطة بلا تكرار", linkedItemIds({ planItemIds: ["a", "b"] }, ["b", "c"]).join() === "a,b,c");

// ───── ظهور البطاقة
ok("بلا شيء للعرض ← لا بطاقة", !keys(ctx({ appt: appt({ procedure: "حشوة" }) })).includes("next"));
ok("مع ما يُعرض ← آخر البطاقات", keys(ctx({ appt: appt({ procedure: "حشوة" }), canRx: true, hasNext: true })).join() === "notes,supplies,photos,rx,next");

// ───── ربط الواجهة والتنفيذ
const flow = read("src/lib/visit/visitFlow.ts");
ok("completeVisit تنشئ الطلب «انطباع» بمعرّف الزيارة", flow.includes('status: "impression"') && flow.includes("sessionId: visitId") && flow.includes("createCrownLabs("));
ok("وتربط الطلب الوحيد بالموعد", flow.includes("made.length === 1") && flow.includes("labOrderId: made[0].id"));
ok("لا طلب لمريض غير مريض الموعد", flow.includes("d.patientId !== patientId"));
const sheet = read("src/components/clinic/visit/VisitSheet.tsx");
ok("ورقة الإنهاء: خيار الطلب معلَّم مسبقًا ويمرّر labs", sheet.includes("useState(true)") && sheet.includes("labs: makeLab ? labDrafts : undefined") && sheet.includes('can("clinic_lab_orders", true)'));
ok("ورقة الإنهاء تستعمل visitNextSteps (لا منطق مكرر)", sheet.includes("visitNextSteps(") && !sheet.includes("typeFollowUps(") && !sheet.includes("nextPlanFollowUp("));
const live = read("src/components/clinic/live/LiveSessionSheet.tsx");
ok("الورقة تعرض البطاقة بمعاينة بلا كتابة في المخازن", live.includes("LiveNextCard") && live.includes("visitNextSteps(") && !read("src/components/clinic/live/LiveNextCard.tsx").includes("addLab"));
ok("بلا دوران: visitPlan يستورد liveDetail لا liveFinish", read("src/lib/visit/visitPlan.ts").includes('"@/lib/visit/liveDetail"') && !read("src/lib/visit/visitPlan.ts").match(/from "@\/lib\/visit\/liveFinish"/));
ok("اختبار الدفعة 7 ضمن npm test", read("package.json").includes("test-live-session7.ts"));
ok("بند دليل الميزات live-session-next", read("src/lib/guide/featureGuide.ts").includes('id: "live-session-next"'));

if (fails) {
  console.error(`\n${fails} فشل`);
  process.exit(1);
}
console.log("\nكل فحوصات الدفعة 7 نجحت");
