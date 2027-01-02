/**
 * خطة الربط، المرحلة 4: د3 (المواد المستهلكة والمخزون) • و1 (فاتورة من البنود المنجزة) • و2 • ح1 • ح2.
 * تشغيل: npx --yes tsx scripts/tests/visit/test-link4.ts
 */
import { readFileSync } from "node:fs";
import { DEFAULT_PROCEDURES } from "../../../src/constants/clinic";
import { cleanQty, setSupplyQty, supplyDeductions, toggleSupply, visitSupplies } from "../../../src/lib/treatment/supplies";
import { dayPrep, gapsText, missingShort, startGaps, type PrepInput } from "../../../src/lib/schedule/dayPrep";
import { planStatement } from "../../../src/lib/money/itemStatement";
import { patientPlanFinance } from "../../../src/lib/money/planFinance";
import { billedSessionIds, invoiceDraft, itemOfSession, preselectFromPlan, preselectFromVisit } from "../../../src/lib/money/invoiceLink";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");

// ───── د3: المواد المستهلكة
const inv = (id: string, quantity: number, extra: Record<string, unknown> = {}) => ({ id, name: `م-${id}`, unit: "قطعة", quantity, minQuantity: 1, unitCost: 0, active: true, createdAt: 1, ...extra }) as any;
const proc = (supplies: { itemId: string; qty: number }[]) => [{ ...DEFAULT_PROCEDURES[1], supplies }];

eq("cleanQty يرفض غير الصالح", [cleanQty(0), cleanQty(-1), cleanQty("x"), cleanQty(NaN), cleanQty(1.234), cleanQty(99999)], [0, 0, 0, 0, 1.23, 9999]);
eq("toggleSupply يضيف بكمية 1 ثم يزيل", [toggleSupply(undefined, "a"), toggleSupply([{ itemId: "a", qty: 2 }], "a")], [[{ itemId: "a", qty: 1 }], []]);
eq("setSupplyQty يضبط ويزيل عند الصفر", [setSupplyQty([{ itemId: "a", qty: 1 }], "a", 3), setSupplyQty([{ itemId: "a", qty: 1 }], "a", 0)], [[{ itemId: "a", qty: 3 }], []]);

const L = visitSupplies({ procedure: "حشوة", teethCount: 2, list: proc([{ itemId: "a", qty: 1.5 }, { itemId: "b", qty: 2 }, { itemId: "gone", qty: 1 }, { itemId: "off", qty: 1 }]), inventory: [inv("a", 10), inv("b", 3), inv("off", 9, { active: false })] });
eq("الكمية × عدد الأسنان، والمحذوف والمعطَّل يُتجاهلان", L.map((l) => [l.itemId, l.qty, l.short]), [["a", 3, 0], ["b", 4, 1]]);
eq("بلا أسنان تُحسب مرة", visitSupplies({ procedure: "حشوة", list: proc([{ itemId: "a", qty: 2 }]), inventory: [inv("a", 10)] })[0].qty, 2);
eq("إجراء حر يُطابَق بالكلمات (ترميم ← حشوة)", visitSupplies({ procedure: "ترميم ضرس", teethCount: 1, list: proc([{ itemId: "a", qty: 1 }]), inventory: [inv("a", 5)] }).length, 1);
eq("إجراء بلا مواد ← لا شيء", visitSupplies({ procedure: "قلع", teethCount: 1, list: DEFAULT_PROCEDURES, inventory: [inv("a", 5)] }), []);
eq("الخصم لا يتجاوز المتاح (لا سالب) ويتجاهل النافد", supplyDeductions([{ itemId: "a", name: "", unit: "", qty: 4, available: 3, short: 1 }, { itemId: "z", name: "", unit: "", qty: 1, available: 0, short: 1 }]), [{ itemId: "a", qty: 3 }]);
eq("المستثنى لا يُخصم", supplyDeductions(L, new Set(["a"])).map((d) => d.itemId), ["b"]);

