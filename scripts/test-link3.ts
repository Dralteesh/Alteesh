/**
 * خطة الربط، المرحلة 3 (الأولى): ب2 (ختم ما يُسجَّل أثناء الزيارة) • د2 (اقتراح الموافقة عند البدء) • هـ3 (حالة المخبر في الخطة).
 * تشغيل: npx --yes tsx scripts/test-link3.ts
 */
import { readFileSync } from "node:fs";
import { consentToAsk, openVisitOf, visitDay, visitRefOfAppt, type VisitData } from "../src/lib/visitLink";
import { labStateOfItem } from "../src/lib/labLink";
import { procedureList } from "../src/lib/procedures";
import { nextStep } from "../src/lib/nextStep";
import { visitRefById } from "../src/lib/visitLink";
import { PATH_TABLE } from "../src/lib/permissions";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");

const appt = (id: string, extra: Record<string, unknown> = {}) =>
  ({ id, patientId: "p1", date: "2026-12-20", startTime: "10:00", durationMin: 30, procedure: "قلع", status: "arrived", startedAt: 1000, sessionId: `v-${id}`, createdAt: 1, ...extra }) as any;

// ───── ب2: الزيارة المفتوحة
eq("زيارة جارية وحيدة ← معرّفها وموعدها وتاريخها", openVisitOf("p1", [appt("a1")]), { apptId: "a1", visitId: "v-a1", date: "2026-12-20" });
eq("لم تبدأ (بلا startedAt) ← لا ختم", openVisitOf("p1", [appt("a1", { startedAt: undefined })]), undefined);
eq("انتهت (visitDone) ← لا ختم", openVisitOf("p1", [appt("a1", { visitDone: true })]), undefined);
eq("وصل فقط (بلا معرّف محجوز) ← لا ختم", openVisitOf("p1", [appt("a1", { sessionId: undefined })]), undefined);
eq("مريض آخر ← لا ختم", openVisitOf("p2", [appt("a1")]), undefined);
eq("زيارتان جاريتان لنفس المريض ← لا ختم (لا تخمين)", openVisitOf("p1", [appt("a1"), appt("a2")]), undefined);
eq("موعد منتهٍ بحالة done ← لا ختم", openVisitOf("p1", [appt("a1", { status: "done" })]), undefined);

// البطاقة تلتقط المختوم بربط دقيق (لا «تقريبي»)
const data: VisitData = {
  appointments: [appt("a1")], sessions: [], plans: [], payments: [], stockMoves: [], cycles: [], photos: [],
  prescriptions: [{ id: "r1", patientId: "p1", date: "2026-12-20", lines: [{ drug: "أموكسيسيلين", dosage: "" }], sessionId: "v-a1", createdAt: 1 } as any],
  labOrders: [{ id: "l1", patientId: "p1", work: "تاج", sentOn: "2026-12-20", status: "sent", paid: false, sessionId: "v-a1", createdAt: 1 } as any],
  consents: [{ id: "c1", patientId: "p1", templateId: "extraction", title: "قلع", body: "", date: "2026-12-20", signed: false, sessionId: "v-a1", createdAt: 1 } as any],
  exams: [{ id: "e1", patientId: "p1", date: "2026-12-20", teeth: {}, diagnoses: [], sessionId: "v-a1", createdAt: 1 } as any],
};
const ref = visitRefOfAppt(data.appointments[0], data.sessions, data.appointments);
const day = visitDay(ref, data, { money: true, rx: true, lab: true, consents: true, exams: true, photos: true, steril: true, stock: true });
eq("وصفة ومخبر وموافقة وفحص مختومة بمعرّف الزيارة قبل وجود جلسة ← دقيقة", [day.prescriptions.map((x) => x.approx), day.labs.map((x) => x.approx), day.consents.map((x) => x.approx), day.exams.map((x) => x.approx)], [[false], [false], [false], [false]]);
eq("لا تقدير «تقريبي» للمختوم", day.approxCount, 0);

