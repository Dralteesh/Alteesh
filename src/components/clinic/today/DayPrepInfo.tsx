import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import type { DayPrep, Missing } from "@/lib/schedule/dayPrep";

/**
 * سطر الاستعداد (أ6) وشارات «ناقص قبل الموعد» (أ7) تحت بطاقة موعد في «اليوم».
 * لا يعرض شيئًا إن لم يكن هناك سطر ولا نواقص. الضغط على شارة النقص يفتح المكان الذي يُستكمل فيه.
 */
export function DayPrepInfo({ prep, onMissing, sub }: { prep: DayPrep; onMissing: (m: Missing) => void; sub?: string }) {
  if (!prep.line && !prep.missing.length) return null;
  return (
    <View style={{ marginTop: 6, gap: 6 }}>
      {prep.line ? <Text style={{ fontSize: 12, color: sub ?? Clr.mute }}>{prep.line}</Text> : null}
      {prep.missing.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {prep.missing.map((m) => (
            <Pressable
              key={m.kind}
              onPress={() => onMissing(m)}
              accessibilityLabel={`ناقص قبل الموعد: ${m.label}`}
              style={{ minHeight: 28, justifyContent: "center", borderRadius: 999, paddingHorizontal: 10, backgroundColor: Clr.warnBg, borderWidth: 1, borderColor: Clr.warn }}
            >
              <Text w="semi" style={{ fontSize: 12, color: Clr.warnInk }}>
                {m.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
