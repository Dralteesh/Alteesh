// نماذج العيادة كأدراج جانبية على ويندوز (دفعة د2). منطق نقي يُختبر في Node.
// الشاشة تبقى ظاهرة خلف الدرج (presentation: transparentModal)، والهاتف والنوافذ الضيقة على حالها (صفحة كاملة).

/** أضيق من هذا: صفحة كاملة كما في الهاتف (نفس عتبة `Sheet`) */
export const DRAWER_MIN_WIDTH = 900;
export const DRAWER_WIDTH = 520;

/** أسماء مسارات النماذج في الـStack (ملفاتها في src/app/clinic/) */
export const DRAWER_SCREENS = ["clinic/patient-form", "clinic/appointment-form", "clinic/prescription-form"] as const;

/** هل يُعرض النموذج كدرج؟ ويب فقط وبعرض نافذة كافٍ */
export function drawerMode(os: string, width: number): boolean {
  return os === "web" && width >= DRAWER_MIN_WIDTH;
}

/** هل هذا المسار نموذجًا يُفتح كدرج؟ (مثل «/clinic/patient-form») */
export function isDrawerPath(pathname: string): boolean {
  const p = pathname.replace(/^\/+/, "").replace(/\/+$/, "");
  return (DRAWER_SCREENS as readonly string[]).includes(p);
}
