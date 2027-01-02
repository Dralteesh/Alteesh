import { useOpenPatient } from "@/hooks/clinic/useOpenPatient";
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { BBar, BBig, BBtn, BEmpty, BGrid, BListCard, BListRow, BSectionTitle, BSub, BTile, BTileHead } from "@/components/bento/kit";
import { DebtorsTable } from "@/components/clinic/tables/DebtorsTable";
import { useWideTable } from "@/hooks/ui/useWideTable";
import { GoalBar } from "@/components/clinic/today/GoalBar";
import { PrivacyToggle } from "@/components/clinic/tools/PrivacyToggle";
import type { MoneyTarget } from "@/components/clinic/money/EditMoneySheet";
import { BS } from "@/design/bento";
import { usePlanDebts } from "@/hooks/money/usePlanDebts";
import { useRole } from "@/hooks/clinic/useRole";
import { PATH_TABLE } from "@/lib/account/permissions";
import { fmtDateShort, toISO } from "@/lib/common/dates";
import { whatsappLink } from "@/lib/messaging/phone";
import { waPhone, waName } from "@/lib/patients/guardian";
import { fmtMoneyP } from "@/lib/security/privacy";
import { waText } from "@/lib/messaging/waText";
import { useClinic } from "@/store/clinic/useClinic";
import type { Patient } from "@/types";

const SHORTCUTS = [
  { label: "المصاريف", path: "/clinic/expenses" },
  { label: "الأقساط", path: "/clinic/installments" },
  { label: "الفواتير", path: "/clinic/invoices" },
  { label: "التقارير", path: "/clinic/reports" },
] as const;

type Props = {
  byId: Map<string, Patient>;
  balances: { patient: Patient; balance: number }[];
  totalDebt: number;
  currency: string;
  onPay: (patientId: string) => void;
  onEditMoney: (t: MoneyTarget) => void;
};

/** تبويب المالية بشكل bento */
export function MoneyTabBento({ byId, balances, totalDebt, currency, onPay, onEditMoney }: Props) {
  const router = useRouter();
  const openPatient = useOpenPatient();
  const { can } = useRole();
  const shortcuts = SHORTCUTS.filter((x) => can(PATH_TABLE[x.path] as Parameters<typeof can>[0]));
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const planDebts = usePlanDebts();
  const month = toISO(new Date()).slice(0, 7);
  const collected = payments.filter((p) => p.date.startsWith(month)).reduce((a, p) => a + p.amount, 0);
  const charged = sessions.filter((s) => s.date.startsWith(month)).reduce((a, s) => a + s.cost, 0);
  const owing = balances.filter((b) => b.balance > 0).sort((a, b) => b.balance - a.balance);
  const asTable = useWideTable();
  const debtors = asTable ? owing : owing.slice(0, 8);
  const recent = payments.slice(0, 8);
  const money = (n: number) => fmtMoneyP(n, currency);
  return (
    <View style={{ marginTop: BS.gapLg, gap: BS.gap }}>
      {shortcuts.length ? (
        <View style={{ flexDirection: "row", gap: 6 }}>
          {shortcuts.map((x) => (
            <BBtn key={x.path} label={x.label} onPress={() => router.push(x.path)} />
          ))}
        </View>
      ) : null}
      <BGrid>
        <BTile span={6} tone="money">
          <BTileHead tone="money" icon="receipt" label="إجمالي الذمم المستحقة" />
          <BBig tone="money" size={32}>{money(totalDebt)}</BBig>
          <BSub tone="money">{`${owing.length} مريض عليهم رصيد`}</BSub>
        </BTile>
        <BTile span={3} tone="money">
          <BTileHead tone="money" icon="growth" label="المقبوض هذا الشهر" />
          <BBig tone="money">{money(collected)}</BBig>
        </BTile>
        <BTile span={3} tone="money">
          <BTileHead tone="money" icon="coins-calendar" label="قيمة العلاج هذا الشهر" />
          <BBig tone="money">{money(charged)}</BBig>
        </BTile>
      </BGrid>

      <BSectionTitle title="أعلى الذمم" />
      {debtors.length === 0 ? (
        <BEmpty icon="wallet" title="لا ذمم مستحقة" />
      ) : asTable ? (
        <DebtorsTable rows={debtors} currency={currency} onPay={onPay} onOpen={(pid) => router.push({ pathname: "/clinic/patient/[id]", params: { id: pid } })} />
      ) : (
        <BListCard>
          {debtors.map(({ patient: p, balance }, i) => (
            <BListRow
              key={p.id}
              title={p.name}
              sub={money(balance)}
              last={i === debtors.length - 1}
              onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: p.id } })}
              trailing={
                <View style={{ flexDirection: "row", gap: 6 }}>
                  {waPhone(p) ? (
                    <BBtn
                      label="تذكير"
                      variant="good"
                      flex={false}
                      accessibilityLabel="تذكير واتساب بالمتبقي"
                      onPress={() => Linking.openURL(whatsappLink(waPhone(p)!, waText("balance", { name: waName(p), amount: money(balance) })))}
                    />
                  ) : null}
                  <BBtn label="دفعة" flex={false} accessibilityLabel="تسجيل دفعة" onPress={() => onPay(p.id)} />
                </View>
              }
            />
          ))}
        </BListCard>
      )}

      <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
        <PrivacyToggle />
      </View>
      <GoalBar showEmpty />

      <BSectionTitle title="خطط العلاج (المتبقي)" />
      {planDebts.length === 0 ? (
        <BEmpty icon="report" title="لا متبقٍ على أي خطة" />
      ) : (
        planDebts.slice(0, 8).map(({ patient, fin }) => (
          <BTile key={fin.plan.id} onPress={() => router.push({ pathname: "/clinic/plan", params: { patientId: patient.id } })} accessibilityLabel={patient.name}>
            <BBig size={16}>{`${patient.name} · ${money(fin.remaining)}`}</BBig>
            <BSub numberOfLines={1}>{`${fin.plan.title} • مدفوع ${money(fin.paid)} من ${money(fin.net)}`}</BSub>
            <BBar label="المدفوع" value={fin.paid} max={Math.max(1, fin.net)} tone="accent" />
          </BTile>
        ))
      )}

      <BSectionTitle title="آخر الدفعات" />
      {recent.length === 0 ? (
        <BEmpty icon="receipt" title="لا دفعات بعد" />
      ) : (
        <BListCard>
          {recent.map((p, i) => (
            <BListRow
              key={p.id}
              title={byId.get(p.patientId)?.name ?? "مريض محذوف"}
              onTitlePress={openPatient(byId.get(p.patientId))}
              sub={fmtDateShort(p.date)}
              value={`${p.amount < 0 ? "−" : "+"}${money(Math.abs(p.amount))}`}
              last={i === recent.length - 1}
              onPress={() => onEditMoney({ kind: "payment", id: p.id })}
            />
          ))}
        </BListCard>
      )}
    </View>
  );
}
