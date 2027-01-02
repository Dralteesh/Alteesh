// جدول الفواتير (ويندوز): يُستعمل في الشكلين الكلاسيكي وbento.
import { PatientNameLink } from "@/components/clinic/patient/PatientNameLink";
import { useOpenPatient } from "@/hooks/clinic/useOpenPatient";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Chip } from "@/components/ui/Chip";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { Clr } from "@/design/ui";
import { fmtDateShort } from "@/lib/common/dates";
import { fmtMoney } from "@/lib/common/format";
import type { Patient } from "@/types";
import type { Invoice, InvoiceLine } from "@/types/extras";

export const invoiceNet = (lines: InvoiceLine[], discount: number) => Math.max(0, lines.reduce((a, l) => a + l.qty * l.price, 0) - discount);

type Props = {
  rows: Invoice[];
  byId: Map<string, Patient>;
  currency: string;
  busy: boolean;
  onPdf: (i: Invoice) => void;
  onRemove: (i: Invoice) => void;
  onPay?: (i: Invoice) => void;
};

export function InvoicesTable({ rows, byId, currency, busy, onPdf, onRemove, onPay }: Props) {
  const green = TYPE_META.private.hex;
  const openPatient = useOpenPatient();
  const columns: Column<Invoice>[] = [
    { key: "number", title: "الرقم", width: 80, sort: (i) => i.number, firstDir: "desc", render: (i) => <Text w="bold">#{i.number}</Text> },
    { key: "patient", title: "المريض", flex: 2, sort: (i) => byId.get(i.patientId)?.name ?? "", render: (i) => <PatientNameLink name={byId.get(i.patientId)?.name ?? ""} onPress={openPatient(byId.get(i.patientId))}><Text w="semi" numberOfLines={1} style={{ textDecorationLine: openPatient(byId.get(i.patientId)) ? "underline" : "none" }}>{byId.get(i.patientId)?.name ?? "مريض محذوف"}</Text></PatientNameLink> },
    { key: "date", title: "التاريخ", width: 120, sort: (i) => i.date, firstDir: "desc", render: (i) => <Text className="text-sm">{fmtDateShort(i.date)}</Text> },
    { key: "lines", title: "البنود", width: 80, sort: (i) => i.lines.length, firstDir: "desc", render: (i) => <Text className="text-sm">{i.lines.length}</Text> },
    { key: "total", title: "الصافي", width: 130, sort: (i) => invoiceNet(i.lines, i.discount), firstDir: "desc", render: (i) => <Text w="bold">{fmtMoney(invoiceNet(i.lines, i.discount), currency)}</Text> },
    {
      key: "actions",
      title: "",
      width: onPay ? 190 : 96,
      render: (i) => (
        <View className="flex-row items-center gap-3">
          {onPay ? <Chip label="دفعة" icon="cash-outline" color={green} onPress={() => onPay(i)} /> : null}
          <Chip label="PDF" icon="share-outline" color={green} onPress={() => !busy && onPdf(i)} />
          <Pressable hitSlop={8} accessibilityLabel="حذف الفاتورة" onPress={() => onRemove(i)}>
            <Ionicons name="trash-outline" size={18} color={Clr.faint} />
          </Pressable>
        </View>
      ),
    },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(i) => i.id}
      columns={columns}
      initialSort={{ key: "number", dir: "desc" }}
      onOpen={(i) => !busy && onPdf(i)}
      openLabel="تصدير PDF للفاتورة المحددة"
      rowShortcuts={(i) => [{ spec: "Delete", label: "حذف الفاتورة المحددة", run: () => onRemove(i) }]}
    />
  );
}
