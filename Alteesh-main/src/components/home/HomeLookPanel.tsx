import { Switch, View } from "react-native";
import { useRouter } from "expo-router";
import { AppIdentityPanel, TypeColorsPanel } from "@/components/settings/AppearanceParts";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Section } from "@/components/ui/Section";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { useSettings } from "@/store/useSettings";

const THEME_LABEL = { light: "فاتح", dark: "ليلي", system: "حسب الجهاز" } as const;

/**
 * إعدادات تخصيص الرئيسية: التحية، المظهر وحجم الخط، ألوان الأنواع، اسم التطبيق وشعاره،
 * عناصر الرئيسية، والأدوات المصغرة. تظهر تحت محرّر الكتل عند الضغط المطوّل في فراغ الرئيسية.
 */
export function HomeLookPanel() {
  const s = useSettings();
  const router = useRouter();
  const theme = s.themeMode ?? "light";
  return (
    <View style={{ marginTop: 4 }}>
      <Section title="التحية والمظهر وحجم الخط" badge={`${THEME_LABEL[theme]} • ${s.fontScale === 1 ? "عادي" : s.fontScale === 1.15 ? "كبير" : "كبير جدًا"}`} defaultOpen={false}>
        <Field label="اسمك (يظهر في التحية)" value={s.doctorName} onChangeText={(v) => s.update({ doctorName: v })} placeholder="مثال: حسن" />
        <Text w="semi" className="text-sm mb-1.5">
          المظهر
        </Text>
        <Segmented
          value={theme}
          onChange={(v) => s.update({ themeMode: v })}
          options={[
            { value: "light", label: "فاتح" },
            { value: "dark", label: "ليلي" },
            { value: "system", label: "حسب الجهاز" },
          ]}
        />
        <Text className="text-xs text-muted mt-1.5 mb-3">الوضع الليلي تجريبي: يُعاد بناء الواجهة عند التبديل. بعض الشاشات الخاصة (القرّاء، الطقس) تبقى بألوانها.</Text>
        <Text w="semi" className="text-sm mb-1.5">
          حجم الخط
        </Text>
        <Segmented
          value={String(s.fontScale ?? 1)}
          onChange={(v) => s.update({ fontScale: Number(v) })}
          options={[
            { value: "1", label: "عادي" },
            { value: "1.15", label: "كبير" },
            { value: "1.3", label: "كبير جدًا" },
          ]}
        />
      </Section>

      <Section title="ألوان الأنواع" badge="قوالب وألوان" defaultOpen={false}>
        <TypeColorsPanel />
      </Section>

      <Section title="اسم التطبيق وشعاره" badge={s.appName || "Dentist Planner"} defaultOpen={false}>
        <AppIdentityPanel />
      </Section>

      <Section title="عناصر الرئيسية" badge="المنبّهات والمستندات" defaultOpen={false}>
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pe-3">
            <Text w="semi">إظهار المنبّهات القادمة</Text>
            <Text className="text-xs text-muted">أخفها إن أردت رئيسية أخف</Text>
          </View>
          <Switch value={s.homeShowTasks} onValueChange={(v) => s.update({ homeShowTasks: v })} trackColor={{ true: Clr.accent, false: Clr.line2 }} thumbColor={Clr.white} />
        </View>
        <View className="flex-row items-center justify-between mt-4">
          <View className="flex-1 pe-3">
            <Text w="semi">إظهار المستندات الأخيرة</Text>
            <Text className="text-xs text-muted">آخر 3 مستندات أضفتها تحت المهام</Text>
          </View>
          <Switch value={s.homeShowDocs} onValueChange={(v) => s.update({ homeShowDocs: v })} trackColor={{ true: Clr.accent, false: Clr.line2 }} thumbColor={Clr.white} />
        </View>
      </Section>

      <Section title="الأدوات المصغرة والساعة" badge="ودجت وXiaomi Watch" defaultOpen={false}>
        <Text className="text-xs text-muted mb-2">ودجت الشاشة الرئيسية للهاتف وإشعارات Xiaomi Watch.</Text>
        <Button label="فتح الأدوات المصغرة" icon="watch-outline" variant="soft" onPress={() => router.push("/connect" as never)} />
      </Section>
    </View>
  );
}
