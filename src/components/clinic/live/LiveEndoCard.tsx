import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { toISO } from "@/lib/common/dates";
import { CANAL_NAMES, setToothCanals, suggestCanalsText } from "@/lib/dental/endoCanals";
import { ENDO_MATERIALS, canalsChanged, cleanTooth, withEndoExtra } from "@/lib/visit/liveEndo";
import { PATIENT_TYPES } from "@/lib/patients/patientType";
import { useClinic } from "@/store/clinic/useClinic";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import type { Appointment, EndoCanal, Patient } from "@/types";

const AUTOSAVE_MS = 700;

/**
 * بطاقة العصب: أطوال القنوات والمبرد لسنّ الموعد داخل الجلسة، تبدأ من آخر قياس محفوظ لهذا السنّ.
 * تحفظ تلقائيًا في ملف المريض (`endoCanals`) وفي إعدادات الموعد (`extra.endo.canals`) فتُقترح في الزيارة التالية.
 * لا تمحو قياسات محفوظة أبدًا (المحو من «قياسات الأقنية» في ملف المريض).
 */
export function LiveEndoCard({ appt, patient }: { appt: Appointment; patient: Patient }) {
  const chair = useUiPrefs((s) => s.chairMode);
  const updatePatient = useClinic((s) => s.updatePatient);
  const updateAppt = useClinic((s) => s.updateAppointment);
  const hex = PATIENT_TYPES.endo.hex;
  const teeth = appt.teeth ?? [];
  const [tooth, setTooth] = useState(teeth[0] ?? "");
  const [rows, setRows] = useState<EndoCanal[]>([]);
  const t = tooth.trim();
  const rec = patient.endoCanals?.[t];

  // تحميل آخر قياس محفوظ عند فتح الجلسة أو تبديل السنّ (لا عند كل حفظ، كي لا يُستبدل ما يُكتب الآن)
  useEffect(() => {
    setRows((patient.endoCanals?.[t]?.canals ?? []).map((c) => ({ ...c })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, appt.id]);

  const save = () => {
    const map = setToothCanals(patient.endoCanals, t, rows, toISO(new Date()));
    updatePatient(patient.id, { endoCanals: map });
    const text = suggestCanalsText(map, teeth.length ? teeth : [t]);
    if (text && text !== appt.extra?.endo?.canals) updateAppt(appt.id, { extra: withEndoExtra(appt.extra, { canals: text }) });
  };
  const pending = useRef<(() => void) | null>(null);
  useEffect(() => {
    pending.current = null;
    if (!t || !canalsChanged(rows, rec?.canals)) return;
    pending.current = save;
    const id = setTimeout(() => {
      pending.current = null;
      save();
    }, AUTOSAVE_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, rec, t]);
  // إغلاق الورقة قبل مضيّ مهلة الحفظ: احفظ ما كُتب
  useEffect(() => () => pending.current?.(), []);

  const patch = (i: number, p: Partial<EndoCanal>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const material = appt.extra?.endo?.material;

  return (
    <View>
      <Text w="semi" className="text-sm mb-1">قنوات العصب</Text>
      {teeth.length > 1 ? (
        <View className="flex-row flex-wrap gap-2 mb-2">
          {teeth.map((x) => (
            <Chip key={x} label={`سن ${x}`} color={hex} selected={t === x} onPress={() => setTooth(x)} />
          ))}
        </View>
      ) : null}
      {teeth.length === 0 ? <Field label="رقم السن (FDI)" value={tooth} onChangeText={(v) => setTooth(cleanTooth(v))} keyboardType="number-pad" placeholder="مثال: 36" maxLength={2} /> : null}
      {rec ? <Text className="text-xs text-muted mb-1">آخر قياس محفوظ للسن {t}: {rec.on}</Text> : null}
      <View className="flex-row flex-wrap gap-2 mb-2">
        {CANAL_NAMES.map((n) => (
          <Chip key={n} label={`+ ${n}`} color={hex} onPress={() => setRows((r) => [...r, { name: n }])} />
        ))}
        <Chip label="+ أخرى" color={hex} onPress={() => setRows((r) => [...r, { name: "" }])} />
      </View>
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
          <Pressable onPress={() => setRows((r) => r.filter((_, j) => j !== i))} accessibilityRole="button" accessibilityLabel="إزالة القناة من هذه القائمة" className="self-start px-2 py-1">
            <Text className="text-xs" style={{ color: Clr.bad }}>إزالة</Text>
          </Pressable>
        </View>
      ))}
      <Text w="semi" className="text-sm mb-1 mt-1">المادة المستعملة</Text>
      <View className="flex-row flex-wrap gap-2">
        {ENDO_MATERIALS.map((m) => (
          <Chip key={m} label={m} color={hex} selected={material === m} onPress={() => updateAppt(appt.id, { extra: withEndoExtra(appt.extra, { material: material === m ? null : m }) })} />
        ))}
      </View>
      {chair ? null : <Text className="text-xs text-muted mt-1">تُحفظ تلقائيًا في ملف المريض وتُقترح في موعد العصب التالي لنفس السن.</Text>}
    </View>
  );
}
