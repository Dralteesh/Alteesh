/** رسائل دخول مفهومة بالعربية بدل نصوص الخادم الإنجليزية */
export function friendlyAuthError(e: unknown): string {
  const raw = String((e as { message?: string })?.message ?? e ?? "").toLowerCase();
  const status = (e as { status?: number })?.status;
  if (raw.includes("invalid login credentials")) return "البريد أو كلمة المرور غير صحيحة.";
  if (raw.includes("email not confirmed")) return "لم يُؤكَّد البريد بعد. افتح رابط التأكيد الذي وصلك ثم سجّل الدخول.";
  if (raw.includes("already registered") || raw.includes("already been registered")) return "هذا البريد مسجّل من قبل. سجّل الدخول بدل إنشاء حساب.";
  if (raw.includes("network") || raw.includes("failed to fetch") || raw.includes("timeout")) return "لا يوجد اتصال بالإنترنت. تحقق منه وحاول مجددًا.";
  if (status === 429 || raw.includes("rate limit") || raw.includes("too many")) return "محاولات كثيرة. انتظر دقيقة ثم حاول مجددًا.";
  if (raw.includes("password") && raw.includes("weak")) return "كلمة المرور ضعيفة. اختر كلمة أطول وأصعب تخمينًا.";
  if (raw.includes("invalid") && raw.includes("email")) return "صيغة البريد غير صحيحة.";
  return "تعذّر إتمام العملية. حاول مجددًا.";
}
