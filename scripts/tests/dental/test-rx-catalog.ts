/** كتالوج الوصفات الجاهزة وفحص التداخلات والبدائل: npx --yes tsx scripts/tests/dental/test-rx-catalog.ts */
import { CATALOG, RX_SETS, ageFromBirthYear, byId, regimenFor } from "../../../src/lib/rx/rxCatalog";
import { alternativesFor, buildSet, checkDrug, detectMeds, hasAvoid, identify, patientCtx, reviewLines, setById } from "../../../src/lib/rx/rxSafety";
import { drugAllergyConflicts, patientFlags } from "../../../src/lib/patients/alerts";
import type { Patient } from "../../../src/types";
import { DISEASES, MEDS, hasItem, toggleItem } from "../../../src/lib/patients/medHistory";
import { detectFlags } from "../../../src/lib/patients/alerts";

let failed = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}${cond ? "" : ` ${extra}`}`);
};
const NOW = new Date("2026-12-18");
type P = Pick<Patient, "alertFlags" | "medicalAlerts" | "birthYear">;
const adult: P = { birthYear: 1990 };
const ids = (r: { picks: { id: string }[] }) => r.picks.map((p) => p.id);

// ── بنية الكتالوج
ok("معرّفات فريدة", new Set(CATALOG.map((d) => d.id)).size === CATALOG.length);
ok("كل البدائل موجودة في الكتالوج", CATALOG.every((d) => d.alts.every((a) => byId(a) && a !== d.id)));
ok("كل خيارات الوصفات الجاهزة موجودة", RX_SETS.every((s) => s.items.every((i) => i.opts.every((o) => byId(o)))));
ok("كل دواء يتعرّف على اسم نظامه", CATALOG.every((d) => d.regimens.every((r) => identify(r.drug)?.id === d.id)), "تعرّف خاطئ");
for (const d of CATALOG) {
  const rs = [...d.regimens].sort((a, b) => a.from - b.from);
  const gapless = rs.every((r, i) => r.from < r.to && (i === 0 || r.from === rs[i - 1].to));
  ok(`فئات العمر متصلة بلا تداخل: ${d.id}`, gapless);
  ok(`بالغ له نظام: ${d.id}`, !!regimenFor(d, 30).regimen);
}

// ── العمر
ok("عمر من سنة الميلاد", ageFromBirthYear(2017, NOW) === 9);
ok("بلا سنة ميلاد ← مجهول", ageFromBirthYear(undefined, NOW) === undefined);
ok("سنة مستقبلية ← مجهول", ageFromBirthYear(2030, NOW) === undefined);

// ── الجرعة حسب العمر
const amox = byId("amoxicillin")!;
ok("أموكسيسيلين طفل 3 سنوات شراب 250", regimenFor(amox, 3).regimen?.dosage.startsWith("250 ملغ (5 مل)") === true);
ok("أموكسيسيلين بالغ كبسولة 500", regimenFor(amox, 30).regimen?.drug.includes("500 ملغ كبسولة") === true);
ok("عمر مجهول يعامل بالغًا", regimenFor(amox, undefined).assumed && regimenFor(amox, undefined).regimen?.drug.includes("كبسولة") === true);
ok("إيبوبروفين دون سنة: لا نظام", regimenFor(byId("ibuprofen")!, 0).regimen === undefined);
ok("ديكلوفيناك دون 14: لا نظام", regimenFor(byId("diclofenac")!, 10).regimen === undefined);
ok("كلورهيكسيدين دون 6: لا نظام", regimenFor(byId("chlorhexidine")!, 5).regimen === undefined);
ok("ميترونيدازول 8 سنوات: 100 ملغ كل 8", regimenFor(byId("metronidazole")!, 8).regimen?.dosage.startsWith("100 ملغ (2.5 مل) كل 8") === true);

// ── كشف الأدوية من النص
const meds = detectMeds("سكري، يتناول وارفارين وكابتوبريل وجليميبريد");
ok("يكشف وارفارين/ACE/سلفونيل يوريا", meds.has("warfarin") && meds.has("aceArb") && meds.has("sulfonylurea"));
ok("يكشف الكبد والليثيوم", detectMeds("التهاب كبد مزمن، ليثيوم").has("liver") && detectMeds("ليثيوم").has("lithium"));
ok("نص فارغ ← لا شيء", detectMeds("  ").size === 0);

// ── التعرّف على الاسم
ok("أوغمنتين لا يلتبس بالأموكسيسيلين", identify("Augmentin 1g")?.id === "augmentin" && identify("اوغمنتين")?.id === "augmentin");
ok("اسم عربي/إنجليزي", identify("بروفين 400")?.id === "ibuprofen" && identify("Panadol")?.id === "paracetamol" && identify("فلاجيل")?.id === "metronidazole");
ok("اسم مجهول ← undefined", identify("فيتامين C") === undefined && identify("") === undefined);

// ── التداخلات الأساسية
const warf: P = { birthYear: 1960, alertFlags: ["anticoagulant"], medicalAlerts: "وارفارين" };
const ctxW = patientCtx(warf, [], NOW);
ok("وارفارين + ميترونيدازول = تجنّب", hasAvoid(checkDrug(byId("metronidazole")!, ctxW)));
ok("وارفارين + فلوكونازول = تجنّب", hasAvoid(checkDrug(byId("fluconazole")!, ctxW)));
ok("وارفارين + إيبوبروفين = تجنّب", hasAvoid(checkDrug(byId("ibuprofen")!, ctxW)));
ok("وارفارين + أزيثروميسين = تنبيه لا منع", !hasAvoid(checkDrug(byId("azithromycin")!, ctxW)) && checkDrug(byId("azithromycin")!, ctxW).length > 0);
ok("وارفارين + باراسيتامول مقبول", !hasAvoid(checkDrug(byId("paracetamol")!, ctxW)));
ok("مميّع جديد (زارلتو) + ميترونيدازول ليس تجنّبًا", !hasAvoid(checkDrug(byId("metronidazole")!, patientCtx({ alertFlags: ["anticoagulant"], medicalAlerts: "زارلتو" }, [], NOW))));
ok("بنسلين: حساسية ← تجنّب الأموكسيسيلين", hasAvoid(checkDrug(amox, patientCtx({ alertFlags: ["penicillin_allergy"] }, [], NOW))));
ok("حساسية NSAID ← تجنّب إيبوبروفين وبينزيدامين تنبيه", hasAvoid(checkDrug(byId("ibuprofen")!, patientCtx({ alertFlags: ["nsaid_allergy"] }, [], NOW))));
ok("حمل ← تجنّب إيبوبروفين وفلوكونازول", hasAvoid(checkDrug(byId("ibuprofen")!, patientCtx({ alertFlags: ["pregnant"] }, [], NOW))) && hasAvoid(checkDrug(byId("fluconazole")!, patientCtx({ alertFlags: ["pregnant"] }, [], NOW))));
ok("كلية ← تجنّب إيبوبروفين", hasAvoid(checkDrug(byId("ibuprofen")!, patientCtx({ alertFlags: ["kidney"] }, [], NOW))));
ok("ACE + مدرّ + NSAID = تجنّب", hasAvoid(checkDrug(byId("ibuprofen")!, patientCtx({ medicalAlerts: "كابتوبريل ولازيكس" }, [], NOW))));
ok("ACE وحده + NSAID = تنبيه فقط", (() => { const i = checkDrug(byId("ibuprofen")!, patientCtx({ medicalAlerts: "كابتوبريل" }, [], NOW)); return i.length > 0 && !hasAvoid(i); })());
ok("كبد ← باراسيتامول تنبيه 2 غ", checkDrug(byId("paracetamol")!, patientCtx({ medicalAlerts: "تشمع كبد" }, [], NOW)).some((i) => i.text.includes("2 غ")));
ok("مسنّ + NSAID = تنبيه", checkDrug(byId("ibuprofen")!, patientCtx({ birthYear: 1950 }, [], NOW)).some((i) => i.sev === "caution"));
ok("بالغ سليم: لا تحذيرات", ["amoxicillin", "ibuprofen", "paracetamol", "chlorhexidine", "metronidazole"].every((id) => checkDrug(byId(id)!, patientCtx(adult, [], NOW)).length === 0));
ok("نسختان من مضاد الالتهاب في وصفة واحدة = تنبيه", checkDrug(byId("ibuprofen")!, patientCtx(adult, ["diclofenac"], NOW)).some((i) => i.text.includes("آخر")));

// ── البدائل
const altW = alternativesFor(byId("ibuprofen")!, ctxW);
ok("بديل الإيبوبروفين للمميّع: باراسيتامول أولًا وبلا ديكلوفيناك", altW[0]?.id === "paracetamol" && !altW.some((a) => a.id === "diclofenac"));
const altPen = alternativesFor(amox, patientCtx({ alertFlags: ["penicillin_allergy"] }, [], NOW));
ok("بدائل البنسلين: لا أوغمنتين، كليندامايسين موجود", !altPen.some((a) => a.id === "augmentin") && altPen.some((a) => a.id === "clindamycin"));
const altMetW = alternativesFor(byId("metronidazole")!, ctxW);
ok("بدائل الميترونيدازول للوارفارين لا تتضمن ما فيه تجنّب", altMetW.length > 0 && altMetW.every((a) => !hasAvoid(a.issues)));
ok("بديل الفلوكونازول للوارفارين: نيستاتين", alternativesFor(byId("fluconazole")!, ctxW)[0]?.id === "nystatin");
ok("بدائل طفل 5 سنوات لا تتضمن ديكلوفيناك", !alternativesFor(byId("paracetamol")!, patientCtx({ birthYear: 2021 }, [], NOW)).some((a) => a.id === "diclofenac"));

// ── مراجعة أسطر الوصفة
const rev = reviewLines([{ drug: "Brufen 400", dosage: "x" }, { drug: "شيء مجهول", dosage: "" }, { drug: "Flagyl 500", dosage: "" }], warf, NOW);
ok("مراجعة: سطران فيهما تحذير مع بدائل", rev.length === 2 && rev[0].index === 0 && rev[1].index === 2 && rev.every((r) => r.alternatives.length > 0));
ok("مراجعة: مريض سليم ← لا شيء", reviewLines([{ drug: "Amoxicillin 500", dosage: "" }, { drug: "بروفين", dosage: "" }], adult, NOW).length === 0);
ok("مراجعة: سطر مكتوب يدويًا لعمر غير مناسب يُنبَّه", reviewLines([{ drug: "ديكلوفيناك", dosage: "" }], { birthYear: 2016 }, NOW).length === 1);

// ── الوصفات الجاهزة
const ext = buildSet(setById("ext_simple")!, adult, NOW);
ok("قلع بسيط لبالغ سليم: إيبوبروفين + كلورهيكسيدين", ids(ext).join() === "ibuprofen,chlorhexidine" && ext.lines.length === 2);
ok("التوصيات تُضاف للملاحظات", ext.notes.includes("اضغط على الشاش") && ext.notes.includes("بعد الطعام"));
const extW = buildSet(setById("ext_simple")!, warf, NOW);
ok("قلع بسيط لمريض وارفارين: باراسيتامول بدل المضاد", ids(extW)[0] === "paracetamol" && extW.messages.some((m) => m.includes("استُبدل")));
const extKid = buildSet(setById("ext_simple")!, { birthYear: 2019 }, NOW);
ok("قلع بسيط لطفل 7 سنوات: شراب وكلورهيكسيدين", extKid.lines[0].drug.includes("شراب") && ids(extKid)[1] === "chlorhexidine");
const extPre = buildSet(setById("ext_simple")!, { birthYear: 2022 }, NOW);
ok("طفل 4 سنوات: مسكّن شراب بلا غسول (دون 6 سنوات)", ids(extPre).join() === "ibuprofen" && extPre.lines[0].drug.includes("شراب"));
const extBaby = buildSet(setById("ext_simple")!, { birthYear: 2026 }, NOW);
ok("رضيع: باراسيتامول فقط بلا غسول", ids(extBaby).join() === "paracetamol");
const surg = buildSet(setById("ext_surgical")!, { alertFlags: ["penicillin_allergy"], birthYear: 1995 }, NOW);
ok("جراحي لمتحسس بنسلين: كليندامايسين", ids(surg)[0] === "clindamycin");
ok("جراحي: لا تكرار للباراسيتامول", new Set(ids(surg)).size === ids(surg).length);
const surgW = buildSet(setById("ext_surgical")!, warf, NOW);
ok("جراحي لمريض مميّع: لا إيبوبروفين وباراسيتامول مرة واحدة", !ids(surgW).includes("ibuprofen") && ids(surgW).filter((i) => i === "paracetamol").length === 1);
const abs = buildSet(setById("abscess")!, adult, NOW);
ok("خراج لبالغ: أموكسيسيلين + ميترونيدازول + إيبوبروفين", ids(abs).join() === "amoxicillin,metronidazole,ibuprofen");
const absCl = buildSet(setById("abscess")!, { alertFlags: ["penicillin_allergy"] }, NOW);
ok("خراج لمتحسس بنسلين: كليندامايسين بلا ميترونيدازول", ids(absCl).includes("clindamycin") && !ids(absCl).includes("metronidazole"));
const absW = buildSet(setById("abscess")!, warf, NOW);
ok("خراج لمريض وارفارين: لا ميترونيدازول", !ids(absW).includes("metronidazole"));
ok("كل وصفة جاهزة تبني لبالغ سليم بلا تحذير تجنّب", RX_SETS.every((s) => buildSet(s, adult, NOW).picks.every((p) => !hasAvoid(p.issues))));
ok("كل وصفة جاهزة تبني لكل الأعمار بلا انهيار", RX_SETS.every((s) => [0, 2, 6, 11, 14, 40, 80].every((a) => buildSet(s, { birthYear: 2026 - a }, NOW).lines.every((l) => l.drug && l.dosage))));
ok("البدائل المعروضة لا تحوي ما فيه تجنّب", RX_SETS.every((s) => buildSet(s, warf, NOW).picks.every((p) => p.alternatives.every((a) => !hasAvoid(a.issues)))));

// ── تكامل مع فحص الحساسية الحالي: ما تبنيه الوصفة الجاهزة لا يصطدم بحساسية معلنة
const allergic: P = { alertFlags: ["penicillin_allergy", "nsaid_allergy"], birthYear: 1990 };
const fl = patientFlags(allergic);
ok("وصفات جاهزة لمتحسس بنسلين وNSAID لا تُنتج تعارض حساسية مباشرًا", RX_SETS.every((s) => buildSet(s, allergic, NOW).lines.every((l) => drugAllergyConflicts(fl, l.drug).length === 0)));


// ── اختيار الأمراض والأدوية بالنقر
const allItems = [DISEASES, ...MEDS].flatMap((g) => g.items);
const w = MEDS[0].items[0];
const t1 = toggleItem("", [], w);
ok("إضافة وارفارين: نص + تصنيف مميّع", hasItem(t1.text, w) && t1.flags.includes("anticoagulant"));
ok("النص المضاف يُكتشف كمميّع وكوارفارين", detectFlags(t1.text).includes("anticoagulant") && detectMeds(t1.text).has("warfarin"));
const t2 = toggleItem(t1.text, t1.flags, w);
ok("النقر ثانية يحذفه ويزيل التصنيف", t2.text === "" && t2.flags.length === 0);
const t3 = toggleItem("حساسية بنسلين", [], DISEASES.items[0]);
ok("يحافظ على النص الحر الموجود", t3.text === "حساسية بنسلين، سكري" && t3.flags.join() === "diabetes");
const both = toggleItem(toggleItem("", [], { text: "حامل", flag: "pregnant" }).text, ["pregnant"], { text: "مرضعة", flag: "pregnant" });
ok("حذف أحد بندين بنفس التصنيف يُبقي التصنيف", toggleItem(both.text, both.flags, { text: "حامل", flag: "pregnant" }).flags.includes("pregnant"));
ok("أدوية الدليل المؤثرة تُكتشف من نصها", [["كابتوبريل", "aceArb"], ["ليثيوم", "lithium"], ["ميثوتريكسات", "mtx"], ["جليميبريد (أماريل)", "sulfonylurea"], ["بريدنيزولون (كورتيزون)", "steroid"], ["ثيوفيلين", "theophylline"], ["ديجوكسين", "digoxin"], ["فوروسيميد (لازيكس)", "diuretic"], ["مرض كبد", "liver"]].every(([t, k]) => detectMeds(t).has(k as never)));
ok("نصوص البنود فريدة", new Set(allItems.map((i) => i.text)).size === allItems.length);

console.log(failed ? `\n${failed} فشل` : "\nكل الاختبارات نجحت");
process.exit(failed ? 1 : 0);
