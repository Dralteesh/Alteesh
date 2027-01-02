/**
 * انقطاع الرفع في المنتصف وأخطاء الصلاحيات: npx --yes tsx scripts/tests/sync/test-push-interrupt.ts
 * يستعمل sendRows/planPush/planPull نفسها التي في cloudSync مع خادم وهمي يفشل عند الطلب.
 */
import { isTransient, planPull, planPush, sendRows, type PullRow } from "../../../src/lib/sync/syncPlan";
import { stable, type Item } from "../../../src/lib/sync/syncMerge";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

type Err = { code?: string; message?: string } | null;
class Server {
  rows = new Map<string, PullRow>();
  clock = 1;
  calls = 0;
  /** رقم الاستدعاء (يبدأ من 1) الذي يفشل، والخطأ المُعاد */
  failAt: number | null = null;
  failErr: Err = { code: "08006", message: "connection lost" };
  upsert = async (chunk: Record<string, any>[]): Promise<{ error: Err }> => {
    this.calls++;
    if (this.failAt === this.calls) return { error: this.failErr };
    for (const r of chunk) this.rows.set(r.id, { id: r.id, data: r.data, deleted: r.deleted, updated_at: String(this.clock++).padStart(8, "0") });
    return { error: null };
  };
  since(last: string) {
    return [...this.rows.values()].filter((r) => r.updated_at >= last).sort((a, b) => a.updated_at.localeCompare(b.updated_at));
  }
  live() {
    return [...this.rows.values()].filter((r) => !r.deleted).map((r) => r.id).sort();
  }
}
const isMissing = (e: NonNullable<Err>) => e.code === "PGRST205" || e.code === "42P01" || /could not find the table/i.test(e.message ?? "");

class Device {
  items = new Map<string, Item>();
  snap: Record<string, string> = {};
  last = "00000000";
  delays: number[] = [];
  retries = 0;
  constructor(public srv: Server, public clinicScoped = true) {}
  seed(n: number, tag = "v1") {
    for (let i = 0; i < n; i++) this.items.set("i" + String(i).padStart(4, "0"), { id: "i" + String(i).padStart(4, "0"), tag });
  }
  /** نسخة من cloudSync.push لجدول واحد، مع حفظ اللقطة في finally كما في syncAll */
  async push(): Promise<"ok" | "skipped" | "threw" | "nothing"> {
    const plan = planPush(this.items, this.snap);
    if (!plan.rows.length) return "nothing";
    const rows = plan.rows.map((r) => ({ clinic_id: "c", ...r }));
    try {
      const ok = await sendRows(rows, this.srv.upsert, { clinicScoped: this.clinicScoped, isMissingTable: isMissing, retries: this.retries, sleep: async (ms) => void this.delays.push(ms) });
      if (!ok) return "skipped";
      this.snap = plan.newSnap;
      return "ok";
    } catch {
      return "threw";
    }
  }
  pull() {
    const rows = this.srv.since(this.last);
    if (!rows.length) return;
    const { ups, rm } = planPull(rows, this.items, this.snap);
    for (const u of ups) this.items.set(u.id, u);
    for (const id of rm) this.items.delete(id);
    this.last = rows[rows.length - 1].updated_at;
  }
}

