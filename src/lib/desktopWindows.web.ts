// ويندوز: نافذة ثانية «عرض فقط» لملف المريض. كاتب البيانات الوحيد هو النافذة الرئيسية؛ النافذة الثانية تقرأ وتتحدّث
// تلقائيًا (انظر viewerSync.web.ts)، ويرفض main.js أي كتابة منها. السبب: كل متجر يُحفظ كاملًا في ملف واحد،
// فلو كتبت نافذتان لضاع تعديل إحداهما.
type Windows = {
  openPatient(id: string): Promise<boolean>;
  closeViewers(): Promise<void>;
  editInMain(id: string): Promise<void>;
  onNavigate(cb: (path: string) => void): () => void;
};
type Planner = { viewer?: boolean; windows?: Windows };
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
