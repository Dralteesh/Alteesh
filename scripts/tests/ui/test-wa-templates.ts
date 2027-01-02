/**
 * قوالب واتساب وتحذيرات الحساسية: npx --yes tsx scripts/tests/ui/test-wa-templates.ts
 * 1) النصوص الافتراضية مطابقة حرفيًا لما كان مكتوبًا في الكود قبل القوالب (مع اسم العيادة وبدونه).
 * 2) محرّك القوالب: مقاطع اختيارية، متغيّر مجهول، تعديل المستخدم، قالب فارغ ← الافتراضي.
 * 3) فحص الحساسية للأدوية: أسماء عربية وإنجليزية، التصالبي تنبيه فقط، والمباشر يستدعي تأكيدًا.
 */
import { fmtDateFull, fmtTime } from "../../../src/lib/common/dates";
import { WA_MAX_LEN, WA_SAMPLE, WA_TEMPLATES, WA_TEMPLATE_IDS, WA_VARS, fillTemplate, renderWa, templateText, unknownVars } from "../../../src/lib/messaging/waTemplates";
import { confirmMessage, slotMessage } from "../../../src/lib/schedule/waitlist";
import { drugAllergyConflicts, drugWarnings } from "../../../src/lib/patients/alerts";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const d = "2026-12-14", t = "10:30", name = "أحمد", amount = "150,000 ل.س", proc = "حشوة";
for (const clinic of ["عيادة النور", ""]) {
  const tag = clinic ? "مع اسم العيادة" : "بلا اسم عيادة";
  const sign = clinic ? ` — ${clinic}` : "";
  const at = clinic ? ` لدى ${clinic}` : "";
  const inn = clinic ? ` في ${clinic}` : "";
  const v = { name, date: d, time: t, procedure: proc, amount, clinic: clinic || undefined };
  // النصوص القديمة كما كانت حرفيًا في الكود
  eq(`1 reminder ${tag}`, renderWa("reminder", undefined, v), `السلام عليكم ${name}، تذكير بموعدك في العيادة ${fmtDateFull(d)} الساعة ${fmtTime(t)} (${proc}). نرجو التأكيد. شكرًا${sign}.`);
  eq(`1 confirm ${tag}`, renderWa("confirm", undefined, v), `السلام عليكم ${name}، نذكّرك بموعدك${inn} ${fmtDateFull(d)} الساعة ${fmtTime(t)}. نرجو تأكيد حضورك بالرد على هذه الرسالة.`);
  eq(`1 slot ${tag}`, renderWa("slot", undefined, v), `السلام عليكم ${name}، توفّر موعد${inn} ${fmtDateFull(d)} الساعة ${fmtTime(t)}. هل يناسبك؟ نرجو الرد بالتأكيد ليُحجز لك.`);
  eq(`1 waitlist ${tag}`, renderWa("waitlist", undefined, v), `السلام عليكم ${name}، عند توفّر موعد أبكر${inn} سنتواصل معك إن شاء الله.`);
  eq(`1 balance ${tag}`, renderWa("balance", undefined, v), `السلام عليكم ${name}، المتبقي لك من حساب العلاج ${amount}${at}. شكرًا لك.`);
  eq(`1 installment ${tag}`, renderWa("installment", undefined, v), `السلام عليكم ${name}، تذكير بقسط مستحق بقيمة ${amount}${at}. شكرًا لك.`);
  eq(`1 recall ${tag}`, renderWa("recall", undefined, v), `السلام عليكم ${name}، نطمئن عليك ونذكّرك أن موعد فحصك الدوري قد حان. يسعدنا ترتيب موعد يناسبك. شكرًا${sign}.`);
  // الدالتان القديمتان في waitlist.ts تعطيان النص نفسه
  eq(`1 confirmMessage ${tag}`, confirmMessage(name, d, t, clinic || undefined), renderWa("confirm", undefined, v));
  eq(`1 slotMessage ${tag}`, slotMessage(name, d, t, clinic || undefined), renderWa("slot", undefined, v));
}

