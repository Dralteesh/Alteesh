/** مرحلة 3 (قوالب الخطط + «مؤكد»): npx --yes tsx scripts/tests/treatment/test-phase3.ts */
import { ARCH_SCOPES, archItems, archTeeth, itemsFromTemplate, sanitizePlanTemplates, templateFromPlan, templateSummary } from "../../../src/lib/treatment/planTemplates";
import { askedPatch, confirmPatch, isAsked, isConfirmed, needsConfirm, statusMetaOf, unconfirmPatch, withConfirmReset } from "../../../src/lib/schedule/apptConfirm";
import { STATUS_META } from "../../../src/constants/clinic";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` → ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`}`);
};
const prices = [{ id: "p", name: "تاج", price: 200, currency: "base", active: true, createdAt: 0 }] as never;
const it = (id: string, procedure: string, extra: Record<string, unknown> = {}) => ({ id, procedure, cost: 100, done: false, ...extra }) as never;

// ── قالب من خطة
const plan = { title: "تأهيل علوي", items: [it("1", "حشوة", { teeth: ["16"], cost: 80, discount: 20, done: true, sessionId: "s" }), it("2", "تاج", { tooth: "17، 26", cost: 0 }), it("3", "كشف", { cost: 5 }), it("4", "  ", {})] } as never;
const t = templateFromPlan("t1", "", plan, []);
eq("اسم القالب الافتراضي = عنوان الخطة", t?.name, "تأهيل علوي");
eq("يحفظ الإجراء والأسنان والتكلفة الإجمالية دون خصم/إنجاز", t?.items, [
  { procedure: "حشوة", teeth: ["16"], cost: 80 },
  { procedure: "تاج", teeth: ["17", "26"], cost: 0 },
  { procedure: "كشف", cost: 5 },
]);
eq("خطة بلا بنود صالحة = null", templateFromPlan("t", "x", { title: "x", items: [it("1", " ")] } as never, []), null);
eq("اسم مكرر يُرقَّم", templateFromPlan("t2", "تأهيل علوي", plan, [{ name: "تأهيل علوي" }])?.name, "تأهيل علوي (2)");

// ── تطبيق القالب
const made = itemsFromTemplate(t!, prices, 1);
eq("بند لكل سنّ", made.map((x) => [x.procedure, x.tooth]), [["حشوة", "16"], ["تاج", "17"], ["تاج", "26"], ["كشف", undefined]]);
eq("التكلفة المحفوظة تغلب، والصفر يؤخذ من الأسعار", made.map((x) => x.cost), [80, 200, 200, 5]);
eq("لا خصم ولا إنجاز في البنود الجديدة", made.every((x) => !("discount" in x) && !("done" in x)), true);

// ── نطاقات الأسنان
const perm = archTeeth("full", "permanent")!;
eq("الفم كاملاً بلا رحى العقل = 28", perm.length, 28);
eq("مع رحى العقل = 32", archTeeth("full", undefined, { wisdom: true })!.length, 32);
eq("العلوي 14 والسفلي 14", [archTeeth("upper", "permanent")!.length, archTeeth("lower", "permanent")!.length], [14, 14]);
eq("العلوي يبدأ بـ11 والسفلي بـ31", [archTeeth("upper", "permanent")![0], archTeeth("lower", "permanent")![0]], ["11", "31"]);
eq("لا رحى عقل في الافتراضي", perm.some((x) => ["18", "28", "38", "48"].includes(x)), false);
eq("اللبنية: 20 سنًّا والعلوي 10", [archTeeth("full", "primary")!.length, archTeeth("upper", "primary")!.length], [20, 10]);
eq("المختلطة = null (يحدّدها الطبيب)", archTeeth("full", "mixed"), null);
eq("ثلاثة نطاقات جاهزة", ARCH_SCOPES.map((s) => s.id), ["full", "upper", "lower"]);

const r = archItems("lower", "تاج", { teeth: { "36": "missing", "46": "implant", "37": "caries" }, dentition: "permanent" }, prices, 1)!;
eq("يتخطّى المفقود فقط", [r.skipped, r.items.length], [["36"], 13]);
eq("الزرعة والنخر لا يُتخطّيان", r.items.some((x) => x.tooth === "46") && r.items.some((x) => x.tooth === "37"), true);
eq("سعر النطاق من قائمة الأسعار وبند لكل سنّ", [r.items[0].cost, r.items[0].teeth], [200, ["31"]]);
eq("إجراء فارغ أو مختلطة = null", [archItems("full", "  ", { teeth: {}, dentition: "permanent" }, prices, 1), archItems("full", "تاج", { teeth: {}, dentition: "mixed" }, prices, 1)], [null, null]);

// ── تنظيف بيانات تالفة
eq("sanitize: غير مصفوفة", sanitizePlanTemplates({ a: 1 }), []);
eq("sanitize: يسقط التالف ويصلح الأسنان والتكلفة", sanitizePlanTemplates([
  { id: "a", name: "ق", items: [{ procedure: "حشو", teeth: ["16", "x", 5], cost: "50" }, { procedure: "" }, null] },
  { id: "b", name: "فارغ", items: [] },
  { name: "بلا معرّف", items: [] },
]), [{ id: "a", name: "ق", items: [{ procedure: "حشو", teeth: ["16"], cost: 50 }] }]);
eq("وصف القالب", templateSummary(t!), "4 بند • حشوة، تاج، كشف");

// ── «مؤكد»
const ap = (extra: Record<string, unknown> = {}) => ({ status: "scheduled", date: "2026-12-21", startTime: "10:00", ...extra }) as never;
eq("مجدول غير مؤكد يحتاج تأكيدًا", [needsConfirm(ap()), isConfirmed(ap()), isAsked(ap())], [true, false, false]);
eq("أُرسل ≠ مؤكد", [isAsked(ap({ confirmAskedAt: 1 })), isConfirmed(ap({ confirmAskedAt: 1 })), needsConfirm(ap({ confirmAskedAt: 1 }))], [true, false, true]);
eq("مؤكد يلغي «أُرسل»", [isConfirmed(ap({ confirmedAt: 2 })), isAsked(ap({ confirmedAt: 2, confirmAskedAt: 1 })), needsConfirm(ap({ confirmedAt: 2 }))], [true, false, false]);
eq("المؤكد لا يظهر إلا لمجدول", [isConfirmed(ap({ confirmedAt: 2, status: "done" })), isConfirmed(ap({ confirmedAt: 2, status: "cancelled" }))], [false, false]);
eq("عرض «مؤكد» فقط للمجدول المؤكد", [statusMetaOf(ap({ confirmedAt: 2 })).label, statusMetaOf(ap()).label, statusMetaOf(ap({ status: "arrived", confirmedAt: 2 })).label], ["مؤكد", STATUS_META.scheduled.label, STATUS_META.arrived.label]);
eq("ختم الطلب والتأكيد والإلغاء", [Object.keys(askedPatch(5)), confirmPatch(5), unconfirmPatch()], [["confirmAskedAt"], { confirmedAt: 5, confirmAskedAt: undefined }, { confirmedAt: undefined, confirmAskedAt: undefined }]);

const conf = { date: "2026-12-21", startTime: "10:00", confirmedAt: 9, confirmAskedAt: undefined };
eq("تغيير الوقت يمسح التأكيد", withConfirmReset(conf, { startTime: "11:00" }), { startTime: "11:00", confirmedAt: undefined, confirmAskedAt: undefined });
eq("تغيير التاريخ يمسح التأكيد", withConfirmReset(conf, { date: "2026-12-22" }), { date: "2026-12-22", confirmedAt: undefined, confirmAskedAt: undefined });
eq("نفس التاريخ والوقت لا يمسح", withConfirmReset(conf, { date: "2026-12-21", startTime: "10:00", notes: "x" }), { date: "2026-12-21", startTime: "10:00", notes: "x" });
eq("تعديل غير الوقت لا يمسح", withConfirmReset(conf, { procedure: "حشوة" }), { procedure: "حشوة" });
eq("المُستدعي الذي يحدّد التأكيد بنفسه لا يُمسّ", withConfirmReset(conf, { startTime: "11:00", ...confirmPatch(7) }), { startTime: "11:00", confirmedAt: 7, confirmAskedAt: undefined });
eq("موعد بلا تأكيد لا يتغيّر", withConfirmReset({ date: "a", startTime: "b" }, { startTime: "c" }), { startTime: "c" });

if (failed) throw new Error(`${failed} اختبار فشل`);
console.log("\nكل اختبارات المرحلة 3 نجحت");
