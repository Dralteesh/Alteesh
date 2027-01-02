import { useMemo } from "react";
import { useTicker } from "@/hooks/schedule/useTicker";

/** الوقت الحالي كـDate يتجدّد كل `ms` (مؤقّت مشترك يتوقف في الخلفية). الكائن ثابت بين التحديثات */
export function useNow(ms = 60_000): Date {
  const t = useTicker(ms);
  return useMemo(() => new Date(t), [t]);
}
