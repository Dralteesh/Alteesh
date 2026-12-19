/**
 * خطة الربط، المرحلة 2: أ2 (بدء الزيارة) • أ3 (ربط القديم تقريبًا) • ب1 (بطاقة «ما حدث اليوم») • ج2 (اقتراح الدفعة).
 * تشغيل: npx --yes tsx scripts/test-link2.ts
 */
import { readFileSync } from "node:fs";
import {
  apptOfSession,
  approxAppt,
  dayHasMore,
  dueInstallmentForPlan,
  listPriceSuggestion,
  photoCounts,
  startVisitPatch,
  visitDay,
  visitGroups,
  visitKeyOf,
  visitPull,
  visitRefOf,
  visitRefOfAppt,
  type VisitData,
} from "../src/lib/visitLink";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");

const appt = (id: string, extra: Record<string, unknown> = {}) =>
  ({ id, patientId: "p1", date: "2026-12-10", startTime: "10:00", durationMin: 30, procedure: "حشوة", status: "done", createdAt: 1, ...extra }) as any;
const sess = (id: string, extra: Record<string, unknown> = {}) => ({ id, patientId: "p1", date: "2026-12-10", procedure: "حشوة", cost: 100, createdAt: 1, ...extra }) as any;
const item = (id: string, procedure: string, teeth: string[] = [], done = false, extra: Record<string, unknown> = {}) =>
  ({ id, procedure, teeth, tooth: teeth[0], cost: 100, done, ...extra }) as any;
const plan = (id: string, items: any[]) => ({ id, patientId: "p1", title: "خطة", items, createdAt: 1 }) as any;

// ───── أ2: بدء الزيارة
let n = 0;
const gen = () => `v${++n}`;
const st1 = startVisitPatch({ status: "scheduled" }, 1000, gen);
eq("البدء من «مجدول»: وصل + startedAt + معرّف محجوز", st1, { status: "arrived", startedAt: 1000, endedAt: undefined, sessionId: "v1" });
const st2 = startVisitPatch({ status: "arrived", startedAt: 500, sessionId: "old" }, 2000, gen);
eq("إعادة الضغط تُبقي المعرّف والوقت", [st2?.sessionId, st2?.startedAt], ["old", 500]);
eq("زيارة منتهية لا تبدأ", startVisitPatch({ status: "arrived", visitDone: true }, 1, gen), null);
eq("ملغى/لم يحضر لا يبدأ", [startVisitPatch({ status: "cancelled" }, 1, gen), startVisitPatch({ status: "no_show" }, 1, gen)], [null, null]);

const plans = [plan("pl", [item("i1", "حشوة", ["16"]), item("i2", "قشرة"), item("i3", "قلع", ["38"], true)])];
eq("السحب: موعد مربوط ببند ← إجراؤه وأسنانه من البند", visitPull({ patientId: "p1", procedure: "حشوة", planItemIds: ["i1"] }, plans), { procedure: "حشوة", teeth: ["16"], itemIds: ["i1"] });
eq("السحب: موعد بلا ربط ← البند المطابق بالإجراء والسنّ", visitPull({ patientId: "p1", procedure: "حشوة", teeth: ["16"] }, plans).itemIds, ["i1"]);
eq("السحب: أسنان الموعد تغلب أسنان البند", visitPull({ patientId: "p1", procedure: "حشوة", teeth: ["17"], planItemIds: ["i1"] }, plans).teeth, ["17"]);
eq("السحب: بند وحيد بنفس الإجراء بلا أسنان", visitPull({ patientId: "p1", procedure: "قشرة" }, plans).itemIds, ["i2"]);
eq("السحب: معرّف بند مجهول يُتجاهل", visitPull({ patientId: "p1", procedure: "حشوة", planItemIds: ["zz"] }, plans).itemIds, []);
eq("السحب: مريض آخر ← لا بنود", visitPull({ patientId: "p2", procedure: "حشوة", planItemIds: ["i1"] }, plans).itemIds, []);

