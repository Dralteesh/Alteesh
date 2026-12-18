// ويندوز: نافذة ثانية «عرض فقط» لملف المريض. كاتب البيانات الوحيد هو النافذة الرئيسية؛ النافذة الثانية تقرأ وتتحدّث
// تلقائيًا (انظر viewerSync.web.ts)، ويرفض main.js أي كتابة منها. السبب: كل متجر يُحفظ كاملًا في ملف واحد،
// فلو كتبت نافذتان لضاع تعديل إحداهما.
type Windows = {
  openPatient(id: string): Promise<boolean>;
  closeViewers(): Promise<void>;
  editInMain(id: string): Promise<void>;
  onNavigate(cb: (path: string) => void): () => void;
};
type Widgets = {
  reportLocked(v: boolean): Promise<boolean>;
  getLocked(): Promise<boolean>;
  onLocked(cb: (v: boolean) => void): () => void;
};
type Planner = { viewer?: boolean; windows?: Windows; widget?: string | null; widgets?: Widgets };
const planner = (): Planner | undefined => (globalThis as { planner?: Planner }).planner;

export const isViewerWindow = (): boolean => !!planner()?.viewer;
export const canOpenViewer = (): boolean => !!planner()?.windows && !planner()?.viewer;

export async function openPatientViewer(patientId: string): Promise<boolean> {
  const w = planner()?.windows;
  if (!w || planner()?.viewer) return false;
  try {
    return await w.openPatient(patientId);
  } catch {
    return false;
  }
}
export async function closeViewerWindows(): Promise<void> {
  try {
    await planner()?.windows?.closeViewers();
  } catch {
    // لا شيء
  }
}
export async function editInMainWindow(patientId: string): Promise<void> {
  try {
    await planner()?.windows?.editInMain(patientId);
  } catch {
    // لا شيء
  }
}
/** النافذة الرئيسية: تستقبل طلب «افتح هذا المريض» من نافذة العرض */
export function onMainNavigate(cb: (path: string) => void): () => void {
  const w = planner()?.windows;
  if (!w || planner()?.viewer) return () => {};
  return w.onNavigate(cb);
}

// ودجت سطح المكتب: نافذة صغيرة للعرض فقط (انظر desktop/main.js)
export type WidgetKind = "clock" | "prayer" | "appts";
export const widgetKind = (): WidgetKind | null => {
  const k = planner()?.widget;
  return k === "clock" || k === "prayer" || k === "appts" ? k : null;
};
export const isWidgetWindow = (): boolean => widgetKind() !== null;
/** النافذة الرئيسية: تبلّغ الودجت بحالة القفل (main.js يتجاهل أي نافذة غيرها) */
export function reportLocked(locked: boolean): void {
  const w = planner()?.widgets;
  if (!w || planner()?.viewer) return;
  void w.reportLocked(locked).catch(() => undefined);
}
/** الودجت: الحالة الحالية؛ عند أي فشل نعدّه مقفلًا (الأكثر أمانًا) */
export async function getLockedNow(): Promise<boolean> {
  try {
    return (await planner()?.widgets?.getLocked()) !== false;
  } catch {
    return true;
  }
}
export function onWidgetLocked(cb: (locked: boolean) => void): () => void {
  return planner()?.widgets?.onLocked(cb) ?? (() => {});
}
