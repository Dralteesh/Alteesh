import { readFileSync } from "node:fs";
import { afterFilter, pullPages, type Cursor } from "../../../src/lib/sync/pullPages";

let failed = 0;
const ok = (name: string, v: boolean) => {
  if (!v) failed++;
  console.log(`${v ? "✓" : "✗"} ${name}`);
};
const cmp = (a: Cursor, b: Cursor) => (a.updated_at + "|" + a.id < b.updated_at + "|" + b.id ? -1 : 1);

async function main() {
  // 2500 سجل كلها بالتاريخ نفسه (رفع دفعة واحدة)، وسجل يتعدّل أثناء السحب
  const db: Cursor[] = Array.from({ length: 2500 }, (_, i) => ({ id: "r" + String(i).padStart(5, "0"), updated_at: "2026-01-01" }));
  let calls = 0;
  const got = await pullPages<Cursor>(async (after) => {
    if (++calls === 2) db[10] = { ...db[10], updated_at: "2026-01-02" };
    return [...db].sort(cmp).filter((r) => !after || cmp(r, after) > 0).slice(0, 1000);
  });
  ok("لا يسقط أي سجل", new Set(got.map((r) => r.id)).size === 2500);
  ok("الشرط", afterFilter({ updated_at: "t", id: "a,b" }) === 'updated_at.gt."t",and(updated_at.eq."t",id.gt."a,b")');
  ok("قارئ PDF لا ينفّذ كودًا من الملف", readFileSync("src/components/docs/PdfReader.tsx", "utf8").includes("isEvalSupported:false"));
  process.exit(failed ? 1 : 0);
}
void main();
