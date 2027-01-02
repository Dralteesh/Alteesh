/**
 * دفعة ortho1 (البند 10): ب1 زيارة تقويم بنقرة • ب2 تسلسل الأسلاك.
 * تشغيل: npx --yes tsx scripts/tests/dental/test-ortho1.ts
 */
import { readFileSync } from "node:fs";
import { WIRE_SEQUENCE, normWire, orthoQuickVisit, orthoState, parseOrthoDone, wireIndex, wireProgress } from "../../../src/lib/dental/orthoCare";
import { GUIDE_ITEMS } from "../../../src/lib/guide/featureGuide";
import type { Appointment } from "../../../src/types";
import type { OrthoCase } from "../../../src/types/extras";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");

let n = 0;
const ap = (o: Partial<Appointment>): Appointment =>
  ({ id: `a${++n}`, patientId: "p1", date: "2026-11-01", startTime: "10:00", durationMin: 20, status: "done", procedure: "تقويم - تفعيل", createdAt: 0, ...o }) as Appointment;
const oc = (visits: OrthoCase["visits"]): OrthoCase => ({ id: "o1", patientId: "p1", visits, createdAt: 1 });

// ───── ب2: التسلسل
eq("طول التسلسل", WIRE_SEQUENCE.length, 8);
eq("تطبيع: مسافات وحالة", normWire(" .016  NiTi "), ".016niti");
eq("تطبيع: صفر قبل النقطة وأرقام عربية", [normWire("0.016 niti"), normWire("٠.٠١٦")], [".016niti", ".016"]);
eq("تطبيع: x و× والخامة", [normWire(".019x.025 SS"), normWire(".019 × .025 steel")], [".019×.025ss", ".019×.025ss"]);
eq("موضع سلك دقيق", [wireIndex(".012 NiTi"), wireIndex(".016 NiTi"), wireIndex(".019×.025 SS")], [0, 2, 7]);
eq("مرادفات الكتابة تطابق", [wireIndex("0.016 niti"), wireIndex(".014 Ni-Ti"), wireIndex(".019X.025 ss")], [2, 1, 7]);
eq("المقاس وحده يطابق أول سلك بهذا المقاس", [wireIndex(".018"), wireIndex(".016×.022")], [3, 4]);
eq("خامة مختلفة عن المسجَّلة لا تطابق", wireIndex(".016 SS"), -1);
eq("سلك مجهول أو فارغ", [wireIndex("سلك خاص"), wireIndex(""), wireIndex(undefined)], [-1, -1, -1]);
eq("تقدّم: وسط التسلسل", wireProgress(".016 NiTi"), { current: ".016 NiTi", step: 3, total: 8, next: ".018 NiTi", last: false });
eq("تقدّم: آخر التسلسل بلا تالٍ", wireProgress(".019×.025 SS"), { current: ".019×.025 SS", step: 8, total: 8, next: undefined, last: true });
eq("تقدّم: سلك مجهول يبقى معروضًا بلا رقم", wireProgress("سلك خاص"), { current: "سلك خاص", total: 8, last: false });
eq("تقدّم: لا سلك ← لا شيء", wireProgress(undefined), undefined);
eq("ما أُجري يُحلَّل", parseOrthoDone("تفعيل • سلك .016 NiTi • مطاطات صنف II يمين"), { wire: ".016 NiTi", elastics: "صنف II يمين" });
eq("ما أُجري بلا سلك", parseOrthoDone("ربط"), {});

// ───── الحالة من المواعيد وسجل الحالة
eq("مريض بلا زيارات", orthoState(undefined, [], "p1"), { wire: undefined, elastics: undefined, nextWeeks: undefined, note: undefined, lastDate: undefined, progress: undefined, visits: 0 });
const appts = [
  ap({ date: "2026-09-01", extra: { ortho: { work: "تبديل سلك", wire: ".014 NiTi", elastics: "صنف II", nextWeeks: 4 } } }),
  ap({ date: "2026-10-05", extra: { ortho: { work: "تبديل سلك", wire: ".016 NiTi", nextWeeks: 5 } } }),
  ap({ date: "2026-12-30", status: "scheduled", extra: { ortho: { wire: ".019×.025 SS" } } }),
  ap({ patientId: "p2", date: "2026-10-20", extra: { ortho: { wire: ".012 NiTi" } } }),
];
const st = orthoState(undefined, appts, "p1");
eq("الأحدث للسلك ويتجاهل المجدول وغيره من المرضى", [st.wire, st.progress?.step, st.lastDate, st.visits], [".016 NiTi", 3, "2026-10-05", 2]);
eq("المطاط يُحفظ من آخر زيارة سُجّل فيها", [st.elastics, st.nextWeeks], ["صنف II", 5]);
const withVisits = orthoState(oc([{ id: "v1", date: "2026-11-10", done: "تفعيل • سلك .018 NiTi", note: "ارتخاء براكيت 36" }]), appts, "p1");
eq("سجل الحالة يغلب بتاريخه الأحدث والملاحظة منه", [withVisits.wire, withVisits.note, withVisits.lastDate], [".018 NiTi", "ارتخاء براكيت 36", "2026-11-10"]);

