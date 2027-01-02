import { View } from "react-native";
import { router } from "expo-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { useDevice } from "@/store/settings/useDevice";
import { useSettings } from "@/store/settings/useSettings";

const LABELS: Record<string, string> = {
  work: "الدوام والمالية",
  prayer: "الصلاة والموقع",
  ui: "الشاشة الرئيسية",
  app: "قفل التطبيق",
};
const ORDER = ["work", "prayer", "ui", "app"];

/** بطاقة الرئيسية «أكمل إعدادك»: تُعرض ما دامت هناك خطوات مؤجَّلة من الإعداد الأولي، وتختفي بإكمالها */
export function SetupLaterCard() {
  const later = useDevice((s) => s.onboardLater);
  const onboarded = useSettings((s) => s.onboarded);
  const pending = ORDER.filter((x) => (later ?? []).includes(x));
  if (!onboarded || !pending.length) return null;
  return (
    <View style={{ marginBottom: 12 }}>
      <Card>
        <Text w="semi" className="mb-1">
          أكمل إعدادك
        </Text>
        <Text className="text-xs text-muted mb-3 leading-5">المتبقي: {pending.map((x) => LABELS[x]).join("، ")}. الآن تعمل القيم الافتراضية.</Text>
        <Button label="أكمل الآن" icon="arrow-back" onPress={() => router.push("/onboarding?resume=1" as never)} />
      </Card>
    </View>
  );
}
