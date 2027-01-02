import { View } from "react-native";
import { PaymentExtra } from "@/components/clinic/money/PaymentExtra";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { B } from "@/design/bento";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { BBig, BBtn, BEmpty, BGrid, BListCard, BSectionTitle, BSub, BTile, BTileHead } from "@/components/bento/kit";
import { foreignLabel } from "@/lib/money/currency";
import { fmtDateShort } from "@/lib/common/dates";
import { fmtMoney } from "@/lib/common/format";
import type { MoneyTarget } from "@/components/clinic/money/EditMoneySheet";
import type { Patient, Payment } from "@/types";
import type { PatientMoney } from "@/components/clinic/patient/types";

import { OpenVisitLink } from "@/components/clinic/visit/OpenVisitLink";
type Props = {
  patient: Patient;
  money: PatientMoney;
  currency: string;
  payments: Payment[];
  onPay: () => void;
  onShareStatement: () => void;
  onEditMoney: (t: MoneyTarget) => void;
};

/** قسم «الدفعات» في ملف المريض بشكل bento — نفس ميزات الكلاسيكي: رصيد، تسجيل دفعة، كشف حساب، فواتير، أقساط، تعديل دفعة */
export function PatientPaymentsBento({ patient, money, currency, payments, onPay, onShareStatement, onEditMoney }: Props) {
  const router = useRouter();
  const owes = money.balance > 0;

  return (
    <View style={{ marginTop: 8, gap: 8 }}>
      <BTile tone={owes ? "money" : "good"}>
        <BTileHead tone={owes ? "money" : "good"} icon="wallet" label={owes ? "المتبقي على المريض" : "الحساب مسدّد"} />
        <BBig tone={owes ? "money" : "good"} size={26}>
          {fmtMoney(Math.max(0, money.balance), currency)}
        </BBig>
        <BSub tone={owes ? "money" : "good"} size={12}>{`المستحق ${fmtMoney(money.charged, currency)}  •  المدفوع ${fmtMoney(money.paid, currency)}`}</BSub>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
          <BBtn label="تسجيل دفعة" icon="cash" onPress={onPay} />
          <BBtn label="كشف الحساب" icon="share-social" variant="soft" onPress={onShareStatement} accessibilityLabel="مشاركة كشف الحساب" />
        </View>
      </BTile>

      <BGrid>
        <BTile span={3} tone="money" onPress={() => router.push({ pathname: "/clinic/invoices", params: { patientId: patient.id } })} accessibilityLabel="الفواتير">
          <BTileHead icon="receipt" label="الفواتير" />
          <BBig size={16}>عرض الفواتير</BBig>
        </BTile>
        <BTile span={3} tone="money" onPress={() => router.push({ pathname: "/clinic/installments", params: { patientId: patient.id } })} accessibilityLabel="الأقساط">
          <BTileHead tone="money" icon="coins-calendar" label="الأقساط" />
          <BBig tone="money" size={16}>عرض الأقساط</BBig>
        </BTile>
      </BGrid>

      <BSectionTitle title="سجل الدفعات" />
      {payments.length === 0 ? (
        <BEmpty icon="wallet" title="لا دفعات" actionLabel={owes ? "تسجيل أول دفعة" : undefined} onAction={owes ? onPay : undefined} />
      ) : (
        <BListCard>
          {payments.map((p, i) => {
            const refund = p.amount < 0;
            const sub = [fmtDateShort(p.date), p.foreign ? foreignLabel(p.foreign) : null, p.note || null].filter(Boolean).join(" • ");
            return (
              <View
                key={p.id}
                style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingVertical: 8, borderBottomWidth: i === payments.length - 1 ? 0 : 1, borderBottomColor: B.line2 }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text w="bold" numberOfLines={1} style={{ fontSize: 16, color: refund ? B.badInk : B.goodInk, lineHeight: 22 }}>
                    {refund ? "−" : "+"}
                    {fmtMoney(Math.abs(p.amount), currency)}
                  </Text>
                  <Text numberOfLines={2} style={{ fontSize: 14, color: B.muted, lineHeight: 20 }}>
                    {sub}
                  </Text>
                  <PaymentExtra payment={p} />
                  <OpenVisitLink patientId={p.patientId} sessionId={p.sessionId} apptId={p.apptId} />
                </View>
                <Pressable
                  onPress={() => onEditMoney({ kind: "payment", id: p.id })}
                  accessibilityLabel="تعديل الدفعة"
                  hitSlop={8}
                  style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name="create-outline" size={20} color={B.muted} />
                </Pressable>
              </View>
            );
          })}
        </BListCard>
      )}
    </View>
  );
}
