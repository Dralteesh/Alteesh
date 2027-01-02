/**
 * اختبارات المزامنة والنسخ الاحتياطي (دوال نقية): npx --yes tsx scripts/tests/sync/test-sync-backup.ts
 * تغطي: syncMerge (stable / mergeItems)، backupFormat (makeBackup / parseBackup / backupCounts)، authErrors.
 * أي فشل يوقف البناء.
 */
import { mergeItems, stable } from "../../../src/lib/sync/syncMerge";
import { BACKUP_APP, BACKUP_VERSION, backupCounts, formatReport, inspectBackupText, makeBackup, migrateBackup, parseBackup } from "../../../src/lib/backups/backupFormat";
import { friendlyAuthError } from "../../../src/lib/account/authErrors";
import { patientBalance } from "../../../src/lib/money/balances";
import { patientPlanFinance } from "../../../src/lib/money/planFinance";
import { buildItems, installList, installSums } from "../../../src/lib/money/installments";
import { dayClose } from "../../../src/lib/money/dayClose";
import { restorePatches } from "../../../src/lib/backups/backupFormat";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

// ── stable ──
eq("stable: ترتيب المفاتيح لا يهم", stable({ b: 1, a: 2 }), stable({ a: 2, b: 1 }));
eq("stable: يتجاهل undefined", stable({ a: 1, b: undefined }), stable({ a: 1 }));
eq("stable: مصفوفات متداخلة", stable({ x: [{ b: 1, a: 2 }] }), stable({ x: [{ a: 2, b: 1 }] }));
eq("stable: ترتيب المصفوفة يهم", stable([1, 2]) === stable([2, 1]), false);
eq("stable: null مختلف عن غياب القيمة", stable({ a: null }) === stable({}), false);

// ── mergeItems (دمج ثلاثي) ──
{
  const base = { id: "1", name: "أحمد", phone: "1", note: "x" };
  const r1 = mergeItems(base, { ...base, name: "علي" }, { ...base, phone: "2" });
  eq("دمج: تعديلان في حقلين مختلفين يُحفظان معًا", r1.merged, { id: "1", name: "علي", phone: "2", note: "x" });
  eq("دمج: بلا تعارض", r1.conflicts, []);

  const r2 = mergeItems(base, { ...base, name: "علي" }, { ...base, name: "سعيد" });
  eq("دمج: تعارض على نفس الحقل ← يفوز المحلي", r2.merged.name, "علي");
  eq("دمج: التعارض يُسجَّل", r2.conflicts, ["name"]);

  const r3 = mergeItems(base, { ...base, name: "علي" }, { ...base, name: "علي" });
  eq("دمج: نفس التعديل من الطرفين ليس تعارضًا", r3.conflicts, []);

  const r4 = mergeItems(base, base, { ...base, note: "y" });
  eq("دمج: تعديل السحابة فقط يُؤخذ", r4.merged.note, "y");

  const { note: _n, ...noNote } = base;
  const r5 = mergeItems(base, base, noNote as any);
  eq("دمج: حذف حقل في السحابة فقط يُطبَّق", "note" in r5.merged, false);

  const r6 = mergeItems({ id: "1", tags: ["a"] }, { id: "1", tags: ["a", "b"] }, { id: "1", tags: ["a", "c"] });
  eq("دمج: المصفوفة قيمة واحدة (تعارض)", r6.conflicts, ["tags"]);
  eq("دمج: المصفوفة المحلية تفوز", r6.merged.tags, ["a", "b"]);

  const r7 = mergeItems({ id: "1", o: { a: 1, b: 2 } }, { id: "1", o: { b: 2, a: 1 } }, { id: "1", o: { a: 1, b: 2 } });
  eq("دمج: ترتيب مفاتيح كائن متداخل لا يسبب تعارضًا", r7.conflicts, []);
}

