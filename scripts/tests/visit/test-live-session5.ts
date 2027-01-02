/**
 * «الجلسة الجارية» — الدفعة 5 (الزرع والتقويم + القالب من آخر جلسة): npx --yes tsx scripts/tests/visit/test-live-session5.ts
 */
import { readFileSync } from "node:fs";
import { TORQUES, fillFromLast, fillPatch, nextWireAfter, withExtra } from "../../../src/lib/visit/liveExtra";
import { liveCardsFor, type LiveCtx } from "../../../src/lib/visit/liveSession";
import { remembered } from "../../../src/lib/patients/typeVisit";
import type { Appointment } from "../../../src/types";

let fails = 0;
const ok = (name: string, cond: boolean) => {
  if (cond) console.log("✓", name);
  else {
    console.error("✗", name);
    fails++;
  }
};
const read = (p: string) => readFileSync(p, "utf8");
const appt = (o: Partial<Appointment> = {}) => ({ id: "x", patientId: "a", procedure: "حشوة", ...o }) as unknown as Appointment;
const ctx = (o: Partial<LiveCtx> = {}): LiveCtx => ({ appt: appt(), canPhotos: true, canStock: true, hasSupplies: true, canPatients: true, canLab: true, ...o });
const keys = (c: LiveCtx) => liveCardsFor(c).map((d) => d.key);

// ───── ظهور البطاقتين
ok("موعد زرع: بطاقة الزرع", keys(ctx({ appt: appt({ procedure: "زرع - جراحة", teeth: ["36"] }) })).includes("implant"));
ok("موعد تقويم: بطاقة التقويم", keys(ctx({ appt: appt({ procedure: "تقويم - تفعيل" }) })).includes("ortho"));
ok("حشوة عادية: لا زرع ولا تقويم", !keys(ctx()).includes("implant") && !keys(ctx()).includes("ortho"));
ok("إعدادات الزرع في الموعد تُظهرها ولو لم يُذكر في الاسم", keys(ctx({ appt: appt({ extra: { implant: { stage: "طبعة" } } }) })).includes("implant"));
ok("زرع وتاج معًا: بطاقتان بترتيب ثابت", keys(ctx({ appt: appt({ procedure: "زرع تاج" }) })).filter((k) => k === "crowns" || k === "implant").join() === "crowns,implant");
ok("الترتيب: ملاحظات ← عصب ← تعويضات ← زرع ← تقويم", (() => {
  const k = keys(ctx({ appt: appt({ extra: { endo: {}, crowns: {}, implant: {}, ortho: {} } }) }));
  return k.slice(0, 5).join() === "notes,endo,crowns,implant,ortho";
})());

// ───── العزم والـLot
const e1 = withExtra(undefined, "implant", { stage: "جراحة", system: "Straumann", size: "4.1×10", torque: TORQUES[3], lot: "L123" });
ok("يحفظ النظام والقياس والعزم والLot", e1.implant?.torque === "35 Ncm" && e1.implant?.lot === "L123" && e1.implant?.size === "4.1×10");
ok("مسح العزم يُبقي بقية الزرع", withExtra(e1, "implant", { torque: null }).implant?.torque === undefined && withExtra(e1, "implant", { torque: null }).implant?.system === "Straumann");
ok("العزوم الشائعة 6 ومنسّقة", TORQUES.length === 6 && TORQUES[0] === "20 Ncm");
const e2 = withExtra({ ortho: { wire: ".014 NiTi", nextWeeks: 6 } }, "ortho", { elastics: "صنف II", nextWeeks: 4 });
ok("التقويم: الرقم يُحفظ رقمًا ويُحدَّث", e2.ortho?.nextWeeks === 4 && e2.ortho?.elastics === "صنف II" && e2.ortho?.wire === ".014 NiTi");
ok("مسح الفترة يمسح الحقل فقط", withExtra(e2, "ortho", { nextWeeks: null }).ortho?.nextWeeks === undefined && withExtra(e2, "ortho", { nextWeeks: null }).ortho?.wire === ".014 NiTi");
ok("الكتابة في الزرع لا تمسّ العصب ولا التعويضات", (() => {
  const x = withExtra({ endo: { canals: "36: MB" }, crowns: { shade: "A2" } }, "implant", { system: "S" });
  return x.endo?.canals === "36: MB" && x.crowns?.shade === "A2";
})());

