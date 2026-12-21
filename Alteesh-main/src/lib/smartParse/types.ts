import type { Priority, ShiftType } from "@/types";

/**
 * محلّل جمل عربية حرة (بلا إنترنت) يحوّل ما يكتبه الطبيب إلى مهمة أو منبّه أو موعد أو حدث أو ملاحظة.
 * مثال: «غدًا الساعة 5 مساءً موعد مع أحمد حشوة» ← موعد عيادة.
 */

export type SmartKind = "task" | "alarm" | "note" | "appointment" | "event";

export type SmartIntent = {
  kind: SmartKind;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** هل ذُكر تاريخ أو وقت نسبي صراحةً؟ */
  dateExplicit: boolean;
  /** HH:mm (غير موجود إن لم يُذكر وقت) */
  time?: string;
  durationMin?: number;
  priority?: Priority;
  patientId?: string;
  patientName?: string;
  procedure?: string;
  eventType?: ShiftType;
  /** أيام تكرار للمنبّه (0=الأحد) إن قال «كل يوم» أو «كل خميس» */
  repeatDays?: number[];
  /** ثقة التفسير 0..1 */
  confidence: number;
};
