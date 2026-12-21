import { LAUNCH_HIDDEN, effectiveUiMode } from "@/lib/launchHidden";
import { Clr } from "@/design/ui";
import "../../global.css";

import { useEffect, useRef } from "react";
import { perfSince } from "@/lib/perf";
import "@/lib/webSeed";
import "@/lib/webAlert";
import { Platform, View, useWindowDimensions } from "react-native";
import { Stack, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AmiriQuran_400Regular } from "@expo-google-fonts/amiri-quran";
import {
  Cairo_400Regular,
  Cairo_600SemiBold,
  Cairo_700Bold,
  useFonts,
} from "@expo-google-fonts/cairo";
import { AppSync } from "@/components/AppSync";
import { isViewerWindow, isWidgetWindow } from "@/lib/desktopWindows";
import { GuidePrompt } from "@/components/guide/GuidePrompt";
import { ThemeRoot } from "@/components/ThemeRoot";
import { LockGate } from "@/components/LockGate";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { ScreenGuard } from "@/components/ScreenGuard";
import { CloudSync } from "@/components/CloudSync";
import { SkullSplash } from "@/components/brand/SkullSplash";
import { SHOW_MASCOTS } from "@/components/brand/mascotFlag";
import { BatteryGuard } from "@/components/BatteryGuard";
import { applySystemChrome } from "@/lib/nativeExtras";
import { QuickAddSheet } from "@/components/QuickAddSheet";
import { Text } from "@/components/ui/Text";
import { ToastHost } from "@/components/ui/ToastHost";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { useIsDark } from "@/hooks/useIsDark";
import { getAlarmModule } from "@/lib/alarm";
import { handlePrayerResponse } from "@/lib/notifications";
import { useHydrated } from "@/lib/hydration";
import { useUiPrefs } from "@/store/useUiPrefs";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { runClinicLinkMigration } from "@/lib/migrateClinic";
import { setupRTL } from "@/lib/rtl";
import { drawerMode } from "@/lib/drawerRoutes";
import { useAlarms } from "@/store/useAlarms";
import { useClinic } from "@/store/useClinic";
import { useDevice } from "@/store/useDevice";
import { useExtras } from "@/store/useExtras";
import { useCountdowns } from "@/store/useCountdowns";
import { usePrayerLog } from "@/store/usePrayerLog";
import { usePlanner } from "@/store/usePlanner";
import { useSettings } from "@/store/useSettings";

// أي عطل في رسم شاشة يظهر معه زر «إعادة المحاولة» (واجهة Planner لها حارسها الخاص)
export { CrashScreen as ErrorBoundary } from "@/components/CrashScreen";

SplashScreen.preventAutoHideAsync();

