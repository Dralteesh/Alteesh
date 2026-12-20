import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/**
 * يعيد تركيب صفحات PDF ناتج الطباعة داخل صفحات A4 بهوامش ثابتة ويضيف ترقيم الصفحات («1 / 3»).
 * السبب: طباعة HTML على أندرويد لا تطبّق @page ولا هوامش الصفحات الثانية فما بعد،
 * فنُوحّد الهوامش بعد التوليد بدل الاعتماد على محرّك الطباعة. نقي (base64 → base64) وقابل للاختبار.
 */
const A4 = { w: 595.28, h: 841.89 };
const M = { x: 16, top: 18, bottom: 34 };

export async function restampPdf(base64: string): Promise<string> {
  const src = await PDFDocument.load(base64);
  const n = src.getPageCount();
  const out = await PDFDocument.create();
  const font = await out.embedFont(StandardFonts.Helvetica);
  const srcPages = src.getPages();
  for (let i = 0; i < n; i++) {
    const page = out.addPage([A4.w, A4.h]);
    // pdf-lib يفشل عند الحفظ لصفحة بلا Contents: نتحقق قبل التضمين فتبقى الفارغة بيضاء مرقّمة
    if (srcPages[i].node.Contents()) {
      const ep = await out.embedPage(srcPages[i]);
      const sc = Math.min((A4.w - 2 * M.x) / ep.width, (A4.h - M.top - M.bottom) / ep.height);
      const w = ep.width * sc;
      const h = ep.height * sc;
      page.drawPage(ep, { x: (A4.w - w) / 2, y: A4.h - M.top - h, width: w, height: h });
    }
    if (n > 1) {
      const label = `${i + 1} / ${n}`;
      const tw = font.widthOfTextAtSize(label, 9);
      page.drawText(label, { x: (A4.w - tw) / 2, y: 16, size: 9, font, color: rgb(0.43, 0.53, 0.58) });
    }
  }
  return out.saveAsBase64();
}
