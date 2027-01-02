// جدول «يحتاجون موعدًا» (ويندوز): الشكلان الكلاسيكي وbento. Enter = حجز، Ctrl+Shift+W = واتساب، Delete = إسقاط (للمُدخل يدويًا).
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { bookParams, KIND, needsWhatsapp, onePerPatient } from "@/components/clinic/today/NeedsList";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { fmtDateShort } from "@/lib/common/dates";
import { absentLabel, type NeedRow } from "@/lib/patients/needs";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";

export function NeedsTable({ rows, canWrite }: { rows: NeedRow[]; canWrite: boolean }) {
  const router = useRouter();
  const clinicName = useSettings((s) => s.clinicName);
  const setWaitStatus = useExtras((s) => s.setWaitStatus);

  const book = (r: NeedRow) => {
    if (canWrite) router.push({ pathname: "/clinic/appointment-form", params: bookParams(r) });
  };
  const whatsapp = (r: NeedRow) => needsWhatsapp(r, clinicName, setWaitStatus);
  const drop = (r: NeedRow) => {
    if (canWrite && r.waitId) setWaitStatus(r.waitId, "dropped");
  };
  const openPatient = (r: NeedRow) => router.push({ pathname: "/clinic/patient/[id]", params: { id: r.patient.id } });

  const icon = (name: keyof typeof Ionicons.glyphMap, label: string, color: string, onPress: () => void) => (
    <Pressable hitSlop={8} accessibilityLabel={label} onPress={onPress}>
      <Ionicons name={name} size={19} color={color} />
    </Pressable>
  );

  const columns: Column<NeedRow>[] = [
    {
      key: "patient",
      title: "المريض",
      flex: 1.3,
      sort: (r) => r.patient.name,
      render: (r) => (
        <Pressable onPress={() => openPatient(r)} accessibilityLabel={`فتح ملف ${r.patient.name}`}>
          <Text w="bold" numberOfLines={1}>{r.patient.name}</Text>
        </Pressable>
      ),
    },
    { key: "procedure", title: "الإجراء", flex: 1.6, sort: (r) => r.procedure, render: (r) => <Text className="text-sm text-muted" numberOfLines={1}>{`${r.procedure}${r.teeth.length ? ` • سن ${r.teeth.join("،")}` : ""}`}</Text> },
    {
      key: "kind",
      title: "النوع",
      width: 124,
      sort: (r) => KIND[r.kind].label,
      render: (r) => {
        const k = KIND[r.kind];
        return (
          <View style={{ alignItems: "flex-start", gap: 3 }}>
            <View style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: k.hex + "22" }}>
              <Text w="semi" className="text-xs" style={{ color: k.hex }}>{k.label}</Text>
            </View>
            {r.absentWeeks ? (
              <View style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: Clr.badBg }}>
                <Text w="bold" className="text-xs" style={{ color: Clr.badInk }}>{absentLabel(r.absentWeeks)}</Text>
              </View>
            ) : null}
          </View>
        );
      },
    },
    {
      key: "due",
      title: "الاستحقاق",
      flex: 1.2,
      sort: (r) => r.due,
      render: (r) => (
        <Text className="text-xs" numberOfLines={2} style={{ color: r.overdue ? Clr.bad : Clr.mute }}>
          {r.due ? `${fmtDateShort(r.due)} • ${r.reason}` : r.reason}
        </Text>
      ),
    },
    {
      key: "actions",
      title: "",
      width: 96,
      render: (r) =>
        canWrite ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            {icon("calendar-outline", `حجز موعد — ${r.patient.name}`, Clr.ink, () => book(r))}
            {r.patient.phone ? icon("logo-whatsapp", `واتساب — ${r.patient.name}`, Clr.good, () => whatsapp(r)) : <View style={{ width: 19 }} />}
            {r.waitId ? icon("close", `إسقاط — ${r.patient.name}`, Clr.faint, () => drop(r)) : null}
          </View>
        ) : null,
    },
  ];

  return (
    <DataTable
      rows={onePerPatient(rows).map((g) => g.row)}
      rowKey={(r) => r.key}
      columns={columns}
      onOpen={canWrite ? book : openPatient}
      openLabel={canWrite ? "حجز موعد للصف المحدد" : "فتح ملف المريض"}
      rowShortcuts={(r) => [
        ...(canWrite && r.patient.phone ? [{ spec: "Ctrl+Shift+W", label: "واتساب للصف المحدد", run: () => whatsapp(r) }] : []),
        ...(canWrite && r.waitId ? [{ spec: "Delete", label: "إسقاط من القائمة", run: () => drop(r) }] : []),
      ]}
    />
  );
}
