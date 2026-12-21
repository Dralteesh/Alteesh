import { Clr } from "@/design/ui";
import { select } from "@/lib/haptics";
import { Pressable } from "@/components/ui/Press";
import { FreeSlotBanner } from "@/components/clinic/FreeSlotBanner";
import { MedicalAlertBar } from "@/components/clinic/MedicalAlertBar";
import { Linking, Platform, View } from "react-native";
import { useState } from "react";
import { DayColumns } from "@/components/clinic/hub/DayColumns";
import { TodayFlow } from "@/components/clinic/TodayFlow";
import { useRouter } from "expo-router";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState, SectionHeader } from "@/components/ui/EmptyState";
import { DaySchedule } from "@/components/clinic/DaySchedule";
import { NeedsList } from "@/components/clinic/NeedsList";
import { visitNeedsSheet } from "@/components/clinic/VisitSheet";
import { useAgendaInput } from "@/hooks/useAgenda";
import { Text } from "@/components/ui/Text";
import { STATUS_META } from "@/constants/clinic";
import { isConfirmed, statusMetaOf } from "@/lib/apptConfirm";
import { addDays, fmtDateFull, fmtDateShort, fmtTime, minutesToTime, toMinutes } from "@/lib/dates";
import { whatsappLink } from "@/lib/phone";
import { waName, waPhone } from "@/lib/guardian";
import { setApptStatusWithUndo } from "@/lib/undoDelete";
import { useClinic } from "@/store/useClinic";
import { type Appointment, type AppointmentStatus, type Patient } from "@/types";
import type { DoubleBooking } from "@/lib/conflicts";
import type { NeedRow } from "@/lib/needs";
import { waText } from "@/lib/waText";
import { useClinicBento } from "@/hooks/useBento";
import { BActions, BBig, BBtn, BChip, BEmpty, BPill, BSectionTitle, BSub, BTile, BTileHead, type BPillTone } from "@/components/bento/kit";
import { BS, toneAt } from "@/design/bento";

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

function DayBody({ date, onDate, today, dayAppts, byId, clashes, apptDays, needs, rwAppt, onVisit, columns }: Props & { columns: boolean }) {
  const router = useRouter();
  const setStatus = useClinic((s) => s.setAppointmentStatus);
  const plans = useClinic((s) => s.plans);
  const agendaInput = useAgendaInput();
  const bento = useClinicBento();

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
    if (status === "done" && a.status !== "done" && visitNeedsSheet(a, plans)) return onVisit(a.id);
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

  if (bento) {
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
        />
        {flow ? <TodayFlow /> : null}
        {!flow && dayAppts.length === 0 ? (
          <BEmpty icon="calendar-clock" title="لا مواعيد في هذا اليوم" hint="اضغط + لحجز موعد" actionLabel={rwAppt ? "حجز موعد" : undefined} onAction={rwAppt ? () => router.push({ pathname: "/clinic/appointment-form", params: { date } }) : undefined} />
        ) : (
          cards.map((a, i) => {
            const p = byId.get(a.patientId);
            const tone = toneAt(i);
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

  return (
    <View className="mt-4">
      {clashes.length ? (
        <View className="rounded-2xl p-3 mb-3" style={{ backgroundColor: Clr.tint("#FEF2F2"), borderWidth: 1, borderColor: Clr.tint("#FECACA") }}>
          <Text w="semi" style={{ color: Clr.badInk }}>
            تعارض حجز ({clashes.length})
          </Text>
          {clashes.slice(0, 3).map((c, i) => (
            <Text key={i} className="text-sm mt-1" onPress={() => onDate(c.date)}>
              {fmtDateShort(c.date)} · {fmtTime(c.a.startTime)}: {byId.get(c.a.patientId)?.name ?? "مريض"} و{byId.get(c.b.patientId)?.name ?? "مريض"}
            </Text>
          ))}
        </View>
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
      />

      {flow ? <TodayFlow /> : null}
      {!flow && dayAppts.length === 0 ? (
        <Card>
          <EmptyState icon="calendar-clear-outline" title="لا مواعيد في هذا اليوم" hint="اضغط + لحجز موعد" actionLabel={rwAppt ? "حجز موعد" : undefined} onAction={rwAppt ? () => router.push({ pathname: "/clinic/appointment-form", params: { date } }) : undefined} />
        </Card>
      ) : (
        cards.map((a) => {
          const p = byId.get(a.patientId);
          const st = statusMetaOf(a);
          const end = minutesToTime(toMinutes(a.startTime) + a.durationMin);
          return (
            <Card key={a.id} accent="private" className="mb-3">
              <Pressable onPress={() => p && router.push({ pathname: "/clinic/patient/[id]", params: { id: p.id } })}>
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text w="bold" className="text-base">
                      {p?.name ?? "مريض محذوف"}
                    </Text>
                    <Text className="text-sm text-muted">
                      {fmtTime(a.startTime)} – {fmtTime(end)} • {a.procedure}
                    </Text>
                    {p ? <MedicalAlertBar patient={p} compact /> : null}
                  </View>
                  <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: st.soft }}>
                    <Text w="semi" className="text-xs" style={{ color: st.hex }}>
                      {st.label}
                    </Text>
                  </View>
                </View>
              </Pressable>

              <View className="flex-row flex-wrap gap-2 mt-3">
                {rwAppt && actions.map((x) => (
                  <Chip
                    key={x.status}
                    label={x.label}
                    selected={a.status === x.status}
                    color={STATUS_META[x.status].hex}
                    onPress={() => {
                      if (x.status === "done" && a.status !== "done" && visitNeedsSheet(a, plans)) return onVisit(a.id);
                      select();
                      setStatus(a.id, a.status === x.status ? "scheduled" : x.status);
                    }}
                  />
                ))}
                {rwAppt ? <Chip label="تأجيل" icon="time-outline" onPress={() => postpone(a)} /> : null}
                {waPhone(p) ? (
                  <Chip label="واتساب" icon="logo-whatsapp" color={Clr.good} onPress={() => remind(a, p)} />
                ) : null}
              </View>
              <FreeSlotBanner appt={a} />
            </Card>
          );
        })
      )}

      {needs.length > 0 && (
        <>
          <SectionHeader title={`يحتاجون موعدًا (${needs.length})`} action="عرض الكل" onAction={() => router.push("/clinic/waitlist" as never)} />
          <NeedsList rows={needs.slice(0, 4)} />
        </>
      )}
    </View>
  );
}
