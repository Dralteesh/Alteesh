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
// ودجت سطح المكتب (ويندوز فقط)
export const isWidgetWindow = (): boolean => false;
export type WidgetKind = "clock" | "prayer" | "appts";
export const widgetKind = (): WidgetKind | null => null;
export function reportLocked(_locked: boolean): void {}
export function getLockedNow(): Promise<boolean> {
  return Promise.resolve(true);
}
export function onWidgetLocked(_cb: (locked: boolean) => void): () => void {
  return () => {};
}
