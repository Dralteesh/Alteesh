import { useEffect, useState } from "react";
import { InteractionManager } from "react-native";

/**
 * false عند أول رسم، ثم true بعد انتهاء حركة الانتقال (أو بعد `maxWaitMs` أيهما أسبق).
 * تُستعمل لعرض هيكل تحميل فور فتح شاشة ثقيلة بدل شاشة فارغة، ثم بناء المحتوى. تبقى true بعدها (لا وميض عند تغيّر الشاشة).
 */
export function useAfterInteractions(maxWaitMs = 500): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) return;
    let done = false;
    const go = () => {
      if (!done) {
        done = true;
        setReady(true);
      }
    };
    const h = InteractionManager.runAfterInteractions(go);
    const t = setTimeout(go, maxWaitMs);
    return () => {
      done = true;
      h.cancel();
      clearTimeout(t);
    };
  }, [ready, maxWaitMs]);
  return ready;
}
