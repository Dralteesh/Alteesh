/**
 * سجل تعارضات المزامنة: npx --yes tsx scripts/tests/sync/test-conflict-log.ts
 * planPull يعيد التعارضات (نفس الحقل على الجهازين)، ومنطق السجل نقي، و«استعمل الأخرى» تتقارب.
 */
import { listSlice } from "../../../src/lib/sync/listSlice";
import { planPull, planPush, type PullRow } from "../../../src/lib/sync/syncPlan";
import { conflictKey, DELETE_FIELD, mergeConflictLog, resolutionPlan, MAX_AGE_MS, MAX_CONFLICTS, valueText, type SyncConflict } from "../../../src/lib/sync/syncConflictLog";
import { stable, type Item } from "../../../src/lib/sync/syncMerge";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const row = (data: Item, n = 2, deleted = false): PullRow => ({ id: data.id, data, deleted, updated_at: String(n).padStart(6, "0") });

// 1) نفس الحقل على الجهازين: يفوز المحلي ويُسجَّل التعارض بقيمتيه
{
  const base: Item = { id: "1", name: "أحمد", phone: "111" };
  const snap = { "1": stable(base) };
  const mine: Item = { id: "1", name: "أحمد علي", phone: "111" };
  const r = planPull([row({ id: "1", name: "أحمد محمد", phone: "111" })], new Map([["1", mine]]), snap);
  eq("1: تعارض واحد", r.conflicts, [{ id: "1", field: "name", mine: "أحمد علي", theirs: "أحمد محمد" }]);
  eq("1: المحلي يفوز (لا تغيير)", r.ups, []);
}
// 2) حقلان مختلفان: لا تعارض ويُدمجان
{
  const base: Item = { id: "1", name: "أحمد", phone: "111" };
  const r = planPull([row({ id: "1", name: "أحمد", phone: "222" })], new Map([["1", { id: "1", name: "أحمد علي", phone: "111" }]]), { "1": stable(base) });
  eq("2: لا تعارض", r.conflicts, []);
  eq("2: دمج الحقلين", r.ups, [{ id: "1", name: "أحمد علي", phone: "222" }]);
}
// 3) تعديل سحابي نظيف أو حذف: لا تعارض
{
  const base: Item = { id: "1", n: "a" };
  const r = planPull([row({ id: "1", n: "b" })], new Map([["1", base]]), { "1": stable(base) });
  eq("3: تعديل نظيف بلا تعارض", [r.conflicts.length, r.ups.length], [0, 1]);
}

// 4) منطق السجل
const mk = (field: string, theirs: unknown, at = 0): SyncConflict => ({ key: conflictKey("t", null, "1", field), table: "t", scope: null, itemId: "1", field, label: "x", mine: "m", theirs, at });
{
  const now = 1_000_000_000_000;
  let log = mergeConflictLog([], [mk("a", "x")], now);
  eq("4: إضافة", log.length, 1);
  log = mergeConflictLog(log, [mk("a", "x")], now + 5000);
  eq("4: نفس قيمة الآخر لا تتكرر ولا يتجدد وقتها", [log.length, log[0].at], [1, now]);
  log = mergeConflictLog(log, [mk("a", "y")], now + 9000);
  eq("4: قيمة جديدة تحلّ محل القديمة", [log.length, log[0].theirs, log[0].at], [1, "y", now + 9000]);
  log = mergeConflictLog(log, [], now + MAX_AGE_MS + 10000);
  eq("4: يُحذف ما تجاوز 30 يومًا", log.length, 0);
  const many = Array.from({ length: MAX_CONFLICTS + 30 }, (_, i) => mk(`f${i}`, i));
  eq("4: سقف العدد", mergeConflictLog([], many, now).length, MAX_CONFLICTS);
}
eq("5: نص القيم", [valueText(undefined), valueText(true), valueText("س".repeat(200)).length, valueText({ b: 1, a: 2 })], ["(فارغ)", "نعم", 91, '{"a":2,"b":1}']);

