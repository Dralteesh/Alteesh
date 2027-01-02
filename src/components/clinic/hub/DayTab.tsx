import { select } from "@/lib/platform/haptics";
import { FreeSlotBanner } from "@/components/clinic/today/FreeSlotBanner";
import { MedicalAlertBar } from "@/components/clinic/patient/MedicalAlertBar";
import { Linking, Platform, View } from "react-native";
import { useState } from "react";
import { DayColumns } from "@/components/clinic/hub/DayColumns";
import { TodayFlow } from "@/components/clinic/today/TodayFlow";
import { useRouter } from "expo-router";
import { DaySchedule } from "@/components/clinic/today/DaySchedule";
import { NeedsList } from "@/components/clinic/today/NeedsList";
import { visitNeedsSheet } from "@/components/clinic/visit/VisitSheet";
import { useAgendaInput } from "@/hooks/schedule/useAgenda";
import { isConfirmed, statusMetaOf } from "@/lib/schedule/apptConfirm";
import { addDays, fmtDateShort, fmtTime, minutesToTime, toMinutes } from "@/lib/common/dates";
import { whatsappLink } from "@/lib/messaging/phone";
import { waName, waPhone } from "@/lib/patients/guardian";
import { setApptStatusWithUndo } from "@/lib/common/undoDelete";
import { useClinic } from "@/store/clinic/useClinic";
import { type Appointment, type AppointmentStatus, type Patient } from "@/types";
import type { DoubleBooking } from "@/lib/schedule/conflicts";
import type { NeedRow } from "@/lib/patients/needs";
import { waText } from "@/lib/messaging/waText";
import { BActions, BBig, BBtn, BChip, BEmpty, BPill, BSectionTitle, BSub, BTile, BTileHead, type BPillTone } from "@/components/bento/kit";
import { BS } from "@/design/bento";

type Props = {
  date: string;
  onDate: (d: string) => void;
  today: string;
  dayAppts: Appointment[];
  byId: Map<string, Patient>;
  clashes: DoubleBooking[];
  apptDays: Map<string, number>;
  needs: NeedRow[];
  rwAppt: boolean;
  onVisit: (apptId: string) => void;
  onLock?: (locked: boolean) => void;
  /** سطر ملخّص اليوم (منتهٍ / متوقع) */
  summary?: string;
};

const actions: { status: AppointmentStatus; label: string }[] = [
  { status: "arrived", label: "وصل" },
  { status: "done", label: "تم" },
  { status: "no_show", label: "لم يحضر" },
];

/** أقل عرض للمحتوى (دون الشريط الجانبي) لعرض «اليوم» بثلاثة أعمدة على ويندوز */
const COLUMNS_MIN = 900;

const PILL: Record<AppointmentStatus, BPillTone> = {
  scheduled: "info",
  arrived: "navy",
  done: "good",
  no_show: "bad",
  cancelled: "gray",
  postponed: "warn",
};

export function DayTab(props: Props) {
  const [w, setW] = useState(0);
  // الهاتف والآيباد على حالهما تمامًا
  if (Platform.OS !== "web") return <DayBody {...props} columns={false} />;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <DayBody {...props} columns={w >= COLUMNS_MIN} />
    </View>
  );
}

