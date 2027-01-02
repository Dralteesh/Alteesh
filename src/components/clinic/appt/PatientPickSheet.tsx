import { patientMatches } from "@/lib/patients/patientSearch";
import { Pressable } from "@/components/ui/Press";
import { TYPE_META } from "@/constants/shiftTypes";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { initial } from "@/lib/common/format";
import { useClinic } from "@/store/clinic/useClinic";

export function PatientPickSheet({ visible, onClose, patientId, onPick }: { visible: boolean; onClose: () => void; patientId: string | undefined; onPick: (id: string) => void }) {
  const patients = useClinic((s) => s.patients);
  const [q, setQ] = useState("");
  const list = useMemo(
    () => patients.filter((p) => patientMatches(p, q)),
    [patients, q],
  );
  return (
    <Sheet visible={visible} onClose={onClose} title="اختر المريض">
      <Field value={q} onChangeText={setQ} placeholder="بحث بالاسم أو الهاتف" />
      {list.length === 0 ? (
        <EmptyState icon="people-outline" title="لا يوجد مرضى" hint="أضف مريضًا من شاشة العيادة" />
      ) : (
        list.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => {
              onPick(p.id);
            }}
            className="flex-row items-center gap-3 py-2.5 border-b border-line"
          >
            <View className="w-9 h-9 rounded-full bg-private-soft items-center justify-center">
              <Text w="bold" className="text-private-ink">
                {initial(p.name)}
              </Text>
            </View>
            <Text w="semi" className="flex-1">
              {p.name}
            </Text>
            {patientId === p.id ? <Ionicons name="checkmark-circle" size={20} color={TYPE_META.private.hex} /> : null}
          </Pressable>
        ))
      )}
    </Sheet>
  );
}
