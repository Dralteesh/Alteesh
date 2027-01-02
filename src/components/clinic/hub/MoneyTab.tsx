import { type MoneyTarget } from "@/components/clinic/money/EditMoneySheet";
import { type Patient } from "@/types";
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
  return <MoneyTabBento {...props} />;
}
