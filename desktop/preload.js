const { contextBridge, ipcRenderer } = require("electron");

const call = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
// معلومات للقراءة فقط + جسر التخزين (المرحلة 2). المعالجات في main.js ترفض أي صفحة خارج app://planner
contextBridge.exposeInMainWorld("planner", {
  versions: { electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node },
  platform: process.platform,
  // وضع اللقطات الآلي (CI): يُعطّل قفل كلمة المرور
  shot: process.argv.includes("--planner-shot"),
  e2e: process.argv.includes("--planner-e2e"),
  fresh: process.argv.includes("--planner-fresh"),
  // نافذة عرض ثانية لملف مريض: تقرأ فقط (main.js يرفض كتابتها)
  viewer: process.argv.includes("--planner-viewer"),
  kv: {
    get: call("kv:get"),
    set: call("kv:set"),
    remove: call("kv:remove"),
    // تنبيه من main.js حين تحفظ النافذة الرئيسية مفتاحًا (لنافذة العرض)
    onChange: (cb) => {
      const h = (_e, key) => typeof key === "string" && cb(key);
      ipcRenderer.on("kv:changed", h);
      return () => ipcRenderer.removeListener("kv:changed", h);
    },
  },
  // ودجت سطح المكتب: kind = clock | prayer | appts (وإلا null). تقرأ فقط؛ المواعيد تُخفى حين يكون البرنامج مقفلًا
  widget: (process.argv.find((a) => a.startsWith("--planner-widget=")) || "").slice("--planner-widget=".length) || null,
  widgets: {
    // النافذة الرئيسية فقط: تبلّغ main.js بحالة القفل (غيرها يُتجاهل)
    reportLocked: call("widgets:locked"),
    getLocked: call("widgets:getLocked"),
    onLocked: (cb) => {
      const h = (_e, v) => cb(!!v);
      ipcRenderer.on("widgets:lockChanged", h);
      return () => ipcRenderer.removeListener("widgets:lockChanged", h);
    },
  },
  windows: {
    openPatient: call("window:openPatient"),
    closeViewers: call("window:closeViewers"),
    editInMain: call("window:editInMain"),
    onNavigate: (cb) => {
      const h = (_e, p) => typeof p === "string" && cb(p);
      ipcRenderer.on("planner:navigate", h);
      return () => ipcRenderer.removeListener("planner:navigate", h);
    },
  },
  files: { save: call("files:save"), open: call("files:open"), printPdf: call("files:printPdf") },
  notify: { schedule: call("notify:schedule"), cancel: call("notify:cancel"), cancelAll: call("notify:cancelAll"), list: call("notify:list") },
  diag: { info: call("diag:info"), test: call("diag:test") },
  secret: { get: call("secret:get"), set: call("secret:set"), delete: call("secret:delete") },
});
