// ويندوز: اختيار ملف = حوار «فتح» من العملية الرئيسية؛ الملف يُنسخ إلى cache:// فيعمل بقية الكود كما على الهاتف.
const FS = require("./fileSystemLegacy");
const MIME = { json: "application/json", pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", csv: "text/csv", txt: "text/plain", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", zim: "application/octet-stream" };
module.exports = {
  __esModule: true,
  getDocumentAsync: async (opts) => {
    const files = globalThis.planner && globalThis.planner.files;
    const picked = files ? await files.open({ multiple: !!(opts && opts.multiple) }) : [];
    if (!picked || !picked.length) return { canceled: true, assets: null };
    const assets = [];
    for (let i = 0; i < picked.length; i++) {
      const { name, b64 } = picked[i];
      const bytes = FS._b64ToBytes(b64);
      const uri = `cache://picked/${Date.now()}-${i}-${encodeURIComponent(name)}`;
      await FS._store(uri, bytes);
      assets.push({ uri, name, size: bytes.length, mimeType: MIME[name.split(".").pop().toLowerCase()] || "application/octet-stream" });
    }
    return { canceled: false, assets };
  },
};
