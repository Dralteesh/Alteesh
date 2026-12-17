import { deleteWithUndo } from "@/lib/undoDelete";
import { toast } from "@/store/useToast";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useState } from "react";
import { Alert, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Fab } from "@/components/ui/Fab";
import { Field, FieldRow } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { useRole } from "@/hooks/useRole";
import { useWideTable } from "@/hooks/useWideTable";
import { DrugsTable } from "@/components/clinic/tables/DrugsTable";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { useTheme } from "@/hooks/useTheme";
import { DRUG_FORMS, dosageText, parseNum } from "@/lib/dosage";
import { useClinic } from "@/store/useClinic";
import type { Drug, DrugForm } from "@/types";
import { useClinicBento } from "@/hooks/useBento";
import { BEmpty, BListCard, BListRow } from "@/components/bento/kit";
import { B } from "@/design/bento";

/** دليل الأدوية: الدواء + الجرعة + المرات + الشكل، ويولّد نص الجرعة للوصفة */
export default function DrugsScreen() {
  useTheme();
  const asTable = useWideTable();
  const bento = useClinicBento();
  const rw = useRole().can("clinic_drugs", true);
  const drugs = useClinic((s) => s.drugs);
  const addDrug = useClinic((s) => s.addDrug);
  const updateDrug = useClinic((s) => s.updateDrug);
  const removeDrug = useClinic((s) => s.removeDrug);

  const [editing, setEditing] = useState<{ open: boolean; drug?: Drug }>({ open: false });
  const [name, setName] = useState("");
  const [dose, setDose] = useState("");
  const [times, setTimes] = useState("3");
  const [units, setUnits] = useState("1");
  const [form, setForm] = useState<DrugForm>("tablet");
  const [notes, setNotes] = useState("");

  const green = TYPE_META.private.hex;

  const open = (d?: Drug) => {
    if (!rw) return;
    setName(d?.name ?? "");
    setDose(d?.doseMg ? String(d.doseMg) : "");
    setTimes(String(d?.timesPerDay ?? 3));
    setUnits(String(d?.unitsPerTime ?? 1));
    setForm(d?.form ?? "tablet");
    setNotes(d?.notes ?? "");
    setEditing({ open: true, drug: d });
  };

  const draft = {
    name: name.trim(),
    doseMg: parseNum(dose),
    timesPerDay: Math.min(12, Math.max(1, Math.round(parseNum(times) ?? 3))),
    unitsPerTime: Math.max(0.25, parseNum(units) ?? 1),
    form,
    notes: notes.trim() || undefined,
  };

  const save = () => {
    if (!draft.name) {
      toast("اسم الدواء مطلوب", "warn");
      return;
    }
    if (editing.drug) updateDrug(editing.drug.id, draft);
    else addDrug(draft);
    setEditing({ open: false });
  };

  return (
    <Screen title="دليل الأدوية" subtitle="للوصفات: اختر دواءً فتُملأ الجرعة تلقائيًا" back stats={[{ label: "الأدوية", value: drugs.length }, { label: "المفعّلة", value: drugs.filter((d) => d.active).length }]} overlay={rw ? <Fab onPress={() => open()} color={green} bottom={20} /> : undefined}>
      {asTable && drugs.length > 0 ? (
        <DrugsTable
          rows={drugs}
          canWrite={rw}
          onEdit={open}
          onRemove={(d) => deleteWithUndo(useClinic, "drugs", d.id, () => removeDrug(d.id), "حُذف الدواء من الدليل")}
        />
      ) : bento ? (
        drugs.length === 0 ? (
          <BEmpty icon="pills" title="لا أدوية بعد" hint="اضغط + لإضافة أول دواء (مثلًا أموكسيسيلين 500 ملغ)" />
        ) : (
          <BListCard>
            {drugs.map((d, i) => (
              <BListRow
                key={d.id}
                title={d.name}
                sub={dosageText(d)}
                pill={d.active ? undefined : "معطّل"}
                pillTone="gray"
                onPress={rw ? () => open(d) : undefined}
                last={i === drugs.length - 1}
                trailing={rw ? <Ionicons name="chevron-back" size={18} color={B.muted} /> : undefined}
              />
            ))}
          </BListCard>
        )
      ) : drugs.length === 0 ? (
        <EmptyState icon="medkit-outline" title="لا أدوية بعد" hint="اضغط + لإضافة أول دواء (مثلًا أموكسيسيلين 500 ملغ)" />
      ) : (
        drugs.map((d) => (
          <Pressable key={d.id} onPress={() => open(d)}>
            <Card className={`mb-2.5 ${d.active ? "" : "opacity-50"}`}>
              <View className="flex-row items-center gap-3">
                <View className="flex-1">
                  <Text w="bold">{d.name}</Text>
                  <Text className="text-sm text-muted">{dosageText(d)}</Text>
                </View>
                <Ionicons name="chevron-back" size={18} color={Clr.faint} />
              </View>
            </Card>
          </Pressable>
        ))
      )}

      <Sheet visible={editing.open} onClose={() => setEditing({ open: false })} title={editing.drug ? "تعديل دواء" : "دواء جديد"}>
        <Field label="اسم الدواء" value={name} onChangeText={setName} placeholder="أموكسيسيلين" />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Field label="الجرعة (ملغ)" value={dose} onChangeText={setDose} keyboardType="decimal-pad" placeholder="500" />
          </View>
          <View className="flex-1">
            <Field label="المرات يوميًا" value={times} onChangeText={setTimes} keyboardType="number-pad" />
          </View>
          <View className="flex-1">
            <Field label="الوحدات/مرة" value={units} onChangeText={setUnits} keyboardType="decimal-pad" />
          </View>
        </View>
        <FieldRow label="الشكل">
          <View className="flex-row flex-wrap gap-2">
            {(Object.keys(DRUG_FORMS) as DrugForm[]).map((k) => (
              <Chip key={k} label={DRUG_FORMS[k]} selected={form === k} color={green} onPress={() => setForm(k)} />
            ))}
          </View>
        </FieldRow>
        <Field label="ملاحظة (مثلًا: بعد الأكل)" value={notes} onChangeText={setNotes} />
        <Card className="mb-3 bg-slate-50">
          <Text className="text-xs text-muted">المعاينة</Text>
          <Text w="semi">{draft.name || "—"}</Text>
          <Text className="text-sm">{dosageText(draft)}</Text>
        </Card>
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button label="حفظ" icon="checkmark" type="private" onPress={save} />
          </View>
          {editing.drug ? (
            <>
              <Button
                label={editing.drug.active ? "تعطيل" : "تفعيل"}
                variant="soft"
                onPress={() => {
                  updateDrug(editing.drug!.id, { active: !editing.drug!.active });
                  setEditing({ open: false });
                }}
              />
              <Button
                label="حذف"
                variant="danger"
                icon="trash-outline"
                onPress={() => {
                  const did = editing.drug!.id;
                  setEditing({ open: false });
                  deleteWithUndo(useClinic, "drugs", did, () => removeDrug(did), "حُذف الدواء من الدليل");
                }}
              />
            </>
          ) : null}
        </View>
      </Sheet>
    </Screen>
  );
}
