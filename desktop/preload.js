const { contextBridge, ipcRenderer } = require("electron");

const call = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
// معلومات للقراءة فقط + جسر التخزين (المرحلة 2). المعالجات في main.js ترفض أي صفحة خارج app://planner
contextBridge.exposeInMainWorld("planner", {
  versions: { electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node },
  platform: process.platform,
  kv: { get: call("kv:get"), set: call("kv:set"), remove: call("kv:remove") },
  secret: { get: call("secret:get"), set: call("secret:set"), delete: call("secret:delete") },
});
