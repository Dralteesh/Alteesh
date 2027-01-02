/**
 * سيناريوهات جهازين على خادم وهمي (بلا شبكة): npx --yes tsx scripts/tests/sync/test-two-devices.ts
 * يستعمل planPull/planPush/listSlice نفسها التي تستعملها cloudSync، ويتحقق من التقارب وعدم فقد البيانات.
 */
import { listSlice } from "../../../src/lib/sync/listSlice";
import { planPull, planPush, type PullRow } from "../../../src/lib/sync/syncPlan";
import { stable, type Item } from "../../../src/lib/sync/syncMerge";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

// ── خادم وهمي: صف لكل id، updated_at يزداد مع كل كتابة (يضبطه الخادم) ──
class Server {
  rows = new Map<string, PullRow>();
  clock = 1;
  upsert(rows: { id: string; data: Item; deleted: boolean }[]) {
    for (const r of rows) this.rows.set(r.id, { ...r, updated_at: String(this.clock++).padStart(6, "0") });
  }
  since(last: string): PullRow[] {
    return [...this.rows.values()].filter((r) => r.updated_at >= last).sort((a, b) => a.updated_at.localeCompare(b.updated_at));
  }
  live() {
    return [...this.rows.values()].filter((r) => !r.deleted).map((r) => ({ ...r.data, id: r.id })).sort((a, b) => a.id.localeCompare(b.id));
  }
}

type S = { items: Item[] };
class Device {
  state: S = { items: [] };
  snap: Record<string, string> = {};
  last = "000000";
  slice;
  constructor(public server: Server, localOnly: string[] = []) {
    const self = this;
    const store = { getState: () => self.state, setState: (fn: (s: S) => Partial<S>) => void (self.state = { ...self.state, ...fn(self.state) }) };
    this.slice = listSlice<S>("t", store, "items", localOnly);
  }
  items() {
    return [...this.state.items].sort((a, b) => a.id.localeCompare(b.id));
  }
  add(i: Item) {
    this.state.items = [...this.state.items, i];
  }
  edit(id: string, patch: Record<string, any>) {
    this.state.items = this.state.items.map((i) => (i.id === id ? { ...i, ...patch } : i));
  }
  del(id: string) {
    this.state.items = this.state.items.filter((i) => i.id !== id);
  }
  pull() {
    const rows = this.server.since(this.last);
    if (!rows.length) return;
    const local = new Map(this.slice.get().map((i) => [i.id, i]));
    const { ups, rm } = planPull(rows, local, this.snap);
    if (ups.length || rm.length) this.slice.merge(ups, rm);
    this.last = rows[rows.length - 1].updated_at;
  }
  push() {
    const current = new Map(this.slice.get().map((i) => [i.id, i]));
    const { rows, newSnap } = planPush(current, this.snap);
    if (rows.length) this.server.upsert(rows);
    this.snap = newSnap;
  }
  sync() {
    this.pull();
    this.push();
  }
}
/** جولتا مزامنة لكل جهاز بالتناوب حتى يستقر الوضع */
const settle = (...ds: Device[]) => {
  for (let r = 0; r < 3; r++) for (const d of ds) d.sync();
};
const same = (a: Device, b: Device, srv: Server) => stable(a.items()) === stable(b.items()) && stable(a.items()) === stable(srv.live());

// 1) جهاز جديد يسحب كل شيء
{
  const srv = new Server();
  const a = new Device(srv), b = new Device(srv);
  a.add({ id: "1", n: "x" });
  a.add({ id: "2", n: "y" });
  settle(a);
  settle(b);
  eq("1: جهاز جديد يسحب الكل", b.items(), [{ id: "1", n: "x" }, { id: "2", n: "y" }]);
}

// 2) تعديل متزامن في حقلين مختلفين
{
  const srv = new Server();
  const a = new Device(srv), b = new Device(srv);
  a.add({ id: "1", name: "علي", phone: "1" });
  settle(a, b);
  a.edit("1", { name: "أحمد" });
  b.edit("1", { phone: "2" });
  a.sync(); // A يرفع أولًا
  settle(b, a);
  eq("2: الحقلان محفوظان", a.items(), [{ id: "1", name: "أحمد", phone: "2" }]);
  eq("2: تقارب", same(a, b, srv), true);
}

// 3) تعديل نفس الحقل: المحلي (من لم يرفع بعد) يفوز ويتقارب الجهازان
{
  const srv = new Server();
  const a = new Device(srv), b = new Device(srv);
  a.add({ id: "1", note: "0" });
  settle(a, b);
  a.edit("1", { note: "A" });
  b.edit("1", { note: "B" });
  a.sync();
  settle(b, a);
  eq("3: قيمة B (المحلي عنده) تفوز عنده", b.items()[0].note, "B");
  eq("3: تقارب", same(a, b, srv), true);
}

