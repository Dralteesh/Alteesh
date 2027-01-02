import type { patientBalance } from "@/store/clinic/useClinic";
import type { useRole } from "@/hooks/clinic/useRole";

/** رصيد المريض: المستحق والمدفوع والمتبقي */
export type PatientMoney = ReturnType<typeof patientBalance>;
export type CanFn = ReturnType<typeof useRole>["can"];
export type PatientSection = "overview" | "teeth" | "photos" | "sessions" | "payments";
