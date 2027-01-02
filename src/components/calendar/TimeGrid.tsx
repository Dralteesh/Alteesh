import { toast } from "@/store/ui/useToast";
import { Clr } from "@/design/ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, View } from "react-native";
import { DateTime } from "luxon";
import {
  CalendarBody,
  CalendarContainer,
  CalendarHeader,
  type CalendarKitHandle,
  type EventItem,
  type OnCreateEventResponse,
  type OnEventResponse,
} from "@/vendor/calendar-kit";
import { TYPE_META } from "@/constants/shiftTypes";
import { DAYS_SHORT } from "@/constants/arabic";
import { agendaFor, type AgendaInput, type AgendaItem } from "@/lib/schedule/agenda";
import { summarizeClashes, findClashes } from "@/lib/schedule/conflicts";
import { addDays, minutesToTime, toMinutes, todayISO } from "@/lib/common/dates";
import { useClinic } from "@/store/clinic/useClinic";
import { usePlanner } from "@/store/personal/usePlanner";

const WINDOW = 21; // أيام قبل/بعد مركز النافذة
const ZONE = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "local";
  } catch {
    return "local";
  }
})();

const LOCALES = {
  ar: { weekDayShort: DAYS_SHORT, meridiem: { ante: "ص", post: "م" }, more: "المزيد" },
};

/** دالة (لا ثابت) حتى تتبع ألوانها الوضع الليلي عند كل رسم */
const getTheme = () => ({
  colors: { primary: Clr.accent, onPrimary: Clr.white, background: Clr.surface, onBackground: Clr.ink, border: Clr.line3, text: Clr.ink, surface: Clr.bgSoft, onSurface: Clr.mute2 },
  textStyle: { fontFamily: "Cairo_400Regular" },
  hourTextStyle: { fontSize: 11, color: Clr.mute2 },
});

const diffDays = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/** يحوّل عنصر الأجندة إلى حدث للمكتبة (ضمن يوم واحد: المناوبات الطويلة تُقصّ عند منتصف الليل) */
function toEvent(it: AgendaItem): EventItem {
  const meta = TYPE_META[it.type];
  const endM = it.endsNextDay ? 1439 : Math.max(toMinutes(it.endTime), toMinutes(it.startTime) + 15);
  const hhmm = (m: number) => minutesToTime(Math.min(m, 1439));
  return {
    id: it.key,
    title: it.subtitle ? `${it.title} · ${it.subtitle}` : it.title,
    color: meta?.hex ?? Clr.accent,
    titleColor: meta?.onSolid ?? Clr.white,
    start: { dateTime: `${it.date}T${it.startTime}:00` },
    end: { dateTime: `${it.date}T${hhmm(endM)}:00` },
  };
}

type Props = {
  /** اليوم الذي يبدأ منه العرض */
  date: string;
  input: AgendaInput;
  /** عدد الأيام الظاهرة: 1 أو 3 أو 7 */
  days?: 1 | 3 | 7;
  onOpen: (item: AgendaItem) => void;
  /** ضغطة مطوّلة على خانة فارغة */
  onAdd?: (date: string, startTime: string) => void;
  onDateChange?: (iso: string) => void;
  /** تظليل الأوقات المشغولة بدوام/مناوبة (لا يمنع السحب إليها) */
  shadeShifts?: boolean;
};

/**
 * جدول زمني بالسحب والإفلات (من مكتبة calendar-kit): اسحب موعدًا أو نشاطًا مطوّلًا لتغيير وقته/يومه،
 * اضغط مطوّلًا على فراغ لإضافة، واقرص للتكبير. الدوام/المناوبات المتكرّرة أو الأطول من يوم تُفتح للتعديل ولا تُسحب.
 */
