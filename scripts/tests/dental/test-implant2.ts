/**
 * دفعة implant2 (البند 8): موافقة الجراحة (ج3) • تعليمات ما بعد الجراحة (ج4) • ربط المخبر (ج5) • المتابعة السنوية (ج6).
 * تشغيل: npx --yes tsx scripts/tests/dental/test-implant2.ts
 */
import { readFileSync } from "node:fs";
import {
  AFTERCARE_WINDOW_DAYS,
  IMPLANT_AFTERCARE,
  YEARLY_LABEL,
  aftercareDays,
  bookStageFor,
  implantAftercareText,
  implantConsentDraft,
  implantConsentState,
  implantLabs,
  isImplantLab,
  lateImplantLabs,
  newYearlyRule,
  pieceOf,
  yearlyAnchor,
  yearlyDue,
  yearlyRuleOf,
} from "../../../src/lib/dental/implantCare";
import { RULE_TEMPLATES, dueFollowUps } from "../../../src/lib/patients/periodic";
import { GUIDE_ITEMS } from "../../../src/lib/guide/featureGuide";
import type { Appointment, ClinicSession, Patient } from "../../../src/types";
import type { ConsentRecord, LabOrder } from "../../../src/types/extras";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");

let n = 0;
const ap = (o: Partial<Appointment> & { date: string; procedure: string }): Appointment =>
  ({ id: `a${++n}`, patientId: "p1", startTime: "10:00", durationMin: 45, status: "done", createdAt: 0, ...o }) as Appointment;
const lab = (o: Partial<LabOrder> & { work: string }): LabOrder =>
  ({ id: `l${++n}`, patientId: "p1", sentOn: "2026-05-01", status: "sent", paid: false, createdAt: 0, ...o }) as LabOrder;
const consent = (o: Partial<ConsentRecord>): ConsentRecord =>
  ({ id: `c${++n}`, patientId: "p1", templateId: "implant", title: "موافقة على زراعة الأسنان", body: "x", date: "2026-01-05", signed: false, createdAt: n, ...o }) as ConsentRecord;
const patient = (o: Partial<Patient> = {}): Patient => ({ id: "p1", name: "سامر", status: "active", ...o }) as Patient;

// ───── ج3: موافقة الجراحة
eq("لا موافقة", implantConsentState([], "p1").state, "none");
eq("محفوظة غير موقَّعة", implantConsentState([consent({})], "p1").state, "pending");
const signed = consent({ signed: true, date: "2026-01-09", signature: { w: 10, h: 10, paths: ["M0,0 L1,1"] } });
eq("موقَّعة تغلب غير الموقَّعة الأحدث", implantConsentState([signed, consent({ createdAt: 9999 })], "p1").record?.id, signed.id);
eq("موقَّعة قبل الجراحة: لا تنبيه", implantConsentState([signed], "p1", "2026-01-10").afterSurgery, false);
eq("موقَّعة بعد الجراحة: تنبيه", implantConsentState([signed], "p1", "2026-01-05").afterSurgery, true);
eq("موافقة نموذج آخر أو مريض آخر لا تُحسب", implantConsentState([consent({ templateId: "extraction", signed: true }), consent({ patientId: "p2", signed: true })], "p1").state, "none");
const draft = implantConsentDraft(patient(), { clinic: "عيادة النور", doctor: "هدى" })!;
eq("مسودة الموافقة: قالب الزرع", [draft.templateId, draft.title], ["implant", "موافقة على زراعة الأسنان"]);
ok("المسودة مملوءة باسم المريض وبلا متغيّرات متروكة", draft.body.includes("سامر") && !/\{[a-zA-Z]+\}/.test(draft.body));

