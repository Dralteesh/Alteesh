// دفعة 4 (endo3-pedo1): مرافق الطفل (د2) ومعرض أشعة العصب (هـ5)
import assert from "node:assert/strict";
import { consentSigner, guardianLine, isChild, toGuardian, waName, waPhone } from "../../../src/lib/patients/guardian";
import { groupByTooth, endoToothPhotos, stageFromCaption } from "../../../src/lib/dental/endoXray";
import type { PatientPhoto } from "../../../src/lib/patients/photoModel";

const Y = 2026;
// ---- د2
const child = { name: "نور", phone: undefined, birthYear: 2021, guardianName: "أحمد", guardianPhone: "0933", guardianRelation: "أب" };
assert.equal(isChild(child, Y), true);
assert.equal(waPhone(child, Y), "0933");
assert.equal(waName(child, Y), "ولي أمر نور");
assert.equal(guardianLine(child), "المرافق: أب — أحمد • 0933");
const cs = consentSigner(child, Y);
assert.equal(cs.isGuardian, true);
assert.equal(cs.name, "أحمد");
assert.ok(cs.label.includes("أب"));
// بالغ: يبقى رقمه واسمه
const adult = { name: "سامر", phone: "0944", birthYear: 1990, guardianPhone: "0933" };
assert.equal(waPhone(adult, Y), "0944");
assert.equal(waName(adult, Y), "سامر");
assert.equal(consentSigner({ ...adult, guardianName: "س" }, Y).isGuardian, false);
// مراهق برقمه الخاص: يبقى له، وبلا رقم خاص يذهب لوليه
assert.equal(waPhone({ phone: "0955", birthYear: 2010, guardianPhone: "0933" }, Y), "0955");
assert.equal(waPhone({ phone: "", birthYear: 2010, guardianPhone: "0933" }, Y), "0933");
// طفل بلا رقم ولي: لا شيء ولا انهيار
assert.equal(waPhone({ phone: undefined, birthYear: 2021 }, Y), undefined);
assert.equal(toGuardian({ phone: "0955", birthYear: 2021 }, Y), false);
assert.equal(waPhone(undefined), undefined);
assert.equal(guardianLine({ name: "x", phone: undefined, birthYear: undefined }), "");
// طفل له رقمه ولوليه رقم: يذهب للولي
assert.equal(waPhone({ phone: "0955", birthYear: 2021, guardianPhone: "0933" }, Y), "0933");

// ---- هـ5
const mk = (id: string, tooth: string | undefined, takenAt: string, over: Partial<PatientPhoto> = {}): PatientPhoto => ({
  id, patientId: "p1", kind: "xray", takenAt, tooth, bytes: 1, w: 1, h: 1, createdAt: Date.parse(takenAt), ...over,
});
assert.equal(stageFromCaption("قبل العلاج"), "before");
assert.equal(stageFromCaption("أثناء العلاج"), "during");
assert.equal(stageFromCaption("بعد الحشو"), "after");
assert.equal(stageFromCaption(undefined), undefined);
const photos: PatientPhoto[] = [
  mk("a", "36", "2026-01-01"),
  mk("b", "36", "2026-01-10"),
  mk("c", "36", "2026-02-01"),
  mk("d", "16", "2026-03-01", { caption: "بعد الحشو" }),
  mk("e", undefined, "2026-03-01"),
  mk("f", "36", "2026-03-01", { patientId: "p2" }),
  mk("g", "11", "2026-03-01", { kind: "other" }),
  mk("h", "11", "2026-03-02", { kind: "other", type: "endo" }),
];
const mine = endoToothPhotos(photos, "p1");
assert.deepEqual(mine.map((p) => p.id).sort(), ["a", "b", "c", "d", "h"]);
const g = groupByTooth(mine);
assert.deepEqual(g.map((x) => x.tooth), ["11", "16", "36"]);
const t36 = g.find((x) => x.tooth === "36")!;
assert.equal(t36.stages.before[0].id, "a");
assert.equal(t36.stages.during[0].id, "b");
assert.equal(t36.stages.after[0].id, "c");
assert.equal(g.find((x) => x.tooth === "16")!.stages.after[0].id, "d");
assert.equal(g.find((x) => x.tooth === "11")!.stages.before[0].id, "h");
console.log("test-endo3-pedo1: OK");
