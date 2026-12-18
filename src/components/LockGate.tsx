import { Clr } from "@/design/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, ScrollView, View } from "react-native";
import { usePathname } from "expo-router";
import * as LocalAuthentication from "expo-local-authentication";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { appTitle, useAppTitle } from "@/lib/branding";
import { shouldLock } from "@/lib/lockPolicy";
import { useDevice } from "@/store/useDevice";
import { useLockUi } from "@/store/useLockUi";

/** قفل التطبيق ببصمة الوجه/الإصبع أو رمز/نمط الهاتف. لا يحجب شاشة رنين المنبّه. */
export function LockGate() {
  const enabled = useDevice((s) => s.lockEnabled);
  const title = useAppTitle();
  // التخزين غير متزامن: قبل اكتماله يكون lockEnabled=false مؤقتًا، فنغطّي الشاشة حتى لا يظهر المحتوى لحظة التشغيل
  const [hydrated, setHydrated] = useState(() => useDevice.persist.hasHydrated());
  useEffect(() => {
    if (hydrated) return;
    const off = useDevice.persist.onFinishHydration(() => setHydrated(true));
    if (useDevice.persist.hasHydrated()) setHydrated(true);
    return off;
  }, [hydrated]);
  const pathname = usePathname();
  // نبدأ مقفولين دائمًا: يُرفع القفل بعد المصادقة فقط (أو إن كان القفل غير مفعّل)
  const [locked, setLocked] = useState(true);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const leftAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setFailed(false);
    try {
      const r = await LocalAuthentication.authenticateAsync({
        promptMessage: `افتح ${appTitle()}`,
        cancelLabel: "إلغاء",
        // يسمح برمز/نمط الهاتف إن لم تنجح البصمة
        disableDeviceFallback: false,
      });
      if (r.success) setLocked(false);
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
    }
  }, []);

  // عند التشغيل أو تفعيل القفل
  useEffect(() => {
    if (!hydrated) return;
    if (enabled) {
      setLocked(true);
      unlock();
    } else {
      setLocked(false);
    }
  }, [enabled, unlock, hydrated]);

  // عند العودة من الخلفية
  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") {
        // نافذة المصادقة نفسها تُحدث inactive لا background
        if (!busy.current) leftAt.current = Date.now();
      } else if (s === "active") {
        const t = leftAt.current;
        leftAt.current = null;
        // المهلة قابلة للضبط في «الأمان» (تُقرأ لحظة العودة فيسري تغييرها فورًا)
        if (shouldLock(t, Date.now(), useDevice.getState().lockDelaySec)) {
          setLocked(true);
          unlock();
        }
      }
    });
    return () => sub.remove();
  }, [enabled, unlock]);

  // يعلن للنوافذ التلقائية أن القفل يغطي الشاشة (أو لم يكتمل تحميله)
  const covering = !hydrated || (enabled && locked);
  useEffect(() => {
    useLockUi.setState({ covering });
  }, [covering]);

  if (pathname.startsWith("/ringing")) return null;
  if (hydrated && (!enabled || !locked)) return null;
  const waiting = !hydrated;

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: Clr.page,
      }}
      accessibilityViewIsModal
    >
     <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 32 }}>
      <Logo size={96} app />
      <Text w="bold" className="text-2xl mt-4">
        {title}
      </Text>
      {waiting ? null : (
        <>
          <Text className="text-muted text-center mt-1 mb-6">
            {failed ? "لم تتم المصادقة. حاول مرة أخرى." : "التطبيق مقفل لحماية بيانات المرضى"}
          </Text>
          <View style={{ width: "100%", maxWidth: 320 }}>
            <Button label="فتح" icon="finger-print" onPress={unlock} />
          </View>
        </>
      )}
     </ScrollView>
    </View>
  );
}
