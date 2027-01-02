import { useState, useEffect } from "react";
import { View } from "react-native";
import { Odontogram } from "@/components/clinic/teeth/Odontogram";
import { itemsForTeeth } from "@/lib/treatment/clinicLink";
import { useExtras } from "@/store/clinic/useExtras";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { parseAmount } from "@/lib/common/format";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import { parseRest } from "@/lib/treatment/healing";
import { notify } from "./notify";
import { RestFields } from "./RestFields";
import type { Patient, RestUnit } from "@/types";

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
  const [restUnit, setRestUnit] = useState<RestUnit>("w");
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
    // المرحلة 4: الراحة بعد «الجلسة» كلها فتُوضع على آخر بند من أسنانها (انظر lib/treatment/healing.ts)
    const rest = parseRest(restN, restUnit);
    if (restN.trim() && !rest) return notify("فترة الراحة: اكتب عددًا صحيحًا من 1 إلى 999");
    const list = itemsForTeeth(proc.trim(), teethSel, priceList, usdRate);
    list.forEach((it, i) => addPlanItem(planId, { ...it, cost: typed > 0 ? typed : it.cost, ...(rest && i === list.length - 1 ? { rest } : {}) }));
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
      <RestFields n={restN} unit={restUnit} onN={setRestN} onUnit={setRestUnit} />
      <Button label="إضافة" icon="checkmark" type="private" onPress={saveItem} />
    </Sheet>
  );
}
