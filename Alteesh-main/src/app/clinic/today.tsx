import { useRouter } from "expo-router";
import { TodayFlow, useTodaySummary } from "@/components/clinic/TodayFlow";
import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { useRole } from "@/hooks/useRole";
import { fmtMoney } from "@/lib/format";
import { toISO } from "@/lib/dates";
import { useSettings } from "@/store/useSettings";
import { useClinicBento } from "@/hooks/useBento";

/** شاشة اليوم: الترويسة وزر «موعد جديد»، والتدفّق كله في `TodayFlow` (وهو نفسه في تبويب «اليوم» بالعيادة) */
export default function TodayScreen() {
  const router = useRouter();
  const bento = useClinicBento();
  const { can } = useRole();
  const canAppt = can("clinic_appointments", true);
  const currency = useSettings((s) => s.currency);
  const { total, doneCount, expected } = useTodaySummary();
  const today = toISO(new Date());
  const newAppt = () => router.push({ pathname: "/clinic/appointment-form", params: { date: today } });
  return (
    <Screen
      title="اليوم في العيادة"
      subtitle={bento ? undefined : `${doneCount}/${total} منتهٍ • متوقع ${fmtMoney(expected, currency)}`}
      back
      stats={[
        { label: "منتهٍ", value: `${doneCount}/${total}` },
        { label: "متوقع", value: fmtMoney(expected, currency) },
      ]}
      cta={canAppt ? { label: "موعد جديد", icon: "add", onPress: newAppt } : undefined}
    >
      {!bento && canAppt ? <Button label="موعد جديد" icon="add" type="private" onPress={newAppt} /> : null}
      <TodayFlow />
    </Screen>
  );
}