// 4) حذف في A مقابل تعديل في B: التعديل لا يضيع
{
  const srv = new Server();
  const a = new Device(srv), b = new Device(srv);
  a.add({ id: "1", note: "0" });
  settle(a, b);
  a.del("1");
  b.edit("1", { note: "edited" });
  a.sync();
  settle(b, a);
  eq("4: العنصر المعدَّل باقٍ في الجهازين", [a.items(), b.items()], [[{ id: "1", note: "edited" }], [{ id: "1", note: "edited" }]]);
  eq("4: تقارب", same(a, b, srv), true);
}

// 5) تعديل في A مقابل حذف في B (عكس 4)
{
  const srv = new Server();
  const a = new Device(srv), b = new Device(srv);
  a.add({ id: "1", note: "0" });
  settle(a, b);
  a.edit("1", { note: "edited" });
  b.del("1");
  b.sync(); // B يرفع الحذف أولًا
  settle(a, b);
  eq("5: التعديل يبقى ويعود لـB", b.items(), [{ id: "1", note: "edited" }]);
  eq("5: تقارب", same(a, b, srv), true);
}

// 6) عنصر جديد بنفس id من الجهازين: لا تكرار ولا انهيار، ويتقارب
{
  const srv = new Server();
  const a = new Device(srv), b = new Device(srv);
  a.add({ id: "x", n: "a" });
  b.add({ id: "x", n: "b" });
  a.sync();
  settle(b, a);
  eq("6: عنصر واحد فقط", [a.items().length, b.items().length], [1, 1]);
  eq("6: تقارب", same(a, b, srv), true);
}

// 7) حذف محلي لم يُرفع لا يعود عند السحب (لا «إحياء»)
{
  const srv = new Server();
  const a = new Device(srv);
  a.add({ id: "1", n: "x" });
  a.add({ id: "2", n: "y" });
  settle(a);
  a.del("1");
  a.pull(); // سحب قبل الرفع
  eq("7: الحذف المحلي لا يتراجع بالسحب", a.items(), [{ id: "2", n: "y" }]);
  a.push();
  eq("7: الحذف وصل للخادم", srv.live(), [{ id: "2", n: "y" }]);
}

// 8) حذف نظيف من A يصل إلى B غير المعدِّل
{
  const srv = new Server();
  const a = new Device(srv), b = new Device(srv);
  a.add({ id: "1", n: "x" });
  settle(a, b);
  a.del("1");
  settle(a, b);
  eq("8: B يحذف أيضًا", [a.items(), b.items()], [[], []]);
  eq("8: تقارب", same(a, b, srv), true);
}

// 9) تعديل سحابي نظيف يُطبَّق، والسحب مرتين لا يغيّر شيئًا
{
  const srv = new Server();
  const a = new Device(srv), b = new Device(srv);
  a.add({ id: "1", n: "x" });
  settle(a, b);
  a.edit("1", { n: "y" });
  settle(a, b);
  const once = stable(b.items());
  b.pull();
  b.pull();
  eq("9: التعديل وصل", b.items()[0].n, "y");
  eq("9: السحب متكرر آمن", stable(b.items()), once);
}

// 10) الحقول المحلية فقط تبقى على جهازها ولا تصل للآخر ولا تُمحى بتعديل الآخر
{
  const SIG = { w: 1, h: 1, paths: ["p"] };
  const srv = new Server();
  const a = new Device(srv, ["signature"]), b = new Device(srv, ["signature"]);
  a.add({ id: "c", title: "t", signature: SIG });
  settle(a, b);
  eq("10: B لا يستلم التوقيع", b.items(), [{ id: "c", title: "t" }]);
  b.edit("c", { title: "t2" });
  settle(b, a);
  eq("10: A يحتفظ بتوقيعه مع العنوان الجديد", a.items(), [{ id: "c", title: "t2", signature: SIG }]);
  eq("10: الخادم بلا توقيع", srv.live(), [{ id: "c", title: "t2" }]);
}

// 11) أحداث كثيرة عشوائية ثابتة (بذرة) ثم تسوية: تقارب دائمًا
{
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const srv = new Server();
  const ds = [new Device(srv), new Device(srv), new Device(srv)];
  let bad = 0;
  for (let round = 0; round < 40; round++) {
    const d = ds[Math.floor(rnd() * 3)];
    const ids = ["a", "b", "c", "d"];
    const id = ids[Math.floor(rnd() * ids.length)];
    const has = d.state.items.some((i) => i.id === id);
    const op = rnd();
    if (!has) d.add({ id, v: Math.floor(rnd() * 9), w: 0 });
    else if (op < 0.2) d.del(id);
    else d.edit(id, rnd() < 0.5 ? { v: Math.floor(rnd() * 9) } : { w: Math.floor(rnd() * 9) });
    if (rnd() < 0.5) ds[Math.floor(rnd() * 3)].sync();
  }
  settle(...ds);
  settle(...ds);
  if (!(same(ds[0], ds[1], srv) && same(ds[1], ds[2], srv))) bad++;
  eq("11: ثلاثة أجهزة و40 عملية عشوائية تتقارب", bad, 0);
}

console.log(failed ? `\n${failed} فشل` : "\nكلها نجحت");
process.exit(failed ? 1 : 0);
