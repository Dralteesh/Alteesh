/** «جهّز قبل الموعد» (أ6 وأ7) وبحث النوع+اليوم (أ8) وألوان الأنواع (أ9): npx --yes tsx --tsconfig <paths> scripts/tests/schedule/test-day-prep.ts */
import { consentState, dayPrep, isFittingVisit, kitText, labState, missingShort, needsXray, visitTypes, xrayPatientIds, type PrepInput } from "../../../src/lib/schedule/dayPrep";
import { appointmentsByType, parseTypeQuery, typeQueryTitle } from "../../../src/lib/patients/typeQuery";
import { procedureHex, typeHex } from "../../../src/lib/patients/typeColor";
import { PATIENT_TYPES } from "../../../src/lib/patients/patientType";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const T = "2026-12-19";
const appt = (o: any = {}) => ({ id: "a" + Math.random(), patientId: "p", date: T, startTime: "10:00", durationMin: 30, procedure: "كشف", status: "scheduled", createdAt: 0, ...o });
const lab = (o: any = {}) => ({ id: "l1", patientId: "p", work: "تاج زركون", sentOn: "2026-12-01", status: "sent", paid: false, createdAt: 0, ...o });
const consent = (o: any = {}) => ({ id: "c1", patientId: "p", templateId: "implant", title: "زرع", body: "", date: T, signed: true, createdAt: 0, ...o });
const base = (o: Partial<PrepInput> = {}): PrepInput => ({ appt: appt() as any, patient: { birthYear: 1990 }, labOrders: [], consents: [], hasXray: false, photosInUse: true, consentsInUse: true, today: T, nowYear: 2026, ...o });
const prep = (o: Partial<PrepInput> = {}) => dayPrep(base(o));

// ── أنواع الزيارة
eq("إجراء عادي بلا نوع", visitTypes({ procedure: "حشوة" }, { birthYear: 1990 }, 2026), []);
eq("تقويم من اسم الإجراء", visitTypes({ procedure: "تقويم - تفعيل" }, undefined, 2026), ["ortho"]);
eq("نوع من حقل الموعد حتى لو الاسم عام", visitTypes({ procedure: "مراجعة", extra: { implant: { stage: "طبعة" } } }, undefined, 2026), ["implant"]);
eq("حقل نوع فارغ لا يُحسب", visitTypes({ procedure: "مراجعة", extra: { ortho: {} } }, undefined, 2026), []);
eq("طفل (أقل من 13) يُضاف أطفال", visitTypes({ procedure: "حشوة" }, { birthYear: 2018 }, 2026), ["pedo"]);
eq("طفل + عصب: النوعان بترتيب ثابت", visitTypes({ procedure: "معالجة لبية" }, { birthYear: 2018 }, 2026), ["pedo", "endo"]);

// ── أ6: العدّة وسطر الاستعداد
eq("عدّة التقويم بتفاصيل الموعد", kitText(["ortho"], { extra: { ortho: { wire: "016", elastics: "3/16" } } }), "عدّة تقويم (سلك 016، مطاط 3/16)");
eq("لا عدّة بلا نوع", kitText([], {}), null);
eq("عدّتان كحد أقصى", kitText(["ortho", "crowns", "endo"], {}), "عدّة تقويم + عدّة تيجان");
eq("موعد عادي بلا سطر ولا نواقص", { l: prep().line, m: prep().missing }, { l: null, m: [] });
eq("سطر زرع: عدّة + موافقة موقّعة", prep({ appt: appt({ procedure: "زرع", extra: { implant: { system: "Straumann", size: "4.1x10" } } }) as any, consents: [consent()] as any, hasXray: true }).line, "عدّة زرع (Straumann 4.1x10) • الموافقة: موقّعة ✓");
eq("موافقة غير موقّعة تظهر في السطر وفي النواقص", (() => { const r = prep({ appt: appt({ procedure: "زرع" }) as any, consents: [consent({ signed: false })] as any, hasXray: true }); return [r.line, r.missing.map((m) => m.kind)]; })(), ["عدّة زرع • الموافقة: غير موقّعة", ["consent"]]);
eq("موافقة مريض آخر لا تكفي", prep({ appt: appt({ procedure: "زرع" }) as any, consents: [consent({ patientId: "q" })] as any, hasXray: true }).missing.map((m) => m.kind), ["consent"]);
eq("قلع يحتاج موافقة قلع وأشعة", prep({ appt: appt({ procedure: "قلع ضرس" }) as any, consents: [consent({ templateId: "extraction" })] as any }).missing.map((m) => m.kind), ["xray"]);
eq("عيادة لا تستعمل الموافقات: لا تنبيه موافقة", prep({ appt: appt({ procedure: "تقويم" }) as any, consentsInUse: false }).missing.map((m) => m.kind), []);
eq("جهاز بلا صور: لا نحكم بغياب الأشعة", prep({ appt: appt({ procedure: "زرع" }) as any, photosInUse: false, consents: [consent()] as any }).missing.map((m) => m.kind), []);
eq("أشعة موجودة: لا نقص", prep({ appt: appt({ procedure: "زرع" }) as any, consents: [consent()] as any, hasXray: true }).missing, []);
eq("تقويم لا يحتاج أشعة", needsXray(["ortho"], "تقويم"), false);
eq("عصب يحتاج أشعة", needsXray(["endo"], "معالجة لبية"), true);

