// الهاتف: لا نوافذ إضافية. النسخة الفعلية لويندوز في desktopWindows.web.ts
export const isViewerWindow = (): boolean => false;
export const canOpenViewer = (): boolean => false;
export async function openPatientViewer(_patientId: string): Promise<boolean> {
  return false;
}
export async function closeViewerWindows(): Promise<void> {}
export async function editInMainWindow(_patientId: string): Promise<void> {}
export function onMainNavigate(_cb: (path: string) => void): () => void {
  return () => {};
}