// ───── القالب من آخر جلسة
const done = (o: Partial<Appointment>) => appt({ status: "done", date: "2026-11-01", startTime: "10:00", ...o });
const hist = [
  done({ id: "h1", extra: { ortho: { wire: ".014 NiTi", elastics: "صنف II يمين", nextWeeks: 5 } } }),
  done({ id: "h2", date: "2026-11-20", extra: { implant: { system: "Straumann", size: "4.1×10" } } }),
];
const memO = remembered(hist, "ortho", "a");
const memI = remembered(hist, "implant", "a");
const filledO = fillFromLast("ortho", {}, memO);
ok("تقويم: يقترح السلك والمطاطات والفترة الفارغة", filledO.map((i) => i.key).join() === "wire,elastics,nextWeeks");
ok("الحزمة قيَم صحيحة", JSON.stringify(fillPatch(filledO)) === JSON.stringify({ wire: ".014 NiTi", elastics: "صنف II يمين", nextWeeks: 5 }));
ok("لا يمسّ حقلًا مكتوبًا", fillFromLast("ortho", { wire: ".016 NiTi" }, memO).every((i) => i.key !== "wire"));
ok("كل الحقول مكتوبة ← قائمة فارغة", fillFromLast("ortho", { wire: "a", elastics: "b", nextWeeks: 4 }, memO).length === 0);
ok("نص فراغات فقط يُعدّ فارغًا", fillFromLast("ortho", { wire: "   " }, memO).some((i) => i.key === "wire"));
ok("زرع: النظام والقياس (مرحلة غير محدَّدة)", fillFromLast("implant", {}, memI).map((i) => i.key).join() === "system,size");
ok("زرع: القياس لا يُملأ في غير الجراحة", fillFromLast("implant", { stage: "طبعة" }, memI).map((i) => i.key).join() === "system");
ok("زرع جراحة: القياس يُملأ", fillFromLast("implant", { stage: "جراحة" }, memI).some((i) => i.key === "size"));
ok("لا تاريخ ← لا شيء", fillFromLast("implant", {}, remembered([], "implant", "a")).length === 0);

// استثناء موعد اليوم نفسه من الذاكرة (يحجب ما قبله لو بقي)
const today = appt({ id: "t", status: "arrived", date: "2026-12-20", startTime: "09:00", extra: { ortho: { work: "تفعيل" } } });
ok("موعد اليوم (وصل) يحجب الذاكرة إن لم يُستثنَ", remembered([...hist, today], "ortho", "a").wire === undefined);
ok("واستثناؤه يُبقي آخر سلك", remembered([...hist, today].filter((a) => a.id !== "t"), "ortho", "a").wire === ".014 NiTi");

// ───── السلك التالي
ok("بعد .014 يقترح .016", nextWireAfter(".014 NiTi", undefined) === ".016 NiTi");
ok("لا يقترح السلك الحالي نفسه", nextWireAfter(".014 NiTi", ".016 NiTi") === undefined);
ok("آخر سلك في التسلسل ← لا اقتراح", nextWireAfter(".019×.025 SS", undefined) === undefined);
ok("لا سلك سابق ← لا اقتراح", nextWireAfter(undefined, undefined) === undefined);

// ───── ربط الواجهة والدليل
const sheet = read("src/components/clinic/live/LiveSessionSheet.tsx");
ok("الورقة تعرض البطاقتين وتجمع دوال الحفظ قبل الإغلاق والإنهاء", sheet.includes("LiveImplantCard") && sheet.includes("LiveOrthoCard") && sheet.includes("flushers.current.forEach"));
const hook = read("src/components/clinic/live/useExtraDraft.ts");
ok("الحفظ يقرأ extra الحالي من المخزن (لا يطمس بطاقات أخرى)", hook.includes("useClinic.getState().appointments") && hook.includes("withExtra(cur.extra"));
ok("الشرائح تحفظ فورًا والكتابة بتأخير", hook.includes("AUTOSAVE_MS = 700") && read("src/components/clinic/live/LiveOrthoCard.tsx").includes("}, true)"));
ok("القالب يستثني موعد اليوم", read("src/components/clinic/live/LiveOrthoCard.tsx").includes("a.id !== appt.id") && read("src/components/clinic/live/LiveImplantCard.tsx").includes("a.id !== appt.id"));
ok("نوع extra.implant يحوي العزم", read("src/types/index.ts").includes("torque?: string"));
ok("بند دليل الميزات live-session-implant-ortho", read("src/lib/guide/featureGuide.ts").includes('id: "live-session-implant-ortho"'));
ok("اختبار الدفعة 5 ضمن npm test", read("package.json").includes("test-live-session5.ts"));

if (fails) {
  console.error(`\n${fails} فشل`);
  process.exit(1);
}
console.log("\nكل فحوصات الدفعة 5 نجحت");
