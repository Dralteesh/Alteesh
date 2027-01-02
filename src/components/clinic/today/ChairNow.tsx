import { PatientBrief } from "@/components/clinic/patient/PatientBrief";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import { BBtn, BChip } from "@/components/bento/kit";
import { TodayHero } from "@/components/clinic/today/TodayHero";
import { B, BS } from "@/design/bento";
import { chairMinutes, fmtChair, overrunMin } from "@/lib/schedule/chairTime";
import { fmtTime } from "@/lib/common/dates";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import type { Appointment, Patient } from "@/types";

export type ChairRow = { appt: Appointment; patient?: Patient; teeth: string[]; lateInstall?: boolean };

/** «على الكرسي الآن»: من بدأ علاجه ولم تنتهِ زيارته، مع المؤقت وتنبيهاته الطبية وزر الإنهاء */
export function ChairNow({ rows, now, canAppt, onFinish, onFile, onSession, onMore }: { rows: ChairRow[]; now: number; canAppt: boolean; onFinish: (id: string) => void; onFile: (patientId: string) => void; /** يفتح «الجلسة الجارية» */ onSession?: (id: string) => void; /** بقية إجراءات الموعد (دفع، تأجيل، اتصال...) */ onMore?: (id: string) => void }) {
  const chair = useUiPrefs((s) => s.chairMode);
  const setChair = useUiPrefs((s) => s.setChairMode);
  if (!rows.length) return null;
  return (
    <View className="mb-3" style={{ gap: BS.gap }}>
      {rows.map(({ appt: a, patient: p, teeth, lateInstall }, i) => {
        const m = chairMinutes(a, now) ?? 0;
        const over = overrunMin(a, now);
        return (
          <TodayHero
            key={a.id}
            label={`على الكرسي الآن${rows.length > 1 ? ` (${rows.length})` : ""} • حُجز ${fmtTime(a.startTime)}`}
            aside={i === 0 ? <BChip label="وضع الكرسي" selected={chair} onPress={() => setChair(!chair)} /> : null}
            patient={p}
            sub={`${a.procedure}${teeth.length ? ` • سن ${teeth.join("،")}` : ""}`}
            large={chair}
            corner={
              <View className="items-end">
                <Text w="bold" style={{ fontSize: chair ? 36 : 22, color: B.ink }} accessibilityLabel={`مضى ${fmtChair(m)} من ${a.durationMin} دقيقة`}>
                  {fmtChair(m)}
                </Text>
                <Text style={{ fontSize: 12, color: B.muted }}>من {a.durationMin} د</Text>
              </View>
            }
            actions={canAppt ? <BBtn label="إنهاء الزيارة" icon="checkmark-done" big={chair} flex={false} style={{ minHeight: chair ? 64 : BS.field }} onPress={() => onFinish(a.id)} /> : null}
            secondary={
              <>
                {onSession && canAppt ? <BBtn label="الجلسة" icon="clipboard-outline" variant="soft" big={chair} onPress={() => onSession(a.id)} /> : null}
                {p ? <BBtn label="الملف" icon="person-outline" variant="soft" big={chair} onPress={() => onFile(p.id)} /> : null}
                {onMore ? <BBtn label="المزيد" icon="ellipsis-horizontal" variant="soft" big={chair} onPress={() => onMore(a.id)} /> : null}
              </>
            }
            details={p ? <PatientBrief patientId={a.patientId} /> : undefined}
          >
            {over > 0 ? (
              <Text w="semi" style={{ fontSize: chair ? 16 : 13, color: B.warnInk }}>
                ⚠ تجاوز المدة المحجوزة بـ {fmtChair(over)}
              </Text>
            ) : null}
            {lateInstall ? <Text w="semi" style={{ fontSize: 13, color: B.badInk }}>عليه قسط متأخر</Text> : null}
          </TodayHero>
        );
      })}
    </View>
  );
}
