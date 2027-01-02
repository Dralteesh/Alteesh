/** node scripts/tests/desktop/test-pwa.js */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pwa-"));
fs.writeFileSync(path.join(dir, "index.html"), "<html><head></head><body></body></html>");
fs.writeFileSync(path.join(dir, "app.js"), "1");
const build = () => {
  execFileSync("node", [path.join(__dirname, "../..", "make-pwa.js"), dir]);
  return fs.readFileSync(path.join(dir, "sw.js"), "utf8");
};
let failed = 0;
const ok = (n, c) => {
  if (!c) failed++;
  console.log(`${c ? "✓" : "✗"} ${n}`);
};
const a = build();
ok("قائمة الملفات", a.includes('"/app.js"') && a.includes('"/"') && !a.includes('"/index.html"'));
ok("إعادة البناء لا تغيّر النسخة ولا تكرر الوسوم", build() === a && fs.readFileSync(path.join(dir, "index.html"), "utf8").split("manifest.webmanifest").length === 2);
fs.writeFileSync(path.join(dir, "app.js"), "2");
ok("تغيّر ملف = نسخة جديدة", build() !== a);
fs.rmSync(dir, { recursive: true });
process.exit(failed ? 1 : 0);
