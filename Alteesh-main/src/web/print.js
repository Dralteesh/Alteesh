// ويندوز: HTML إلى PDF عبر printToPDF في العملية الرئيسية.
const FS = require("./fileSystemLegacy");
module.exports = {
  __esModule: true,
  printToFileAsync: async ({ html }) => {
    const files = globalThis.planner && globalThis.planner.files;
    if (!files) throw new Error("الطباعة إلى PDF متاحة داخل برنامج Planner فقط");
    const b64 = await files.printPdf(String(html));
    const uri = `cache://print-${Date.now()}.pdf`;
    await FS._store(uri, FS._b64ToBytes(b64));
    return { uri, numberOfPages: 0 };
  },
};
