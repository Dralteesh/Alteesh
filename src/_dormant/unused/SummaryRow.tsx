import { Clr } from "@/design/ui";
import { TYPE_META } from "@/constants/shiftTypes";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import { fmtMoneyP } from "@/lib/security/privacy";

export function SummaryRow({ todayCount, activeCount, totalDebt, currency }: { todayCount: number; activeCount: number; totalDebt?: number; currency: string }) {
  return (
      <View className="flex-row gap-2.5 mb-4">
        {[
          { label: "مواعيد اليوم", value: String(todayCount), hex: TYPE_META.private.inkHex, soft: TYPE_META.private.soft },
          { label: "قيد المعالجة", value: String(activeCount), hex: Clr.info, soft: Clr.blueSoft },
          // المجموع يُخفى عمّن لا يرى المالية
          ...(totalDebt === undefined ? [] : [{ label: "ذمم المرضى", value: fmtMoneyP(totalDebt, currency), hex: Clr.bad, soft: Clr.badBg, small: true }]),
        ].map((c) => (
          <View key={c.label} className="flex-1 rounded-2xl p-3" style={{ backgroundColor: c.soft }}>
            <Text className="text-xs" style={{ color: c.hex }}>
              {c.label}
            </Text>
            <Text w="bold" className={c.small ? "text-base" : "text-2xl"} style={{ color: c.hex }} numberOfLines={1} adjustsFontSizeToFit>
              {c.value}
            </Text>
          </View>
        ))}
      </View>
  );
}
