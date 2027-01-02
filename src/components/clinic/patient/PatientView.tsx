import { useTheme } from "@/hooks/ui/useTheme";
import { useMemo, useState } from "react";
import { Linking, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "@/components/ui/Press";
import { Sheet } from "@/components/ui/Sheet";
import { useRouter } from "expo-router";
import { MedicalAlertBar } from "@/components/clinic/patient/MedicalAlertBar";
import { TagPills } from "@/components/clinic/patient/TagPills";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Chip";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { Skeleton, SkeletonList } from "@/components/ui/Skeleton";
import { useAfterInteractions } from "@/hooks/ui/useAfterInteractions";
import { fmtMoney } from "@/lib/common/format";
import { BHeadLink, BPill } from "@/components/bento/kit";
import { B, BS } from "@/design/bento";
import { patientActions } from "@/lib/patients/patientActions";
import { telLink, whatsappLink } from "@/lib/messaging/phone";
import { waPhone, waName } from "@/lib/patients/guardian";
import { EditMoneySheet, type MoneyTarget } from "@/components/clinic/money/EditMoneySheet";
import { activeTypes } from "@/lib/patients/patientType";
import { suggestFiles, visibleFiles } from "@/lib/patients/fileSuggest";
import { AddFileSheet } from "@/components/clinic/patient/AddFileSheet";
import { OverviewSection } from "@/components/clinic/patient/OverviewSection";
import { PaymentSheet } from "@/components/clinic/patient/PaymentSheet";
import { PaymentsSection } from "@/components/clinic/patient/PaymentsSection";
import { PhotosSection } from "@/components/clinic/patient/PhotosSection";
import { SessionSheet } from "@/components/clinic/patient/SessionSheet";
import { SessionsSection } from "@/components/clinic/patient/SessionsSection";
import { TeethSection } from "@/components/clinic/patient/TeethSection";
import type { PatientSection as Section } from "@/components/clinic/patient/types";
import { patientBalance, useClinic } from "@/store/clinic/useClinic";
import { useRole } from "@/hooks/clinic/useRole";
import { PatientPapers, PatientSections } from "@/components/clinic/patient/PatientSections";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";
import type { ClinicSession, Payment, Prescription } from "@/types";

const NONE: ClinicSession[] = [];
const NONE_PAY: Payment[] = [];
const NONE_RX: Prescription[] = [];

type Props = {
  id: string | undefined;
  /** مضمَّن في شاشة مقسومة (ويندوز): بلا زر رجوع */
  embedded?: boolean;
};

/** ملف المريض. تستعمله شاشة `clinic/patient/[id]` (كاملة) وشاشة `clinic/patients` (قائمة + تفاصيل على ويندوز) */
export function PatientView({ id, embedded }: Props) {
  useTheme();
  const router = useRouter();
  const currency = useSettings((s) => s.currency);

  const patients = useClinic((s) => s.patients);
  const appointments = useClinic((s) => s.appointments);
  const allSessions = useClinic((s) => s.sessions);
  const allPayments = useClinic((s) => s.payments);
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
  // «أقسام المريض»: التقويم واللثة والمخبر لمن له بيانات فيها أو إجراءات تناسبها؛ والباقي خلف «إضافة ملف»
  const files = useMemo(() => {
    const has = { ortho: hasOrtho, perio: hasPerio, lab: hasLab };
    const p = patients.find((x) => x.id === id);
    if (!p) return has;
    const types = activeTypes({ patient: p, plans: allPlansForFiles, sessions: allSessions, appointments, labOrders, orthoCases });
    const procs = [
      ...allSessions.filter((x) => x.patientId === id).map((x) => x.procedure),
      ...appointments.filter((x) => x.patientId === id && x.status !== "cancelled").map((x) => x.procedure),
      ...allPlansForFiles.filter((x) => x.patientId === id).flatMap((x) => x.items.map((i) => i.procedure)),
    ];
    return visibleFiles(suggestFiles(types, procs), has);
  }, [patients, id, allSessions, appointments, allPlansForFiles, labOrders, orthoCases, hasOrtho, hasPerio, hasLab]);
  const canAddFile = (!files.ortho && can("clinic_ortho_cases", true)) || (!files.perio && can("clinic_perio_charts", true)) || !files.lab;
  const [tooth, setToothSel] = useState<string | undefined>();

  const [sessionOpen, setSessionOpen] = useState(false);
  /** رقم السن المختار من لوحة السن يُعبّأ في نافذة الجلسة (n يتزايد عند كل طلب) */
  const [prefill, setPrefill] = useState({ tooth: "", n: 0 });
  const [payOpen, setPayOpen] = useState(false);
  const [more, setMore] = useState(false);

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

  const toothCount = Object.keys(patient.teeth).length;

  const phone = waPhone(patient);
  /** «المزيد»: الأقل استعمالًا */
  const extra = patientActions(can)
    .filter((a) => a.id === "rx" || a.id === "photo" || a.id === "docs")
    .map((a) => ({
      label: a.id === "docs" ? "مستندات PDF" : a.label,
      icon: (a.id === "rx" ? "medkit-outline" : a.id === "photo" ? "camera-outline" : "document-text-outline") as keyof typeof Ionicons.glyphMap,
      run: () => {
        setMore(false);
        if (a.id === "photo") setSection("photos");
        else router.push({ pathname: a.route as never, params: { patientId: patient.id } });
      },
    }));
  const quick: { label: string; icon: keyof typeof Ionicons.glyphMap; run: () => void }[] = [
    ...(rwAppt ? [{ label: "موعد", icon: "calendar-outline" as const, run: () => router.push({ pathname: "/clinic/appointment-form", params: { patientId: patient.id } }) }] : []),
    ...(can("clinic_payments", true) ? [{ label: "دفعة", icon: "cash-outline" as const, run: () => setPayOpen(true) }] : []),
    ...(phone
      ? [
          { label: "اتصال", icon: "call-outline" as const, run: () => Linking.openURL(telLink(phone)) },
          { label: "واتساب", icon: "logo-whatsapp" as const, run: () => Linking.openURL(whatsappLink(phone, `السلام عليكم ${waName(patient)}`)) },
        ]
      : []),
    ...(extra.length ? [{ label: "المزيد", icon: "ellipsis-horizontal" as const, run: () => setMore(true) }] : []),
  ];

  return (
    <Screen
      title={patient.name}
      subtitle={patient.status === "active" ? "قيد المعالجة" : "أنهى العلاج"}
      back={!embedded}
      stats={[
        ...(canPay && section !== "overview"
          ? [{ label: "الرصيد", value: money.balance > 0 ? `عليه ${fmtMoney(money.balance, currency)}` : "لا متبقٍ", onPress: () => setSection("payments") }]
          : []),
        { label: "المواعيد", value: appts.length },
      ]}
      topStart={rwPat ? <BHeadLink label="تعديل" onPress={() => router.push({ pathname: "/clinic/patient-form", params: { id: patient.id } })} /> : undefined}
      stickyHeader={
        <View>
          {null}
          <View className="flex-row mb-2" style={{ gap: 6 }}>
            {quick.map((a) => (
              <Pressable key={a.label} onPress={a.run} accessibilityRole="button" accessibilityLabel={a.label} className="flex-1 items-center justify-center" style={{ minHeight: 56, gap: 2, borderRadius: BS.r.field, backgroundColor: B.light }}>
                <Ionicons name={a.icon} size={20} color={B.ink} />
                <Text w="semi" className="text-xs" numberOfLines={1} style={{ color: B.ink }}>{a.label}</Text>
              </Pressable>
            ))}
          </View>
          <Segmented value={section} onChange={setSection} options={sectionOptions} />
        </View>
      }
      right={
        undefined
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
          {patient.fileNumber ? <BPill tone="info" label={`ملف رقم ${patient.fileNumber}`} /> : null}
          {patient.birthYear ? <BPill label={`مواليد ${patient.birthYear}`} /> : null}
        </View>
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
        {section === "overview" && <PatientSections patientId={patient.id} files={files} onAddFile={rwPat && canAddFile ? () => setAddFile(true) : undefined} />}
        {section === "overview" && (
          <OverviewSection
            patient={patient}
            money={money}
            currency={currency}
            appts={appts}
            rwPat={rwPat}
            rwAppt={rwAppt}
            toothCount={toothCount}
            onOpenTooth={(t) => { setToothSel(t); setSection("teeth"); }}
            onOpenPayments={() => setSection("payments")}
            onPay={can("clinic_payments", true) ? () => setPayOpen(true) : undefined}
          />
        )}
        {section === "overview" && <PatientPapers patientId={patient.id} />}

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
            onOpenPayments={() => setSection("payments")}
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
      <Sheet visible={more} onClose={() => setMore(false)} title="المزيد">
        <View className="gap-2">
          {extra.map((a) => (
            <Button key={a.label} label={a.label} icon={a.icon} variant="soft" onPress={a.run} />
          ))}
        </View>
      </Sheet>
      <PaymentSheet patientId={patient.id} visible={payOpen} onClose={() => setPayOpen(false)} />
      <AddFileSheet patientId={patient.id} visible={addFile} onClose={() => setAddFile(false)} hasOrtho={files.ortho} hasPerio={files.perio} hasLab={files.lab} can={can} />
      <EditMoneySheet target={editMoney} onClose={() => setEditMoney(null)} />
    </Screen>
  );
}