// ───── و1: فاتورة من البنود المنجزة
const sess = (id: string, cost: number, extra: Record<string, unknown> = {}) => ({ id, patientId: "p1", date: "2026-12-20", procedure: "حشوة", tooth: "16", cost, notes: "", createdAt: 1, ...extra }) as any;
const plan = {
  id: "pl1", patientId: "p1", title: "خطة", createdAt: 1,
  items: [
    { id: "i1", procedure: "حشوة", cost: 100, discount: 20, discountNote: "عرض", done: true, sessionId: "s1" },
    { id: "i2", procedure: "قلع", cost: 50, done: true, sessionId: "s2" },
    { id: "i3", procedure: "تاج", cost: 300, done: false },
  ],
} as any;
const sessions = [sess("s1", 80), sess("s2", 50, { procedure: "قلع" }), sess("s3", 10, { patientId: "p2" })];
const billed = billedSessionIds([{ sessionIds: ["s2"] }]);
eq("المفوتَر سابقًا", [...billed], ["s2"]);
eq("بند الجلسة بالمعرّف فقط", [itemOfSession([plan], "s1")?.item.id, itemOfSession([plan], "zz")], ["i1", undefined]);
eq("من الخطة: المنجز غير المفوتَر الموجود فقط", preselectFromPlan(plan, sessions, billed), ["s1"]);
eq("من الزيارة: يستبعد المفوتَر ومريضًا آخر والمجهول", preselectFromVisit(["s1", "s2", "s3", "nope"], sessions, "p1", billed), ["s1"]);
const d = invoiceDraft([sessions[0], sessions[1]], [plan]);
eq("السعر قبل الخصم والحسم مجموع خصم البنود", [d.lines.map((l) => l.price), d.itemDiscount, d.discountNotes], [[100, 50], 20, ["عرض"]]);
eq("الصافي = مجموع صافي الجلسات", d.lines.reduce((a, l) => a + l.qty * l.price, 0) - d.itemDiscount, 80 + 50);
eq("تكلفة جلسة عُدّلت يدويًا تبقى الصافي", (() => { const x = invoiceDraft([sess("s1", 70)], [plan]); return x.lines[0].price - x.itemDiscount; })(), 70);
eq("جلسة بلا بند خطة ← سعرها كما هو بلا خصم", invoiceDraft([sess("sx", 33)], [plan]).itemDiscount, 0);

