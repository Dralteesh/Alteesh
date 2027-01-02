import { useActivePlans } from "@/hooks/clinic/usePlansOn";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DictateField } from "@/components/ui/DictateField";
import { LiveCrownCard } from "@/components/clinic/live/LiveCrownCard";
import { LiveEndoCard } from "@/components/clinic/live/LiveEndoCard";
import { LiveImplantCard } from "@/components/clinic/live/LiveImplantCard";
import { LiveNextCard } from "@/components/clinic/live/LiveNextCard";
import { LiveOrthoCard } from "@/components/clinic/live/LiveOrthoCard";
import { LiveRxCard } from "@/components/clinic/live/LiveRxCard";
import { LiveCoopCard } from "@/components/clinic/live/LiveCoopCard";
import { LivePhotosCard } from "@/components/clinic/live/LivePhotosCard";
import { LiveSuppliesCard } from "@/components/clinic/live/LiveSuppliesCard";
import { MedicalAlertBar } from "@/components/clinic/patient/MedicalAlertBar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { useChairNow } from "@/hooks/clinic/useChairNow";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import { useRole } from "@/hooks/clinic/useRole";
import { chairMinutes, fmtChair, overrunMin } from "@/lib/schedule/chairTime";
import { todayISO } from "@/lib/common/dates";
import { crownLabDrafts, linkedItemIds, nextLines, visitNextSteps } from "@/lib/visit/liveFinish";
import { rxDraftPending } from "@/lib/visit/liveRx";
import { canOpenLive, liveCardsFor, liveItemLabels, liveNoteChanged, liveNoteValue, type LiveCardKey } from "@/lib/visit/liveSession";
import { visitSupplies } from "@/lib/treatment/supplies";
import { proposalsFor } from "@/lib/visit/visitFlow";
import { autoVisitItems, VISIT_NOTE_MAX, staysOpen } from "@/lib/visit/visitPlan";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { toast } from "@/store/ui/useToast";
import { useUiPrefs } from "@/store/settings/useUiPrefs";

type Props = {
  apptId: string | null;
  onClose: () => void;
  /** «إنهاء الزيارة» من داخل الورقة (يغلقها ثم يفتح مسار الإنهاء المعتاد) */
  onFinish?: (apptId: string) => void;
};

/** تأخير الحفظ التلقائي بعد آخر كتابة (ms) */
const AUTOSAVE_MS = 700;

/**
 * «الجلسة الجارية»: تُفتح عند «بدء الزيارة» ومن «على الكرسي الآن». شريط الحالة ثم بطاقات الجلسة من سجل `LIVE_CARDS` (الملاحظات، قنوات العصب، التعويضات، الزرع، التقويم، تعاون الطفل، المواد، الصور، الوصفة، الخطوة التالية).
 * كل ما يُكتب يُحفظ تلقائيًا في الموعد (`liveNote`) فلا يضيع إن أُغلق التطبيق، ويُملأ منه حقل ملاحظة «إنهاء الزيارة».
 * خطة الدفعات القادمة في رأس `lib/visit/liveSession.ts`.
 */
