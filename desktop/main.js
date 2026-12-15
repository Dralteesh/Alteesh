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

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let win = null;

  const create = () => {
    win = new BrowserWindow({
      width: 1100,
      height: 720,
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
