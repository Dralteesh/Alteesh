/**
 * دفعة ortho3 (البند 12): ب6 تذكير المطاطات/المحافظ بواتساب • ب7 صور التقويم بخطوات موجّهة.
 * تشغيل: npx --yes tsx scripts/tests/dental/test-ortho3.ts
 */
import { readFileSync } from "node:fs";
import { WA_SAMPLE, WA_TEMPLATES, renderWa, unknownVars } from "../../../src/lib/messaging/waTemplates";
import { ORTHO_STAGES, ORTHO_VIEWS, orthoSetLine, orthoSetStatus, orthoSetSummaries, orthoStageKind, orthoViewOf } from "../../../src/lib/dental/orthoPhotos";
import { pairBeforeAfter, type PatientPhoto } from "../../../src/lib/patients/photoModel";
import { GUIDE_ITEMS } from "../../../src/lib/guide/featureGuide";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");

// ───── ب6: القالبان
const el = renderWa("orthoElastics", undefined, { name: "سارة", elastics: "3/16 مثلث", clinic: "عيادة النور" });
ok("المطاطات: الاسم والنوع والعيادة", el.includes("سارة") && el.includes("(3/16 مثلث)") && el.endsWith("— عيادة النور."));
const el2 = renderWa("orthoElastics", undefined, { name: "سارة" });
ok("المطاطات: بلا نوع ولا عيادة تُحذف المقاطع الاختيارية", !el2.includes("()") && !el2.includes("—") && !/[{}\[\]]/.test(el2));
const rt = renderWa("orthoRetainer", undefined, { name: "سارة", clinic: "عيادة النور" });
ok("المحافظ: بلا جرعة أو مدة محدّدة، والعيادة في الختام", rt.includes("المحافظ") && rt.includes("أوصاك بها الطبيب") && rt.endsWith("— عيادة النور."));
eq("المحافظ بلا عيادة", renderWa("orthoRetainer", undefined, { name: "س" }).includes("—"), false);
for (const id of ["orthoElastics", "orthoRetainer"] as const) {
  const d = WA_TEMPLATES[id];
  eq(`${id}: متغيّراته معروفة ومعلَنة`, unknownVars(d.text), []);
  ok(`${id}: المعاينة بلا أقواس`, !/[{}\[\]]/.test(renderWa(id, undefined, WA_SAMPLE)));
}
eq("تعديل المستخدم للقالب يغلب", renderWa("orthoRetainer", { orthoRetainer: "يا {الاسم} البس المحافظ" }, { name: "نور" }), "يا نور البس المحافظ");

// ───── ب7: الزوايا والمراحل
eq("ثماني زوايا بمعرّفات ووصف فريدة", [ORTHO_VIEWS.length, new Set(ORTHO_VIEWS.map((v) => v.id)).size, new Set(ORTHO_VIEWS.map((v) => v.label)).size], [8, 8, 8]);
ok("لكل زاوية شرح التقاط", ORTHO_VIEWS.every((v) => v.tip.length > 20));
eq("المراحل ← أنواع الصور", ORTHO_STAGES.map((s) => orthoStageKind(s.id)), ["before", "other", "after"]);

let n = 0;
const ph = (o: Partial<PatientPhoto>): PatientPhoto => ({ id: `p${++n}`, patientId: "p1", kind: "before", takenAt: "2026-12-01", type: "ortho", bytes: 1, w: 1, h: 1, createdAt: n, ...o });
const view = (i: number) => ORTHO_VIEWS[i].label;
eq("لا صور ← أول زاوية", [orthoSetStatus([], "p1", "start", "2026-12-01").done, orthoSetStatus([], "p1", "start", "2026-12-01").next?.id], [0, "face-front"]);
const set1 = [0, 1, 2].map((i) => ph({ caption: view(i) }));
const s1 = orthoSetStatus(set1, "p1", "start", "2026-12-01");
eq("ثلاث التُقطت ← التالية الرابعة", [s1.done, s1.next?.id], [3, "mouth-front"]);
const s1b = orthoSetStatus([...set1, ph({ caption: view(5) })], "p1", "start", "2026-12-01");
eq("الناقصة الأولى حتى مع تخطّي زاوية", [s1b.done, s1b.next?.id], [4, "mouth-front"]);
eq("مرحلة أخرى لا تتأثر", orthoSetStatus(set1, "p1", "end", "2026-12-01").done, 0);
eq("تاريخ آخر لا يتأثر", orthoSetStatus(set1, "p1", "start", "2026-12-02").done, 0);
eq("مريض آخر لا يتأثر", orthoSetStatus(set1, "p2", "start", "2026-12-01").done, 0);
ok("صورة بنمط آخر بالوصف نفسه لا تُحتسب", orthoSetStatus([ph({ caption: view(0), type: "pedo" })], "p1", "start", "2026-12-01").done === 0);
ok("صورة بوصف حر لا تُحتسب", orthoSetStatus([ph({ caption: "ملاحظة" })], "p1", "start", "2026-12-01").done === 0);
const full = ORTHO_VIEWS.map((v, i) => ph({ caption: v.label, takenAt: "2026-12-05" }));
const sf = orthoSetStatus(full, "p1", "start", "2026-12-05");
eq("اكتمل الطقم", [sf.done, sf.total, sf.next], [8, 8, undefined]);
const retake = ph({ caption: view(0), takenAt: "2026-12-05", createdAt: 9999 });
eq("إعادة الالتقاط: الأحدث هو المعتمد والعدد لا يتضاعف", [orthoSetStatus([...full, retake], "p1", "start", "2026-12-05").done, orthoSetStatus([...full, retake], "p1", "start", "2026-12-05").rows[0].photo?.id], [8, retake.id]);
eq("orthoViewOf", [orthoViewOf({ caption: view(3), type: "ortho" })?.id, orthoViewOf({ caption: view(3), type: "endo" }), orthoViewOf({ caption: "x", type: "ortho" })], ["mouth-front", undefined, undefined]);