// 6) «استعمل الأخرى»: ينتهي الجهازان إلى نفس القيمة بعد المزامنة (بلا تعارض جديد)
{
  type S = { items: Item[] };
  const mkDev = () => {
    const d = { state: { items: [] } as S, snap: {} as Record<string, string> };
    const store = { getState: () => d.state, setState: (fn: (s: S) => Partial<S>) => void (d.state = { ...d.state, ...fn(d.state) }) };
    return { d, slice: listSlice<S>("t", store, "items") };
  };
  const cloud = new Map<string, Item>();
  const push = (x: ReturnType<typeof mkDev>) => {
    const p = planPush(new Map(x.slice.get().map((i) => [i.id, i])), x.d.snap);
    for (const r of p.rows) cloud.set(r.id, r.data);
    x.d.snap = p.newSnap;
  };
  const pull = (x: ReturnType<typeof mkDev>) => {
    const rows = [...cloud.values()].map((v, i) => row(v, i + 1));
    const r = planPull(rows, new Map(x.slice.get().map((i) => [i.id, i])), x.d.snap);
    if (r.ups.length || r.rm.length) x.slice.merge(r.ups, r.rm);
    return r.conflicts;
  };
  const a = mkDev(), b = mkDev();
  a.d.state = { items: [{ id: "1", name: "س" }] };
  push(a); pull(b); b.d.snap = { "1": stable({ id: "1", name: "س" }) };
  a.d.state = { items: [{ id: "1", name: "A" }] };
  b.d.state = { items: [{ id: "1", name: "B" }] };
  push(a);
  const cf = pull(b); // B يرى تعارضًا: mine=B, theirs=A
  eq("6: B يسجّل التعارض", cf, [{ id: "1", field: "name", mine: "B", theirs: "A" }]);
  push(b); // المحلي يفوز: السحابة صارت B
  // B يختار قيمة A: يطبّقها محليًا ثم يرفع
  b.slice.merge([{ id: "1", name: "A" }], []);
  push(b);
  pull(a);
  eq("6: تقارب على قيمة A", [a.slice.get(), b.slice.get(), cloud.get("1")], [[{ id: "1", name: "A" }], [{ id: "1", name: "A" }], { id: "1", name: "A" }]);
  eq("6: لا تعارض جديد بعد الاختيار", pull(b), []);
}