// ── backupFormat ──
{
  const planner = { events: [{ id: "e1" }, { id: "" }, { nope: 1 }, "x", null], tasks: [{ id: "t1" }] };
  const clinic = { patients: [{ id: "p1", name: "م" }, { id: 5 }], appointments: [{ id: "a1" }] };
  const b = makeBackup(planner, clinic, { theme: "dark" }, { invoices: [{ id: "i1" }] }, new Date("2026-12-01T00:00:00Z"));
  eq("نسخة: التطبيق والإصدار", [b.app, b.version], [BACKUP_APP, BACKUP_VERSION]);
  eq("نسخة: العناصر الفاسدة تُحذف (بلا id نصي)", b.data.planner.events, [{ id: "e1" }]);
  eq("نسخة: id رقمي يُرفض", b.data.clinic.patients, [{ id: "p1", name: "م" }]);
  eq("نسخة: مفتاح غائب ← مصفوفة فارغة", b.data.planner.tasks.length === 1 && b.data.extras.packages, []);
  eq("نسخة: كل مفاتيح العيادة موجودة", Object.keys(b.data.clinic).length, 10);
  eq("نسخة: التاريخ", b.exportedAt, "2026-12-01T00:00:00.000Z");

  const round = parseBackup(JSON.stringify(b));
  eq("استعادة: ذهاب وإياب بلا فقد", round.ok && round.backup.data, b.data);

  eq("استعادة: نص ليس JSON", parseBackup("{{{").ok, false);
  eq("استعادة: تطبيق آخر", parseBackup(JSON.stringify({ app: "other", version: 1, data: {} })).ok, false);
  eq("استعادة: إصدار أحدث", parseBackup(JSON.stringify({ ...b, version: BACKUP_VERSION + 1 })).ok, false);
  eq("استعادة: بنية ناقصة", parseBackup(JSON.stringify({ app: BACKUP_APP, version: 1, data: {} })).ok, false);
  eq("استعادة: JSON ليس كائنًا", parseBackup("[1,2]").ok, false);

  // نسخة قديمة بلا extras ولا تاريخ صالح
  const old = parseBackup(JSON.stringify({ app: BACKUP_APP, version: 1, exportedAt: "bad", data: { planner: {}, clinic: { patients: [{ id: "p" }] } } }));
  eq("استعادة: نسخة قديمة بلا extras تُقبل", old.ok, true);
  if (old.ok) {
    eq("استعادة: extras الفارغة تُنشأ", old.backup.data.extras.invoices, []);
    eq("استعادة: تاريخ فاسد ← epoch", old.backup.exportedAt, new Date(0).toISOString());
    eq("استعادة: المرضى محفوظون", old.backup.data.clinic.patients, [{ id: "p" }]);
  }

  // أقسام حُذفت (نوم/أماكن/منبّهات/ملاحظات): لا تدخل النسخة، ونسخة قديمة تحملها تُقرأ بتجاهلها
  eq("حذف الأقسام: لا مفاتيح نوم/أماكن/منبّهات في النسخة", ["sleep", "places", "alarms"].some((k) => k in b.data), false);
  eq("حذف الأقسام: لا ملاحظات في المخطِّط", "notes" in b.data.planner, false);
  const legacy = parseBackup(JSON.stringify({ app: BACKUP_APP, version: 1, exportedAt: "2026-12-01T00:00:00Z", data: { planner: { events: [{ id: "e1" }], tasks: [], notes: [{ id: "n1" }] }, clinic: { patients: [{ id: "p" }] }, alarms: [{ id: "a" }], sleep: [{ id: "s" }], places: { places: [{ id: "pl" }], tracks: [] }, settings: {} } }));
  eq("حذف الأقسام: نسخة قديمة تحملها تُقبل", legacy.ok, true);
  if (legacy.ok) eq("حذف الأقسام: تُتجاهل ويبقى الباقي", [Object.keys(legacy.backup.data).sort(), legacy.backup.data.planner.events.length, legacy.backup.data.clinic.patients.length], [["clinic", "extras", "planner", "settings"], 1, 1]);
  eq("حذف الأقسام: التقرير لا يشتكي من غياب المنبّهات", (() => { const r = inspectBackupText(JSON.stringify({ app: BACKUP_APP, version: 1, exportedAt: "2026-12-01T00:00:00Z", data: { planner: { events: [], tasks: [] }, clinic: {}, extras: {} } })); return r.ok && !r.missing.includes("منبّهات") && !r.missing.includes("ملاحظات"); })(), true);

  const counts = Object.fromEntries(backupCounts(b).map((c) => [c.label, c.n]));
  eq("عدّادات: مرضى", counts["مرضى"], 1);
  eq("عدّادات: فواتير", counts["فواتير"], 1);
  eq("عدّادات: أحداث", counts["أحداث"], 1);
}

