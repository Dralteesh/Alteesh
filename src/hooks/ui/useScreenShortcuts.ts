import { useCallback, useRef } from "react";
import { useFocusEffect } from "expo-router";
import { registerScreenShortcuts, type ScreenShortcut } from "@/lib/desktop/desktopNav";

/**
 * تسجّل اختصارات الشاشة وهي في البؤرة فقط وتسحبها عند مغادرتها (لوحة العيادة تبقى في الذاكرة تحت الشاشات المفتوحة فوقها).
 * لا أثر لها على الهاتف: لا أحد يقرأ هذا السجل هناك. الاختصارات العامة (Ctrl+K…) لا يمكن تجاوزها.
 */
export function useScreenShortcuts(defs: ScreenShortcut[]) {
  const latest = useRef(defs);
  latest.current = defs;
  const sig = defs.map((d) => `${d.spec}|${d.label}`).join(";");
  useFocusEffect(
    useCallback(
      () =>
        registerScreenShortcuts(
          latest.current.map((d, i) => ({ spec: d.spec, label: d.label, run: () => latest.current[i]?.run() })),
        ),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [sig],
    ),
  );
}
