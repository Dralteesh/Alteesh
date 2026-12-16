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


// ===== المرحلة 3: بدائل الملفات (شغّالة في Node بجسر وهمي) =====
const kvMem = new Map<string, string>();
const saved: { name: string; b64: string }[] = [];
let nextOpen: { name: string; b64: string }[] = [];
(globalThis as any).planner = {
  kv: { get: async (k: string) => kvMem.get(k) ?? null, set: async (k: string, v: string) => void kvMem.set(k, v), remove: async (k: string) => void kvMem.delete(k) },
  files: { save: async (name: string, b64: string) => (saved.push({ name, b64 }), true), open: async () => nextOpen, printPdf: async () => Buffer.from("%PDF-fake").toString("base64") },
};
const req = createRequire(join(process.cwd(), "x.js"));
const FS = req("./src/web/fileSystemLegacy.js");
const Share = req("./src/web/sharing.js");
const Picker = req("./src/web/documentPicker.js");
const Print = req("./src/web/print.js");
const asyncDone = (async () => {
  await FS.writeAsStringAsync("cache://a.json", '{"اسم":"مريض"}');
  ok("fs: نص UTF-8 ذهاب وإياب", (await FS.readAsStringAsync("cache://a.json")) === '{"اسم":"مريض"}');
  await FS.writeAsStringAsync("cache://b.bin", Buffer.from([0, 255, 7, 128]).toString("base64"), { encoding: "base64" });
  ok("fs: base64 ذهاب وإياب", (await FS.readAsStringAsync("cache://b.bin", { encoding: "base64" })) === Buffer.from([0, 255, 7, 128]).toString("base64"));
  await FS.writeAsStringAsync("doc://photos/1.jpg", "AAA");
  ok("fs: doc:// يُكتب على القرص عبر الجسر", kvMem.size === 1 && [...kvMem.keys()][0].startsWith("dp.file."));
  ok("fs: doc:// لا يُكتب في cache://", !(await FS.getInfoAsync("cache://photos/1.jpg")).exists);
  await FS.deleteAsync("doc://photos/1.jpg");
  ok("fs: حذف doc:// من القرص", kvMem.size === 0 && !(await FS.getInfoAsync("doc://photos/1.jpg")).exists);
  await FS.moveAsync({ from: "cache://a.json", to: "cache://c.json" });
  ok("fs: نقل ملف", !(await FS.getInfoAsync("cache://a.json")).exists && (await FS.getInfoAsync("cache://c.json")).exists);
  await Share.shareAsync("cache://c.json");
  ok("مشاركة: تفتح «حفظ باسم» بالاسم والمحتوى", saved.length === 1 && saved[0].name === "c.json" && Buffer.from(saved[0].b64, "base64").toString() === '{"اسم":"مريض"}');
  nextOpen = [{ name: "نسخة.json", b64: Buffer.from('{"x":1}').toString("base64") }];
  const pk = await Picker.getDocumentAsync({});
  ok("اختيار ملف: يقرأه الكود كما على الهاتف", !pk.canceled && pk.assets[0].name === "نسخة.json" && (await FS.readAsStringAsync(pk.assets[0].uri)) === '{"x":1}');
  nextOpen = [];
  ok("اختيار ملف: الإلغاء", (await Picker.getDocumentAsync({})).canceled === true);
  const pr = await Print.printToFileAsync({ html: "<p>x</p>" });
  ok("طباعة PDF: ملف يمكن قراءته", (await FS.readAsStringAsync(pr.uri, { encoding: "base64" })) === Buffer.from("%PDF-fake").toString("base64"));
  // ===== المرحلة 5: قفل كلمة المرور =====
  const Lock = req("./src/web/lockCore.js");
  const { record, recoveryCode } = await Lock.createRecord("كلمة-سر-123");
  ok("قفل: رمز الاسترداد بصيغة XXXX-XXXX-XXXX", /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/.test(recoveryCode));
  ok("قفل: كلمة المرور الصحيحة تفتح (ويدعم العربية)", (await Lock.verifyPassword(record, "كلمة-سر-123")) === true);
  ok("قفل: الخاطئة ترفض", (await Lock.verifyPassword(record, "كلمة-سر-124")) === false && (await Lock.verifyPassword(record, "")) === false);
  ok("قفل: رمز الاسترداد يعمل بأي حالة أحرف وبلا شرطات", (await Lock.verifyRecovery(record, recoveryCode.toLowerCase().replace(/-/g, " "))) === true && (await Lock.verifyRecovery(record, "AAAA-AAAA-AAAA")) === false);
  ok("قفل: السجل لا يحوي كلمة المرور ولا الرمز", !JSON.stringify(record).includes("سر") && !JSON.stringify(record).includes(recoveryCode.replace(/-/g, "")));
  const next = await Lock.withNewPassword(record, "جديدة-456");
  ok("قفل: تغيير كلمة المرور يُبقي رمز الاسترداد صالحًا ويُبطل القديمة", (await Lock.verifyPassword(next, "جديدة-456")) && !(await Lock.verifyPassword(next, "كلمة-سر-123")) && (await Lock.verifyRecovery(next, recoveryCode)));
  let short = false;
  try { await Lock.createRecord("12345"); } catch { short = true; }
  ok("قفل: كلمة مرور قصيرة (<6) مرفوضة", short && Lock.checkPassword("12345") !== null && Lock.checkPassword("123456") === null);
  let t = 1000;
  const lim = Lock.createLimiter(() => t);
  for (let i = 0; i < 4; i++) lim.fail();
  const free4 = lim.waitMs() === 0;
  lim.fail();
  const w5 = lim.waitMs();
  t += 30000;
  lim.fail();
  ok("قفل: تأخير بعد 5 محاولات خاطئة (30ث ثم يتضاعف) ويُصفَّر عند النجاح", free4 && w5 === 30000 && lim.waitMs() === 60000 && (lim.ok(), lim.waitMs() === 0));
})();
const metroSrc = read("metro.config.js");
ok("metro: البدائل الأربعة مفعّلة للويب فقط", ["expo-file-system/legacy", "expo-sharing", "expo-document-picker", "expo-print"].every((m) => metroSrc.includes(`"${m}"`)) && metroSrc.includes('platform === "web"'));
ok("main.js: حوارات الملفات وطباعة PDF بلا شبكة", mainSrc.includes("showSaveDialog") && mainSrc.includes("showOpenDialog") && mainSrc.includes("printToPDF") && mainSrc.includes("onBeforeRequest"));


