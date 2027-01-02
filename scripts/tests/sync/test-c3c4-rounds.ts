/**
 * C3 + C4: ثلاث جولات بجهازين على مريض وموعد ودفعة، بلا فقد بيانات: npx --yes tsx scripts/tests/sync/test-c3c4-rounds.ts
 * تستعمل listSlice/planPull/planPush نفسها التي تستعملها cloudSync، مع خادم وهمي لكل جدول.
 * تكمّل test-two-devices (جدول واحد) بثلاثة جداول مترابطة وبالأرصدة المالية وانقطاع الشبكة.
 * ما لا يغطيه: الخادم الحقيقي (RLS، الشبكة الفعلية) ← يُجرَّب على الأجهزة (قائمة G10).
 */
import { listSlice } from "../../../src/lib/sync/listSlice";
import { planPull, planPush, type PullRow } from "../../../src/lib/sync/syncPlan";
import { stable, type Item } from "../../../src/lib/sync/syncMerge";
import { patientBalance } from "../../../src/lib/money/balances";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const TABLES = ["patients", "appointments", "payments", "sessions"] as const;
type T = (typeof TABLES)[number];

class Server {
  rows: Record<T, Map<string, PullRow>> = { patients: new Map(), appointments: new Map(), payments: new Map(), sessions: new Map() };
  clock = 1;
  /** لمحاكاة سقوط الخادم/الشبكة */
  down = false;
  upsert(t: T, rows: { id: string; data: Item; deleted: boolean }[]) {
    for (const r of rows) this.rows[t].set(r.id, { ...r, updated_at: String(this.clock++).padStart(6, "0") });
  }
  since(t: T, last: string): PullRow[] {
    return [...this.rows[t].values()].filter((r) => r.updated_at >= last).sort((a, b) => a.updated_at.localeCompare(b.updated_at));
  }
  live(t: T) {
    return [...this.rows[t].values()].filter((r) => !r.deleted).map((r) => ({ ...r.data, id: r.id })).sort((a, b) => a.id.localeCompare(b.id));
  }
}

type State = Record<T, Item[]>;
class Phone {
  state: State = { patients: [], appointments: [], payments: [], sessions: [] };
  snap: Record<T, Record<string, string>> = { patients: {}, appointments: {}, payments: {}, sessions: {} };
  last: Record<T, string> = { patients: "000000", appointments: "000000", payments: "000000", sessions: "000000" };
  /** كل تعارض سُجِّل عند هذا الجهاز: "جدول.id.حقل" */
  conflicts: string[] = [];
  private slices: Record<T, ReturnType<typeof listSlice<State>>>;
  constructor(public server: Server) {
    const self = this;
    const store = { getState: () => self.state, setState: (fn: (s: State) => Partial<State>) => void (self.state = { ...self.state, ...fn(self.state) }) };
    this.slices = Object.fromEntries(TABLES.map((t) => [t, listSlice<State>(t, store, t, [])])) as never;
  }
  items(t: T) {
    return [...this.state[t]].sort((a, b) => a.id.localeCompare(b.id));
  }
  add(t: T, i: Item) {
    this.state[t] = [...this.state[t], i];
  }
  edit(t: T, id: string, patch: Record<string, any>) {
    this.state[t] = this.state[t].map((i) => (i.id === id ? { ...i, ...patch } : i));
  }
  del(t: T, id: string) {
    this.state[t] = this.state[t].filter((i) => i.id !== id);
  }
  /** يعيد false إن كان الخادم غير متاح (لا يتغيّر شيء محليًا، والتعديلات المحلية تبقى) */
  sync(): boolean {
    if (this.server.down) return false;
    for (const t of TABLES) {
      const rows = this.server.since(t, this.last[t]);
      if (rows.length) {
        const local = new Map(this.slices[t].get().map((i) => [i.id, i]));
        const { ups, rm, conflicts } = planPull(rows, local, this.snap[t]);
        for (const c of conflicts) this.conflicts.push(`${t}.${c.id}.${c.field}`);
        if (ups.length || rm.length) this.slices[t].merge(ups, rm);
        this.last[t] = rows[rows.length - 1].updated_at;
      }
      const current = new Map(this.slices[t].get().map((i) => [i.id, i]));
      const { rows: out, newSnap } = planPush(current, this.snap[t]);
      if (out.length) this.server.upsert(t, out);
      this.snap[t] = newSnap;
    }
    return true;
  }
}
const settle = (...ps: Phone[]) => {
  for (let r = 0; r < 3; r++) for (const p of ps) p.sync();
};
const converged = (srv: Server, ...ps: Phone[]) => TABLES.every((t) => ps.every((p) => stable(p.items(t)) === stable(srv.live(t))));
const pay = (p: Phone, pid: string) => p.items("payments").filter((x) => x.patientId === pid).reduce((s, x) => s + (x.amount as number), 0);
const balanceOf = (p: Phone, pid: string) => patientBalance(pid, p.items("sessions") as never, p.items("payments") as never);

const srv = new Server();
const A = new Phone(srv);
const B = new Phone(srv);

// ── الجولة 1: مريض وموعد ودفعة وجلسة على الجهاز A، ثم تظهر على B ──
A.add("patients", { id: "p1", name: "سامر", phone: "0911", createdAt: 1 });
A.add("appointments", { id: "a1", patientId: "p1", date: "2027-01-10", time: "10:00", status: "scheduled" });
A.add("sessions", { id: "s1", patientId: "p1", date: "2027-01-10", procedure: "تاج", cost: 1000 });
A.add("payments", { id: "y1", patientId: "p1", amount: 500, date: "2027-01-10" });
settle(A, B);
eq("ج1: B يرى المريض والموعد والجلسة والدفعة", [B.items("patients").length, B.items("appointments").length, B.items("sessions").length, B.items("payments").length], [1, 1, 1, 1]);
eq("ج1: الرصيد نفسه على الجهازين (500 متبقٍ)", [balanceOf(A, "p1").balance, balanceOf(B, "p1").balance], [500, 500]);
eq("ج1: تقارب مع الخادم", converged(srv, A, B), true);

