// شاشة ربط المواعيد (B18): npx --yes tsx scripts/tests/schedule/test-link-appts.ts
// منطق الاقتراح نفسه في test-appt-links.ts. هنا: دورة «ربط ← تراجع» وأن الشاشة لا تربط شيئًا وحدها.
import { readFileSync } from "fs";
import { suggestApptLinks } from "../../../src/lib/schedule/apptLinks";
import type { Appointment, PlanItem, TreatmentPlan } from "../../../src/types";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const TODAY = "2026-12-12";
const it = (id: string, procedure: string, tooth: string): PlanItem => ({ id, procedure, tooth, teeth: [tooth], cost: 100, done: false }) as PlanItem;
const plans = [{ id: "pl", patientId: "p1", title: "خطة", items: [it("i16", "حشوة", "16"), it("i26", "حشوة", "26")], createdAt: 1 }] as TreatmentPlan[];
const ap = (id: string, teeth: string[], extra: Partial<Appointment> = {}): Appointment =>
  ({ id, patientId: "p1", date: "2026-12-20", startTime: "10:00", durationMin: 30, procedure: "حشوة", status: "scheduled", createdAt: 1, teeth, ...extra }) as Appointment;

// نسخة من منطق الشاشة: يحفظ planItemIds السابقة ثم يطبّق، والتراجع يعيدها كما كانت
const apply = (appts: Appointment[], sgs: ReturnType<typeof suggestApptLinks>) => {
  const prev = sgs.map((x) => ({ id: x.appt.id, ids: x.appt.planItemIds }));
  const next = appts.map((a) => {
    const s = sgs.find((x) => x.appt.id === a.id);
    return s ? { ...a, planItemIds: s.items.map((i) => i.id) } : a;
  });
  const undo = (cur: Appointment[]) => cur.map((a) => (prev.some((p) => p.id === a.id) ? { ...a, planItemIds: prev.find((p) => p.id === a.id)!.ids } : a));
  return { next, undo };
};

const A = [ap("a1", ["16"]), ap("a2", ["26"])];
const sg = suggestApptLinks(A, plans, TODAY);
eq("اقتراحان مطابقان بالسن", sg.map((x) => [x.appt.id, x.confidence]), [["a1", "exact"], ["a2", "exact"]]);

const { next, undo } = apply(A, sg);
eq("بعد الربط: البنود مربوطة بمواعيدها", next.map((a) => a.planItemIds), [["i16"], ["i26"]]);
eq("بعد الربط: لا يُقترح شيء ثانيةً (لا ربط مزدوج)", suggestApptLinks(next, plans, TODAY), []);
eq("بعد التراجع: يعود الحال الأول تمامًا", JSON.stringify(undo(next)) === JSON.stringify(A), true);
eq("بعد التراجع: تعود الاقتراحات نفسها", suggestApptLinks(undo(next), plans, TODAY).length, 2);

// ربط موعد واحد لا يمسّ الآخر
const one = apply(A, [sg[0]]);
eq("ربط موعد واحد لا يغيّر غيره", [one.next[0].planItemIds, one.next[1].planItemIds], [["i16"], undefined]);
eq("المتبقي يبقى مقترحًا", suggestApptLinks(one.next, plans, TODAY).map((x) => x.appt.id), ["a2"]);

// موعد كان له ربط سابق لا يُقترح أصلًا، فلا يُستبدل ربطه
const pre = [ap("a1", ["16"], { planItemIds: ["old"] })];
eq("موعد مربوط مسبقًا لا يُمسّ", suggestApptLinks(pre, plans, TODAY), []);

// ── الشاشة: لا ربط تلقائي، وتراجع، وحقل واحد فقط
const scr = readFileSync(`${__dirname}/../../../src/app/clinic/link-appts.tsx`, "utf8");
const updates = scr.match(/updateAppointment\([^)]*\)/g) ?? [];
eq("الشاشة تعدّل الموعد في موضعين فقط (الربط والتراجع)", updates.length, 2);
const keys = [...scr.matchAll(/updateAppointment\([^,]+, \{ (\w+):/g)].map((m) => m[1]);
eq("كل تعديل يمسّ planItemIds وحده", [keys.length, keys.every((k) => k === "planItemIds")], [2, true]);
eq("الربط داخل actWithUndo (قابل للتراجع)", scr.includes("actWithUndo(") && scr.includes("prev.forEach((p) => updateAppointment(p.id, { planItemIds: p.ids }))"), true);
eq("لا ربط عند فتح الشاشة (التعديل داخل link فقط)", scr.indexOf("updateAppointment(x.appt.id") > scr.indexOf("const link =") && !/useEffect/.test(scr), true);
eq("الشاشة تنبّه إلى أن إنهاء الزيارة يُنجز البند ويضيف صافيه للرصيد", scr.includes("يُنجَز البند ويُضاف صافيه لرصيد المريض"), true);
eq("لا تُنشئ جلسة ولا دفعة", !/addSession|addPayment|addPayments/.test(scr), true);

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات شاشة ربط المواعيد نجحت");
