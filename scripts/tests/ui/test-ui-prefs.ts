/** تفضيلات الواجهة (5.7): npx --yes tsx scripts/tests/ui/test-ui-prefs.ts — منطق نقي بلا تخزين. */
import { CLINIC_CARD_IDS, PRESETS, TOUCH_MIN, applyHomePreset, densityGap, densityPad, densityScale, moveCard, normalizeClinicCards, pickEnum, presetById, presetClinicCards, START_PAGES, START_ROUTE } from "../../../src/lib/theme/uiPrefs";
import type { HomeItem } from "../../../src/store/settings/useHomeLayout";
import { THEMES, THEME_IDS, THEME_LABEL, contrast, isThemeId, normalizeTheme, themeColor, themeCssVars } from "../../../src/lib/theme/themePalettes";
import { getThemeId, setThemeId } from "../../../src/lib/theme/themeMode";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const IDS = ["prayer", "weather", "week", "day", "smart", "clinic", "docs", "recent"] as const;
const home = (): HomeItem[] => IDS.map((id) => ({ id, hidden: false, span: "full", height: 0 }));

// ── بطاقات العيادة
eq("تصحيح: فارغ ← الافتراضي", normalizeClinicCards(undefined), [{ id: "next", hidden: false }, { id: "summary", hidden: false }]);
eq("تصحيح: يحذف المجهول والمكرّر ويحفظ الإخفاء والترتيب", normalizeClinicCards([{ id: "summary", hidden: true }, { id: "zzz" }, { id: "summary" }, null]), [{ id: "summary", hidden: true }, { id: "next", hidden: false }]);
eq("تصحيح: hidden غير منطقي ← قيمة منطقية", normalizeClinicCards([{ id: "next", hidden: 1 }])[0], { id: "next", hidden: true });
const c = normalizeClinicCards(undefined);
eq("نقل لأسفل", moveCard(c, "next", 1).map((x) => x.id), ["summary", "next"]);
eq("نقل لأعلى", moveCard(moveCard(c, "next", 1), "next", -1).map((x) => x.id), ["next", "summary"]);
eq("نقل خارج الحدود لا يغيّر", [moveCard(c, "next", -1) === c, moveCard(c, "summary", 1) === c], [true, true]);
eq("نقل بطاقة مجهولة لا يغيّر", moveCard(c, "x" as never, 1) === c, true);
eq("كل البطاقات المعرّفة موجودة", CLINIC_CARD_IDS, ["next", "summary"]);

// ── enums
eq("pickEnum: صالح", pickEnum("clinic", START_PAGES, "home"), "clinic");
eq("pickEnum: مجهول/غير نص ← الافتراضي", [pickEnum("x", START_PAGES, "home"), pickEnum(5, START_PAGES, "home"), pickEnum(undefined, START_PAGES, "home")], ["home", "home", "home"]);
eq("كل صفحة أولى غير الرئيسية لها مسار", START_PAGES.filter((p) => p !== "home").every((p) => START_ROUTE[p as Exclude<typeof p, "home">]?.startsWith("/")), true);
eq("الكثافة", [densityPad("comfortable"), densityPad("compact"), densityGap("comfortable"), densityGap("compact")], [16, 12, 12, 8]);

// ── أ10: قياسات الكثافة للواجهتين
{
  const c = densityScale("comfortable");
  const k = densityScale("compact");
  eq("المريحة = القيم الأصلية حرفيًا (لا تغيّر لمن لم يغيّر الإعداد)", [c.fieldGap, c.labelGap, c.sectionPadX, c.sectionPadY, c.sectionGap, c.screenPad, c.tilePadV, c.tilePadH, c.gridGap, c.stackGap, c.fieldMin, c.btnMin, c.rowMin, c.rowPadV], [12, 6, 16, 12, 12, 16, 10, 12, 8, 10, 48, 48, 52, 8]);
  const keys = (Object.keys(c) as (keyof typeof c)[]).filter((x) => typeof c[x] === "number");
  eq("المضغوطة أصغر أو مساوية في كل قياس", keys.every((x) => (k[x] as number) <= (c[x] as number)), true);
  eq("المضغوطة أصغر فعلًا في المسافات والحشو", [k.fieldGap < c.fieldGap, k.sectionPadY < c.sectionPadY, k.screenPad < c.screenPad, k.tilePadV < c.tilePadV, k.gridGap < c.gridGap, k.rowPadV < c.rowPadV], [true, true, true, true, true, true]);
  eq("أقل ارتفاع للمس يبقى 44 في المضغوطة (حقل وزر وصف)", [k.fieldMin, k.btnMin, k.rowMin, TOUCH_MIN], [44, 44, 44, 44]);
  eq("العلم compact", [c.compact, k.compact], [false, true]);
  eq("كثافة مجهولة ← المريحة", densityScale(pickEnum("x", ["comfortable", "compact"] as const, "comfortable")).compact, false);
}

