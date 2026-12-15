// Planner (ويندوز) — المرحلة 0: نافذة فارغة تثبت أن خط الإنتاج يعمل. لا بيانات ولا شاشات بعد.
const { app, BrowserWindow, Menu, shell, protocol, net } = require("electron");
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
const SHOT_ROUTES = ["clinic", "clinic/today", "planner/patients", "planner/money", "clinic/patient/demo-p-001", "clinic/invoices", "clinic/reports", "clinic/settings"];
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
  const guard = setTimeout(() => { log.push("!! انتهت مهلة اللقطات"); save(); app.exit(1); }, 240000);
  for (const r of SHOT_ROUTES) {
    log.push(`--- ${r}`);
    try {
      await win.loadURL(`app://planner/${r}`);
      await sleep(6000);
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
      width: SHOT ? 1280 : 1100,
      height: SHOT ? 800 : 720,
      minWidth: 800,
      minHeight: 520,
      title: "Planner",
      backgroundColor: "#ffffff",
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, "preload.js"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    Menu.setApplicationMenu(null);
    if (fs.existsSync(path.join(WEB, "index.html"))) win.loadURL("app://planner/clinic");
    else win.loadFile(path.join(__dirname, "index.html"));
    // لا تنقّل خارج الصفحة المحلية: الروابط الخارجية تُفتح في المتصفح
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https:\/\//.test(url)) void shell.openExternal(url);
      return { action: "deny" };
    });
    if (SHOT) void shoot(win);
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
    create();
  });
  app.on("window-all-closed", () => app.quit());
}
