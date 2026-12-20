/**
 * أي ملفات تُقترح «إضافتها» للمريض بحسب إجراءاته (بدل عرض الزر لكل المرضى):
 * تقويم ← نوع تقويم • مخبر/تعويضات ← نوع تيجان أو زرع • لثة ← إجراء لثوي في جلساته أو مواعيده.
 */
import type { PatientTypeKey } from "@/lib/patientType";

export type FileSuggest = { ortho: boolean; perio: boolean; lab: boolean };

const PERIO = /لثة|لثوي|لثو|تقليح|تجريف|تنظيف|جيب|perio|scaling|gingiv/i;

export function suggestFiles(types: PatientTypeKey[], procedures: string[]): FileSuggest {
  return {
    ortho: types.includes("ortho"),
    lab: types.includes("crowns") || types.includes("implant"),
    perio: procedures.some((p) => PERIO.test(p)),
  };
}

/** ما يمكن إضافته فعلًا: مقترح وغير موجود بعد */
export function addableFiles(s: FileSuggest, has: { ortho: boolean; perio: boolean; lab: boolean }): FileSuggest {
  return { ortho: s.ortho && !has.ortho, perio: s.perio && !has.perio, lab: s.lab && !has.lab };
}