// ── B4: نسخ ← مسح ← استعادة تعيد الأرصدة نفسها (مريض نموذجي بكل الأنواع) ──
{
  const D = "2027-02-01";
  const clinic = {
    patients: [{ id: "p1", name: "ليلى", createdAt: 1 }, { id: "p2", name: "عمر", createdAt: 2 }],
    appointments: [{ id: "ap1", patientId: "p1", date: D, status: "done" }],
    sessions: [
      { id: "s1", patientId: "p1", cost: 1250.5, date: D, procedure: "تاج", createdAt: 1 },
      { id: "s2", patientId: "p1", cost: 400, date: D, procedure: "حشوة", createdAt: 2 },
    ],
    payments: [
      { id: "y1", patientId: "p1", amount: 900.25, date: D, planId: "pl1", createdAt: 1 },
      { id: "y2", patientId: "p1", amount: -100, refund: true, date: D, createdAt: 2, foreign: { currency: "USD", amount: -8, rate: 12.5 } },
    ],
    drugs: [{ id: "d1", name: "أموكسيسيلين" }],
    prescriptions: [{ id: "rx1", patientId: "p1", items: [] }],
    inventory: [{ id: "iv1", name: "قفازات", quantity: 12.5, createdAt: 1 }],
    stockMoves: [{ id: "mv1", itemId: "iv1", delta: -2.5, after: 12.5, createdAt: 1 }],
    plans: [{ id: "pl1", patientId: "p1", title: "خطة", createdAt: 1, items: [{ id: "it1", procedure: "تاج", cost: 1250.5, discount: 50, done: true }] }],
    expenses: [{ id: "ex1", date: D, amount: 220, category: "lab", planId: "pl1", createdAt: 1 }],
  };
  const extras = {
    installPlans: [{ id: "ip1", patientId: "p1", title: "تقسيط", items: buildItems(900, 3, D).map((x, k) => (k === 0 ? { ...x, paidOn: D, paymentId: "y1" } : x)), createdAt: 1 }],
    labOrders: [{ id: "lb1", patientId: "p1", work: "تاج زركون", sentOn: D, status: "sent", shade: "A2" }],
    invoices: [{ id: "inv1", patientId: "p1", total: 1650.5 }],
    priceList: [{ id: "pr1", name: "تاج", price: 1250.5 }],
  };
  const settings = { currency: "ل.س", usdRate: 12500, closedThrough: "2027-01-31" };
  const money = (c: any, x: any) => ({
    bal: c.patients.map((p: any) => patientBalance(p.id, c.sessions, c.payments)),
    plan: c.patients.map((p: any) => {
      const f = patientPlanFinance(c.plans, c.payments, c.expenses, p.id);
      return [f.credit, f.plans.map((q) => [q.net, q.paid, q.remaining, q.profit])];
    }),
    inst: installSums(installList(x.installPlans, D), D),
    close: (({ collected, charged, owing }) => ({ collected, charged, owing }))(dayClose(D, c.payments, c.sessions, c.appointments)),
    lab: x.labOrders.map((l: any) => [l.id, l.status, l.shade]),
    stock: c.inventory.map((i: any) => i.quantity),
  });
  const before = money(clinic, extras);
  const file = JSON.stringify(makeBackup({}, clinic, settings, extras, new Date("2027-02-01T00:00:00Z")));
  // «مسح»: لا شيء من الحالة القديمة يدخل الاستعادة، فكل ما بعدها يأتي من الملف وحده
  const parsed = parseBackup(file);
  eq("B4: النسخة تُقرأ", parsed.ok, true);
  if (parsed.ok) {
    const r = restorePatches(parsed.backup, Object.keys(settings));
    eq("B4: الأرصدة والخطط والأقساط والإغلاق والمخبر والمخزون بعد الاستعادة كما قبل", money(r.clinic, r.extras), before);
    eq("B4: لا فقد في أي مجموعة عيادة", Object.fromEntries(Object.entries(r.clinic).map(([k, v]) => [k, (v as unknown[]).length])), Object.fromEntries(Object.entries(clinic).map(([k, v]) => [k, v.length])));
    eq("B4: لا فقد في الإضافية المعبّأة", ["installPlans", "labOrders", "invoices", "priceList"].map((k) => (r.extras as any)[k].length), [1, 1, 1, 1]);
    eq("B4: الأرقام العشرية والعملة الأجنبية محفوظة حرفيًا", [(r.clinic as any).sessions[0].cost, (r.clinic as any).payments[1].foreign], [1250.5, { currency: "USD", amount: -8, rate: 12.5 }]);
    eq("B4: العملة والسعر وتاريخ الإقفال", r.settings, settings);
    const p2 = parseBackup(JSON.stringify(makeBackup({}, r.clinic, r.settings, r.extras, new Date("2027-02-01T00:00:00Z"))));
    const again = p2.ok ? restorePatches(p2.backup, Object.keys(settings)) : null;
    eq("B4: دورة ثانية تعطي الأرصدة نفسها", again && money(again.clinic, again.extras), before);
  }
}

