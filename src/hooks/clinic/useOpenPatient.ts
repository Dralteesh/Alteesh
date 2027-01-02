import { useRouter } from "expo-router";
import { useRole } from "@/hooks/clinic/useRole";
import type { Patient } from "@/types";

/** ضغطة على اسم المريض تفتح ملفه. undefined = الاسم نص عادي (مريض محذوف أو بلا صلاحية) */
export function useOpenPatient() {
  const router = useRouter();
  const { can } = useRole();
  const allowed = can("clinic_patients");
  return (p: Patient | undefined) => (p && allowed ? () => router.push({ pathname: "/clinic/patient/[id]", params: { id: p.id } } as never) : undefined);
}
