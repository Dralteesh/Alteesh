import { useActivePlans, usePlansOn } from "@/hooks/clinic/usePlansOn";
import { success, warn } from "@/lib/platform/haptics";
import { VisitSheet, visitNeedsSheet } from "@/components/clinic/visit/VisitSheet";
import { deleteWithUndo, showApptUndo } from "@/lib/common/undoDelete";
import { toast } from "@/store/ui/useToast";
import { withAccess } from "@/hooks/clinic/useRole";
import { withDrawer } from "@/components/ui/DrawerFrame";
import { useTheme } from "@/hooks/ui/useTheme";
import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { BListCard } from "@/components/bento/kit";
import { FoldRow } from "@/components/clinic/today/TodayHero";
import { useEndoPlanPrompt } from "@/components/clinic/plan/PlanWizard";
import { ApptTeethSection } from "@/components/clinic/appt/ApptTeethSection";
import { ApptPlanSection } from "@/components/clinic/appt/ApptPlanSection";
import { useMoneyInput } from "@/components/ui/MoneyField";
import { ApptTypeSettings } from "@/components/clinic/appt/ApptTypeSettings";
import { PatientStatusHeader } from "@/components/clinic/patient/PatientStatusHeader";
import { usePatientTypes } from "@/hooks/clinic/usePatientTypes";
import { findOpenFor, isPlanProcedure, itemTeeth, openItems, priceForProcedure, type OpenItem } from "@/lib/treatment/clinicLink";
import { hasOpenEndoPlan } from "@/lib/treatment/planWizard";
import { isEndoProcedure } from "@/lib/patients/patientType";
import { parseExtraParam } from "@/lib/patients/typeVisit";
import { Screen } from "@/components/ui/Screen";
import { useAgendaInput } from "@/hooks/schedule/useAgenda";
import { findClashes } from "@/lib/schedule/conflicts";
import { minutesToTime, toMinutes } from "@/lib/common/dates";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";
import { useApptDraft } from "@/store/clinic/useApptDraft";
import type { ApptExtra, AppointmentStatus } from "@/types";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import { SaveBar } from "@/components/clinic/appt/SaveBar";
import { PatientCard } from "@/components/clinic/appt/PatientCard";
import { PatientPickSheet } from "@/components/clinic/appt/PatientPickSheet";
import { ProcedureSection } from "@/components/clinic/appt/ProcedureSection";
import { WhenSection } from "@/components/clinic/appt/WhenSection";
import { NotesSection, StatusSection } from "@/components/clinic/appt/NotesSection";
import { AdvanceSection } from "@/components/clinic/appt/AdvanceSection";
import { useApptDraftSync } from "@/components/clinic/appt/useApptDraftSync";
import { resolvePlanItems, addAdvancePayment } from "@/components/clinic/appt/planItems";
import { apptWarnings } from "@/components/clinic/appt/warnings";
import { healingConflicts } from "@/lib/treatment/healing";


