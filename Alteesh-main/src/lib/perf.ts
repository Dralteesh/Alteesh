import { useEffect, useRef, useSyncExternalStore } from "react";

/** سجل أزمنة بسيط في الذاكرة (آخر 120) لقياس الأداء مع مئات المرضى. يُعرض في «الأمان والنسخ» بوضع المطوّر. */
export type PerfEntry = { id: number; label: string; ms: number; note?: string };

const T_LOAD = Date.now();
const MAX = 120;
let entries: PerfEntry[] = [];
let seq = 0;
let startupDone = false;
const listeners = new Set<() => void>();

export function perfRecord(label: string, ms: number, note?: string) {
  entries = [{ id: ++seq, label, ms: Math.round(ms), note }, ...entries].slice(0, MAX);
  listeners.forEach((l) => l());
}

/** زمن من تحميل ملفات JS إلى أول عرض للرئيسية (مرة واحدة؛ لا يشمل إقلاع النظام) */
export function perfStartup(label: string) {
  if (startupDone) return;
  startupDone = true;
  perfRecord(label, Date.now() - T_LOAD);
}

/** يسجّل الزمن المنقضي منذ تحميل ملفات JS (لمراحل الإقلاع) */
export function perfSince(label: string, note?: string) {
  perfRecord(label, Date.now() - T_LOAD, note);
}

/** يقيس دالة متزامنة ويسجّل زمنها ويعيد نتيجتها */
export function perfTimed<T>(label: string, fn: () => T, note?: string): T {
  const t = Date.now();
  const r = fn();
  perfRecord(label, Date.now() - t, note);
  return r;
}

/** من أول رسم لمكوّن إلى اكتمال الإلحاق (render + commit) */
export function usePerfMount(label: string, note?: string) {
  const t0 = useRef(Date.now());
  useEffect(() => {
    perfRecord(label, Date.now() - t0.current, note);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export function clearPerf() {
  entries = [];
  listeners.forEach((l) => l());
}

export function usePerfEntries(): PerfEntry[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => entries,
    () => entries,
  );
}
