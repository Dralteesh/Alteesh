/**
 * «أبلغ عن مشكلة»: منطق نقي يبني نص البلاغ الذي يرسله الطبيب بنفسه (واتساب/إيميل...) من نافذة المشاركة.
 * لا إرسال تلقائي ولا تتبّع. النص لا يحوي أي بيانات مرضى ولا مال: وصف المستخدم + بيانات الجهاز فقط.
 * يغطيه scripts/tests/guide/test-problem-report.ts.
 */

export type ProblemKind = "bug" | "data" | "money" | "slow" | "other";

export const PROBLEM_KINDS: ProblemKind[] = ["bug", "data", "money", "slow", "other"];

export const PROBLEM_KIND_LABEL: Record<ProblemKind, string> = {
  bug: "شيء لا يعمل",
  data: "بيانات ناقصة أو ضائعة",
  money: "خطأ في مبلغ أو حساب",
  slow: "بطيء أو يعلّق",
  other: "أمر آخر",
};

export const PROBLEM_MIN_LEN = 5;
export const PROBLEM_MAX_LEN = 2000;

export type ProblemInfo = {
  kind: ProblemKind;
  text: string;
  appVersion?: string;
  platform?: string;
  osVersion?: string;
  /** ISO؛ يُمرَّر من الخارج ليبقى الاختبار حتميًا */
  at: string;
};

export function normalizeProblemText(raw: string): string {
  return raw.replace(/\r\n/g, "\n").trim().slice(0, PROBLEM_MAX_LEN);
}

export function canSendProblem(raw: string): boolean {
  return normalizeProblemText(raw).length >= PROBLEM_MIN_LEN;
}

export function isProblemKind(v: unknown): v is ProblemKind {
  return typeof v === "string" && (PROBLEM_KINDS as string[]).includes(v);
}

/** نص البلاغ الجاهز للمشاركة */
export function buildProblemReport(i: ProblemInfo): string {
  const kind = isProblemKind(i.kind) ? i.kind : "other";
  const dev = [i.platform, i.osVersion].filter(Boolean).join(" ");
  return [
    "بلاغ مشكلة — مخطط الطبيب",
    `النوع: ${PROBLEM_KIND_LABEL[kind]}`,
    "",
    normalizeProblemText(i.text),
    "",
    "— معلومات الجهاز —",
    `الإصدار: ${i.appVersion || "غير معروف"}`,
    `الجهاز: ${dev || "غير معروف"}`,
    `الوقت: ${i.at}`,
    "(لم تُرفق أي بيانات مرضى أو مال)",
  ].join("\n");
}
