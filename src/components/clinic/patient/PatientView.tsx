import { Clr } from "@/design/ui";
import { useTheme } from "@/hooks/useTheme";
import { TYPE_META } from "@/constants/shiftTypes";
import { useMemo, useState } from "react";
import { Alert, Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { MedicalAlertBar } from "@/components/clinic/MedicalAlertBar";
import { TagPills } from "@/components/clinic/TagPills";
import { Button, IconButton } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Chip";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { Skeleton, SkeletonList } from "@/components/ui/Skeleton";
import { useAfterInteractions } from "@/hooks/useAfterInteractions";
import { fmtMoney } from "@/lib/format";
import { fmtTime, relativeDay, toISO } from "@/lib/dates";
import { useClinicBento } from "@/hooks/useBento";
import { BBig, BHeadLink, BSub, BTile, BTileHead } from "@/components/bento/kit";
import { patientActions } from "@/lib/patientActions";
import { telLink, whatsappLink } from "@/lib/phone";
import { waPhone, waName } from "@/lib/guardian";
import { EditMoneySheet, type MoneyTarget } from "@/components/clinic/EditMoneySheet";
import { activeTypes } from "@/lib/patientType";
import { addableFiles, suggestFiles } from "@/lib/fileSuggest";
import { AddFileSheet } from "@/components/clinic/patient/AddFileSheet";
import { OverviewSection } from "@/components/clinic/patient/OverviewSection";
import { PaymentSheet } from "@/components/clinic/patient/PaymentSheet";
import { PaymentsSection } from "@/components/clinic/patient/PaymentsSection";
import { PhotosSection } from "@/components/clinic/patient/PhotosSection";
import { SessionSheet } from "@/components/clinic/patient/SessionSheet";
import { SessionsSection } from "@/components/clinic/patient/SessionsSection";
import { TeethSection } from "@/components/clinic/patient/TeethSection";
import type { PatientSection as Section } from "@/components/clinic/patient/types";
import { patientBalance, useClinic } from "@/store/useClinic";
import { useRole } from "@/hooks/useRole";
import { useExtras } from "@/store/useExtras";
import { useSettings } from "@/store/useSettings";
import type { ClinicSession, Payment, Prescription } from "@/types";

const NONE: ClinicSession[] = [];
const NONE_PAY: Payment[] = [];
const NONE_RX: Prescription[] = [];

type Props = {
  id: string | undefined;
  /** مضمَّن في شاشة مقسومة (ويندوز): بلا زر رجوع، وبعد الحذف يُستدعى onGone بدل الرجوع */
  embedded?: boolean;
  onGone?: () => void;
};

/** ملف المريض. تستعمله شاشة `clinic/patient/[id]` (كاملة) وشاشة `clinic/patients` (قائمة + تفاصيل على ويندوز) */
export function PatientView({ id, embedded, onGone }: Props) {
  useTheme();
  const bento = useClinicBento();
  const router = useRouter();
  const currency = useSettings((s) => s.currency);

  const patients = useClinic((s) => s.patients);
  const appointments = useClinic((s) => s.appointments);
  const allSessions = useClinic((s) => s.sessions);
  const allPayments = useClinic((s) => s.payments);
  const removePatient = useClinic((s) => s.removePatient);
  const allRx = useClinic((s) => s.prescriptions);

  const patient = patients.find((p) => p.id === id);
  // ز5: هيكل تحميل فور الفتح، ثم يُبنى محتوى التبويب بعد انتهاء حركة الانتقال (مرة واحدة؛ تبديل التبويبات بعدها فوري)
  const ready = useAfterInteractions();

  const [section, setSection] = useState<Section>("overview");
  const [editMoney, setEditMoney] = useState<MoneyTarget>(null);
  const [addFile, setAddFile] = useState(false);
  const { can } = useRole();
  const medical = can("clinic_dental_exams");
  // المساعد يقرأ فقط: تُخفى أزرار الإضافة والتعديل والحذف، وأقسام لا يقرؤها (الجلسات والدفعات)
  const rwPat = can("clinic_patients", true);
  const rwAppt = can("clinic_appointments", true);
  const canSess = can("clinic_sessions");
  const canPay = can("clinic_payments");
  const sectionOptions: { value: Section; label: string }[] = [
    { value: "overview", label: "نظرة" },
    { value: "teeth", label: "الأسنان" },
    ...(medical ? [{ value: "photos" as Section, label: "الصور" }] : []),
    ...(canSess ? [{ value: "sessions" as Section, label: "الجلسات" }] : []),
    ...(canPay ? [{ value: "payments" as Section, label: "الدفعات" }] : []),
  ];
  const orthoCases = useExtras((s) => s.orthoCases);
  const perioCharts = useExtras((s) => s.perioCharts);
  const labOrders = useExtras((s) => s.labOrders);
  const hasOrtho = orthoCases.some((o) => o.patientId === id);
  const hasPerio = perioCharts.some((o) => o.patientId === id);
  const hasLab = labOrders.some((o) => o.patientId === id);
  const allPlansForFiles = useClinic((s) => s.plans);
  // زر «إضافة ملف» يظهر فقط لملف يناسب إجراءات هذا المريض (تقويم/تيجان/زرع/لثة) ولا يملكه بعد
  const addable = useMemo(() => {
    const p = patients.find((x) => x.id === id);
    if (!p) return { ortho: false, perio: false, lab: false };
    const mySessions = allSessions.filter((x) => x.patientId === id);
    const myAppts = appointments.filter((x) => x.patientId === id);
    const types = activeTypes({ patient: p, plans: allPlansForFiles, sessions: allSessions, appointments, labOrders, orthoCases });
    const procs = [...mySessions.map((x) => x.procedure), ...myAppts.map((x) => x.procedure)];
    return addableFiles(suggestFiles(types, procs), { ortho: hasOrtho, perio: hasPerio, lab: hasLab });
  }, [patients, id, allSessions, appointments, allPlansForFiles, labOrders, orthoCases, hasOrtho, hasPerio, hasLab]);
  const canAddFile = addable.ortho || addable.perio || addable.lab;
  const [tooth, setToothSel] = useState<string | undefined>();

  const [sessionOpen, setSessionOpen] = useState(false);
  /** رقم السن المختار من لوحة السن يُعبّأ في نافذة الجلسة (n يتزايد عند كل طلب) */
  const [prefill, setPrefill] = useState({ tooth: "", n: 0 });
  const [payOpen, setPayOpen] = useState(false);

  // تحميل كسول: كل قائمة تُفلتر وتُرتَّب فقط حين يحتاجها التبويب المفتوح (نظرة لا تحتاج أيًّا منها)
  const needSessions = section === "teeth" || section === "sessions" || section === "payments";
  const sessions = useMemo(
    () => (needSessions ? allSessions.filter((s) => s.patientId === id).sort((a, b) => (a.date < b.date ? 1 : -1)) : NONE),
    [needSessions, allSessions, id],
  );
  const payments = useMemo(
    () => (section === "payments" ? allPayments.filter((p) => p.patientId === id).sort((a, b) => (a.date < b.date ? 1 : -1)) : NONE_PAY),
    [section, allPayments, id],
  );
  const appts = useMemo(
    () => appointments.filter((a) => a.patientId === id).sort((a, b) => (a.date < b.date ? 1 : -1)),
    [appointments, id],
  );
  const money = patientBalance(id ?? "", allSessions, allPayments);
  const prescriptions = useMemo(
    () => (section === "sessions" ? allRx.filter((r) => r.patientId === id).sort((a, b) => (a.date < b.date ? 1 : -1)) : NONE_RX),
    [section, allRx, id],
  );

  if (!patient) {
    return (
      <Screen title="غير موجود" back={!embedded}>
        <Text>تعذّر العثور على هذا المريض.</Text>
      </Screen>
    );
  }

  const today = toISO(new Date());
  const nextAppt = [...appts]
    .filter((a) => a.date >= today && (a.status === "scheduled" || a.status === "arrived"))
    .sort((a, b) => (a.date + a.startTime < b.date + b.startTime ? -1 : 1))[0];

  const confirmDelete = () =>
    Alert.alert("حذف المريض", "سيُحذف المريض مع كل مواعيده وجلساته ودفعاته نهائيًا.", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف",
        style: "destructive",
        onPress: () => {
          removePatient(patient.id);
          if (embedded) onGone?.();
          else router.back();
        },
      },
    ]);

  const toothCount = Object.keys(patient.teeth).length;

  return (
    <Screen
      title={patient.name}
      subtitle={patient.status === "active" ? "قيد المعالجة" : "أنهى العلاج"}
      back={!embedded}
      stats={[
        ...(canPay
          ? [{ label: "الرصيد", value: money.balance > 0 ? `عليه ${fmtMoney(money.balance, currency)}` : "لا متبقٍ", onPress: () => setSection("payments") }]
          : []),
        { label: "المواعيد", value: appts.length },
      ]}
      topStart={rwPat ? <BHeadLink label="تعديل" onPress={() => router.push({ pathname: "/clinic/patient-form", params: { id: patient.id } })} /> : undefined}
      stickyHeader={
        <View>
          {!bento && canPay && money.balance > 0 ? (
            <View className="flex-row items-center gap-2 mb-2">
              <View className="rounded-full px-3 py-1" style={{ backgroundColor: Clr.badBg }} accessibilityLabel={`على المريض ${fmtMoney(money.balance, currency)}`}>
                <Text w="semi" className="text-sm" style={{ color: Clr.badInk }}>
                  عليه {fmtMoney(money.balance, currency)}
                </Text>
              </View>
            </View>
          ) : null}
          <View className="flex-row gap-2 mb-2">
            {rwAppt ? (
              <View className="flex-1">
                <Button small label="موعد" type="private" onPress={() => router.push({ pathname: "/clinic/appointment-form", params: { patientId: patient.id } })} />
              </View>
            ) : null}
            {can("clinic_payments", true) ? (
              <View className="flex-1">
                <Button small label="دفعة" variant="soft" type="private" onPress={() => setPayOpen(true)} />
              </View>
            ) : null}
            {waPhone(patient) ? (
              <>
                <View className="flex-1">
                  <Button small label="اتصال" variant="soft" type="hospital" onPress={() => Linking.openURL(telLink(waPhone(patient)!))} />
                </View>
                <View className="flex-1">
                  <Button small label="واتساب" variant="soft" type="private" onPress={() => Linking.openURL(whatsappLink(waPhone(patient)!, `السلام عليكم ${waName(patient)}`))} />
                </View>
              </>
            ) : null}
          </View>
          {/* D13: بقية الإجراءات اليومية بضغطة واحدة (الموعد والدفعة في الصف الأعلى) */}
          <View className="flex-row gap-2 mb-2">
            {patientActions(can)
              .filter((a) => a.id === "rx" || a.id === "photo" || a.id === "docs")
              .map((a) => (
                <View key={a.id} className="flex-1">
                  <Button
                    small
                    label={a.label}
                    variant="soft"
                    onPress={() => {
                      if (a.id === "photo") setSection("photos");
                      else router.push({ pathname: a.route as never, params: { patientId: patient.id } });
                    }}
                  />
                </View>
              ))}
          </View>
          <Segmented value={section} onChange={setSection} options={sectionOptions} />
        </View>
      }
      right={
        !bento && rwPat ? <IconButton icon="create-outline" label="تعديل المريض" onPress={() => router.push({ pathname: "/clinic/patient-form", params: { id: patient.id } })} /> : undefined
      }
    >
      <MedicalAlertBar patient={patient} />
      {patient.tags?.length ? (
        <View className="mb-3">
          <TagPills tags={patient.tags} />
        </View>
      ) : null}

      {patient.fileNumber || patient.birthYear ? (
        <View className="flex-row flex-wrap gap-2 mb-3">
          {patient.fileNumber ? (
            <View className="rounded-full px-3 py-1" style={{ backgroundColor: TYPE_META.private.soft }}>
              <Text w="semi" className="text-xs" style={{ color: TYPE_META.private.inkHex }}>
                ملف رقم {patient.fileNumber}
              </Text>
            </View>
          ) : null}
          {patient.birthYear ? (
            <View className="rounded-full px-3 py-1 bg-slate-100">
              <Text w="semi" className="text-xs">
                مواليد {patient.birthYear}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {bento ? (
        <BTile tone="navy">
          <BTileHead tone="navy" icon="patient-tooth" label={nextAppt ? `الموعد القادم • ${relativeDay(nextAppt.date)} ${fmtTime(nextAppt.startTime)}` : "لا موعد قادم"} />
          <BBig tone="navy">{nextAppt ? nextAppt.procedure : patient.phone || "بدون هاتف"}</BBig>
          {nextAppt && patient.phone ? <BSub tone="navy">{patient.phone}</BSub> : null}
        </BTile>
      ) : null}

      {!ready ? (
        <View className="mt-4" accessibilityLabel="جارٍ التحميل">
          <Skeleton h={92} r={20} />
          <View style={{ height: 10 }} />
          <Skeleton h={64} r={20} />
          <View style={{ height: 14 }} />
          <SkeletonList count={3} />
        </View>
      ) : (
        <>
        {section === "overview" && (
          <OverviewSection
            patient={patient}
            money={money}
            currency={currency}
            appts={appts}
            nextAppt={nextAppt}
            rwPat={rwPat}
            rwAppt={rwAppt}
            hasOrtho={hasOrtho}
            hasPerio={hasPerio}
            hasLab={hasLab}
            canAddFile={canAddFile}
            toothCount={toothCount}
            onAddFile={() => setAddFile(true)}
            onDelete={confirmDelete}
          />
        )}

        {section === "teeth" && (
          <TeethSection
            patient={patient}
            sessions={sessions}
            rwPat={rwPat}
            tooth={tooth}
            onSelectTooth={setToothSel}
            toothCount={toothCount}
            onAddSession={(t) => {
              setPrefill((p) => ({ tooth: t, n: p.n + 1 }));
              setSessionOpen(true);
              setSection("sessions");
            }}
          />
        )}

        {section === "photos" && medical && <PhotosSection patient={patient} sessions={allSessions} canWrite={can("clinic_dental_exams", true)} />}

        {section === "sessions" && (
          <SessionsSection
            patient={patient}
            money={money}
            currency={currency}
            sessions={sessions}
            prescriptions={prescriptions}
            medical={medical}
            onOpenSession={() => setSessionOpen(true)}
            onEditMoney={setEditMoney}
          />
        )}

        {section === "payments" && (
          <PaymentsSection
            patient={patient}
            money={money}
            currency={currency}
            sessions={sessions}
            payments={payments}
            onPay={() => setPayOpen(true)}
            onEditMoney={setEditMoney}
          />
        )}
        </>
      )}

      <SessionSheet patientId={patient.id} visible={sessionOpen} onClose={() => setSessionOpen(false)} prefill={prefill} />
      <PaymentSheet patientId={patient.id} visible={payOpen} onClose={() => setPayOpen(false)} />
      <AddFileSheet patientId={patient.id} visible={addFile} onClose={() => setAddFile(false)} hasOrtho={!addable.ortho} hasPerio={!addable.perio} hasLab={!addable.lab} can={can} />
      <EditMoneySheet target={editMoney} onClose={() => setEditMoney(null)} />
    </Screen>
  );
}