export function LiveSessionSheet({ apptId, onClose, onFinish }: Props) {
  const chair = useUiPrefs((s) => s.chairMode);
  const appt = useClinic((s) => s.appointments.find((a) => a.id === apptId));
  const patient = useClinic((s) => s.patients.find((p) => p.id === appt?.patientId));
  const plans = useActivePlans();
  const appointments = useClinic((s) => s.appointments);
  const sessions = useClinic((s) => s.sessions);
  const labOrders = useExtras((s) => s.labOrders);
  const updateAppt = useClinic((s) => s.updateAppointment);
  const inventory = useClinic((s) => s.inventory);
  const procList = useProcedures();
  const { can } = useRole();
  const canPhotos = can("clinic_dental_exams", true);
  const canStock = can("clinic_inventory", true);
  const canPatients = can("clinic_patients", true);
  const canLab = can("clinic_lab_orders", true);
  const canRx = can("clinic_prescriptions", true);
  const visible = !!apptId && canOpenLive(appt);
  const now = useChairNow(visible);

  const saved = appt?.liveNote;
  const [draft, setDraft] = useState("");
  // عند فتح جلسة أخرى: ابدأ من ملاحظتها المحفوظة
  useEffect(() => {
    setDraft(appt?.liveNote ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apptId]);

  // حفظ تلقائي بعد توقف الكتابة (نص فارغ صريح يمسح الملاحظة فتُزامَن)
  useEffect(() => {
    if (!apptId || !liveNoteChanged(draft, saved)) return;
    const t = setTimeout(() => updateAppt(apptId, { liveNote: liveNoteValue(draft) ?? "" }), AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [draft, saved, apptId, updateAppt]);

  // بطاقات تحفظ بتأخير (الزرع/التقويم/التعويضات) تسجّل دالة «احفظ الآن» هنا لتُستدعى قبل الإغلاق والإنهاء
  const flushers = useRef(new Set<() => void>());
  const reg = useCallback((f: () => void) => {
    flushers.current.add(f);
    return () => {
      flushers.current.delete(f);
    };
  }, []);

  /** يحفظ فورًا ما لم يُحفظ بعد (قبل الإغلاق أو الإنهاء) */
  const flush = () => {
    flushers.current.forEach((f) => f());
    if (apptId && liveNoteChanged(draft, saved)) updateAppt(apptId, { liveNote: liveNoteValue(draft) ?? "" });
  };
  const close = () => {
    flush();
    onClose();
  };
  // وصفة مكتوبة لم تُحفظ: تنبيه مرة واحدة قبل الإنهاء (الضغطة الثانية تتابع بدونها)
  const warnedRx = useRef<string | null>(null);
  const finish = () => {
    if (apptId && rxDraftPending(apptId) && warnedRx.current !== apptId) {
      warnedRx.current = apptId;
      toast("في وصفة لم تُحفظ: احفظها أو امسحها، أو اضغط «إنهاء الزيارة» مرة أخرى للمتابعة بدونها.", "warn");
      return;
    }
    flush();
    onFinish?.(apptId as string);
  };

  const supplyLines = useMemo(
    () => (appt && canStock ? visitSupplies({ procedure: appt.procedure, teethCount: appt.teeth?.length, list: procList, inventory }) : []),
    [appt, canStock, procList, inventory],
  );

  // الدفعة 7: معاينة الخطوة التالية وطلب مخبر التاج (للعرض؛ التنفيذ عند «إنهاء الزيارة»)
  const nextInfo = useMemo(() => {
    if (!appt || !patient || !canOpenLive(appt)) return { lines: [], labs: [] };
    const ids = linkedItemIds(appt, autoVisitItems(appt, plans)).filter((id) => !plans.some((p) => p.items.some((i) => i.id === id && staysOpen(i.procedure))));
    const steps = visitNextSteps({ patient, appt, appointments, sessions, plans, doneItemIds: ids, today: todayISO() });
    const stages = proposalsFor(ids, appt.date).map((p) => ({ label: p.step.label, teeth: p.teeth, dueOn: p.step.dueOn }));
    return { lines: nextLines(steps, stages), labs: canLab ? crownLabDrafts(appt, labOrders, plans) : [] };
  }, [appt, patient, plans, appointments, sessions, labOrders, canLab]);

  if (!appt) return <Sheet visible={false} onClose={close}>{null}</Sheet>;

  const m = chairMinutes(appt, now) ?? 0;
  const over = overrunMin(appt, now);
  const items = liveItemLabels(appt, plans);
  const teeth = appt.teeth ?? [];

  const ctx = { appt, birthYear: patient?.birthYear, canPhotos, canStock, canPatients, canLab, hasSupplies: supplyLines.length > 0, canRx, hasNext: nextInfo.lines.length > 0 || nextInfo.labs.length > 0 };

  const card = (key: LiveCardKey) => {
    if (key === "endo" && patient) return <LiveEndoCard appt={appt} patient={patient} />;
    if (key === "crowns") return <LiveCrownCard appt={appt} reg={reg} canLab={canLab} />;
    if (key === "implant") return <LiveImplantCard appt={appt} reg={reg} />;
    if (key === "ortho") return <LiveOrthoCard appt={appt} reg={reg} />;
    if (key === "coop") return <LiveCoopCard appt={appt} />;
    if (key === "supplies") return <LiveSuppliesCard appt={appt} lines={supplyLines} />;
    if (key === "photos") return <LivePhotosCard appt={appt} birthYear={patient?.birthYear} />;
    if (key === "rx" && patient) return <LiveRxCard appt={appt} patient={patient} />;
    if (key === "next") return <LiveNextCard lines={nextInfo.lines} labs={nextInfo.labs} />;
    if (key === "notes") {
      return (
        <DictateField
          label="ملاحظات الجلسة"
          value={draft}
          onChangeText={setDraft}
          placeholder="ما تفعله الآن: مادة، تخدير، ملاحظة للزيارة القادمة..."
          multiline
          maxLength={VISIT_NOTE_MAX}
          bigMic={chair}
        />
      );
    }
    return null;
  };

  return (
    <Sheet visible={visible} onClose={close} title="الجلسة الجارية">
      <Card accent="private" className="mb-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pe-2">
            <Text w="bold" className={chair ? "text-2xl" : "text-base"} numberOfLines={1}>{patient?.name ?? "مريض محذوف"}</Text>
            <Text className={chair ? "text-lg text-muted" : "text-sm text-muted"} numberOfLines={2}>
              {appt.procedure}
              {teeth.length ? ` • سن ${teeth.join("،")}` : ""}
            </Text>
          </View>
          <Text w="bold" className={chair ? "text-4xl" : "text-xl"} accessibilityLabel={`مضى ${fmtChair(m)} من ${appt.durationMin} دقيقة`}>
            {fmtChair(m)}
          </Text>
        </View>
        {over > 0 ? (
          <Text w="semi" className={chair ? "text-base mt-1" : "text-xs mt-1"} style={{ color: Clr.warnInk }}>
            ⚠ تجاوز المدة المحجوزة بـ {fmtChair(over)}
          </Text>
        ) : null}
        {patient ? <MedicalAlertBar patient={patient} /> : null}
        {items.length ? (
          <View className="mt-2">
            {items.map((l) => (
              <View key={l} className="flex-row items-center mt-0.5">
                <Ionicons name="checkmark-circle-outline" size={chair ? 20 : 16} color={Clr.accent} />
                <Text className={chair ? "text-base mx-1.5 flex-1" : "text-sm mx-1.5 flex-1"}>{l}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      {liveCardsFor(ctx).map((c) => (
        <View key={c.key} className="mb-3">
          {card(c.key)}
        </View>
      ))}

      <View className="flex-row items-center gap-2 mb-2">
        {onFinish ? (
          <View className="flex-1">
            <Button small={!chair} large={chair} label="إنهاء الزيارة" icon="checkmark-done" type="private" onPress={finish} />
          </View>
        ) : null}
        <View className="flex-1">
          <Button small={!chair} large={chair} label="إغلاق" variant="soft" onPress={close} />
        </View>
      </View>
    </Sheet>
  );
}