// ───── د2: الموافقة المطلوبة عند البدء
const list = procedureList(undefined);
const ask = consentToAsk("قلع", "p1", [], list);
eq("قلع بلا موافقة مسجَّلة ← none بقالب القلع", [ask?.state, ask?.template.id], ["none", "extraction"]);
const rec = (extra: Record<string, unknown>) => ({ id: "c", patientId: "p1", templateId: "extraction", title: "قلع", body: "", date: "2026-12-01", signed: false, createdAt: 1, ...extra }) as any;
eq("محفوظة غير موقَّعة ← pending مع السجل", [consentToAsk("قلع", "p1", [rec({})], list)?.state, consentToAsk("قلع", "p1", [rec({})], list)?.record?.id], ["pending", "c"]);
eq("موقَّعة (ولو قبل شهر) ← لا سؤال", consentToAsk("قلع", "p1", [rec({ signed: true })], list), undefined);
eq("موقَّعة لمريض آخر ← يُسأل", consentToAsk("قلع", "p1", [rec({ patientId: "p2", signed: true })], list)?.state, "none");
eq("موقَّعة لقالب آخر ← يُسأل", consentToAsk("قلع", "p1", [rec({ templateId: "general", signed: true })], list)?.state, "none");
eq("إجراء بلا موافقة في الكتالوج (حشوة) ← لا سؤال", consentToAsk("حشوة", "p1", [], list), undefined);
eq("الإجراء الحر يُطابَق بالكلمات المفتاحية (زرع سن)", consentToAsk("زرع سن", "p1", [], list)?.template.id, "implant");

// ───── هـ3: حالة المخبر لكل بند
const lab = (id: string, extra: Record<string, unknown> = {}) => ({ id, planItemId: "i1", status: "sent", work: "تاج", createdAt: 1, ...extra }) as any;
eq("بلا طلب مربوط ← لا شيء", labStateOfItem("i1", [lab("l1", { planItemId: "i2" })], "2026-12-20"), undefined);
eq("طلب عند المخبر ضمن الموعد", labStateOfItem("i1", [lab("l1", { dueOn: "2026-12-25" })], "2026-12-20"), { orderId: "l1", label: "عند المخبر", status: "sent", late: false });
eq("تجاوز التسليم ← متأخر", labStateOfItem("i1", [lab("l1", { dueOn: "2026-12-10" })], "2026-12-20")?.late, true);
eq("وصل ولو تجاوز الموعد ← ليس متأخرًا", labStateOfItem("i1", [lab("l1", { status: "received", dueOn: "2026-12-10" })], "2026-12-20")?.late, false);
eq("أحدث طلب يغلب", labStateOfItem("i1", [lab("old", { status: "fitted", createdAt: 1 }), lab("new", { status: "sent", createdAt: 5 })], "2026-12-20")?.orderId, "new");

// ───── التركيب
const files = {
  rx: read("src/app/clinic/prescription-form.tsx"), rxB: read("src/components/bento/screens/RxBento.tsx"), exams: read("src/app/clinic/exams.tsx"),
  cons: read("src/app/clinic/consents.tsx"), typePanel: read("src/components/clinic/PatientTypePanel.tsx"), lab: read("src/app/clinic/lab.tsx"),
  labB: read("src/components/bento/screens/LabBento.tsx"), quick: read("src/components/clinic/ApptTypeSettings.tsx"), photos: read("src/lib/patientPhotos.ts"),
  today: read("src/components/clinic/TodayFlow.tsx"), row: read("src/components/clinic/plan/PlanItemRow.tsx"), card: read("src/components/clinic/plan/PlanCard.tsx"),
};
ok("الوصفة (كلاسيكي وbento) تُختم", files.rx.includes("visitStamp(patient.id, date)") && files.rxB.includes("visitStamp(patient.id, date)"));
ok("الفحص يُختم", files.exams.includes("...visitStamp(patient.id)"));
ok("الموافقة تُختم في الشاشة وفي لوحة النوع", (files.cons.match(/visitStamp\(patient\.id\)/g) ?? []).length === 2 && files.typePanel.includes("visitStamp(patientId)"));
ok("المخبر يُختم في الشاشة وbento والطلب السريع", files.lab.includes("visitStamp(pid)") && files.labB.includes("visitStamp(pid)") && files.quick.includes("visitStamp(patient.id)"));
ok("الصورة بلا ربط تُختم بالزيارة والمربوطة تبقى كما هي", files.photos.includes("rawMeta.sessionId || rawMeta.apptId ? rawMeta"));
ok("بدء الزيارة يسأل عن الموافقة ويبدأ قبل فتح النموذج", files.today.includes("consentToAsk(") && files.today.indexOf("go(false);\n      router.push") > 0);
ok("شاشة الموافقات تفتح مسودة القالب من الوسيط", files.cons.includes("template") && files.cons.includes("preopened"));
ok("صف البند يعرض المخبر والبطاقة تمرّر الطلبات بالصلاحية", files.row.includes("labStateOfItem(") && files.card.includes('can("clinic_lab_orders")') && files.card.includes("labOrders={labOrders}"));

