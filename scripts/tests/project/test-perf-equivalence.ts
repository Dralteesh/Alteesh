/**
 * تحسينات الأداء (مئات المرضى) يجب ألا تغيّر النتائج: نقارن النسخ السريعة بتنفيذ ساذج مرجعي على بيانات الديمو.
 * npx --yes tsx scripts/tests/project/test-perf-equivalence.ts
 */
import { FLUSH_MAX_WAIT_MS, FLUSH_QUIET_MS, flushDelay } from "../../../src/lib/data/flushTiming";
import { patientBalance } from "../../../src/lib/money/balances";
import { lastVisit, lastVisitFrom, lastVisitIndex, recallCandidates } from "../../../src/lib/patients/followups";
import { computeNeeds } from "../../../src/lib/patients/needs";
import { activeTypes, lastOrthoVisit, orthoNextVisit } from "../../../src/lib/patients/patientType";
import { buildSuggestions } from "../../../src/lib/assistant/smart";
import { makeDemoBackup } from "../../demo-data";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};

const c: any = makeDemoBackup(600, 7).data.clinic;
const TODAY = "2026-12-14";

// ── patientBalance ≡ مرجع ساذج ──
const naive = (id: string, ss: any[], ps: any[]) => {
  const charged = ss.filter((s) => s.patientId === id).reduce((a, s) => a + s.cost, 0);
  const paid = ps.filter((p) => p.patientId === id).reduce((a, p) => a + p.amount, 0);
  return { charged, paid, balance: charged - paid };
};
ok(
  "patientBalance يطابق المرجع لكل المرضى",
  c.patients.every((p: any) => JSON.stringify(patientBalance(p.id, c.sessions, c.payments)) === JSON.stringify(naive(p.id, c.sessions, c.payments))),
);
ok("مريض مجهول ← أصفار", JSON.stringify(patientBalance("nobody", c.sessions, c.payments)) === JSON.stringify({ charged: 0, paid: 0, balance: 0 }));
{
  // الذاكرة المؤقتة تتبع المرجع: مصفوفة جديدة ← إعادة حساب، ومصفوفات فرعية تعطي نتائجها هي
  const sub = c.sessions.slice(0, 100);
  const subPay = c.payments.slice(0, 50);
  ok(
    "مصفوفات فرعية تعطي نتائجها لا نتائج الذاكرة السابقة",
    c.patients.slice(0, 80).every((p: any) => JSON.stringify(patientBalance(p.id, sub, subPay)) === JSON.stringify(naive(p.id, sub, subPay))),
  );
  const p0 = c.patients[0].id;
  const more = [...c.payments, { id: "x", patientId: p0, amount: 123, date: TODAY, createdAt: 1 }];
  ok("دفعة جديدة (مصفوفة جديدة) تُحتسب فورًا", patientBalance(p0, c.sessions, more).paid === naive(p0, c.sessions, more).paid);
}

// ── lastVisit ──
{
  const idx = lastVisitIndex(c.sessions, c.appointments, TODAY);
  ok("lastVisitFrom يطابق lastVisit لكل المرضى", c.patients.every((p: any) => lastVisitFrom(p, idx) === lastVisit(p, c.sessions, c.appointments, TODAY)));
}

