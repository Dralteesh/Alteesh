// المرحلة 6: npx --yes tsx scripts/tests/money/test-phase6.ts
import assert from "node:assert/strict";
import { currencySplit, doctorsOf } from "../../../src/lib/money/reportScope";

assert.deepEqual(doctorsOf([{ doctorId: "1", doctorName: "أ" }, { doctorId: "1" }, {}]).map((d) => d.id), ["1"]);
const usd = { currency: "USD" as const, amount: 10, rate: 100 };
assert.deepEqual(
  currencySplit([{ date: "2026-12-01", amount: 500 }, { date: "2026-12-02", amount: 1000, foreign: usd }, { date: "2026-12-02", amount: -100 }, { date: "2025-01-01", amount: 9 }], "2026-12-01", "2026-12-31"),
  { local: 400, usd: 10 },
);
console.log("phase6: ok");
