import { useState } from "react";
import { Linking, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { CHALLENGE_LABELS } from "@/lib/alarmChallenge";
import { select } from "@/lib/haptics";
import { useSettings } from "@/store/useSettings";
import { openAndroidSetting } from "@/lib/nativeExtras";
import type { AlarmChallenge } from "@/types";

const CHALLENGES: AlarmChallenge[] = ["math", "memory", "phrase", "shake", "hold", "none"];

/**
 * إعدادات المنبّهات (كانت في الإعدادات العامة): تحدّي الإيقاف الافتراضي لمنبّهات المناوبات،
 * ونصيحة ضمان وصول التنبيهات على هواتف Xiaomi. مطويّة بملخص حتى لا تزدحم الشاشة.
 */
export function AlarmDefaultsCard() {
  const [open, setOpen] = useState(false);
  const challenge = useSettings((s) => s.defaultAlarmChallenge);
  const update = useSettings((s) => s.update);
  return (
    <View style={{ backgroundColor: Clr.surface, borderRadius: 20, borderWidth: 1, borderColor: Clr.line, overflow: "hidden" }}>
      <Pressable
        onPress={() => {
          select();
          setOpen((o) => !o);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14 }}
      >
        <Ionicons name="options-outline" size={20} color={Clr.accent} />
        <View style={{ flex: 1 }}>
          <Text w="bold">إعدادات المنبّهات</Text>
          <Text className="text-xs text-muted">تحدّي الإيقاف الافتراضي: {CHALLENGE_LABELS[challenge]?.label ?? "—"}</Text>
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={Clr.faint} />
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
          <Text w="semi" className="text-sm mb-2">
            تحدّي الإيقاف الافتراضي لمنبّهات المناوبات
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {CHALLENGES.map((c) => (
              <Chip key={c} label={CHALLENGE_LABELS[c].label} selected={challenge === c} color="#C2410C" onPress={() => update({ defaultAlarmChallenge: c })} />
            ))}
          </View>
          <View className="flex-row items-start gap-3 mt-4">
            <Ionicons name="battery-charging-outline" size={22} color="#C2410C" />
            <View className="flex-1">
              <Text w="semi">لضمان وصول التنبيهات على هواتف Xiaomi</Text>
              <Text className="text-sm text-muted mt-0.5">أوقف توفير البطارية عن التطبيق وفعّل «التشغيل التلقائي».</Text>
            </View>
          </View>
          <View className="mt-3">
            <Button label="فتح إعدادات التطبيق" variant="soft" icon="settings-outline" onPress={() => Linking.openSettings()} />
          </View>
          <View className="mt-2 gap-2">
            <Button label="استثناء من توفير البطارية" variant="soft" icon="battery-charging-outline" onPress={() => openAndroidSetting("battery")} />
            <Button label="السماح بالمنبّهات الدقيقة" variant="soft" icon="alarm-outline" onPress={() => openAndroidSetting("exactAlarm")} />
            <Button label="إعدادات إشعارات التطبيق" variant="soft" icon="notifications-outline" onPress={() => openAndroidSetting("notifications")} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
