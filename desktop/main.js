// Planner (ويندوز) — المرحلة 0: نافذة فارغة تثبت أن خط الإنتاج يعمل. لا بيانات ولا شاشات بعد.
const { app, BrowserWindow, Menu, shell, protocol, net, ipcMain, safeStorage, dialog, Tray, Notification, nativeImage, screen } = require("electron");
const os = require("node:os");
const { createStore } = require("./store");
const { createNotifier } = require("./notifier");

let win = null; // النافذة الرئيسية (تُستعمل في الحوارات خارج كتلة الإنشاء)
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
// نافذة صغيرة لإدخال كلمة مرور (Electron بلا prompt). تعيد النص أو null عند الإلغاء
function askPassword(parent, title, confirm) {
  return new Promise((resolve) => {
    const w = new BrowserWindow({
      parent,
      modal: !!parent,
      width: 420,
      height: confirm ? 340 : 280,
      resizable: false,
      minimizable: false,
      maximizable: false,
      title,
      backgroundColor: "#ffffff",
      webPreferences: { preload: path.join(__dirname, "prompt-preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    w.removeMenu();
    let done = false;
    const onRes = (e, v) => {
      if (e.sender === w.webContents) finish(typeof v === "string" ? v : null);
    };
    const finish = (v) => {
      if (done) return;
      done = true;
      ipcMain.removeListener("prompt:result", onRes);
      if (!w.isDestroyed()) w.destroy();
      resolve(v);
    };
    ipcMain.on("prompt:result", onRes);
    w.on("closed", () => finish(null));
    w.loadFile(path.join(__dirname, "prompt.html"), { query: { t: title, c: confirm ? "1" : "0" } });
  });
}
const p2 = (n) => String(n).padStart(2, "0");
async function exportFlow() {
  const parent = BrowserWindow.getFocusedWindow() ?? win ?? undefined;
  const pw = await askPassword(parent, "تصدير نسخة مشفّرة: اختر كلمة مرور للنسخة", true);
  if (pw == null) return;
  let text;
  try {
    text = getStore().exportPortable(pw);
  } catch (e) {
    dialog.showErrorBox("تعذّر التصدير", String(e.message ?? e));
    return;
  }
  const d = new Date();
  const r = await dialog.showSaveDialog(parent, {
    defaultPath: path.join(app.getPath("documents"), `Planner-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.plannerbak`),
    filters: [{ name: "نسخة Planner", extensions: ["plannerbak"] }],
  });
  if (r.canceled || !r.filePath) return;
  fs.writeFileSync(r.filePath, text);
  await dialog.showMessageBox(parent, { type: "info", message: "حُفظت النسخة المشفّرة", detail: `${r.filePath}\n\nاحتفظ بكلمة المرور: لا يمكن فتح النسخة بدونها، ولا استرجاعها إن ضاعت.` });
}
async function importFlow() {
  const parent = BrowserWindow.getFocusedWindow() ?? win ?? undefined;
  const pick = await dialog.showOpenDialog(parent, { title: "اختر ملف النسخة المشفّرة", filters: [{ name: "نسخة Planner", extensions: ["plannerbak"] }], properties: ["openFile"] });
  if (pick.canceled || !pick.filePaths[0]) return;
  let text;
  try {
    if (fs.statSync(pick.filePaths[0]).size > 500 * 1024 * 1024) throw new Error("الملف كبير جدًا");
    text = fs.readFileSync(pick.filePaths[0], "utf8");
  } catch (e) {
    dialog.showErrorBox("تعذّرت القراءة", String(e.message ?? e));
    return;
  }
  const pw = await askPassword(parent, "كلمة مرور النسخة", false);
  if (pw == null) return;
  let info;
  try {
    info = getStore().inspectPortable(text, pw);
  } catch (e) {
    dialog.showErrorBox("تعذّر فتح النسخة", String(e.message ?? e));
    return;
  }
  const ok = await dialog.showMessageBox(parent, {
    type: "warning",
    buttons: ["استيراد", "إلغاء"],
    defaultId: 1,
    cancelId: 1,
    message: `استيراد النسخة المؤرخة ${new Date(info.at).toLocaleString("ar")}؟`,
    detail: "ستُستبدل بيانات البرنامج الحالية. تُحفظ نسخة منها أولًا في «المستندات/Planner-Backups/before-import-…»، ثم يُعاد تشغيل البرنامج.\nقفل البرنامج وجلسة الدخول على هذا الجهاز يبقيان كما هما.",
  });
  if (ok.response !== 0) return;
  for (const w of BrowserWindow.getAllWindows()) w.destroy();
  try {
    getStore().importPortable(text, pw, backupRoot());
  } catch (e) {
    dialog.showErrorBox("فشل الاستيراد", `${e.message ?? e}`);
  }
  app.relaunch();
  app.exit(0);
}
// نوافذ العرض (ملف مريض في نافذة ثانية): قراءة فقط. كل متجر يُحفظ كاملًا في ملف واحد، فلو كتبت نافذتان لضاع تعديل إحداهما.
// الكاتب الوحيد هو النافذة الرئيسية؛ ونبلّغ نوافذ العرض بكل مفتاح يُحفظ لتعيد قراءته.
const VIEWER_MAX = 5;
const viewers = new Map(); // معرّف المريض ← النافذة
const viewerIds = new Set(); // webContents.id لنوافذ العرض
const VIEWER_BLOCKED = new Set(["widgets:locked", "kv:set", "kv:remove", "secret:set", "secret:delete", "notify:schedule", "notify:cancel", "notify:cancelAll", "window:openPatient"]);
const PATIENT_ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
// ودجت سطح المكتب (ساعة، صلاة، مواعيد): نوافذ صغيرة بلا إطار «للعرض فقط» تعامَل معاملة نوافذ العرض (تُرفض كتابتها)
const widgets = new Map(); // النوع ← النافذة
const notifyViewers = (key) => {
  for (const w of [...viewers.values(), ...widgets.values()]) if (!w.isDestroyed()) w.webContents.send("kv:changed", key);
};
// الافتراضي «مقفل» حتى تبلّغ النافذة الرئيسية بأنها مفتوحة، فلا تظهر أسماء مرضى قبل فتح القفل
let appLocked = true;
const closeViewers = () => {
  for (const w of [...viewers.values()]) if (!w.isDestroyed()) w.destroy();
  viewers.clear();
  viewerIds.clear();
};
const handle = (ch, fn) =>
  ipcMain.handle(ch, (e, ...a) => {
    if (!(e.senderFrame?.url ?? "").startsWith("app://planner/")) throw new Error("مصدر غير موثوق");
    if (viewerIds.has(e.sender.id) && VIEWER_BLOCKED.has(ch)) return ch === "secret:delete" ? false : undefined;
    return fn(...a);
  });
handle("kv:get", (k) => getStore().get(k));
handle("kv:set", (k, v) => {
  const r = getStore().set(k, v);
  notifyViewers(k);
  return r;
});
handle("kv:remove", (k) => {
  const r = getStore().remove(k);
  notifyViewers(k);
  return r;
});
handle("secret:get", (k) => getStore().secretGet(k));
handle("secret:set", (k, v) => getStore().secretSet(k, v));
handle("secret:delete", (k) => getStore().secretDelete(k));
// حالة القفل: تُقبل من النافذة الرئيسية وحدها، وتُبثّ لنوافذ الودجت (المواعيد تُخفى أثناء القفل)
const broadcastLock = () => {
  for (const w of widgets.values()) if (!w.isDestroyed()) w.webContents.send("widgets:lockChanged", appLocked);
};
ipcMain.handle("widgets:locked", (e, v) => {
  if (!(e.senderFrame?.url ?? "").startsWith("app://planner/")) throw new Error("مصدر غير موثوق");
  if (!win || e.sender.id !== win.webContents.id) return false;
  const next = v !== false;
  if (next !== appLocked) {
    appLocked = next;
    broadcastLock();
  }
  return true;
});
handle("widgets:getLocked", () => appLocked);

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
  // إعدادات المستخدم: البقاء في الخلفية (للتذكيرات) والتشغيل مع ويندوز
  const cfgPath = () => path.join(app.getPath("userData"), "config.json");
  const readCfg = () => {
    try {
      return { background: false, widgets: {}, ...JSON.parse(fs.readFileSync(cfgPath(), "utf8")) };
    } catch {
      return { background: false, widgets: {} };
    }
  };
  let cfg = { background: false, widgets: {} };
  const writeCfg = () => {
    try {
      fs.writeFileSync(cfgPath(), JSON.stringify(cfg));
    } catch (e) {
      console.error("[planner] config:", e);
    }
  };
  let quitting = false;
  let tray = null;
  const showWin = () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    } else create();
  };
  const syncTray = () => {
    if (cfg.background && !tray) {
      const iconPath = app.isPackaged ? path.join(process.resourcesPath, "icon.png") : path.join(__dirname, "build", "icon.png");
      tray = new Tray(nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 }));
      tray.setToolTip("Planner");
      tray.setContextMenu(Menu.buildFromTemplate([{ label: "فتح Planner", click: showWin }, { type: "separator" }, { label: "خروج", click: () => app.quit() }]));
      tray.on("click", showWin);
    } else if (!cfg.background && tray) {
      tray.destroy();
      tray = null;
    }
  };
  const startHidden = () => cfg.background && process.argv.includes("--hidden");

  // التذكيرات: تُجدول في الواجهة (expo-notifications) وتُعرض من هنا حتى والنافذة مخفية
  const diag = { ticks: 0, lastTickAt: null, lastTryAt: null, lastShownAt: null, lastError: null };
  let notifier = null;
  const getNotifier = () =>
    (notifier ??= createNotifier({
      load: () => getStore().secretGet("dp.notifs.v1"),
      save: (s) => getStore().secretSet("dp.notifs.v1", s),
      show: (i) => {
        diag.lastTryAt = Date.now();
        if (!Notification.isSupported()) {
          diag.lastError = "Notification.isSupported() = false";
          return;
        }
        try {
          const n = new Notification({ title: i.title, body: i.body });
          n.on("click", showWin);
          n.on("failed", (_e, err) => { diag.lastError = String(err); });
          n.show();
          diag.lastShownAt = Date.now();
        } catch (e) {
          diag.lastError = String(e);
        }
      },
    }));
  handle("notify:schedule", (i) => getNotifier().schedule(i));
  handle("notify:cancel", (id) => getNotifier().cancel(id));
  handle("notify:cancelAll", () => getNotifier().cancelAll());
  handle("notify:list", () => getNotifier().list());
  // تشخيص ويندوز (للقراءة فقط): حالة الإشعارات وإشعار تجريبي فوري
  handle("diag:info", () => {
    const list = getNotifier().list();
    return {
      supported: Notification.isSupported(),
      appId: "com.doctorplanner.desktop",
      electron: process.versions.electron,
      scheduled: list.length,
      nextAt: list.length ? Math.min(...list.map((x) => x.at)) : null,
      ticks: diag.ticks,
      lastTickAt: diag.lastTickAt,
      lastTryAt: diag.lastTryAt,
      lastShownAt: diag.lastShownAt,
      lastError: diag.lastError,
      now: Date.now(),
    };
  });
  handle("diag:test", () =>
    new Promise((resolve) => {
      if (!Notification.isSupported()) return resolve({ supported: false, shown: false, failed: null });
      const r = { supported: true, shown: false, failed: null };
      const n = new Notification({ title: "Planner", body: "إشعار تجريبي — إن رأيته فالإشعارات تعمل" });
      n.on("show", () => { r.shown = true; });
      n.on("failed", (_e, err) => { r.failed = String(err); });
      n.on("click", showWin);
      n.show();
      setTimeout(() => resolve(r), 1500);
    }),
  );

  // نافذة ثانية «عرض فقط» لملف مريض (تُفتح من النافذة الرئيسية)
  handle("window:openPatient", (id) => {
    if (typeof id !== "string" || !PATIENT_ID_RE.test(id)) throw new Error("معرّف غير صالح");
    const ex = viewers.get(id);
    if (ex && !ex.isDestroyed()) {
      if (ex.isMinimized()) ex.restore();
      ex.focus();
      return true;
    }
    if (viewers.size >= VIEWER_MAX) throw new Error("نوافذ كثيرة مفتوحة، أغلق بعضها");
    const v = new BrowserWindow({
      width: 920,
      height: 720,
      minWidth: 640,
      minHeight: 480,
      title: "Planner — عرض ملف",
      backgroundColor: "#f4f4f4",
      autoHideMenuBar: true,
      webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, additionalArguments: ["--planner-viewer"] },
    });
    const wcId = v.webContents.id;
    viewerIds.add(wcId);
    viewers.set(id, v);
    v.on("closed", () => {
      viewerIds.delete(wcId);
      if (viewers.get(id) === v) viewers.delete(id);
    });
    v.webContents.on("will-navigate", (e) => e.preventDefault());
    v.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https:\/\//.test(url)) void shell.openExternal(url);
      return { action: "deny" };
    });
    v.loadURL(`app://planner/clinic/patient/${id}`);
    return true;
  });
  handle("window:closeViewers", () => {
    closeViewers();
    return true;
  });
  // من نافذة العرض: «تعديل» يعيدك إلى النافذة الرئيسية على ملف المريض نفسه
  handle("window:editInMain", (id) => {
    if (typeof id !== "string" || !PATIENT_ID_RE.test(id)) throw new Error("معرّف غير صالح");
    showWin();
    win?.webContents.send("planner:navigate", `/clinic/patient/${id}`);
    return true;
  });


  // ودجت سطح المكتب: كل واحد نافذة مستقلة (تُشغَّل وتُغلق وحدها) بموضع محفوظ. قراءة فقط، تتحدّث بـkv:changed
  const WIDGETS = {
    clock: { label: "الساعة", w: 260, h: 120 },
    prayer: { label: "الصلاة", w: 340, h: 200 },
    appts: { label: "المواعيد التالية", w: 300, h: 230 },
  };
  const WIDGET_CSS = "html,body,#root,#root>div{background:transparent!important}body{-webkit-app-region:drag;user-select:none;overflow:hidden}";
  const savedPos = (kind) => {
    const c = cfg.widgets?.[kind];
    if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.y)) return null;
    // لا نضع نافذة خارج الشاشات (شاشة فُصلت أو تغيّرت دقتها)
    const ok = screen.getAllDisplays().some((d) => c.x >= d.workArea.x - 20 && c.y >= d.workArea.y - 20 && c.x < d.workArea.x + d.workArea.width - 40 && c.y < d.workArea.y + d.workArea.height - 40);
    return ok ? { x: Math.round(c.x), y: Math.round(c.y) } : null;
  };
  const defaultPos = (kind) => {
    const wa = screen.getPrimaryDisplay().workArea;
    const order = Object.keys(WIDGETS);
    let y = wa.y + 16;
    for (const k of order) {
      if (k === kind) break;
      y += WIDGETS[k].h + 12;
    }
    return { x: wa.x + wa.width - WIDGETS[kind].w - 16, y };
  };
  const createWidget = (kind) => {
    const def = WIDGETS[kind];
    if (!def || widgets.has(kind)) return;
    const pos = savedPos(kind) ?? defaultPos(kind);
    const v = new BrowserWindow({
      ...pos,
      width: def.w,
      height: def.h,
      frame: false,
      transparent: true,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      show: false,
      title: `Planner — ${def.label}`,
      backgroundColor: "#00000000",
      webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, additionalArguments: ["--planner-viewer", `--planner-widget=${kind}`] },
    });
    const wcId = v.webContents.id;
    viewerIds.add(wcId);
    widgets.set(kind, v);
    let t = null;
    v.on("moved", () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (v.isDestroyed()) return;
        const [x, y] = v.getPosition();
        cfg.widgets = { ...cfg.widgets, [kind]: { ...cfg.widgets?.[kind], on: true, x, y } };
        writeCfg();
      }, 400);
    });
    v.on("closed", () => {
      clearTimeout(t);
      viewerIds.delete(wcId);
      if (widgets.get(kind) === v) widgets.delete(kind);
    });
    v.webContents.on("did-finish-load", () => {
      void v.webContents.insertCSS(WIDGET_CSS);
      v.webContents.send("widgets:lockChanged", appLocked);
    });
    v.webContents.on("will-navigate", (e) => e.preventDefault());
    v.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    v.once("ready-to-show", () => v.showInactive());
    setTimeout(() => { if (!v.isDestroyed()) v.showInactive(); }, 8000);
    v.loadURL("app://planner/widget");
  };
  const setWidget = (kind, on) => {
    if (!WIDGETS[kind]) return;
    cfg.widgets = { ...cfg.widgets, [kind]: { ...cfg.widgets?.[kind], on: !!on } };
    writeCfg();
    if (on) createWidget(kind);
    else {
      const w = widgets.get(kind);
      if (w && !w.isDestroyed()) w.destroy();
    }
  };
  const syncWidgets = () => {
    for (const k of Object.keys(WIDGETS)) if (cfg.widgets?.[k]?.on) createWidget(k);
  };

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
        additionalArguments: [...(SHOT ? ["--planner-shot"] : []), ...(E2E ? ["--planner-e2e"] : []), ...(E2E && E2E_STEP === "3" ? ["--planner-fresh"] : [])],
      },
    });
    // لا وميض أبيض: تظهر النافذة بعد أول رسم (ومهلة احتياطية)
    win.once("ready-to-show", () => {
      if (!startHidden()) win?.show();
    });
    setTimeout(() => {
      if (!startHidden()) win?.show();
    }, 8000);
    win.on("close", (e) => {
      if (cfg.background && !quitting && !SHOT && !E2E) {
        e.preventDefault();
        win.hide();
      }
    });
    // قائمة مخفية تظهر بالضغط على Alt
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        {
          label: "Planner",
          submenu: [
            { label: "استعادة من نسخة احتياطية…", click: () => void restoreFlow() },
            {
              label: "البقاء في الخلفية عند إغلاق النافذة (لتصل التذكيرات)",
              type: "checkbox",
              checked: cfg.background,
              click: (mi) => {
                cfg.background = mi.checked;
                writeCfg();
                syncTray();
              },
            },
            {
              label: "تشغيل Planner مع ويندوز",
              type: "checkbox",
              checked: app.getLoginItemSettings().openAtLogin,
              click: (mi) => app.setLoginItemSettings({ openAtLogin: mi.checked, args: mi.checked ? ["--hidden"] : [] }),
            },
            {
              label: "ودجت سطح المكتب",
              submenu: Object.keys(WIDGETS).map((k) => ({
                label: WIDGETS[k].label,
                type: "checkbox",
                checked: !!cfg.widgets?.[k]?.on,
                click: (mi) => setWidget(k, mi.checked),
              })),
            },
            { type: "separator" },
            { label: "تصدير نسخة مشفّرة بكلمة مرور…", click: () => void exportFlow() },
            { label: "استيراد نسخة مشفّرة…", click: () => void importFlow() },
            { label: "فتح مجلد النسخ الاحتياطية", click: () => { fs.mkdirSync(backupRoot(), { recursive: true }); void shell.openPath(backupRoot()); } },
            { type: "separator" },
            { role: "quit", label: "خروج" },
          ],
        },
      ]),
    );
    if (fs.existsSync(path.join(WEB, "index.html"))) win.loadURL("app://planner/"); // الصفحة الرئيسية العامة (/)
    else win.loadFile(path.join(__dirname, "index.html"));
    // لا تنقّل خارج الصفحة المحلية: الروابط الخارجية تُفتح في المتصفح
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https:\/\//.test(url)) void shell.openExternal(url);
      return { action: "deny" };
    });
    if (SHOT) void shoot(win);
    if (E2E) void require("./e2e").run({ win, app, getStore, backupRoot, dir: E2E, step: E2E_STEP, safeStorage });
    win.on("closed", () => {
      closeViewers();
      win = null;
      appLocked = true;
      // الودجت نوافذ تابعة: إغلاق الرئيسية الفعلي (لا الإخفاء في الخلفية) ينهي البرنامج كله
      if (!SHOT && !E2E) app.quit();
    });
  };

  app.on("second-instance", showWin);
  app.on("before-quit", () => {
    quitting = true;
  });
  app.whenReady().then(() => {
    app.setAppUserModelId("com.doctorplanner.desktop"); // لازم لإشعارات ويندوز
    protocol.handle("app", serve);
    cfg = readCfg();
    syncTray();
    if (!SHOT && !E2E) setInterval(() => { try { diag.ticks++; diag.lastTickAt = Date.now(); getNotifier().tick(); } catch (e) { diag.lastError = String(e); console.error("[planner] notify:", e); } }, 20 * 1000);
    if (!SHOT && !E2E) {
      setTimeout(runBackup, 30 * 1000);
      setInterval(runBackup, 6 * 60 * 60 * 1000);
      app.on("before-quit", runBackup);
    }
    create();
    if (!SHOT && !E2E) syncWidgets();
  });
  app.on("window-all-closed", () => app.quit());
}