// ── الجولة 2: عمل متوازٍ على B و«A بلا شبكة» (A غير متصل) ──
srv.down = true;
A.add("payments", { id: "y3", patientId: "p1", amount: 200, date: "2027-01-11" });
A.edit("patients", "p1", { name: "سامر الأحمد" });
eq("ج2: A غير متصل: المزامنة تفشل ولا تمسح شيئًا", [A.sync(), A.items("payments").length], [false, 2]);
srv.down = false;
B.add("payments", { id: "y2", patientId: "p1", amount: 300, date: "2027-01-11" });
B.edit("appointments", "a1", { status: "done" });
B.edit("patients", "p1", { phone: "0922" });
B.sync();
A.sync(); // عاد الاتصال
settle(A, B);
eq("ج2: الدفعات الثلاث كلها موجودة على الجهازين", [A.items("payments").map((x) => x.id), B.items("payments").map((x) => x.id)], [["y1", "y2", "y3"], ["y1", "y2", "y3"]]);
eq("ج2: مجموع المقبوض 1000 على الجهازين (لا فقد ولا تكرار)", [pay(A, "p1"), pay(B, "p1")], [1000, 1000]);
eq("ج2: رصيد المريض صفر على الجهازين", [balanceOf(A, "p1").balance, balanceOf(B, "p1").balance], [0, 0]);
eq("ج2: تعديل الاسم (A) والهاتف (B) محفوظان معًا", stable(A.items("patients")[0]), stable({ id: "p1", name: "سامر الأحمد", phone: "0922", createdAt: 1 }));
eq("ج2: حالة الموعد «تمّ» وصلت إلى A", A.items("appointments")[0].status, "done");
eq("ج2: لا تعارض مسجَّل (حقول مختلفة)", [A.conflicts, B.conflicts], [[], []]);
eq("ج2: تقارب مع الخادم", converged(srv, A, B), true);

// ── الجولة 3: تعديل متعارض فعلًا ──
A.edit("patients", "p1", { note: "من A" });
B.edit("patients", "p1", { note: "من B" });
A.edit("appointments", "a1", { time: "11:30" });
B.del("appointments", "a1"); // حذف على B (لم يُرفع) مقابل تعديل على A
// موعد ثانٍ: A يحذف ويرفع أولًا، و B يعدّل بعده
A.add("appointments", { id: "a2", patientId: "p1", date: "2027-01-12", time: "09:00", status: "scheduled" });
settle(A, B);
A.del("appointments", "a2");
B.edit("appointments", "a2", { time: "09:30" });
A.sync(); // A يرفع أولًا
settle(B, A);
eq("ج3: نفس الحقل: كلا الجهازين يتقاربان على قيمة واحدة", A.items("patients")[0].note === B.items("patients")[0].note, true);
eq("ج3: صاحب الجهاز الذي لم يرفع (B) تفوز قيمته", B.items("patients")[0].note, "من B");
eq("ج3: تعارض الحقل سُجّل عند B ليراه المستخدم", B.conflicts.includes("patients.p1.note"), true);
eq("ج3: قاعدة 1: حذف B غير المرفوع يغلب تعديل A، على الجهازين", [A.items("appointments").map((x) => x.id), B.items("appointments").map((x) => x.id)], [["a2"], ["a2"]]);
eq("ج3: تعارض «حذفته أنا» سُجّل عند B ليسترجع موعد A إن شاء", B.conflicts.includes("appointments.a1.$delete"), true);
eq("ج3: قاعدة 2: تعديل B يغلب حذف A المرفوع (a2 باقٍ معدَّلًا)", [A.items("appointments").find((x) => x.id === "a2")?.time, B.items("appointments").find((x) => x.id === "a2")?.time], ["09:30", "09:30"]);
eq("ج3: تعارض «حذفه الآخر» سُجّل عند B", B.conflicts.includes("appointments.a2.$delete"), true);
eq("ج3: المال لم يتأثر بالتعارضات", [pay(A, "p1"), pay(B, "p1"), balanceOf(A, "p1").balance], [1000, 1000, 0]);
eq("ج3: تقارب مع الخادم", converged(srv, A, B), true);

// ── ملاحق: تعديل لا يضيع عند إعادة المزامنة، وحذف المريض لا يمحو دفعاته (لا حذف متسلسل) ──
const before = stable([A.items("patients"), A.items("payments")]);
settle(A, B);
settle(A, B);
eq("ملحق: تكرار المزامنة لا يغيّر شيئًا", stable([A.items("patients"), A.items("payments")]), before);
A.del("patients", "p1");
B.add("payments", { id: "y4", patientId: "p1", amount: 50, date: "2027-01-12" });
settle(A, B);
eq("ملحق: دفعة أُضيفت على B بعد حذف المريض في A لا تضيع", [A.items("payments").map((x) => x.id), B.items("payments").map((x) => x.id)], [["y1", "y2", "y3", "y4"], ["y1", "y2", "y3", "y4"]]);
eq("ملحق: تقارب نهائي", converged(srv, A, B), true);

if (failed) {
  console.log(`\n${failed} فشل`);
  process.exit(1);
}
console.log("\nكل جولات C3/C4 نجحت");