// ───── ز1: مرجع الزيارة من المعرّفات
const sess1 = { id: "s1", patientId: "p1", date: "2026-12-20", procedure: "قلع", cost: 100, createdAt: 1 } as any;
const done = appt("a9", { status: "done", visitDone: true, sessionId: "s1" });
eq("بالموعد", visitRefById("p1", { apptId: "a9" }, [sess1], [done])?.apptId, "a9");
eq("بمعرّف الزيارة المحجوز", visitRefById("p1", { visitId: "s1" }, [sess1], [done])?.apptId, "a9");
eq("جلسة قديمة بلا موعد ← مرجع بالجلسة", visitRefById("p1", { visitId: "s1" }, [sess1], [])?.sessionIds, ["s1"]);
eq("مريض آخر أو معرّف مجهول ← undefined", [visitRefById("p2", { visitId: "s1" }, [sess1], [done]), visitRefById("p1", { visitId: "zz" }, [sess1], [done])], [undefined, undefined]);
ok("مسار الزيارة محروس بجدول الجلسات", PATH_TABLE["/clinic/visit"] === "clinic_sessions");

// ───── ز3: الخطوة التالية من الروابط
const base = { patientId: "p1", types: [], sessions: [], appointments: [], labOrders: [], openPlanItems: 0, today: "2026-12-20" } as any;
const op = nextStep({ ...base, appointments: [appt("a1")] });
eq("زيارة جارية ← أنهِها أولًا", [op?.id, (op?.action as any).pathname], ["visit-open", "/clinic/today"]);
const plans = [{ id: "pl", patientId: "p1", title: "خ", createdAt: 1, items: [{ id: "i1", procedure: "تاج زركون", teeth: ["16"], tooth: "16", cost: 1, done: false }] }] as any;
const fit = nextStep({ ...base, plans, labOrders: [{ id: "l1", patientId: "p1", work: "تاج", tooth: "16", status: "received", planItemId: "i1", planId: "pl", sentOn: "2026-12-01", createdAt: 1 }] });
eq("وصل العمل ← احجز التركيب بالسنّ والبند", [fit?.id, (fit?.action as any).teeth, (fit?.action as any).planItemIds], ["lab-fit", "16", "i1"]);

// ───── تركيب ز
const f2 = { card: read("src/components/clinic/VisitDayCard.tsx"), bar: read("src/components/clinic/NextStepBar.tsx"), scr: read("src/app/clinic/visit.tsx") };
ok("الأسطر قابلة للضغط وتفتح مصادرها", ["/clinic/lab", "/clinic/consents", "/clinic/exams", "/clinic/sterilization", "/clinic/inventory"].every((r) => f2.card.includes(r)));
ok("الزر في الوصفة والدفعة والصورة (كلاسيكي وbento)", [
  "src/components/clinic/patient/SessionsSection.tsx", "src/components/bento/screens/PatientSessionsBento.tsx", "src/components/clinic/patient/PaymentsSection.tsx",
  "src/components/bento/screens/PatientPaymentsBento.tsx", "src/components/clinic/photos/PhotoViewer.tsx",
].every((p) => read(p).includes("<OpenVisitLink")));
ok("الشريط يمرّر خطط المريض ويحمل السنّ والبند", f2.bar.includes("plans: plans.filter") && f2.bar.includes("planItemIds"));
ok("الشاشة مغلّفة بـ withAccess", f2.scr.includes('withAccess(VisitScreen, "clinic_sessions")'));

console.log(fail ? `\n${fail} فشل` : "\nكل اختبارات المرحلة 3 (ب2، د2، هـ3، ز1–ز3) نجحت");
process.exit(fail ? 1 : 0);
