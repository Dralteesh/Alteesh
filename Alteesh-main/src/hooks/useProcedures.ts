import { useMemo } from "react";
import { procedureList } from "@/lib/procedures";
import { setTypeKeywords } from "@/lib/patientType";
import { useSettings } from "@/store/useSettings";
import type { ProcedureDef } from "@/types";

/** كتالوج الإجراءات الحالي (المخصّص أو الافتراضي) */
export function useProcedures(): ProcedureDef[] {
  const custom = useSettings((s) => s.procedures);
  return useMemo(() => {
    const list = procedureList(custom);
    setTypeKeywords(list); // كشف أقسام المريض يتبع كتالوج الإجراءات الحالي
    return list;
  }, [custom]);
}
