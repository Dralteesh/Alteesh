import assert from "node:assert";
import { patientBrief } from "../../../src/lib/patients/patientBrief";
import { detectPostOp, postOpMessage } from "../../../src/lib/treatment/postOp";

const p: any = { id: "a", name: "x", medicalAlerts: "حساسية بنسلين" };
const s = (date: string, procedure: string, createdAt = 1): any => ({ id: date + procedure, patientId: "a", date, procedure, createdAt });
const b = patientBrief(p, [s("2026-01-01", "قلع"), s("2026-02-01", "حشوة", 1), s("2026-02-01", "عصب", 2)], [
  { id: "1", patientId: "a", items: [{ procedure: "تاج", tooth: "36", done: false }, { procedure: "حشوة", done: true }] },
  { id: "2", patientId: "z", items: [{ procedure: "زرع", done: false }] },
] as any);
assert.equal(b.last?.procedure, "عصب");
assert.deepEqual(b.remaining, ["تاج (36)"]);
assert.equal(b.note, "حساسية بنسلين");
assert.ok(b.flags.every(Boolean));
for (const [t, k] of [["قلع جراحي", "extraction"], ["حشوة عصب", "endo"], ["حشوة كومبوزيت", "filling"], ["زرعة", "implant"], ["تقليح", undefined]] as const) assert.equal(detectPostOp(t), k, t);
assert.ok(postOpMessage("extraction", "سارة", "").includes("سارة"));
assert.ok(postOpMessage("filling", "ولي أمر سارة", "", true).includes("تخص المريض"));
assert.ok(!postOpMessage("filling", "سارة", "").includes("تخص المريض"));
assert.ok(postOpMessage("endo", "سارة", "").includes("الطوارئ"));
console.log("patient-brief ok");
