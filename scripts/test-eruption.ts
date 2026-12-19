/**
 * دفعة pedo-eruption (البند 13): د7 تتبّع بزوغ الأسنان وتفريغ مخطط اللبنية عند سقوط السنّ.
 * تشغيل: npx --yes tsx scripts/test-eruption.ts
 */
import { readFileSync } from "node:fs";
import { DELAY_MONTHS, eruptRange, eruptionStatus, isPermanentCode, isPrimaryCode, isShed, markErupted, markShed, predecessorOf, shedRange, showEruption, successorOf, undoErupted, undoShed } from "../src/lib/eruption";
import { GUIDE_ITEMS } from "../src/lib/featureGuide";
import type { Patient } from "../src/types";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");
type P = Pick<Patient, "teeth" | "eruption" | "birthYear">;
const pat = (o: Partial<P> = {}): P => ({ teeth: {}, ...o });

// ───── الأكواد والخلَف
eq("لبني/دائم", [isPrimaryCode("51"), isPrimaryCode("55"), isPrimaryCode("56"), isPrimaryCode("11"), isPermanentCode("18"), isPermanentCode("51"), isPermanentCode("19")], [true, true, false, false, true, false, false]);
eq("الخلَف: 51→11 و54→14 و85→45 و61→21", ["51", "54", "85", "61"].map(successorOf), ["11", "14", "45", "21"]);
eq("الخلَف لدائم غير لبني", successorOf("11"), undefined);
eq("السابق: 14→54 و31→71 والأرحاء بلا سابق", [predecessorOf("14"), predecessorOf("31"), predecessorOf("16"), predecessorOf("48")], ["54", "71", undefined, undefined]);
eq("أعمار السقوط (متوسطات)", [shedRange("51"), shedRange("53"), shedRange("74"), shedRange("11")], [[6, 7], [9, 12], [9, 11], undefined]);
eq("أعمار البزوغ: علوي/سفلي", [eruptRange("11"), eruptRange("31"), eruptRange("13"), eruptRange("33"), eruptRange("16"), eruptRange("51")], [[7, 8], [6, 7], [11, 12], [9, 10], [6, 7], undefined]);

// ───── سقوط سنّ لبني
const s1 = markShed(pat({ teeth: { "51": "filling", "52": "caries" } }), "51", "2026-12-01")!;
eq("السقوط يفرّغ السنّ ويحفظ حالته السابقة", [s1.teeth["51"], s1.eruption!["51"]], ["missing", { kind: "shed", on: "2026-12-01", prev: "filling" }]);
eq("لا يمسّ بقية الأسنان", s1.teeth["52"], "caries");
eq("سقوط سنّ سليم: بلا حالة سابقة", markShed(pat(), "52", "2026-12-01")!.eruption!["52"], { kind: "shed", on: "2026-12-01" });
eq("سنّ مسجَّل «مفقودًا» أصلًا: لا نحفظه سابقًا (التراجع يجعله سليمًا لا مفقودًا خطأً)", markShed(pat({ teeth: { "53": "missing" } }), "53", "2026-12-01")!.eruption!["53"], { kind: "shed", on: "2026-12-01" });
eq("سقوط دائم مرفوض", markShed(pat(), "11", "2026-12-01"), null);
eq("سقوط مكرَّر لا يغيّر شيئًا (لا يضيّع الحالة السابقة)", markShed({ teeth: s1.teeth, eruption: s1.eruption }, "51", "2026-12-09"), null);
const back = undoShed({ teeth: s1.teeth, eruption: s1.eruption }, "51")!;
eq("التراجع يعيد حالته السابقة ويمحو السجل", [back.teeth["51"], back.eruption!["51"], Object.keys(back.teeth).sort()], ["filling", undefined, ["51", "52"]]);
const back2 = undoShed(markShed(pat(), "52", "2026-12-01")!, "52")!;
eq("التراجع لسنّ كان سليمًا يحذف الحالة", [back2.teeth["52"], Object.keys(back2.teeth).length], [undefined, 0]);
eq("تراجع بلا سجل", undoShed(pat(), "51"), null);
ok("التسجيل لا يعدّل الكائن الأصلي (تغيّر ثابت)", (() => { const p = pat({ teeth: { "51": "caries" } }); markShed(p, "51", "2026-12-01"); return p.teeth["51"] === "caries" && !p.eruption; })());
ok("isShed", isShed({ eruption: s1.eruption }, "51") && !isShed({ eruption: s1.eruption }, "52") && !isShed({}, "51"));

// ───── بزوغ دائم
const e1 = markErupted(pat({ teeth: { "11": "filling" } }), "11", "2026-12-02")!;
eq("البزوغ يسجَّل ولا يمسّ حالة السنّ", [e1.eruption!["11"], e1.teeth["11"]], [{ kind: "erupted", on: "2026-12-02" }, "filling"]);
eq("بزوغ لبني مرفوض", markErupted(pat(), "51", "2026-12-02"), null);
eq("بزوغ مكرَّر", markErupted({ teeth: {}, eruption: e1.eruption }, "11", "2026-12-09"), null);
eq("تراجع البزوغ", undoErupted({ teeth: {}, eruption: e1.eruption }, "11")!.eruption, {});
eq("تراجع بلا سجل", undoErupted(pat(), "11"), null);