// الملخّص: أحدث طقم لكل مرحلة
const sums = orthoSetSummaries([...set1, ...full, ph({ kind: "after", caption: view(0), takenAt: "2026-12-10" })], "p1");
eq("ملخّص الأطقم: قبل (الأحدث) وبعد", sums, [{ stage: "start", date: "2026-12-05", done: 8, total: 8 }, { stage: "end", date: "2026-12-10", done: 1, total: 8 }]);
eq("بلا صور قالب ← لا ملخّص", orthoSetSummaries([ph({ caption: "حر" })], "p1"), []);
eq("سطر العرض", orthoSetLine(sums[1], (d) => d), "بعد العلاج (2026-12-10): 1 من 8 صور");

// ───── المقارنة: الزاوية نفسها
const bef = ph({ kind: "before", caption: view(3), takenAt: "2026-01-01" });
const befOther = ph({ kind: "before", caption: view(0), takenAt: "2026-01-01" });
const aft = ph({ kind: "after", caption: view(3), takenAt: "2026-12-01" });
const pairs = pairBeforeAfter([bef, befOther, aft]);
eq("«بعد» فم أمامي يقابل «قبل» فم أمامي لا غيره", [pairs.length, pairs[0]?.before.id, pairs[0]?.after.id], [1, bef.id, aft.id]);
eq("زاويتان مختلفتان لا تقترنان", pairBeforeAfter([befOther, aft]).length, 0);
eq("صور غير التقويم لا تقترن بالوصف وحده", pairBeforeAfter([ph({ kind: "before", type: "pedo", caption: "س" }), ph({ kind: "after", type: "pedo", caption: "س" })]).length, 0);
eq("«قبل» بتاريخ لاحق لا يقترن", pairBeforeAfter([ph({ kind: "before", caption: view(3), takenAt: "2027-01-01" }), aft]).length, 0);

// ───── التركيب (حراس نصية)
const panel = read("src/components/clinic/patient/PatientTypePanel.tsx");
ok("اللوحة: زر الصور بصلاحية الفحوص ونافذة كسولة", panel.includes('can("clinic_dental_exams", true)') && panel.includes("orthoSetUsed ? <OrthoPhotoSet"));
ok("اللوحة: تذكيران بواتساب بشرط وجود الهاتف", panel.includes('waText("orthoElastics"') && panel.includes('waText("orthoRetainer"') && panel.includes("waPhone(patient) ?"));
ok("اللوحة: الـhooks قبل الخروج المبكر", panel.indexOf("const [orthoSetOpen") < panel.indexOf("if (!patient) return null"));
const comp = read("src/components/clinic/photos/OrthoPhotoSet.tsx");
ok("النافذة تحفظ بنمط التقويم ووصف الزاوية وتنتقل للتالية", comp.includes('type: "ortho"') && comp.includes("caption: current.label") && comp.includes("setPick(null)"));
ok("لا AsyncStorage في الصور", !comp.includes("AsyncStorage"));
const g = GUIDE_ITEMS.find((i) => i.id === "ortho-photos-remind");
ok("بند دليل الميزات", !!g && g.since === 23 && g.steps.length >= 3 && !/\.tsx?\b/.test(g.what + g.steps.join("")));
ok("الاختبار مسجّل في npm test", read("package.json").includes("test-ortho3.ts"));

console.log(fail ? `\nفشل ${fail}` : "\nكل الفحوص نجحت");
process.exit(fail ? 1 : 0);
