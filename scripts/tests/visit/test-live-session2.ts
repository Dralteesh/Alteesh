/**
 * «الجلسة الجارية» — الدفعة 2 (الصور والمواد وتعاون الطفل): npx --yes tsx scripts/tests/visit/test-live-session2.ts
 */
import { readFileSync } from "node:fs";
import { LIVE_CARDS, isKidVisit, liveCardsFor, toggleSkipSupply, type LiveCtx } from "../../../src/lib/visit/liveSession";
import { COOP_LEVELS, setCoop } from "../../../src/lib/dental/pedoCare";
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
const ctx = (o: Partial<LiveCtx> = {}): LiveCtx => ({ appt: appt(), canPhotos: true, canStock: true, hasSupplies: true, ...o });
const keys = (c: LiveCtx) => liveCardsFor(c).map((d) => d.key);
const thisYear = new Date().getFullYear();

// ───── ظهور البطاقات
ok("بالغ بصلاحيات كاملة ومواد: ملاحظات + مواد + صور (بلا تعاون)", keys(ctx({ birthYear: thisYear - 30 })).join() === "notes,supplies,photos");
ok("طفل (أقل من 13): تظهر بطاقة التعاون قبل المواد", keys(ctx({ birthYear: thisYear - 8 })).join() === "notes,coop,supplies,photos");
ok("بلا صلاحية الفحوص: لا بطاقة صور", !keys(ctx({ canPhotos: false })).includes("photos"));
ok("بلا صلاحية المخزون: لا بطاقة مواد", !keys(ctx({ canStock: false })).includes("supplies"));
ok("إجراء بلا مواد مسجّلة: لا بطاقة مواد", !keys(ctx({ hasSupplies: false })).includes("supplies"));
ok("الملاحظات تظهر دائمًا حتى بلا أي صلاحية", keys(ctx({ canPhotos: false, canStock: false, hasSupplies: false })).join() === "notes");
ok("مفاتيح السجل فريدة", new Set(LIVE_CARDS.map((c) => c.key)).size === LIVE_CARDS.length);

// ───── الطفل
ok("زيارة فلورايد لبالغ بلا عمر معروف ليست طفلًا", !isKidVisit(appt({ procedure: "حشوة" }), undefined));
ok("إعدادات أطفال في الموعد تجعلها زيارة طفل", isKidVisit(appt({ extra: { pedo: { work: "فلورايد" } } as Appointment["extra"] }), undefined));
ok("طفل بعمر 8 ← زيارة طفل", isKidVisit(appt(), thisYear - 8));

// ───── المواد المستثناة
ok("تبديل: إضافة ثم إزالة", toggleSkipSupply(undefined, "m1").join() === "m1" && toggleSkipSupply(["m1"], "m1").length === 0);
ok("تبديل لا يمس بقية المواد", toggleSkipSupply(["m1", "m2"], "m1").join() === "m2" && toggleSkipSupply(["m1"], "m2").join() === "m1,m2");
const before = ["m1"];
toggleSkipSupply(before, "m2");
ok("التبديل لا يعدّل القائمة الأصلية", before.join() === "m1");

// ───── التعاون يحفظ بصيغة ورقة الإنهاء نفسها
const e1 = setCoop(undefined, 3);
ok("اختيار التعاون يُكتب في extra.pedo.coop", e1.pedo?.coop === 3);
ok("إعادة الضغط على نفس المستوى تمسحه", setCoop(e1, undefined).pedo === undefined);
ok("مستويات التعاون أربعة", COOP_LEVELS.length === 4);

// ───── ربط الواجهة
const sheet = read("src/components/clinic/live/LiveSessionSheet.tsx");
const visit = read("src/components/clinic/visit/VisitSheet.tsx");
const photos = read("src/components/clinic/live/LivePhotosCard.tsx");
const supplies = read("src/components/clinic/live/LiveSuppliesCard.tsx");
const coop = read("src/components/clinic/live/LiveCoopCard.tsx");
const types = read("src/types/index.ts");
ok("الحقل liveSkipSupply في نوع الموعد", /liveSkipSupply\?: string\[\];/.test(types));
ok("الورقة تعرض البطاقات الثلاث", /<LiveCoopCard/.test(sheet) && /<LiveSuppliesCard/.test(sheet) && /<LivePhotosCard/.test(sheet));
ok("الورقة تمرّر الصلاحيات (فحوص + مخزون)", /can\("clinic_dental_exams", true\)/.test(sheet) && /can\("clinic_inventory", true\)/.test(sheet));
ok("hook المواد قبل الخروج المبكر (قاعدة الـhooks)", sheet.indexOf("const supplyLines = useMemo") < sheet.indexOf("if (!appt) return"));
ok("الصورة تُربط بالموعد ونمطه", /apptId: appt\.id/.test(photos) && /visitTypes\(appt, birthYear\)\[0\]/.test(photos));
ok("المواد تُحفظ في الموعد ولا تخصم من المخزون هنا", /liveSkipSupply:/.test(supplies) && !/moveStock/.test(supplies));
ok("التعاون يُحفظ فورًا بـ setCoop", /updateAppointment/.test(coop) && /setCoop\(appt\.extra/.test(coop));
ok("ورقة الإنهاء تملأ المواد المستثناة والتعاون", /new Set\(appt\?\.liveSkipSupply \?\? \[\]\)/.test(visit) && /setCoopLevel\(appt\?\.extra\?\.pedo\?\.coop\)/.test(visit));
ok("خصم المخزون ما زال في ورقة الإنهاء وحدها", /moveStock/.test(visit));

if (fails) {
  console.error(`\n${fails} فحصًا فشل`);
  process.exit(1);
}
console.log("\nكل الفحوص نجحت");