// 2) المحرّك
eq("2 مقطع اختياري يبقى حين المتغيّر معبّأ", fillTemplate("أ[ ب {س}] ج", { س: "x" }), "أ ب x ج");
eq("2 مقطع اختياري يُحذف حين المتغيّر فارغ", fillTemplate("أ[ ب {س}] ج", { س: "" }), "أ ج");
eq("2 مقطع اختياري بمتغيّرين: يكفي غياب أحدهما", fillTemplate("[{أ}-{ب}]ز", { أ: "1", ب: "" }), "ز");
eq("2 متغيّر مجهول يبقى ظاهرًا", fillTemplate("مرحبا {خطأ}", { الاسم: "x" }), "مرحبا {خطأ}");
eq("2 متغيّر معروف فارغ يُحذف", fillTemplate("[{a}]x{a}", { a: "" }), "x");
eq("2 unknownVars", unknownVars("{الاسم} و{خطا} و{خطا} و{المبلغ}"), ["خطا"]);
eq("2 تعديل المستخدم يغلب", renderWa("balance", { balance: "عليك {المبلغ} يا {الاسم}" }, { name: "س", amount: "5" }), "عليك 5 يا س");
eq("2 قالب فارغ أو مسافات ← الافتراضي", [templateText("balance", { balance: "" }), templateText("balance", { balance: "   " })], [WA_TEMPLATES.balance.text, WA_TEMPLATES.balance.text]);
eq("2 سقف الطول", templateText("recall", { recall: "x".repeat(WA_MAX_LEN + 50) }).length, WA_MAX_LEN);
eq("2 تعديل قالب لا يمس غيره", templateText("recall", { balance: "x" }), WA_TEMPLATES.recall.text);
// كل متغيّر في كل قالب افتراضي معروف ومذكور في قائمة متغيّراته، والمعاينة لا تترك أقواسًا
for (const id of WA_TEMPLATE_IDS) {
  const def = WA_TEMPLATES[id];
  const used = [...def.text.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]);
  eq(`2 ${id}: متغيّراته معروفة ومعلَنة`, [unknownVars(def.text), used.filter((u) => !def.vars.includes(u as never))], [[], []]);
  const out = renderWa(id, undefined, WA_SAMPLE);
  eq(`2 ${id}: المعاينة بلا أقواس متبقية`, /[{}\[\]]/.test(out), false);
}
eq("2 قائمة المتغيّرات", [...WA_VARS], ["الاسم", "التاريخ", "الوقت", "الإجراء", "المبلغ", "العيادة", "المطاط"]);

// 3) الحساسية
const hit = (flags: never[], drug: string) => drugAllergyConflicts(flags, drug).length > 0;
const PEN = ["penicillin_allergy"] as never[], NS = ["nsaid_allergy"] as never[], AN = ["anesthesia_allergy"] as never[];
eq("3 بنسلين: Amoxicillin", hit(PEN, "Amoxicillin 500mg"), true);
eq("3 بنسلين: أوغمنتين", hit(PEN, "أوغمنتين 1g"), true);
eq("3 بنسلين: Flucloxacillin", hit(PEN, "Flucloxacillin"), true);
eq("3 بنسلين: باراسيتامول لا", hit(PEN, "باراسيتامول"), false);
eq("3 بنسلين: سيفالكسين تنبيه تصالبي فقط", [hit(PEN, "سيفالكسين"), drugWarnings(PEN, "سيفالكسين").length], [false, 1]);
eq("3 بنسلين: Cefuroxime تنبيه تصالبي", [hit(PEN, "Cefuroxime"), drugWarnings(PEN, "Cefuroxime").length], [false, 1]);
eq("3 مضادات التهاب: Ponstan", hit(NS, "Ponstan forte"), true);
eq("3 مضادات التهاب: مفيناميك", hit(NS, "مفيناميك اسيد"), true);
eq("3 مضادات التهاب: Celecoxib", hit(NS, "Celecoxib 200"), true);
eq("3 مضادات التهاب: Ibuprofen", hit(NS, "Ibuprofen 400"), true);
eq("3 مضادات التهاب: أموكسيسيلين لا", hit(NS, "Amoxicillin"), false);
eq("3 بنج: Lidocaine", hit(AN, "Lidocaine gel"), true);
eq("3 بنج: ارتيكاين", hit(AN, "ارتيكاين 4%"), true);
eq("3 بلا تنبيهات: لا تحذير", [hit([] as never[], "Amoxicillin"), drugWarnings([] as never[], "Amoxicillin").length], [false, 0]);
eq("3 اسم فارغ", drugAllergyConflicts(PEN, "  "), []);
eq("3 drugWarnings يضم التعارض المباشر", drugWarnings(PEN, "Amoxicillin").length, 1);

console.log(failed ? `\n✗ فشل ${failed}` : "\n✓ كل الفحوص نجحت");
process.exit(failed ? 1 : 0);