export function TimeGrid({ date, input, days = 3, onOpen, onAdd, onDateChange, shadeShifts = true }: Props) {
  const ref = useRef<CalendarKitHandle>(null);
  const [center, setCenter] = useState(date);
  const updateAppointment = useClinic((s) => s.updateAppointment);
  const updateEvent = usePlanner((s) => s.updateEvent);

  // العنصر الأصلي بحسب مفتاح الحدث
  const itemsRef = useRef<Map<string, AgendaItem>>(new Map());
  const inputRef = useRef(input);
  inputRef.current = input;

  const { events, unavailable } = useMemo(() => {
    const map = new Map<string, AgendaItem>();
    const evs: EventItem[] = [];
    const un: Record<string, { start: number; end: number; enableBackgroundInteraction: boolean }[]> = {};
    for (let i = -WINDOW; i <= WINDOW; i++) {
      const iso = addDays(center, i);
      for (const it of agendaFor(iso, input)) {
        if (it.status === "cancelled" || it.status === "postponed") continue;
        map.set(it.key, it);
        evs.push(toEvent(it));
        if (shadeShifts && it.source === "event") {
          const s = toMinutes(it.startTime);
          const e = it.endsNextDay ? 1440 : toMinutes(it.endTime);
          if (e > s) (un[iso] ??= []).push({ start: s, end: e, enableBackgroundInteraction: true });
        }
      }
    }
    itemsRef.current = map;
    return { events: evs, unavailable: un };
  }, [center, input, shadeShifts]);

  // التنقل لتاريخ جديد من الخارج
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    ref.current?.goToDate({ date, animatedDate: true, hourScroll: false });
    if (Math.abs(diffDays(center, date)) > WINDOW / 2) setCenter(date);
  }, [date]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDateChanged = useCallback(
    (iso: string) => {
      const d = iso.slice(0, 10);
      onDateChange?.(d);
      setCenter((c) => (Math.abs(diffDays(c, d)) > WINDOW / 2 ? d : c));
    },
    [onDateChange],
  );

  const commitMove = useCallback(
    (ev: OnEventResponse) => {
      const it = itemsRef.current.get(ev.id);
      const s = ev.start?.dateTime ? DateTime.fromISO(ev.start.dateTime, { setZone: true }) : null;
      const e = ev.end?.dateTime ? DateTime.fromISO(ev.end.dateTime, { setZone: true }) : null;
      if (!it || !s || !e) return;
      const newDate = s.toFormat("yyyy-MM-dd");
      const newStart = s.toFormat("HH:mm");
      const sameDay = e.toFormat("yyyy-MM-dd") === newDate;
      const newEnd = sameDay ? e.toFormat("HH:mm") : "23:59";
      if (newDate === it.date && newStart === it.startTime) return; // لم يتغير شيء

      const apply = () => {
        if (it.source === "appointment") {
          const dur = Math.max(5, toMinutes(newEnd) - toMinutes(newStart));
          updateAppointment(it.refId, { date: newDate, startTime: newStart, durationMin: dur });
        } else {
          updateEvent(it.refId, { date: newDate, startTime: newStart, endTime: newEnd });
        }
      };

      if (it.source === "event") {
        const src = usePlanner.getState().events.find((x) => x.id === it.refId);
        if (!src || src.repeat === "weekly" || src.endsNextDay || (src.extraDays ?? 0) > 0 || it.continuation) {
          toast("الأحداث المتكررة أو الأطول من يوم تُعدَّل من شاشة الحدث.", "warn");
          return;
        }
      }

      const dur = Math.max(5, toMinutes(newEnd) - toMinutes(newStart));
      const clashes = findClashes(
        newDate,
        newStart,
        dur,
        inputRef.current,
        it.source === "appointment" ? { appointmentId: it.refId } : { eventId: it.refId },
      );
      if (clashes.length) {
        Alert.alert("تعارض في الوقت", `${summarizeClashes(clashes)}\n\nهل تنقله رغم ذلك؟`, [
          { text: "إلغاء", style: "cancel" },
          { text: "انقل", onPress: apply },
        ]);
      } else {
        apply();
      }
    },
    [updateAppointment, updateEvent],
  );

  const handlePress = useCallback(
    (ev: OnEventResponse) => {
      const it = itemsRef.current.get(ev.id);
      if (it) onOpen(it);
    },
    [onOpen],
  );

  const handleCreate = useCallback(
    (r: OnCreateEventResponse) => {
      if (!onAdd || !r.start.dateTime) return;
      const s = DateTime.fromISO(r.start.dateTime, { setZone: true });
      onAdd(s.toFormat("yyyy-MM-dd"), s.toFormat("HH:mm"));
    },
    [onAdd],
  );

  return (
    // direction=ltr: المكتبة لا تدعم RTL؛ نثبّت الاتجاه داخل الجدول فقط (النصوص العربية تُعرض صحيحة)
    <View style={{ direction: "ltr", height: 620, borderRadius: 20, overflow: "hidden", backgroundColor: "#fff" }}>
      <CalendarContainer
        ref={ref}
        numberOfDays={days}
        firstDay={6}
        initialDate={date}
        events={events}
        unavailableHours={unavailable}
        timeZone={ZONE}
        locale="ar"
        initialLocales={LOCALES}
        theme={getTheme()}
        allowDragToEdit
        allowDragToCreate={!!onAdd}
        allowPinchToZoom
        useHaptic
        dragStep={15}
        defaultDuration={30}
        scrollToNow={date === todayISO()}
        onPressEvent={handlePress}
        onDragEventEnd={commitMove}
        onDragCreateEventEnd={handleCreate}
        onDateChanged={handleDateChanged}
      >
        <CalendarHeader />
        <CalendarBody />
      </CalendarContainer>
    </View>
  );
}