// ── المخبر
eq("تاج: عمل وصل", labState(["crowns"], { patientId: "p" }, [lab({ status: "received" })] as any, T)?.kind, "received");
eq("تاج: عمل أُرسل ولم يتأخر", labState(["crowns"], { patientId: "p" }, [lab({ dueOn: "2026-12-25" })] as any, T)?.kind, "pending");
eq("تاج: عمل متأخر بعدد الأيام", labState(["crowns"], { patientId: "p" }, [lab({ dueOn: "2026-12-14" })] as any, T), { kind: "late", work: "تاج زركون", daysLate: 5 });
eq("عمل مركّب لا يُحسب", labState(["crowns"], { patientId: "p" }, [lab({ status: "fitted" })] as any, T), null);
eq("مخبر مريض آخر لا يُحسب", labState(["crowns"], { patientId: "p" }, [lab({ patientId: "q" })] as any, T), null);
eq("نوع غير تيجان/زرع بلا ربط: لا مخبر", labState(["ortho"], { patientId: "p" }, [lab()] as any, T), null);
eq("موعد مربوط بطلب مخبر بعينه", labState([], { patientId: "p", extra: { crowns: { labOrderId: "l2" } } }, [lab(), lab({ id: "l2", work: "جسر", status: "received" })] as any, T)?.work, "جسر");
eq("زيارة تركيب", isFittingVisit({ procedure: "تاج - تركيب" }), true);
eq("زيارة طبعة ليست تركيبًا", isFittingVisit({ procedure: "تاج - طبعة" }), false);
eq("تركيب والقطعة لم تصل ← نقص مخبر", prep({ appt: appt({ procedure: "تاج - تركيب" }) as any, labOrders: [lab()] as any }).missing.map((m) => m.kind), ["lab"]);
eq("تركيب والقطعة وصلت ← لا نقص", prep({ appt: appt({ procedure: "تاج - تركيب" }) as any, labOrders: [lab({ status: "received" })] as any }).missing, []);
eq("طبعة والقطعة لم تصل ← سطر فقط بلا نقص", (() => { const r = prep({ appt: appt({ procedure: "تاج - طبعة" }) as any, labOrders: [lab()] as any }); return [r.line, r.missing.length]; })(), ["عدّة تيجان • المخبر: لم يصل بعد", 0]);

// ── أ7: الدفعة المستحقة
eq("دفعة مستحقة", prep({ balance: 150 }).missing, [{ kind: "balance", label: "دفعة مستحقة", amount: 150 }]);
eq("رصيد صفر ← لا نقص", prep({ balance: 0 }).missing, []);
eq("بلا صلاحية مال (undefined) ← لا نقص", prep({ balance: undefined }).missing, []);

// ── حالة الموعد
eq("موعد منتهٍ بلا سطر ولا نواقص لكن بنوعه", (() => { const r = prep({ appt: appt({ procedure: "زرع", status: "done" }) as any, balance: 50 }); return [r.types, r.line, r.missing.length]; })(), [["implant"], null, 0]);
eq("موعد ملغى لا يُجهَّز", prep({ appt: appt({ procedure: "زرع", status: "cancelled" }) as any, balance: 50 }).missing.length, 0);
eq("وصل (arrived) يُجهَّز", prep({ appt: appt({ status: "arrived" }) as any, balance: 50 }).missing.length, 1);
eq("نص مختصر للنواقص", missingShort(prep({ appt: appt({ procedure: "زرع" }) as any, consents: [], balance: 10 }).missing), "ناقص: موافقة، أشعة، دفعة");
eq("نص مختصر فارغ بلا نواقص", missingShort([]), "");
eq("مجموعة أشعة المرضى", [...xrayPatientIds([{ patientId: "p", kind: "xray" }, { patientId: "q", kind: "before" }])], ["p"]);
eq("consentState بلا مطلوب", consentState([], "حشوة", "p", []).needed, []);