// يجب أن يُنفَّذ قبل أول رسم للواجهة
const RTL_OK = setupRTL();
// ويندوز (الويب): المحتوى يملأ النافذة كلها بلا سقف عرض، ويحيط به الشريط الجانبي (DesktopShell)
const WIDE = Platform.OS === "web";
const CLASSIC_DEFAULT_KEY = "dp.ui.classic-default.v1";
const ONBOARD_OFFER_KEY = "dp.onboard.offer.v1";

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const uiMode = effectiveUiMode(useSettings((s) => s.uiMode));
  const reduceMotion = useReduceMotion();
  // ويندوز بنافذة عريضة: النماذج تُفتح كأدراج جانبية فوق الشاشة السابقة (DrawerFrame)
  const drawer = drawerMode(Platform.OS, useWindowDimensions().width);
  const drawerOpts = drawer
    ? ({ presentation: "transparentModal", animation: reduceMotion ? "none" : "fade", contentStyle: { backgroundColor: "transparent" } } as const)
    : undefined;
  const dark = useIsDark();
  useEffect(() => {
    applySystemChrome(dark);
  }, [dark]);
  const planner = uiMode === "planner" || pathname.startsWith("/planner");
  const [fontsLoaded] = useFonts({ Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, AmiriQuran_400Regular });
  const hydrated = useHydrated([usePlanner, useClinic, useSettings, useAlarms, useDevice, usePrayerLog, useExtras, useCountdowns, useUiPrefs]);
  const ready = fontsLoaded && hydrated;
  useEffect(() => {
    if (fontsLoaded) perfSince("إقلاع: الخطوط جاهزة");
  }, [fontsLoaded]);
  useEffect(() => {
    if (ready) perfSince("إقلاع: كل شيء جاهز (إخفاء الشاشة الأولى)");
  }, [ready]);

  // عند أول فتح: الواجهة الكلاسيكية هي الافتراضية، والجديدة خيار بديل (من الإعدادات أو زر التبديل)
  const launched = useRef(false);
  useEffect(() => {
    if (!ready || launched.current || isWidgetWindow()) return;
    launched.current = true;
    (async () => {
      const st = useSettings.getState();
      // مرة واحدة: اعتماد الكلاسيكية للمستخدمين الحاليين (كانت الجديدة افتراضية سابقًا). بعدها اختيارهم يُحترم.
      try {
        if (!(await AsyncStorage.getItem(CLASSIC_DEFAULT_KEY))) {
          if (st.uiMode !== "classic" || st.uiFallback) st.update({ uiMode: "classic", uiFallback: false });
          await AsyncStorage.setItem(CLASSIC_DEFAULT_KEY, "1");
        }
      } catch {}
      // بعد تحويل احتياطي تلقائي من الواجهة الجديدة (عطل فيها): جرّبها مجددًا في الفتح التالي
      if (!LAUNCH_HIDDEN.planner && useSettings.getState().uiFallback) useSettings.getState().update({ uiMode: "planner", uiFallback: false });
      if (effectiveUiMode(useSettings.getState().uiMode) === "planner" && (pathname === "/" || pathname === "")) {
        router.replace("/planner/home" as never);
      }
    })();
  }, [ready, pathname, router]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // أول فتح: شاشة الإعداد (حساب + اسم العيادة وشعارها + العملة والموقع). تُفحص مرة واحدة عند الجاهزية.
  // من لديه بيانات سابقة (تحديث لتطبيق مستعمل) لا تظهر له، بل يُعلَّم كمُعَدّ تلقائيًا.
  const onboardChecked = useRef(false);
  useEffect(() => {
    if (!ready || onboardChecked.current || isWidgetWindow()) return;
    onboardChecked.current = true;
    const st = useSettings.getState();
    if (st.onboarded) return;
    const hasData = !!(st.clinicName || st.doctorName || st.appName || useClinic.getState().patients.length > 0 ||
        usePlanner.getState().events.length > 0 ||
        usePlanner.getState().tasks.length > 0);
    if (hasData) {
      // جهاز قديم ببيانات: نعرض شاشة الحساب/الإعداد مرة واحدة فقط (لينضم لعيادة أو يسجّل الدخول)، ثم تُعتمد كمُعَدّة
      (async () => {
        let offered = false;
        try {
          offered = !!(await AsyncStorage.getItem(ONBOARD_OFFER_KEY));
          if (!offered) await AsyncStorage.setItem(ONBOARD_OFFER_KEY, "1");
        } catch {
          offered = true;
        }
        if (offered) st.update({ onboarded: true });
        else router.replace("/onboarding" as never);
      })();
      return;
    }
    router.replace("/onboarding" as never);
  }, [ready, router]);

  // ترحيل بيانات العيادة لنموذج الربط (مرة واحدة، بنسخة احتياطية قبلها)
  useEffect(() => {
    if (ready && !isWidgetWindow()) runClinicLinkMigration();
  }, [ready]);

  // عند رنين منبّه إجباري: افتح شاشة الإيقاف/الغفوة
  useEffect(() => {
    const mod = getAlarmModule();
    if (!mod || !ready || isWidgetWindow()) return;
    mod.getCurrentAlarmPlaying().then((s) => {
      if (s?.activeAlarmId) router.push({ pathname: "/ringing", params: { id: s.activeAlarmId } });
    });
    const sub = mod.onAlarmStateChange((id) => {
      if (id) router.push({ pathname: "/ringing", params: { id } });
    });
    return () => sub.remove();
  }, [ready, router]);

  // أزرار إشعار الصلاة («صليت» / «ذكّرني بعد 10 د») وهو يعمل أو بعد إقلاع بارد من الإشعار
  useEffect(() => {
    if (!ready || isWidgetWindow()) return;
    const onResponse = async (r: Notifications.NotificationResponse) => {
      try {
        // الضغط على إشعار عدّاد يفتح شاشته
        const cdId = r.notification.request.content.data?.cdId;
        if (typeof cdId === "string" && r.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
          router.push({ pathname: "/countdowns/[id]", params: { id: cdId } });
          return;
        }
        const isPrayer = await handlePrayerResponse(r);
        // الضغط العادي على إشعار صلاة يفتح شاشة الصلاة
        if (isPrayer && r.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) router.push("/prayer");
      } catch {
        // لا نكسر التطبيق بسبب إشعار
      }
    };
    Notifications.getLastNotificationResponseAsync().then((r) => {
      if (r) onResponse(r);
    });
    const sub = Notifications.addNotificationResponseReceivedListener(onResponse);
    return () => sub.remove();
  }, [ready, router]);

  if (!ready) return null;

  // نافذة ودجت سطح المكتب (ويندوز): شجرة دنيا بلا شريط جانبي ولا قفل ولا مزامنة، وخلفيتها شفافة
  if (isWidgetWindow()) {
    return (
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: "transparent" }}>
        <ThemeRoot>
          <Stack screenOptions={{ headerShown: false, animation: "none", contentStyle: { backgroundColor: "transparent" } }}>
            <Stack.Screen name="widget" />
          </Stack>
        </ThemeRoot>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeRoot>
      <StatusBar style={dark ? "light" : "dark"} />
      {isViewerWindow() ? null : <AppSync />}
      {isViewerWindow() ? null : <CloudSync />}
      <BatteryGuard />
      {/* غلاف التجاوب: على الشاشات العريضة غير ويندوز (آيباد/أفقي) يوسَّط المحتوى بعرض أقصى؛ وفي ويندوز يملأ النافذة */}
      <View style={{ flex: 1, alignItems: WIDE ? "stretch" : "center", backgroundColor: planner ? "#EAF3FC" : Clr.page }}>
        <DesktopShell>
          <View style={{ flex: 1, width: "100%", maxWidth: WIDE ? undefined : planner ? 1280 : 880 }}>
            <Stack screenOptions={{ headerShown: false, animation: reduceMotion ? "none" : "default", contentStyle: { backgroundColor: planner ? "#EAF3FC" : Clr.page } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
              <Stack.Screen name="ringing" options={{ presentation: "fullScreenModal", gestureEnabled: false }} />
              <Stack.Screen name="clinic/patient-form" options={drawerOpts} />
              <Stack.Screen name="clinic/appointment-form" options={drawerOpts} />
              <Stack.Screen name="clinic/prescription-form" options={drawerOpts} />
            </Stack>
          </View>
        </DesktopShell>
      </View>
      {!RTL_OK && (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 40, left: 16, right: 16 }}
          className="bg-amber-100 border border-amber-300 rounded-xl p-3"
        >
          <Text w="semi" className="text-amber-900 text-center">
            لتفعيل الاتجاه من اليمين لليسار أغلق التطبيق وافتحه مرة واحدة
          </Text>
        </View>
      )}
      <QuickAddSheet />
      {isViewerWindow() ? null : <GuidePrompt />}
      <ToastHost />
      <LockGate />
      <ScreenGuard />
      {SHOW_MASCOTS ? <SkullSplash /> : null}
      </ThemeRoot>
    </GestureHandlerRootView>
  );
}
