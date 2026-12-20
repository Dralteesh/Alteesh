import { useEffect, useState } from "react";

/** الوقت الحالي (ms) يتجدّد كل `ms` فقط حين `active` (لا مؤقت يعمل بلا حاجة). لعدّاد الكرسي في شاشة «اليوم» */
export function useChairNow(active: boolean, ms = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [active, ms]);
  return now;
}