// ───── أ3: ربط القديم تقريبًا (نفس المريض ونفس اليوم، بلا تخمين)
const one = [appt("a1")];
eq("موعد وحيد في اليوم ← يُربط", approxAppt({ patientId: "p1", date: "2026-12-10" }, one)?.id, "a1");
eq("يوم آخر ← لا ربط", approxAppt({ patientId: "p1", date: "2026-12-11" }, one), undefined);
eq("مريض آخر ← لا ربط", approxAppt({ patientId: "p2", date: "2026-12-10" }, one), undefined);
eq("الملغى والمؤجَّل ومن لم يحضر لا يُحسبون", approxAppt({ patientId: "p1", date: "2026-12-10" }, [appt("c", { status: "cancelled" }), appt("d", { status: "postponed" }), appt("e", { status: "no_show" })]), undefined);
eq("الملغى لا يزاحم الحيّ", approxAppt({ patientId: "p1", date: "2026-12-10" }, [appt("c", { status: "cancelled" }), appt("a1")])?.id, "a1");
const two = [appt("a1", { procedure: "حشوة", teeth: ["16"] }), appt("a2", { procedure: "تنظيف" })];
eq("موعدان بلا إجراء في السجل ← لا تخمين", approxAppt({ patientId: "p1", date: "2026-12-10" }, two), undefined);
eq("موعدان: يُضيَّق بالإجراء", approxAppt({ patientId: "p1", date: "2026-12-10", procedure: "تنظيف" }, two)?.id, "a2");
eq("موعدان: إجراء لا يطابق أحدًا ← لا ربط", approxAppt({ patientId: "p1", date: "2026-12-10", procedure: "قلع" }, two), undefined);
const twoSame = [appt("a1", { teeth: ["16"] }), appt("a2", { teeth: ["26"] })];
eq("نفس الإجراء: يُضيَّق بالسنّ", approxAppt({ patientId: "p1", date: "2026-12-10", procedure: "حشوة", tooth: "26" }, twoSame)?.id, "a2");
eq("نفس الإجراء وسنّ لا يطابق ← لا ربط", approxAppt({ patientId: "p1", date: "2026-12-10", procedure: "حشوة", tooth: "46" }, twoSame), undefined);
eq("نفس الإجراء بلا سنّ ← لا ربط", approxAppt({ patientId: "p1", date: "2026-12-10", procedure: "حشوة" }, twoSame), undefined);

eq("جلسة بـappointmentId ← ربط دقيق", apptOfSession(sess("s1", { appointmentId: "a2" }), two), { appt: two[1], approx: false });
eq("أول جلسة تحمل معرّف الزيارة المحجوز ← ربط دقيق", apptOfSession(sess("v9"), [appt("a1", { sessionId: "v9" }), appt("a2")])?.approx, false);
eq("جلسة قديمة بلا ربط ← تقريبي", apptOfSession(sess("old"), one), { appt: one[0], approx: true });
eq("موعد محذوف + لا بديل ← بلا ربط", apptOfSession(sess("s1", { appointmentId: "gone" }), []), undefined);
eq("مفتاح الزيارة بموعد", visitKeyOf(sess("s1", { appointmentId: "a1" }), one), "a:a1");
eq("مفتاح الزيارة بلا موعد ← مريض ويوم", visitKeyOf(sess("s1"), []), "d:p1|2026-12-10");

// تجميع جلسات الزيارة الواحدة: البطاقة مرة واحدة (الأحدث أولًا)
const list = [sess("s3", { appointmentId: "a1" }), sess("s2", { appointmentId: "a1" }), sess("s1", { date: "2026-11-01" })];
const g = visitGroups(list, one);
eq("أول جلسة من الزيارة تحمل البطاقة فقط", [g.get("s3")?.first, g.get("s2")?.first, g.get("s1")?.first], [true, false, true]);

