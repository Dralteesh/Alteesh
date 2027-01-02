/** بحث المرضى: npx --yes tsx scripts/tests/patients/test-patient-search.ts */
import { patientMatches } from "../../../src/lib/patients/patientSearch";

const p = { name: "أحمد مصطفى حمزة", phone: "0933 123-456", fileNumber: "A12", tags: ["تقويم"] };
const cases: [string, boolean][] = [
  ["", true], ["   ", true], ["احمد", true], ["أحمد", true], ["مصطفي", true], ["حمزه", true], ["أَحْمَد", true],
  ["0933123", true], ["٠٩٣٣١٢٣", true], ["933 123", true], ["a12", true], ["تقويم", true],
  ["محمود", false], ["0999", false], ["-", false],
];
let failed = 0;
for (const [q, want] of cases) {
  const ok = patientMatches(p, q) === want;
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} «${q}» → ${want}`);
}
if (patientMatches({ name: "سارة" }, "0933")) { failed++; console.log("✗ مريض بلا هاتف"); }
if (failed) process.exit(1);
console.log("كل الفحوص نجحت");
