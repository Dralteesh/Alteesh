/**
 * صور المريض + نسخة الصور المستقلة: npx --yes tsx scripts/tests/backups/test-photos.ts
 * (يستبدل expo-crypto بمولّد من node كما في test-crypto-text.ts)
 */
import Module from "node:module";
import { randomBytes } from "node:crypto";

const M = Module as unknown as { _load: (req: string, ...a: unknown[]) => unknown };
const orig = M._load;
M._load = function (this: unknown, req: string, ...a: unknown[]) {
  if (req === "expo-crypto") return { getRandomBytes: (n: number) => new Uint8Array(randomBytes(n)) };
  return orig.call(this, req, ...a);
};
import type { PatientPhoto } from "../../../src/lib/patients/photoModel";
import type { PhotoPart, PhotoPartEntry } from "../../../src/lib/backups/photoBackup";
/* eslint-disable @typescript-eslint/no-require-imports */
const pm = require("../../../src/lib/patients/photoModel") as typeof import("../../../src/lib/patients/photoModel");
const pb = require("../../../src/lib/backups/photoBackup") as typeof import("../../../src/lib/backups/photoBackup");
/* eslint-enable @typescript-eslint/no-require-imports */

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

let n = 0;
const ph = (o: Partial<PatientPhoto>): PatientPhoto => ({ id: `p${++n}`, patientId: "A", kind: "other", takenAt: "2026-01-01", bytes: 1000, w: 10, h: 10, createdAt: n, ...o });

// ── النموذج ──
const all = [
  ph({ id: "b1", kind: "before", takenAt: "2026-01-10", tooth: "16", sessionId: "s1" }),
  ph({ id: "b2", kind: "before", takenAt: "2026-02-01", tooth: "26" }),
  ph({ id: "a1", kind: "after", takenAt: "2026-03-01", tooth: "16", sessionId: "s1" }),
  ph({ id: "a2", kind: "after", takenAt: "2026-03-05", tooth: "26" }),
  ph({ id: "x1", kind: "xray", takenAt: "2026-03-05" }),
  ph({ id: "o1", patientId: "B", kind: "before", takenAt: "2026-01-01", tooth: "16" }),
];
eq("photosOf: مريض واحد، الأحدث أولًا", pm.photosOf(all, "A").map((p) => p.id), ["x1", "a2", "a1", "b2", "b1"]); // نفس التاريخ: الأحدث إنشاءً أولًا
eq("filterByKind", pm.filterByKind(pm.photosOf(all, "A"), "after").map((p) => p.id), ["a2", "a1"]);
eq("filterByKind: الكل", pm.filterByKind(pm.photosOf(all, "A"), "all").length, 5);
eq("groupByDate: ترتيب وتجميع", pm.groupByDate(pm.photosOf(all, "A")).map((g) => [g.date, g.items.map((p) => p.id)]), [["2026-03-05", ["x1", "a2"]], ["2026-03-01", ["a1"]], ["2026-02-01", ["b2"]], ["2026-01-10", ["b1"]]]);
eq("pairBeforeAfter: بالجلسة ثم بالسن", pm.pairBeforeAfter(pm.photosOf(all, "A")).map((p) => [p.before.id, p.after.id]), [["b2", "a2"], ["b1", "a1"]]);
eq("pairBeforeAfter: «قبل» تُستعمل مرة واحدة", pm.pairBeforeAfter([ph({ id: "b", kind: "before", tooth: "11", takenAt: "2026-01-01" }), ph({ id: "a", kind: "after", tooth: "11", takenAt: "2026-02-01" }), ph({ id: "a'", kind: "after", tooth: "11", takenAt: "2026-03-01" })]).map((p) => [p.before.id, p.after.id]), [["b", "a'"]]);
eq("pairBeforeAfter: «قبل» بعد «بعد» لا تُقرن", pm.pairBeforeAfter([ph({ id: "b", kind: "before", tooth: "11", takenAt: "2026-05-01" }), ph({ id: "a", kind: "after", tooth: "11", takenAt: "2026-02-01" })]), []);
eq("pairBeforeAfter: بلا سن ولا جلسة لا نخمّن", pm.pairBeforeAfter([ph({ kind: "before" }), ph({ kind: "after" })]), []);
eq("suggestPartner: النوع المقابل بنفس السن", pm.suggestPartner(pm.photosOf(all, "A"), all[0])?.id, "a1");
eq("suggestPartner: بلا نوع مقابل لأشعة ← أشعة أخرى", pm.suggestPartner([ph({ id: "x1", kind: "xray" }), ph({ id: "x2", kind: "xray", takenAt: "2026-02-01" })], ph({ id: "xx", kind: "xray" }))?.id, "x1");
eq("suggestPartner: لا شريك", pm.suggestPartner([all[0]], all[0]), undefined);
eq("photoStats", [pm.photoStats(all), pm.photoStats(all, "B")], [{ count: 6, bytes: 6000 }, { count: 1, bytes: 1000 }]);
eq("orphanPhotos: نفس النطاق فقط", [pm.orphanPhotos(all, new Set(["A"]), "local").map((p) => p.id), pm.orphanPhotos([...all, ph({ id: "c1", patientId: "Z", scope: "clinicX" })], new Set(["A"]), "local").map((p) => p.id), pm.orphanPhotos([ph({ id: "c1", patientId: "Z", scope: "clinicX" })], new Set(), "clinicX").map((p) => p.id)], [["o1"], ["o1"], ["c1"]]);
eq("fmtBytes", [pm.fmtBytes(500), pm.fmtBytes(2048), pm.fmtBytes(1.5 * 1024 * 1024), pm.fmtBytes(30 * 1024 * 1024)], ["500 بايت", "2 ك.ب", "1.5 م.ب", "30 م.ب"]);
eq("cleanPhotoMeta", pm.cleanPhotoMeta({ tooth: "  16  ", caption: "   " }), { tooth: "16", caption: undefined });
eq("isSafePhotoId: يرفض مسارات", [pm.isSafePhotoId("abc_12-X"), pm.isSafePhotoId("../x"), pm.isSafePhotoId("a/b"), pm.isSafePhotoId(""), pm.isSafePhotoId(5)], [true, false, false, false, false]);

