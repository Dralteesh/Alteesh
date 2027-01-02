/**
 * حارس ترحيلات Supabase: npx --yes tsx scripts/tests/project/test-migrations.ts
 * (1) ترقيم متسلسل وأسماء صالحة، والفجوات المعلنة فقط. (2) كل ملف يبدأ بتعليق يشرح غرضه.
 * (3) كل ملف مذكور في supabase/README-AR.md ولا صف فيه لملف غير موجود.
 * (4) أي ملف يحذف/يعيد بناء مفتاحًا أو جدولًا أو عمودًا يجب أن يكون صفه معلَّمًا بـ ⚠.
 */
import { readFileSync, readdirSync } from "node:fs";

const dir = "supabase/migrations";
const KNOWN_GAPS = new Set([2]); // 0001 المُعاد بناؤه يغطي 0001/0002
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const readme = readFileSync("supabase/README-AR.md", "utf8");
const rows = readme.split("\n").filter((l) => /^\|\s*`\d{4}_/.test(l));

let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${msg}`);
};

// 1) الترقيم
let prev = 0;
for (const f of files) {
  const m = f.match(/^(\d{4})_[a-z0-9_]+\.sql$/);
  if (!m) {
    check(false, `${f}: اسم غير صالح (NNNN_snake_case.sql)`);
    continue;
  }
  const n = Number(m[1]);
  const missing: number[] = [];
  for (let k = prev + 1; k < n; k++) if (!KNOWN_GAPS.has(k)) missing.push(k);
  check(n > prev && missing.length === 0, `${f}: ترقيم متسلسل${missing.length ? ` (فجوة غير معلنة: ${missing.join(",")})` : ""}`);
  prev = n;
}

for (const f of files) {
  const src = readFileSync(`${dir}/${f}`, "utf8");
  const stem = f.replace(/\.sql$/, "");
  // 2) تعليق افتتاحي
  const first = src.split("\n").find((l) => l.trim() !== "") ?? "";
  check(first.trim().startsWith("--"), `${f}: يبدأ بتعليق يشرح الغرض`);
  // 3) مذكور في README
  const row = rows.find((r) => r.includes(`\`${stem}\``));
  check(!!row, `${f}: مذكور في supabase/README-AR.md`);
  // 4) ⚠ للخطر
  const code = src.split("\n").filter((l) => !l.trim().startsWith("--") && !/^\s*revoke/i.test(l));
  const risky = code.some((l) => /drop\s+(table|column|constraint|schema)|\btruncate\b|alter\s+column\s+\S+\s+(set\s+data\s+)?type/i.test(l));
  if (risky) check(!!row && row.includes("⚠"), `${f}: يحتوي عملية خطرة فصفّه في README معلَّم بـ ⚠`);
}

// صفوف README لملفات غير موجودة
for (const r of rows) {
  const stem = r.match(/`(\d{4}_[a-z0-9_]+)`/)![1];
  check(files.includes(`${stem}.sql`), `README: ${stem} له ملف`);
}

console.log(failed ? `\n✗ فشل ${failed}` : `\n✓ ${files.length} ترحيل موثّق`);
process.exit(failed ? 1 : 0);
