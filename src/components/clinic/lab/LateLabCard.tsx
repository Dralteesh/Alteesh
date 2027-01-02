// بطاقة «مخبر متأخر» في صفحة اليوم: أعمال عند المخبر تجاوزت موعد تسليمها، لكلٍّ زر واتساب جاهز وفتح شاشة المخبر.
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { Chip } from "@/components/ui/Chip";
import { Text } from "@/components/ui/Text";
import { Pressable } from "@/components/ui/Press";
import { BBtn, BListCard, BListRow } from "@/components/bento/kit";
import { Clr } from "@/design/ui";
import { labOrderMessage, labSpecText } from "@/lib/treatment/labFlow";
import { whatsappLink } from "@/lib/messaging/phone";
import type { LabAlert } from "@/lib/patients/patientType";

const MAX = 3;

type Props = {
  alerts: LabAlert[];
  nameOf: (patientId: string) => string;
  clinic?: string;
  bento: boolean;
};

export function LateLabCard({ alerts, nameOf, clinic, bento }: Props) {
  const router = useRouter();
  if (alerts.length === 0) return null;
  const shown = alerts.slice(0, MAX);
  const rest = alerts.length - shown.length;
  const title = alerts.length === 1 ? "عمل مخبر متأخر" : `أعمال مخبر متأخرة (${alerts.length})`;
  const wa = (a: LabAlert) =>
    a.order.labPhone ? () => Linking.openURL(whatsappLink(a.order.labPhone!, labOrderMessage(a.order, { patient: nameOf(a.order.patientId), clinic, late: true }))) : undefined;
  const sub = (a: LabAlert) => `${nameOf(a.order.patientId)} • متأخر ${a.daysLate} يوم${a.order.labName ? ` • ${a.order.labName}` : ""}`;
  const openLab = () => router.push("/clinic/lab" as never);

  if (bento) {
    return (
      <View style={{ marginBottom: 12 }}>
        <BListCard title={title}>
          {shown.map((a, i) => {
            const send = wa(a);
            return (
              <BListRow
                key={a.order.id}
                title={`${a.order.work}${a.order.tooth ? ` (سن ${a.order.tooth})` : ""}`}
                sub={sub(a)}
                onPress={openLab}
                last={i === shown.length - 1 && rest === 0}
                trailing={send ? <BBtn icon="logo-whatsapp" variant="soft" flex={false} accessibilityLabel="تذكير المخبر بواتساب" onPress={send} /> : undefined}
              />
            );
          })}
          {rest > 0 ? <BListRow title={`و${rest} أخرى`} onPress={openLab} last /> : null}
        </BListCard>
      </View>
    );
  }

  return (
    <View className="mb-3 rounded-2xl p-3" style={{ backgroundColor: Clr.badBg }}>
      <Text w="bold" className="mb-1" style={{ color: Clr.badInk }}>
        {title}
      </Text>
      {shown.map((a) => {
        const send = wa(a);
        return (
          <View key={a.order.id} className="flex-row items-center justify-between py-1.5">
            <Pressable onPress={openLab} className="flex-1" accessibilityLabel={`فتح المخبر: ${a.order.work}`}>
              <Text w="semi" className="text-sm">
                {a.order.work}
                {a.order.tooth ? ` (سن ${a.order.tooth})` : ""}
              </Text>
              <Text className="text-xs" style={{ color: Clr.badInk }}>
                {sub(a)}
              </Text>
              {labSpecText(a.order) ? <Text className="text-xs text-muted">{labSpecText(a.order)}</Text> : null}
            </Pressable>
            {send ? <Chip label="تذكير" icon="logo-whatsapp" color={Clr.good} onPress={send} /> : null}
          </View>
        );
      })}
      {rest > 0 ? (
        <Pressable onPress={openLab} accessibilityLabel="كل الأعمال المتأخرة">
          <Text className="text-xs mt-1" style={{ color: Clr.badInk }}>
            و{rest} أخرى — افتح المخبر
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
