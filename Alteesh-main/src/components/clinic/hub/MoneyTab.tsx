import { Clr } from "@/design/ui";
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { Card } from "@/components/ui/Card";
import { EmptyState, SectionHeader } from "@/components/ui/EmptyState";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { fmtDateShort, toISO } from "@/lib/dates";
import { fmtMoneyP } from "@/lib/privacy";
import { whatsappLink } from "@/lib/phone";
import { waPhone } from "@/lib/guardian";
import { IconButton } from "@/components/ui/Button";
import { useClinic } from "@/store/useClinic";
import { usePlanDebts } from "@/hooks/usePlanDebts";
import { DebtorsTable } from "@/components/clinic/tables/DebtorsTable";
import { useWideTable } from "@/hooks/useWideTable";
import { PrivacyToggle } from "@/components/clinic/PrivacyToggle";
import { GoalBar } from "@/components/clinic/GoalBar";
import { type MoneyTarget } from "@/components/clinic/EditMoneySheet";
import { type Patient } from "@/types";
import { waText } from "@/lib/waText";
import { useClinicBento } from "@/hooks/useBento";
import { MoneyTabBento } from "@/components/bento/screens/MoneyTabBento";

type Props = {
  byId: Map<string, Patient>;
  balances: { patient: Patient; balance: number }[];
  totalDebt: number;
  currency: string;
  onPay: (patientId: string) => void;
  onEditMoney: (t: MoneyTarget) => void;
};

export function MoneyTab(props: Props) {
  return useClinicBento() ? <MoneyTabBento {...props} /> : <MoneyTabClassic {...props} />;
}

function MoneyTabClassic({ byId, balances, totalDebt, currency, onPay, onEditMoney }: Props) {
  const router = useRouter();
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const planDebts = usePlanDebts();
  const monthPrefix = toISO(new Date()).slice(0, 7);
  const monthCollected = payments.filter((p) => p.date.startsWith(monthPrefix)).reduce((a, p) => a + p.amount, 0);
  const monthCharged = sessions.filter((s) => s.date.startsWith(monthPrefix)).reduce((a, s) => a + s.cost, 0);
  const asTable = useWideTable();
  const owing = balances.filter((b) => b.balance > 0).sort((a, b) => b.balance - a.balance);
  const debtors = asTable ? owing : owing.slice(0, 8);
  const recentPayments = payments.slice(0, 8);
  return (
    <View className="mt-4">
      <View className="flex-row gap-2.5">
        <View className="flex-1 rounded-2xl bg-private-soft p-3">
          <Text className="text-xs text-private-ink">المقبوض هذا الشهر</Text>
          <Text w="bold" className="text-private-ink text-lg">
            {fmtMoneyP(monthCollected, currency)}
          </Text>
        </View>
        <View className="flex-1 rounded-2xl bg-hospital-soft p-3">
          <Text className="text-xs text-hospital-ink">قيمة العلاج هذا الشهر</Text>
          <Text w="bold" className="text-hospital-ink text-lg">
            {fmtMoneyP(monthCharged, currency)}
          </Text>
        </View>
      </View>
      <View className="rounded-2xl bg-red-50 border border-red-200 p-3 mt-2.5 flex-row items-center justify-between">
        <Text className="text-xs text-danger">إجمالي الذمم المستحقة</Text>
        <Text w="bold" className="text-danger text-xl">
          {fmtMoneyP(totalDebt, currency)}
        </Text>
      </View>

      <SectionHeader title="أعلى الذمم" />
      {debtors.length === 0 ? (
        <Card>
          <EmptyState icon="happy-outline" title="لا ذمم مستحقة" />
        </Card>
      ) : asTable ? (
        <DebtorsTable rows={debtors} currency={currency} onPay={onPay} onOpen={(pid) => router.push({ pathname: "/clinic/patient/[id]", params: { id: pid } })} />
      ) : (
        debtors.map((d) => (
          <View
            key={d.patient.id}
            className="flex-row items-center bg-surface border border-line rounded-2xl ps-4 pe-2 py-2 mb-2"
          >
            <PressableScale
              className="flex-1 flex-row items-center justify-between pe-2"
              onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: d.patient.id } })}
            >
              <Text w="semi" numberOfLines={1} className="flex-1 pe-2">
                {d.patient.name}
              </Text>
              <Text w="bold" className="text-danger text-lg" style={{ minWidth: 96, textAlign: "right" }}>
                {fmtMoneyP(d.balance, currency)}
              </Text>
            </PressableScale>
            {waPhone(d.patient) ? (
              <IconButton
                icon="logo-whatsapp"
                label="تذكير واتساب بالمتبقي"
                onPress={() =>
                  Linking.openURL(
                    whatsappLink(
                      waPhone(d.patient)!,
                      waText("balance", { name: d.patient.name, amount: fmtMoneyP(d.balance, currency) }),
                    ),
                  )
                }
              />
            ) : null}
            <IconButton icon="cash-outline" label="تسجيل دفعة" onPress={() => onPay(d.patient.id)} />
          </View>
        ))
      )}

      <View className="flex-row justify-end mb-1.5">
        <PrivacyToggle />
      </View>
      <GoalBar showEmpty />
      <SectionHeader title="خطط العلاج (المتبقي)" />
      {planDebts.length === 0 ? (
        <Card>
          <EmptyState icon="happy-outline" title="لا متبقٍ على أي خطة" />
        </Card>
      ) : (
        planDebts.slice(0, 8).map(({ patient, fin }) => (
          <PressableScale
            key={fin.plan.id}
            className="bg-surface border border-line rounded-2xl px-4 py-3 mb-2"
            onPress={() => router.push({ pathname: "/clinic/plan", params: { patientId: patient.id } })}
          >
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pe-2">
                <Text w="semi" numberOfLines={1}>{patient.name}</Text>
                <Text className="text-xs text-muted" numberOfLines={1}>
                  {fin.plan.title} • مدفوع {fmtMoneyP(fin.paid, currency)} من {fmtMoneyP(fin.net, currency)}
                </Text>
              </View>
              <Text w="bold" className="text-danger">{fmtMoneyP(fin.remaining, currency)}</Text>
            </View>
            <View className="h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
              <View style={{ width: `${Math.min(100, Math.round((fin.paid / Math.max(1, fin.net)) * 100))}%`, height: 6, backgroundColor: Clr.good }} />
            </View>
          </PressableScale>
        ))
      )}

      <SectionHeader title="آخر الدفعات" />
      {recentPayments.length === 0 ? (
        <Card>
          <EmptyState icon="cash-outline" title="لا دفعات بعد" />
        </Card>
      ) : (
        recentPayments.map((p) => (
          <PressableScale
            key={p.id}
            onPress={() => onEditMoney({ kind: "payment", id: p.id })}
            className="flex-row items-center justify-between bg-surface border border-line rounded-2xl px-4 py-3 mb-2"
          >
            <View>
              <Text w="semi">{byId.get(p.patientId)?.name ?? "مريض محذوف"}</Text>
              <Text className="text-xs text-muted">{fmtDateShort(p.date)}</Text>
            </View>
            <Text w="bold" className="text-private-ink">
              {p.amount < 0 ? "−" : "+"}{fmtMoneyP(Math.abs(p.amount), currency)}
            </Text>
          </PressableScale>
        ))
      )}
    </View>
  );
}
