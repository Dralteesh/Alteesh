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
    // الآيفون: ورقة المشاركة (واتساب، الملفات...). وإن رفضها المتصفح فتنزيل عادي
    const ext = name.split(".").pop().toLowerCase();
    const type = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", pdf: "application/pdf", json: "application/json", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }[ext] || "application/octet-stream";
    if (typeof navigator !== "undefined" && navigator.canShare && typeof File !== "undefined") {
      const data = { files: [new File([bytes], name, { type })] };
      if (navigator.canShare(data)) {
        try {
          await navigator.share(data);
          return;
        } catch (e) {
          if (e && e.name === "AbortError") return;
        }
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([bytes], { type }));
    a.download = name;
    a.click();
  },
};
