import { useEffect } from "react";
import { usePathname } from "expo-router";
import * as ScreenCapture from "expo-screen-capture";
import { useDevice } from "@/store/settings/useDevice";

const KEY = "dp-sensitive";
/** شاشات بيانات المرضى والمال: لا لقطات شاشة ولا معاينة في «التطبيقات الأخيرة» (FLAG_SECURE) */
const SENSITIVE = /^\/(clinic|clinic-members|income)(\/|$)/;

export function ScreenGuard() {
  const path = usePathname();
  const allowed = useDevice((s) => s.secureScreens !== false);
  const on = allowed && SENSITIVE.test(path);
  useEffect(() => {
    if (on) ScreenCapture.preventScreenCaptureAsync(KEY).catch(() => {});
    else ScreenCapture.allowScreenCaptureAsync(KEY).catch(() => {});
  }, [on]);
  return null;
}
