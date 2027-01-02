import { useActivePlans, usePlansOn } from "@/hooks/clinic/usePlansOn";
import { toast } from "@/store/ui/useToast";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { shareReceipt } from "@/lib/documents/receipt";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { MoneyField, useMoneyInput } from "@/components/ui/MoneyField";
import { FoldRow } from "@/components/clinic/today/TodayHero";
import { B } from "@/design/bento";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { itemTeeth } from "@/lib/treatment/clinicLink";
import { itemNet, patientPlanFinance } from "@/lib/money/planFinance";
import { Chip } from "@/components/ui/Chip";
import { DictateField } from "@/components/ui/DictateField";
import { PhotoCompare } from "@/components/clinic/photos/PhotoViewer";
import { useRole } from "@/hooks/clinic/useRole";
import { pickPhoto, savePhoto } from "@/lib/patients/patientPhotos";
import { pairBeforeAfter, photosOf, type PatientPhoto, type PhotoKind } from "@/lib/patients/photoModel";
import { usePatientPhotos } from "@/store/clinic/usePatientPhotos";
import { fmtDateShort, todayISO } from "@/lib/common/dates";
import { fmtMoney, isMoneyHidden } from "@/lib/common/format";
import { isImplantPlan, releasedDue, stageItemForAppt } from "@/lib/dental/implantPlan";
import { completeVisit, proposalsFor, type NextProposal } from "@/lib/visit/visitFlow";
import { autoVisitItems, FOLLOWUP_DEFAULT_DAYS, staysOpen } from "@/lib/visit/visitPlan";
import { newSessionIdsFor, suggestCycleForVisit } from "@/lib/treatment/sterilization";
import { periodLabel } from "@/lib/patients/periodic";
import { crownLabDrafts, crownLabLine, visitNextSteps } from "@/lib/visit/liveFinish";
import { PATIENT_TYPES } from "@/lib/patients/patientType";
import { COOP_LEVELS, childVisitNumber, coopHint, isChild, rewardFor, setCoop, type Reward } from "@/lib/dental/pedoCare";
import { AfterVisitSheet, type AfterVisit } from "@/components/clinic/visit/AfterVisitSheet";
import { PedoReward } from "@/components/clinic/teeth/PedoReward";
import { visitNoteHint, visitTypes } from "@/lib/patients/typeVisit";
import { dueOrthoInstallment, isOrthoVisit } from "@/lib/dental/orthoCare";
import { dueInstallmentForPlan, listPriceSuggestion } from "@/lib/visit/visitLink";
import { SUPPLY_NOTE_PREFIX, supplyDeductions, visitSupplies } from "@/lib/treatment/supplies";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import { useExtras } from "@/store/clinic/useExtras";
import type { ApptExtra, TreatmentPlan } from "@/types";
import { patientBalance, useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { useUiPrefs } from "@/store/settings/useUiPrefs";

const pKey = (p: NextProposal) => `${p.step.label}|${p.teeth.join(",")}`;

/**
 * ورقة «إنهاء الزيارة»: تنجز بنود الخطة المرتبطة (جلسة لكل بند)، وتسجّل الدفعة،
 * وتقترح المرحلة التالية من مسار العلاج بتاريخ مستهدف. تُستعمل من العيادة واليوم وملف المريض.
 */
/** onSettled: بعد الإلغاء، أو بعد الإنهاء (وبعد شاشة مكافأة الطفل)، لمن يحتاج مغادرة شاشته */
export function VisitSheet({ apptId, onClose, onSettled }: { apptId: string | null; onClose: () => void; onSettled?: () => void }) {
  const router = useRouter();
  const green = TYPE_META.private.hex;
  const currency = useSettings((s) => s.currency);
  // وضع «أثناء الكرسي»: صفوف وأزرار أكبر ونص مساعد أقل
  const chair = useUiPrefs((s) => s.chairMode);
  const appt = useClinic((s) => s.appointments.find((a) => a.id === apptId));
  const plans = useActivePlans();
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const patient = useClinic((s) => s.patients.find((p) => p.id === appt?.patientId));
  const money = useMoneyInput();
  // عيادة بلا خطة ببنود: كلفة الزيارة تُكتب هنا مباشرة
  const plansOn = usePlansOn();
  const fee = useMoneyInput();
  const expenses = useClinic((s) => s.expenses);
  const appointments = useClinic((s) => s.appointments);

  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  // ملاحظة الزيارة (كتابة أو إملاء) وصور قبل/بعد الملتقطة من داخل الزيارة (أ12، أ13)
  const [note, setNote] = useState("");
  // ب5: تسديد قسط التقويم المستحق في هذه الزيارة (سؤال واحد)
  const installPlans = useExtras((s) => s.installPlans);
  // ج2: سعر قائمة الأسعار وقسط الخطة كاقتراحات لمبلغ الدفعة
  const priceList = useExtras((s) => s.priceList);
  const usdRate = useSettings((s) => s.usdRate);
  const [payInst, setPayInst] = useState(false);
  const [withReceipt, setWithReceipt] = useState(false);
  // د4: ربط أحدث دورة تعقيم صالحة بجلسة هذه الزيارة (معلَّم مسبقًا إن وُجدت دورة مناسبة)
  const cycles = useExtras((s) => s.sterilization);
  const [linkCycle, setLinkCycle] = useState(true);
  // الدفعة 7: إنشاء طلب مخبر من لون/مادة التاج المكتوبين في الجلسة (معلَّم مسبقًا)
  const labOrders = useExtras((s) => s.labOrders);
  const [makeLab, setMakeLab] = useState(true);
  // د3: المواد المستهلكة للإجراء تُخصم من المخزون عند الإنهاء (يُستثنى ما يُلغى تعليمه)
  const procList = useProcedures();
  const inventory = useClinic((s) => s.inventory);
  const [skipSupply, setSkipSupply] = useState<Set<string>>(new Set());
  // د3: تعاون الطفل في هذه الزيارة (1–4) • د5: مكافأة الطفل بعد الإنهاء
  const [coop, setCoopLevel] = useState<number | undefined>(undefined);
  const [reward, setReward] = useState<Reward | null>(null);
  const [after, setAfter] = useState<AfterVisit | null>(null);
  // المطويّ: بنود الخطة الأخرى، والإضافات (ملاحظة، صور، موعد تالٍ، مواد...)
  const [showOther, setShowOther] = useState(false);
  const [showExtras, setShowExtras] = useState(false);
  const closeReward = () => { setReward(null); if (!after) onSettled?.(); };
  const afterSheet = <AfterVisitSheet visit={reward ? null : after} onClose={() => { setAfter(null); onSettled?.(); }} />;
  const { can } = useRole();
  const canPhotos = can("clinic_dental_exams", true);
  const allPhotos = usePatientPhotos((s) => s.photos);
  const [snapBusy, setSnapBusy] = useState(false);
  const [pair, setPair] = useState<[PatientPhoto, PatientPhoto] | null>(null);
  const visitPhotos = useMemo(() => allPhotos.filter((p) => p.apptId === apptId), [allPhotos, apptId]);
  const patientPhotos = useMemo(() => photosOf(allPhotos, appt?.patientId ?? ""), [allPhotos, appt?.patientId]);

  // البنود المفتوحة: المرتبطة بالموعد أولًا ثم بقية بنود المريض
  const { linkedOpen, otherOpen } = useMemo(() => {
    const linked = new Set(appt?.planItemIds ?? []);
    // ج1: موعد بلا ربط ← البنود المفتوحة المطابقة (الإجراء والسنّ) تُعلَّم مسبقًا كمنجزة
    if (appt) for (const id of autoVisitItems(appt, plans)) linked.add(id);
    // implant3: مرحلة الزرع في هذا الموعد تُعلَّم تلقائيًا من خطة الزرع المالية
    const stageItem = appt ? stageItemForAppt(plans, appt) : undefined;
    if (stageItem) linked.add(stageItem.id);
    const lo: { id: string; label: string; cost: number }[] = [];
    const oo: { id: string; label: string; cost: number }[] = [];
    for (const pl of plans) {
      if (pl.patientId !== appt?.patientId) continue;
      for (const it of pl.items) {
        if (it.done) continue;
        const t = itemTeeth(it);
        const row = { id: it.id, label: `${it.procedure}${t.length ? ` • سن ${t.join("،")}` : ""}`, cost: itemNet(it) };
        (linked.has(it.id) ? lo : oo).push(row);
      }
    }
    return { linkedOpen: lo, otherOpen: oo };
  }, [plans, appt]);

  useEffect(() => {
    if (!apptId) return;
    setChecked(new Set(linkedOpen.filter((x) => !staysOpen(x.label)).map((x) => x.id)));
    // «الجلسة الجارية»: ما كُتب أثناء الجلسة يُملأ مسبقًا هنا فلا يضيع
    setNote(appt?.liveNote ?? "");
    setPayInst(false);
    setWithReceipt(false);
    setLinkCycle(true);
    setMakeLab(true);
    setSkipSupply(new Set(appt?.liveSkipSupply ?? []));
    setCoopLevel(appt?.extra?.pedo?.coop);
    setPair(null);
    money.reset();
    fee.reset();
    setShowOther(false);
    setShowExtras(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apptId]);

  const date = appt?.date ?? "";
  const proposals = useMemo(() => (apptId ? proposalsFor([...checked], date) : []), [checked, date, apptId, plans]);
  // متابعة دورية ← متابعة النمط (تُخفى إن غطّتها دورية مطابقة) ← بند الخطة التالي عند غيابهما (lib/visit/liveFinish.ts، نفس منطق بطاقة «الخطوة التالية»)
  const { followUps: followUpSuggestions, typeSuggestions, planFollowUp } = useMemo(
    () =>
      patient && appt
        ? visitNextSteps({ patient, appt, appointments, sessions, plans, doneItemIds: [...checked], today: todayISO() })
        : { followUps: [], typeSuggestions: [], planFollowUp: undefined },
    [patient, appt, appointments, sessions, plans, checked],
  );
  const cycleSuggestion = useMemo(() => (appt && can("clinic_sterilization", true) ? suggestCycleForVisit(cycles, appt.date) : undefined), [appt, cycles, can]);
  const canLabW = can("clinic_lab_orders", true);
  const labDrafts = useMemo(() => (appt && canLabW ? crownLabDrafts(appt, labOrders, plans) : []), [appt, canLabW, labOrders, plans]);
  const canStock = can("clinic_inventory", true);
  const supplyLines = useMemo(
    () => (appt && canStock ? visitSupplies({ procedure: appt.procedure, teethCount: appt.teeth?.length, list: procList, inventory }) : []),
    [appt, canStock, procList, inventory],
  );
  useEffect(() => {
    setAccepted(new Set(proposals.map(pKey)));
  }, [proposals]);

  if (!appt || !patient)
    return (
      <>
        <Sheet visible={false} onClose={onClose}>{null}</Sheet>
        <PedoReward reward={reward} onClose={closeReward} />
        {afterSheet}
      </>
    );

  const bal = patientBalance(patient.id, sessions, payments);
  const ink = { color: B.ink };
  const all = [...linkedOpen, ...otherOpen];
  const chargeNow = all.filter((x) => checked.has(x.id)).reduce((a, x) => a + x.cost, 0);
  const showFee = !plansOn && can("clinic_payments") && can("clinic_sessions", true);
  const feeNow = showFee && fee.text.trim() ? fee.value || 0 : 0;
  const visitCost = chargeNow + feeNow;
  const afterBalance = bal.balance + visitCost - (money.text.trim() ? money.value || 0 : 0);

  // الخطة التي ستُسجَّل عليها الدفعة: خطة أول بند منجز في هذه الزيارة، وإلا الخطة ذات المتبقي الأكبر
  const fin = patientPlanFinance(plans, payments, expenses, patient.id);
  const firstId = all.find((x) => checked.has(x.id))?.id ?? linkedOpen[0]?.id;
  const planOfFirst = firstId ? fin.plans.find((f) => f.plan.items.some((i) => i.id === firstId)) : undefined;
  const target = planOfFirst ?? [...fin.plans].sort((a, b) => b.remaining - a.remaining)[0];
  const suggest = (v: number) => {
    money.setCur("base");
    money.setText(String(Math.max(0, Math.round(v))));
  };

  // ب5: يُسأل عن القسط في زيارة التقويم فقط، ولمن يملك كتابة المدفوعات، وما لم يُكتب مبلغ مقبوض يدويًا
  const dueInst = isOrthoVisit(appt) && can("clinic_payments", true) ? dueOrthoInstallment(installPlans, patient.id, todayISO()) : undefined;
  const instOn = !!dueInst && payInst && !money.text.trim();
  // ج2: اقتراحان للمقبوض (لا يُسجَّل شيء بلا ضغط): سعر القائمة لزيارة بلا بنود خطة مكلَّفة، وقسط خطة التقسيط المربوطة بخطة العلاج الهدف.
  // لا يُقترحان لزيارة التقويم (لها مسار القسط أعلاه) ولا لمن لا يكتب المدفوعات.
  const canPayW = can("clinic_payments", true);
  const listSug = canPayW && chargeNow === 0 && !isOrthoVisit(appt) ? listPriceSuggestion({ procedure: appt.procedure, teeth: appt.teeth, priceList, usdRate }) : undefined;
  const planInst = canPayW && !isOrthoVisit(appt) ? dueInstallmentForPlan(installPlans, patient.id, target?.plan.id, todayISO()) : undefined;

  const vTypes = visitTypes(appt, patient.birthYear);
  // طفل: أقل من 13 أو زيارة أطفال (فلورايد/سدّ/إعدادات أطفال)
  const kid = isChild(patient.birthYear) || vTypes.includes("pedo");
  const coopPrev = kid ? coopHint(appointments.filter((a) => a.id !== appt.id), patient.id) : null;
  const nBefore = visitPhotos.filter((p) => p.kind === "before").length;
  const nAfter = visitPhotos.filter((p) => p.kind === "after").length;

  /** يلتقط صورة «قبل» أو «بعد» ويحفظها مشفّرة فورًا مربوطة بهذه الزيارة ونمطها وسنّها (إن كانت سنًّا واحدة) */
  const snap = async (kind: PhotoKind) => {
    if (snapBusy) return;
    setSnapBusy(true);
    try {
      const r = await pickPhoto("camera");
      if (!r) return;
      if ("error" in r) return toast(r.error, "warn");
      await savePhoto(r, { patientId: patient.id, kind, takenAt: todayISO(), apptId: appt.id, type: vTypes[0], tooth: appt.teeth?.length === 1 ? appt.teeth[0] : undefined });
      toast(kind === "before" ? "حُفظت صورة «قبل» مشفّرة على هذا الهاتف." : "حُفظت صورة «بعد» مشفّرة على هذا الهاتف.", "success");
    } catch (e) {
      toast((e as Error).message || "تعذّر حفظ الصورة.", "warn");
    } finally {
      setSnapBusy(false);
    }
  };
  const compare = () => {
    const matched = pairBeforeAfter(visitPhotos)[0];
    if (matched) return setPair([matched.before, matched.after]);
    const newest = (k: PhotoKind) => visitPhotos.filter((p) => p.kind === k).sort((a, b) => b.createdAt - a.createdAt)[0];
    const b = newest("before");
    const a = newest("after");
    if (b && a) setPair([b, a]);
  };

  const toggle = (id: string) =>
    setChecked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const confirm = (book?: { procedure: string; date: string; extra?: ApptExtra; planItemIds?: string[]; teeth?: string[] }) => {
    // ضغطة ثانية سريعة: الزيارة أُنهيت، فلا خصم مواد ولا ربط مكرّر
    if (useClinic.getState().appointments.find((a) => a.id === appt.id)?.visitDone) return;
    let pay: { amount: number; foreign?: import("@/types").ForeignAmount } | undefined;
    if (money.text.trim()) {
      const r = money.result();
      if (!r) return toast(money.cur === "usd" ? "اكتب مبلغًا وسعر الدولار." : "اكتب مبلغًا أكبر من صفر.", "warn");
      pay = r;
    }
    let charge: { amount: number; foreign?: import("@/types").ForeignAmount } | undefined;
    if (showFee && fee.text.trim()) {
      const r = fee.result();
      if (!r) return toast(fee.cur === "usd" ? "اكتب الكلفة وسعر الدولار." : "اكتب كلفة أكبر من صفر.", "warn");
      charge = r;
    }
    const visitNo = kid ? childVisitNumber(appointments, patient.id, appt.id) : 0;
    const sessionsBefore = new Set(useClinic.getState().sessions.map((x) => x.id));
    const paysBefore = new Set(useClinic.getState().payments.map((x) => x.id));
    completeVisit(appt.id, { itemIds: [...checked], note, charge, payment: pay, paymentPlanId: pay ? target?.plan.id : undefined, installment: instOn && dueInst ? { planId: dueInst.plan.id, itemId: dueInst.item.id } : undefined, accept: proposals.filter((p) => accepted.has(pKey(p))), labs: makeLab ? labDrafts : undefined });
    if (makeLab && labDrafts.length && useClinic.getState().appointments.find((a) => a.id === appt.id)?.visitDone) toast(`أُنشئ طلب مخبر (انطباع): ${labDrafts.map(crownLabLine).join("، ")}`, "success");
    if (withReceipt && (pay || instOn)) {
      const made = useClinic.getState().payments.find((x) => !paysBefore.has(x.id) && x.patientId === patient.id);
      if (made) shareReceipt(made.id).then((err) => err && Alert.alert("PDF", err));
    }
    // د4: الدورة تُربط بأول جلسة نشأت من الزيارة (زيارة بلا جلسة ← لا ربط)
    if (cycleSuggestion && linkCycle) {
      const st = useClinic.getState();
      // أ2: الأفضل معرّف الزيارة نفسه (أول جلسة منها)؛ وإلا أول جلسة نشأت كما كان
      const vid = st.appointments.find((a) => a.id === appt.id)?.sessionId;
      const sid = vid && st.sessions.some((x) => x.id === vid) ? vid : newSessionIdsFor(sessionsBefore, st.sessions, patient.id)[0];
      if (sid) useExtras.getState().updateCycle(cycleSuggestion.id, { sessionId: sid });
    }
    // د3: خصم المواد المستهلكة من المخزون وختمها بمعرّف الزيارة (لا يُخصم إن لم يُنهَ الموعد فعلًا)
    if (supplyLines.length && useClinic.getState().appointments.find((a) => a.id === appt.id)?.visitDone) {
      const vid = useClinic.getState().appointments.find((a) => a.id === appt.id)?.sessionId;
      for (const d of supplyDeductions(supplyLines, skipSupply)) useClinic.getState().moveStock(d.itemId, "out", d.qty, `${SUPPLY_NOTE_PREFIX}${appt.procedure}`, vid);
      const lacking = supplyLines.filter((l) => l.short > 0 && !skipSupply.has(l.itemId));
      if (lacking.length) toast(`نقص في المخزون: ${lacking.map((l) => l.name).join("، ")}`, "warn");
    }
    // د3: يُحفظ التعاون في إعدادات الموعد بعد الإنهاء (لا يمس بقية حقول النمط)
    // D9: إلغاء التقييم في ورقة الإنهاء يمحو ما اختير أثناء الجلسة
    if (kid && (coop || appt.extra?.pedo?.coop)) {
      const cur = useClinic.getState().appointments.find((a) => a.id === appt.id);
      useClinic.getState().updateAppointment(appt.id, { extra: setCoop(cur?.extra ?? appt.extra, coop) });
    }
    onClose();
    if (book) onSettled?.(); // قبل فتح الحجز التالي كي لا تُغلقه المغادرة
    else setAfter({ patientId: patient.id, procedure: appt.procedure, paymentId: useClinic.getState().payments.find((x) => !paysBefore.has(x.id) && x.patientId === patient.id && x.status !== "pending")?.id });
    if (kid) setReward(rewardFor({ name: patient.name, visitNo, coop }));
    if (book) {
      router.push({
        pathname: "/clinic/appointment-form",
        params: {
          patientId: patient.id,
          procedure: book.procedure,
          date: book.date,
          ...(book.extra ? { extra: JSON.stringify(book.extra) } : {}),
          ...(book.planItemIds?.length ? { planItemIds: book.planItemIds.join(",") } : {}),
          ...(book.teeth?.length ? { teeth: book.teeth.join(",") } : {}),
        },
      });
    }
  };

  const otherDone = otherOpen.filter((x) => checked.has(x.id)).length;
  // ما يحدث وحده عند الإنهاء يبقى مكتوبًا فوق المطويّ، فلا يُخصم أو يُنشأ شيء دون أن تراه
  const usedSupplies = supplyLines.filter((l) => !skipSupply.has(l.itemId));
  const auto = [
    usedSupplies.length ? `خصم ${usedSupplies.length} من المخزون${usedSupplies.some((l) => l.short > 0) ? " (فيها نقص)" : ""}` : null,
    makeLab && labDrafts.length ? "طلب مخبر للتاج" : null,
    accepted.size ? `تسجيل المرحلة التالية (${accepted.size})` : null,
    linkCycle && cycleSuggestion && all.some((x) => checked.has(x.id)) ? "ربط دورة التعقيم" : null,
  ].filter(Boolean);
  const nextCount = followUpSuggestions.length + typeSuggestions.length + (planFollowUp ? 1 : 0);
  const extrasLabel = [
    "إضافات",
    [note.trim() ? "ملاحظة مكتوبة" : "ملاحظة", canPhotos ? "صور" : null, nextCount ? `حجز الموعد التالي (${nextCount})` : null, kid ? "تعاون الطفل" : null].filter(Boolean).join("، "),
  ].join(": ");

  const row = (x: { id: string; label: string; cost: number }) => (
    <Pressable key={x.id} onPress={() => toggle(x.id)} className={`flex-row items-center gap-3 border-t border-line ${chair ? "py-4" : "py-2"}`}>
      <Ionicons name={checked.has(x.id) ? "checkbox" : "square-outline"} size={chair ? 32 : 22} color={checked.has(x.id) ? green : Clr.faint} />
      <Text w="semi" className={chair ? "flex-1 text-lg" : "flex-1"} style={ink}>
        {x.label}
        {staysOpen(x.label) && !checked.has(x.id) ? " • يبقى مفتوحًا" : ""}
      </Text>
      <Text className={chair ? "text-base text-muted" : "text-sm text-muted"}>{fmtMoney(x.cost, currency)}</Text>
    </Pressable>
  );

  return (
    <>
    <Sheet visible={!!apptId} onClose={() => { onClose(); onSettled?.(); }} title="إنهاء الزيارة">
      <Text w="bold" className={chair ? "text-xl" : ""} style={ink}>{patient.name}</Text>
      <Text className={chair ? "text-base text-muted mb-2" : "text-xs text-muted mb-2"}>
        {fmtDateShort(appt.date)} • {appt.procedure}
        {appt.teeth?.length ? ` • أسنان ${appt.teeth.join("،")}` : ""}
      </Text>

      {linkedOpen.length ? (
        <View className="mb-2">
          <Text w="semi" className="text-sm mb-1" style={ink}>
            ما أُنجز في هذه الزيارة
          </Text>
          {linkedOpen.map(row)}
        </View>
      ) : null}
      {otherOpen.length ? (
        <View className="mb-2">
          <FoldRow label={otherDone ? `بنود أخرى من خطته (معلَّم ${otherDone})` : `أنجزت بندًا آخر من خطته؟ (${otherOpen.length})`} open={showOther} onPress={() => setShowOther((v) => !v)} />
          {showOther ? otherOpen.map(row) : null}
        </View>
      ) : null}
      {chargeNow > 0 ? (
        <View className="flex-row items-center justify-between mb-2">
          <Text w="semi" style={ink}>كلفة الزيارة</Text>
          <Text w="bold" className={chair ? "text-2xl" : "text-xl"} style={ink}>{fmtMoney(chargeNow, currency)}</Text>
        </View>
      ) : null}

      {dueInst ? (
        <Pressable onPress={() => setPayInst((v) => !v)} className={`flex-row items-center gap-3 py-2 mb-2 border-t border-b border-line ${money.text.trim() ? "opacity-40" : ""}`} disabled={!!money.text.trim()}>
          <Ionicons name={instOn ? "checkbox" : "square-outline"} size={chair ? 32 : 22} color={instOn ? green : Clr.faint} />
          <View className="flex-1">
            <Text w="semi" className={chair ? "text-lg" : ""} style={ink}>
              دفع المريض قسط التقويم {fmtMoney(dueInst.item.amount, currency)}؟
            </Text>
            <Text className="text-xs text-muted">
              {dueInst.late ? "متأخر" : "مستحق"} {fmtDateShort(dueInst.item.due)} • «{dueInst.plan.title}»{money.text.trim() ? " • مبلغ المقبوض المكتوب يغني عنه" : ""}
            </Text>
          </View>
        </Pressable>
      ) : null}
      {showFee ? (
        <>
          <MoneyField label="كلفة الزيارة (اختياري)" m={fee} />
          {listSug && !fee.text.trim() ? (
            <View className="flex-row mb-2">
              <Chip label={`سعر القائمة ${fmtMoney(listSug.total, currency)}`} onPress={() => { fee.setCur("base"); fee.setText(String(Math.round(listSug.total))); }} />
            </View>
          ) : null}
        </>
      ) : null}
      <MoneyField label="المقبوض الآن (اختياري)" m={money} />
      {visitCost > 0 || listSug || planInst || (target && target.remaining > 0) ? (
        <View className="flex-row flex-wrap gap-2 mb-2">
          {visitCost > 0 ? <Chip label="كامل كلفة الزيارة" onPress={() => suggest(visitCost)} /> : null}
          {listSug ? <Chip label={`سعر القائمة ${fmtMoney(listSug.total, currency)}${listSug.count > 1 ? ` (${listSug.count} أسنان)` : ""}`} onPress={() => suggest(listSug.total)} /> : null}
          {planInst ? <Chip label={`قسط الخطة ${fmtMoney(planInst.item.amount, currency)}${planInst.late ? " • متأخر" : ""}`} color={green} onPress={() => suggest(planInst.item.amount)} /> : null}
          {target && isImplantPlan(target.plan) && releasedDue(target, [...checked]) > 0 ? (
            <Chip label={`مستحق مراحل الزرع ${fmtMoney(releasedDue(target, [...checked]), currency)}`} color={green} onPress={() => suggest(releasedDue(target, [...checked]))} />
          ) : null}
          {target && target.remaining > 0 ? <Chip label={`متبقي «${target.plan.title}» ${fmtMoney(target.remaining, currency)}`} color={green} onPress={() => suggest(target.remaining)} /> : null}
        </View>
      ) : null}
      {target && money.text.trim() && !chair ? <Text className="text-xs text-muted mb-1">تُسجَّل الدفعة على الخطة: {target.plan.title}</Text> : null}
      {canPayW && (money.text.trim() || instOn) ? (
        <View className="flex-row mb-2">
          <Chip label="إرسال إيصال PDF بعد الحفظ" icon={withReceipt ? "checkmark" : "share-outline"} selected={withReceipt} onPress={() => setWithReceipt((v) => !v)} />
        </View>
      ) : null}
      {!canPayW ? null : <Text className="text-xs text-muted mb-3">
        الرصيد الحالي {fmtMoney(bal.balance, currency)} • بعد الزيارة {fmtMoney(afterBalance, currency)}
      </Text>}
      <Button large={chair} label="إنهاء الزيارة" icon="checkmark-done" type="private" onPress={() => confirm()} />
      {auto.length ? <Text className="text-xs text-muted mt-2">{`يُنفَّذ مع الإنهاء: ${auto.join(" • ")}`}</Text> : null}

      <View className="mt-2">
        <FoldRow label={extrasLabel} open={showExtras} onPress={() => setShowExtras((v) => !v)} />
      </View>
      {showExtras ? (
        <>
      <DictateField
        label="ملاحظة الزيارة (اختياري)"
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={1000}
        bigMic={chair}
        placeholder={visitNoteHint(vTypes)}
      />

      {canPhotos ? (
        <View className="mb-3">
          <Text w="semi" className="text-sm mb-1" style={ink}>صور الزيارة (اختياري)</Text>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button small={!chair} large={chair} variant="soft" icon="camera" label={nBefore ? `قبل ✓ (${nBefore})` : "التقاط «قبل»"} disabled={snapBusy} onPress={() => snap("before")} />
            </View>
            <View className="flex-1">
              <Button small={!chair} large={chair} variant="soft" icon="camera" label={nAfter ? `بعد ✓ (${nAfter})` : "التقاط «بعد»"} disabled={snapBusy} onPress={() => snap("after")} />
            </View>
          </View>
          {nBefore && nAfter ? <Button small={!chair} large={chair} variant="ghost" icon="git-compare-outline" label="مقارنة جنبًا إلى جنب" onPress={compare} /> : null}
          {chair ? null : <Text className="text-xs text-muted mt-1">تُحفظ مشفّرة على هذا الهاتف فقط، وتُربط بهذه الزيارة ونمط المريض{appt.teeth?.length === 1 ? " والسنّ" : ""}.</Text>}
        </View>
      ) : null}

      {proposals.length ? (
        <View className="mb-2">
          <Text w="semi" className="text-sm mb-1" style={ink}>
            المرحلة التالية (تظهر في «يحتاجون موعدًا»)
          </Text>
          {proposals.map((p) => {
            const on = accepted.has(pKey(p));
            return (
              <Pressable
                key={pKey(p)}
                onPress={() =>
                  setAccepted((s) => {
                    const n = new Set(s);
                    if (n.has(pKey(p))) n.delete(pKey(p));
                    else n.add(pKey(p));
                    return n;
                  })
                }
                className="flex-row items-center gap-3 py-2 border-t border-line"
              >
                <Ionicons name={on ? "checkbox" : "square-outline"} size={22} color={on ? green : Clr.faint} />
                <View className="flex-1">
                  <Text w="semi" style={ink}>
                    {p.step.label}
                    {p.teeth.length ? ` • سن ${p.teeth.join("،")}` : ""}
                  </Text>
                  <Text className="text-xs text-muted">بتاريخ مستهدف {fmtDateShort(p.step.dueOn)}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {followUpSuggestions.length ? (
        <View className="mb-2">
          <Text w="semi" className="text-sm mb-1" style={ink}>متابعة دورية مقترحة (اختياري)</Text>
          {followUpSuggestions.map((suggestion) => (
            <View key={suggestion.rule.id} className="flex-row items-center gap-3 py-2 border-t border-line">
              <View className="flex-1">
                <Text w="semi" style={ink}>{suggestion.rule.label}</Text>
                <Text className="text-xs text-muted">
                  {periodLabel(suggestion.rule.everyDays)} • {fmtDateShort(suggestion.due)}
                </Text>
              </View>
              <Button small={!chair} large={chair} label="إنهاء وحجز" onPress={() => confirm({ procedure: suggestion.rule.label, date: suggestion.due })} />
            </View>
          ))}
          {chair ? null : <Text className="text-xs text-muted">يفتح نموذج الموعد بالتاريخ المقترح؛ راجعه واختر الوقت قبل الحفظ. أو أنهِ الزيارة دون حجز.</Text>}
        </View>
      ) : null}

      {kid ? (
        <View className="mb-2">
          <Text w="semi" className="text-sm mb-1" style={ink}>تعاون الطفل اليوم (اختياري)</Text>
          <View className="flex-row flex-wrap gap-2">
            {COOP_LEVELS.map((c) => (
              <Chip key={c.v} label={`${c.v} • ${c.label}`} selected={coop === c.v} color={PATIENT_TYPES.pedo.hex} onPress={() => setCoopLevel(coop === c.v ? undefined : c.v)} />
            ))}
          </View>
          {coopPrev && !chair ? <Text className="text-xs text-muted mt-1">{coopPrev}</Text> : null}
        </View>
      ) : null}

      {typeSuggestions.length ? (
        <View className="mb-2">
          <Text w="semi" className="text-sm mb-1" style={ink}>متابعة حسب النمط (اختياري)</Text>
          {typeSuggestions.map((tf) => (
            <View key={tf.key} className="flex-row items-center gap-3 py-2 border-t border-line">
              <View className="flex-1">
                <Text w="semi" style={{ color: PATIENT_TYPES[tf.type].hex }}>{tf.procedure}</Text>
                <Text className="text-xs text-muted">
                  {tf.hint} • {fmtDateShort(tf.due)}
                </Text>
              </View>
              <Button small={!chair} large={chair} label="إنهاء وحجز" onPress={() => confirm({ procedure: tf.procedure, date: tf.due, extra: tf.extra })} />
            </View>
          ))}
          {chair ? null : <Text className="text-xs text-muted">يفتح نموذج الموعد بالتاريخ والمرحلة المقترحين؛ عدّل الوقت واحفظ. أو أنهِ الزيارة دون حجز.</Text>}
        </View>
      ) : null}

      {supplyLines.length ? (
        <View className="mb-2">
          <Text w="semi" className="text-sm mb-1" style={ink}>المواد المستهلكة (تُخصم من المخزون)</Text>
          {supplyLines.map((l) => {
            const on = !skipSupply.has(l.itemId);
            return (
              <Pressable
                key={l.itemId}
                onPress={() =>
                  setSkipSupply((s) => {
                    const n = new Set(s);
                    if (n.has(l.itemId)) n.delete(l.itemId);
                    else n.add(l.itemId);
                    return n;
                  })
                }
                className="flex-row items-center gap-3 py-2 border-t border-line"
              >
                <Ionicons name={on ? "checkbox" : "square-outline"} size={chair ? 32 : 22} color={on ? green : Clr.faint} />
                <View className="flex-1">
                  <Text w="semi" className={chair ? "text-lg" : ""} style={ink}>{l.name} ×{l.qty} {l.unit}</Text>
                  <Text className="text-xs text-muted">{l.short > 0 ? `المتاح ${l.available} فقط — يُخصم المتاح ويُنبَّه للنقص` : `المتاح ${l.available}`}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {labDrafts.length ? (
        <Pressable onPress={() => setMakeLab((v) => !v)} className="flex-row items-center gap-3 py-2 mb-2 border-t border-b border-line">
          <Ionicons name={makeLab ? "checkbox" : "square-outline"} size={chair ? 32 : 22} color={makeLab ? green : Clr.faint} />
          <View className="flex-1">
            <Text w="semi" className={chair ? "text-lg" : ""} style={ink}>إنشاء طلب مخبر للتاج</Text>
            <Text className="text-xs text-muted">{labDrafts.map(crownLabLine).join("، ")} • بحالة «انطباع» (لم يُرسل)</Text>
          </View>
        </Pressable>
      ) : null}

      {cycleSuggestion && all.some((x) => checked.has(x.id)) ? (
        <Pressable onPress={() => setLinkCycle((v) => !v)} className="flex-row items-center gap-3 py-2 mb-2 border-t border-b border-line">
          <Ionicons name={linkCycle ? "checkbox" : "square-outline"} size={chair ? 32 : 22} color={linkCycle ? green : Clr.faint} />
          <View className="flex-1">
            <Text w="semi" className={chair ? "text-lg" : ""} style={ink}>ربط دورة التعقيم بهذه الجلسة</Text>
            <Text className="text-xs text-muted">
              {cycleSuggestion.device}{cycleSuggestion.load ? ` • ${cycleSuggestion.load}` : ""} • {fmtDateShort(cycleSuggestion.date)} {cycleSuggestion.time}
            </Text>
          </View>
        </Pressable>
      ) : null}

      {planFollowUp ? (
        <View className="mb-2">
          <Text w="semi" className="text-sm mb-1" style={ink}>المتابعة التالية من الخطة (اختياري)</Text>
          <View className="flex-row items-center gap-3 py-2 border-t border-line">
            <View className="flex-1">
              <Text w="semi" style={ink}>
                {planFollowUp.procedure}
                {planFollowUp.teeth.length ? ` • سن ${planFollowUp.teeth.join("،")}` : ""}
              </Text>
              <Text className="text-xs text-muted">
                {planFollowUp.targeted ? "حسب التاريخ المستهدف" : `بعد ${FOLLOWUP_DEFAULT_DAYS} أيام من الزيارة`} • {fmtDateShort(planFollowUp.due)}
              </Text>
            </View>
            <Button small={!chair} large={chair} label="إنهاء وحجز" onPress={() => confirm({ procedure: planFollowUp.procedure, date: planFollowUp.due, planItemIds: [planFollowUp.itemId], teeth: planFollowUp.teeth })} />
          </View>
          {chair ? null : <Text className="text-xs text-muted">يفتح نموذج الموعد ببند الخطة والسنّ والتاريخ المقترح؛ عدّل الوقت واحفظ. أو أنهِ الزيارة دون حجز.</Text>}
        </View>
      ) : null}
        </>
      ) : null}
      <PhotoCompare pair={pair} all={patientPhotos} onClose={() => setPair(null)} onChange={setPair} />
    </Sheet>
    <PedoReward reward={reward} onClose={closeReward} />
    {afterSheet}
    </>
  );
}

/** D1: كل زيارة لم تُنهَ بعد تمرّ بورقة الإنهاء. الاستثناء: موعد حُذف مريضه (الورقة لا تُفتح له) */
export function visitNeedsSheet(a: { visitDone?: boolean; patientId?: string }): boolean {
  return !a.visitDone && useClinic.getState().patients.some((p) => p.id === a.patientId);
}
