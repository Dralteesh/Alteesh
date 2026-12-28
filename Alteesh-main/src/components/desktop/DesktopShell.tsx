import type { ReactNode } from "react";

/** الهاتف: لا شريط جانبي ولا اختصارات. النسخة الفعلية لويندوز في DesktopShell.web.tsx */
export function DesktopShell({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