// ── تقسيم النسخة ──
const MB = 1024 * 1024;
eq("planParts: تقسيم بالحد", pb.planParts([{ id: "1", bytes: 3 * MB }, { id: "2", bytes: 2 * MB }, { id: "3", bytes: 1 * MB }, { id: "4", bytes: 1 * MB }], 4 * MB), [["1"], ["2", "3", "4"]]);
eq("planParts: صورة أكبر من الحد تأخذ جزءًا", pb.planParts([{ id: "a", bytes: 9 * MB }, { id: "b", bytes: 1 }], 4 * MB), [["a"], ["b"]]);
eq("planParts: فارغ", pb.planParts([]), []);
eq("planParts: يحفظ الترتيب والعدد", pb.planParts(Array.from({ length: 50 }, (_, i) => ({ id: `i${i}`, bytes: MB })), 4 * MB).flat(), Array.from({ length: 50 }, (_, i) => `i${i}`));
eq("اسم الملف", pb.partFileName("2026-12-10", 2, 3), "dp-photos-2026-12-10-part2of3.dpphotos");

// ── جزء مشفّر ذهابًا وإيابًا ──
const B64 = Buffer.from("fake-jpeg-bytes-\u00ff\u00fe").toString("base64");
const entry = (id: string, extra: Partial<PatientPhoto> = {}): PhotoPartEntry => ({ meta: ph({ id, kind: "after", tooth: "16", caption: "بعد الحشو 🦷", ...extra }), full: B64, thumb: B64 });
const part = (over: Partial<PhotoPart> = {}): PhotoPart => ({ app: pb.PHOTO_BACKUP_APP, version: 1, exportId: "e1", part: 1, of: 1, createdAt: "2026-12-10", photos: [entry("x1"), entry("x2")], ...over });

const sealed = pb.sealPart(part(), "كلمة ١٢٣");
const back = pb.openPart(sealed, "كلمة ١٢٣");
eq("ذهاب وإياب: الأجزاء والبيانات", back.ok && back.part.photos.map((e) => [e.meta.id, e.meta.caption, e.full === B64]), [["x1", "بعد الحشو 🦷", true], ["x2", "بعد الحشو 🦷", true]]);
eq("كلمة خاطئة", pb.openPart(sealed, "x").ok, false);
eq("الملف المشفّر لا يحوي النص ولا المعرّف ولا البيانات", (() => {
  const t = pb.sealPart(part({ photos: [entry("secret-photo-id-9", { caption: "تعليق سري" })] }), "pw");
  return t.includes("secret-photo-id-9") || t.includes("تعليق") || t.includes(B64) || t.includes(Buffer.from("secret-photo-id-9").toString("base64"));
})(), false);
eq("نسخة احتياطية عادية مشفّرة ليست نسخة صور", pb.openPart(require("../../../src/lib/security/cryptoText").encryptBackupText(JSON.stringify({ app: "dentist-planner", version: 1 }), "pw"), "pw"), { ok: false, error: "هذا ليس ملف نسخة صور (ربما هو نسخة احتياطية عادية)." });

