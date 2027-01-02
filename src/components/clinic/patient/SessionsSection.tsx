import { Share } from "react-native";
import { useRouter } from "expo-router";
import { useVisitGroups } from "@/components/clinic/visit/VisitDayCard";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { PatientSessionsBento } from "@/components/bento/screens/PatientSessionsBento";
import type { MoneyTarget } from "@/components/clinic/money/EditMoneySheet";
import type { ClinicSession, Patient, Prescription } from "@/types";
import type { PatientMoney } from "./types";
type Props = {
  patient: Patient;
  money: PatientMoney;
  currency: string;
  sessions: ClinicSession[];
  prescriptions: Prescription[];
  /** صلاحية الفحوصات والوصفات والموافقات */
  medical: boolean;
  onOpenSession: () => void;
  onEditMoney: (t: MoneyTarget) => void;
  onOpenPayments: () => void;
};

export function SessionsSection({ patient, money, currency, sessions, prescriptions, medical, onOpenSession, onEditMoney, onOpenPayments }: Props) {
  const router = useRouter();
  const clinicName = useSettings((s) => s.clinicName);
  const removePrescription = useClinic((s) => s.removePrescription);
  const groups = useVisitGroups(sessions);

  const shareRx = (rxId: string) => {
    const rx = prescriptions.find((r) => r.id === rxId);
    if (!rx) return;
    const text = [
      clinicName ? `*${clinicName}*` : "*وصفة طبية*",
      `المريض: ${patient.name}`,
      `التاريخ: ${rx.date}`,
      "",
      ...rx.lines.map((l, n) => `${n + 1}. ${l.drug}${l.dosage ? `\n   ${l.dosage}` : ""}`),
      rx.notes ? `\nملاحظات: ${rx.notes}` : "",
      "\nمع تمنياتنا بالشفاء العاجل",
    ]
      .filter((x) => x !== "")
      .join("\n");
    Share.share({ message: text });
  };

  return (
      <PatientSessionsBento
        patient={patient}
        money={money}
        currency={currency}
        sessions={sessions}
        prescriptions={prescriptions}
        medical={medical}
        onOpenSession={onOpenSession}
        onEditMoney={onEditMoney}
        onShareRx={shareRx}
        onOpenPayments={onOpenPayments}
      />
    );
}
