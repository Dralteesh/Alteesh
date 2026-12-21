import { View } from "react-native";
import { Skull, type SkullMood } from "@/components/brand/Skull";
import { SHOW_MASCOTS } from "@/components/brand/mascotFlag";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";

export type SterilStatus = {
  hasCycles: boolean;
  failedRecent: number;
  sporeOverdue: boolean;
  expiring: number;
};

/** حالة الجمجمة وعبارتها من وضع التعقيم: الأخطر أولًا (فاشلة ← اختبار متأخر ← تنتهي قريبًا ← سليم) */
export function sterilMood(s: SterilStatus): { mood: SkullMood; title: string; hint: string } {
  if (s.failedRecent > 0) return { mood: "error", title: "دورة فاشلة", hint: "لا تستعمل أدوات تلك الدورة قبل إعادة تعقيمها." };
  if (s.sporeOverdue) return { mood: "worried", title: "الاختبار البيولوجي متأخر", hint: "سجّل اختبارًا جديدًا لتطمئن على الجهاز." };
  if (s.expiring > 0) return { mood: "worried", title: `${s.expiring} حمولة تنتهي قريبًا`, hint: "استعملها أو أعد تعقيمها قبل انتهاء الصلاحية." };
  if (s.hasCycles) return { mood: "happy", title: "كل شيء سليم", hint: "الدورات صالحة والاختبار البيولوجي ضمن المدة." };
  return { mood: "idle", title: "ابدأ السجل", hint: "سجّل أول دورة تعقيم." };
}

/** شخصية سجل التعقيم: تُنبّه بتعبيرها قبل أن تقرأ الأرقام */
export function SterilMascot({ status }: { status: SterilStatus }) {
  const m = sterilMood(status);
  return (
    <Card className="mb-3">
      <View className="flex-row items-center gap-3">
        {SHOW_MASCOTS ? <Skull mood={m.mood} size={56} /> : null}
        <View className="flex-1">
          <Text w="semi">{m.title}</Text>
          <Text className="text-sm text-muted">{m.hint}</Text>
        </View>
      </View>
    </Card>
  );
}
