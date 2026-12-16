// Planner (ويندوز) — المرحلة 0: نافذة فارغة تثبت أن خط الإنتاج يعمل. لا بيانات ولا شاشات بعد.
const { app, BrowserWindow, Menu, shell, protocol, net, ipcMain, safeStorage, dialog } = require("electron");
const os = require("node:os");
const { createStore } = require("./store");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

// موجّه Expo يحتاج مسارات جذرية، ولا يعمل مع file://
const WEB = path.join(__dirname, "web");
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const serve = (req) => {
  const file = path.join(WEB, decodeURIComponent(new URL(req.url).pathname));
  const ok = file.startsWith(WEB + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
  return net.fetch(pathToFileURL(ok ? file : path.join(WEB, "index.html")).toString());
};

// وضع اللقطات (لـCI فقط): PLANNER_SHOT=<مجلد> يلتقط صور الشاشات الرئيسية وسجل أخطاء الصفحة ثم يغلق
const SHOT = process.env.PLANNER_SHOT;
const E2E = process.env.PLANNER_E2E_DIR; // اختبار شامل في CI: مجلد بيانات ثابت يشاركه تشغيلان
const E2E_STEP = process.env.PLANNER_E2E_STEP;
const SHOT_ROUTES = ["clinic", "clinic/today", "planner/patients", "planner/money", "clinic/patient/demo-p-001", "clinic/invoices", "clinic/reports", "clinic/settings"];
// في وضع اللقطات: مجلد بيانات مؤقت جديد كل مرة
if (E2E) app.setPath("userData", E2E);
if (SHOT) app.setPath("userData", path.join(os.tmpdir(), `planner-shot-${Date.now()}`));

// التخزين على القرص (المرحلة 2). المفتاح الرئيسي مشفّر بحماية ويندوز، ولا تُقبل الطلبات إلا من صفحات التطبيق
let store = null;
const getStore = () =>
  (store ??= createStore(path.join(app.getPath("userData"), "data"), {
    encrypt: (s) => {
      if (!safeStorage.isEncryptionAvailable()) throw new Error("حماية ويندوز غير متاحة");
      return safeStorage.encryptString(s).toString("base64");
    },
    decrypt: (b) => safeStorage.decryptString(Buffer.from(b, "base64")),
  }));
// نسخة احتياطية تلقائية إلى «المستندات/Planner-Backups» (خارج مجلد البرنامج فتنجو من إعادة التثبيت)
const runBackup = () => {
  try {
    const r = getStore().backupTo(backupRoot());
    if (r.created) console.log("[planner] backup:", r.dir);
  } catch (e) {
    console.error("[planner] backup failed:", e);
  }
};
const backupRoot = () => (E2E ? path.join(E2E, "backups") : path.join(app.getPath("documents"), "Planner-Backups"));
async function restoreFlow() {
  const parent = BrowserWindow.getFocusedWindow() ?? win ?? undefined;
  const pick = await dialog.showOpenDialog(parent, { title: "اختر مجلد النسخة الاحتياطية (باسم التاريخ)", defaultPath: backupRoot(), properties: ["openDirectory"] });
  if (pick.canceled || !pick.filePaths[0]) return;
  const src = pick.filePaths[0];
  let info;
  try {
    info = getStore().inspectBackup(src);
  } catch (e) {
    dialog.showErrorBox("تعذّرت الاستعادة", String(e.message ?? e));
    return;
  }
  const ok = await dialog.showMessageBox(parent, {
    type: "warning",
    buttons: ["استعادة", "إلغاء"],
    defaultId: 1,
    cancelId: 1,
    message: `استعادة النسخة المؤرخة ${new Date(info.at).toLocaleString("ar")}؟`,
    detail: "ستُستبدل بيانات البرنامج الحالية. تُحفظ نسخة منها أولًا في «المستندات/Planner-Backups/before-restore-…»، ثم يُعاد تشغيل البرنامج.\nتعمل الاستعادة على حساب ويندوز نفسه الذي أُخذت منه النسخة.",
  });
  if (ok.response !== 0) return;
  // أغلق النوافذ قبل الاستبدال حتى لا تكتب الواجهة بيانات قديمة فوق المستعادة
  for (const w of BrowserWindow.getAllWindows()) w.destroy();
  try {
    getStore().restoreFrom(src, backupRoot());
  } catch (e) {
    dialog.showErrorBox("فشلت الاستعادة", `${e.message ?? e}\nبياناتك الحالية لم تُمسّ إن ظهرت هذه الرسالة قبل بدء الاستبدال.`);
  }
  app.relaunch();
  app.exit(0);
}
const handle = (ch, fn) =>
  ipcMain.handle(ch, (e, ...a) => {
    if (!(e.senderFrame?.url ?? "").startsWith("app://planner/")) throw new Error("مصدر غير موثوق");
    return fn(...a);
  });
handle("kv:get", (k) => getStore().get(k));
handle("kv:set", (k, v) => getStore().set(k, v));
handle("kv:remove", (k) => getStore().remove(k));
handle("secret:get", (k) => getStore().secretGet(k));
handle("secret:set", (k, v) => getStore().secretSet(k, v));
handle("secret:delete", (k) => getStore().secretDelete(k));

// ملفات النظام (المرحلة 3): حوارات حفظ/فتح وطباعة PDF. كلها من العملية الرئيسية فلا تحتاج الصفحة وصولًا للقرص
const MAX_OPEN = 200 * 1024 * 1024;
handle("files:save", async (name, b64) => {
  if (typeof b64 !== "string") throw new Error("بيانات غير صالحة");
  const r = await dialog.showSaveDialog(BrowserWindow.getFocusedWindow() ?? undefined, { defaultPath: path.basename(String(name)).slice(0, 120) });
  if (r.canceled || !r.filePath) return false;
  fs.writeFileSync(r.filePath, Buffer.from(b64, "base64"));
  return true;
});
handle("files:open", async (opts) => {
  const r = await dialog.showOpenDialog(BrowserWindow.getFocusedWindow() ?? undefined, { properties: opts?.multiple ? ["openFile", "multiSelections"] : ["openFile"] });
  if (r.canceled) return [];
  return r.filePaths.map((p) => {
    if (fs.statSync(p).size > MAX_OPEN) throw new Error("الملف كبير جدًا");
    return { name: path.basename(p), b64: fs.readFileSync(p).toString("base64") };
  });
});
handle("files:printPdf", async (html) => {
  if (typeof html !== "string" || html.length > 20 * 1024 * 1024) throw new Error("HTML غير صالح");
  const tmp = path.join(os.tmpdir(), `planner-print-${Date.now()}.html`);
  fs.writeFileSync(tmp, html);
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, javascript: false } });
  // لا شبكة: الملف المحلي وdata: فقط
  w.webContents.session.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|data):/.test(d.url) }));
  try {
    await w.loadFile(tmp);
    return (await w.webContents.printToPDF({ printBackground: true, pageSize: "A4" })).toString("base64");
  } finally {
    w.destroy();
    fs.rmSync(tmp, { force: true });
  }
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function shoot(win) {
  fs.mkdirSync(SHOT, { recursive: true });
  const log = [];
  const save = () => fs.writeFileSync(path.join(SHOT, "console.txt"), log.join("\n"));
  win.webContents.on("console-message", (...a) => {
    const d = a[0];
    log.push(typeof d?.message === "string" ? `[${d.level}] ${d.message}` : `[${a[1]}] ${a[2]}`);
  });
  win.webContents.on("render-process-gone", (_e, d) => log.push(`!! render-process-gone: ${d.reason}`));
  win.webContents.on("did-fail-load", (_e, code, desc, url) => log.push(`!! did-fail-load ${code} ${desc} ${url}`));
  win.webContents.on("preload-error", (_e, p, err) => log.push(`!! preload-error ${p}: ${err}`));
  win.webContents.session.webRequest.onCompleted((d) => { if (d.statusCode >= 400) log.push(`!! HTTP ${d.statusCode} ${d.url}`); });
  win.webContents.session.webRequest.onErrorOccurred((d) => log.push(`!! request error ${d.error} ${d.url}`));
  const guard = setTimeout(() => { log.push("!! انتهت مهلة اللقطات"); save(); app.exit(1); }, 240000);
  for (const r of SHOT_ROUTES) {
    log.push(`--- ${r}`);
    try {
      await win.loadURL(`app://planner/${r}`);
      await sleep(6000);
      const probe = await win.webContents.executeJavaScript("document.body ? document.body.innerText.trim().slice(0, 160) + ' | html=' + document.documentElement.innerHTML.length : 'no body'").catch((e) => `probe failed: ${e}`);
      log.push(`probe: ${probe}`);
      const img = await win.webContents.capturePage();
      fs.writeFileSync(path.join(SHOT, `${String(SHOT_ROUTES.indexOf(r) + 1).padStart(2, "0")}-${r.replace(/\//g, "_")}.png`), img.toPNG());
    } catch (e) {
      log.push(`!! ${r}: ${e}`);
    }
  }
  clearTimeout(guard);
  save();
  app.quit();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let win = null;

  const create = () => {
    win = new BrowserWindow({
      width: SHOT || E2E ? 1280 : 1100,
      height: SHOT || E2E ? 800 : 720,
      minWidth: 800,
      minHeight: 520,
      title: "Planner",
      backgroundColor: "#f4f4f4",
      show: !!(SHOT || E2E),
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, "preload.js"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        additionalArguments: [...(SHOT ? ["--planner-shot"] : []), ...(E2E ? ["--planner-e2e"] : [])],
      },
    });
    // لا وميض أبيض: تظهر النافذة بعد أول رسم (ومهلة احتياطية)
    win.once("ready-to-show", () => win?.show());
    setTimeout(() => win?.show(), 8000);
    // قائمة مخفية تظهر بالضغط على Alt
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        {
          label: "Planner",
          submenu: [
            { label: "استعادة من نسخة احتياطية…", click: () => void restoreFlow() },
            { label: "فتح مجلد النسخ الاحتياطية", click: () => { fs.mkdirSync(backupRoot(), { recursive: true }); void shell.openPath(backupRoot()); } },
            { type: "separator" },
            { role: "quit", label: "خروج" },
          ],
        },
      ]),
    );
    if (fs.existsSync(path.join(WEB, "index.html"))) win.loadURL("app://planner/clinic");
    else win.loadFile(path.join(__dirname, "index.html"));
    // لا تنقّل خارج الصفحة المحلية: الروابط الخارجية تُفتح في المتصفح
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https:\/\//.test(url)) void shell.openExternal(url);
      return { action: "deny" };
    });
    if (SHOT) void shoot(win);
    if (E2E) void require("./e2e").run({ win, app, getStore, backupRoot, dir: E2E, step: E2E_STEP, safeStorage });
    win.on("closed", () => (win = null));
  };

  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(() => {
    protocol.handle("app", serve);
    if (!SHOT && !E2E) {
      setTimeout(runBackup, 30 * 1000);
      setInterval(runBackup, 6 * 60 * 60 * 1000);
      app.on("before-quit", runBackup);
    }
    create();
  });
  app.on("window-all-closed", () => app.quit());
}
