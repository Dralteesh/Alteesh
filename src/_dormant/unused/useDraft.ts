import { useCallback, useEffect, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * حفظ تلقائي لمسودة نموذج: استدعِ `save(values)` عند كل تغيير (يُؤخَّر 600ms)،
 * و`load()` مرة واحدة عند الفتح، و`clear()` بعد الحفظ النهائي.
 * ⚠ لا تضع بيانات حسّاسة للمرضى هنا؛ المسودة في AsyncStorage غير المشفّر (استخدمها لحقول عامة فقط).
 */
export function useDraft<T>(key: string) {
  const k = `dp.draft.${key}`;
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (t.current && clearTimeout(t.current)), []);

  const load = useCallback(async (): Promise<T | null> => {
    try {
      const raw = await AsyncStorage.getItem(k);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }, [k]);

  const save = useCallback(
    (v: T) => {
      if (t.current) clearTimeout(t.current);
      t.current = setTimeout(() => AsyncStorage.setItem(k, JSON.stringify(v)).catch(() => undefined), 600);
    },
    [k],
  );

  const clear = useCallback(() => {
    if (t.current) clearTimeout(t.current);
    AsyncStorage.removeItem(k).catch(() => undefined);
  }, [k]);

  return { load, save, clear };
}
