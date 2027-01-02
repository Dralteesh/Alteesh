// قياسات أقنية العصب لكل سن (هـ2): نافذة تسجّل لكل سنّ أسماء الأقنية وطولها العامل والمبرد الرئيسي.
// تُحفظ في ملف المريض (endoCanals) وتُقترح تلقائيًا في نموذج موعد العصب التالي للسن نفسه.
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Pressable } from "@/components/ui/Press";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { toISO } from "@/lib/common/dates";
import { CANAL_NAMES, setToothCanals } from "@/lib/dental/endoCanals";
import { PATIENT_TYPES } from "@/lib/patients/patientType";
import { useClinic } from "@/store/clinic/useClinic";
import { toast } from "@/store/ui/useToast";
import type { EndoCanal } from "@/types";

type Props = { patientId: string; visible: boolean; onClose: () => void; initialTooth?: string };

export function EndoCanalsSheet({ patientId, visible, onClose, initialTooth }: Props) {
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const updatePatient = useClinic((s) => s.updatePatient);
  const [tooth, setTooth] = useState(initialTooth ?? "");
  const [rows, setRows] = useState<EndoCanal[]>([]);
  const hex = PATIENT_TYPES.endo.hex;

  // عند الفتح أو تغيّر السن: تحميل القياسات المحفوظة له (إن وُجدت)
  useEffect(() => {
    if (!visible) return;
    setRows((patient?.endoCanals?.[tooth]?.canals ?? []).map((c) => ({ ...c })));
  }, [visible, tooth, patient?.endoCanals]);
  useEffect(() => {
    if (visible) setTooth(initialTooth ?? "");
  }, [visible, initialTooth]);

  if (!patient) return null;
  const patch = (i: number, p: Partial<EndoCanal>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const t = tooth.trim();

  const save = () => {
    if (!t) return toast("اكتب رقم السن أولًا", "warn");
    updatePatient(patientId, { endoCanals: setToothCanals(patient.endoCanals, t, rows, toISO(new Date())) });
    toast(rows.length ? `حُفظت قياسات السن ${t}` : `حُذفت قياسات السن ${t}`, "success");
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="قياسات الأقنية">
      <Text className="text-xs text-muted mb-3">اكتب رقم السن ثم قناة لكل صف بطولها العامل بالمليمتر. تُقترح هذه القياسات تلقائيًا في موعد العصب التالي لنفس السن.</Text>
      <Field label="رقم السن (FDI)" value={tooth} onChangeText={(v) => setTooth(v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632)).replace(/\D/g, ""))} keyboardType="number-pad" placeholder="مثال: 36" maxLength={2} />
      <View className="flex-row flex-wrap gap-2 mb-3">
        {CANAL_NAMES.map((n) => (
          <Chip key={n} label={`+ ${n}`} color={hex} onPress={() => setRows((r) => [...r, { name: n }])} />
        ))}
        <Chip label="+ أخرى" color={hex} onPress={() => setRows((r) => [...r, { name: "" }])} />
      </View>
      {rows.length === 0 ? <Text className="text-sm text-muted mb-3">أضف قناة من الأزرار أعلاه.</Text> : null}
      {rows.map((c, i) => (
        <View key={i} className="mb-2 p-2" style={{ borderWidth: 1, borderColor: Clr.line3, borderRadius: 12 }}>
          <View className="flex-row items-end gap-2">
            <View className="flex-1">
              <Field label="القناة" value={c.name} onChangeText={(v) => patch(i, { name: v })} autoCapitalize="characters" />
            </View>
            <View className="flex-1">
              <Field label="الطول (مم)" value={c.wl ?? ""} onChangeText={(v) => patch(i, { wl: v })} keyboardType="decimal-pad" placeholder="20.5" />
            </View>
            <View className="flex-1">
              <Field label="المبرد" value={c.file ?? ""} onChangeText={(v) => patch(i, { file: v })} placeholder="K25" />
            </View>
          </View>
          <Pressable onPress={() => setRows((r) => r.filter((_, j) => j !== i))} accessibilityRole="button" accessibilityLabel="حذف القناة" className="self-start px-2 py-1">
            <Text className="text-xs" style={{ color: Clr.bad }}>
              حذف القناة
            </Text>
          </Pressable>
        </View>
      ))}
      <Button label="حفظ" onPress={save} className="mt-2" />
      {patient.endoCanals?.[t] ? <Text className="text-xs text-muted mt-2">حفظ بلا قنوات يحذف قياسات هذا السن.</Text> : null}
    </Sheet>
  );
}