(async () => {
  // 1) حدود الدفعات: 200 ← استدعاء واحد، 201 ← اثنان
  {
    const s = new Server();
    const d = new Device(s);
    d.seed(200);
    await d.push();
    eq("1: 200 صف = استدعاء واحد", s.calls, 1);
    const s2 = new Server();
    const d2 = new Device(s2);
    d2.seed(201);
    await d2.push();
    eq("1: 201 صف = استدعاءان", s2.calls, 2);
  }

  // 2) انقطاع بعد أول دفعة: يرمي، اللقطة لا تتقدم، وإعادة المحاولة تكمل بلا فقد
  {
    const s = new Server();
    const d = new Device(s);
    d.seed(450);
    s.failAt = 2;
    eq("2: الانقطاع يُرمى (لا يُبتلع)", await d.push(), "threw");
    eq("2: اللقطة لم تتقدم", Object.keys(d.snap).length, 0);
    eq("2: وصلت الدفعة الأولى فقط", s.rows.size, 200);
    s.failAt = null;
    eq("2: إعادة المحاولة تنجح", await d.push(), "ok");
    eq("2: كل الـ450 على الخادم", s.rows.size, 450);
    eq("2: اللقطة تقدمت", Object.keys(d.snap).length, 450);
    eq("2: لا رفع إضافي بعد النجاح", await d.push(), "nothing");
  }

  // 3) جهاز آخر يسحب نتفة الرفع الجزئي، ثم يكتمل الرفع: تقارب
  {
    const s = new Server();
    const a = new Device(s), b = new Device(s);
    a.seed(450);
    s.failAt = 2;
    await a.push();
    s.failAt = null;
    b.pull();
    eq("3: B يرى 200 فقط أثناء الانقطاع", b.items.size, 200);
    await a.push();
    b.pull();
    eq("3: B يكتمل إلى 450", b.items.size, 450);
    eq("3: تطابق المحتوى", stable([...a.items.values()].sort((x, y) => x.id.localeCompare(y.id))), stable([...b.items.values()].sort((x, y) => x.id.localeCompare(y.id))));
  }

  // 4) انقطاع أثناء رفع تعديل لعناصر مرفوعة سابقًا: لا يضيع التعديل المحلي عند السحب
  {
    const s = new Server();
    const a = new Device(s);
    a.seed(300, "v1");
    await a.push();
    for (const [id, it] of a.items) a.items.set(id, { ...it, tag: "v2" });
    s.failAt = 2;
    await a.push(); // الدفعة الأولى (200) وصلت، الثانية فشلت
    a.pull(); // سحب بعد الانقطاع
    eq("4: التعديلات المحلية سليمة بعد السحب", [...a.items.values()].every((i) => i.tag === "v2"), true);
    s.failAt = null;
    await a.push();
    eq("4: الخادم كله v2 بعد الإعادة", [...s.rows.values()].every((r) => r.data.tag === "v2"), true);
  }

  // 5) خطأ RLS (42501) في جدول عيادة: يُتخطى بلا رمي ولا تقدّم لقطة
  {
    const s = new Server();
    const d = new Device(s, true);
    d.seed(5);
    s.failAt = 1;
    s.failErr = { code: "42501", message: "new row violates row-level security policy" };
    eq("5: RLS في جدول عيادة = تخطٍّ", await d.push(), "skipped");
    eq("5: اللقطة لم تتقدم", Object.keys(d.snap).length, 0);
  }

  // 6) نفس خطأ RLS في جدول شخصي: يُرمى (ليس مألوفًا هناك)
  {
    const s = new Server();
    const d = new Device(s, false);
    d.seed(5);
    s.failAt = 1;
    s.failErr = { code: "42501", message: "new row violates row-level security policy" };
    eq("6: RLS في جدول شخصي = رمي", await d.push(), "threw");
  }

  // 7) جدول غير موجود (ترحيل لم يُطبَّق): تخطٍّ، بالرمزين وبالرسالة
  for (const err of [{ code: "PGRST205", message: "x" }, { code: "42P01", message: "x" }, { message: "Could not find the table 'public.t' in the schema cache" }]) {
    const s = new Server();
    const d = new Device(s, false);
    d.seed(3);
    s.failAt = 1;
    s.failErr = err;
    eq(`7: جدول مفقود (${err.code ?? "رسالة"}) = تخطٍّ`, await d.push(), "skipped");
  }

  // 8) فشل في الدفعة الأولى (شبكة): لا شيء يصل ولا تتقدم اللقطة
  {
    const s = new Server();
    const d = new Device(s);
    d.seed(10);
    s.failAt = 1;
    eq("8: يرمي", await d.push(), "threw");
    eq("8: لا صفوف على الخادم", s.rows.size, 0);
    s.failAt = null;
    await d.push();
    eq("8: يكتمل بعد عودة الشبكة", s.live().length, 10);
  }

  // ── إعادة المحاولة بتراجع أسّي ──
  // 9) عطل عابر مرة واحدة: ينجح تلقائيًا بعد انتظار 500ms
  {
    const s = new Server();
    const d = new Device(s);
    d.retries = 3;
    d.seed(10);
    s.failAt = 1;
    eq("9: ينجح بعد إعادة المحاولة", await d.push(), "ok");
    eq("9: انتظر مرة واحدة 500ms", d.delays, [500]);
    eq("9: وصلت كل الصفوف", s.live().length, 10);
  }

  // 10) فشل متواصل: 500 ثم 1000 ثم 2000 ثم يرمي (4 محاولات)، واللقطة لا تتقدم
  {
    const s = new Server();
    const d = new Device(s);
    d.retries = 3;
    d.seed(10);
    s.upsert = async () => {
      s.calls++;
      return { error: { message: "Failed to fetch" } };
    };
    eq("10: يرمي بعد استنفاد المحاولات", await d.push(), "threw");
    eq("10: تراجع أسّي 500/1000/2000", d.delays, [500, 1000, 2000]);
    eq("10: 4 محاولات", s.calls, 4);
    eq("10: اللقطة لم تتقدم", Object.keys(d.snap).length, 0);
  }

  // 11) السقف 8 ثوانٍ
  {
    const s = new Server();
    const d = new Device(s);
    d.retries = 8;
    d.seed(1);
    s.upsert = async () => ({ error: { code: "08006", message: "x" } });
    await d.push();
    eq("11: لا يتجاوز 8000ms", Math.max(...d.delays), 8000);
  }

  // 12) الأخطاء غير العابرة لا تُعاد: RLS تُتخطى فورًا، وخطأ منطقي يُرمى فورًا
  {
    const s = new Server();
    const d = new Device(s);
    d.retries = 3;
    d.seed(3);
    s.failAt = 1;
    s.failErr = { code: "42501", message: "row-level security" };
    eq("12: RLS تُتخطى", await d.push(), "skipped");
    eq("12: بلا انتظار", d.delays, []);
    const s2 = new Server();
    const d2 = new Device(s2, false);
    d2.retries = 3;
    d2.seed(3);
    s2.failAt = 1;
    s2.failErr = { code: "23505", message: "duplicate key value violates unique constraint" };
    eq("12: خطأ منطقي يُرمى فورًا", await d2.push(), "threw");
    eq("12: بلا انتظار", d2.delays, []);
  }

  // 13) انقطاع في دفعة ثانية يُعاد على نفس الدفعة فقط (لا تكرار للأولى) ويكتمل
  {
    const s = new Server();
    const d = new Device(s);
    d.retries = 3;
    d.seed(450);
    s.failAt = 2;
    eq("13: يكتمل", await d.push(), "ok");
    eq("13: 4 استدعاءات (3 دفعات + إعادة واحدة)", s.calls, 4);
    eq("13: كل الصفوف", s.rows.size, 450);
  }

  // 14) تصنيف الأخطاء
  {
    const t = (e: any) => isTransient(e);
    eq("14: عابرة", [t({ code: "08006" }), t({ code: "57014" }), t({ code: "53300" }), t({ message: "TypeError: Network request failed" }), t({ message: "HTTP 503 Service Unavailable" }), t({ message: "fetch failed" })], [true, true, true, true, true, true]);
    eq("14: غير عابرة", [t({ code: "42501" }), t({ code: "23505" }), t({ code: "PGRST205" }), t({ code: "22P02", message: "timeout in text" }), t({ message: "invalid input" })], [false, false, false, false, false]);
  }

  console.log(failed ? `\n${failed} فشل` : "\nكلها نجحت");
  process.exit(failed ? 1 : 0);
})();