eq("النطاق يبقى في الذهاب والإياب", (() => { const r = pb.openPart(pb.sealPart(part({ photos: [entry("sc1", { scope: "clinic-9" }), entry("sc2")] }), "pw"), "pw"); return r.ok && r.part.photos.map((e) => e.meta.scope); })(), ["clinic-9", undefined]);

// ── التحقق من البنية ──
const bad = (o: unknown) => pb.parsePart(JSON.stringify(o));
eq("ليس JSON", pb.parsePart("{{").ok, false);
eq("نسخة أحدث", bad(part({ version: 99 })).ok, false);
eq("ترقيم فاسد", [bad(part({ part: 0 })).ok, bad(part({ part: 3, of: 2 })).ok, bad(part({ exportId: "" })).ok], [false, false, false]);
eq("صورة بمعرّف مسار خبيث تُتخطّى والباقي يبقى (ويُحصى المتجاهَل)", (() => { const r = bad(part({ photos: [entry("../evil"), entry("ok1")] })); return r.ok && [r.part.photos.map((e) => e.meta.id), r.part.dropped]; })(), [["ok1"], 1]);
eq("نوع فاسد/تاريخ فاسد/base64 فاسد تُتخطّى", (() => { const p = part({ photos: [entry("k1", { kind: "weird" as never }), entry("k2", { takenAt: "yesterday" }), { ...entry("k3"), full: "not base64!!" }, entry("k4")] }); const r = bad(p); return r.ok && r.part.photos.map((e) => e.meta.id); })(), ["k4"]);
eq("حقول ناقصة تُعبَّأ بقيم آمنة", (() => { const e = entry("m1"); delete (e.meta as Partial<PatientPhoto>).bytes; delete (e.meta as Partial<PatientPhoto>).w; const r = bad(part({ photos: [e] })); return r.ok && [r.part.photos[0].meta.bytes > 0, r.part.photos[0].meta.w]; })(), [true, 0]);
eq("حقول نصية تُقصّ", (() => { const r = bad(part({ photos: [entry("t1", { tooth: "1234567890", caption: "x".repeat(500) })] })); return r.ok && [r.part.photos[0].meta.tooth, r.part.photos[0].meta.caption?.length]; })(), ["123456", 200]);

// ── اكتمال الأجزاء ──
eq("checkComplete: كاملة", pb.checkComplete([{ exportId: "e", part: 2, of: 2 }, { exportId: "e", part: 1, of: 2 }]), { complete: true, mixed: false, missing: [] });
eq("checkComplete: ناقصة", pb.checkComplete([{ exportId: "e", part: 1, of: 3 }, { exportId: "e", part: 3, of: 3 }]), { complete: false, mixed: false, missing: [2] });
eq("checkComplete: خلط عمليتين", pb.checkComplete([{ exportId: "e", part: 1, of: 1 }, { exportId: "f", part: 1, of: 1 }]).mixed, true);
eq("checkComplete: فارغ", pb.checkComplete([]).complete, false);