// 7) حذف مقابل تعديل: يُسجَّل دون تغيير النتيجة، ويمكن حلّه بالاتجاهين وتتقارب الأجهزة
{
  type S = { items: Item[] };
  type Dev = { d: { state: S; snap: Record<string, string> }; slice: ReturnType<typeof listSlice> };
  const mkDev = (): Dev => {
    const d = { state: { items: [] } as S, snap: {} as Record<string, string> };
    const store = { getState: () => d.state, setState: (fn: (s: S) => Partial<S>) => void (d.state = { ...d.state, ...fn(d.state) }) };
    return { d, slice: listSlice<S>("t", store, "items") };
  };
  // خادم وهمي يحفظ الحذف أيضًا
  const mkWorld = () => {
    const srv = new Map<string, { data: Item; deleted: boolean; at: number }>();
    let clock = 1;
    const push = (x: Dev) => {
      const p = planPush(new Map(x.slice.get().map((i: Item) => [i.id, i])), x.d.snap);
      for (const r of p.rows) srv.set(r.id, { data: r.data, deleted: r.deleted, at: clock++ });
      x.d.snap = p.newSnap;
    };
    const pull = (x: Dev) => {
      const rows = [...srv.entries()].map(([id, v]) => ({ id, data: v.data, deleted: v.deleted, updated_at: String(v.at).padStart(6, "0") }));
      const r = planPull(rows, new Map(x.slice.get().map((i: Item) => [i.id, i])), x.d.snap);
      if (r.ups.length || r.rm.length) x.slice.merge(r.ups, r.rm);
      return r.conflicts;
    };
    const live = () => [...srv.entries()].filter(([, v]) => !v.deleted).map(([id, v]) => ({ ...v.data, id }));
    return { push, pull, live };
  };
  const toConflict = (c: ReturnType<typeof planPull>["conflicts"][number]): SyncConflict => ({
    key: conflictKey("t", null, c.id, c.field), table: "t", scope: null, itemId: c.id, field: c.field, label: "x", mine: c.mine, theirs: c.theirs, at: 0, ...(c.kind ? { kind: c.kind } : {}),
  });
  const base = { id: "1", n: "0" };
  const start = () => {
    const w = mkWorld(), a = mkDev(), b = mkDev();
    a.d.state = { items: [{ ...base }] };
    w.push(a); w.pull(b); b.d.snap = { "1": stable(base) };
    return { w, a, b };
  };

  // 7a) حذفه الآخر وعدّلتُه: يبقى (كما كان) ويُسجَّل deleted-by-them
  {
    const { w, a, b } = start();
    a.d.state = { items: [] };
    w.push(a); // A يحذف ويرفع
    b.d.state = { items: [{ id: "1", n: "edited" }] };
    const cf = w.pull(b);
    eq("7a: التسجيل", cf.map((c) => [c.field, c.kind, c.theirs]), [[DELETE_FIELD, "deleted-by-them", undefined]]);
    eq("7a: التعديل يبقى (السلوك القديم)", b.slice.get(), [{ id: "1", n: "edited" }]);
    w.push(b); w.pull(a);
    eq("7a: يعود عند A (تقارب قبل أي قرار)", [a.slice.get(), w.live()], [[{ id: "1", n: "edited" }], [{ id: "1", n: "edited" }]]);
    eq("7a: لا تعارض جديد بعدها", w.pull(b), []);
  }
  // 7b) «احذفه» بعد 7a: يتقارب الجميع على الحذف
  {
    const { w, a, b } = start();
    a.d.state = { items: [] }; w.push(a);
    b.d.state = { items: [{ id: "1", n: "edited" }] };
    const c = toConflict(w.pull(b)[0]);
    const plan = resolutionPlan(c, b.slice.get()[0]);
    eq("7b: الخطة = حذف محلي", plan, { ok: true, ups: [], rm: ["1"] });
    if (plan.ok) b.slice.merge(plan.ups, plan.rm);
    w.push(b); w.pull(a);
    eq("7b: حُذف في الخادم والجهازين", [w.live(), a.slice.get(), b.slice.get()], [[], [], []]);
    eq("7b: إن حُذف محليًا قبل القرار لا شيء يُطبَّق", resolutionPlan(c, undefined), { ok: false });
  }
  // 7c) حذفتُه وعدّله الآخر: يُسجَّل deleted-by-me وفيه نسخة الآخر، والحذف هو الذي يُرفع
  {
    const { w, a, b } = start();
    a.d.state = { items: [{ id: "1", n: "edited-by-A" }] }; w.push(a); // A يعدّل ويرفع
    b.d.state = { items: [] }; // B يحذف محليًا ولم يرفع
    const cf = w.pull(b);
    eq("7c: التسجيل ومعه نسخة الآخر", cf.map((c) => [c.field, c.kind, c.theirs, c.mine]), [[DELETE_FIELD, "deleted-by-me", { id: "1", n: "edited-by-A" }, undefined]]);
    eq("7c: لا يعود المحذوف محليًا (السلوك القديم)", b.slice.get(), []);
    // 7d) «استرجعه»
    const c = toConflict(cf[0]);
    w.push(b); // الحذف يصل
    const plan = resolutionPlan(c, undefined);
    eq("7d: الخطة = استرجاع نسخة الآخر", plan, { ok: true, ups: [{ id: "1", n: "edited-by-A" }], rm: [] });
    if (plan.ok) b.slice.merge(plan.ups, plan.rm);
    w.push(b); w.pull(a);
    eq("7d: تقارب على النسخة المسترجَعة", [w.live(), a.slice.get(), b.slice.get()], [[{ id: "1", n: "edited-by-A" }], [{ id: "1", n: "edited-by-A" }], [{ id: "1", n: "edited-by-A" }]]);
    eq("7d: لا تعارض جديد", [w.pull(a), w.pull(b)], [[], []]);
  }
  // 7e) حذف نظيف (الآخر لم يعدّل) أو الآخر حذف ولم أعدّل: لا تعارض
  {
    const { w, a, b } = start();
    b.d.state = { items: [] };
    eq("7e: حذف محلي والخادم بلا تغيير ← لا تعارض", w.pull(b), []);
    w.push(b); w.pull(a);
    eq("7e: الحذف يصل نظيفًا", a.slice.get(), []);
  }
  // 7f) حذفه الاثنان: لا تعارض
  {
    const { w, a, b } = start();
    a.d.state = { items: [] }; w.push(a);
    b.d.state = { items: [] };
    eq("7f: حذف على الجهازين ← لا تعارض", w.pull(b), []);
  }
  // 7g) السجل: مفتاح واحد لكل سجل وإعادة التعارض نفسه لا تتكرر؛ والحقول العادية لم تتأثر
  {
    const c1: SyncConflict = { key: conflictKey("t", null, "1", DELETE_FIELD), table: "t", scope: null, itemId: "1", field: DELETE_FIELD, label: "x", mine: undefined, theirs: undefined, at: 0, kind: "deleted-by-them" };
    let log = mergeConflictLog([], [c1], 1000);
    log = mergeConflictLog(log, [c1], 2000);
    eq("7g: لا تكرار", [log.length, log[0].kind, log[0].at], [1, "deleted-by-them", 1000]);
    eq("7g: حقل عادي لا يتأثر (resolutionPlan)", resolutionPlan(mk("name", "B"), { id: "1", name: "A" }), { ok: true, ups: [{ id: "1", name: "B" }], rm: [] });
    eq("7g: حقل غاب عند الآخر يُحذف", resolutionPlan(mk("name", undefined), { id: "1", name: "A", z: 1 }), { ok: true, ups: [{ id: "1", z: 1 }], rm: [] });
  }
}

console.log(failed ? `\n✗ فشل ${failed}` : "\n✓ كل الفحوص نجحت");
process.exit(failed ? 1 : 0);
