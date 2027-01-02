/** npx --yes tsx scripts/tests/guide/test-f3f5.ts */
import { readFileSync } from "node:fs";
import { guideSections } from "../../../src/lib/guide/featureGuide";

const s = readFileSync("src/app/search.tsx", "utf8");
const cases: [string, boolean][] = [
  ["الدليل يغطي الطقس", guideSections("طقس").length > 0],
  ["الدليل يغطي البحث", guideSections("البحث الشامل").length > 0],
  ["البحث يقرأ الخطط والجلسات والنوع والدليل", ["s.plans", "s.sessions", "parseTypeQuery", "guideSections", "isHiddenRoute(d.href)", "FEATURES"].every((x) => s.includes(x))],
];
for (const [n, ok] of cases) console.log(`${ok ? "✓" : "✗"} ${n}`);
if (cases.some(([, ok]) => !ok)) process.exit(1);
