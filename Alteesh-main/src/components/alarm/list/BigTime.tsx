import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import { INK } from "./theme";

export function BigTime({
  time,
  suffix,
  size,
  suffixSize,
  alpha = 1,
}: {
  time: string;
  suffix: string;
  size: number;
  suffixSize: number;
  alpha?: number;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6, opacity: alpha, direction: "ltr" }}>
      <Text w="bold" style={{ fontSize: size, lineHeight: size * 1.25, color: INK, fontVariant: ["tabular-nums"] }}>
        {time}
      </Text>
      <Text w="bold" style={{ fontSize: suffixSize, color: INK }}>
        {suffix}
      </Text>
    </View>
  );
}