// ───── ب1: بطاقة «ما حدث اليوم»
const data = (over: Partial<VisitData> = {}): VisitData => ({
  appointments: [appt("a1", { sessionId: "v1", startedAt: 5, endedAt: 9, visitDone: true, planItemIds: ["i1"] })],
  sessions: [sess("v1", { appointmentId: "a1", cost: 250, tooth: "16" }), sess("s2", { appointmentId: "a1", procedure: "تنظيف", cost: 50 })],
  plans: [plan("pl", [item("i1", "حشوة", ["16"], true), item("i2", "تاج", ["16"], false)])],
  payments: [],
  prescriptions: [],
  stockMoves: [],
  labOrders: [],
  consents: [],
  exams: [],
  cycles: [],
  photos: [],
  ...over,
});
const ALL = { money: true, rx: true, lab: true, consents: true, exams: true, photos: true, steril: true, stock: true };
const d0 = data();
const ref0 = visitRefOf(d0.sessions[0], d0.sessions, d0.appointments);
eq("مرجع الزيارة: الجلسات والمعرّف والموعد", [ref0.key, ref0.apptId, ref0.visitId, ref0.sessionIds.sort(), ref0.approxOk], ["a:a1", "a1", "v1", ["s2", "v1"], true]);
const day0 = visitDay(ref0, d0, ALL);
eq("الجلسات والمجموع", [day0.sessions.length, day0.charged], [2, 300]);
eq("الزيارة المنتهية ليست جارية", day0.open, false);

const exactData = data({
  payments: [
    { id: "pay1", patientId: "p1", date: "2026-12-10", amount: 300, apptId: "a1", sessionId: "v1", createdAt: 1 },
    { id: "pay2", patientId: "p1", date: "2026-12-10", amount: 40, note: "قديمة", createdAt: 1 },
    { id: "pay3", patientId: "p1", date: "2026-11-10", amount: 9, createdAt: 1 },
    { id: "pay4", patientId: "p2", date: "2026-12-10", amount: 9, createdAt: 1 },
    { id: "pay5", patientId: "p1", date: "2026-12-10", amount: 7, sessionId: "غيرها", createdAt: 1 },
  ],
  prescriptions: [
    { id: "rx1", patientId: "p1", date: "2026-12-10", lines: [{ drug: "أموكسيسيلين", dosage: "" }], sessionId: "v1", createdAt: 1 },
    { id: "rx2", patientId: "p1", date: "2026-12-10", lines: [{ drug: "إيبوبروفين", dosage: "" }], createdAt: 1 },
    { id: "rx3", patientId: "p1", date: "2026-12-09", lines: [{ drug: "x", dosage: "" }], createdAt: 1 },
  ],
  labOrders: [
    { id: "lab1", patientId: "p1", work: "تاج زركون", tooth: "16", sentOn: "2026-12-01", status: "sent", paid: false, sessionId: "s2", createdAt: 1 },
    { id: "lab2", patientId: "p1", work: "جسر", sentOn: "2026-12-10", status: "sent", paid: false, createdAt: 1 },
    { id: "lab3", patientId: "p1", work: "قشرة", sentOn: "2026-11-01", fittedOn: "2026-12-10", status: "fitted", paid: false, createdAt: 1 },
    { id: "lab4", patientId: "p1", work: "طقم", sentOn: "2026-11-01", status: "sent", paid: false, createdAt: 1 },
  ],
  consents: [{ id: "c1", patientId: "p1", templateId: "t", title: "موافقة قلع", body: "", date: "2026-12-10", signed: true, createdAt: 1 }],
  exams: [{ id: "e1", patientId: "p1", date: "2026-12-10", teeth: {}, diagnoses: [{ id: "d", code: "K02", label: "x" }], sessionId: "v1", createdAt: 1 }],
  photos: [
    { id: "ph1", patientId: "p1", kind: "before", takenAt: "2026-12-10", apptId: "a1" },
    { id: "ph2", patientId: "p1", kind: "after", takenAt: "2026-12-10", sessionId: "v1" },
    { id: "ph3", patientId: "p1", kind: "xray", takenAt: "2026-12-10" },
    { id: "ph4", patientId: "p1", kind: "xray", takenAt: "2026-10-10" },
  ] as any,
  cycles: [
    { id: "cy1", kind: "cycle", date: "2026-12-10", time: "08:00", device: "أوتوكلاف", load: "", passed: true, validDays: 30, sessionId: "v1", createdAt: 1 },
    { id: "cy2", kind: "cycle", date: "2026-12-10", time: "08:30", device: "آخر", load: "", passed: false, validDays: 30, createdAt: 1 },
  ],
  stockMoves: [
    { id: "m1", itemId: "gloves", kind: "out", quantity: 2, after: 8, sessionId: "v1", createdAt: 1 },
    { id: "m2", itemId: "gloves", kind: "out", quantity: 1, after: 7, createdAt: 1 },
  ],
});
const dd = visitDay(visitRefOf(exactData.sessions[0], exactData.sessions, exactData.appointments), exactData, ALL);
eq("الدفعات: الدقيق + تقريبي نفس اليوم فقط (لا يوم آخر ولا مريض آخر ولا مربوطة بغيرها)", dd.payments.map((p) => [p.id, p.approx]), [["pay1", false], ["pay2", true]]);
eq("المدفوع", dd.paid, 340);
eq("الوصفات: الدقيقة والتقريبية بنفس اليوم", dd.prescriptions.map((p) => [p.id, p.approx]), [["rx1", false], ["rx2", true]]);
eq("المخبر: مربوط بجلسة من الزيارة + أُرسل/رُكّب اليوم تقريبًا", dd.labs.map((l) => [l.id, l.approx, l.event]), [["lab1", false, undefined], ["lab2", true, "أُرسل"], ["lab3", true, "رُكّب"]]);
eq("الموافقة بنفس اليوم تقريبًا", dd.consents.map((c) => [c.id, c.approx]), [["c1", true]]);
eq("الفحص المربوط", dd.exams.map((e) => [e.id, e.approx, e.diagnoses]), [["e1", false, 1]]);
eq("الصور: بالموعد وبالمعرّف وبنفس اليوم، لا القديمة", dd.photos.map((p) => [p.id, p.approx]), [["ph1", false], ["ph2", false], ["ph3", true]]);
eq("عدد الصور بالنوع", photoCounts(dd.photos), { before: 1, after: 1, xray: 1 });
eq("التعقيم: ربط دقيق فقط", dd.cycles.map((c) => c.id), ["cy1"]);
eq("المخزون: ربط دقيق فقط", dd.stock.map((m) => m.id), ["m1"]);
eq("عدّاد التقريبي", dd.approxCount, 6);
ok("البطاقة فيها ما يُعرض", dayHasMore(dd));