// ── الدمج لا يستبدل ولا يكرّر ──
const p1 = part({ part: 1, of: 2, photos: [entry("a"), entry("b")] });
const p2 = part({ part: 2, of: 2, photos: [entry("b"), entry("c")] });
const mp = pb.mergePlan(new Set(["a"]), [p1, p2]);
eq("mergePlan: يتخطّى الموجود والمكرر", [mp.add.map((e) => e.meta.id), mp.skipped], [["b", "c"], 2]);
eq("mergePlan: لا يغيّر مجموعة الموجود", (() => { const ex = new Set(["a"]); pb.mergePlan(ex, [p1]); return ex.size; })(), 1);
// ── جودة الصورة حسب النوع + تذكير النسخة ──
eq("photoQuality: الأشعة أعلى دقة وجودة", [pm.photoQuality("xray").side > pm.photoQuality("before").side, pm.photoQuality("xray").quality > pm.photoQuality("before").quality], [true, true]);
eq("photoQuality: غير الأشعة بالقيم القديمة", ["before", "after", "other"].map((k) => pm.photoQuality(k as never)), Array(3).fill({ side: pm.PHOTO_MAX_SIDE, quality: 0.72 }));
{
  const DAY = 86_400_000;
  const now = 100 * DAY;
  eq("photoBackupStale: لا صور ← لا تذكير", pm.photoBackupStale([], undefined, now), false);
  eq("photoBackupStale: صور بلا نسخة ← تذكير", pm.photoBackupStale([{ createdAt: 1 }], undefined, now), true);
  eq("photoBackupStale: نسخة حديثة وكل الصور قبلها ← لا", pm.photoBackupStale([{ createdAt: 80 * DAY }], 90 * DAY, now), false);
  eq("photoBackupStale: صورة بعد آخر نسخة ← تذكير", pm.photoBackupStale([{ createdAt: 95 * DAY }], 90 * DAY, now), true);
  eq("photoBackupStale: نسخة أقدم من 14 يومًا ← تذكير", pm.photoBackupStale([{ createdAt: 10 * DAY }], 80 * DAY, now), true);
  eq("photoBackupStale: 14 يومًا بالضبط ← لا", pm.photoBackupStale([{ createdAt: 10 * DAY }], 86 * DAY, now), false);
}
// ── تدوير وقصّ ──
eq("rotatedDims: 90/270 تبدّل", [pm.rotatedDims(400, 300, 0), pm.rotatedDims(400, 300, 90), pm.rotatedDims(400, 300, 180), pm.rotatedDims(400, 300, 270)], [{ w: 400, h: 300 }, { w: 300, h: 400 }, { w: 400, h: 300 }, { w: 300, h: 400 }]);
eq("cropRect: none ← null", pm.cropRect(400, 300, "none"), null);
eq("cropRect: مربع من أفقية", pm.cropRect(400, 300, "square"), { originX: 50, originY: 0, width: 300, height: 300 });
eq("cropRect: مربع من عمودية", pm.cropRect(300, 400, "square"), { originX: 0, originY: 50, width: 300, height: 300 });
eq("cropRect: 4:3 من 16:9 تقصّ العرض", pm.cropRect(1600, 900, "4:3"), { originX: 200, originY: 0, width: 1200, height: 900 });
eq("cropRect: 4:3 من أفقية 4:3 كاملة", pm.cropRect(400, 300, "4:3"), { originX: 0, originY: 0, width: 400, height: 300 });
eq("cropRect: 4:3 لعمودية تصير 3:4", pm.cropRect(300, 400, "4:3"), { originX: 0, originY: 0, width: 300, height: 400 });
{
  let ok = true;
  for (const [w, h] of [[1000, 1], [1, 1000], [4000, 3000], [3000, 4000], [7, 5]]) for (const c of ["square", "4:3"] as const) {
    const r = pm.cropRect(w, h, c)!;
    if (r.originX < 0 || r.originY < 0 || r.originX + r.width > w || r.originY + r.height > h || r.width < 1 || r.height < 1) ok = false;
  }
  eq("cropRect: لا يخرج عن حدود الصورة (حالات حدّية)", ok, true);
}
// ── قصّ حر بالنِّسَب ──
eq("rectFromFrac: نصف الوسط", pm.rectFromFrac({ x: 0.25, y: 0.25, w: 0.5, h: 0.5 }, 400, 300), { originX: 100, originY: 75, width: 200, height: 150 });
eq("rectFromFrac: الصورة كلها", pm.rectFromFrac({ x: 0, y: 0, w: 1, h: 1 }, 400, 300), { originX: 0, originY: 0, width: 400, height: 300 });
{
  let ok = true;
  const cases = [{ x: -1, y: -1, w: 9, h: 9 }, { x: 0.9, y: 0.9, w: 0.5, h: 0.5 }, { x: 1, y: 1, w: 0, h: 0 }, { x: NaN, y: 0.5, w: NaN, h: 2 }, { x: 0.999, y: 0.999, w: 0.001, h: 0.001 }];
  for (const [w, h] of [[400, 300], [1, 1], [3, 7], [4000, 3000]]) for (const f of cases) {
    const r = pm.rectFromFrac(f, w, h);
    if (r.originX < 0 || r.originY < 0 || r.originX + r.width > w || r.originY + r.height > h || r.width < 1 || r.height < 1) ok = false;
  }
  eq("rectFromFrac: لا يخرج عن الحدود أبدًا (قيم متطرفة/NaN)", ok, true);
}

