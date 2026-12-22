import { useRouter } from "expo-router";
import { TodayFlow, useTodaySummary } from "@/components/clinic/TodayFlow";
import { Screen } from "@/components/ui/Screen";
import { useRole } from "@/hooks/useRole";
import { fmtMoney } from "@/lib/format";
import { toISO } from "@/lib/dates";
import { useSettings } from "@/store/useSettings";

/** شاشة اليوم: الترويسة وزر «موعد جديد»، والتدفّق كله في `TodayFlow` (وهو نفسه في تبويب «اليوم» بالعيادة) */
export default function TodayScreen() {
  const router = useRouter();
  const { can } = useRole();
  const canAppt = can("clinic_appointments", true);
  const currency = useSettings((s) => s.currency);
  const { total, doneCount, expected } = useTodaySummary();
  const today = toISO(new Date());
  const newAppt = () => router.push({ pathname: "/clinic/appointment-form", params: { date: today } });
  return (
    <Screen
      title="اليوم في العيادة"
      subtitle={undefined}
      back
      stats={[
        { label: "منتهٍ", value: `${doneCount}/${total}` },
        { label: "متوقع", value: fmtMoney(expected, currency) },
      ]}
      cta={canAppt ? { label: "موعد جديد", icon: "add", onPress: newAppt } : undefined}
    >
      {null}
      <TodayFlow />
    </Screen>
  );
}