// الصلاحيات: القسم المحجوب لا يُجمع
const noMoney = visitDay(visitRefOf(exactData.sessions[0], exactData.sessions, exactData.appointments), exactData, { ...ALL, money: false, lab: false, photos: false });
eq("بلا صلاحية المال/المخبر/الصور: لا تظهر", [noMoney.payments.length, noMoney.paid, noMoney.labs.length, noMoney.photos.length], [0, 0, 0, 0]);
eq("وبقيت الأقسام المسموحة", [noMoney.prescriptions.length, noMoney.consents.length], [2, 1]);

// يومان بزيارتين: لا نسب تقريبي بين الزيارتين
const dbl = data({
  appointments: [appt("a1", { sessionId: "v1" }), appt("a2", { procedure: "تنظيف", startTime: "15:00" })],
  sessions: [sess("v1", { appointmentId: "a1" })],
  prescriptions: [{ id: "rxq", patientId: "p1", date: "2026-12-10", lines: [], createdAt: 1 }],
  payments: [{ id: "payx", patientId: "p1", date: "2026-12-10", amount: 5, apptId: "a1", createdAt: 1 }],
});
const rDbl = visitRefOf(dbl.sessions[0], dbl.sessions, dbl.appointments);
eq("يومان بموعدين: لا يُسمح بالتقريبي", rDbl.approxOk, false);
const dDbl = visitDay(rDbl, dbl, ALL);
eq("السجل بلا ربط لا يُنسب لإحداهما، والمربوط بالموعد يبقى", [dDbl.prescriptions.length, dDbl.payments.map((p) => p.id)], [0, ["payx"]]);

