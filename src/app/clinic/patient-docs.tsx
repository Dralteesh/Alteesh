import { toast } from "@/store/ui/useToast";
import { buildDocCtx } from "@/lib/documents/docCtx";
import { useMemo, useState } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { PatientDocs } from "@/components/clinic/patient/PatientDocs";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { perioStats } from "@/lib/dental/perio";
import { sharePdf } from "@/lib/documents/pdf";
import { patientPlanFinance } from "@/lib/money/planFinance";
import { combineHtml, consentHtml, invoiceHtml, perioHtml, rxHtml, statementHtml, type DocCtx } from "@/lib/documents/pdfHtml";
import { patientBalance, useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { useRole } from "@/hooks/clinic/useRole";
import { useSettings } from "@/store/settings/useSettings";
import { BListCard, BListRow, BSectionTitle } from "@/components/bento/kit";
import { B } from "@/design/bento";

type Key = "statement" | "rx" | "invoices" | "consents" | "perio";
/** الجدول الذي يحميه كل مستند (يُخفى عمّن لا يقرؤه) */
const DOC_TABLE: Record<Key, string> = { statement: "clinic_payments", rx: "clinic_prescriptions", invoices: "clinic_invoices", consents: "clinic_consents", perio: "clinic_perio_charts" };

/** صفحة المستندات: حدّد ما تريد تصديره ويُجمَّع في ملف PDF واحد */
export default function PatientDocsScreen() {
  const { patientId } = useLocalSearchParams<{ patientId: string }>();
  const { can } = useRole();
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const plansAll = useClinic((s) => s.plans);
  const expensesAll = useClinic((s) => s.expenses);
  const prescriptions = useClinic((s) => s.prescriptions);
  const invoices = useExtras((s) => s.invoices);
  const consents = useExtras((s) => s.consents);
  const perio = useExtras((s) => s.perioCharts);
  const clinicName = useSettings((s) => s.clinicName);
  const clinicLogo = useSettings((s) => s.clinicLogo);
  const doctorName = useSettings((s) => s.doctorName);
  const currency = useSettings((s) => s.currency);
  const green = TYPE_META.private.hex;

  const [sel, setSel] = useState<Set<Key>>(new Set());
  const [busy, setBusy] = useState(false);

  const mine = useMemo(
    () => ({
      rx: prescriptions.filter((r) => r.patientId === patientId).sort((a, b) => (a.date < b.date ? -1 : 1)),
      invoices: invoices.filter((i) => i.patientId === patientId).sort((a, b) => a.number - b.number),
      consents: consents.filter((c) => c.patientId === patientId).sort((a, b) => (a.date < b.date ? -1 : 1)),
      perio: perio.filter((c) => c.patientId === patientId).sort((a, b) => (a.date < b.date ? 1 : -1))[0],
    }),
    [prescriptions, invoices, consents, perio, patientId],
  );

  if (!patient) return <Screen title="مستندات PDF" back><Text className="text-muted">المريض غير موجود.</Text></Screen>;

  const items: Array<{ key: Key; label: string; hint: string; n: number }> = ([
    { key: "statement", label: "كشف الحساب", hint: "الجلسات والدفعات والرصيد", n: 1 },
    { key: "rx", label: "الوصفات", hint: "كل الوصفات", n: mine.rx.length },
    { key: "invoices", label: "الفواتير", hint: "كل الفواتير", n: mine.invoices.length },
    { key: "consents", label: "نماذج الموافقة", hint: "كل النماذج المحفوظة", n: mine.consents.length },
    { key: "perio", label: "قياسات اللثة", hint: "آخر فحص", n: mine.perio ? 1 : 0 },
  ] as Array<{ key: Key; label: string; hint: string; n: number }>).filter((it) => can(DOC_TABLE[it.key]));
  const toggle = (k: Key) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const exportSelected = async () => {
    const ctx: DocCtx = buildDocCtx();
    const docs: string[] = [];
    if (sel.has("statement"))
      docs.push(statementHtml(ctx, patient, sessions.filter((s) => s.patientId === patient.id), payments.filter((p) => p.patientId === patient.id), patientPlanFinance(plansAll, payments, expensesAll, patient.id).plans));
    if (sel.has("rx")) for (const r of mine.rx) docs.push(rxHtml(ctx, patient, r));
    if (sel.has("invoices")) {
      const bal = patientBalance(patient.id, sessions, payments).balance;
      for (const i of mine.invoices) docs.push(invoiceHtml(ctx, patient, { ...i, balance: bal }));
    }
    if (sel.has("consents")) for (const c of mine.consents) docs.push(consentHtml(ctx, patient, c.title, c.body));
    if (sel.has("perio") && mine.perio) docs.push(perioHtml(ctx, patient, mine.perio.date, mine.perio.teeth, perioStats(mine.perio.teeth)));
    if (!docs.length) return toast("اختر عناصر لها محتوى.", "warn");
    setBusy(true);
    const err = await sharePdf(combineHtml(docs), `ملف-${patient.name}`);
    setBusy(false);
    if (err) Alert.alert("PDF", err);
  };

  return (
    <Screen
      title="مستندات PDF"
      subtitle={patient.name}
      back
      stats={[{ label: "المحدد", value: sel.size }, { label: "الأنواع", value: items.length }]}
      cta={{ label: busy ? "جارٍ التجهيز..." : `تصدير المحدد (${sel.size})`, onPress: exportSelected, disabled: sel.size === 0 || busy, loading: busy, icon: "share-social" }}
    >
      {(
        <>
          <BSectionTitle title="تصدير مجمَّع في ملف واحد" />
          <BListCard>
            {items.map((it, i) => {
              const on = sel.has(it.key);
              const empty = it.n === 0;
              return (
                <BListRow
                  key={it.key}
                  title={it.label}
                  sub={empty ? "لا يوجد" : it.key === "statement" ? it.hint : `${it.n} • ${it.hint}`}
                  onPress={empty ? undefined : () => toggle(it.key)}
                  last={i === items.length - 1}
                  leading={<Ionicons name={on ? "checkbox" : "square-outline"} size={24} color={empty ? B.line : on ? B.navy : B.muted} />}
                />
              );
            })}
          </BListCard>
          <BSectionTitle title="مستندات مفردة" />
          <PatientDocs patient={patient} />
        </>
      )}
    </Screen>
  );
}
