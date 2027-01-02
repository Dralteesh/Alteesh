import { Clr, UI } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Alert, Linking, View } from "react-native";
import { useRouter } from "expo-router";
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "@/components/ui/Card";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { BBtn, BChip } from "@/components/bento/kit";
import { B } from "@/design/bento";
import { Text } from "@/components/ui/Text";
import { useBento } from "@/hooks/ui/useBento";
import { useDensity } from "@/hooks/ui/useDensity";
import { useReduceMotion } from "@/hooks/ui/useReduceMotion";
import { mix } from "@/lib/theme/color";
import { isDark } from "@/lib/theme/themeMode";
import { useRole } from "@/hooks/clinic/useRole";
import { PhotoCompare } from "@/components/clinic/photos/PhotoViewer";
import { OrthoPhotoSet } from "@/components/clinic/photos/OrthoPhotoSet";
import { orthoSetLine, orthoSetSummaries } from "@/lib/dental/orthoPhotos";
import { waText } from "@/lib/messaging/waText";
import { pairBeforeAfter, photosOf, photosOfType, type PatientPhoto } from "@/lib/patients/photoModel";
import { usePatientPhotos } from "@/store/clinic/usePatientPhotos";
import { useSmartPatient } from "@/hooks/clinic/useSmartPatient";
import { buildDocCtx } from "@/lib/documents/docCtx";
import { sharePdf } from "@/lib/documents/pdf";
import { typeSummaryHtml } from "@/lib/documents/pdfHtml";
import { patientPlanFinance } from "@/lib/money/planFinance";
import { buildTypeSummary } from "@/lib/patients/typeSummary";
import { resolveLazy, type LazyChildren } from "@/lib/common/lazyChildren";
import { fmtDateShort, toISO } from "@/lib/common/dates";
import {
  ALL_TYPE_KEYS,
  PATIENT_TYPES,
  CROWN_PREP_PROCEDURE,
  crownSuggestion,
  endoProgress,
  endoSteps,
  endoStalled,
  isEndoProcedure,
  lastImplantSurgery,
  lastOrthoVisit,
  needsFittingBooking,
  orthoNextVisit,
  overdueLabOrders,
  toggleTypePatch,
  type PatientTypeKey,
} from "@/lib/patients/patientType";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import type { LabStatus } from "@/types/extras";
import { LabWarranty } from "@/components/clinic/lab/LabWarranty";
import { useLabAdvance } from "@/hooks/clinic/useLabAdvance";
import { usePlansOn } from "@/hooks/clinic/usePlansOn";
import { LAB_FLOW, LAB_STEP_SHORT, labSpecText, labStep } from "@/lib/treatment/labFlow";
import { EndoCanalsSheet } from "@/components/clinic/teeth/EndoCanalsSheet";
import { EndoXrayGallery } from "@/components/clinic/teeth/EndoXrayGallery";
import { measuredTeeth, toothCanalsLine } from "@/lib/dental/endoCanals";
import { coopHistory } from "@/lib/dental/pedoCare";
import { durationLine, orthoDuration, orthoQuickVisit, orthoState } from "@/lib/dental/orthoCare";
import { implantRecords, implantSurgeryDate, implantTimeline, recordLine, type Timeline } from "@/lib/dental/implantRecord";
import {
  PIECE_LABEL,
  aftercareDays,
  bookStageFor,
  implantAftercareText,
  implantConsentDraft,
  implantConsentState,
  implantLabs,
  lateImplantLabs,
  newYearlyRule,
  yearlyAnchor,
  yearlyDue,
  yearlyRuleOf,
  type ImplantLab,
} from "@/lib/dental/implantCare";
import { SignaturePad } from "@/components/ui/SignaturePad";
import { ImplantPlanBlock } from "@/components/clinic/plan/ImplantPlanBlock";
import { useSettings } from "@/store/settings/useSettings";
import { whatsappLink } from "@/lib/messaging/phone";
import { consentSigner, waPhone, waName } from "@/lib/patients/guardian";
import { uid } from "@/lib/common/id";
import { toast } from "@/store/ui/useToast";

import { visitStamp } from "@/lib/visit/visitStamp";
const LAB_STEPS: { key: LabStatus; label: string }[] = LAB_FLOW.map((key) => ({ key, label: LAB_STEP_SHORT[key] }));

function Pill({ label, on, onPress }: { label: string; hex: string; on: boolean; onPress?: () => void }) {
  return <BChip label={label} selected={on} onPress={onPress} />;
}

/** لون نص النمط: في الوضع الليلي يُفتَّح قليلًا ليبقى التباين واضحًا فوق السطح الداكن (ز2) */
const typeInk = (hex: string) => (isDark() ? mix(hex, "#FFFFFF", 0.45) : hex);