// زيارة جارية (لا جلسات بعد): المعرّف المحجوز يلتقط ما سُجّل أثناءها
const live = data({
  appointments: [appt("a1", { status: "arrived", startedAt: 5, sessionId: "v1", planItemIds: ["i2"] })],
  sessions: [],
  prescriptions: [{ id: "rx1", patientId: "p1", date: "2026-12-10", lines: [{ drug: "د", dosage: "" }], sessionId: "v1", createdAt: 1 }],
});
const rLive = visitRefOfAppt(live.appointments[0], live.sessions, live.appointments);
const dLive = visitDay(rLive, live, ALL);
eq("جارية: open + بنود مخطّطة لم تُنجَز + الوصفة المربوطة بالمعرّف المحجوز", [dLive.open, dLive.planned.map((x) => x.id), dLive.prescriptions.map((r) => r.id)], [true, ["i2"], ["rx1"]]);
eq("جارية: لا جلسات بعد", dLive.sessions.length, 0);

// ───── ج2: اقتراح الدفعة
const priceList = [{ id: "pr", name: "حشوة", price: 50000, currency: "base", active: true, createdAt: 1 }] as any;
eq("سعر القائمة لإجراء بسنّ واحد", listPriceSuggestion({ procedure: "حشوة", teeth: ["16"], priceList, usdRate: 15000 }), { unit: 50000, count: 1, total: 50000 });
eq("سعر القائمة × عدد الأسنان", listPriceSuggestion({ procedure: "حشوة", teeth: ["16", "17"], priceList, usdRate: 15000 })?.total, 100000);
eq("بلا أسنان ← مرة واحدة", listPriceSuggestion({ procedure: "حشوة", priceList, usdRate: 15000 })?.count, 1);
eq("إجراء بلا سعر ← لا اقتراح", listPriceSuggestion({ procedure: "قلع", priceList, usdRate: 15000 }), undefined);
eq("سعر بالدولار يُحوَّل", listPriceSuggestion({ procedure: "تاج", priceList: [{ ...priceList[0], name: "تاج", price: 10, currency: "USD" }], usdRate: 15000 })?.unit, 150000);

const ip = (id: string, treatmentPlanId: string | undefined, items: any[], patientId = "p1") => ({ id, patientId, title: `قسط ${id}`, items, treatmentPlanId, createdAt: 1 }) as any;
const it = (id: string, due: string, amount: number, paidOn?: string) => ({ id, due, amount, ...(paidOn ? { paidOn } : {}) });
const inst = [ip("ip1", "pl", [it("x", "2026-12-20", 100), it("y", "2026-12-01", 80), it("z", "2026-11-01", 70, "2026-11-02")])];
const due1 = dueInstallmentForPlan(inst, "p1", "pl", "2026-12-10");
eq("قسط الخطة: الأقدم استحقاقًا غير المسدَّد", [due1?.item.id, due1?.late], ["y", true]);
eq("قسط الخطة: خطة علاج أخرى ← لا شيء", dueInstallmentForPlan(inst, "p1", "other", "2026-12-10"), undefined);
eq("قسط الخطة: بلا خطة هدف ← لا شيء", dueInstallmentForPlan(inst, "p1", undefined, "2026-12-10"), undefined);
eq("قسط الخطة: مريض آخر ← لا شيء", dueInstallmentForPlan(inst, "p2", "pl", "2026-12-10"), undefined);
eq("قسط الخطة: خطتا تقسيط لنفس الخطة ← لا تخمين", dueInstallmentForPlan([...inst, ip("ip2", "pl", [it("q", "2026-12-30", 10)])], "p1", "pl", "2026-12-10"), undefined);
eq("قسط الخطة: كله مسدَّد ← لا شيء", dueInstallmentForPlan([ip("ip3", "pl", [it("a", "2026-12-01", 5, "2026-12-02")])], "p1", "pl", "2026-12-10"), undefined);

