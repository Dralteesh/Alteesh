import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { fmtDateShort } from "@/lib/common/dates";
import { crownLabLine, type CrownLabDraft, type NextLine } from "@/lib/visit/liveFinish";
import { useUiPrefs } from "@/store/settings/useUiPrefs";

/**
 * «الخطوة التالية» (الدفعة 7): معاينة ما سيُقترح عند «إنهاء الزيارة» — المرحلة التالية ومتابعة النمط والمتابعة الدورية وبند الخطة —
 * وطلب المخبر الذي سيُنشأ من لون/مادة التاج. للعرض فقط: لا يُنشأ شيء قبل الإنهاء، والحجز والاختيار في ورقة الإنهاء.
 */
export function LiveNextCard({ lines, labs }: { lines: NextLine[]; labs: CrownLabDraft[] }) {
  const chair = useUiPrefs((s) => s.chairMode);
  return (
    <View>
      <Text w="semi" className="text-sm mb-1">الخطوة التالية</Text>
      {labs.map((d, i) => (
        <View key={`lab${i}`} className="flex-row items-start gap-2 py-1.5 border-t border-line">
          <Ionicons name="flask-outline" size={chair ? 22 : 18} color={Clr.accent} style={{ marginTop: 2 }} />
          <View className="flex-1">
            <Text w="semi" className={chair ? "text-base" : "text-sm"}>طلب مخبر: {crownLabLine(d)}</Text>
            <Text className="text-xs text-muted">يُنشأ عند الإنهاء بحالة «انطباع» (لم يُرسل)، وتلغيه من ورقة الإنهاء.</Text>
          </View>
        </View>
      ))}
      {lines.map((l) => (
        <View key={l.key} className="flex-row items-start gap-2 py-1.5 border-t border-line">
          <Ionicons name="calendar-outline" size={chair ? 22 : 18} color={Clr.soft} style={{ marginTop: 2 }} />
          <View className="flex-1">
            <Text w="semi" className={chair ? "text-base" : "text-sm"}>{l.title}</Text>
            <Text className="text-xs text-muted">{l.hint}{l.due ? ` • ${fmtDateShort(l.due)}` : ""}</Text>
          </View>
        </View>
      ))}
      {chair ? null : <Text className="text-xs text-muted mt-1">الحجز والاختيار في «إنهاء الزيارة».</Text>}
    </View>
  );
}