function DayBody({ date, onDate, today, dayAppts, byId, clashes, apptDays, needs, rwAppt, onVisit, onLock, summary, columns }: Props & { columns: boolean }) {
  const router = useRouter();
  const setStatus = useClinic((s) => s.setAppointmentStatus);
  const agendaInput = useAgendaInput();

  const remind = (a: Appointment, p?: Patient) => {
    if (!p || !waPhone(p)) return;
    const text = waText("reminder", { name: waName(p), date: a.date, time: a.startTime, procedure: a.procedure });
    Linking.openURL(whatsappLink(waPhone(p)!, text));
  };

  const postpone = (a: Appointment) => {
    setApptStatusWithUndo(a.id, "postponed", "أُجِّل الموعد");
    router.push({
      pathname: "/clinic/appointment-form",
      params: { patientId: a.patientId, procedure: a.procedure, date: addDays(a.date, 1) },
    });
  };

  const toggle = (a: Appointment, status: AppointmentStatus) => {
    if (status === "done" && a.status !== "done" && visitNeedsSheet(a)) return onVisit(a.id);
    select();
    setStatus(a.id, a.status === status ? "scheduled" : status);
  };

  // اليوم المحدد = اليوم: تدفّق «اليوم» نفسه (وصل ← بدأ ← إنهاء ← دفع + شريط المال)، وتبقى هنا بطاقات الملغى/المؤجَّل فقط.
  // أي يوم آخر: البطاقات القديمة كما كانت.
  const flow = date === today;
  const cards = flow ? dayAppts.filter((a) => a.status === "cancelled" || a.status === "postponed") : dayAppts;

  if (columns) {
    return (
      <DayColumns
        strip={
          <DaySchedule
            date={date}
            onDate={onDate}
            today={today}
            appts={dayAppts.filter((a) => a.status !== "cancelled" && a.status !== "postponed")}
            patients={byId}
            input={agendaInput}
            dotDays={apptDays}
            onOpenPatient={(id) => router.push({ pathname: "/clinic/patient/[id]", params: { id } })}
          onLock={onLock}
          />
        }
        date={date}
        onDate={onDate}
        today={today}
        dayAppts={dayAppts}
        byId={byId}
        clashes={clashes}
        needs={needs}
        rwAppt={rwAppt}
        onToggle={toggle}
        onPostpone={postpone}
        onRemind={remind}
      />
    );
  }

  return (
      <View style={{ marginTop: BS.gapLg, gap: BS.gap }}>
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
        <DaySchedule
          date={date}
          onDate={onDate}
          today={today}
          appts={dayAppts.filter((a) => a.status !== "cancelled" && a.status !== "postponed")}
          patients={byId}
          input={agendaInput}
          dotDays={apptDays}
          onOpenPatient={(id) => router.push({ pathname: "/clinic/patient/[id]", params: { id } })}
          onLock={onLock}
        />
        {flow && summary ? <BSub>{summary}</BSub> : null}
        {flow ? <TodayFlow /> : null}
        {!flow && dayAppts.length === 0 ? (
          <BEmpty icon="calendar-clock" title="لا مواعيد في هذا اليوم" hint="اضغط + لحجز موعد" actionLabel={rwAppt ? "حجز موعد" : undefined} onAction={rwAppt ? () => router.push({ pathname: "/clinic/appointment-form", params: { date } }) : undefined} />
        ) : (
          cards.map((a, i) => {
            const p = byId.get(a.patientId);
            const tone = "appt" as const;
            const end = minutesToTime(toMinutes(a.startTime) + a.durationMin);
            return (
              <BTile key={a.id} tone={tone} onPress={p ? () => router.push({ pathname: "/clinic/patient/[id]", params: { id: p.id } }) : undefined}>
                <BTileHead tone={tone} icon="calendar-tooth" label={`${fmtTime(a.startTime)} – ${fmtTime(end)}`} />
                <BBig tone={tone}>{p?.name ?? "مريض محذوف"}</BBig>
                <BSub tone={tone}>{a.procedure}</BSub>
                <BPill label={statusMetaOf(a).label} tone={isConfirmed(a) ? "good" : PILL[a.status]} />
                {p ? <MedicalAlertBar patient={p} compact /> : null}
                {rwAppt || waPhone(p) ? (
                  <BActions style={{ flexWrap: "wrap" }}>
                    {rwAppt
                      ? actions.map((x) => <BChip key={x.status} label={x.label} selected={a.status === x.status} onPress={() => toggle(a, x.status)} />)
                      : null}
                    {rwAppt ? <BBtn label="تأجيل" icon="time-outline" variant="soft" flex={false} onPress={() => postpone(a)} /> : null}
                    {waPhone(p) ? <BBtn label="واتساب" variant="good" flex={false} onPress={() => remind(a, p)} /> : null}
                  </BActions>
                ) : null}
                <FreeSlotBanner appt={a} />
              </BTile>
            );
          })
        )}
        {needs.length > 0 ? (
          <>
            <BSectionTitle title={`يحتاجون موعدًا (${needs.length})`} action="عرض الكل" onAction={() => router.push("/clinic/waitlist" as never)} />
            <NeedsList rows={needs.slice(0, 4)} />
          </>
        ) : null}
      </View>
    );
}
