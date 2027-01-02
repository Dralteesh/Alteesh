/**
 * حارس «الملف القديم الذي يحجب المجلد الجديد»: npx --yes tsx scripts/tests/project/test-no-shadowed-modules.ts
 * الرفع بفكّ الـzip فوق المستودع يضيف ويستبدل لكنه لا يحذف. فإذا نُقل ملف (foo.ts) إلى مجلد (foo/) بقي القديم،
 * وعند الاستيراد "@/lib/foo" يفوز الملف على المجلد، فيعمل التطبيق بالكود القديم دون أن ينتبه أحد.
 * هذا الفحص يفشل إن وُجد ملف وبجانبه مجلد بنفس الاسم داخل src (عدا src/app حيث هذا نمط مسارات مشروع).
 */
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const EXT = [".ts", ".tsx", ".js", ".jsx"];
const hits: string[] = [];

function walk(dir: string) {
  const names = readdirSync(dir);
  for (const n of names) {
    const p = join(dir, n);
    if (n === "node_modules" || !statSync(p).isDirectory()) continue;
    if (p.replace(/\\/g, "/") === "src/app") continue;
    for (const e of EXT) if (names.includes(n + e)) hits.push(`${join(dir, n + e)}  (يحجب المجلد ${p}/)`);
    walk(p);
  }
}
walk("src");

if (hits.length) {
  console.log("✗ ملفات قديمة تحجب مجلدات جديدة بنفس الاسم، فالتطبيق يستورد القديم:");
  for (const h of hits) console.log("   - " + h);
  console.log("\nالحل: احذف الملفات المذكورة من GitHub (افتح الملف ← النقاط الثلاث ← Delete file ← Commit)، ثم أعد الرفع.");
  process.exit(1);
}
console.log("✓ لا ملفات قديمة تحجب مجلدات بنفس الاسم");
