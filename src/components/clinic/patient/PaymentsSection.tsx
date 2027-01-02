import { Share } from "react-native";
import { useRouter } from "expo-router";
import { fmtMoney } from "@/lib/common/format";
import { useSettings } from "@/store/settings/useSettings";
import { PatientPaymentsBento } from "@/components/bento/screens/PatientPaymentsBento";
import type { MoneyTarget } from "@/components/clinic/money/EditMoneySheet";
import type { ClinicSession, Patient, Payment } from "@/types";
import type { PatientMoney } from "./types";
type Props = {
  patient: Patient;
  money: PatientMoney;
  currency: string;
  sessions: ClinicSession[];
  payments: Payment[];
  onPay: () => void;
  onEditMoney: (t: MoneyTarget) => void;
};

export function PaymentsSection({ patient, money, currency, sessions, payments, onPay, onEditMoney }: Props) {
  const router = useRouter();
  const clinicName = useSettings((s) => s.clinicName);

  /** كشف حساب نصي: الجلسات والدفعات والرصيد، للإرسال عبر واتساب */
  const shareStatement = () => {
    const f = (n: number) => fmtMoney(n, currency);
    const text = [
      clinicName ? `*${clinicName}*` : "*كشف حساب*",
      `المريض: ${patient.name}`,
      "",
      "الجلسات:",
      ...(sessions.length ? [...sessions].reverse().map((x) => `• ${x.date} — ${x.procedure}${x.tooth ? ` (سن ${x.tooth})` : ""}: ${f(x.cost)}`) : ["—"]),
      "",
      "الدفعات:",
      ...(payments.length ? [...payments].reverse().map((x) => `• ${x.date}: ${f(x.amount)}`) : ["—"]),
      "",
      `المستحق: ${f(money.charged)}`,
      `المدفوع: ${f(money.paid)}`,
      money.balance > 0 ? `*المتبقي: ${f(money.balance)}*` : "*الحساب مسدّد*",
    ].join("\n");
    Share.share({ message: text });
  };

  return <PatientPaymentsBento patient={patient} money={money} currency={currency} payments={payments} onPay={onPay} onShareStatement={shareStatement} onEditMoney={onEditMoney} />;
}
