import { usePlanner } from "@/store/usePlanner";
import { useClinic } from "@/store/useClinic";
import { usePlaces } from "@/store/usePlaces";
import { useToast } from "@/store/useToast";
import { warn } from "@/lib/haptics";
import { restoreAt } from "@/lib/undoList";
import type { AppointmentStatus } from "@/types";

/** حذف فوري مع إشعار «تراجع» (بدل مربع حوار تأكيد): استعادة العنصر نفسه بمعرّفه */
export function deleteTaskWithUndo(id: string) {
  const st = usePlanner.getState();
  const item = st.tasks.find((t) => t.id === id);
  if (!item) return;
  st.removeTask(id);
  warn();
  useToast.getState().show("حُذفت المهمة", {
    tone: "warn",
    action: { label: "تراجع", onPress: () => usePlanner.setState((s) => (s.tasks.some((t) => t.id === id) ? s : { tasks: [item, ...s.tasks] })) },
  });
}

export function deleteEventWithUndo(id: string) {
  const st = usePlanner.getState();
  const item = st.events.find((e) => e.id === id);
  if (!item) return;
  st.removeEvent(id);
  warn();
  useToast.getState().show("حُذف الحدث", {
    tone: "warn",
    action: { label: "تراجع", onPress: () => usePlanner.setState((s) => (s.events.some((e) => e.id === id) ? s : { events: [item, ...s.events] })) },
  });
}

export function deletePlaceWithUndo(id: string) {
  const st = usePlaces.getState();
  const item = st.places.find((p) => p.id === id);
  if (!item) return;
  st.removePlace(id);
  warn();
  useToast.getState().show("حُذف المكان", {
    tone: "warn",
    action: { label: "تراجع", onPress: () => usePlaces.setState((s) => (s.places.some((p) => p.id === id) ? s : { places: [item, ...s.places] })) },
  });
}

export function deleteTrackWithUndo(id: string) {
  const st = usePlaces.getState();
  const item = st.tracks.find((t) => t.id === id);
  if (!item) return;
  st.removeTrack(id);
  warn();
  useToast.getState().show("حُذف المسار", {
    tone: "warn",
    action: { label: "تراجع", onPress: () => usePlaces.setState((s) => (s.tracks.some((t) => t.id === id) ? s : { tracks: [item, ...s.tracks] })) },
  });
}

/**
 * حذف عنصر من مصفوفة داخل متجر zustand مع إشعار «تراجع» يعيده إلى مكانه الأصلي.
 * `removeFn` هو دالة الحذف الأصلية للمتجر (لتبقى أي آثار جانبية لها).
 */
export function deleteWithUndo<S>(
  store: { getState: () => S; setState: (fn: (s: S) => Partial<S>) => void },
  key: keyof S,
  id: string,
  removeFn: () => void,
  message: string,
) {
  const list = store.getState()[key] as unknown as { id: string }[];
  const index = list.findIndex((x) => x.id === id);
  if (index < 0) return;
  const item = list[index];
  removeFn();
  warn();
  useToast.getState().show(message, {
    tone: "warn",
    action: {
      label: "تراجع",
      onPress: () =>
        store.setState((s) => {
          const cur = s[key] as unknown as { id: string }[];
          const next = restoreAt(cur, item, index);
          return (next === cur ? {} : { [key]: next }) as Partial<S>;
        }),
    },
  });
}

/** للحالات الخاصة (عنصر داخل كائن أو إعداد): نفّذ الحذف، وقدّم دالة تعيد الحال كما كان. */
export function removeWithUndo(message: string, remove: () => void, restore: () => void) {
  remove();
  warn();
  useToast.getState().show(message, { tone: "warn", action: { label: "تراجع", onPress: restore } });
}

/** لتغيير ليس حذفًا (مثل ربط): نفّذه، وقدّم دالة تعيد الحال كما كان. إشعار نجاح بلا اهتزاز تحذير. */
export function actWithUndo(message: string, run: () => void, undo: () => void) {
  run();
  useToast.getState().show(message, { tone: "success", action: { label: "تراجع", onPress: undo } });
}

type ApptSnap = { id: string; status: AppointmentStatus; startedAt?: number; endedAt?: number };

/** إشعار «تراجع» لموعد غُيّرت حالته (تأجيل/إلغاء): يعيد الحالة ووقتي الكرسي كما كانا */
export function showApptUndo(prev: ApptSnap, message: string) {
  warn();
  useToast.getState().show(message, {
    tone: "warn",
    action: {
      label: "تراجع",
      onPress: () => useClinic.getState().updateAppointment(prev.id, { status: prev.status, startedAt: prev.startedAt, endedAt: prev.endedAt }),
    },
  });
}

/** تغيير حالة موعد (مثل التأجيل) فورًا مع «تراجع» بدل سؤال تأكيد */
export function setApptStatusWithUndo(id: string, status: AppointmentStatus, message: string) {
  const st = useClinic.getState();
  const prev = st.appointments.find((a) => a.id === id);
  if (!prev) return;
  const snap: ApptSnap = { id, status: prev.status, startedAt: prev.startedAt, endedAt: prev.endedAt };
  st.setAppointmentStatus(id, status);
  if (prev.status !== status) showApptUndo(snap, message);
}
