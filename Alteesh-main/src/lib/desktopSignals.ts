/**
 * إشارات صغيرة مشتركة بين مكوّنات ويندوز (بلا React ولا DOM)، تُقرأ بـ useSyncExternalStore.
 * لا تُستعمل على الهاتف: الأندرويد لا يستورد شيئًا منها إلا عبر ملفات *.web.tsx أو اشتراكات خاملة.
 */
export type Signal<T> = { get(): T; set(v: T): void; subscribe(fn: () => void): () => void };

export function createSignal<T>(initial: T): Signal<T> {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      if (Object.is(next, value)) return;
      value = next;
      subs.forEach((f) => f());
    },
    subscribe: (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
  };
}

/** القفل: true حتى تُبلغ LockGate بأنها مفتوحة. الافتراضي الآمن: لا اختصارات ولا لوحة أوامر ولا أسماء مرضى */
export const lockedSignal = createSignal<boolean>(true);

/** طلب قفل فوري (Ctrl+L): عدّاد يزيد، وتنتبه له LockGate */
export const lockRequestSignal = createSignal<number>(0);
export const requestLock = () => lockRequestSignal.set(lockRequestSignal.get() + 1);

/** تبويب لوحة العيادة الحالي (يميّز العنصر النشط في الشريط الجانبي) */
export type HubTab = "day" | "patients" | "money";
export const hubTabSignal = createSignal<HubTab>("day");