// ===== المرحلة 4: النسخ الاحتياطي الدوري =====
const bdir = mkdtempSync(join(tmpdir(), "planner-data-"));
const broot = join(mkdtempSync(join(tmpdir(), "planner-bk-")), "Planner-Backups");
const bs = createStore(bdir, fake);
ok("نسخ احتياطي: لا شيء للنسخ يعني لا نسخة", bs.backupTo(broot).created === false);
bs.set("dp.clinic.v1", "enc2:A");
bs.secretSet("master", "m");
const t0 = new Date(2026, 11, 16, 10, 0, 0);
const r1 = bs.backupTo(broot, { now: t0 });
ok("نسخ احتياطي: أول نسخة تُنشأ بملفاتها والبيان", r1.created === true && readdirSync(r1.dir).includes("MANIFEST.json") && readdirSync(r1.dir).includes("secrets.json") && readdirSync(r1.dir).filter((f: string) => f.endsWith(".kv")).length === 1);
ok("نسخ احتياطي: تُتخطّى إن لم يتغيّر شيء", bs.backupTo(broot, { now: new Date(2026, 11, 16, 16, 0, 0) }).reason === "unchanged");
bs.set("dp.clinic.v1", "enc2:B");
ok("نسخ احتياطي: نسخة جديدة بعد التغيير", bs.backupTo(broot, { now: new Date(2026, 11, 16, 22, 0, 0) }).created === true);
const copy = readdirSync(readdirSync(broot).length ? join(broot, readdirSync(broot).sort()[0]) : broot).find((f: string) => f.endsWith(".kv"))!;
ok("نسخ احتياطي: القديمة تحتفظ بالقيمة القديمة", readFileSync(join(broot, readdirSync(broot).sort()[0], copy), "utf8") === "enc2:A");
for (let i = 0; i < 20; i++) { bs.set("dp.clinic.v1", "enc2:v" + i); bs.backupTo(broot, { keep: 5, now: new Date(2026, 11, 17, 0, i, 0) }); }
ok("نسخ احتياطي: يُحتفظ بآخر 5 فقط", readdirSync(broot).filter((d: string) => !d.endsWith(".partial")).length === 5);
ok("نسخ احتياطي: لا مجلدات جزئية متبقية", !readdirSync(broot).some((d: string) => d.endsWith(".partial")));
// ===== الاستعادة من نسخة احتياطية =====
const rdir = mkdtempSync(join(tmpdir(), "planner-rdata-"));
const rroot = join(mkdtempSync(join(tmpdir(), "planner-rbk-")), "Planner-Backups");
const rs = createStore(rdir, fake);
rs.set("dp.clinic.v1", "enc2:قديم");
rs.secretSet("master", "key-1");
const bk = rs.backupTo(rroot, { now: new Date(2026, 11, 16, 9, 0, 0) });
rs.set("dp.clinic.v1", "enc2:جديد-تالف");
rs.secretSet("master", "key-2");
ok("استعادة: inspectBackup يقرأ تاريخ النسخة وملفاتها", rs.inspectBackup(bk.dir).files.length === 2 && typeof rs.inspectBackup(bk.dir).at === "string");
const rr = rs.restoreFrom(bk.dir, rroot, { now: new Date(2026, 11, 16, 11, 0, 0) });
ok("استعادة: البيانات والسر يعودان للنسخة", rs.get("dp.clinic.v1") === "enc2:قديم" && rs.secretGet("master") === "key-1" && rr.restored === 2);
ok("استعادة: الحالة قبلها محفوظة في before-restore", !!rr.safety && rr.safety.includes("before-restore-") && readdirSync(rr.safety).some((f: string) => f.endsWith(".kv")) && readFileSync(join(rr.safety, readdirSync(rr.safety).find((f: string) => f.endsWith(".kv"))!), "utf8") === "enc2:جديد-تالف");
ok("استعادة: لا ملفات .restore مؤقتة", !readdirSync(rdir).some((f: string) => f.endsWith(".restore")));
const kvf = readdirSync(bk.dir).find((f: string) => f.endsWith(".kv"))!;
writeFileSync(join(bk.dir, kvf), "عُبث به");
ok("استعادة: نسخة معدَّلة تُرفض ولا تمسّ البيانات", bad(() => rs.restoreFrom(bk.dir, rroot)) && rs.get("dp.clinic.v1") === "enc2:قديم");
ok("استعادة: مجلد بلا بيان يُرفض برسالة مفهومة", bad(() => rs.inspectBackup(rroot)));
ok("main.js: الاستعادة تغلق النوافذ قبل الاستبدال", /destroy\(\)[\s\S]{0,200}restoreFrom/.test(mainSrc));
ok("e2e.js: ملف الاختبار الشامل مغلَّف ومربوط بـmain.js", (desk.build.files as string[]).includes("e2e.js") && mainSrc.includes('require("./e2e")') && mainSrc.includes("!SHOT && !E2E"));
ok("workflow: اختبار شامل بتشغيلين ويفشل البناء إن فشل فحص", read(".github/workflows/build-windows.yml").includes("E2E run 2") && read(".github/workflows/build-windows.yml").includes("E2E FAILED"));
const seedSrc = read("src/lib/webSeed.web.ts");
ok("البذرة التجريبية لوضعي CI فقط (لا تُحمَّل للمستخدم العادي)", /if \(planner\?\.shot \|\| planner\?\.e2e\) \{\s*let pending/.test(seedSrc));
ok("main.js: النسخ الدوري خارج وضع اللقطات وفي المستندات", mainSrc.includes("Planner-Backups") && mainSrc.includes("if (!SHOT && !E2E)") && mainSrc.includes('app.on("before-quit", runBackup)'));
ok("supabase.web.ts: الجلسة عبر جسر الأسرار", read("src/lib/supabase.web.ts").includes("planner?.secret"));

asyncDone.then(() => {
if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل حرّاس ويندوز نجحت");
});
