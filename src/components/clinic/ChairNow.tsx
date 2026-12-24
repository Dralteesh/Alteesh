import { PatientBrief } from "@/components/clinic/PatientBrief";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MedicalAlertBar } from "@/components/clinic/MedicalAlertBar";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { chairMinutes, fmtChair, overrunMin } from "@/lib/chairTime";
import { fmtTime } from "@/lib/dates";
import { useUiPrefs } from "@/store/useUiPrefs";
import type { Appointment, Patient } from "@/types";

export type ChairRow = { appt: Appointment; patient?: Patient; teeth: string[]; lateInstall?: boolean };

/** «على الكرسي الآن»: من بدأ علاجه ولم تنتهِ زيارته، مع المؤقت وتنبيهاته الطبية وزر الإنهاء */
export function ChairNow({ rows, now, canAppt, onFinish, onFile, onSession, onMore }: { rows: ChairRow[]; now: number; canAppt: boolean; onFinish: (id: string) => void; onFile: (patientId: string) => void; /** يفتح «الجلسة الجارية» */ onSession?: (id: string) => void; /** بقية إجراءات الموعد (دفع، تأجيل، اتصال...) */ onMore?: (id: string) => void }) {
  const chair = useUiPrefs((s) => s.chairMode);
  const setChair = useUiPrefs((s) => s.setChairMode);
  if (!rows.length) return null;
  return (
    <View className="mb-3">
      <View className="flex-row items-center mb-2">
        <Ionicons name="timer-outline" size={18} color={Clr.accent} />
        <Text w="semi" className="mx-1.5 flex-1">على الكرسي الآن ({rows.length})</Text>
        <Chip label="وضع الكرسي" icon="timer-outline" selected={chair} onPress={() => setChair(!chair)} />
      </View>
      {rows.map(({ appt: a, patient: p, teeth, lateInstall }) => {
        const m = chairMinutes(a, now) ?? 0;
        const over = overrunMin(a, now);
        return (
          <Card key={a.id} tone="appt" className="mb-2">
          <PatientBrief patientId={a.patientId} />
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pe-2">
                <Text w="bold" className={chair ? "text-2xl" : "text-base"} numberOfLines={1}>{p?.name ?? "مريض محذوف"}</Text>
                <Text className={chair ? "text-lg text-muted" : "text-sm text-muted"} numberOfLines={2}>
                  {a.procedure}
                  {teeth.length ? ` • سن ${teeth.join("،")}` : ""}
                  {chair ? "" : ` • حُجز ${fmtTime(a.startTime)}`}
                </Text>
              </View>
              <View className="items-end">
                <Text w="bold" className={chair ? "text-4xl" : "text-xl"} accessibilityLabel={`مضى ${fmtChair(m)} من ${a.durationMin} دقيقة`}>
                  {fmtChair(m)}
                </Text>
                {chair ? null : <Text className="text-xs text-muted">من {a.durationMin} د</Text>}
              </View>
            </View>
            {over > 0 ? (
              <Text w="semi" className={chair ? "text-base mt-1" : "text-xs mt-1"} style={{ color: Clr.warnInk }}>
                ⚠ تجاوز المدة المحجوزة بـ {fmtChair(over)}
              </Text>
            ) : null}
            {lateInstall ? <Text w="semi" className="text-xs mt-1" style={{ color: Clr.bad }}>عليه قسط متأخر</Text> : null}
            {p ? <MedicalAlertBar patient={p} /> : null}
            <View className="flex-row items-center gap-2 mt-3">
              {onSession && canAppt ? (
                <View className="flex-1">
                  <Button small={!chair} large={chair} label="الجلسة" icon="clipboard-outline" variant="soft" onPress={() => onSession(a.id)} />
                </View>
              ) : null}
              {canAppt ? (
                <View className="flex-1">
                  <Button small={!chair} large={chair} label="إنهاء" icon="checkmark-done" type="private" onPress={() => onFinish(a.id)} />
                </View>
              ) : null}
              {p ? (
                <View className="flex-1">
                  <Button small={!chair} large={chair} label="الملف" icon="person-outline" variant="soft" onPress={() => onFile(p.id)} />
                </View>
              ) : null}
              {onMore ? <Button small={!chair} large={chair} label="المزيد" variant="soft" onPress={() => onMore(a.id)} /> : null}
            </View>
          </Card>
        );
      })}
    </View>
  );
}
