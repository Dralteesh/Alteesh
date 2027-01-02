// جدول الذمم (تبويب المالية على ويندوز): Enter يفتح ملف المريض.
import { PatientNameLink } from "@/components/clinic/patient/PatientNameLink";
import { Linking, View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { Clr } from "@/design/ui";
import { fmtMoneyP } from "@/lib/security/privacy";
import { whatsappLink } from "@/lib/messaging/phone";
import { waPhone, waName } from "@/lib/patients/guardian";
import { waText } from "@/lib/messaging/waText";
import type { Patient } from "@/types";

export type Debtor = { patient: Patient; balance: number };
type Props = { rows: Debtor[]; currency: string; onOpen: (patientId: string) => void; onPay: (patientId: string) => void };

export function DebtorsTable({ rows, currency, onOpen, onPay }: Props) {
  const green = TYPE_META.private.hex;
  const columns: Column<Debtor>[] = [
    { key: "name", title: "المريض", flex: 2, sort: (d) => d.patient.name, render: (d) => <PatientNameLink name={d.patient.name} onPress={() => onOpen(d.patient.id)}><Text w="semi" numberOfLines={1} style={{ textDecorationLine: "underline" }}>{d.patient.name}</Text></PatientNameLink> },
    { key: "phone", title: "الهاتف", width: 140, sort: (d) => d.patient.phone ?? "", render: (d) => <Text className="text-sm text-muted">{d.patient.phone ?? "—"}</Text> },
    { key: "balance", title: "المتبقي", width: 140, sort: (d) => d.balance, firstDir: "desc", render: (d) => <Text w="bold" style={{ color: Clr.bad }}>{fmtMoneyP(d.balance, currency)}</Text> },
    {
      key: "actions",
      title: "",
      width: 190,
      render: (d) => (
        <View className="flex-row items-center gap-2">
          <Chip label="دفعة" icon="cash-outline" color={green} onPress={() => onPay(d.patient.id)} />
          {waPhone(d.patient) ? (
            <Chip
              label="تذكير"
              icon="logo-whatsapp"
              color={Clr.good}
              onPress={() => Linking.openURL(whatsappLink(waPhone(d.patient)!, waText("balance", { name: waName(d.patient), amount: fmtMoneyP(d.balance, currency) })))}
            />
          ) : null}
        </View>
      ),
    },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(d) => d.patient.id}
      columns={columns}
      initialSort={{ key: "balance", dir: "desc" }}
      onOpen={(d) => onOpen(d.patient.id)}
      openLabel="فتح ملف المريض المحدد"
      rowShortcuts={(d) => [{ spec: "Ctrl+P", label: "تسجيل دفعة للمريض المحدد", run: () => onPay(d.patient.id) }]}
    />
  );
}