// ── authErrors ──
eq("دخول: بيانات خاطئة", friendlyAuthError({ message: "Invalid login credentials" }), "البريد أو كلمة المرور غير صحيحة.");
eq("دخول: بريد غير مؤكد", friendlyAuthError(new Error("Email not confirmed")).includes("لم يُؤكَّد"), true);
eq("دخول: مسجّل من قبل", friendlyAuthError({ message: "User already registered" }).includes("مسجّل"), true);
eq("دخول: شبكة", friendlyAuthError({ message: "Failed to fetch" }).includes("الإنترنت"), true);
eq("دخول: 429", friendlyAuthError({ status: 429, message: "x" }).includes("محاولات كثيرة"), true);
eq("دخول: كلمة ضعيفة", friendlyAuthError({ message: "Password is too weak" }).includes("ضعيفة"), true);
eq("دخول: بريد غير صالح", friendlyAuthError({ message: "Unable to validate email address: invalid format" }).includes("صيغة البريد"), true);
eq("دخول: undefined لا يكسر", friendlyAuthError(undefined), "تعذّر إتمام العملية. حاول مجددًا.");
eq("دخول: نص عادي", friendlyAuthError("boom"), "تعذّر إتمام العملية. حاول مجددًا.");

// ترحيل إصدارات النسخة الاحتياطية (السجل فارغ الآن؛ نختبر الآلية بترحيلات تجريبية)
{
  const raw = { app: BACKUP_APP, version: 1, data: { x: 1 } };
  eq("ترحيل: الإصدار الحالي لا يتغيّر", migrateBackup(raw, 1, {}), raw);
  const m = {
    1: (r: any) => ({ ...r, data: { ...r.data, a: true } }),
    2: (r: any) => ({ ...r, data: { ...r.data, b: true } }),
  };
  eq("ترحيل: خطوتان بالترتيب ويرفع version", migrateBackup(raw, 3, m), { app: BACKUP_APP, version: 3, data: { x: 1, a: true, b: true } });
  eq("ترحيل: الأصل لا يُعدَّل", raw, { app: BACKUP_APP, version: 1, data: { x: 1 } });
  eq("ترحيل: خطوة ناقصة ← null", migrateBackup(raw, 3, { 1: m[1] }), null);
  eq("استعادة: إصدار 0 يُرفض", parseBackup(JSON.stringify({ app: BACKUP_APP, version: 0, data: {} })).ok, false);
  eq("استعادة: إصدار كسري يُرفض", parseBackup(JSON.stringify({ app: BACKUP_APP, version: 0.5, data: {} })).ok, false);
}

// ── تجربة نسخة (inspectBackupText) ──
{
  const good = makeBackup(
    { events: [{ id: "e1" }], tasks: [] },
    { patients: [{ id: "p1" }], appointments: [{ id: "a1", patientId: "p1" }], sessions: [{ id: "s1", patientId: "p1" }], payments: [{ id: "y1", patientId: "p1" }] },
    {},
    {},
    new Date("2026-12-01T10:00:00Z"),
  );
  const r1 = inspectBackupText(JSON.stringify(good));
  eq("تجربة: نسخة سليمة", r1.ok && r1.clean, true);
  eq("تجربة: التاريخ يُقرأ", r1.ok && r1.exportedAt?.toISOString(), "2026-12-01T10:00:00.000Z");
  eq("تجربة: ليس JSON ← خطأ", inspectBackupText("xx").ok, false);
  eq("تجربة: ملف غريب ← خطأ", inspectBackupText(JSON.stringify({ app: "other" })).ok, false);
  eq("تجربة: نسخة أحدث ← خطأ", inspectBackupText(JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION + 1, data: {} })).ok, false);

  // عنصر بلا id، ومجموعة غائبة، وسجل ليتيم
  const bad = JSON.parse(JSON.stringify(good));
  bad.data.clinic.patients.push({ name: "بلا id" });
  bad.data.clinic.payments.push({ id: "y2", patientId: "ghost" });
  delete bad.data.clinic.expenses;
  delete bad.data.extras;
  const r2 = inspectBackupText(JSON.stringify(bad));
  eq("تجربة: فاسد يُحصى", r2.ok && r2.dropped, [{ label: "مرضى", n: 1 }]);
  eq("تجربة: يتيم يُحصى", r2.ok && r2.orphans, [{ label: "دفعات", n: 1 }]);
  eq("تجربة: غائب يُذكر", r2.ok && r2.missing.includes("مصاريف") && r2.missing.some((x) => x.startsWith("بيانات العيادة الإضافية")), true);
  eq("تجربة: ليست سليمة", r2.ok && r2.clean, false);
  eq("تجربة: التقرير يذكر عدم التغيير", formatReport(r2).includes("لم يتغيّر شيء في بياناتك"), true);

  // فارغة
  const empty = inspectBackupText(JSON.stringify(makeBackup({}, {}, {}, {}, new Date("2026-12-01"))));
  eq("تجربة: نسخة فارغة تُنبَّه", empty.ok && empty.empty && !empty.clean, true);
  eq("تجربة: تقرير الخطأ", formatReport({ ok: false, error: "س" }), "❌ س");
}

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل الاختبارات نجحت");
