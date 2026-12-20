/**
 * خطة الربط، المرحلة 1: أ1 (حقول sessionId) • هـ1 (طلب المخبر يحمل البند) • هـ2 (احجز التركيب لنفس السنّ) • ج1 (إنهاء الزيارة يعلّم البند المطابق)
 * • ج3 (اقتراح موعد المتابعة) • د1 (الإجراء يحمل الموافقة المطلوبة) • د4 (سجل التعقيم يرتبط بالجلسة).
 * تشغيل: npx --yes tsx scripts/test-link1.ts
 */
import { readFileSync } from "node:fs";
import { autoLabLink, labFitParams, labPlanCandidates, labPlanItem, labToothOf, needsLab, toothList } from "../src/lib/labLink";
import { autoVisitItems, FOLLOWUP_DEFAULT_DAYS, nextPlanFollowUp } from "../src/lib/visitPlan";
import { requiredConsent } from "../src/lib/procedures";
import { DEFAULT_PROCEDURES } from "../src/constants/clinic";
import { CONSENT_TEMPLATES } from "../src/lib/consents";
import { cyclesOfSession, newSessionIdsFor, suggestCycleForVisit } from "../src/lib/sterilization";
import { GUIDE_ITEMS } from "../src/lib/featureGuide";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");

const item = (id: string, procedure: string, teeth: string[] = [], done = false) => ({ id, procedure, teeth, tooth: teeth[0], cost: 100, done }) as any;
const plan = (id: string, patientId: string, items: any[]) => ({ id, patientId, title: "خطة", items, createdAt: 1 }) as any;

// ───── أ1: الحقل في الأنواع (أنواع فقط)
const idx = read("src/types/index.ts");
const ext = read("src/types/extras.ts");
const typeBlock = (src: string, name: string) => src.slice(src.indexOf(`export type ${name} = {`), src.indexOf("\n};", src.indexOf(`export type ${name} = {`)));
for (const [src, n] of [[idx, "Payment"], [idx, "Prescription"], [idx, "StockMove"], [ext, "SterilCycle"], [ext, "ConsentRecord"], [ext, "DentalExam"], [ext, "LabOrder"]] as const)
  ok(`أ1: ${n} فيه sessionId اختياري`, /sessionId\?: string;/.test(typeBlock(src, n)));
ok("أ1: صور المريض فيها sessionId أصلًا", /sessionId\?: string;/.test(read("src/lib/photoModel.ts")));

// ───── هـ1: طلب المخبر يحمل السنّ وبند الخطة
ok("هـ1: LabOrder فيه planId وplanItemId", /planItemId\?: string;/.test(typeBlock(ext, "LabOrder")) && /planId\?: string;/.test(typeBlock(ext, "LabOrder")));
eq("أسنان نص حر", toothList("16، 17"), ["16", "17"]);
ok("التاج والجسر والقشرة أعمال مخبر", needsLab({ procedure: "تاج زركون" }) && needsLab({ procedure: "جسر" }) && needsLab({ procedure: "قشرة" }));
ok("الحشوة والقلع ليست أعمال مخبر", !needsLab({ procedure: "حشوة ضوئية" }) && !needsLab({ procedure: "قلع" }));

const plans = [
  plan("pl1", "p1", [item("a", "تاج زركون", ["16"]), item("b", "تاج زركون", ["26"]), item("c", "حشوة ضوئية", ["36"]), item("d", "تاج زركون", ["46"], true)]),
  plan("pl2", "p2", [item("x", "تاج زركون", ["11"])]),
];
eq("مرشّحو المريض: التيجان المفتوحة فقط", labPlanCandidates(plans, "p1").map((o) => o.item.id), ["a", "b"]);
eq("التضييق بالسنّ", labPlanCandidates(plans, "p1", "26").map((o) => o.item.id), ["b"]);
eq("ربط تلقائي حين مرشّح وحيد (السنّ)", autoLabLink(plans, "p1", "16"), { planId: "pl1", planItemId: "a" });
eq("بندان بلا سنّ ← لا ربط تلقائي", autoLabLink(plans, "p1"), undefined);
eq("مريض آخر لا يرى بنود غيره", autoLabLink(plans, "p2"), { planId: "pl2", planItemId: "x" });
eq("سنّ البند الوحيد", labToothOf(item("z", "تاج", ["16"])), "16");
eq("بند بسنّين لا يُملأ سنّه تلقائيًا", labToothOf(item("z", "جسر", ["16", "17"])), undefined);

