/** npx --yes tsx scripts/tests/project/test-plan-size.ts — ملفات المراحل ≤ 375 سطرًا وكل بند في ملف واحد */
import { readdirSync, readFileSync } from "node:fs";

const MAX = 375;
let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};

const dir = "docs/plan/phases";
const files = readdirSync(dir).filter((f) => /^m\d{2}[a-z]?\.md$/.test(f)).sort();
ok("توجد ملفات مراحل", files.length >= 12);

const seen = new Map<string, string>();
for (const f of files) {
  const text = readFileSync(`${dir}/${f}`, "utf8");
  const lines = text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
  ok(`${f}: ${lines} سطرًا (≤ ${MAX})`, lines <= MAX);
  for (const m of text.matchAll(/^### (\S+) · /gm)) {
    if (seen.has(m[1])) ok(`البند ${m[1]} مكرَّر في ${seen.get(m[1])} و${f}`, false);
    seen.set(m[1], f);
  }
}
ok("71 بندًا موزّعة على المراحل بلا تكرار", seen.size >= 71);

const readme = readFileSync("docs/plan/README.md", "utf8");
for (const id of seen.keys()) if (!new RegExp(`\\| ${id} \\|`).test(readme)) ok(`البند ${id} في لوحة README`, false);
for (const f of files) ok(`${f} مذكور في README`, readme.includes(`phases/${f}`));

if (failed) process.exit(1);
console.log("\nكل فحوص حجم الخطة نجحت");
