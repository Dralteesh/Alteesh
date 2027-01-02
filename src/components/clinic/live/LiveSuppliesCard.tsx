import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { TYPE_META } from "@/constants/shiftTypes";
import { toggleSkipSupply } from "@/lib/visit/liveSession";
import type { SupplyLine } from "@/lib/treatment/supplies";
import { useClinic } from "@/store/clinic/useClinic";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import type { Appointment } from "@/types";

/**
 * مواد الإجراء المستهلكة: علّم ما لم يُستعمل أثناء الجلسة (يُحفظ في الموعد). الخصم الفعلي من المخزون
 * يبقى عند إنهاء الزيارة فقط (ورقة «إنهاء الزيارة»)، فلا يُخصم شيء إن لم تُنهَ.
 */
export function LiveSuppliesCard({ appt, lines }: { appt: Appointment; lines: SupplyLine[] }) {
  const chair = useUiPrefs((s) => s.chairMode);
  const update = useClinic((s) => s.updateAppointment);
  const green = TYPE_META.private.hex;
  const skip = appt.liveSkipSupply ?? [];
  return (
    <View>
      <Text w="semi" className="text-sm mb-1">المواد المستهلكة (تُخصم عند الإنهاء)</Text>
      {lines.map((l) => {
        const on = !skip.includes(l.itemId);
        return (
          <Pressable key={l.itemId} onPress={() => update(appt.id, { liveSkipSupply: toggleSkipSupply(appt.liveSkipSupply, l.itemId) })} className="flex-row items-center gap-3 py-2 border-t border-line">
            <Ionicons name={on ? "checkbox" : "square-outline"} size={chair ? 32 : 22} color={on ? green : Clr.faint} />
            <View className="flex-1">
              <Text w="semi" className={chair ? "text-lg" : ""}>{l.name} ×{l.qty} {l.unit}</Text>
              <Text className="text-xs text-muted">{l.short > 0 ? `المتاح ${l.available} فقط — يُنبَّه للنقص` : `المتاح ${l.available}`}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