// ── recallCandidates ≡ مرجع ساذج ──
{
  const now = new Date(`${TODAY}T10:00:00`);
  const got = recallCandidates(c.patients, c.sessions, c.appointments, 6, now).map((r) => [r.patient.id, r.last, r.daysSince]);
  const cutoff = (() => {
    const d = new Date(2026, 11 - 6, 1);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(14, last));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();
  const upcoming = new Set(c.appointments.filter((a: any) => a.date >= TODAY && a.status === "scheduled").map((a: any) => a.patientId));
  const want = c.patients
    .filter((p: any) => p.phone?.trim() && !upcoming.has(p.id))
    .map((p: any) => ({ p, last: lastVisit(p, c.sessions, c.appointments, TODAY) }))
    .filter((x: any) => x.last <= cutoff)
    .sort((a: any, b: any) => (a.last < b.last ? -1 : 1))
    .map((x: any) => [x.p.id, x.last, Math.round((new Date(TODAY).getTime() - new Date(x.last).getTime()) / 86_400_000)]);
  ok(`recallCandidates يطابق المرجع (${got.length} مريضًا)`, JSON.stringify(got) === JSON.stringify(want));
}

// ── computeNeeds: صفوف التقويم تطابق المرجع الساذج الأصلي ──
{
  const input = { patients: c.patients, plans: c.plans, appointments: c.appointments, sessions: c.sessions, labOrders: [], orthoCases: [], waitlist: [], today: TODAY };
  const rows = computeNeeds(input as any);
  const gotOrtho = rows.filter((r) => r.kind === "ortho").map((r) => r.patient.id).sort();
  const limit = "2026-12-21";
  const wantOrtho: string[] = [];
  for (const p of c.patients) {
    const up = c.appointments.some((a: any) => a.patientId === p.id && a.status === "scheduled" && a.date >= TODAY);
    if (p.status !== "active" || up) continue;
    const types = activeTypes({ patient: p, plans: c.plans, sessions: c.sessions, appointments: c.appointments, labOrders: [], orthoCases: [] });
    if (!types.includes("ortho")) continue;
    const last = lastOrthoVisit(undefined, c.sessions, p.id);
    if (!last) continue;
    if (orthoNextVisit(last).date > limit) continue;
    wantOrtho.push(p.id);
  }
  wantOrtho.sort();
  ok(`needs: صفوف التقويم تطابق المرجع (${gotOrtho.length})`, gotOrtho.length > 0 && JSON.stringify(gotOrtho) === JSON.stringify(wantOrtho));
  ok("needs: لا تكرار في المفاتيح", new Set(rows.map((r) => r.key)).size === rows.length);
}

// ── buildSuggestions: «ذمم قديمة» ──
{
  const now = new Date(`${TODAY}T10:00:00`);
  const sug = buildSuggestions({ now, currency: "ل.س", tasks: [], alarms: [], events: [], appointments: c.appointments, patients: c.patients, sessions: c.sessions, payments: c.payments, inventory: [], plans: c.plans, installPlans: [], labOrders: [], sterilization: [], waitlist: [] } as any);
  const old = sug.find((x) => x.id === "old-debts");
  // مرجع ساذج
  const debtors = c.patients.filter((p: any) => naive(p.id, c.sessions, c.payments).balance > 0 && lastVisit(p, c.sessions, c.appointments, TODAY) <= "2026-11-14");
  const want = debtors.length;
  const got = old ? Number(/^(\d+)/.exec(old.title)?.[1] ?? 1) : 0;
  ok(`ذمم قديمة: العدد يطابق المرجع (${want})`, got === (want === 1 ? 1 : want));
}

// توقيت تفريغ الحفظ المشفّر: هدوء ثم تفريغ، بسقف أقصى للانتظار
ok("حفظ مؤجَّل: بلا تغيير معلّق ينتظر مدة الهدوء كاملة", flushDelay(5000, 0) === FLUSH_QUIET_MS);
ok("حفظ مؤجَّل: كل تغيير جديد يؤجّل التفريغ مدة الهدوء كاملة", flushDelay(1000, 1000) === FLUSH_QUIET_MS && flushDelay(5000, 1000) === FLUSH_QUIET_MS);
ok("حفظ مؤجَّل: قرب السقف الأقصى يقصر الانتظار", flushDelay(1000 + FLUSH_MAX_WAIT_MS - 200, 1000) === 200);
ok("حفظ مؤجَّل: بعد السقف الأقصى يُفرَّغ فورًا ولا ينتظر أبدًا", flushDelay(1000 + FLUSH_MAX_WAIT_MS + 500, 1000) === 0);
ok("حفظ مؤجَّل: الانتظار لا يتجاوز السقف حتى مع تعديل متواصل", (() => { let t = 1000; let at = t + flushDelay(t, 1000); while (t + 500 < at) { t += 500; at = t + flushDelay(t, 1000); } return at - 1000 <= FLUSH_MAX_WAIT_MS; })());

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات تكافؤ الأداء نجحت");
