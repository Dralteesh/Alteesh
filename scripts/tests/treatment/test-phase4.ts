/** مرحلة 4 (فترات الشفاء): npx --yes tsx scripts/tests/treatment/test-phase4.ts */
import { addRest, earliestNext, effectiveDue, healingConflicts, parseRest, planTimeline, restLabel, sessionDates } from "../../../src/lib/treatment/healing";
import { computeNeeds } from "../../../src/lib/patients/needs";
import { itemsFromTemplate, sanitizePlanTemplates, templateFromPlan } from "../../../src/lib/treatment/planTemplates";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` → ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`}`);
};
const it = (id: string, procedure: string, extra: Record<string, unknown> = {}) => ({ id, procedure, cost: 100, done: false, ...extra }) as never;

// ── التسمية والتحليل
eq("تسميات عربية", [restLabel({ n: 1, unit: "m" }), restLabel({ n: 2, unit: "w" }), restLabel({ n: 3, unit: "m" }), restLabel({ n: 10, unit: "d" }), restLabel({ n: 11, unit: "d" }), restLabel({ n: 1, unit: "d" })], ["شهر واحد", "أسبوعان", "3 أشهر", "10 أيام", "11 يومًا", "يوم واحد"]);
eq("parseRest: صالح وعربي", [parseRest("3", "m"), parseRest("٣", "w"), parseRest(" 14 ", "d")], [{ n: 3, unit: "m" }, { n: 3, unit: "w" }, { n: 14, unit: "d" }]);
eq("parseRest: مرفوض", [parseRest("", "d"), parseRest("0", "d"), parseRest("-2", "d"), parseRest("abc", "d"), parseRest("1000", "d"), parseRest("2.5", "d")], [undefined, undefined, undefined, undefined, undefined, { n: 2, unit: "d" }]);

// ── جمع الراحة
eq("أيام وأسابيع", [addRest("2026-12-21", { n: 10, unit: "d" }), addRest("2026-12-21", { n: 2, unit: "w" })], ["2026-12-31", "2027-01-04"]);
eq("أشهر عبر السنة", addRest("2026-12-21", { n: 3, unit: "m" }), "2027-03-21");
eq("قصّ نهاية الشهر", [addRest("2026-01-31", { n: 1, unit: "m" }), addRest("2024-01-31", { n: 1, unit: "m" }), addRest("2026-03-31", { n: 12, unit: "m" })], ["2026-02-28", "2024-02-29", "2027-03-31"]);

// ── الحجب
const sess = [{ id: "s1", date: "2026-12-01" }];
const dates = sessionDates(sess);
const plan = { id: "p", patientId: "a", title: "زرع", items: [it("1", "زرع - جراحة", { done: true, sessionId: "s1", rest: { n: 3, unit: "m" } }), it("2", "طبعة زرع"), it("3", "تركيب تاج")] } as never;
const items = (plan as { items: never[] }).items;
eq("البند التالي مباشرة محجوب حتى 2027-03-01", effectiveDue(items, 1, dates), { due: "2027-03-01", fromRest: true, healing: { from: items[0], startedOn: "2026-12-01", until: "2027-03-01" } });
eq("البند بعده لا يُحجب", effectiveDue(items, 2, dates).due, undefined);
eq("dueOn الأبعد يغلب", effectiveDue([items[0], it("2", "x", { dueOn: "2027-06-01" })], 1, dates).due, "2027-06-01");
eq("dueOn الأقرب يخسر أمام الراحة", effectiveDue([items[0], it("2", "x", { dueOn: "2026-12-10" })], 1, dates).due, "2027-03-01");
eq("سابق غير منجز لا يحجب", effectiveDue([it("1", "a", { rest: { n: 1, unit: "m" } }), it("2", "b")], 1, dates).due, undefined);
eq("سابق منجز بلا جلسة معروفة لا يحجب", effectiveDue([it("1", "a", { done: true, sessionId: "zz", rest: { n: 1, unit: "m" } }), it("2", "b")], 1, dates).due, undefined);
eq("أقرب موعد تالٍ", [earliestNext(plan, "2", dates), earliestNext(plan, "3", dates), earliestNext(plan, "nope", dates)], ["2027-03-01", null, null]);

// ── تحذير الحجز المبكر
eq("حجز قبل الانتهاء يحذّر", healingConflicts([plan], ["2"], "2027-02-01", sess), [{ procedure: "طبعة زرع", until: "2027-03-01", restText: "3 أشهر" }]);
eq("حجز بعد الانتهاء أو في يومه لا يحذّر", [healingConflicts([plan], ["2"], "2027-03-01", sess), healingConflicts([plan], ["2"], "2027-04-01", sess)], [[], []]);
eq("بلا تاريخ أو بلا بنود لا تحذير", [healingConflicts([plan], ["2"], undefined, sess), healingConflicts([plan], [], "2027-01-01", sess)], [[], []]);

// ── «يحتاجون موعدًا»
const patient = { id: "a", name: "أحمد", status: "active" } as never;
const base = { patients: [patient], plans: [plan], appointments: [], sessions: sess as never, labOrders: [], orthoCases: [], waitlist: [] };
eq("ضمن الشفاء لا يظهر في النافذة", computeNeeds({ ...base, today: "2026-12-21" }).filter((r) => r.kind === "plan").map((r) => r.planItemIds), [["3"]]);
const near = computeNeeds({ ...base, today: "2027-02-25" }).filter((r) => r.kind === "plan");
eq("قبل الانتهاء بأيام يظهر بـ«بعد فترة الشفاء»", [near.map((r) => r.planItemIds), near.find((r) => r.planItemIds.includes("2"))?.reason], [[["2"], ["3"]], "خلال 4 أيام • بعد فترة الشفاء"]);
const after = computeNeeds({ ...base, today: "2027-03-05" }).find((r) => r.planItemIds.includes("2"));
eq("بعد الانتهاء: متأخر ومعه «انتهت فترة الشفاء»", [after?.reason, after?.overdue], ["متأخر 4 يومًا • انتهت فترة الشفاء", true]);
eq("محجوز لا يظهر", computeNeeds({ ...base, today: "2027-03-05", appointments: [{ status: "scheduled", date: "2027-03-10", patientId: "a", planItemIds: ["2"] }] as never }).some((r) => r.planItemIds.includes("2")), false);
const noRest = { ...base, plans: [{ ...(plan as object), items: items.map((i: never) => ({ ...(i as object), rest: undefined })) }] as never };
eq("بلا راحة السلوك القديم", computeNeeds({ ...noRest, today: "2026-12-21" }).filter((r) => r.kind === "plan").map((r) => r.planItemIds), [["2", "3"]]);

// ── الخط الزمني
const tl = planTimeline(plan, sess, [], "2026-12-21");
eq("حالات الصفوف", tl.rows.map((r) => [r.state, r.date]), [["done", "2026-12-01"], ["healing", "2027-03-01"], ["ready", undefined]]);
eq("أيام الشفاء المتبقية وأقرب موعد", [tl.rows[1].daysLeft, tl.next], [70, { date: "2027-03-01", procedure: "طبعة زرع", healing: true }]);
eq("راحة الصف تظهر بين البنود", tl.rows[0].rest, { n: 3, unit: "m" });
const tl2 = planTimeline(plan, sess, [{ status: "scheduled", date: "2027-03-02", planItemIds: ["2"] }], "2026-12-21");
eq("المحجوز يخرج من الشفاء ويصير «أقرب تالٍ» البند التالي", [tl2.rows[1].state, tl2.rows[1].date, tl2.next?.procedure], ["booked", "2027-03-02", "تركيب تاج"]);
eq("موعد ماضٍ أو ملغى لا يُحسب محجوزًا", planTimeline(plan, sess, [{ status: "cancelled", date: "2027-03-02", planItemIds: ["2"] }, { status: "scheduled", date: "2026-01-01", planItemIds: ["2"] }], "2026-12-21").rows[1].state, "healing");
eq("متأخر بعد الانتهاء", planTimeline(plan, sess, [], "2027-03-10").rows[1].state, "late");
eq("جاهز: أقرب تالٍ اليوم", planTimeline({ items: [it("1", "a"), it("2", "b")] } as never, [], [], "2026-12-21").next, { date: "2026-12-21", procedure: "a", healing: false });
eq("كله منجز: لا أقرب", planTimeline({ items: [it("1", "a", { done: true })] } as never, [], [], "2026-12-21").next, undefined);

// ── القوالب تحمل الراحة
const t = templateFromPlan("t", "", { title: "زرع", items: [it("1", "جراحة", { teeth: ["36", "37"], rest: { n: 3, unit: "m" } }), it("2", "طبعة")] } as never, [])!;
eq("القالب يحفظ الراحة", t.items[0].rest, { n: 3, unit: "m" });
const made = itemsFromTemplate(t, [], 1);
eq("الراحة على آخر سنّ فقط", made.map((m) => [m.tooth, m.rest?.n]), [["36", undefined], ["37", 3], [undefined, undefined]]);
eq("sanitize يصلح الراحة ويُسقط التالفة", sanitizePlanTemplates([{ id: "a", name: "ق", items: [{ procedure: "x", cost: 1, rest: { n: "2", unit: "w" } }, { procedure: "y", cost: 1, rest: { n: 0, unit: "w" } }, { procedure: "z", cost: 1, rest: { n: 2, unit: "q" } }] }])[0].items.map((i) => i.rest), [{ n: 2, unit: "w" }, undefined, undefined]);

if (failed) throw new Error(`${failed} اختبار فشل`);
console.log("\nكل اختبارات المرحلة 4 نجحت");
