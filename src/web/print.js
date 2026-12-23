// ويندوز: HTML إلى PDF عبر printToPDF في العملية الرئيسية.
const FS = require("./fileSystemLegacy");
const printInFrame = (html) =>
  new Promise((res, rej) => {
    document.getElementById("dp-print")?.remove();
    const f = document.createElement("iframe");
    f.id = "dp-print";
    // دون allow-scripts: محتوى المستند لا ينفّذ شيئًا
    f.setAttribute("sandbox", "allow-same-origin allow-modals");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0";
    f.onload = async () => {
      try {
        await f.contentDocument.fonts?.ready;
        f.contentWindow.focus();
        f.contentWindow.print();
        res();
      } catch (e) {
        rej(e);
      }
    };
    f.srcdoc = html;
    document.body.appendChild(f);
  });
module.exports = {
  __esModule: true,
  printToFileAsync: async ({ html }) => {
    const files = globalThis.planner && globalThis.planner.files;
    // المتصفح (آيفون): نافذة طباعة النظام، ومنها «حفظ في الملفات» أو المشاركة. لا ملف يُعاد
    if (!files && typeof document !== "undefined") {
      await printInFrame(String(html));
      return { uri: "", numberOfPages: 0 };
    }
    if (!files) throw new Error("الطباعة إلى PDF متاحة داخل برنامج Planner فقط");
    const b64 = await files.printPdf(String(html));
    const uri = `cache://print-${Date.now()}.pdf`;
    await FS._store(uri, FS._b64ToBytes(b64));
    return { uri, numberOfPages: 0 };
  },
};