// ── الأنماط
for (const p of PRESETS) {
  const out = applyHomePreset(home(), p);
  eq(`${p.id}: كل الكتل موجودة مرة واحدة`, [out.length, new Set(out.map((i) => i.id)).size], [IDS.length, IDS.length]);
  eq(`${p.id}: الظاهر = قائمة النمط بترتيبه`, out.filter((i) => !i.hidden).map((i) => i.id), p.home);
  eq(`${p.id}: الباقي مخفي وفي الآخر`, out.slice(p.home.length).every((i) => i.hidden), true);
  eq(`${p.id}: كتل النمط كلها معرّفة`, p.home.every((id) => (IDS as readonly string[]).includes(id)), true);
  eq(`${p.id}: بطاقات العيادة كاملة وغير مخفية`, presetClinicCards(p).map((x) => [x.id, x.hidden]).sort().join(), "next,false,summary,false");
  eq(`${p.id}: العيادة أولًا في الرئيسية`, p.home[0], "clinic");
}
{
  const items = home().map((i) => (i.id === "clinic" ? { ...i, span: "half" as const, height: 180 } : i));
  const out = applyHomePreset(items, PRESETS[0]);
  eq("النمط يحفظ عرض الكتلة وارتفاعها كما اختارهما المستخدم", out.find((i) => i.id === "clinic"), { id: "clinic", hidden: false, span: "half", height: 180 });
  eq("النمط لا يعدّل المدخل", items.every((i) => !i.hidden), true);
  eq("تطبيقه مرتين = مرة (idempotent)", applyHomePreset(applyHomePreset(items, PRESETS[0]), PRESETS[0]), applyHomePreset(items, PRESETS[0]));
  // كتلة ناقصة من المدخل لا تُنشأ ولا تكسر
  eq("مدخل ناقص: لا خطأ ولا كتل جديدة", applyHomePreset(items.filter((i) => i.id !== "docs"), PRESETS[0]).some((i) => i.id === "docs"), false);
}
eq("presetById", [presetById("ortho")?.label, presetById("zz"), presetById(undefined)], ["تقويم", undefined, undefined]);
eq("معرّفات الأنماط فريدة وأربعة", [PRESETS.length, new Set(PRESETS.map((p) => p.id)).size], [4, 4]);

// ── ثيمات الألوان (5.8)
eq("الثيمات: أربعة بأسماء", THEME_IDS.map((i) => THEME_LABEL[i]), ["الأصلي", "هادئ", "طبي أخضر", "كلاسيكي دافئ"]);
eq("normalizeTheme: صالح/مجهول", [normalizeTheme("medical"), normalizeTheme("dark"), normalizeTheme(undefined), isThemeId("calm")], ["medical", "default", "default", true]);
eq("الأصلي: لا تعديل (undefined) ولا متغيّرات", [themeColor("page", "default"), themeCssVars("default")], [undefined, {}]);
for (const id of Object.keys(THEMES) as (keyof typeof THEMES)[]) {
  const p = THEMES[id];
  eq(`${id}: النص الأساسي على الصفحة والسطح ≥ 7 (AAA)`, [contrast(p.ink, p.page) >= 7, contrast(p.ink, p.surface) >= 7], [true, true]);
  eq(`${id}: النص الخافت على الصفحة والسطح ≥ 4.5 (AA)`, [contrast(p.mute, p.page) >= 4.5, contrast(p.mute, p.surface) >= 4.5], [true, true]);
  eq(`${id}: لون التمييز مع الأبيض (أزرار) ≥ 4.5`, contrast(p.accent, "#FFFFFF") >= 4.5, true);
  eq(`${id}: الحدّ مرئي لكنه أخفّ من النص`, [contrast(p.line, p.surface) > 1.05, contrast(p.line, p.surface) < contrast(p.mute, p.surface)], [true, true]);
  eq(`${id}: الصفحة تختلف عن السطح (تمييز البطاقة)`, p.page !== p.surface, true);
  eq(`${id}: كل القيم سداسية صحيحة`, Object.values(p).every((v) => /^#[0-9A-F]{6}$/.test(v)), true);
  const v = themeCssVars(id);
  eq(`${id}: متغيّرات CSS خمسة بثلاثية RGB`, [Object.keys(v).sort(), Object.values(v).every((t) => /^\d{1,3} \d{1,3} \d{1,3}$/.test(t))], [["--c-bg", "--c-ink", "--c-line", "--c-muted", "--c-surface"], true]);
}
eq("الأصلي (للمقارنة): النص الأساسي على الصفحة ≥ 7", contrast("#0F172A", "#F4F4F4") >= 7, true);
// معلومة لا فحص: الخافت الأصلي #64748B على #F4F4F4 ≈ 4.3 (أدنى قليلًا من AA)، والثيمات الجديدة تجتازه
console.log(`  [info] تباين الخافت الأصلي على الصفحة: ${contrast("#64748B", "#F4F4F4").toFixed(2)}`);
{
  const prev = getThemeId();
  setThemeId("classic");
  eq("themeColor يقرأ الثيم الحالي افتراضيًا", themeColor("page"), "#FAF7F2");
  setThemeId("zzz");
  eq("ثيم مجهول ← لا تعديل", themeColor("page"), undefined);
  setThemeId(prev);
}

console.log(failed ? `\n${failed} فشل` : "\nكل الاختبارات نجحت");
process.exit(failed ? 1 : 0);
