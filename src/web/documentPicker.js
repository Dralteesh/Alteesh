// ويندوز: اختيار ملف = حوار «فتح» من العملية الرئيسية؛ الملف يُنسخ إلى cache:// فيعمل بقية الكود كما على الهاتف.
const FS = require("./fileSystemLegacy");
const MIME = { json: "application/json", pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", csv: "text/csv", txt: "text/plain", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", zim: "application/octet-stream" };
// المتصفح (آيفون): حقل ملف مخفي. النقر يجب أن يبقى متزامنًا مع لمسة المستخدم وإلا منعه Safari
const pickInBrowser = (multiple) =>
  new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = multiple;
    input.style.display = "none";
    const done = (list) => {
      input.remove();
      resolve(list);
    };
    input.onchange = () => done([...input.files]);
    input.oncancel = () => done([]);
    document.body.appendChild(input);
    input.click();
  });
const addAsset = async (assets, name, bytes, mime) => {
  const uri = `cache://picked/${Date.now()}-${assets.length}-${encodeURIComponent(name)}`;
  await FS._store(uri, bytes);
  const mimeType = mime || MIME[name.split(".").pop().toLowerCase()] || "application/octet-stream";
  assets.push({ uri, name, size: bytes.length, mimeType });
};
module.exports = {
  __esModule: true,
  getDocumentAsync: async (opts) => {
    const files = globalThis.planner && globalThis.planner.files;
    const multiple = !!(opts && opts.multiple);
    if (!files && typeof document !== "undefined") {
      const chosen = await pickInBrowser(multiple);
      if (!chosen.length) return { canceled: true, assets: null };
      const assets = [];
      for (const f of chosen) await addAsset(assets, f.name, new Uint8Array(await f.arrayBuffer()), f.type);
      return { canceled: false, assets };
    }
    const picked = files ? await files.open({ multiple }) : [];
    if (!picked || !picked.length) return { canceled: true, assets: null };
    const assets = [];
    for (let i = 0; i < picked.length; i++) {
      const { name, b64 } = picked[i];
      await addAsset(assets, name, FS._b64ToBytes(b64));
    }
    return { canceled: false, assets };
  },
};
