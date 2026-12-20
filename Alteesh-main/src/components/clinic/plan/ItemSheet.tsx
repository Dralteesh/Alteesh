import { useState, useEffect } from "react";
import { View } from "react-native";
import { Odontogram } from "@/components/Odontogram";
import { itemsForTeeth } from "@/lib/clinicLink";
import { useExtras } from "@/store/useExtras";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { parseAmount } from "@/lib/format";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";
import { useProcedures } from "@/hooks/useProcedures";
import { notify } from "./notify";
import { REST_UNITS, parseRest, type RestUnit } from "@/lib/healing";
import type { Patient } from "@/types";

export function ItemSheet({ planId, patient, onClose }: { planId: string | null; patient: Patient; onClose: () => void }) {
  const procedures = useProcedures();
  const currency = useSettings((s) => s.currency);
  const priceList = useExtras((s) => s.priceList);
  const usdRate = useSettings((s) => s.usdRate);
  const updatePatient = useClinic((s) => s.updatePatient);
  const addPlanItem = useClinic((s) => s.addPlanItem);
  const [proc, setProc] = useState("");
  const [teethSel, setTeethSel] = useState<string[]>([]);
  const [cost, setCost] = useState("");
  const [restN, setRestN] = useState("");
  const [restU, setRestU] = useState<RestUnit>("w");
  const green = TYPE_META.private.hex;
  useEffect(() => {
    if (planId) {
      setProc("");
      setTeethSel([]);
      setCost("");
      setRestN("");
    }
  }, [planId]);

  const saveItem = () => {
    if (!planId) return;
    if (!proc.trim()) return notify("اكتب الإجراء");
    // بند لكل سن؛ التكلفة المكتوبة تُطبَّق على كل سن، وإن تُركت فارغة تُؤخذ من قائمة الأسعار
    const typed = parseAmount(cost);
    const rest = parseRest(restN, restU);
    for (const it of itemsForTeeth(proc.trim(), teethSel, priceList, usdRate)) addPlanItem(planId, { ...it, cost: typed > 0 ? typed : it.cost, ...(rest ? { rest } : {}) });
    onClose();
  };

  return (
    <Sheet visible={!!planId} onClose={onClose} title="بند جديد">
      <FieldRow label="إجراء شائع">
        <View className="flex-row flex-wrap gap-2">
          {procedures.slice(0, 10).map((p) => (
            <Chip key={p.name} label={p.name} selected={proc === p.name} color={green} onPress={() => setProc(p.name)} />
          ))}
        </View>
      </FieldRow>
      <Field label="الإجراء" value={proc} onChangeText={setProc} />
      <Odontogram
        teeth={patient.teeth}
        selected={teethSel[teethSel.length - 1]}
        highlight={teethSel}
        onSelect={(t) => setTeethSel((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]))}
        birthYear={patient.birthYear}
        dentition={patient.dentition}
        onDentitionChange={(d) => updatePatient(patient.id, { dentition: d })}
        marks={patient.toothMarks}
        bridges={patient.bridges}
      />
      <Text className="text-xs text-muted my-2">
        {teethSel.length ? `الأسنان: ${teethSel.join("،")} — يُنشأ بند لكل سن` : "اختر الأسنان من المخطط (اختياري)"}
      </Text>
      <Field label={`التكلفة لكل سن (${currency}) — فارغ = من قائمة الأسعار`} value={cost} onChangeText={setCost} keyboardType="decimal-pad" />
      <Field label="فترة الراحة بعد هذا البند — اختياري" value={restN} onChangeText={setRestN} keyboardType="decimal-pad" />
      <View className="flex-row gap-2 mb-3">
        {REST_UNITS.map((u) => (
          <Chip key={u.key} label={u.label} selected={restU === u.key} color={green} onPress={() => setRestU(u.key)} />
        ))}
      </View>
      <Button label="إضافة" icon="checkmark" type="private" onPress={saveItem} />
    </Sheet>
  );
}