// ───── ب1: زيارة بنقرة
const q = orthoQuickVisit({ oc: oc([{ id: "v1", date: "2026-11-10", done: "تفعيل • سلك .018 NiTi • مطاطات صنف II", note: "ارتخاء براكيت 36" }]), appts, patientId: "p1", today: "2026-11-20" });
eq("تفعيل بنفس السلك والمطاط والفترة", q.extra, { ortho: { work: "تفعيل", wire: ".018 NiTi", elastics: "صنف II", nextWeeks: 5 } });
eq("الإجراء والمدة والتسمية", [q.procedure, q.durationMin, q.label], ["تقويم - تفعيل", 20, "زيارة تفعيل (.018 NiTi)"]);
eq("الملاحظة تذكيرًا", q.notes, "من آخر زيارة: ارتخاء براكيت 36");
eq("التاريخ المقترح بعد 5 أسابيع من آخر زيارة", q.date, "2026-12-15");
const lateQ = orthoQuickVisit({ oc: oc([{ id: "v1", date: "2026-01-10", done: "تفعيل • سلك .016 NiTi" }]), appts: [], patientId: "p1", today: "2026-11-20" });
eq("موعد مقترح فات ← بلا تاريخ (يختاره الطبيب)", lateQ.date, undefined);
const up = orthoQuickVisit({ oc: undefined, appts, patientId: "p1", today: "2026-11-01", upgrade: true });
eq("ترقية السلك: تبديل سلك إلى التالي", [up.procedure, up.extra.ortho?.wire, up.label], ["تقويم - تبديل سلك", ".018 NiTi", "تبديل السلك إلى .018 NiTi"]);
const lastUp = orthoQuickVisit({ oc: oc([{ id: "v", date: "2026-11-01", done: "تفعيل • سلك .019×.025 SS" }]), appts: [], patientId: "p1", today: "2026-11-02", upgrade: true });
eq("آخر التسلسل: الترقية تبقى تفعيلًا بنفس السلك", [lastUp.procedure, lastUp.extra.ortho?.wire], ["تقويم - تفعيل", ".019×.025 SS"]);
const none = orthoQuickVisit({ oc: undefined, appts: [], patientId: "p9", today: "2026-11-01" });
eq("مريض جديد: تفعيل بلا سلك ولا ملاحظة ولا تاريخ", [none.extra, none.notes, none.date, none.label], [{ ortho: { work: "تفعيل" } }, undefined, undefined, "زيارة تفعيل"]);

// ───── التركيب (حراس نصية)
const panel = read("src/components/clinic/patient/PatientTypePanel.tsx");
ok("اللوحة تستعمل الحالة والزيارة السريعة", panel.includes("orthoQuickVisit") && panel.includes("orthoState(") && panel.includes("bookOrtho(true)") && panel.includes("bookOrtho(false)"));
ok("اللوحة تمرّر الملاحظات للنموذج", panel.includes("params: { patientId, procedure") && panel.includes("more.notes"));
const form = read("src/app/clinic/appointment-form.tsx");
ok("النموذج يقرأ notes من المسار", form.includes("params.notes"));
const settings = read("src/components/clinic/appt/ApptTypeSettings.tsx");
ok("إعدادات الموعد فيها تسلسل الأسلاك والسلك التالي", settings.includes("WIRE_SEQUENCE") && settings.includes("السلك التالي"));
const g = GUIDE_ITEMS.find((i) => i.id === "ortho-quick");
ok("بند دليل الميزات", !!g && g.since === 21 && g.steps.length >= 2);
ok("الاختبار مسجّل في npm test", read("package.json").includes("test-ortho1.ts"));

console.log(fail ? `\nفشل ${fail}` : "\nكل الفحوص نجحت");
process.exit(fail ? 1 : 0);
