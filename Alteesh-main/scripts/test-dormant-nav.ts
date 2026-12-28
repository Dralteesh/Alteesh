/** A9: أشرطة التنقل الميتة معزولة في src/_dormant/nav ولا يستوردها أي ملف خارجها. */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.log("✗ " + m); } };
const NAMES = ["BottomBar", "FloatingTabBar", "HomeFab"];
for (const n of NAMES) {
  ok(existsSync(`src/_dormant/nav/${n}.tsx`), `${n} في _dormant/nav`);
  ok(!existsSync(`src/components/nav/${n}.tsx`), `${n} غير موجود في components/nav (لا نسخة قديمة تُستورد)`);
}
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|jsx?)$/.test(f) ? [p] : [];
  });
const files = [...walk("src"), ...walk("scripts"), "index.ts", "index.web.ts"].filter((f) => existsSync(f) && !f.replace(/\\/g, "/").startsWith("src/_dormant/") && !f.endsWith("test-dormant-nav.ts"));
for (const f of files) {
  const t = readFileSync(f, "utf8");
  ok(!/_dormant\/nav|components\/nav\/(BottomBar|FloatingTabBar|HomeFab)/.test(t), `${f}: لا يستورد الأشرطة الميتة`);
}
if (fail) { console.log(`\n${fail} فحصًا فشل`); process.exit(1); }
console.log("✓ test-dormant-nav: كل الفحوص نجحت");
