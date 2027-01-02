import { Clr } from "@/design/ui";
import { useState } from "react";
import { Alert, Linking, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { toISO } from "@/lib/common/dates";
import { fmtMoney } from "@/lib/common/format";
import { fmtMoneyP } from "@/lib/security/privacy";
import { whatsappLink } from "@/lib/messaging/phone";
import { waPhone } from "@/lib/patients/guardian";
import { sharePdf } from "@/lib/documents/pdf";
import { statementHtml, type DocCtx } from "@/lib/documents/pdfHtml";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { notify } from "./notify";
import type { PatientFin, PatientMoney } from "./types";
import type { Patient } from "@/types";
import { waText } from "@/lib/messaging/waText";

type Props = { patient: Patient; bal: PatientMoney; fin: PatientFin; plansTotal: number; currency: string };

export function PlanSummaryCard({ patient, bal, fin, plansTotal, currency }: Props) {
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const clinicName = useSettings((s) => s.clinicName);
  const doctorName = useSettings((s) => s.doctorName);
  const clinicLogo = useSettings((s) => s.clinicLogo);
  const [pdfBusy, setPdfBusy] = useState(false);

  const remindWhatsapp = () => {
    if (!waPhone(patient)) return notify("أضف رقم المريض من ملفه.");
    const txt = waText("balance", { name: patient.name, amount: fmtMoney(bal.balance, currency), clinic: clinicName });
    Linking.openURL(whatsappLink(waPhone(patient)!, txt));
  };

  const shareStatement = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    const ctx: DocCtx = { clinicName, doctorName, logo: clinicLogo || undefined, currency, dateISO: toISO(new Date()) };
    const err = await sharePdf(
      statementHtml(ctx, patient, sessions.filter((x) => x.patientId === patient.id), payments.filter((x) => x.patientId === patient.id), fin.plans),
      `كشف-حساب-${patient.name}`,
    );
    setPdfBusy(false);
    if (err) Alert.alert("PDF", err);
  };

  return (
    <Card className="mb-3">
      <Text w="bold" className="mb-2">
        حساب المريض
      </Text>
      <View className="flex-row flex-wrap gap-y-2">
        {[
          { label: "تكلفة الخطط (بعد الخصم)", value: plansTotal, color: Clr.ink },
          { label: "المنجز (مستحق)", value: bal.charged, color: Clr.ink },
          { label: "المدفوع", value: bal.paid, color: Clr.good },
          { label: "المتبقي عليه", value: bal.balance, color: bal.balance > 0 ? Clr.bad : Clr.good },
        ].map((x) => (
          <View key={x.label} style={{ width: "50%" }}>
            <Text className="text-xs text-muted">{x.label}</Text>
            <Text w="bold" style={{ color: x.color }}>
              {fmtMoneyP(x.value, currency)}
            </Text>
          </View>
        ))}
      </View>
      {fin.credit > 0 ? <Text className="text-sm mt-2" style={{ color: Clr.goodInk }}>رصيد دائن غير موزَّع على الخطط: {fmtMoneyP(fin.credit, currency)}</Text> : null}
      <View className="flex-row flex-wrap gap-2 mt-3">
        <Button small label="كشف حساب PDF" icon="document-text-outline" variant="soft" type="private" disabled={pdfBusy} onPress={shareStatement} />
        {bal.balance > 0 ? <Button small label="تذكير واتساب بالمتبقي" icon="logo-whatsapp" variant="soft" onPress={remindWhatsapp} /> : null}
      </View>
    </Card>
  );
}
