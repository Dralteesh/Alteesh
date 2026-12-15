// Planner (ويندوز) — المرحلة 0: نافذة فارغة تثبت أن خط الإنتاج يعمل. لا بيانات ولا شاشات بعد.
const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("node:path");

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
    win.loadFile(path.join(__dirname, "index.html"));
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
  app.whenReady().then(create);
  app.on("window-all-closed", () => app.quit());
}
