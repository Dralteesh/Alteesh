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


// ===== المرحلة 2: التخزين على القرص =====
import { createRequire } from "node:module";
import { mkdtempSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const { createStore } = createRequire(join(process.cwd(), "x.js"))("./desktop/store.js");
const fake = { encrypt: (s: string) => Buffer.from("E:" + s).toString("base64"), decrypt: (b: string) => Buffer.from(b, "base64").toString().slice(2) };
const dir = mkdtempSync(join(tmpdir(), "planner-store-"));
const st = createStore(dir, fake);
ok("مفتاح غير موجود يعيد null", st.get("dp.clinic.v1") === null);
st.set("dp.clinic.v1", "enc2:بيانات");
ok("ذهاب وإياب (UTF-8)", st.get("dp.clinic.v1") === "enc2:بيانات");
st.set("dp.clinic.v1", "v2");
ok("الكتابة فوق قيمة قديمة", st.get("dp.clinic.v1") === "v2");
ok("لا ملفات مؤقتة متبقية", !readdirSync(dir).some((f: string) => f.endsWith(".tmp")));
ok("البقاء بعد إعادة الفتح (نسخة جديدة على المجلد نفسه)", createStore(dir, fake).get("dp.clinic.v1") === "v2");
st.remove("dp.clinic.v1");
st.remove("dp.clinic.v1");
ok("الحذف (ومرتان بلا خطأ)", st.get("dp.clinic.v1") === null);
const bad = (f: () => unknown) => { try { f(); return false; } catch { return true; } };
ok("مفاتيح خطرة مرفوضة", bad(() => st.set("../x", "1")) && bad(() => st.get("a/b")) && bad(() => st.get("")) && bad(() => st.get("a b")));
ok("قيمة غير نصية مرفوضة", bad(() => st.set("k", 5 as never)));
st.secretSet("master", "سر-123");
ok("سر: ذهاب وإياب", st.secretGet("master") === "سر-123");
ok("السر لا يظهر نصًا صريحًا على القرص", !readFileSync(join(dir, "secrets.json"), "utf8").includes("123"));
ok("سر غير موجود يعيد null", st.secretGet("nope") === null);
st.secretDelete("master");
ok("حذف السر", st.secretGet("master") === null);
writeFileSync(join(dir, "secrets.json"), "{نصف ملف");
ok("ملف أسرار تالف يرمي خطأ ولا يُعامَل كفارغ (حماية المفتاح الرئيسي)", bad(() => st.secretGet("master")) && bad(() => st.secretSet("master", "x")));
const mainSrc = read("desktop/main.js");
ok("main.js: IPC لا يقبل إلا app://planner وsafeStorage", mainSrc.includes('"app://planner/"') && mainSrc.includes("safeStorage.encryptString"));
ok("store.js ضمن ملفات التغليف", (desk.build.files as string[]).includes("store.js"));

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل حرّاس ويندوز نجحت");
