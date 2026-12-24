import { useRouter } from "expo-router";
import { TodayFlow, useTodaySummary } from "@/components/clinic/TodayFlow";
import { Screen } from "@/components/ui/Screen";
import { useRole } from "@/hooks/useRole";
import { fmtMoneyP, useHideMoney } from "@/lib/privacy";
import { toISO } from "@/lib/dates";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";

/** شاشة اليوم: الترويسة وزر «موعد جديد»، والتدفّق كله في `TodayFlow` (وهو نفسه في تبويب «اليوم» بالعيادة) */
export default function TodayScreen() {
  const router = useRouter();
  const { can } = useRole();
  const canAppt = can("clinic_appointments", true);
  const currency = useSettings((s) => s.currency);
  const { total, doneCount, expected } = useTodaySummary();
  const today = toISO(new Date());
  useHideMoney();
  // المبالغ لمن يرى المالية فقط (الممرضة لا تراها)، وتُخفى مع «إخفاء المبالغ»
  const seesMoney = can("clinic_payments");
  const collected = useClinic((s) => s.payments).filter((x) => x.date === today).reduce((a, x) => a + x.amount, 0);
  const newAppt = () => router.push({ pathname: "/clinic/appointment-form", params: { date: today } });
  return (
    <Screen
      title="اليوم في العيادة"
      subtitle={undefined}
      back
      stats={[
        { label: "منتهٍ", value: `${doneCount}/${total}` },
        ...(seesMoney
          ? [
              { label: "مقبوض", value: fmtMoneyP(collected, currency) },
              { label: "متوقع", value: fmtMoneyP(expected, currency) },
            ]
          : []),
      ]}
      cta={canAppt ? { label: "موعد جديد", icon: "add", onPress: newAppt } : undefined}
    >
      {null}
      <TodayFlow />
    </Screen>
  );
}
