import { useRouter } from "expo-router";
import { fmtTime, relativeDay } from "@/lib/common/dates";
import { type Appointment } from "@/types";
import { BBig, BSub, BTile, BTileHead } from "@/components/bento/kit";

export function NextApptCard({ appt, name }: { appt: Appointment; name: string }) {
  const router = useRouter();
  return (
      <BTile tone="navy" accessibilityLabel={`الموعد القادم ${name}`} onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: appt.patientId } })}>
        <BTileHead tone="navy" icon="chair-clock" label={`القادم • ${relativeDay(appt.date)} • ${fmtTime(appt.startTime)}`} />
        <BBig tone="navy" size={28}>{name}</BBig>
        <BSub tone="navy" numberOfLines={1}>{appt.procedure}</BSub>
      </BTile>
    );
}
