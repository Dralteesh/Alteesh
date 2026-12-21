import { Share, View } from "react-native";
import { PaymentExtra } from "@/components/clinic/PaymentExtra";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { TYPE_META } from "@/constants/shiftTypes";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { foreignLabel } from "@/lib/currency";
import { fmtDateShort } from "@/lib/dates";
import { fmtMoney } from "@/lib/format";
import { useSettings } from "@/store/useSettings";
import { useClinicBento } from "@/hooks/useBento";
import { PatientPaymentsBento } from "@/components/bento/screens/PatientPaymentsBento";
import type { MoneyTarget } from "@/components/clinic/EditMoneySheet";
import type { ClinicSession, Patient, Payment } from "@/types";
import type { PatientMoney } from "./types";

import { OpenVisitLink } from "@/components/clinic/OpenVisitLink";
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
  const bento = useClinicBento();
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

  if (bento) {
    return <PatientPaymentsBento patient={patient} money={money} currency={currency} payments={payments} onPay={onPay} onShareStatement={shareStatement} onEditMoney={onEditMoney} />;
  }

  return (
    <View className="mt-4">
      <View className="mb-3">
        <Button label="مشاركة كشف الحساب" icon="share-social" variant="soft" small onPress={shareStatement} />
      </View>
      <View className="flex-row flex-wrap gap-2 mb-3">
        <Chip label="الفواتير" icon="receipt-outline" color={TYPE_META.private.hex} onPress={() => router.push({ pathname: "/clinic/invoices", params: { patientId: patient.id } })} />
        <Chip label="الأقساط" icon="calendar-outline" color={TYPE_META.private.hex} onPress={() => router.push({ pathname: "/clinic/installments", params: { patientId: patient.id } })} />
      </View>
      <View className="rounded-2xl p-4 mb-3" style={{ backgroundColor: money.balance > 0 ? Clr.badBg : Clr.goodBg }}>
        <Text className="text-sm" style={{ color: money.balance > 0 ? Clr.bad : Clr.goodInk }}>
          {money.balance > 0 ? "المتبقي على المريض" : "الحساب مسدّد"}
        </Text>
        <Text w="bold" className="text-2xl" style={{ color: money.balance > 0 ? Clr.bad : Clr.goodInk }}>
          {fmtMoney(Math.max(0, money.balance), currency)}
        </Text>
      </View>
      <Button label="تسجيل دفعة" icon="cash" type="private" onPress={onPay} />
      <View className="mt-3">
        {payments.length === 0 ? (
          <EmptyState icon="cash-outline" title="لا دفعات" actionLabel={money.balance > 0 ? "تسجيل أول دفعة" : undefined} onAction={money.balance > 0 ? onPay : undefined} />
        ) : (
          payments.map((p) => (
            <Card key={p.id} className="mb-2">
              <View className="flex-row items-center justify-between">
                <View>
                  <Text w="bold" className="text-private-ink">
                    {p.amount < 0 ? "−" : "+"}{fmtMoney(Math.abs(p.amount), currency)}
                  </Text>
                  <Text className="text-xs text-muted">
                    {fmtDateShort(p.date)}
                    {p.foreign ? ` • ${foreignLabel(p.foreign)}` : ""}
                    {p.note ? ` • ${p.note}` : ""}
                  </Text>
                </View>
                <Pressable hitSlop={8} onPress={() => onEditMoney({ kind: "payment", id: p.id })} accessibilityLabel="تعديل">
                  <Ionicons name="create-outline" size={19} color={Clr.mute} />
                </Pressable>
              </View>
              <PaymentExtra payment={p} />
              <OpenVisitLink patientId={p.patientId} sessionId={p.sessionId} apptId={p.apptId} />
            </Card>
          ))
        )}
      </View>
    </View>
  );
}