// ───── التركيب: المخزن والتدفّق والواجهة (فحص نصي كما في اختبارات الدفعات السابقة)
const types = read("src/types/index.ts");
const block = (name: string) => types.slice(types.indexOf(`export type ${name} = {`), types.indexOf("\n};", types.indexOf(`export type ${name} = {`)));
ok("أ2: Appointment.sessionId اختياري", /sessionId\?: string;/.test(block("Appointment")));
ok("أ2: ClinicSession.appointmentId اختياري", /appointmentId\?: string;/.test(block("ClinicSession")));
const store = read("src/store/useClinic.ts");
ok("أ2: startAppointment يحجز معرّف الزيارة", /startVisitPatch\(a, Date\.now\(\)\)/.test(store));
ok("أ2: addSession يقبل معرّفًا محجوزًا", /id: x\.id \?\? uid\(\)/.test(store));
ok("أ2: completePlanItem يربط الجلسة بالموعد ويستعمل المعرّف المحجوز", /link\?\.appointmentId/.test(store) && /link\?\.sessionId/.test(store));
const flow = read("src/lib/visitFlow.ts");
ok("أ2: الإنهاء: أول جلسة بمعرّف الزيارة وكل جلسة بالموعد", /sessionId: visitId/.test(flow) && /appointmentId: apptId/.test(flow));
ok("أ2: الإنهاء يحفظ معرّف الزيارة على الموعد", /\.\.\.plan\.apptPatch, sessionId: visitId/.test(flow));
ok("أ2: دفعة الزيارة تحمل المعرّف", /\.\.\.plan\.payment, sessionId: visitId/.test(flow));
const today = read("src/components/clinic/TodayFlow.tsx");
ok("أ2: الزر «بدء الزيارة» والتراجع يعيد المعرّف", /label: "بدء الزيارة"/.test(today) && /sessionId: a\.sessionId/.test(today));
ok("المزامنة: اسما الحقلين في سجل التعارضات", /sessionId: "الزيارة"/.test(read("src/lib/syncConflictLog.ts")) && /appointmentId: "الموعد"/.test(read("src/lib/syncConflictLog.ts")));
ok("planVisit لم يتغيّر: apptPatch كما كان (اختبارات الزيارة القديمة)", /apptPatch: \{ status: "done", visitDone: true, \.\.\.\(note/.test(read("src/lib/visitPlan.ts")));

// ───── ب1 وج2: الواجهة (فحص نصي)
const card = read("src/components/clinic/VisitDayCard.tsx");
ok("ب1: البطاقة تستعمل visitDay وvisitGroups وتُبنى عند الفتح فقط", /visitDay\(/.test(card) && /visitGroups\(/.test(card) && /open \? <VisitDayBody/.test(card));
ok("ب1: الأقسام تُحجب بالصلاحيات", /can\("clinic_payments"\)/.test(card) && /can\("clinic_prescriptions"\)/.test(card) && /can\("clinic_lab_orders"\)/.test(card) && /can\("clinic_sterilization"\)/.test(card));
ok("ب1: بطاقة واحدة لكل زيارة في القائمتين (كلاسيكي وbento)", /VisitDayToggle[^\n]*first=\{!!groups\.get\(s\.id\)\?\.first\}/.test(read("src/components/clinic/patient/SessionsSection.tsx")) && /VisitDayToggle[^\n]*first=\{!!groups\.get\(s\.id\)\?\.first\}/.test(read("src/components/bento/screens/PatientSessionsBento.tsx")));
const vs = read("src/components/clinic/VisitSheet.tsx");
ok("ج2: أزرار «سعر القائمة» و«قسط الخطة» تملأ المقبوض فقط", /listPriceSuggestion\(/.test(vs) && /dueInstallmentForPlan\(/.test(vs) && /suggest\(listSug\.total\)/.test(vs) && /suggest\(planInst\.item\.amount\)/.test(vs));
ok("ج2: لا اقتراح لزيارة التقويم ولا لمن لا يكتب المدفوعات", /canPayW && chargeNow === 0 && !isOrthoVisit\(appt\)/.test(vs) && /canPayW && !isOrthoVisit\(appt\)/.test(vs));
ok("ج2: الخطافات قبل الخروج المبكر", vs.indexOf("const priceList = useExtras") < vs.indexOf("if (!appt || !patient)"));

console.log(fail ? `\n${fail} فشل` : "\nكل الاختبارات نجحت");
process.exit(fail ? 1 : 0);