// ── أ13: صور قبل/بعد من داخل الزيارة (apptId + النمط)
{
  const v = [
    ph({ id: "vb", kind: "before", takenAt: "2026-12-19", apptId: "ap1", type: "implant", tooth: "46" }),
    ph({ id: "va", kind: "after", takenAt: "2026-12-19", apptId: "ap1", type: "implant", tooth: "46" }),
    ph({ id: "ob", kind: "before", takenAt: "2026-12-01", apptId: "ap0", type: "ortho" }),
    ph({ id: "oa", kind: "after", takenAt: "2026-12-19", apptId: "ap9", type: "ortho" }),
    ph({ id: "ub", patientId: "B", kind: "before", takenAt: "2026-12-19", apptId: "ap1", type: "implant" }),
  ];
  eq("الزوج: «قبل» و«بعد» من نفس الزيارة يتطابقان (بلا سن ولا جلسة)", pm.pairBeforeAfter([
    ph({ id: "xb", kind: "before", takenAt: "2026-12-19", apptId: "apX" }),
    ph({ id: "xa", kind: "after", takenAt: "2026-12-19", apptId: "apX" }),
  ]).map((p) => [p.before.id, p.after.id]), [["xb", "xa"]]);
  eq("الزوج: زيارتان مختلفتان بلا سن مشترك لا يتطابقان (لا تخمين)", pm.pairBeforeAfter(v.filter((p) => p.type === "ortho")).length, 0);
  eq("الزوج: الجلسة تتقدّم على الزيارة", pm.pairBeforeAfter([
    ph({ id: "b1", kind: "before", takenAt: "2026-12-01", apptId: "ap1", sessionId: "S" }),
    ph({ id: "b2", kind: "before", takenAt: "2026-12-19", apptId: "ap1" }),
    ph({ id: "a1", kind: "after", takenAt: "2026-12-19", apptId: "ap1", sessionId: "S" }),
  ]).map((p) => p.before.id), ["b1"]);
  eq("الزوج: الزيارة تتقدّم على السن", pm.pairBeforeAfter([
    ph({ id: "b1", kind: "before", takenAt: "2026-12-19", tooth: "16" }),
    ph({ id: "b2", kind: "before", takenAt: "2026-12-19", apptId: "ap1" }),
    ph({ id: "a1", kind: "after", takenAt: "2026-12-19", apptId: "ap1", tooth: "16" }),
  ]).map((p) => p.before.id), ["b2"]);
  eq("photosOfType: نمط واحد لمريض واحد", pm.photosOfType(v, "A", "implant").map((p) => p.id).sort(), ["va", "vb"]);
  eq("photosOfType: نمط بلا صور", pm.photosOfType(v, "A", "endo"), []);
  eq("النمط: التحقق", [pm.isPhotoType("ortho"), pm.isPhotoType("endo"), pm.isPhotoType("xray"), pm.isPhotoType(undefined), pm.isPhotoType(3)], [true, true, false, false, false]);
  eq("أنماط الصور = أنماط المريض الخمسة", pm.PHOTO_TYPES, ["ortho", "crowns", "implant", "pedo", "endo"]);
  eq("اقتراح الشريك: نفس الزيارة يتقدّم", pm.suggestPartner([ph({ id: "p1", kind: "after", takenAt: "2026-12-10" }), ph({ id: "p2", kind: "after", takenAt: "2026-12-19", apptId: "ap1" })], ph({ id: "q", kind: "before", takenAt: "2026-12-19", apptId: "ap1" }))?.id, "p2");
}
// استعادة النسخة تحفظ الزيارة والنمط وتُسقط المجهول
{
  const mk = (extra: object) => JSON.stringify({ app: pb.PHOTO_BACKUP_APP, version: pb.PHOTO_BACKUP_VERSION, exportId: "e", part: 1, of: 1, createdAt: "x", photos: [{ meta: { id: "i1", patientId: "A", kind: "before", takenAt: "2026-12-19", bytes: 3, w: 1, h: 1, createdAt: 1, ...extra }, full: "QUJD", thumb: "QUJD" }] });
  const r1 = pb.parsePart(mk({ apptId: "ap1", type: "implant" })) as any;
  eq("استعادة: الزيارة والنمط يُحفظان", r1.ok && [r1.part.photos[0].meta.apptId, r1.part.photos[0].meta.type], ["ap1", "implant"]);
  const r2 = pb.parsePart(mk({ apptId: 5, type: "hack" })) as any;
  eq("استعادة: نمط مجهول وزيارة غير نصية تُسقطان", r2.ok && [r2.part.photos[0].meta.apptId, r2.part.photos[0].meta.type], [undefined, undefined]);
}

console.log(failed ? `\n✗ فشل ${failed}` : "\n✓ كل اختبارات الصور نجحت");
process.exit(failed ? 1 : 0);
