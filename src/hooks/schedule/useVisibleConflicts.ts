import { useOrg } from "@/lib/account/clinicOrg";
import { visibleConflicts, type SyncConflict } from "@/lib/sync/syncConflictLog";
import { useSyncConflicts } from "@/store/account/useSyncConflicts";

/** التعارضات الظاهرة لهذا المستخدم: عيادته النشطة (أو الشخصية) وجداول يملك صلاحية قراءتها */
export function useVisibleConflicts(): SyncConflict[] {
  const items = useSyncConflicts((s) => s.items);
  const active = useOrg((s) => s.active());
  return visibleConflicts(items, active);
}