// ───── هـ2: احجز التركيب لنفس السنّ والبند
eq("طلب مربوط ← السنّ والبند", labFitParams({ patientId: "p1", planItemId: "a", tooth: "16" }, plans), { teeth: "16", planItemIds: "a" });
eq("طلب قديم بلا ربط وبسنّ مطابق لبند وحيد ← يلتقطه", labFitParams({ patientId: "p1", tooth: "26" }, plans), { teeth: "26", planItemIds: "b" });
eq("طلب بلا سنّ ولا ربط ← لا تخمين", labFitParams({ patientId: "p1" }, plans), {});
eq("بند مربوط أُنجز ← يسقط الربط ويبقى السنّ", labFitParams({ patientId: "p1", planItemId: "d", tooth: "46" }, plans), { teeth: "46" });
eq("البند المربوط يُفضَّل على المطابقة بالسنّ", labPlanItem({ patientId: "p1", planItemId: "b", tooth: "16" }, plans)?.item.id, "b");
const hook = read("src/hooks/useLabAdvance.ts");
ok("هـ2: الحجز يمرّر وسائط الربط", /labFitParams\(o,/.test(hook) && /احجز التركيب/.test(hook));

// ───── واجهات الطلب (الشكلان + طلب سريع من الموعد)
for (const f of ["src/app/clinic/lab.tsx", "src/components/bento/screens/LabBento.tsx"]) {
  const s = read(f);
  ok(`${f}: يعرض LabPlanLink ويحفظ الربط`, /<LabPlanLink/.test(s) && /\.\.\.\(link \?\? \{\}\)/.test(s));
}
ok("الطلب السريع من نموذج الموعد يربط تلقائيًا", /autoLabLink\(/.test(read("src/components/clinic/ApptTypeSettings.tsx")));

// ───── ج1: إنهاء الزيارة يعلّم البند المطابق
const vp = [plan("v1", "p1", [item("i1", "تاج زركون", ["16"]), item("i2", "تاج زركون", ["26"]), item("i3", "حشوة ضوئية", ["36"]), item("i4", "قلع", [], false)]), plan("v2", "p3", [item("only", "حشوة ضوئية")])];
const appt = (o: any) => ({ patientId: "p1", procedure: "تاج زركون", ...o });
eq("بسنّ مطابق ← بند السنّ", autoVisitItems(appt({ teeth: ["16"] }), vp), ["i1"]);
eq("بسنّين ← بند لكل سنّ", autoVisitItems(appt({ teeth: ["16", "26"] }), vp), ["i1", "i2"]);
eq("سنّ بلا بند ← لا شيء", autoVisitItems(appt({ teeth: ["11"] }), vp), []);
eq("بلا أسنان وبندان مطابقان ← لا تخمين", autoVisitItems(appt({}), vp), []);
eq("بلا أسنان وبند وحيد ← يلتقطه", autoVisitItems({ patientId: "p3", procedure: "حشوة ضوئية" }, vp), ["only"]);
eq("موعد مربوط أصلًا ← لا شيء (يُعالَج كما كان)", autoVisitItems(appt({ teeth: ["16"], planItemIds: ["i2"] }), vp), []);
eq("بند منجز لا يُلتقط", autoVisitItems(appt({ teeth: ["46"] }), [plan("v3", "p1", [item("dd", "تاج زركون", ["46"], true)])]), []);
const sheet = read("src/components/clinic/VisitSheet.tsx");
ok("ج1: الورقة تسبق التعليم المسبق للمطابق", /autoVisitItems\(appt, plans\)/.test(sheet));
ok("ج1: visitNeedsSheet يستقبل الخطط وينادي autoVisitItems", /visitNeedsSheet\(a: [^)]*plans\?: TreatmentPlan\[\]/.test(sheet) || /plans\?: TreatmentPlan\[\]\): boolean/.test(sheet));
ok("ج1: المستدعون يمرّرون الخطط", /visitNeedsSheet\(a, plans\)/.test(read("src/components/clinic/TodayFlow.tsx")) && (read("src/components/clinic/hub/DayTab.tsx").match(/visitNeedsSheet\(a, plans\)/g) ?? []).length === 2);

// ───── ج3: اقتراح موعد المتابعة من الخطة
const fp = (o: any) => nextPlanFollowUp({ plans: [], appointments: [], patientId: "p1", doneItemIds: [], visitDate: "2026-12-20", today: "2026-12-20", ...o });
const fplans = [plan("f1", "p1", [item("n1", "حشوة ضوئية", ["36"]), { ...item("n2", "قلع", ["48"]), dueOn: "2026-12-27" }, item("n3", "تاج زركون", ["16"])])];
eq("بلا خطط ← لا اقتراح", fp({}), undefined);
eq("الأقرب بالتاريخ المستهدف أولًا", fp({ plans: fplans })?.itemId, "n2");
eq("تاريخ مستهدف بعد الزيارة ← يُستعمل", fp({ plans: fplans })?.due, "2026-12-27");
eq("المستهدف علامته true", fp({ plans: fplans })?.targeted, true);
eq("بلا تاريخ مستهدف ← بعد أسبوع من الزيارة", fp({ plans: [plan("f2", "p1", [item("k", "حشوة ضوئية", ["36"])])] })?.due, "2026-12-27");
eq("الأسبوع هو الافتراضي", FOLLOWUP_DEFAULT_DAYS, 7);
eq("تاريخ مستهدف مضى ← يُعاد لأسبوع بعد الزيارة", fp({ plans: [plan("f3", "p1", [{ ...item("old", "قلع", ["48"]), dueOn: "2026-12-01" }])] })?.due, "2026-12-27");
eq("ما يُنجَز الآن لا يُقترح", fp({ plans: fplans, doneItemIds: ["n2"] })?.itemId, "n1");
eq("بند عليه موعد قادم لا يُقترح", fp({ plans: fplans, appointments: [{ status: "scheduled", date: "2026-12-25", planItemIds: ["n2"] }] })?.itemId, "n1");
eq("موعد منتهٍ لا يحجب", fp({ plans: fplans, appointments: [{ status: "done", date: "2026-12-25", planItemIds: ["n2"] }] })?.itemId, "n2");
eq("مريض آخر لا يظهر", fp({ plans: fplans, patientId: "zz" }), undefined);
eq("كل البنود منجزة ← لا اقتراح", fp({ plans: [plan("f4", "p1", [item("d1", "قلع", [], true)])] }), undefined);
eq("اقتراح بسنّه وخطته", fp({ plans: [plan("f5", "p1", [item("s1", "تاج زركون", ["16"])])] }), { itemId: "s1", planId: "f5", procedure: "تاج زركون", teeth: ["16"], due: "2026-12-27", targeted: false });
ok("ج3: الورقة تعرض الاقتراح وتمرّر البند والسنّ لنموذج الموعد", /visitNextSteps\(/.test(sheet) && /planItemIds: \[planFollowUp\.itemId\]/.test(sheet) && /planItemIds: book\.planItemIds\.join/.test(sheet));
ok("ج3: لا يظهر مع المتابعة الدورية/النمطية", /!followUps\.length && !typeSuggestions\.length/.test(readFileSync("src/lib/liveFinish.ts", "utf8")));

// ───── د1: الإجراء في الكتالوج يحمل الموافقة المطلوبة
ok("د1: ProcedureDef فيه consentTemplateId", /consentTemplateId\?: string;/.test(typeBlock(idx, "ProcedureDef")));
eq("قلع ← موافقة القلع", requiredConsent("قلع", DEFAULT_PROCEDURES)?.id, "extraction");
eq("معالجة لبية ← موافقة العصب", requiredConsent("معالجة لبية", DEFAULT_PROCEDURES)?.id, "endo");
eq("اسم حر «سحب عصب» يطابق بالكلمات", requiredConsent("سحب عصب", DEFAULT_PROCEDURES)?.id, "endo");
eq("زرع ← موافقة الزرع", requiredConsent("زرع", DEFAULT_PROCEDURES)?.id, "implant");
eq("حشوة بلا موافقة", requiredConsent("حشوة", DEFAULT_PROCEDURES), null);
eq("اسم مجهول ← null", requiredConsent("شيء غريب", DEFAULT_PROCEDURES), null);
eq("بلا اسم ← null", requiredConsent(undefined, DEFAULT_PROCEDURES), null);
eq("معرّف قالب محذوف لا ينكسر", requiredConsent("قلع", [{ ...DEFAULT_PROCEDURES[3], consentTemplateId: "zzz" }]), null);
ok("كل موافقة افتراضية موجودة في القوالب", DEFAULT_PROCEDURES.every((p) => !p.consentTemplateId || CONSENT_TEMPLATES.some((t) => t.id === p.consentTemplateId)));
const procUi = read("src/app/clinic/procedures.tsx");
ok("د1: محرر الإجراء يختار الموافقة ويحفظها", /CONSENT_TEMPLATES\.map/.test(procUi) && /consentTemplateId: form\.consent/.test(procUi) && /consent: p\.consentTemplateId/.test(procUi));

// ───── د4: سجل التعقيم يرتبط بالجلسة
const cyc = (id: string, o: any = {}) => ({ id, kind: "cycle", date: "2026-12-20", time: "08:00", device: "أوتوكلاف", load: "قبضات", passed: true, validDays: 7, createdAt: 1, ...o }) as any;
eq("أحدث دورة صالحة", suggestCycleForVisit([cyc("a", { time: "08:00" }), cyc("b", { time: "10:00" })], "2026-12-20")?.id, "b");
eq("الفاشلة لا تُقترح", suggestCycleForVisit([cyc("a", { passed: false })], "2026-12-20"), undefined);
eq("اختبار بيولوجي لا يُقترح", suggestCycleForVisit([cyc("a", { kind: "spore" })], "2026-12-20"), undefined);
eq("المنتهية لا تُقترح", suggestCycleForVisit([cyc("a", { date: "2026-12-01", validDays: 3 })], "2026-12-20"), undefined);
eq("المرتبطة بجلسة لا تُقترح", suggestCycleForVisit([cyc("a", { sessionId: "s9" }), cyc("b", { time: "07:00" })], "2026-12-20")?.id, "b");
eq("دورة بعد تاريخ الزيارة لا تُقترح", suggestCycleForVisit([cyc("a", { date: "2026-12-21" })], "2026-12-20"), undefined);
eq("الجلسات الجديدة للمريض فقط", newSessionIdsFor(new Set(["s1"]), [{ id: "s1", patientId: "p1" }, { id: "s2", patientId: "p1" }, { id: "s3", patientId: "p2" }], "p1"), ["s2"]);
eq("لا جلسات جديدة ← فارغ", newSessionIdsFor(new Set(["s1"]), [{ id: "s1", patientId: "p1" }], "p1"), []);
eq("دورات الجلسة", cyclesOfSession([cyc("a", { sessionId: "s1" }), cyc("b")], "s1").map((c) => c.id), ["a"]);
ok("د4: الورقة تربط الدورة بعد الإنهاء بأول جلسة جديدة", /updateCycle\(cycleSuggestion\.id, \{ sessionId: sid \}\)/.test(sheet) && /sessionsBefore/.test(sheet));
ok("د4: المتجر فيه updateCycle", /updateCycle: \(id, patch\)/.test(read("src/store/useExtras.ts")));
for (const f of ["src/components/clinic/tables/SterilTable.tsx", "src/app/clinic/sterilization.tsx", "src/components/bento/screens/SterilizationBento.tsx"]) ok(`د4: ${f} يُظهر «مرتبطة بجلسة»`, /مرتبطة بجلسة/.test(read(f)));

// ───── دليل الميزات
for (const id of ["link-lab-plan", "link-visit-autotick", "link-visit-followup", "link-consent-catalog", "link-steril-session"]) ok(`دليل: بند ${id}`, GUIDE_ITEMS.some((g) => g.id === id && g.since === 25));

console.log(fail ? `\n✗ ${fail} فشل` : "\n✓ كل الفحوص نجحت");
process.exit(fail ? 1 : 0);
