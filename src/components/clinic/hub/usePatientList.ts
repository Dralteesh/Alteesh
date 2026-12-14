import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { patientMatches } from "@/lib/patientSearch";
import { perfTimed } from "@/lib/perf";
import type { Patient } from "@/types";

export type PFilter = "active" | "finished" | "all";

const PAGE = 40;

/** بحث المرضى وتصفيتهم وعرضهم تدريجيًا (40 في كل مرة حتى لا تُرسم مئات الصفوف دفعة واحدة) */
export function usePatientList(patients: Patient[]) {
  const [query, setQuery] = useState("");
  const [pFilter, setPFilter] = useState<PFilter>("active");
  const [shown, setShown] = useState(PAGE);
  // البحث يتأخر قليلًا عن الكتابة فلا تُعاد تصفية القائمة مع كل حرف
  const deferredQuery = useDeferredValue(query);
  const filtered = useMemo(() => {
    const q = deferredQuery.trim();
    return perfTimed(
      q ? "بحث المرضى" : "تصفية المرضى",
      () =>
        patients.filter((p) => {
          if (pFilter !== "all" && p.status !== pFilter) return false;
          return patientMatches(p, q);
        }),
      `${patients.length} مريض`,
    );
  }, [patients, deferredQuery, pFilter]);
  useEffect(() => setShown(PAGE), [deferredQuery, pFilter]);
  return { query, setQuery, pFilter, setPFilter, shown, setShown, filtered, page: PAGE };
}

export type PatientList = ReturnType<typeof usePatientList>;
