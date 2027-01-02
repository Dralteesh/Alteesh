import assert from "node:assert";
import { applyToInstallments, unpayInstallment } from "../../../src/lib/money/linkMoney";

const items = [1, 2, 3].map((n) => ({ id: `i${n}`, due: `2027-0${n}-01`, amount: 100 }));
const out = applyToInstallments(items, 150, "2026-12-24", "p1");
assert.equal(out.reduce((a, i) => a + i.amount, 0), 300);
assert.equal(out.filter((i) => i.paidOn).reduce((a, i) => a + i.amount, 0), 150);
assert.equal(unpayInstallment(out, out[0]).filter((i) => i.paidOn).length, 0);
assert.equal(applyToInstallments(items, 999, "2026-12-24", "p2").filter((i) => i.paidOn).length, 3);
console.log("link-money ok");

import { lateInstallPatients } from "../../../src/lib/money/linkMoney";
const plan = { id: "p", patientId: "a", title: "t", items, createdAt: 0 };
assert.equal(lateInstallPatients([plan], "2027-01-02").has("a"), true);
assert.equal(lateInstallPatients([plan], "2027-01-01").has("a"), false);
console.log("late-install ok");
