import type { DiagnosisDef } from "@/types";

/** كتالوج التشخيص الافتراضي (يعدّله الطبيب من «كتالوج التشخيصات»). procedure = الإجراء المقترح لبند الخطة */
export const DEFAULT_DIAGNOSES: DiagnosisDef[] = [
  { id: "dx-caries", name: "تسوس", scope: "tooth", options: ["سطحي", "متوسط", "عميق"], procedure: "حشوة" },
  { id: "dx-old-filling", name: "حشوة قديمة متسرّبة", scope: "tooth", procedure: "حشوة" },
  { id: "dx-pulpitis", name: "التهاب لب", scope: "tooth", options: ["عكوس", "غير عكوس"], procedure: "معالجة لبية" },
  { id: "dx-necrosis", name: "نخر لب", scope: "tooth", procedure: "معالجة لبية" },
  { id: "dx-abscess", name: "خراج حول الذروة", scope: "tooth", options: ["حاد", "مزمن"], procedure: "معالجة لبية" },
  { id: "dx-fracture", name: "كسر سن", scope: "tooth", options: ["تاجي", "جذري"], procedure: "تاج / جسر" },
  { id: "dx-hopeless", name: "سن غير قابل للترميم", scope: "tooth", procedure: "قلع" },
  { id: "dx-impacted", name: "سن منحشر", scope: "tooth", options: ["جزئي", "كامل"], procedure: "قلع" },
  { id: "dx-missing", name: "سن مفقود", scope: "tooth", procedure: "زرع" },
  { id: "dx-gingivitis", name: "التهاب لثة", scope: "general", options: ["خفيف", "متوسط", "شديد"] },
  { id: "dx-periodontitis", name: "التهاب دواعم السن", scope: "general", options: ["موضعي", "معمّم"] },
  { id: "dx-calculus", name: "جير وتصبغات", scope: "general" },
  { id: "dx-malocclusion", name: "سوء إطباق", scope: "general", options: ["صنف أول", "صنف ثانٍ", "صنف ثالث"] },
  { id: "dx-bruxism", name: "صرير أسنان", scope: "general" },
];
