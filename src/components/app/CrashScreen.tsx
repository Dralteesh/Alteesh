import { useEffect, useState } from "react";
import { Appearance, Platform, Pressable, Share, StyleSheet, Text, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { buildProblemReport } from "@/lib/guide/problemReport";

/** نص البلاغ التلقائي: لا نص خطأ ولا بيانات (قد يحوي الخطأ أسماء مرضى) */
const CRASH_TEXT = "توقّف التطبيق فجأة وظهرت شاشة «حدث خطأ غير متوقع».";

function appVersion(): string | undefined {
  try {
    return require("expo-constants").default?.expoConfig?.version as string | undefined;
  } catch {
    return undefined;
  }
}

/**
 * شاشة العطل العامة (ErrorBoundary لجذر التطبيق).
 * عمدًا بمكوّنات React Native الأساسية فقط، بلا متاجر ولا ثيم ولا خطوط مخصّصة ولا تنقّل: قد يكون أحدها سبب العطل.
 * لا تعرض نص الخطأ ولا ترسله: قد يحوي بيانات مرضى، وهذه الشاشة تظهر قبل قفل التطبيق.
 * «أبلغ عن مشكلة» تفتح نافذة المشاركة بنص جاهز (الإصدار والجهاز والوقت فقط) ويرسله الطبيب بنفسه.
 */
export function CrashScreen({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    if (__DEV__) console.warn("app crashed:", error?.message);
  }, [error]);

  const report = async () => {
    const msg = buildProblemReport({
      kind: "bug",
      text: CRASH_TEXT,
      appVersion: appVersion(),
      platform: Platform.OS,
      osVersion: String(Platform.Version ?? ""),
      at: new Date().toISOString(),
    });
    try {
      await Share.share({ message: msg });
      setNote(null);
    } catch {
      try {
        await require("expo-clipboard").setStringAsync(msg);
        setNote("تم نسخ البلاغ؛ الصقه في واتساب أو الإيميل.");
      } catch {
        setNote("تعذّر فتح المشاركة والنسخ.");
      }
    }
  };

  const dark = Appearance.getColorScheme() === "dark";
  const ink = dark ? "#F1F5F9" : "#1E2229";
  const bg = dark ? "#111418" : "#F4F4F4";
  return (
    <View style={[s.page, { backgroundColor: bg }]}>
      <Text accessibilityRole="header" style={[s.title, { color: ink }]}>
        عذرًا، توقّف التطبيق فجأة
      </Text>
      <Text style={[s.body, { color: ink }]}>اضغط «إعادة المحاولة». إن تكرّر الأمر أغلق التطبيق وافتحه من جديد.</Text>
      <Pressable accessibilityRole="button" onPress={() => retry()} style={[s.button, { backgroundColor: ink }]}>
        <Text style={[s.label, { color: bg }]}>إعادة المحاولة</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={report} style={[s.button, s.outline, { borderColor: ink }]}>
        <Text style={[s.label, { color: ink }]}>أبلغ عن مشكلة</Text>
      </Pressable>
      <Text style={[s.small, { color: ink }]}>{note ?? "البلاغ يحوي رقم الإصدار ونوع الجهاز فقط، بلا أي بيانات مرضى، وأنت تختار أين تُرسله."}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 },
  title: { fontSize: 20, fontWeight: "700", textAlign: "center" },
  body: { fontSize: 15, lineHeight: 24, textAlign: "center" },
  button: { minHeight: 48, borderRadius: 18, paddingHorizontal: 28, justifyContent: "center", alignItems: "center" },
  outline: { borderWidth: 1.5 },
  label: { fontSize: 16, fontWeight: "600" },
  small: { fontSize: 12, lineHeight: 18, textAlign: "center", opacity: 0.7 },
});
