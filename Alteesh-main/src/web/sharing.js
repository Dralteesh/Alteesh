// ويندوز: «مشاركة» ملف = حوار «حفظ باسم» من العملية الرئيسية (خارج Electron: تنزيل عادي).
const FS = require("./fileSystemLegacy");
module.exports = {
  __esModule: true,
  isAvailableAsync: async () => true,
  shareAsync: async (uri) => {
    const bytes = await FS._load(uri);
    if (!bytes) throw new Error("File not found: " + uri);
    const name = decodeURIComponent(uri.split("/").pop() || "file");
    const files = globalThis.planner && globalThis.planner.files;
    if (files) {
      await files.save(name, FS._bytesToB64(bytes));
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([bytes]));
    a.download = name;
    a.click();
  },
};