// ───── التركيب
const proUi = read("src/app/clinic/procedures.tsx");
ok("د3: محرر الإجراء يحفظ المواد ويختارها", /toggleSupply\(form\.supplies/.test(proUi) && /supplies: form\.supplies/.test(proUi) && /supplies: p\.supplies/.test(proUi));
const vs = read("src/components/clinic/visit/VisitSheet.tsx");
ok("د3: ورقة الإنهاء تخصم بعد الإنهاء الفعلي وتختم المعرّف", /visitSupplies\(/.test(vs) && /supplyDeductions\(supplyLines, skipSupply\)/.test(vs) && /\?\.visitDone\) \{/.test(vs) && /moveStock\(d\.itemId, "out", d\.qty,[^)]*vid\)/.test(vs));
ok("د3: الخصم لمن يملك صلاحية المخزون فقط", /can\("clinic_inventory", true\)/.test(vs));
const store = read("src/store/clinic/useClinic.ts");
ok("د3: moveStock يقبل sessionId ويختمه", /sessionId\?: string\) => void;/.test(store) && /\.\.\.\(sessionId \? \{ sessionId \} : \{\}\)/.test(store));
const types = read("src/types/index.ts");
ok("د3: ProcedureDef فيه supplies اختياري", /supplies\?: ProcedureSupply\[\];/.test(types));
for (const f of ["src/components/bento/screens/InvoicesBento.tsx"]) {
  const s = read(f);
  ok(`و1: ${f.split("/").pop()} يبني الفاتورة من المسودة ويقرأ sessionIds`, /invoiceDraft\(/.test(s) && /preselectFromVisit\(/.test(s) && /preselectFromPlan\(/.test(s) && /draft\.itemDiscount \+/.test(s));
}
const vdc = read("src/components/clinic/visit/VisitDayCard.tsx");
ok("و1: زر «فاتورة الزيارة» لمن يملك صلاحية الفواتير", /can\("clinic_invoices", true\)/.test(vdc) && /sessionIds: unbilled\.join/.test(vdc));

// ───── و2: كشف حساب البنود
const sp = {
  id: "sp", patientId: "p1", title: "خطة", createdAt: 1,
  items: [
    { id: "a", procedure: "حشوة", tooth: "16", cost: 100, done: true, sessionId: "sa" },
    { id: "b", procedure: "قلع", cost: 100, discount: 20, done: true, sessionId: "sb" },
    { id: "c", procedure: "تاج", cost: 300, done: false },
  ],
} as any;
const pay = (amount: number, extra: Record<string, unknown> = {}) => ({ id: `y${amount}`, patientId: "p1", date: "2026-12-20", amount, createdAt: 1, ...extra }) as any;
const fin = patientPlanFinance([sp], [pay(150, { planId: "sp" })], [], "p1").plans[0];
const stm = planStatement(fin, [{ sessionIds: ["sa"] }]);
eq("حالة كل بند", stm.rows.map((r) => [r.id, r.state, r.paid, r.remaining, r.invoiced]), [["a", "settled", 100, 0, true], ["b", "owed", 50, 30, false], ["c", "pending", 0, 300, false]]);
eq("المستحق عن المنجز فقط", [stm.totals.owedForDone, stm.totals.doneNet, stm.totals.paid, stm.totals.remaining], [30, 180, 150, 330]);
eq("منجز غير مفوتَر", stm.totals.uninvoicedDone, 80);
const fin2 = patientPlanFinance([sp], [pay(500, { planId: "sp" })], [], "p1").plans[0];
const stm2 = planStatement(fin2, []);
eq("مدفوع مقدمًا لبند لم يُنجَز", [stm2.rows[2].state, stm2.totals.prepaid, stm2.totals.owedForDone], ["prepaid", 300, 0]);
eq("المدفوع لا يتجاوز صافي البند", stm2.rows.every((r) => r.paid <= r.net), true);

// ───── ح1 وح2: سطر الحالة والتنبيه قبل البدء
const T = "2026-12-20";
const plansH = [{ id: "pl", patientId: "p1", title: "خطة", createdAt: 1, items: [{ id: "ic", procedure: "تاج زركون", tooth: "16", teeth: ["16"], cost: 300, done: false }] }] as any;
const base = (o: Partial<PrepInput> = {}): PrepInput => ({
  appt: { id: "a1", patientId: "p1", date: T, startTime: "10:00", durationMin: 30, procedure: "قلع", status: "scheduled", createdAt: 1 } as any,
  labOrders: [], consents: [], hasXray: true, photosInUse: true, consentsInUse: true, today: T, nowYear: 2026, plans: plansH, procedures: DEFAULT_PROCEDURES, ...o,
});
const lo = (status: string, extra: Record<string, unknown> = {}) => ({ id: "l1", patientId: "p1", work: "تاج", planItemId: "ic", status, sentOn: "2026-12-01", paid: false, createdAt: 1, ...extra }) as any;
const crownAppt = { id: "a2", patientId: "p1", date: T, startTime: "11:00", durationMin: 45, procedure: "تاج زركون", status: "scheduled", planItemIds: ["ic"], teeth: ["16"], createdAt: 1 } as any;

const withLab = dayPrep(base({ appt: crownAppt, labOrders: [lo("sent")] }));
eq("مخبر مربوط ببند الزيارة لم يصل ← سطر ونقص", [/المخبر \(تاج زركون\): عند المخبر/.test(withLab.line ?? ""), withLab.missing.some((m) => m.kind === "lab")], [true, true]);
eq("مخبر متأخر", /متأخر/.test(dayPrep(base({ appt: crownAppt, labOrders: [lo("sent", { dueOn: "2026-12-10" })] })).line ?? ""), true);
const got = dayPrep(base({ appt: crownAppt, labOrders: [lo("received")] }));
eq("وصل ← ✓ ولا نقص مخبر", [/وصل من المخبر ✓/.test(got.line ?? ""), got.missing.some((m) => m.kind === "lab")], [true, false]);
eq("بند اليوم في السطر", /بند اليوم: تاج زركون/.test(got.line ?? ""), true);
const cons = dayPrep(base({ appt: { ...crownAppt, procedure: "قلع", planItemIds: undefined } }));
eq("موافقة الكتالوج الناقصة ← نقص واحد من نوعها (بلا تكرار)", cons.missing.filter((m) => m.kind === "consent").length, 1);
eq("موافقة موقَّعة ← لا نقص", dayPrep(base({ consents: [{ id: "c", patientId: "p1", templateId: "extraction", signed: true, createdAt: 1 } as any] })).missing.some((m) => m.kind === "consent"), false);
eq("لا يُنبَّه للموافقة إن كان سجلها غير مستعمل", dayPrep(base({ consentsInUse: false })).missing.some((m) => m.kind === "consent"), false);
const procS = [{ ...DEFAULT_PROCEDURES[1], supplies: [{ itemId: "m1", qty: 2 }] }];
const stk = dayPrep(base({ appt: { ...crownAppt, procedure: "حشوة", planItemIds: undefined, teeth: ["16", "17"] }, procedures: procS, inventory: [inv("m1", 3, { name: "كمبوزيت" })] }));
eq("نقص مواد الإجراء ← نقص stock بالتفصيل", stk.missing.find((m) => m.kind === "stock")?.detail, "كمبوزيت ×4");
eq("بلا صلاحية المخزون (inventory غير ممرَّر) ← لا شيء", dayPrep(base({ appt: { ...crownAppt, procedure: "حشوة", planItemIds: undefined }, procedures: procS })).missing.some((m) => m.kind === "stock"), false);
eq("المخزون كافٍ ← لا نقص", dayPrep(base({ appt: { ...crownAppt, procedure: "حشوة", planItemIds: undefined }, procedures: procS, inventory: [inv("m1", 9)] })).missing.some((m) => m.kind === "stock"), false);
eq("بلا plans (الاستدعاء القديم) يعمل كما كان: موافقة النوع فقط", dayPrep({ ...base(), plans: undefined, procedures: undefined }).missing.map((m) => m.kind), ["consent"]);
eq("موعد منتهٍ ← لا شيء", dayPrep(base({ appt: { ...crownAppt, status: "done" } })).missing, []);
eq("missingShort يعرف المواد", missingShort([{ kind: "stock", label: "مواد ناقصة" }]), "ناقص: مواد");
const gp = [{ kind: "consent", label: "موافقة غير موقّعة" }, { kind: "balance", label: "دفعة مستحقة", amount: 5 }, { kind: "xray", label: "أشعة غير مرفقة" }, { kind: "lab", label: "قطعة مخبر لم تصل", detail: "تاج" }] as any;
eq("ح2: تنبيه البدء يستثني الموافقة والرصيد", startGaps(gp).map((m) => m.kind), ["xray", "lab"]);
eq("ح2: نص التنبيه", gapsText(startGaps(gp)), "أشعة غير مرفقة، قطعة مخبر لم تصل (تاج)");
eq("ح2: لا نواقص ← لا تنبيه", [startGaps(undefined), startGaps([])], [[], []]);

const tf = read("src/components/clinic/today/TodayFlow.tsx");
ok("ح2: البدء ينبّه ثم يسأل عن الموافقة ولا يمنع", /startGaps\(prepById\.get\(id\)\?\.missing\)/.test(tf) && /ابدأ على أي حال/.test(tf) && /askConsent\(a, go\)/.test(tf));
ok("ح1: اليوم يمرّر الخطط والكتالوج والمخزون (بصلاحيته)", /plans,\s*procedures,\s*inventory: seesStock \? inventory : undefined/.test(tf) && /m\.kind === "stock"/.test(tf));
const pcard = read("src/components/clinic/plan/PlanCard.tsx");
ok("و2: زر «كشف البنود» في الخطة", /PlanStatementSheet/.test(pcard) && /كشف البنود/.test(pcard));

console.log(fail ? `\n${fail} فشل` : "\nنجحت كل الاختبارات");
process.exit(fail ? 1 : 0);
