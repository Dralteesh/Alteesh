import type { PatientList } from "./usePatientList";
import { PatientsTabBento } from "@/components/bento/screens/PatientsTabBento";
import { usePerfMount } from "@/lib/common/perf";

type Props = {
  list: PatientList;
  balanceById: Map<string, number>;
  rwPat: boolean;
  currency: string;
};

export function PatientsTab(props: Props) {
  usePerfMount("قائمة المرضى", `${props.list.filtered.length} صف`);
  return <PatientsTabBento {...props} />;
}
