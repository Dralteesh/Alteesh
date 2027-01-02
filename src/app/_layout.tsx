import { Clr } from "@/design/ui";
import "../../global.css";

import { useEffect, useRef } from "react";
import { perfSince } from "@/lib/common/perf";
import "@/lib/platform/webSeed";
import "@/lib/platform/webAlert";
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
import { AppSync } from "@/components/app/AppSync";
import { isViewerWindow, isWidgetWindow } from "@/lib/desktop/desktopWindows";
import { GuidePrompt } from "@/components/guide/GuidePrompt";
import { ThemeRoot } from "@/components/app/ThemeRoot";
import { LockGate } from "@/components/app/LockGate";
import { WebSyncBadge } from "@/components/app/WebSyncBadge";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { ScreenGuard } from "@/components/app/ScreenGuard";
import { CloudSync } from "@/components/app/CloudSync";
import { SkullSplash } from "@/components/brand/SkullSplash";
import { SHOW_MASCOTS } from "@/components/brand/mascotFlag";
import { applySystemChrome } from "@/lib/platform/nativeExtras";
import { QuickAddSheet } from "@/components/quickadd/QuickAddSheet";
import { Text } from "@/components/ui/Text";
import { ToastHost } from "@/components/ui/ToastHost";
import { useReduceMotion } from "@/hooks/ui/useReduceMotion";
import { useIsDark } from "@/hooks/ui/useIsDark";
import { clinicResponseRoute, handlePrayerResponse } from "@/lib/notifications";
import { useHydrated } from "@/lib/data/hydration";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { runClinicLinkMigration } from "@/lib/data/migrateClinic";
import { setupRTL } from "@/lib/platform/rtl";
import { drawerMode } from "@/lib/desktop/drawerRoutes";
import { useClinic } from "@/store/clinic/useClinic";
import { useDevice } from "@/store/settings/useDevice";
import { useExtras } from "@/store/clinic/useExtras";
import { usePrayerLog } from "@/store/prayer/usePrayerLog";
import { usePlanner } from "@/store/personal/usePlanner";
import { useSettings } from "@/store/settings/useSettings";

// أي عطل في رسم شاشة يظهر معه زر «إعادة المحاولة»
export { CrashScreen as ErrorBoundary } from "@/components/app/CrashScreen";

SplashScreen.preventAutoHideAsync();

// يجب أن يُنفَّذ قبل أول رسم للواجهة
const RTL_OK = setupRTL();
// ويندوز (الويب): المحتوى يملأ النافذة كلها بلا سقف عرض، ويحيط به الشريط الجانبي (DesktopShell)
const WIDE = Platform.OS === "web";
const ONBOARD_OFFER_KEY = "dp.onboard.offer.v1";

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();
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
  const [fontsLoaded] = useFonts({ Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, AmiriQuran_400Regular });
  const hydrated = useHydrated([usePlanner, useClinic, useSettings, useDevice, usePrayerLog, useExtras, useUiPrefs]);
  const ready = fontsLoaded && hydrated;
  useEffect(() => {
    if (fontsLoaded) perfSince("إقلاع: الخطوط جاهزة");
  }, [fontsLoaded]);
  useEffect(() => {
    if (ready) perfSince("إقلاع: كل شيء جاهز (إخفاء الشاشة الأولى)");
  }, [ready]);

  // عند أول فتح: الواجهة الكلاسيكية هي الافتراضية، والجديدة خيار بديل (من الإعدادات أو زر التبديل)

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

  // أزرار إشعار الصلاة («صليت» / «ذكّرني بعد 10 د») وهو يعمل أو بعد إقلاع بارد من الإشعار
  useEffect(() => {
    if (!ready || isWidgetWindow()) return;
    const onResponse = async (r: Notifications.NotificationResponse) => {
      try {
        const clinic = clinicResponseRoute(r);
        if (clinic) return router.push(clinic);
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

  // المتصفح (آيفون): قراءة البيانات تنتظر كلمة المرور، فيُرسم القفل قبل الجاهزية
  if (!ready) {
    if (!fontsLoaded || Platform.OS !== "web" || !require("../web/idbStore").available()) return null;
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeRoot>
          <LockGate />
        </ThemeRoot>
      </GestureHandlerRootView>
    );
  }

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
      {/* غلاف التجاوب: على الشاشات العريضة غير ويندوز (آيباد/أفقي) يوسَّط المحتوى بعرض أقصى؛ وفي ويندوز يملأ النافذة */}
      <View style={{ flex: 1, alignItems: WIDE ? "stretch" : "center", backgroundColor: Clr.page }}>
        <DesktopShell>
          <View style={{ flex: 1, width: "100%", maxWidth: WIDE ? undefined : 880 }}>
            <Stack screenOptions={{ headerShown: false, animation: reduceMotion ? "none" : "default", contentStyle: { backgroundColor: Clr.page } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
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
      <WebSyncBadge />
      <LockGate />
      <ScreenGuard />
      {SHOW_MASCOTS ? <SkullSplash /> : null}
      </ThemeRoot>
    </GestureHandlerRootView>
  );
}
