import { useEffect, useState } from "react";
import { perfSince } from "@/lib/common/perf";

type PersistedStore = {
  persist: {
    hasHydrated: () => boolean;
    onFinishHydration: (fn: (state: any) => void) => () => void;
    getOptions?: () => { name?: string };
  };
};

/** يعيد true عندما تنتهي كل المخازن من قراءة AsyncStorage */
export function useHydrated(stores: PersistedStore[]): boolean {
  const [ready, setReady] = useState(() => stores.every((s) => s.persist.hasHydrated()));

  useEffect(() => {
    if (ready) return;
    const check = () => {
      if (stores.every((s) => s.persist.hasHydrated())) setReady(true);
    };
    // زمن جاهزية كل مخزن منذ تحميل JS (يظهر في «قياس الأداء»): يحدد أي مخزن يؤخر الإقلاع
    const unsubs = stores.map((s) =>
      s.persist.onFinishHydration(() => {
        perfSince(`إقلاع: جاهز ${s.persist.getOptions?.().name ?? "مخزن"}`);
        check();
      }),
    );
    check();
    return () => unsubs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return ready;
}
