/**
 * حرّاس خطة ويندوز (DESKTOP-PLAN-AR.md): ألا يتأثر بناء الأندرويد، وأن تبقى اعتماديات Electron خارج الجذر ومثبّتة.
 * npx --yes tsx scripts/test-desktop-guards.ts
 */
import { existsSync, readFileSync } from "node:fs";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const read = (p: string) => readFileSync(p, "utf8");

const root = JSON.parse(read("package.json"));
const desk = JSON.parse(read("desktop/package.json"));
const rootDeps = { ...(root.dependencies ?? {}), ...(root.devDependencies ?? {}) };
ok("جذر المشروع بلا electron ولا electron-builder (بصمة OTA تقرأ الجذر)", !("electron" in rootDeps) && !("electron-builder" in rootDeps));
ok("اعتماديات desktop مثبّتة بإصدار دقيق (بلا ^ ولا ~)", Object.values<string>(desk.devDependencies).every((v) => /^\d+\.\d+\.\d+$/.test(v)));
ok("اسم المنتج Planner وملف التثبيت Planner-Setup.exe", desk.build.productName === "Planner" && desk.build.nsis.artifactName === "Planner-Setup.${ext}");
ok("appId مختلف عن الأندرويد", desk.build.appId !== JSON.parse(read("app.json")).expo.android.package);
ok("كل ملف في build.files موجود", (desk.build.files as string[]).filter((f) => !f.includes("*")).every((f) => existsSync(`desktop/${f}`)));
ok("أيقونة النافذة موجودة", existsSync("desktop/build/icon.png"));

const win = read(".github/workflows/build-windows.yml");
ok("workflow ويندوز: يدوي + desktop/** + وسم desktop-v*", win.includes("workflow_dispatch") && win.includes('"desktop/**"') && win.includes('"desktop-v*"'));
ok("workflow ويندوز: على windows-latest ويرفع Planner-Setup", win.includes("windows-latest") && win.includes("Planner-Setup"));
ok("workflow ويندوز: لا يعمل مع كل رفع (paths موجودة)", /push:[\s\S]*paths:/.test(win));

const and = read(".github/workflows/build-android.yml");
ok("workflow الأندرويد: يتجاهل desktop/** (paths-ignore)", /paths-ignore:[\s\S]*"desktop\/\*\*"/.test(and));

const main = read("desktop/main.js");
ok("Electron: عزل السياق وبلا nodeIntegration وبوضع sandbox", main.includes("contextIsolation: true") && main.includes("nodeIntegration: false") && main.includes("sandbox: true"));

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل حرّاس ويندوز نجحت");