// ───── ج4: تعليمات ما بعد الجراحة
eq("نافذة التذكير يومان", AFTERCARE_WINDOW_DAYS, 2);
eq("اليوم 0 وأمس 1 ويومان 2", [aftercareDays("2026-03-10", "2026-03-10"), aftercareDays("2026-03-10", "2026-03-11"), aftercareDays("2026-03-10", "2026-03-12")], [0, 1, 2]);
eq("بعد النافذة أو قبل الجراحة أو بلا جراحة: لا لافتة", [aftercareDays("2026-03-10", "2026-03-13"), aftercareDays("2026-03-10", "2026-03-09"), aftercareDays(undefined, "2026-03-10")], [undefined, undefined, undefined]);
const text = implantAftercareText({ name: "سامر", clinic: "عيادة النور", doctor: "هدى" });
ok("النص: تحية باسم المريض وتوقيع الطبيب والعيادة", text.startsWith("السلام عليكم سامر") && text.endsWith("د. هدى — عيادة النور"));
eq("النص: كل التعليمات مرقّمة", text.split("\n").filter((l) => /^\d+\. /.test(l)).length, IMPLANT_AFTERCARE.length);
ok("النص بلا جرعات دوائية (ملغ/mg/مرات يوميًا)", !/ملغ|مغ\b|mg|مرات يوميًا|حبة/i.test(text));
ok("النص يذكر الدواء الموصوف والتدخين وعلامات الخطر", /الموصوفين/.test(text) && /التدخين/.test(text) && /نزف لا يتوقف/.test(text));
eq("النص بلا عيادة ولا طبيب: ينتهي بالدعاء", implantAftercareText({ name: "ليلى" }).split("\n").pop(), "سلامتك، ونحن بخدمتك.");

// ───── ج5: المخبر
eq("نوع القطعة", [pieceOf({ work: "دعامة زرع" }), pieceOf({ work: "تاج زركون" }), pieceOf({ work: "Abutment" }), pieceOf({ work: "طقم" })], ["abutment", "crown", "abutment", "other"]);
eq("مرحلة الحجز بحسب القطعة", [bookStageFor("abutment"), bookStageFor("crown"), bookStageFor("other")], ["تركيب دعامة", "تركيب تاج", "تركيب دعامة"]);
ok("طلب للزرعة: بالعلامة أو باسم العمل فقط", isImplantLab(lab({ work: "تاج", forImplant: true })) && isImplantLab(lab({ work: "دعامة مخصصة" })) && isImplantLab(lab({ work: "تاج على زرعة" })) && !isImplantLab(lab({ work: "تاج زركون" })));
const today = "2026-06-10";
const abut = lab({ work: "دعامة زرع", tooth: "36", dueOn: "2026-06-05", status: "sent" });
const crownImp = lab({ work: "تاج", forImplant: true, dueOn: "2026-06-20" });
const plainCrown = lab({ work: "تاج زركون", dueOn: "2026-06-01" });
const fitted = lab({ work: "دعامة", status: "fitted" });
const otherP = lab({ work: "دعامة", patientId: "p2", dueOn: "2026-06-01" });
const labs = implantLabs([crownImp, plainCrown, abut, fitted, otherP], [], "p1", today);
eq("الطلبات المفتوحة للزرعة فقط، الأقدم تسليمًا أولًا", labs.map((l) => l.order.id), [abut.id, crownImp.id]);
eq("التأخر 5 أيام للدعامة ولا تأخر للتاج", labs.map((l) => l.daysLate), [5, 0]);
eq("القطع المتأخرة", lateImplantLabs(labs).map((l) => l.order.id), [abut.id]);
const arrived = lab({ work: "دعامة زرع", status: "received" });
eq("وصلت القطعة بلا موعد ← تحتاج حجزًا", implantLabs([arrived], [], "p1", today)[0].needsBooking, true);
eq("وصلت وموعد قادم محجوز ← لا", implantLabs([arrived], [ap({ date: "2026-06-15", procedure: "زرع - تركيب دعامة", status: "scheduled" })], "p1", today)[0].needsBooking, false);

