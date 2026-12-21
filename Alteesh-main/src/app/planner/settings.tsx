import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Logo } from "@/components/Logo";
import { PCard, PlannerShell } from "@/components/planner/kit";
import { Text } from "@/components/ui/Text";
import { PL } from "@/design/planner";
import { useAppTitle } from "@/lib/branding";
import { useSettings } from "@/store/useSettings";

type Item = { icon: keyof typeof Ionicons.glyphMap; title: string; hint: string; href: string };

const ITEMS: Item[] = [
  { icon: "book-outline", title: "دليل الميزات", hint: "شرح كل ميزة وأين تجدها: الوصفات، دليل الأدوية...", href: "/guide" },
  { icon: "settings-outline", title: "كل الإعدادات", hint: "الصلاة، الإجراءات، الأسعار، النسخ الاحتياطي...", href: "/account" },
  { icon: "sunny-outline", title: "المظهر", hint: "الألوان والشعار", href: "/?customize=1" },
  { icon: "images-outline", title: "شعارات العيادة في الخط الزمني", hint: "بدّل شعار كل إجراء: جاهز أو صورة من المعرض", href: "/?customize=1" },
  { icon: "cloud-upload-outline", title: "الحساب والمزامنة", hint: "النسخ الاحتياطي والمزامنة السحابية", href: "/account" },
  { icon: "lock-closed-outline", title: "الأمان والقفل", hint: "رمز القفل والبصمة", href: "/account" },
  { icon: "notifications-outline", title: "التذكيرات والأذكار", hint: "إشعارات الصلاة والأذكار", href: "/prayer-settings?s=reminders" },
  { icon: "business-outline", title: "أماكن العمل", hint: "المشفى والعيادة والأنواع", href: "/work-setup?tab=places" },
  { icon: "help-buoy-outline", title: "المساعدة والدعم", hint: "اقتراحات وملاحظات", href: "/connect" },
];

/** الإعدادات (الواجهة الجديدة): اختصارات إلى كل الإعدادات الأصلية */
export default function PlannerSettings() {
  const router = useRouter();
  const title = useAppTitle();
  const logo = useSettings((s) => s.logo);
  return (
    <PlannerShell title="الإعدادات">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: PL.cardStrong, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: PL.border }}>
        <Logo uri={logo} size={64} app />
        <View style={{ flex: 1 }}>
          <Text w="bold" style={{ fontSize: 20, color: PL.navy }}>
            {title}
          </Text>
          <Text style={{ color: PL.navySoft, fontSize: 12.5 }}>مساعد عيادة الأسنان</Text>
        </View>
      </View>

      <PCard style={{ marginTop: 14, paddingVertical: 4 }}>
        {ITEMS.map((it, i) => (
          <Pressable
            key={it.title}
            onPress={() => router.push(it.href as never)}
            style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: i === ITEMS.length - 1 ? 0 : 1, borderBottomColor: PL.border }}
          >
            <Ionicons name={it.icon} size={24} color={PL.blue} />
            <View style={{ flex: 1 }}>
              <Text w="semi" style={{ color: PL.navy }}>
                {it.title}
              </Text>
              <Text style={{ fontSize: 11.5, color: PL.muted }}>{it.hint}</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color={PL.muted} />
          </Pressable>
        ))}
      </PCard>
    </PlannerShell>
  );
}
