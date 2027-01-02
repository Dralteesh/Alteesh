import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { FieldRow } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { PRAYER_LABELS, PRAYER_METHODS, PRAYER_ORDER } from "@/lib/islamic/prayer";
import { useSettings } from "@/store/settings/useSettings";
import type { PrayerMethodKey } from "@/types";

/** قسم «الحساب»: طريقة الحساب والمذهب والتعديل اليدوي بالدقائق */
export function PrayerCalcBody() {
  const s = useSettings();
  return (
    <Card>
        <FieldRow label="طريقة الحساب">
          {(Object.keys(PRAYER_METHODS) as PrayerMethodKey[]).map((k) => {
            const active = s.prayerMethod === k;
            return (
              <Pressable
                key={k}
                onPress={() => s.update({ prayerMethod: k })}
                className="flex-row items-center gap-3 py-2.5"
              >
                <Ionicons
                  name={active ? "radio-button-on" : "radio-button-off"}
                  size={22}
                  color={active ? Clr.good : Clr.faint}
                />
                <Text w={active ? "bold" : "regular"}>{PRAYER_METHODS[k].label}</Text>
              </Pressable>
            );
          })}
        </FieldRow>

        <FieldRow label="المذهب (وقت العصر)">
          <View className="flex-row gap-2">
            <Chip label="جمهور (ظل مثل)" selected={s.madhab === "shafi"} color={Clr.good} onPress={() => s.update({ madhab: "shafi" })} />
            <Chip label="حنفي (ظلان)" selected={s.madhab === "hanafi"} color={Clr.good} onPress={() => s.update({ madhab: "hanafi" })} />
          </View>
        </FieldRow>

        <FieldRow label="تعديل يدوي بالدقائق (لمطابقة تقويم الأوقاف)">
          {PRAYER_ORDER.map((k) => {
            const v = s.prayerAdjust[k] ?? 0;
            return (
              <View key={k} className="flex-row items-center justify-between py-1.5">
                <Text w="semi">{PRAYER_LABELS[k]}</Text>
                <View className="flex-row items-center gap-3">
                  <Pressable
                    onPress={() => s.setAdjust(k, v - 1)}
                    className="w-9 h-9 rounded-full bg-slate-100 items-center justify-center"
                  >
                    <Ionicons name="remove" size={18} color={Clr.ink} />
                  </Pressable>
                  <Text w="bold" className="w-10 text-center" style={{ fontVariant: ["tabular-nums"] }}>
                    {v > 0 ? `+${v}` : v}
                  </Text>
                  <Pressable
                    onPress={() => s.setAdjust(k, v + 1)}
                    className="w-9 h-9 rounded-full bg-slate-100 items-center justify-center"
                  >
                    <Ionicons name="add" size={18} color={Clr.ink} />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </FieldRow>
    </Card>
  );
}