// ── أ8: بحث النوع + اليوم
const q = (s: string) => parseTypeQuery(s, T);
eq("تقويم غدًا", q("تقويم غدا"), { types: ["ortho"], date: "2026-12-20", dateLabel: "غدًا", rest: "" });
eq("«بكرة» و«التقويم» بأل", q("التقويم بكرة")?.date, "2026-12-20");
eq("بعد غد", q("زرع بعد غد"), { types: ["implant"], date: "2026-12-21", dateLabel: "بعد غد", rest: "" });
eq("أطفال اليوم", q("أطفال اليوم"), { types: ["pedo"], date: T, dateLabel: "اليوم", rest: "" });
eq("اسم + نوع", q("أحمد تقويم"), { types: ["ortho"], rest: "احمد" });
eq("بلا نوع ← null (بحث عادي)", q("أحمد غدا"), null);
eq("كلمة نوع داخل اسم أطول لا تُلتقط", q("تقويمي"), null);
eq("نوعان", q("تقويم تيجان اليوم")?.types, ["ortho", "crowns"]);
eq("عنوان القسم", typeQueryTitle(q("تقويم غدا")!), "مواعيد تقويم • غدًا");
eq("عنوان بلا يوم", typeQueryTitle(q("زرع")!), "مواعيد زرع");

const pats = new Map<string, any>([
  ["p", { name: "أحمد علي", birthYear: 1990 }],
  ["q", { name: "سارة", birthYear: 2019 }],
  ["r", { name: "خالد", birthYear: 1985 }],
]);
const A = [
  appt({ id: "1", patientId: "p", date: "2026-12-20", startTime: "11:00", procedure: "تقويم - تفعيل" }),
  appt({ id: "2", patientId: "r", date: "2026-12-20", startTime: "09:00", procedure: "تقويم - مراجعة" }),
  appt({ id: "3", patientId: "q", date: "2026-12-20", startTime: "10:00", procedure: "حشوة" }),
  appt({ id: "4", patientId: "p", date: "2026-12-20", startTime: "12:00", procedure: "تقويم", status: "cancelled" }),
  appt({ id: "5", patientId: "p", date: "2026-12-28", startTime: "10:00", procedure: "تقويم - تفعيل" }),
  appt({ id: "6", patientId: "p", date: "2026-12-01", startTime: "10:00", procedure: "تقويم - تفعيل" }),
];
const ids = (s: string) => appointmentsByType(q(s)!, A as any, pats, T, 2026).map((a) => a.id);
eq("تقويم غدًا: مرتّبة بالوقت وبلا الملغى", ids("تقويم غدا"), ["2", "1"]);
eq("أطفال غدًا: الطفلة بالعمر", ids("أطفال غدا"), ["3"]);
eq("تقويم بلا يوم: من اليوم فصاعدًا بلا الماضي", ids("تقويم"), ["2", "1", "5"]);
eq("اسم + نوع", ids("أحمد تقويم"), ["1", "5"]);
eq("اسم لا يطابق", ids("زياد تقويم"), []);

// ── أ9: الألوان اختيارية
eq("مطفأة: لا لون", typeHex("ortho", false), undefined);
eq("مفعّلة: لون النوع من المصدر الوحيد", typeHex("ortho", true), PATIENT_TYPES.ortho.hex);
eq("بلا نوع: لا لون", typeHex(undefined, true), undefined);
eq("لون آخر إجراء", procedureHex("زرع - جراحة", true), PATIENT_TYPES.implant.hex);
eq("لون آخر إجراء مطفأ", procedureHex("زرع - جراحة", false), undefined);
eq("إجراء عام بلا لون", procedureHex("حشوة", true), undefined);

if (failed) {
  console.log(`\n${failed} فشل`);
  process.exit(1);
}
console.log("\nكلها نجحت");
