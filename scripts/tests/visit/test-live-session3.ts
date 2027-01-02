/**
 * «الجلسة الجارية» — الدفعة 3 (بطاقة العصب): npx --yes tsx scripts/tests/visit/test-live-session3.ts
 */
import { readFileSync } from "node:fs";
import { setToothCanals, suggestCanalsText } from "../../../src/lib/dental/endoCanals";
import { ENDO_MATERIALS, canalsChanged, cleanTooth, withEndoExtra } from "../../../src/lib/visit/liveEndo";
import { liveCardsFor, type LiveCtx } from "../../../src/lib/visit/liveSession";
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
const ctx = (o: Partial<LiveCtx> = {}): LiveCtx => ({ appt: appt(), canPhotos: true, canStock: true, hasSupplies: true, canPatients: true, ...o });
const keys = (c: LiveCtx) => liveCardsFor(c).map((d) => d.key);

// ───── ظهور البطاقة
const endoAppt = appt({ procedure: "حشو عصب", teeth: ["36"] });
ok("موعد عصب بصلاحية تعديل المريض: تظهر بطاقة العصب بعد الملاحظات", keys(ctx({ appt: endoAppt })).slice(0, 2).join() === "notes,endo");
ok("بلا صلاحية تعديل المريض: لا بطاقة عصب", !keys(ctx({ appt: endoAppt, canPatients: false })).includes("endo"));
ok("موعد حشوة عادي: لا بطاقة عصب", !keys(ctx()).includes("endo"));
ok("إعدادات عصب في الموعد (extra.endo) تُظهرها", keys(ctx({ appt: appt({ extra: { endo: { stage: "فتح وتنظيف" } } as Appointment["extra"] }) })).includes("endo"));

// ───── الحفظ التلقائي لا يمحو
const saved = [{ name: "MB", wl: "20.5", file: "K25" }];
ok("قائمة فارغة لا تُحفظ أبدًا (لا محو)", !canalsChanged([], saved) && !canalsChanged([{ name: "", wl: "" }], saved));
ok("نفس المحفوظ لا يُحفظ", !canalsChanged([{ name: "MB", wl: "20.5", file: "K25" }], saved));
ok("طول جديد يُحفظ", canalsChanged([{ name: "MB", wl: "21", file: "K25" }], saved));
ok("قناة جديدة لسنّ بلا قياسات تُحفظ", canalsChanged([{ name: "DB", wl: "19" }], undefined));
ok("الأرقام العربية تُوحَّد قبل المقارنة (٢٠٫٥ = 20.5)", !canalsChanged([{ name: "MB", wl: "٢٠٫٥", file: "K25" }], saved));
ok("صفّ اسمه فقط يُحفظ باسم القناة (كما نافذة الملف)", canalsChanged([{ name: "MB2" }], saved));

// ───── إعدادات الموعد
const e1 = withEndoExtra(undefined, { canals: "36: MB 20.5 مم", material: ENDO_MATERIALS[0] });
ok("يكتب القنوات والمادة", e1.endo?.canals === "36: MB 20.5 مم" && e1.endo?.material === ENDO_MATERIALS[0]);
const e2 = withEndoExtra({ ...e1, ortho: { wire: "NiTi" } } as Appointment["extra"], { material: null });
ok("null يمسح المادة ويُبقي القنوات وبقية الأنماط", e2.endo?.material === undefined && e2.endo?.canals === "36: MB 20.5 مم" && !!e2.ortho);
ok("مسح آخر حقل يزيل extra.endo كله", withEndoExtra({ endo: { material: "MTA" } } as Appointment["extra"], { material: "" }).endo === undefined);
ok("undefined لا يغيّر شيئًا", withEndoExtra(e1, { canals: undefined }).endo?.canals === "36: MB 20.5 مم");
const before = { endo: { stage: "حشو قنوات" } } as Appointment["extra"];
withEndoExtra(before, { canals: "x" });
ok("لا يعدّل الأصل", before?.endo?.canals === undefined);
ok("المرحلة (stage) تبقى عند تعديل القنوات", withEndoExtra(before, { canals: "x" }).endo?.stage === "حشو قنوات");

// ───── نص القنوات المقترح للموعد من القياسات المحفوظة
const map = setToothCanals(undefined, "36", [{ name: "MB", wl: "20.5", file: "K25" }, { name: "DB", wl: "19" }], "2026-12-20");
ok("نص الموعد يطابق ما تقترحه ApptTypeSettings", suggestCanalsText(map, ["36"]) === "36: MB 20.5 مم (K25)، DB 19 مم");

// ───── رقم السنّ
ok("رقم السن: عربي ← لاتيني وحرفان فقط", cleanTooth("٣٦") === "36" && cleanTooth("3a6x9") === "36");

// ───── ربط الواجهة
const sheet = read("src/components/clinic/live/LiveSessionSheet.tsx");
const card = read("src/components/clinic/live/LiveEndoCard.tsx");
const types = read("src/types/index.ts");
ok("حقل material في extra.endo", /material\?: string/.test(types));
ok("الورقة تعرض بطاقة العصب وتمرّر صلاحية المريض", /<LiveEndoCard/.test(sheet) && /can\("clinic_patients", true\)/.test(sheet));
ok("البطاقة تحفظ في ملف المريض وفي الموعد", /updatePatient\(patient\.id, \{ endoCanals: map \}\)/.test(card) && /withEndoExtra\(appt\.extra, \{ canals: text \}\)/.test(card));
ok("البطاقة تبدأ من آخر قياس محفوظ", /patient\.endoCanals\?\.\[t\]\?\.canals/.test(card));
ok("البطاقة تحفظ ما لم يُحفظ عند الإغلاق", /pending\.current\?\.\(\)/.test(card));
ok("البطاقة لا تستدعي حذفًا من الملف", !/delete|removeToothCanals/.test(card));

if (fails) {
  console.error(`\n${fails} فحصًا فشل`);
  process.exit(1);
}
console.log("\nكل الفحوص نجحت");