// ───── ج6: المتابعة السنوية
const tpl = RULE_TEMPLATES.find((t) => t.label === YEARLY_LABEL);
eq("قالب القاعدة الجاهزة: 365 يومًا للزرع", [tpl?.everyDays, tpl?.matchSource, tpl?.types], [365, "زرع|implant", ["implant"]]);
eq("بلا قاعدة", yearlyRuleOf(patient()), undefined);
const surgery = ap({ date: "2026-01-10", procedure: "زرع - جراحة", extra: { implant: { stage: "جراحة" } } });
const crownDone = ap({ date: "2026-05-01", procedure: "زرع - تركيب تاج" });
const autoVisit = ap({ date: "2026-07-01", procedure: "متابعة زرع — أسبوع", notes: "[auto:implant:2026-01-10]+7", status: "scheduled" });
eq("نقطة البداية: آخر زيارة زرع منتهية (لا المجدولة)", yearlyAnchor({ appts: [surgery, crownDone, autoVisit], sessions: [], patientId: "p1", today, surgeryDate: "2026-01-10" }), "2026-05-01");
eq("بلا زيارات: تاريخ الجراحة ثم اليوم", [yearlyAnchor({ appts: [], sessions: [], patientId: "p1", today, surgeryDate: "2026-01-10" }), yearlyAnchor({ appts: [], sessions: [], patientId: "p1", today })], ["2026-01-10", today]);
const sess: ClinicSession = { id: "s1", patientId: "p1", date: "2026-05-20", procedure: "زرع - متابعة" } as ClinicSession;
eq("الجلسة تُحسب أيضًا", yearlyAnchor({ appts: [surgery], sessions: [sess], patientId: "p1", today }), "2026-05-20");
const rule = newYearlyRule("r1", "2026-05-01");
eq("القاعدة الجديدة", [rule.label, rule.everyDays, rule.active, rule.anchor, rule.matchSource], [YEARLY_LABEL, 365, true, "2026-05-01", "زرع|implant"]);
eq("تُلتقط بالاسم عند المريض", yearlyRuleOf(patient({ followUps: [rule] }))?.id, "r1");
const d1 = yearlyDue(rule, { appts: [surgery, crownDone], sessions: [], patientId: "p1", today });
eq("الاستحقاق بعد سنة من آخر زيارة زرع", [d1.last, d1.due], ["2026-05-01", "2027-05-01"]);
const later = ap({ date: "2026-12-01", procedure: "زرع - متابعة" });
eq("زيارة زرع جديدة تُعيد العدّ", yearlyDue(rule, { appts: [crownDone, later], sessions: [], patientId: "p1", today: "2026-12-10" }).due, "2027-12-01");
eq("حساب الأيام المتبقية", yearlyDue(rule, { appts: [crownDone], sessions: [], patientId: "p1", today: "2027-04-21" }).daysLeft, 10);
eq("متأخرة تعطي سالبًا", yearlyDue(rule, { appts: [crownDone], sessions: [], patientId: "p1", today: "2027-05-11" }).daysLeft, -10);
const rows = dueFollowUps({ patients: [patient({ followUps: [rule] })], sessions: [], appointments: [crownDone], today: "2027-05-11", windowDays: 30 });
eq("تظهر في شاشة المتابعات الدورية عند الاستحقاق", rows.map((r) => r.rule.label), [YEARLY_LABEL]);

// ───── دليل الميزات
const g = GUIDE_ITEMS.find((i) => i.id === "implant-care");
ok("بند دليل الميزات implant-care برقم 19", !!g && g.since === 19 && g.group === "patients");
ok("بند الدليل بلا أسماء ملفات", !!g && !/\.(ts|tsx)\b|src\//.test(JSON.stringify(g)));

// ───── حراس الربط (الواجهة)
const panel = read("src/components/clinic/patient/PatientTypePanel.tsx");
ok("القسم يفتح لوحة التوقيع ويحفظ التوقيع والتاريخ", /SignaturePad/.test(panel) && /updateConsent\(signingId, \{ signature: sig, signed: true, date: today \}\)/.test(panel));
ok("القسم يرسل التعليمات بواتساب من رقم المريض (أو ولي الأمر للطفل)", /implantAftercareText/.test(panel) && /whatsappLink\(waPhone\(patient\)!/.test(panel));
ok("القسم يحجز مرحلة التركيب ويطلب قطعة من المخبر", /bookImplantPiece/.test(panel) && /\/clinic\/lab/.test(panel) && /implant: "1"/.test(panel));
ok("القسم يفعّل المتابعة السنوية ويلخّص التأخر", /newYearlyRule\(uid\(\)/.test(panel) && /قطعة زرع متأخرة عن المخبر/.test(panel));
for (const f of ["src/components/bento/screens/LabBento.tsx"]) {
  const t = read(f);
  ok(`${f}: يفتح النموذج مملوءًا ويعلّم forImplant`, /params\.work/.test(t) && /forImplant: forImplant \|\| undefined/.test(t) && /params\.implant === "1"/.test(t));
}
ok("الحقل forImplant اختياري في النوع", /forImplant\?: boolean/.test(read("src/types/extras.ts")));

console.log(fail ? `\n${fail} فشل` : "\nنجحت كل الاختبارات");
process.exit(fail ? 1 : 0);