// ───── الحالة والتنبيهات
const rec = { "51": { kind: "shed" as const, on: "2026-01-10" }, "52": { kind: "shed" as const, on: "2026-10-01" }, "61": { kind: "shed" as const, on: "2026-02-01" }, "11": { kind: "erupted" as const, on: "2026-07-01" } };
const st = eruptionStatus({ teeth: {}, eruption: rec, birthYear: 2019 }, "2026-12-19");
eq("الساقطة مرتّبة بأشهرها وبزوغ بديلها", st.shed.map((s) => [s.code, s.successor, s.successorErupted, s.months]), [["51", "11", true, 11], ["52", "12", false, 2], ["61", "21", false, 10]]);
eq("المتأخرة: لم يبزغ بديلها بعد 6 أشهر", st.delayed.map((d) => d.code), ["61"]);
eq("البازغة", st.erupted, [{ code: "11", on: "2026-07-01" }]);
eq("العتبة معلنة", DELAY_MONTHS, 6);
eq("العمر التقريبي", st.age, 7);
ok("سقط ولم يبزغ بديله لكن دون 6 أشهر: ليس متأخرًا", !st.delayed.some((d) => d.code === "52"));
// قوائم العمر: طفل عمره 7: القاطعان المركزي والجانبي اللبنيان نافذة سقوطهما، وما سجّلنا سقوطه يُستبعد
eq("قد تسقط الآن بحسب العمر (7)", st.sheddingNow, ["62", "71", "72", "81", "82"]);
eq("قد تبزغ الآن بحسب العمر (7): ما بزغ مسجّلًا (11) يُستبعد", st.eruptingNow, ["16", "21", "26", "31", "32", "36", "41", "42", "46"]);
const kid14 = eruptionStatus({ teeth: {}, eruption: {}, birthYear: 2012 }, "2026-12-19");
eq("عمر 14 فأكثر: لا قوائم عمرية", [kid14.sheddingNow, kid14.eruptingNow], [[], []]);
const noBirth = eruptionStatus({ teeth: {}, eruption: rec }, "2026-12-19");
eq("بلا سنة ميلاد: لا قوائم عمرية لكن المسجّل يبقى", [noBirth.age, noBirth.sheddingNow, noBirth.eruptingNow, noBirth.shed.length], [undefined, [], [], 3]);
eq("سنّ لبني مفقود/مقلوع أصلًا لا يُقترح سقوطه", eruptionStatus({ teeth: { "62": "missing", "71": "extraction" }, birthYear: 2019 }, "2026-12-19").sheddingNow, ["51", "52", "61", "72", "81", "82"]);
eq("لا سجلات", eruptionStatus({ teeth: {} }, "2026-12-19"), { age: undefined, shed: [], erupted: [], delayed: [], sheddingNow: [], eruptingNow: [] });

// ───── متى تظهر البطاقة
eq("تظهر للبني/المختلط", [showEruption({}, "primary"), showEruption({}, "mixed"), showEruption({}, "permanent")], [true, true, false]);
eq("وتظهر لدائم إن سُجّل فيه شيء", [showEruption({ eruption: {} }, "permanent"), showEruption({ eruption: rec }, "permanent")], [false, true]);

// ───── التركيب (حراس نصية)
const types = read("src/types/index.ts");
ok("النوع: حقل اختياري واحد", types.includes("eruption?: Record<string, ToothEruption>") && types.includes('kind: "shed" | "erupted"'));
const panel = read("src/components/clinic/ToothPanel.tsx");
ok("لوحة السن: أزرار التسجيل تختفي في القراءة فقط", panel.includes("onEruption && !readOnly") && panel.includes("سقط هذا السنّ") && panel.includes("بزغ هذا السنّ"));
const teeth = read("src/components/clinic/patient/TeethSection.tsx");
ok("قسم الأسنان: يربط التسجيل بالمتجر ويعرض البطاقة", teeth.includes("onEruption={(action)") && teeth.includes("updatePatient(patient.id, patch)") && teeth.includes("<EruptionCard"));
ok("الساقطة تُستبعد من ملخص الحالات والأسنان المتأثرة", teeth.split("!isShed(patient, k)").length === 3 && read("src/components/clinic/AffectedTeethTable.tsx").includes("isShed(p, code) ? undefined"));
ok("بطاقة البزوغ: الشكلان وتنبيه التأخر", read("src/components/clinic/EruptionCard.tsx").includes("useClinicBento") && read("src/components/clinic/EruptionCard.tsx").includes("DELAY_MONTHS"));
ok("لا AsyncStorage في الأسنان", !read("src/components/clinic/EruptionCard.tsx").includes("AsyncStorage"));
ok("سجل تعارض المزامنة يعرف الحقل", read("src/lib/syncConflictLog.ts").includes('eruption: "بزوغ الأسنان"'));
const g = GUIDE_ITEMS.find((i) => i.id === "pedo-eruption");
ok("بند دليل الميزات", !!g && g.since === 24 && g.steps.length >= 3 && !/\.tsx?\b/.test(g.what + g.steps.join("")));
ok("الاختبار مسجّل في npm test", read("package.json").includes("test-eruption.ts"));

console.log(fail ? `\nفشل ${fail}` : "\nكل الفحوص نجحت");
process.exit(fail ? 1 : 0);
