/** اختبار قوالب مستندات PDF (HTML) وإعادة الترقيم: npx tsx scripts/tests/documents/test-pdf.ts */
import { PDFDocument } from "pdf-lib";
import { combineHtml, consentHtml, invoiceHtml, medicalReportHtml, perioHtml, profitHtml, receiptHtml, rxHtml, sickLeaveHtml, statementHtml, type DocCtx } from "../../../src/lib/documents/pdfHtml";
import { patientPlanFinance } from "../../../src/lib/money/planFinance";
import { restampPdf } from "../../../src/lib/documents/pdfStamp";

let fails = 0;
const ok = (c: boolean, n: string) => {
  console.log(`${c ? "✓" : "✗"} ${n}`);
  if (!c) fails++;
};

let seq = 0;
const ctx = (lang: "ar" | "both"): DocCtx => ({
  clinicName: "عيادة د. اختبار", doctorName: "اختبار", currency: "ل.س", dateISO: "2026-12-01", phone: "+963 11 000 000", address: "حماة - شارع الثورة",
  license: "A-12045", specialty: "طبيب أسنان", lang, nextNo: (k) => `${k}-2026-${String(++seq).padStart(4, "0")}`,
});
const patient: any = { id: "p1", name: "مريض <b>اختبار</b>", phone: "0933", birthYear: 1990, status: "active", teeth: { "36": "missing" }, createdAt: 0 };
const plans: any[] = [{ id: "pl1", patientId: "p1", title: "خطة", createdAt: 0, items: [{ id: "i1", procedure: "حشوة", tooth: "16", teeth: ["16"], cost: 100, done: true }, { id: "i2", procedure: "تاج", tooth: "46", teeth: ["46"], cost: 500, done: false }] }];
const sessions: any[] = [{ id: "s1", patientId: "p1", date: "2026-10-05", procedure: "حشوة", tooth: "16", cost: 100 }];
const payments: any[] = [{ id: "m1", patientId: "p1", date: "2026-10-06", amount: 40, note: "دفعة" }];
const fin = patientPlanFinance(plans, payments, [], "p1");

const docs: Record<string, string> = {
  rx: rxHtml(ctx("ar"), patient, { id: "r", patientId: "p1", date: "2026-12-01", createdAt: 0, lines: [{ drug: "Amoxicillin", dosage: "كل 8 ساعات" }], notes: "راحة" }),
  st: statementHtml(ctx("ar"), patient, sessions, payments, fin.plans),
  rc: receiptHtml(ctx("ar"), patient, { payment: payments[0], balance: 60, planRemaining: 560 }),
  inv: invoiceHtml(ctx("ar"), patient, { number: 7, date: "2026-12-01", discount: 0, balance: 0, lines: [{ desc: "حشوة", qty: 1, price: 100 }] }),
  sl: sickLeaveHtml(ctx("ar"), patient, { days: 2, from: "2026-12-01" }),
  cn: consentHtml(ctx("ar"), patient, "موافقة", "نص"),
  mr: medicalReportHtml(ctx("ar"), patient, "تقرير"),
  pr: perioHtml(ctx("ar"), patient, "2026-12-01", { "16": { pd: [3, 3, 3, 4, 3, 3], bop: true } }, { teeth: 1, avg: 3.2, deepSites: 1, deepPct: 0.17, bopPct: 1 }),
  pf: profitHtml(ctx("ar"), { month: "2026-11", collected: 1, refunds: 0, charged: 1, expenses: 0, net: 1, expenseByCat: [], byProcedure: [], byPlan: [] }),
};
for (const [k, h] of Object.entries(docs)) {
  ok(h.includes("عيادة د. اختبار") && h.includes("A-12045") && h.includes("+963 11 000 000"), `${k}: ترويسة الهوية`);
  ok(!/undefined|NaN/.test(h), `${k}: لا undefined/NaN`);
  ok(!h.includes("<b>اختبار</b>"), `${k}: اسم المريض مُهرَّب`);
}
ok(/RX-2026-\d{4}/.test(docs.rx), "ترقيم الوصفة");
ok(docs.inv.includes("INV-0007"), "رقم الفاتورة يُستعمل كما هو");
ok(docs.st.includes('class="tc"'), "كشف الحساب: مخطط الأسنان عند وجود أسنان");
ok(docs.st.includes("thead") && docs.st.includes("break-inside:avoid"), "رأس الجدول يتكرر ومنع كسر الصفوف");
ok(!docs.rx.includes("Prescription"), "عربي فقط: لا إنجليزية");
ok(rxHtml(ctx("both"), patient, { id: "r", patientId: "p1", date: "2026-12-01", createdAt: 0, lines: [] }).includes("Prescription"), "عربي + English: العنوان الإنجليزي");
const comb = combineHtml([docs.rx, docs.rc]);
ok((comb.match(/class="pg"/g) ?? []).length === 2 && comb.includes("<style>"), "دمج مستندين في صفحتين");
ok(!/<img src="undefined"/.test(docs.rx) && !docs.rx.includes('<img src=""'), "بلا صورة مكسورة عند غياب الشعار");

(async () => {
  const src = await PDFDocument.create();
  for (let i = 0; i < 3; i++) src.addPage([595, 842]);
  const out = await PDFDocument.load(await restampPdf(await src.saveAsBase64()));
  ok(out.getPageCount() === 3, "restamp: عدد الصفحات محفوظ");
  const { width, height } = out.getPage(0).getSize();
  ok(Math.abs(width - 595.28) < 1 && Math.abs(height - 841.89) < 1, "restamp: مقاس A4");
  console.log(fails ? `\nفشل ${fails}` : "\nكل الاختبارات نجحت");
  process.exit(fails ? 1 : 0);
})();