/** سهم الطيّ يدور بدل أن يتبدّل فجأة (ز3)؛ بلا حركة عند «تقليل الحركة» */
function Chevron({ open, reduce }: { open: boolean; reduce: boolean }) {
  const r = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    r.value = reduce ? (open ? 1 : 0) : withTiming(open ? 1 : 0, { duration: UI.motion.base });
  }, [open, reduce, r]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value * 180}deg` }] }));
  return (
    <Animated.View style={st}>
      <Ionicons name="chevron-down" size={18} color={Clr.soft} />
    </Animated.View>
  );
}

/**
 * قسم النوع. إن مُرِّر `summary` صار قابلًا للطيّ ويُظهر سطرًا واحدًا وهو مطويّ؛ `defaultOpen` يحدد حالته الأولى
 * (يُفتح تلقائيًا إن كان فيه ما يستدعي انتباه الطبيب). بلا `summary`: مفتوح دائمًا كما كان.
 * ز1: أيقونة النوع داخل مربع ملوّن موحّد الحجم. ز2: بلا ظلّ، حدّ رفيع واحد، وزاوية موحّدة (UI.r.inner) في الكلاسيكية.
 * ز3: الطيّ والفتح بحركة قصيرة (تلاشٍ وانزلاق ما تحته)، وتتوقف عند «تقليل الحركة».
 */
function Section({ type, children, summary, defaultOpen = true }: { type: PatientTypeKey; children: LazyChildren; summary?: string; defaultOpen?: boolean }) {
  const m = PATIENT_TYPES[type];
  const compact = useDensity().compact;
  const bento = useBento();
  const reduce = useReduceMotion();
  const [open, setOpen] = useState(defaultOpen);
  const collapsible = summary !== undefined;
  const shown = !collapsible || open;
  const ink = typeInk(m.hex);
  const head = (
    <View className="flex-row items-center gap-3">
      <View style={{ width: 32, height: 32, borderRadius: UI.r.control - 4, alignItems: "center", justifyContent: "center", backgroundColor: m.hex + "22" }}>
        <Ionicons name={m.icon as never} size={18} color={ink} />
      </View>
      <View className="flex-1">
        <Text w="bold" style={{ color: ink }}>
          {m.label}
        </Text>
        {!shown && summary ? (
          <Text className="text-xs text-muted mt-0.5" numberOfLines={1}>
            {summary}
          </Text>
        ) : null}
      </View>
      {collapsible ? <Chevron open={open} reduce={reduce} /> : null}
    </View>
  );
  const inner = (
    <>
      {collapsible ? (
        <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${m.label}، ${open ? "اضغط للطيّ" : "اضغط للفتح"}`}>
          {head}
        </Pressable>
      ) : (
        head
      )}
      {shown ? (
        <Animated.View className="mt-2" entering={reduce ? undefined : FadeIn.duration(UI.motion.base)} exiting={reduce ? undefined : FadeOut.duration(UI.motion.fast)}>
          {resolveLazy(children, shown)}
        </Animated.View>
      ) : null}
    </>
  );
  return (
    <Animated.View layout={reduce ? undefined : LinearTransition.duration(UI.motion.base)} style={{ overflow: "hidden", marginTop: bento ? 0 : compact ? 8 : 12 }}>
      {bento ? (
        <Card>{inner}</Card>
      ) : (
        <View
          style={{
            backgroundColor: Clr.surface,
            borderRadius: UI.r.inner,
            borderWidth: 1,
            borderColor: Clr.line3,
            padding: compact ? 12 : 16,
          }}
        >
          {inner}
        </View>
      )}
    </Animated.View>
  );
}

/** الخط الزمني لمراحل الزرع (ج1): مرحلة منتهية ✓، محجوزة، القادمة بتاريخ متوقع، وما بعدها */
function ImplantTimelineView({ tl, hex }: { tl: Timeline; hex: string }) {
  return (
    <View className="mb-2" style={{ gap: 4 }}>
      <Text w="semi" className="text-xs mb-1">
        مراحل الزرع
      </Text>
      {tl.steps.map((st) => {
        const done = st.state === "done";
        const icon = done ? "checkmark-circle" : st.state === "booked" ? "calendar" : st.state === "next" ? "radio-button-on" : "ellipse-outline";
        const color = st.overdue ? Clr.bad : done || st.state === "booked" ? hex : st.state === "next" ? Clr.text2 : Clr.mute;
        return (
          <View key={st.stage} className="flex-row items-center gap-2">
            <Ionicons name={icon} size={16} color={color} />
            <Text className="text-sm flex-1" style={{ color }}>
              {st.stage}
            </Text>
            <Text className="text-xs" style={{ color }}>
              {st.state === "booked" ? "محجوز " : st.expected ? "متوقع " : ""}
              {fmtDateShort(st.date)}
              {st.overdue ? " • متأخر" : ""}
            </Text>
          </View>
        );
      })}
      {tl.waiting ? (
        <Text className="text-xs text-muted">
          {tl.waiting.daysLeft > 0 ? `انتظار الالتحام: متبقٍ ${tl.waiting.daysLeft} يومًا (حتى ${fmtDateShort(tl.waiting.until)})` : "انتهت مدة الالتحام المتوقعة، احجز كشف الاندماج."}
        </Text>
      ) : null}
    </View>
  );
}

function Line({ children }: { children: ReactNode }) {
  return <Text className="text-sm text-muted mb-1">{children}</Text>;
}

function Action({ label, icon, onPress }: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  return <BBtn label={label} icon={icon} variant="soft" flex={false} onPress={onPress} style={{ alignSelf: "flex-start", marginTop: 4 }} />;
}

/**
 * أنواع المريض (تُكتشف تلقائيًا ويمكن تعديلها يدويًا) + الأقسام الخاصة بكل نوع.
 * بلا تبويب «نوع المريض»: يظهر قسم لكل نوع فعّال (يُكتشف من إجراءاته أو عمره)، ويمكن إضافة/إخفاء قسم يدويًا من «تعديل الأقسام».
 */
