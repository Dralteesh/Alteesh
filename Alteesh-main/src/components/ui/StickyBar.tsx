import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";

/**
 * شريط سفلي ثابت للنماذج (يوضع في overlay الخاص بـ Screen): سطر ملخص/نقص اختياري وأزرار الحفظ،
 * ويحترم حافة الشاشة السفلية.
 */
export function StickyBar({ note, children }: { note?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: Clr.surface,
        borderTopWidth: 1,
        borderTopColor: Clr.line,
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: Math.max(insets.bottom, 10),
      }}
    >
      {note ? (
        <Text className="text-xs text-muted mb-2" numberOfLines={1}>
          {note}
        </Text>
      ) : null}
      <View className="flex-row gap-2">{children}</View>
    </View>
  );
}