function AppointmentFormScreen() {
  const procedures = useProcedures();
  useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string;
    patientId?: string;
    date?: string;
    procedure?: string;
    startTime?: string;
    waitId?: string;
    /** معرّفات بنود الخطة مفصولة بفواصل (من «يحتاجون موعدًا» أو شاشة الخطة) */
    planItemIds?: string;
    /** أسنان مفصولة بفواصل */
    teeth?: string;
    /** إعدادات النمط (JSON) تُملأ مسبقًا، مثل المرحلة التالية المقترحة عند إنهاء الزيارة */
    extra?: string;
    /** ملاحظات الموعد تُملأ مسبقًا (مثل تذكير آخر زيارة تقويم) */
    notes?: string;
  }>();

  const patients = useClinic((s) => s.patients);
  const appointments = useClinic((s) => s.appointments);
  const plans = useActivePlans();
  const plansOn = usePlansOn();
  const sessions = useClinic((s) => s.sessions);
  const addAppointment = useClinic((s) => s.addAppointment);
  const updateAppointment = useClinic((s) => s.updateAppointment);
  const removeAppointment = useClinic((s) => s.removeAppointment);
  const addWait = useExtras((s) => s.addWait);
  const priceList = useExtras((s) => s.priceList);
  const usdRate = useSettings((s) => s.usdRate);
  const endoPrompt = useEndoPlanPrompt();
  const setWaitStatus = useExtras((s) => s.setWaitStatus);

  const existing = params.id ? appointments.find((a) => a.id === params.id) : undefined;

  const [patientId, setPatientId] = useState<string | undefined>(existing?.patientId ?? params.patientId);
  // التاريخ والوقت يُحدَّدان صراحةً عند تثبيت الموعد (لا قيم افتراضية)
  const [date, setDate] = useState<string | undefined>(existing?.date ?? params.date);
  const [startTime, setStartTime] = useState<string | undefined>(existing?.startTime ?? params.startTime);
  const [duration, setDuration] = useState(existing?.durationMin ?? 30);
  const [procedure, setProcedure] = useState(existing?.procedure ?? params.procedure ?? "كشف واستشارة");
  const [notes, setNotes] = useState(existing?.notes ?? params.notes ?? "");
  const [status, setStatus] = useState<AppointmentStatus>(existing?.status ?? "scheduled");
  const [finishing, setFinishing] = useState<{ id: string; leave: () => void } | null>(null);
  const [pickOpen, setPickOpen] = useState(false);
  // بعد أول محاولة حفظ ناقصة: نبرز الحقول الناقصة بإطار أحمر
  const [tried, setTried] = useState(false);
  const [teeth, setTeeth] = useState<string[]>(existing?.teeth ?? (params.teeth ? params.teeth.split(",").filter(Boolean) : []));
  const [linked, setLinked] = useState<string[]>(existing?.planItemIds ?? (params.planItemIds ? params.planItemIds.split(",").filter(Boolean) : []));
  const [extra, setExtra] = useState<ApptExtra>(existing?.extra ?? parseExtraParam(params.extra));
  const currency = useSettings((s) => s.currency);
  /** الخطة المستهدفة للبنود الجديدة: معرّف خطة أو "new"؛ الافتراضي أحدث خطة للمريض */
  const [planChoice, setPlanChoice] = useState<string | undefined>();
  /** تكلفة يدوية لكل سن (تتقدّم على قائمة الأسعار) */
  const [costs, setCosts] = useState<Record<string, string>>({});
  /** دفعة مقدّمة اختيارية عند الحجز */
  const advance = useMoneyInput();
  const [details, setDetails] = useState(false);

  const clearDraft = useApptDraft((s) => s.clearDraft);
  useApptDraftSync({
    existing: !!existing,
    plain: !existing && !params.patientId && !params.planItemIds && !params.teeth && !params.date && !params.procedure && !params.waitId && !params.extra && !params.notes,
    snapshot: { patientId, date, startTime, duration, procedure, notes, status, teeth, linked, extra, planChoice, costs },
    onRestore: (d) => {
      setPatientId(d.patientId);
      setDate(d.date);
      setStartTime(d.startTime);
      setDuration(d.duration);
      setProcedure(d.procedure);
      setNotes(d.notes);
      setStatus(d.status);
      setTeeth(d.teeth);
      setLinked(d.linked);
      setExtra(d.extra);
      setPlanChoice(d.planChoice);
      setCosts(d.costs);
    },
  });

  const patient = patients.find((p) => p.id === patientId);
  const endTime = startTime ? minutesToTime(toMinutes(startTime) + duration) : undefined;

  const agendaInput = useAgendaInput();
  /** تعارضات مع المواعيد والدوام والمناوبات */
  const findConflicts = () => (!date || !startTime ? [] : findClashes(date, startTime, duration, agendaInput, { appointmentId: existing?.id }));

  const doSave = () => {
    const proc = procOf();
    const st = useClinic.getState();
    const done = !!existing && (existing.status === "done" || !!existing.visitDone);
    const changed = !existing || existing.procedure !== proc || (existing.teeth ?? []).join() !== teeth.join();
    const wizardNeeded = plansOn && isEndoProcedure(proc) && !hasOpenEndoPlan(st.plans, patientId!, isEndoProcedure);

    // 1) بنود الخطة: ما اختاره المستخدم + بند لكل سن محدد لا بند مفتوحًا له (التكلفة المكتوبة وإلا من قائمة الأسعار)
    // الخطة مطفأة: لا تُنشأ بنود، وتبقى روابط الموعد القديمة كما هي
    const { ids, target } = plansOn ? resolvePlanItems({ proc, patientId: patientId!, teeth, linked, costs, planSel, isNew: !existing, done, changed, wizardNeeded, priceList, usdRate }) : { ids: new Set<string>(linked), target: undefined };

    const payload = {
      patientId: patientId!,
      date: date!,
      startTime: startTime!,
      durationMin: duration,
      procedure: proc,
      notes: notes.trim() || undefined,
      planItemIds: ids.size ? [...ids] : undefined,
      teeth: teeth.length ? teeth : undefined,
      extra: Object.keys(extra).length ? extra : undefined,
    };
    let apptId: string;
    if (existing) {
      const leaving = (status === "cancelled" || status === "postponed") && existing.status !== status;
      const snap = { id: existing.id, status: existing.status, startedAt: existing.startedAt, endedAt: existing.endedAt };
      // B08: «تم» من هنا يمرّ بورقة الإنهاء مثل «اليوم»؛ الحالة لا تتغيّر حتى تأكيدها
      const finishing = status === "done" && existing.status !== "done" && visitNeedsSheet({ ...payload, visitDone: existing.visitDone });
      updateAppointment(existing.id, { ...payload, status: finishing ? existing.status : status });
      if (leaving) showApptUndo(snap, status === "cancelled" ? "أُلغي الموعد" : "أُجِّل الموعد");
      apptId = existing.id;
    } else {
      apptId = addAppointment(payload);
      clearDraft();
      // دفعة مقدّمة (إن كُتبت): تُربط بخطة العلاج التي ضُمّت إليها بنود الموعد
      const adv = advance.value > 0 ? advance.result() : null;
      if (adv) addAdvancePayment({ adv, ids, target, patientId: patientId!, apptId });
      // حُجز من قائمة الانتظار: يُعلَّم محجوزًا الآن فقط (بعد حفظ الموعد فعلًا)
      if (params.waitId) setWaitStatus(params.waitId, "booked");
    }
    // معالجة لبية بلا خطة مفتوحة: معالج الأسئلة يبني الخطة، ثم نربط الموعد بها ونرجع
    const leave = () => {
      if (plansOn && changed && endoPrompt.check(payload.patientId, proc, teeth[0], () => { linkEndoAfterWizard(apptId, payload.patientId); router.back(); })) return;
      router.back();
    };
    if (existing && status === "done" && existing.status !== "done" && visitNeedsSheet({ ...payload, visitDone: existing.visitDone })) return setFinishing({ id: apptId, leave });
    leave();
  };

  const { detected, types } = usePatientTypes(patientId);
  const opens = useMemo(() => (patientId ? openItems(plans, patientId) : []), [plans, patientId]);
  const patientPlans = useMemo(() => plans.filter((p) => p.patientId === patientId), [plans, patientId]);
  const planSel = planChoice && (planChoice === "new" || patientPlans.some((p) => p.id === planChoice)) ? planChoice : patientPlans[0]?.id ?? "new";
  const procOf = () => procedure.trim() || "كشف واستشارة";

  const toggleTooth = (t: string) => setTeeth((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const toggleItem = (o: OpenItem) => {
    if (linked.includes(o.item.id)) {
      setLinked(linked.filter((x) => x !== o.item.id));
      return;
    }
    setLinked([...linked, o.item.id]);
    const tt = itemTeeth(o.item);
    setTeeth((cur) => [...cur, ...tt.filter((t) => !cur.includes(t))]);
    if (!linked.length) {
      setProcedure(o.item.procedure);
      const def = procedures.find((p) => p.name === o.item.procedure);
      if (def) setDuration(def.minutes);
    }
  };

  /** بنود ستُنشأ في الخطة عند الحفظ (سنّ لكل بند) — تُعرض كمعاينة ولا تتكرر إن وُجد بند مفتوح مطابق */
  const willCreate = useMemo(() => {
    const proc = procOf();
    if (!patientId || !isPlanProcedure(proc) || !teeth.length) return [];
    if (isEndoProcedure(proc) && !hasOpenEndoPlan(plans, patientId, isEndoProcedure)) return [];
    const linkedTeeth = new Set(linked.flatMap((id) => opens.filter((o) => o.item.id === id).flatMap((o) => itemTeeth(o.item))));
    return teeth.filter((t) => !linkedTeeth.has(t) && !findOpenFor(opens, proc, t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId, procedure, teeth, linked, opens, plans]);
  const unitCost = priceForProcedure(procOf(), priceList, usdRate);

  /** يربط الموعد بعد معالج العصب ببند العصب المفتوح الناتج عنه */
  const linkEndoAfterWizard = (apptId: string, pid: string) => {
    const st = useClinic.getState();
    const cand = openItems(st.plans, pid).filter((o) => isEndoProcedure(o.item.procedure));
    const pick = cand.find((o) => itemTeeth(o.item).some((t) => teeth.includes(t))) ?? cand[0];
    if (pick) st.updateAppointment(apptId, { planItemIds: [pick.item.id], teeth: teeth.length ? teeth : itemTeeth(pick.item) });
  };

  const save = () => {
    if (!patientId) {
      setTried(true);
      warn();
      toast("اختر المريض صاحب الموعد أولًا", "warn");
      return;
    }
    if (!date || !startTime) {
      setTried(true);
      warn();
      toast("حدّد اليوم والوقت، أو اضغط «يحتاج موعدًا»", "warn");
      return;
    }
    if (!existing && advance.value > 0 && !advance.result()) {
      setDetails(true);
      toast("اكتب سعر الدولار ليُحسب مبلغ الدفعة.", "warn");
      return;
    }
    const list = apptWarnings(findConflicts(), procOf(), patientId, healingConflicts(plans, linked, date, sessions));
    const step = (i: number) => {
      if (i >= list.length) return doSave();
      const w = list[i];
      Alert.alert(w.title, `${w.msg}\n\nهل تريد المتابعة؟`, [
        { text: "تعديل", style: "cancel" },
        { text: w.ok, onPress: () => step(i + 1) },
      ]);
    };
    step(0);
  };

  /** يضع المريض في قائمة الانتظار: اليوم والوقت اختياريان هنا */
  const saveToWaitlist = () => {
    if (!patientId) {
      setTried(true);
      warn();
      toast("اختر المريض لإضافته إلى «يحتاجون موعدًا»", "warn");
      return;
    }
    addWait({
      patientId,
      procedure: procedure.trim() || "كشف واستشارة",
      part: "any",
      date,
      time: startTime,
      notes: notes.trim() || undefined,
    });
    success();
    toast("أُضيف إلى «يحتاجون موعدًا»", "success");
    router.back();
  };

  const confirmDelete = () => {
    if (!existing) return;
    deleteWithUndo(useClinic, "appointments", existing.id, () => removeAppointment(existing.id), "حُذف الموعد");
    router.back();
  };

  const filled = [
    teeth.length ? `سن ${teeth.join("،")}` : null,
    linked.length ? `بنود من الخطة (${linked.length})` : null,
    notes.trim() ? "ملاحظة" : null,
    !existing && advance.value > 0 ? "دفعة مقدّمة" : null,
  ].filter(Boolean);
  const detailsLabel = filled.length ? `تفاصيل اختيارية: ${filled.join(" • ")}` : "تفاصيل اختيارية (الأسنان، الخطة، ملاحظة، دفعة)";

  return (
    <Screen
      title={existing ? "تعديل الموعد" : "موعد جديد"}
      subtitle="العيادة الخاصة"
      back
      overlay={
        <SaveBar
          existing={!!existing}
          patient={patient}
          patientId={patientId}
          date={date}
          startTime={startTime}
          procedure={procedure}
          duration={duration}
          notes={notes}
          onSave={save}
          onWait={saveToWaitlist}
          onDelete={confirmDelete}
        />
      }
    >
      <PatientCard patient={patient} patientId={patientId} tried={tried} procedure={procedure} onPick={() => setPickOpen(true)} />

      <View className="mt-3">
        <ProcedureSection existing={!!existing} procedure={procedure} setProcedure={setProcedure} setDuration={setDuration} />
        <WhenSection existing={!!existing} tried={tried} date={date} setDate={setDate} startTime={startTime} setStartTime={setStartTime} endTime={endTime} duration={duration} setDuration={setDuration} />
      </View>
      {existing ? <StatusSection status={status} setStatus={setStatus} /> : null}

      {/* كل ما ليس لازمًا للحفظ مطويّ، وعنوانه يذكر ما فيه من تعبئة */}
      <View style={{ marginTop: 12 }}>
        <BListCard>
          <FoldRow label={detailsLabel} open={details} onPress={() => setDetails((v) => !v)} />
        </BListCard>
      </View>
      {details ? (
        <>
      {patient ? <PatientStatusHeader patientId={patient.id} /> : null}

      {patient ? (
        <ApptTypeSettings
          patient={patient}
          types={types}
          detected={detected}
          extra={extra}
          onExtra={(patch) => setExtra((cur) => ({ ...cur, ...patch }))}
          onProcedure={(name, minutes) => {
            setProcedure(name);
            if (minutes) setDuration(minutes);
          }}
          teeth={teeth}
        />
      ) : null}

      {patient ? (
        <ApptTeethSection patient={patient} teeth={teeth} onToggleTooth={toggleTooth} opens={[]} linked={linked} onToggleItem={toggleItem} />
      ) : null}

      {/* تظهر الخطة حين يكون فيها ما يُعرض: أسنان محددة أو بنود مرتبطة أو مفتوحة */}
      {plansOn && patient && (teeth.length || linked.length || opens.length) ? (
        <ApptPlanSection
          procedure={procOf()}
          teeth={teeth}
          opens={opens}
          linked={linked}
          onToggleItem={toggleItem}
          plans={patientPlans}
          planId={planSel}
          onPlanId={setPlanChoice}
          willCreate={willCreate}
          unitCost={unitCost}
          costs={costs}
          onCost={(t, v) => setCosts((cur) => ({ ...cur, [t]: v }))}
          currency={currency}
        />
      ) : null}

      <NotesSection notes={notes} setNotes={setNotes} />

      {!existing && patient ? <AdvanceSection advance={advance} /> : null}
        </>
      ) : null}

      <VisitSheet apptId={finishing?.id || null} onClose={() => setFinishing((f) => f && { ...f, id: "" })} onSettled={() => finishing?.leave()} />

      <PatientPickSheet
        visible={pickOpen}
        onClose={() => setPickOpen(false)}
        patientId={patientId}
        onPick={(id) => {
          setPatientId(id);
          setPickOpen(false);
        }}
      />
      {endoPrompt.node}
    </Screen>
  );
}

export default withDrawer(withAccess(AppointmentFormScreen, "clinic_appointments", true));
