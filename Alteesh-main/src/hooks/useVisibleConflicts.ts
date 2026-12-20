import { useOrg } from "@/lib/clinicOrg";
import { canAccess } from "@/lib/permissions";
import type { SyncConflict } from "@/lib/syncConflictLog";
import { useSyncConflicts } from "@/store/useSyncConflicts";

/** التعارضات الظاهرة لهذا المستخدم: عيادته النشطة (أو الشخصية) وجداول يملك صلاحية قراءتها */
export function useVisibleConflicts(): SyncConflict[] {
  const items = useSyncConflicts((s) => s.items);
  const active = useOrg((s) => s.active());
  return items.filter((c) => (c.scope === null || c.scope === active?.id) && (!c.table.startsWith("clinic_") || canAccess(active, c.table)));
}
