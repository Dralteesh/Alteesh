// المرحلة 5: npx --yes tsx scripts/tests/treatment/test-phase5.ts
import assert from "node:assert/strict";
import { approvalSnapshot, approvalState, approvalText } from "../../../src/lib/treatment/planApproval";

const items = [{ id: "a", procedure: "حشوة", tooth: "16", cost: 100, discount: 10, done: false }];
const approval = { ...approvalSnapshot(items), at: "2026-12-21", signer: "س", signature: { w: 1, h: 1, paths: [] } };
assert.equal(approval.total, 90);
assert.equal(approvalState({ items }), "none");
assert.equal(approvalState({ items, approval }), "valid");
assert.equal(approvalState({ items: [{ ...items[0], done: true }], approval }), "valid");
assert.equal(approvalState({ items: [{ ...items[0], cost: 120 }], approval }), "stale");
assert.equal(approvalState({ items: [], approval }), "stale");
assert.match(approvalText("خطة", "س", approval, "ل.س"), /المجموع: 90/);
console.log("phase5: ok");
