import { Clr, UI } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Alert, View } from "react-native";
import { useRouter } from "expo-router";
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { useBento } from "@/hooks/useBento";
import { useDensity } from "@/hooks/useDensity";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { mix } from "@/lib/color";
import { isDark } from "@/lib/themeMode";
import { useRole } from "@/hooks/useRole";
import { PhotoCompare } from "@/components/clinic/photos/PhotoViewer";
import { pairBeforeAfter, photosOf, photosOfType, type PatientPhoto } from "@/lib/photoModel";
import { usePatientPhotos } from "@/store/usePatientPhotos";
import { useSmartPatient } from "@/hooks/useSmartPatient";
import { buildDocCtx } from "@/lib/docCtx";
import { sharePdf } from "@/lib/pdf";
import { typeSummaryHtml } from "@/lib/pdfHtml";
import { patientPlanFinance } from "@/lib/planFinance";
import { buildTypeSummary } from "@/lib/typeSummary";
import { resolveLazy, type LazyChildren } from "@/lib/lazyChildren";
import { fmtDateShort, toISO } from "@/lib/dates";
import {
  ALL_TYPE_KEYS,
  PATIENT_TYPES,
  endoProgress,
  endoSteps,
  lastOrthoVisit,
  needsFittingBooking,
  orthoNextVisit,
  overdueLabOrders,
  toggleTypePatch,
  type PatientTypeKey,
} from "@/lib/patientType";
import { useClinic } from "@/store/useClinic";
import { useExtras } from "@/store/useExtras";
import type { LabStatus } from "@/types/extras";
import { LabWarranty } from "@/components/clinic/LabWarranty";
import { useLabAdvance } from "@/hooks/useLabAdvance";
import { LAB_FLOW, LAB_STEP_SHORT, labSpecText, labStep } from "@/lib/labFlow";

const LAB_STEPS: { key: LabStatus; label: string }[] = LAB_FLOW.map((key) => ({ key, label: LAB_STEP_SHORT[key] }));

