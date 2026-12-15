const { contextBridge } = require("electron");

// معلومات للقراءة فقط تظهر في صفحة «جاهز»
contextBridge.exposeInMainWorld("planner", {
  versions: { electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node },
  platform: process.platform,
});
