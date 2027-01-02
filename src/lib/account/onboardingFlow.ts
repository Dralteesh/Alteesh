/**
 * منطق تنقّل الإعداد الأولي (onboarding) بلا واجهة: ترتيب الخطوات، المؤجَّلة، الرجوع، «إنهاء الآن»، وقيم الدوام الافتراضية.
 * خرج من `app/onboarding.tsx` ليُختبر وحده؛ يغطيه scripts/tests/account/test-onboarding.ts.
 */
import { STEPS, type Step } from "../../components/onboarding/constants";

/** الخطوات التي يمكن تأجيلها بترتيبها */
export const LATER_STEPS: Step[] = ["work", "prayer", "ui", "app"];

/** الجمعة عطلة مقترحة (٠ = الأحد … ٦ = السبت) */
export const DEFAULT_WORK_DAYS = [6, 0, 1, 2, 3, 4];
export const DEFAULT_WORK_FROM = "09:00";
export const DEFAULT_WORK_TO = "20:00";

/** المؤجَّلات المخزّنة: يُهمل ما ليس خطوة قابلة للتأجيل ويُرتَّب */
export function cleanPending(raw: unknown): Step[] {
  if (!Array.isArray(raw)) return [];
  return LATER_STEPS.filter((x) => raw.includes(x));
}

export const firstPending = (pending: Step[]): Step | null => LATER_STEPS.find((x) => pending.includes(x)) ?? null;

/** أول مؤجَّلة بعد الخطوة `from` */
export const nextPending = (from: Step, pending: Step[]): Step | null =>
  LATER_STEPS.find((x) => STEPS.indexOf(x) > STEPS.indexOf(from) && pending.includes(x)) ?? null;

/** أقرب مؤجَّلة قبل الخطوة `from` */
export const prevPending = (from: Step, pending: Step[]): Step | null =>
  [...LATER_STEPS].reverse().find((x) => STEPS.indexOf(x) < STEPS.indexOf(from) && pending.includes(x)) ?? null;

/** الخطوة التالية في المسار العادي (بعد الأخيرة تبقى «app») */
export const nextStep = (from: Step): Step => STEPS[STEPS.indexOf(from) + 1] ?? "app";

/** الخطوة السابقة (null = لا رجوع). المدعو يتخطّى خطوتي العيادة والدوام، ولا يعود من «me» إلى شاشة الرمز */
export function prevStep(s: Step, joinedRole: string | null): Step | null {
  if (s === "join") return "account";
  if (s === "me") return null;
  if (s === "prayer" && joinedRole) return joinedRole === "doctor" ? "me" : "account";
  const i = STEPS.indexOf(s);
  return i > 0 ? STEPS[i - 1] : null;
}

/** «إنهاء الآن» تظهر في الدوام والصلاة والرئيسية فقط، وليس في وضع الاستكمال */
export const canFinishNow = (s: Step, resume: boolean): boolean => !resume && (s === "work" || s === "prayer" || s === "ui");

/** ما يُؤجَّل عند «إنهاء الآن» من الخطوة الحالية فصاعدًا: المدعو لا دوام له، ومن فعّل القفل لا حاجة لخطوة التطبيق */
export function finishNowPending(step: Step, joinedRole: string | null, lockOn: boolean): Step[] {
  const at = STEPS.indexOf(step);
  return LATER_STEPS.filter((x) => STEPS.indexOf(x) >= at && !(x === "work" && joinedRole) && !(x === "app" && lockOn));
}

/** عند تأجيل الدوام: يُعتمد ما كُتب إن كان صالحًا، وإلا الافتراضي (لا تبقى قيمة فارغة أو معكوسة) */
export function workDefaults(workDays: number[], workFrom: string, workTo: string) {
  const valid = workDays.length > 0 && workFrom < workTo;
  return {
    workDays: valid ? [...workDays].sort((a, b) => a - b) : [...DEFAULT_WORK_DAYS],
    workFrom: valid ? workFrom : DEFAULT_WORK_FROM,
    workTo: valid ? workTo : DEFAULT_WORK_TO,
  };
}
