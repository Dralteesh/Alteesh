import type { patientBalance } from "@/store/useClinic";
import type { patientPlanFinance } from "@/lib/planFinance";

/** تحرير تكلفة بند وخصمه (نافذة «تكلفة البند») */
export type CostEdit = { itemId: string; text: string; disc: string; note: string; done: boolean; restN?: string; restU?: "d" | "w" | "m" };
export type PatientMoney = ReturnType<typeof patientBalance>;
export type PatientFin = ReturnType<typeof patientPlanFinance>;
