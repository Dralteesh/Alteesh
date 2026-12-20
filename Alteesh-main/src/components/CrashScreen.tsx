import { useEffect } from "react";
import { Appearance, Pressable, StyleSheet, Text, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";

/**
 * شاشة العطل العامة (ErrorBoundary لجذر التطبيق).
 * عمدًا بمكوّنات React Native الأساسية فقط، بلا متاجر ولا ثيم ولا خطوط مخصّصة: قد يكون أحدها سبب العطل.
 * لا تعرض نص الخطأ: قد يحوي بيانات مرضى، وهذه الشاشة تظهر قبل قفل التطبيق.
 */
export function CrashScreen({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    if (__DEV__) console.warn("app crashed:", error?.message);
  }, [error]);
  const dark = Appearance.getColorScheme() === "dark";
  const ink = dark ? "#F1F5F9" : "#1E2229";
  return (
    <View style={[s.page, { backgroundColor: dark ? "#111418" : "#F4F4F4" }]}>
      <Text accessibilityRole="header" style={[s.title, { color: ink }]}>
        حدث خطأ غير متوقع
      </Text>
      <Text style={[s.body, { color: ink }]}>اضغط «إعادة المحاولة». إن تكرّر الخطأ أغلق التطبيق وافتحه من جديد.</Text>
      <Pressable accessibilityRole="button" onPress={() => retry()} style={[s.button, { backgroundColor: ink }]}>
        <Text style={[s.label, { color: dark ? "#111418" : "#FFFFFF" }]}>إعادة المحاولة</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 },
  title: { fontSize: 20, fontWeight: "700", textAlign: "center" },
  body: { fontSize: 15, lineHeight: 24, textAlign: "center" },
  button: { minHeight: 48, borderRadius: 18, paddingHorizontal: 28, justifyContent: "center" },
  label: { fontSize: 16, fontWeight: "600" },
});
