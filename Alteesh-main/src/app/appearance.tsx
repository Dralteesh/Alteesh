import { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Chip } from "@/components/ui/Chip";
import { Screen } from "@/components/ui/Screen";
import { Clr } from "@/design/ui";
import { HomeLookBody } from "@/components/settings/appearance/HomeLookBody";
import { ModeFontBody } from "@/components/settings/appearance/ModeFontBody";
import { TypesLogosBody } from "@/components/settings/appearance/TypesLogosBody";
import { UiPrefsBody } from "@/components/settings/appearance/UiPrefsBody";

/** أقسام صفحة المظهر؛ المفتاح هو قيمة ‎?s=‎ في الرابط */
export const APPEARANCE_SECTIONS = [
  { key: "mode", label: "الوضع والخط" },
  { key: "look", label: "الشكل والكثافة" },
  { key: "home", label: "الرئيسية" },
  { key: "types", label: "الأنواع والشعارات" },
] as const;
type SectionKey = (typeof APPEARANCE_SECTIONS)[number]["key"];

const toKey = (v?: string): SectionKey => (APPEARANCE_SECTIONS.some((x) => x.key === v) ? (v as SectionKey) : "mode");

/** المظهر كله في صفحة واحدة بأقسام (الوضع والخط، الشكل والكثافة، الرئيسية، الأنواع والشعارات) */
export default function AppearanceScreen() {
  const { s: param } = useLocalSearchParams<{ s?: string }>();
  const [sec, setSec] = useState<SectionKey>(toKey(param));
  useEffect(() => setSec(toKey(param)), [param]);
  return (
    <Screen title="المظهر" subtitle="الوضع، الألوان، الكثافة، الرئيسية، الشعارات" back>
      <View className="flex-row flex-wrap gap-2 mb-3">
        {APPEARANCE_SECTIONS.map((x) => (
          <Chip key={x.key} label={x.label} selected={sec === x.key} color={Clr.accent} onPress={() => setSec(x.key)} />
        ))}
      </View>
      {sec === "mode" ? <ModeFontBody /> : null}
      {sec === "look" ? <UiPrefsBody /> : null}
      {sec === "home" ? <HomeLookBody /> : null}
      {sec === "types" ? <TypesLogosBody /> : null}
    </Screen>
  );
}