function Pill({ label, hex, on, onPress }: { label: string; hex: string; on: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className="px-3 py-1 border"
      style={{ borderRadius: UI.r.pill, backgroundColor: on ? hex + "22" : Clr.surface, borderColor: on ? hex : Clr.line3 }}
    >
      <Text w="semi" className="text-xs" style={{ color: on ? hex : Clr.mute }}>
        {label}
      </Text>
    </Pressable>
  );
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

function Line({ children }: { children: ReactNode }) {
  return <Text className="text-sm text-muted mb-1">{children}</Text>;
}

function Action({ label, icon, onPress }: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="flex-row items-center gap-1.5 self-start px-3 py-1.5 mt-1"
      style={{ borderRadius: UI.r.pill, backgroundColor: Clr.bgSoft }}>
      <Ionicons name={icon} size={15} color={Clr.text2} />
      <Text w="semi" className="text-xs">
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * أنواع المريض (تُكتشف تلقائيًا ويمكن تعديلها يدويًا) + الأقسام الخاصة بكل نوع.
 * بلا تبويب «نوع المريض»: يظهر قسم لكل نوع فعّال (يُكتشف من إجراءاته أو عمره)، ويمكن إضافة/إخفاء قسم يدويًا من «تعديل الأقسام».
 */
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
  const [pdfBusy, setPdfBusy] = useState(false);
  const labOrders = useExtras((s) => s.labOrders);
  const orthoCases = useExtras((s) => s.orthoCases);
  const updateLab = useExtras((s) => s.updateLab);
  const advance = useLabAdvance();
  const { detected, types } = useSmartPatient(patientId);
  const [editing, setEditing] = useState(false);
  const today = toISO(new Date());
  // صور قبل/بعد المرتبطة بالنمط (تُلتقط من «إنهاء الزيارة»): مقارنة جنبًا إلى جنب من قسم النمط نفسه
  const allPhotos = usePatientPhotos((s) => s.photos);
  const [pair, setPair] = useState<[PatientPhoto, PatientPhoto] | null>(null);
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

  const book = (procedure: string, date?: string) =>
    router.push({ pathname: "/clinic/appointment-form", params: { patientId, procedure, ...(date ? { date } : {}) } } as never);

  const body = (t: PatientTypeKey): ReactNode => {
    if (t === "ortho") {
      const last = lastOrthoVisit(orthoCase, sessions, patientId);
      const next = last ? orthoNextVisit(last) : undefined;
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
          <View className="flex-row flex-wrap gap-2">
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
            <View key={l.order.id} className="rounded-xl p-2 mb-2" style={{ backgroundColor: Clr.badBg }}>
              <Text w="semi" className="text-xs" style={{ color: Clr.bad }}>
                ⚠ تأخر «{l.order.work}» {l.daysLate} يوم عن موعده{l.order.labName ? ` (${l.order.labName})` : ""}
              </Text>
            </View>
          ))}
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
              {needsFittingBooking(o, appointments, today) ? <Action label="وصل العمل — احجز موعد التركيب" icon="calendar-outline" onPress={() => book("تاج / جسر")} /> : null}
            </View>
          ))}
          <Action label={myLabs.length === 0 ? "طلب مخبر جديد" : "المخبر والتعويضات"} icon="construct-outline" onPress={() => router.push({ pathname: "/clinic/lab", params: { patientId } } as never)} />
        </>
      );
    }
    if (t === "implant") {
      const f = upcoming.filter((a) => /زرع|implant/i.test(a.procedure));
      return (
        <>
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
          {f.length === 0 ? <Action label="حجز موعد زرع" icon="calendar-outline" onPress={() => book("زرع")} /> : null}
        </>
      );
    }
    if (t === "pedo") {
      const f = upcoming.find((a) => /فلورايد|سد|sealant/i.test(a.procedure));
      return (
        <>
          <Line>تذكير بالفلورايد والسدّ الوقائي كل 6 أشهر.</Line>
          <Line>{f ? `الموعد القادم: ${fmtDateShort(f.date)}` : "يُنشأ التذكير تلقائيًا بعد أول جلسة."}</Line>
          {f ? null : <Action label="حجز فلورايد/سدّ" icon="calendar-outline" onPress={() => book("فلورايد")} />}
        </>
      );
    }
    const e = endoProgress(sessions, patientId);
    const es = endoSteps(sessions, patientId);
    return (
      <>
        <Line>جلسات العصب المسجّلة: {e.count} • الخطوات {es.doneCount}/{es.steps.length}</Line>
        <View className="flex-row flex-wrap gap-2 mb-1">
          {es.steps.map((st) => (
            <Pill key={st.key} label={st.label} hex={Clr.warn} on={st.done} />
          ))}
        </View>
        {es.next ? (
          <Action
            label={`الخطوة التالية: ${es.next.label}`}
            icon="arrow-forward-circle-outline"
            onPress={() =>
              Alert.alert(es.next!.label, `تسجيل جلسة «${es.next!.session}» اليوم؟`, [
                { text: "إلغاء", style: "cancel" },
                { text: "تسجيل", onPress: () => addSession({ patientId, date: today, procedure: es.next!.session, cost: 0 }) },
              ])
            }
          />
        ) : (
          <Line>✓ اكتملت خطوات العصب</Line>
        )}
        <Action label="موعد جلسة" icon="calendar-outline" onPress={() => book("معالجة لبية")} />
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
      return n ? { summary: `${n} موعد متابعة قادم`, open: true } : { summary: "لا مواعيد متابعة بعد", open: false };
    }
    if (t === "pedo") {
      const f = upcoming.find((a) => /فلورايد|سد|sealant/i.test(a.procedure));
      return f ? { summary: `الفلورايد/السدّ: ${fmtDateShort(f.date)}`, open: true } : { summary: "تذكير الفلورايد كل 6 أشهر", open: false };
    }
    const e = endoProgress(sessions, patientId);
    if (e.finalDone) return { summary: "✓ تم الحشو النهائي", open: false };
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
                {typePhotoAction(k)}
                <Action label={pdfBusy ? "جارٍ التجهيز..." : "ملخص PDF"} icon="document-text-outline" onPress={() => shareSummary(k)} />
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

      {compareUsed ? <PhotoCompare pair={pair} all={patientPhotos} onClose={() => setPair(null)} onChange={setPair} /> : null}

      <Pressable onPress={() => setEditing((v) => !v)} hitSlop={8} className="flex-row items-center gap-1 self-start px-1 py-2 mt-1">
        <Ionicons name={editing ? "checkmark" : "options-outline"} size={14} color={Clr.mute} />
        <Text className="text-xs text-muted">{editing ? "تم" : types.length ? "تعديل الأقسام" : "لا أقسام خاصة بعد • إضافة قسم"}</Text>
      </Pressable>
    </View>
  );
}
