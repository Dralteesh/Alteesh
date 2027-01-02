import { useCallback, useEffect, useRef, useState } from "react";
import { withExtra, type ExtraVal, type LiveExtraType } from "@/lib/visit/liveExtra";
import { useClinic } from "@/store/clinic/useClinic";
import type { Appointment } from "@/types";

/** تأخير حفظ الحقول النصية بعد آخر كتابة (ms) */
const AUTOSAVE_MS = 700;

/** تسجيل دالة «احفظ الآن» لدى الورقة كي تُستدعى قبل الإغلاق أو إنهاء الزيارة؛ تُرجع دالة إلغاء التسجيل */
export type LiveFlushReg = (flush: () => void) => () => void;

/**
 * مسودة حقول نمط واحد (تقويم/زرع/تيجان) داخل إعدادات الموعد.
 * الاختيارات (شرائح) تُحفظ فورًا، والكتابة تُحفظ بعد توقفها 700ms، ويُحفظ ما بقي عند الإغلاق/الإنهاء/إزالة البطاقة.
 * الدمج يقرأ `extra` الحالي من المخزن لحظة الحفظ فلا يطمس ما كتبته بطاقات أخرى (العصب، تعاون الطفل).
 * `after` يُستدعى بعد كل حفظ بما حُفظ فقط (مثل نسخ المادة/اللون لطلب المخبر).
 */
export function useExtraDraft(appt: Appointment, type: LiveExtraType, reg: LiveFlushReg, after?: (saved: Record<string, ExtraVal>) => void) {
  const update = useClinic((s) => s.updateAppointment);
  const [draft, setDraft] = useState<Record<string, ExtraVal>>({});
  const pending = useRef<Record<string, ExtraVal>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const id = appt.id;
  const afterRef = useRef(after);
  afterRef.current = after;

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = undefined;
    const p = pending.current;
    if (!Object.keys(p).length) return;
    pending.current = {};
    const cur = useClinic.getState().appointments.find((a) => a.id === id);
    if (!cur) return;
    update(id, { extra: withExtra(cur.extra, type, p) });
    afterRef.current?.(p);
  }, [id, type, update]);

  // جلسة أخرى: ابدأ نظيفًا (بعد حفظ ما بقي للجلسة السابقة)
  useEffect(() => {
    setDraft({});
    return () => flush();
  }, [flush]);
  useEffect(() => reg(flush), [reg, flush]);

  /** `now`: يحفظ فورًا (للشرائح). `null` يمسح الحقل */
  const set = (patch: Record<string, ExtraVal>, now = false) => {
    pending.current = { ...pending.current, ...patch };
    setDraft((d) => ({ ...d, ...patch }));
    if (timer.current) clearTimeout(timer.current);
    if (now) flush();
    else timer.current = setTimeout(flush, AUTOSAVE_MS);
  };

  const stored = (appt.extra?.[type] ?? {}) as Record<string, unknown>;
  /** القيمة المعروضة: المسودة إن وُجدت وإلا المحفوظة */
  const val = (k: string): string => {
    const v = k in draft ? draft[k] : (stored[k] as ExtraVal);
    return v === undefined || v === null ? "" : String(v);
  };
  /** هل للحقل قيمة مكتوبة (محفوظة أو في المسودة) أو مسح صريح؟ — يمنع عودة قيمة افتراضية بعد المسح */
  const has = (k: string): boolean => k in draft || stored[k] !== undefined;
  /** ما هو معروض الآن كأنه محفوظ (للمقارنة بالقالب) */
  const shown: Record<string, unknown> = { ...stored, ...Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v === null ? undefined : v])) };
  return { val, has, set, shown, flush };
}