/** ما ليس خطوة تالية ولا تنبيهًا: مطويّ */
function Details({ children }: { children: ReactNode }) {
  return <CollapsibleSection title="التفاصيل">{() => <View>{children}</View>}</CollapsibleSection>;
}

export function PatientTypePanel({ patientId }: { patientId: string }) {
  const router = useRouter();
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const sessions = useClinic((s) => s.sessions);
  const appointments = useClinic((s) => s.appointments);
  const updatePatient = useClinic((s) => s.updatePatient);
  const addSession = useClinic((s) => s.addSession);
  const allPlans = useClinic((s) => s.plans);
  const allPayments = useClinic((s) => s.payments);
  const allExpenses = useClinic((s) => s.expenses);
  const { can } = useRole();
  const plansOn = usePlansOn();
  const [pdfBusy, setPdfBusy] = useState(false);
  const labOrders = useExtras((s) => s.labOrders);
  const orthoCases = useExtras((s) => s.orthoCases);
  const updateLab = useExtras((s) => s.updateLab);
  const consents = useExtras((s) => s.consents);
  const addConsent = useExtras((s) => s.addConsent);
  const updateConsent = useExtras((s) => s.updateConsent);
  const clinicName = useSettings((s) => s.clinicName);
  const doctorName = useSettings((s) => s.doctorName);
  // ج3: موافقة الجراحة قيد التوقيع بالإصبع (معرّف سجل الموافقة)
  const [signingId, setSigningId] = useState<string | null>(null);
  const advance = useLabAdvance();
  const { detected, types } = useSmartPatient(patientId);
  const [editing, setEditing] = useState(false);
  // نافذة قياسات الأقنية (هـ2): السنّ الابتدائي فيها (اختياري)
  const [canalsFor, setCanalsFor] = useState<string | null>(null);
  const today = toISO(new Date());
  // صور قبل/بعد المرتبطة بالنمط (تُلتقط من «إنهاء الزيارة»): مقارنة جنبًا إلى جنب من قسم النمط نفسه
  const allPhotos = usePatientPhotos((s) => s.photos);
  const [pair, setPair] = useState<[PatientPhoto, PatientPhoto] | null>(null);
  // ب7: نافذة صور التقويم الموجّهة (لا تُركَّب قبل أول فتح)
  const [orthoSetOpen, setOrthoSetOpen] = useState(false);
  const [orthoSetUsed, setOrthoSetUsed] = useState(false);
  // نافذة المقارنة وقائمة صور المريض لا تُبنى قبل أول فتح لها (ثم تبقى مركّبة ليبقى انتقال الإغلاق كما كان)
  const [compareUsed, setCompareUsed] = useState(false);
  const patientPhotos = useMemo(() => (compareUsed ? photosOf(allPhotos, patientId) : []), [compareUsed, allPhotos, patientId]);

  const myLabs = useMemo(() => labOrders.filter((l) => l.patientId === patientId), [labOrders, patientId]);
  const orthoCase = orthoCases.find((o) => o.patientId === patientId);
  const upcoming = useMemo(
    () =>
      appointments
        .filter((a) => a.patientId === patientId && a.status === "scheduled" && a.date >= today)
        .sort((a, b) => (a.date + a.startTime < b.date + b.startTime ? -1 : 1)),
    [appointments, patientId, today],
  );

  if (!patient) return null;

  /** ملخص المريض بصفحة واحدة لهذا النمط (PDF للمشاركة أو الطباعة)؛ المالية تُطبع فقط لمن يملك صلاحية المدفوعات */
  const shareSummary = async (k: PatientTypeKey) => {
    if (pdfBusy) return;
    setPdfBusy(true);
    const s = buildTypeSummary({
      type: k,
      patient,
      appointments,
      sessions,
      plans: patientPlanFinance(allPlans, allPayments, allExpenses, patientId).plans,
      labOrders,
      orthoCase,
      today,
    });
    const err = await sharePdf(typeSummaryHtml(buildDocCtx(), patient, s, { money: can("clinic_payments") }), `ملخص-${s.label}-${patient.name}`);
    setPdfBusy(false);
    if (err) Alert.alert("PDF", err);
  };

  const book = (procedure: string, date?: string, more?: { teeth?: string; extra?: string; notes?: string }) =>
    router.push({ pathname: "/clinic/appointment-form", params: { patientId, procedure, ...(date ? { date } : {}), ...(more?.teeth ? { teeth: more.teeth } : {}), ...(more?.extra ? { extra: more.extra } : {}), ...(more?.notes ? { notes: more.notes } : {}) } } as never);

  /** ب1/ب2: زيارة تقويم جاهزة (السلك والمطاط والفترة وملاحظة آخر زيارة) تُفتح في نموذج الموعد للتأكيد */
  const bookOrtho = (upgrade: boolean) => {
    const q = orthoQuickVisit({ oc: orthoCase, appts: appointments, sessions, patientId, today, upgrade });
    book(q.procedure, q.date, { extra: JSON.stringify(q.extra), notes: q.notes });
  };

  /** هـ4: حجز تحضير التاج بعد الحشو النهائي (السنّ ومرحلة «تحضير وطبعة» جاهزان في النموذج) */
  const bookCrownPrep = (tooth?: string) => book(CROWN_PREP_PROCEDURE, undefined, { teeth: tooth, extra: JSON.stringify({ crowns: { stage: "تحضير وطبعة" } }) });

  /** ج3: افتح لوحة التوقيع؛ إن لم تُحفظ موافقة زرع بعد فتُنشأ من القالب أولًا */
  const signImplantConsent = () => {
    let rec = implantConsentState(useExtras.getState().consents, patientId).record;
    if (!rec) {
      const d = implantConsentDraft(patient, { clinic: clinicName, doctor: doctorName });
      if (!d) return;
      addConsent({ ...d, patientId, date: today, signed: false, ...visitStamp(patientId) });
      rec = implantConsentState(useExtras.getState().consents, patientId).record;
    }
    if (rec) setSigningId(rec.id);
  };

  /** ج5: طلب قطعة من المخبر مملوء مسبقًا (يُعلَّم أنه للزرعة) */
  const newImplantLab = (work: string, tooth?: string) =>
    router.push({ pathname: "/clinic/lab", params: { patientId, work, implant: "1", ...(tooth ? { tooth } : {}) } } as never);

  /** ج5: وصلت القطعة ← احجز مرحلة التركيب المناسبة (دعامة/تاج) */
  const bookImplantPiece = (l: ImplantLab) => {
    const stage = bookStageFor(l.piece);
    book(`زرع - ${stage}`, undefined, { teeth: l.order.tooth, extra: JSON.stringify({ implant: { stage } }) });
  };

  const body = (t: PatientTypeKey): ReactNode => {
    if (t === "ortho") {
      const last = lastOrthoVisit(orthoCase, sessions, patientId);
      const next = last ? orthoNextVisit(last) : undefined;
      const os = orthoState(orthoCase, appointments, patientId);
      const dur = orthoDuration({ oc: orthoCase, appts: appointments, patientId, today });
      return (
        <>
          <Line>التصنيف: {orthoCase?.angleClass ?? "—"} • الجهاز: {orthoCase?.appliance || "—"}</Line>
          <Line>
            خطة الزيارات: {orthoCase?.plan || "زيارة كل 4–6 أسابيع"}
          </Line>
          {last && next ? (
            <Line>
              آخر زيارة {fmtDateShort(last)} • الزيارة القادمة المقترحة {fmtDateShort(next.date)} (بين {fmtDateShort(next.from)} و{fmtDateShort(next.to)})
            </Line>
          ) : (
            <Line>تُقترح الزيارة القادمة تلقائيًا بعد تسجيل أول زيارة تقويم.</Line>
          )}
          {dur ? (
            dur.late ? (
              <View className="rounded-2xl p-3 mb-1" style={{ backgroundColor: B.badBg }}>
                <Text w="semi" className="text-xs" style={{ color: B.badInk }}>
                  ⚠ {durationLine(dur)}
                </Text>
              </View>
            ) : (
              <Line>{durationLine(dur)}</Line>
            )
          ) : null}
          {os.progress ? (
            <Line>
              السلك الحالي: {os.progress.current}
              {os.progress.step ? ` (${os.progress.step} من ${os.progress.total})` : ""}
              {os.progress.next ? ` • التالي: ${os.progress.next}` : os.progress.last ? " • آخر التسلسل" : ""}
            </Line>
          ) : null}
          {os.elastics ? <Line>المطاطات: {os.elastics}</Line> : null}
          {os.note ? <Line>ملاحظة آخر زيارة: {os.note}</Line> : null}
          {orthoSetSummaries(allPhotos, patientId).map((x) => (
            <Line key={x.stage}>صور التقويم — {orthoSetLine(x, fmtDateShort)}</Line>
          ))}
          <View className="flex-row flex-wrap gap-2">
            <Action label={os.wire ? `زيارة تفعيل (${os.wire})` : "زيارة تفعيل"} icon="flash-outline" onPress={() => bookOrtho(false)} />
            {os.progress?.next ? <Action label={`تبديل السلك إلى ${os.progress.next}`} icon="arrow-up-outline" onPress={() => bookOrtho(true)} /> : null}
            {can("clinic_dental_exams", true) ? <Action label="صور التقويم (خطوات موجّهة)" icon="camera-outline" onPress={() => { setOrthoSetUsed(true); setOrthoSetOpen(true); }} /> : null}
            {waPhone(patient) ? <Action label="تذكير المطاطات (واتساب)" icon="logo-whatsapp" onPress={() => Linking.openURL(whatsappLink(waPhone(patient)!, waText("orthoElastics", { name: waName(patient), elastics: os.elastics })))} /> : null}
            {waPhone(patient) ? <Action label="تذكير المحافظ (واتساب)" icon="logo-whatsapp" onPress={() => Linking.openURL(whatsappLink(waPhone(patient)!, waText("orthoRetainer", { name: waName(patient) })))} /> : null}
            <Action label="إعدادات التقويم" icon="settings-outline" onPress={() => router.push({ pathname: "/clinic/ortho", params: { patientId } } as never)} />
            {next ? <Action label="حجز الزيارة" icon="calendar-outline" onPress={() => book("تقويم - مراجعة", next.date < today ? undefined : next.date)} /> : null}
          </View>
        </>
      );
    }
    if (t === "crowns") {
      const late = overdueLabOrders(myLabs, patientId, today);
      return (
        <>
          {late.map((l) => (
            <View key={l.order.id} className="rounded-2xl p-3 mb-2" style={{ backgroundColor: B.badBg }}>
              <Text w="semi" className="text-xs" style={{ color: B.badInk }}>
                ⚠ تأخر «{l.order.work}» {l.daysLate} يوم عن موعده{l.order.labName ? ` (${l.order.labName})` : ""}
              </Text>
            </View>
          ))}
          {myLabs.filter((o) => needsFittingBooking(o, appointments, today)).map((o) => (
            <Action key={o.id} label={`وصل «${o.work}» — احجز موعد التركيب`} icon="calendar-outline" onPress={() => book("تاج / جسر")} />
          ))}
          <Details>
          {myLabs.length === 0 ? <Line>لا طلبات مخبر بعد.</Line> : null}
          {myLabs.map((o) => (
            <View key={o.id} className="mb-2">
              <Text w="semi" className="text-sm">
                {o.work}
                {o.tooth ? ` • سن ${o.tooth}` : ""}
              </Text>
              {labSpecText(o) ? <Text className="text-xs text-muted">{labSpecText(o)}</Text> : null}
              <View className="flex-row flex-wrap gap-2 mt-1">
                {LAB_STEPS.map((st, idx) => {
                  const cur = labStep(o.status);
                  return <Pill key={st.key} label={st.label} hex={Clr.warn} on={idx <= cur} onPress={() => advance(o, st.key)} />;
                })}
              </View>
              <LabWarranty order={o} canEdit={can("clinic_lab_orders", true)} onChange={(patch) => updateLab(o.id, patch)} />
            </View>
          ))}
          <Action label={myLabs.length === 0 ? "طلب مخبر جديد" : "المخبر والتعويضات"} icon="construct-outline" onPress={() => router.push({ pathname: "/clinic/lab", params: { patientId } } as never)} />
          </Details>
        </>
      );
    }
    if (t === "implant") {
      const f = upcoming.filter((a) => /زرع|implant/i.test(a.procedure));
      const surgery = implantSurgeryDate(appointments, patientId, lastImplantSurgery(sessions, patientId));
      const tl = implantTimeline(appointments, patientId, today, lastImplantSurgery(sessions, patientId));
      const recs = implantRecords(appointments, patientId);
      const cons = implantConsentState(consents, patientId, surgery);
      const labs = implantLabs(labOrders, appointments, patientId, today);
      const lateLabs = lateImplantLabs(labs);
      const after = aftercareDays(surgery, today);
      const yRule = yearlyRuleOf(patient);
      const yd = yRule ? yearlyDue(yRule, { appts: appointments, sessions, patientId, today }) : undefined;
      const tooth = recs[0]?.teeth[0];
      const canLab = can("clinic_lab_orders", true);
      return (
        <>
          {(() => {
            const nx = tl?.steps.find((x) => x.state === "next" || x.state === "booked");
            return nx ? <Line>الخطوة التالية: {nx.stage} — {nx.state === "booked" ? "محجوز" : nx.overdue ? "متأخر" : "متوقع"} {fmtDateShort(nx.date)}</Line> : null;
          })()}
              {lateLabs.map((l) => (
                <View key={l.order.id} className="rounded-2xl p-3 mb-2" style={{ backgroundColor: B.badBg }}>
                  <Text w="semi" className="text-xs" style={{ color: B.badInk }}>
                    ⚠ تأخرت {PIECE_LABEL[l.piece]} «{l.order.work}» {l.daysLate} يوم عن موعدها{l.order.labName ? ` (${l.order.labName})` : ""}
                  </Text>
                </View>
              ))}
          {labs.filter((l) => l.needsBooking).map((l) => (
            <Action key={l.order.id} label={`وصلت ال${PIECE_LABEL[l.piece]} — احجز موعد التركيب`} icon="calendar-outline" onPress={() => bookImplantPiece(l)} />
          ))}
          {can("clinic_consents", true) && cons.state !== "signed" ? <Action label="وقّع موافقة الجراحة بالإصبع" icon="create-outline" onPress={signImplantConsent} /> : null}
          {f.length === 0 ? <Action label="حجز موعد زرع" icon="calendar-outline" onPress={() => book("زرع")} /> : null}
          {after !== undefined ? (
            <View>
          {surgery ? (
            <View className="mb-2">
              {after !== undefined ? (
                <View className="rounded-2xl p-3 mb-1" style={{ backgroundColor: B.warnBg }}>
                  <Text w="semi" className="text-xs" style={{ color: B.warnInk }}>
                    الجراحة {after === 0 ? "اليوم" : after === 1 ? "أمس" : "قبل يومين"}: أرسل للمريض تعليمات ما بعد الجراحة وتذكير الدواء الموصوف.
                  </Text>
                </View>
              ) : null}
              {waPhone(patient) ? (
                <Action
                  label="إرسال تعليمات ما بعد الجراحة (واتساب)"
                  icon="logo-whatsapp"
                  onPress={() => Linking.openURL(whatsappLink(waPhone(patient)!, implantAftercareText({ name: waName(patient), clinic: clinicName, doctor: doctorName })))}
                />
              ) : (
                <Line>أضف رقم هاتف المريض ليُرسَل له نص تعليمات ما بعد الجراحة بواتساب.</Line>
              )}
              <Text className="text-xs text-muted">النص عام وبلا جرعات، وتستطيع تعديله في واتساب قبل الإرسال.</Text>
            </View>
          ) : null}
            </View>
          ) : null}
          <Details>
          <View className="mb-2" style={{ gap: 2 }}>
            <Text w="semi" className="text-xs mb-1">
              موافقة الجراحة
            </Text>
            <Line>
              {cons.state === "signed"
                ? `✓ موقَّعة بتاريخ ${fmtDateShort(cons.record!.date)}${cons.afterSurgery ? " (بعد تاريخ الجراحة)" : ""}`
                : cons.state === "pending"
                  ? "محفوظة وبانتظار توقيع المريض."
                  : "لم تُسجَّل موافقة زرع بعد."}
            </Line>
            {can("clinic_consents") && cons.state === "signed" ? (
              <Action label="الموافقات (PDF)" icon="document-attach-outline" onPress={() => router.push({ pathname: "/clinic/consents", params: { patientId } } as never)} />
            ) : null}
          </View>
          {tl ? <ImplantTimelineView tl={tl} hex={PATIENT_TYPES.implant.hex} /> : null}
          {recs.length ? (
            <View className="mb-2" style={{ gap: 2 }}>
              <Text w="semi" className="text-xs mb-1">
                سجل الزرعات
              </Text>
              {recs.map((r) => (
                <Line key={r.date + recordLine(r)}>
                  {fmtDateShort(r.date)} — {recordLine(r) || "بلا تفاصيل (أضف النظام والقياس والـLot في موعد الجراحة)"}
                </Line>
              ))}
            </View>
          ) : null}
          {plansOn && can("clinic_payments") ? <ImplantPlanBlock patientId={patientId} tooth={tooth} hex={PATIENT_TYPES.implant.hex} /> : null}
          {after === undefined && surgery && waPhone(patient) ? (
            <Action label="إرسال تعليمات ما بعد الجراحة (واتساب)" icon="logo-whatsapp" onPress={() => Linking.openURL(whatsappLink(waPhone(patient)!, implantAftercareText({ name: waName(patient), clinic: clinicName, doctor: doctorName })))} />
          ) : null}
          {tl || labs.length ? (
            <View className="mb-2">
              <Text w="semi" className="text-xs mb-1">
                مخبر الزرعة
              </Text>
              {labs.length === 0 ? <Line>لا طلبات مخبر للزرعة بعد.</Line> : null}
              {labs.map((l) => (
                <View key={l.order.id} className="mb-2">
                  <Text w="semi" className="text-sm">
                    {l.order.work}
                    {l.order.tooth ? ` • سن ${l.order.tooth}` : ""}
                  </Text>
                  {labSpecText(l.order) ? <Text className="text-xs text-muted">{labSpecText(l.order)}</Text> : null}
                  <View className="flex-row flex-wrap gap-2 mt-1">
                    {LAB_STEPS.map((st, idx) => (
                      <Pill key={st.key} label={st.label} hex={Clr.warn} on={idx <= labStep(l.order.status)} onPress={() => advance(l.order, st.key)} />
                    ))}
                  </View>
                </View>
              ))}
              {canLab ? (
                <View className="flex-row flex-wrap gap-2">
                  <Action label="طلب دعامة من المخبر" icon="construct-outline" onPress={() => newImplantLab("دعامة زرع", tooth)} />
                  <Action label="طلب تاج للزرعة" icon="construct-outline" onPress={() => newImplantLab("تاج على زرعة", tooth)} />
                </View>
              ) : null}
            </View>
          ) : null}
          {tl ? (
            yRule && yd ? (
              <Line>
                المتابعة السنوية (عظم/لثة) مفعّلة — القادمة {fmtDateShort(yd.due)}
                {yd.daysLeft < 0 ? " • متأخرة" : ""}
              </Line>
            ) : (
              <Action
                label="تفعيل المتابعة السنوية (عظم/لثة)"
                icon="repeat-outline"
                onPress={() => {
                  updatePatient(patientId, { followUps: [...(patient.followUps ?? []), newYearlyRule(uid(), yearlyAnchor({ appts: appointments, sessions, patientId, today, surgeryDate: surgery }))] });
                  toast("فُعّلت المتابعة السنوية للزرعة", "success");
                }}
              />
            )
          ) : null}
          {f.length === 0 ? (
            <Line>تُنشأ مواعيد المتابعة تلقائيًا (أسبوع، أسبوعان، 3 أشهر، 6 أشهر) بعد تسجيل جلسة الزرع.</Line>
          ) : (
            f.map((a) => (
              <Line key={a.id}>
                {fmtDateShort(a.date)} — {a.procedure}
              </Line>
            ))
          )}
          <Text className="text-xs text-muted">المواعيد افتراضية ويمكن تعديلها أو حذفها من قائمة المواعيد.</Text>
          </Details>
        </>
      );
    }
    if (t === "pedo") {
      const f = upcoming.find((a) => /فلورايد|سد|sealant/i.test(a.procedure));
      const coop = coopHistory(appointments, patientId, 3);
      return (
        <>
          <Line>{f ? `الموعد القادم: ${fmtDateShort(f.date)}` : "يُنشأ التذكير تلقائيًا بعد أول جلسة."}</Line>
          {f ? null : <Action label="حجز فلورايد/سدّ" icon="calendar-outline" onPress={() => book("فلورايد")} />}
          <Details>
          <Line>تذكير بالفلورايد والسدّ الوقائي كل 6 أشهر.</Line>
          <Line>
            {coop.length ? `تعاون الطفل: ${coop.map((c) => `${fmtDateShort(c.date)} ${c.coop}/4`).join(" • ")}` : "سجّل تعاون الطفل (1–4) عند «إنهاء الزيارة» ليظهر لك قبل الموعد التالي."}
          </Line>
          </Details>
        </>
      );
    }
    const e = endoProgress(sessions, patientId);
    const es = endoSteps(sessions, patientId);
    const stalled = endoStalled(sessions, appointments, patientId, today);
    const crown = crownSuggestion({ sessions, appointments, labOrders, patientId, today });
    const measured = measuredTeeth(patient.endoCanals);
    // آخر جلسة عصب لها سنّ: يُقترح لنافذة القياسات
    const lastTooth = [...sessions].filter((x) => x.patientId === patientId && x.tooth && isEndoProcedure(x.procedure)).sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.tooth;
    const onNext = () => {
      const nx = es.next!;
      Alert.alert(nx.label, `تسجيل جلسة «${nx.session}» اليوم؟`, [
        { text: "إلغاء", style: "cancel" },
        {
          text: "تسجيل",
          onPress: () => {
            addSession({ patientId, date: today, procedure: nx.session, cost: 0, ...(lastTooth ? { tooth: lastTooth } : {}) });
            // هـ4: بعد الحشو النهائي يُقترح التاج وحجز تحضيره
            if (nx.key === "final") {
              Alert.alert("هل يحتاج السنّ تاجًا؟", "بعد الحشو النهائي للعصب يُنصح بتغطية السنّ بتاج في أغلب الحالات. تحجز تحضير التاج الآن؟", [
                { text: "لاحقًا", style: "cancel" },
                { text: "احجز تحضير التاج", onPress: () => bookCrownPrep(lastTooth) },
              ]);
            }
          },
        },
      ]);
    };
    return (
      <>
        {stalled ? (
          <View className="rounded-2xl p-3 mb-2" style={{ backgroundColor: B.badBg }}>
            <Text w="semi" className="text-xs" style={{ color: B.badInk }}>
              ⚠ لم يكتمل العلاج: مضى {stalled.days} يومًا على آخر جلسة ({fmtDateShort(stalled.last)}){stalled.step ? ` وآخر خطوة «${stalled.step}»` : ""} ولا موعد قادم.
            </Text>
          </View>
        ) : null}
        {es.next ? <Action label={`الخطوة التالية: ${es.next.label}`} icon="arrow-forward-circle-outline" onPress={onNext} /> : <Line>✓ اكتملت خطوات العصب</Line>}
        {crown ? (
          <View className="rounded-2xl p-3 mt-2 mb-1" style={{ backgroundColor: B.page }}>
            <Text className="text-xs text-muted">
              تم الحشو النهائي في {fmtDateShort(crown.date)}{crown.tooth ? ` (سن ${crown.tooth})` : ""} ولا تاج ولا موعد له بعد.
            </Text>
            <Action label="احجز تحضير التاج" icon="ribbon-outline" onPress={() => bookCrownPrep(crown.tooth)} />
          </View>
        ) : null}
        <Details>
        <Line>جلسات العصب المسجّلة: {e.count} • الخطوات {es.doneCount}/{es.steps.length}</Line>
        <View className="flex-row flex-wrap gap-2 mb-1">
          {es.steps.map((st) => (
            <Pill key={st.key} label={st.label} hex={Clr.warn} on={st.done} />
          ))}
        </View>
        {measured.length ? (
          <View className="mt-2">
            <Text w="semi" className="text-xs mb-0.5">
              قياسات الأقنية
            </Text>
            {measured.map((t) => (
              <Line key={t}>{toothCanalsLine(t, patient.endoCanals![t])}</Line>
            ))}
          </View>
        ) : null}
        <EndoXrayGallery
          photos={allPhotos}
          patientId={patientId}
          onOpen={(pr) => {
            setCompareUsed(true);
            setPair(pr);
          }}
        />
        <View className="flex-row flex-wrap gap-2">
          <Action label={measured.length ? "تعديل قياسات الأقنية" : "قياسات الأقنية"} icon="resize-outline" onPress={() => setCanalsFor(lastTooth ?? measured[0] ?? "")} />
          <Action label="موعد جلسة" icon="calendar-outline" onPress={() => book("معالجة لبية")} />
        </View>
        </Details>
      </>
    );
  };

  /** «قبل/بعد (n)»: أحدث مقارنة مطابقة لصور هذا النمط، أو أحدث «قبل» و«بعد» إن لم تتطابق؛ لا شيء بلا الصورتين */
  const typePhotoAction = (k: PatientTypeKey): ReactNode => {
    const mine = photosOfType(allPhotos, patientId, k);
    const matched = pairBeforeAfter(mine);
    const b = mine.find((p) => p.kind === "before");
    const a = mine.find((p) => p.kind === "after");
    const first: [PatientPhoto, PatientPhoto] | null = matched[0] ? [matched[0].before, matched[0].after] : b && a ? [b, a] : null;
    if (!first) return null;
    return <Action label={`قبل/بعد (${mine.filter((p) => p.kind === "before" || p.kind === "after").length})`} icon="git-compare-outline" onPress={() => {
      setCompareUsed(true);
      setPair(first);
    }} />;
  };

  /** حالة طيّ كل نوع فعّال: يُطوى إن لم يكن فيه ما يستدعي الانتباه الآن، ويُفتح إن وُجد تنبيه أو إجراء مطلوب. المحتوى كله يبقى بلمسة */
  const metaOf = (t: PatientTypeKey): { summary: string; open: boolean } => {
    if (t === "ortho") {
      const last = lastOrthoVisit(orthoCase, sessions, patientId);
      return last ? { summary: `آخر زيارة ${fmtDateShort(last)} • القادمة ${fmtDateShort(orthoNextVisit(last).date)}`, open: true } : { summary: "لا زيارات تقويم مسجّلة بعد", open: !!orthoCase };
    }
    if (t === "crowns") {
      const late = overdueLabOrders(myLabs, patientId, today).length;
      const fit = myLabs.filter((o) => needsFittingBooking(o, appointments, today)).length;
      if (late || fit) return { summary: late ? `${late} طلب مخبر متأخر` : "وصل عمل، احجز التركيب", open: true };
      return { summary: myLabs.length ? `${myLabs.length} طلب مخبر، لا تأخير` : "لا طلبات مخبر بعد", open: false };
    }
    if (t === "implant") {
      const n = upcoming.filter((a) => /زرع|implant/i.test(a.procedure)).length;
      const tl0 = implantTimeline(appointments, patientId, today, lastImplantSurgery(sessions, patientId));
      const lateImp = lateImplantLabs(implantLabs(labOrders, appointments, patientId, today)).length;
      if (lateImp) return { summary: `${lateImp} قطعة زرع متأخرة عن المخبر`, open: true };
      const nx = tl0?.steps.find((x) => x.state === "next" || x.state === "booked");
      if (nx) return { summary: `${nx.stage}: ${nx.state === "booked" ? "محجوز" : nx.overdue ? "متأخر" : "متوقع"} ${fmtDateShort(nx.date)}`, open: true };
      return n ? { summary: `${n} موعد متابعة قادم`, open: true } : { summary: "لا مواعيد متابعة بعد", open: false };
    }
    if (t === "pedo") {
      const f = upcoming.find((a) => /فلورايد|سد|sealant/i.test(a.procedure));
      return f ? { summary: `الفلورايد/السدّ: ${fmtDateShort(f.date)}`, open: true } : { summary: "تذكير الفلورايد كل 6 أشهر", open: false };
    }
    const e = endoProgress(sessions, patientId);
    const st = endoStalled(sessions, appointments, patientId, today);
    if (st) return { summary: `لم يكتمل: ${st.days} يومًا منذ آخر جلسة`, open: true };
    if (e.finalDone) return crownSuggestion({ sessions, appointments, labOrders, patientId, today }) ? { summary: "تم الحشو النهائي، التاج لم يُحجز", open: true } : { summary: "✓ تم الحشو النهائي", open: false };
    return { summary: e.count ? `${e.count} جلسة، قيد المتابعة` : "لا جلسات عصب بعد", open: e.count > 0 };
  };

  return (
    <View className="mb-1">
      {types.map((k) => {
        const m = metaOf(k);
        return (
          <Section key={k} type={k} summary={m.summary} defaultOpen={m.open}>
            {() => (
              <>
                {body(k)}
                <CollapsibleSection title="المزيد" summary="صور قبل/بعد • ملخص PDF">
                  {() => (
                    <View>
                      {typePhotoAction(k)}
                      <Action label={pdfBusy ? "جارٍ التجهيز..." : "ملخص PDF"} icon="document-text-outline" onPress={() => shareSummary(k)} />
                    </View>
                  )}
                </CollapsibleSection>
              </>
            )}
          </Section>
        );
      })}

      {editing ? (
        <Card className="mt-3">
          <Text className="text-xs text-muted mb-2">تظهر الأقسام تلقائيًا من إجراءات المريض (تقويم، زرع، عصب، تاج...) ومن عمره (أطفال). اضغط لإضافة قسم أو إخفائه يدويًا (لا تُحذف أي بيانات).</Text>
          <View className="flex-row flex-wrap gap-2">
            {ALL_TYPE_KEYS.map((k) => (
              <Pill
                key={k}
                label={PATIENT_TYPES[k].label + (detected.includes(k) ? " • تلقائي" : "")}
                hex={PATIENT_TYPES[k].hex}
                on={types.includes(k)}
                onPress={() => updatePatient(patientId, toggleTypePatch(patient, k, detected.includes(k), !types.includes(k)))}
              />
            ))}
          </View>
        </Card>
      ) : null}

      {types.includes("implant") ? (
        <SignaturePad
          visible={!!signingId}
          title={`توقيع ${consentSigner(patient).isGuardian ? consentSigner(patient).label + " " + consentSigner(patient).name : patient.name}`}
          onCancel={() => setSigningId(null)}
          onSave={(sig) => {
            if (signingId) updateConsent(signingId, { signature: sig, signed: true, date: today });
            setSigningId(null);
          }}
        />
      ) : null}

      {canalsFor !== null ? <EndoCanalsSheet patientId={patientId} visible initialTooth={canalsFor} onClose={() => setCanalsFor(null)} /> : null}

      {orthoSetUsed ? <OrthoPhotoSet visible={orthoSetOpen} onClose={() => setOrthoSetOpen(false)} patientId={patientId} patientName={patient.name} /> : null}
      {compareUsed ? <PhotoCompare pair={pair} all={patientPhotos} onClose={() => setPair(null)} onChange={setPair} /> : null}

      <BBtn label={editing ? "تم" : "تعديل الأقسام"} icon={editing ? "checkmark" : "options-outline"} variant="text" flex={false} onPress={() => setEditing((v) => !v)} style={{ alignSelf: "flex-start" }} />
    </View>
  );
}
