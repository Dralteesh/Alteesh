// جدول طلبات المخبر (ويندوز): يُستعمل في الشكلين الكلاسيكي وbento.
import { LabItemLink } from "@/components/clinic/lab/LabItemLink";
import { PatientNameLink } from "@/components/clinic/patient/PatientNameLink";
import { useOpenPatient } from "@/hooks/clinic/useOpenPatient";
import { Linking, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Chip } from "@/components/ui/Chip";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { Clr } from "@/design/ui";
import { fmtDateShort } from "@/lib/common/dates";
import { fmtMoney } from "@/lib/common/format";
import { telLink, whatsappLink } from "@/lib/messaging/phone";
import { useSettings } from "@/store/settings/useSettings";
import { warrantyInfo } from "@/lib/treatment/labFlow";
import { LAB_NEXT_LABEL, LAB_STATUS_LABEL, labNext, labOrderMessage, labSpecText, labStep } from "@/lib/treatment/labFlow";
import type { Patient } from "@/types";
import type { LabOrder, LabStatus } from "@/types/extras";

const STATUS = LAB_STATUS_LABEL;
const NEXT_LABEL = LAB_NEXT_LABEL;

type Props = {
  rows: LabOrder[];
  byId: Map<string, Patient>;
  currency: string;
  today: string;
  rw: boolean;
  onAdvance: (o: LabOrder, next: LabStatus) => void;
  onRemove: (o: LabOrder) => void;
};

export function LabTable({ rows, byId, currency, today, rw, onAdvance, onRemove }: Props) {
  const green = TYPE_META.private.hex;
  const openPatient = useOpenPatient();
  const clinicName = useSettings((s) => s.clinicName);
  const isLate = (o: LabOrder) => o.status === "sent" && !!o.dueOn && o.dueOn < today;
  const columns: Column<LabOrder>[] = [
    { key: "work", title: "العمل", flex: 2, sort: (o) => o.work, render: (o) => <View><Text w="bold" numberOfLines={1}>{o.work}{o.tooth ? ` (سن ${o.tooth})` : ""}</Text>{labSpecText(o) ? <Text className="text-xs text-muted" numberOfLines={1}>{labSpecText(o)}</Text> : null}{o.status === "fitted" && o.warrantyUntil ? <Text className="text-xs text-muted" numberOfLines={1}>{warrantyInfo(o, today).state === "expired" ? "انتهت الكفالة" : `كفالة حتى ${fmtDateShort(o.warrantyUntil)}`}</Text> : null}<LabItemLink order={o} /></View> },
    { key: "patient", title: "المريض", flex: 2, sort: (o) => byId.get(o.patientId)?.name ?? "", render: (o) => <PatientNameLink name={byId.get(o.patientId)?.name ?? ""} onPress={openPatient(byId.get(o.patientId))}><Text numberOfLines={1} style={{ textDecorationLine: openPatient(byId.get(o.patientId)) ? "underline" : "none" }}>{byId.get(o.patientId)?.name ?? "مريض محذوف"}</Text></PatientNameLink> },
    { key: "lab", title: "المخبر", flex: 1, sort: (o) => o.labName ?? "", render: (o) => <Text className="text-sm" numberOfLines={1}>{o.labName ?? "—"}</Text> },
    { key: "sent", title: "أُرسل", width: 100, sort: (o) => o.sentOn, firstDir: "desc", render: (o) => <Text className="text-sm">{fmtDateShort(o.sentOn)}</Text> },
    { key: "due", title: "التسليم", width: 100, sort: (o) => o.dueOn ?? "", render: (o) => <Text className="text-sm">{o.dueOn ? fmtDateShort(o.dueOn) : "—"}</Text> },
    {
      key: "status",
      title: "الحالة",
      width: 120,
      sort: (o) => (isLate(o) ? -1 : labStep(o.status)),
      render: (o) => (
        <View className="rounded-full px-2.5 py-1 self-start" style={{ backgroundColor: isLate(o) ? Clr.badBg : Clr.bgSoft }}>
          <Text w="semi" className="text-sm" style={{ color: isLate(o) ? Clr.badInk : Clr.soft }}>{isLate(o) ? "متأخر" : STATUS[o.status]}</Text>
        </View>
      ),
    },
    { key: "cost", title: "الأجرة", width: 130, sort: (o) => o.cost ?? 0, firstDir: "desc", render: (o) => (o.cost ? <Text className="text-sm">{fmtMoney(o.cost, currency)} • {o.paid ? "مسددة" : "غير مسددة"}</Text> : <Text className="text-sm text-muted">—</Text>) },
    {
      key: "actions",
      title: "",
      width: 300,
      render: (o) => {
        const next = labNext(o.status);
        return (
          <View className="flex-row items-center gap-2">
            {rw && next ? <Chip label={NEXT_LABEL[o.status]} icon="checkmark" color={green} onPress={() => onAdvance(o, next)} /> : null}
            {o.labPhone ? <Chip label="اتصال" icon="call" onPress={() => Linking.openURL(telLink(o.labPhone!))} /> : null}
            {o.labPhone && o.status !== "fitted" ? <Chip label="واتساب" icon="logo-whatsapp" color={Clr.good} onPress={() => Linking.openURL(whatsappLink(o.labPhone!, labOrderMessage(o, { patient: byId.get(o.patientId)?.name, clinic: clinicName || undefined, late: isLate(o) })))} /> : null}
            {rw ? (
              <Pressable hitSlop={8} accessibilityLabel="حذف الطلب" onPress={() => onRemove(o)}>
                <Ionicons name="trash-outline" size={18} color={Clr.faint} />
              </Pressable>
            ) : null}
          </View>
        );
      },
    },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(o) => o.id}
      columns={columns}
      initialSort={{ key: "due", dir: "asc" }}
      openLabel="الانتقال للحالة التالية للطلب المحدد"
      onOpen={(o) => {
        const next = labNext(o.status);
        if (rw && next) onAdvance(o, next);
      }}
      rowShortcuts={(o) => (rw ? [{ spec: "Delete", label: "حذف الطلب المحدد", run: () => onRemove(o) }] : [])}
    />
  );
}
