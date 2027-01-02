import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { Text } from "@/components/ui/Text";
import { fillPatch, type FillItem } from "@/lib/visit/liveExtra";

/** «املأ من آخر جلسة»: زر واحد يملأ الحقول الفارغة فقط بما استعمله الطبيب آخر مرة، مع بيان ما سيُملأ. لا يظهر إن لم يبق ما يُملأ */
export function LiveFillRow({ items, hex, onFill }: { items: FillItem[]; hex: string; onFill: (patch: Record<string, string | number>) => void }) {
  if (!items.length) return null;
  return (
    <View className="mb-2">
      <Chip label="املأ من آخر جلسة" icon="flash-outline" color={hex} onPress={() => onFill(fillPatch(items))} />
      <Text className="text-xs text-muted mt-1">{items.map((i) => i.label).join(" • ")}</Text>
    </View>
  );
}
