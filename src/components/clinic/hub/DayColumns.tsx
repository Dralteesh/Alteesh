/**
 * «اليوم» بثلاثة أعمدة (ويندوز، شاشة عريضة). من اليمين (RTL): التنبيهات ومن يحتاج موعدًا،
 * ثم جدول اليوم في الوسط، ثم تفاصيل الموعد المحدَّد. الهاتف لا يعرض هذا المكوّن (انظر DayTab).
 */
import { useLateInstall } from "@/hooks/money/useLateInstall";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { FreeSlotBanner } from "@/components/clinic/today/FreeSlotBanner";
import { MedicalAlertBar } from "@/components/clinic/patient/MedicalAlertBar";
import { NeedsList } from "@/components/clinic/today/NeedsList";
import { BActions, BBig, BBtn, BChip, BEmpty, BPill, BSectionTitle, BSub, BTile, type BPillTone } from "@/components/bento/kit";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { STATUS_META } from "@/constants/clinic";
import { isConfirmed, statusMetaOf } from "@/lib/schedule/apptConfirm";
import { BS } from "@/design/bento";
import { Clr } from "@/design/ui";
import { useRole } from "@/hooks/clinic/useRole";
import { useScreenShortcuts } from "@/hooks/ui/useScreenShortcuts";
import { fmtDateShort, fmtTime, minutesToTime, toMinutes } from "@/lib/common/dates";
import { pickAppt } from "@/lib/schedule/daySelect";
import { stepIndex } from "@/lib/desktop/listNav";
import { fmtMoneyP } from "@/lib/security/privacy";
import type { DoubleBooking } from "@/lib/schedule/conflicts";
import type { NeedRow } from "@/lib/patients/needs";
import { patientBalance, useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import type { Appointment, AppointmentStatus, Patient } from "@/types";

type Props = {
  /** شريط الأيام (يأتي من DayTab) */
  strip: ReactNode;
  date: string;
  onDate: (d: string) => void;
  today: string;
  dayAppts: Appointment[];
  byId: Map<string, Patient>;
  clashes: DoubleBooking[];
  needs: NeedRow[];
  rwAppt: boolean;
  onToggle: (a: Appointment, status: AppointmentStatus) => void;
  onPostpone: (a: Appointment) => void;
  onRemind: (a: Appointment, p?: Patient) => void;
};

const ACTIONS: { status: AppointmentStatus; label: string }[] = [
  { status: "arrived", label: "وصل" },
  { status: "done", label: "تم" },
  { status: "no_show", label: "لم يحضر" },
];

const PILL: Record<AppointmentStatus, BPillTone> = {
  scheduled: "info",
  arrived: "navy",
  done: "good",
  no_show: "bad",
  cancelled: "gray",
  postponed: "warn",
};

const range = (a: Appointment) => `${fmtTime(a.startTime)} – ${fmtTime(minutesToTime(toMinutes(a.startTime) + a.durationMin))}`;

export function DayColumns({ strip, date, onDate, today, dayAppts, byId, clashes, needs, rwAppt, onToggle, onPostpone, onRemind }: Props) {
  const lateInstall = useLateInstall();
  const router = useRouter();
  const [chosen, setChosen] = useState<string | null>(null);
  const now = new Date();
  const sel = pickAppt(dayAppts, chosen, date === today, now.getHours() * 60 + now.getMinutes());
  const patient = sel ? byId.get(sel.patientId) : undefined;

  const seesMoney = useRole().can("clinic_payments");
  const currency = useSettings((s) => s.currency);
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const balance = patient && seesMoney ? patientBalance(patient.id, sessions, payments).balance : 0;

  const step = (delta: number) => {
    const i = stepIndex(dayAppts.length, dayAppts.findIndex((a) => a.id === sel?.id), delta);
    if (i >= 0) setChosen(dayAppts[i].id);
  };
  const openFile = () => patient && router.push({ pathname: "/clinic/patient/[id]", params: { id: patient.id } });
  const edit = () => sel && rwAppt && router.push({ pathname: "/clinic/appointment-form", params: { id: sel.id } });
  useScreenShortcuts([
    { spec: "Up", label: "الموعد السابق", run: () => step(-1) },
    { spec: "Down", label: "الموعد التالي", run: () => step(1) },
    { spec: "Ctrl+O", label: "فتح ملف المريض", run: openFile },
    ...(rwAppt ? [{ spec: "Ctrl+E", label: "تعديل الموعد", run: edit }] : []),
  ]);

  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: BS.gap, marginTop: BS.gapLg }}>
      {/* العمود الأيمن: التنبيهات ومن يحتاج موعدًا */}
      <View style={{ flex: 3, minWidth: 0, gap: BS.gap }}>
        {clashes.length ? (
          <BTile tone="bad">
            <BBig tone="bad" size={15}>{`تعارض حجز (${clashes.length})`}</BBig>
            {clashes.slice(0, 3).map((c, i) => (
              <BBtn
                key={i}
                variant="text"
                flex={false}
                label={`${fmtDateShort(c.date)} · ${fmtTime(c.a.startTime)}: ${byId.get(c.a.patientId)?.name ?? "مريض"} و${byId.get(c.b.patientId)?.name ?? "مريض"}`}
                onPress={() => onDate(c.date)}
              />
            ))}
          </BTile>
        ) : null}
        {needs.length > 0 ? (
          <>
            <BSectionTitle title={`يحتاجون موعدًا (${needs.length})`} action="عرض الكل" onAction={() => router.push("/clinic/waitlist" as never)} />
            <NeedsList rows={needs.slice(0, 6)} />
          </>
        ) : (
          <BEmpty icon="calendar-clock" title="لا أحد بانتظار موعد" />
        )}
      </View>

      {/* الوسط: جدول اليوم */}
      <View style={{ flex: 4, minWidth: 0, gap: 8 }}>
        {strip}
        {dayAppts.length === 0 ? (
          <BEmpty icon="calendar-clock" title="لا مواعيد في هذا اليوم" hint="Ctrl+Shift+N لحجز موعد" />
        ) : (
          dayAppts.map((a) => {
            const on = a.id === sel?.id;
            return (
              <Pressable
                key={a.id}
                onPress={() => setChosen(a.id)}
                accessibilityState={{ selected: on }}
                style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 16, backgroundColor: Clr.surface, borderWidth: 2, borderColor: on ? Clr.ink : Clr.line }}
              >
                <Text w="bold" style={{ width: 84, fontSize: 14, color: Clr.ink }}>{fmtTime(a.startTime)}</Text>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text w="bold" numberOfLines={1} style={{ fontSize: 16, color: Clr.ink }}>{byId.get(a.patientId)?.name ?? "مريض محذوف"}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 12, color: Clr.mute }}>{a.procedure}</Text>
                </View>
                <BPill label={statusMetaOf(a).label} tone={isConfirmed(a) ? "good" : PILL[a.status]} />
              </Pressable>
            );
          })
        )}
      </View>

      {/* العمود الأيسر: تفاصيل الموعد المحدَّد */}
      <View style={{ flex: 4, minWidth: 0 }}>
        {sel ? (
          <BTile>
            <BSub>{range(sel)}</BSub>
            <BBig size={24} numberOfLines={2}>{patient?.name ?? "مريض محذوف"}</BBig>
            <BSub numberOfLines={4} size={16}>{sel.procedure}</BSub>
            {patient?.phone ? <BSub>{patient.phone}</BSub> : null}
            {balance > 0 ? <BPill label={`عليه ${fmtMoneyP(balance, currency)}`} tone="warn" /> : null}
            {patient && lateInstall.has(patient.id) ? <BPill label="عليه قسط متأخر" tone="bad" /> : null}
            {patient ? <MedicalAlertBar patient={patient} /> : null}
            {rwAppt ? (
              <BActions style={{ flexWrap: "wrap" }}>
                {ACTIONS.map((x) => (
                  <BChip key={x.status} label={x.label} selected={sel.status === x.status} onPress={() => onToggle(sel, x.status)} style={sel.status === x.status ? undefined : { backgroundColor: Clr.surface, borderWidth: 1, borderColor: Clr.line }} />
                ))}
              </BActions>
            ) : null}
            <BActions style={{ flexWrap: "wrap" }}>
              {patient ? <BBtn label="فتح الملف" icon="person-outline" flex={false} onPress={openFile} /> : null}
              {rwAppt ? <BBtn label="تعديل" icon="create-outline" variant="soft" flex={false} onPress={edit} /> : null}
              {rwAppt ? <BBtn label="تأجيل" icon="time-outline" variant="soft" flex={false} onPress={() => onPostpone(sel)} /> : null}
              {patient?.phone ? <BBtn label="واتساب" variant="good" flex={false} onPress={() => onRemind(sel, patient)} /> : null}
            </BActions>
            <FreeSlotBanner appt={sel} />
          </BTile>
        ) : (
          <BEmpty icon="tooth" title="لا موعد محدَّد" />
        )}
      </View>
    </View>
  );
}
