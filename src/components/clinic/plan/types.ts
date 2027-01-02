import type { patientBalance } from "@/store/clinic/useClinic";
import type { patientPlanFinance } from "@/lib/money/planFinance";

/** تحرير تكلفة بند وخصمه (نافذة «تكلفة البند») */
export type CostEdit = { itemId: string; text: string; disc: string; note: string; done: boolean };
export type PatientMoney = ReturnType<typeof patientBalance>;
export type PatientFin = ReturnType<typeof patientPlanFinance>;
