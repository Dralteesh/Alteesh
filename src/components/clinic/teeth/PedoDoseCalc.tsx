import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { PATIENT_TYPES } from "@/lib/patients/patientType";
import { PEDO_DOSE_REVIEWED, PEDO_DRUGS, type PedoDrug } from "@/lib/dental/pedoDoseData";
import { ageText, calcDose, doseLine, estimateAgeMonths, monthsFrom, parseNum, type DoseBasis } from "@/lib/dental/pedoDose";
import type { Patient, PrescriptionLine } from "@/types";

type Props = { patient: Patient; visible: boolean; onClose: () => void; onAdd: (line: PrescriptionLine) => void };

/**
 * حاسبة جرعة الأطفال بالوزن (د6): الوزن والعمر (يُحسب من سنة الميلاد ويمكن تصحيحه) والجرعة بالملغ/كغ
 * والحدود والتركيز كلها يدخلها الطبيب (أو تُختار من جدول الأدوية إن مُلئ)، والنتيجة تضاف سطرًا عاديًا قابلًا للتعديل.
 */
export function PedoDoseCalc({ patient, visible, onClose, onAdd }: Props) {
  const hex = PATIENT_TYPES.pedo.hex;
  const auto = useMemo(() => estimateAgeMonths(patient.birthYear), [patient.birthYear]);
  const [name, setName] = useState("");
  const [weight, setWeight] = useState("");
  const [ageY, setAgeY] = useState("");
  const [ageM, setAgeM] = useState("");
  const [mgKg, setMgKg] = useState("");
  const [basis, setBasis] = useState<DoseBasis>("dose");
  const [n, setN] = useState("3");
  const [maxS, setMaxS] = useState("");
  const [maxD, setMaxD] = useState("");
  const [conc, setConc] = useState("");
  const [minAge, setMinAge] = useState<number | undefined>(undefined);
  const [info, setInfo] = useState("");

  useEffect(() => {
    if (visible) {
      setName("");
      setMinAge(undefined);
      setInfo("");
    }
  }, [visible]);

  const manual = monthsFrom(parseNum(ageY), parseNum(ageM));
  const ageMonths = manual ?? auto;
  const pick = (d: PedoDrug) => {
    setName(d.name);
    setMgKg(String(d.mgPerKg));
    setBasis(d.basis);
    setN(String(d.dosesPerDay));
    setMaxS(d.maxSingleMg ? String(d.maxSingleMg) : "");
    setMaxD(d.maxDailyMg ? String(d.maxDailyMg) : "");
    setConc(d.mgPer5ml ? String(d.mgPer5ml) : "");
    setMinAge(d.minAgeMonths);
    setInfo([d.range, d.note].filter(Boolean).join(" • "));
  };
  const res = useMemo(
    () =>
      calcDose({
        weightKg: parseNum(weight) ?? 0,
        mgPerKg: parseNum(mgKg) ?? 0,
        basis,
        dosesPerDay: parseNum(n) ?? 0,
        maxSingleMg: parseNum(maxS),
        maxDailyMg: parseNum(maxD),
        mgPer5ml: parseNum(conc),
        ageMonths,
        minAgeMonths: minAge,
      }),
    [weight, mgKg, basis, n, maxS, maxD, conc, ageMonths, minAge],
  );
  const started = !!(weight || mgKg);

  return (
    <Sheet visible={visible} onClose={onClose} title="حاسبة جرعة الأطفال">
      <Text className="text-xs mb-2" style={{ color: Clr.warnInk }}>
        {PEDO_DOSE_REVIEWED ? "" : "جدول الأدوية لم يُراجَع طبيًا بعد. "}الجرعة بالملغ/كغ حسب الوزن وتُعدَّل قبل الإضافة، والقرار للطبيب.
      </Text>
      {PEDO_DRUGS.length ? (
        <View className="flex-row flex-wrap gap-2 mb-2">
          {PEDO_DRUGS.map((d) => (
            <Chip key={d.id} label={d.name} selected={name === d.name} color={hex} onPress={() => pick(d)} />
          ))}
        </View>
      ) : null}
      {info ? <Text className="text-xs text-muted mb-1">{info}</Text> : null}
      <Field label="اسم الدواء" value={name} onChangeText={setName} placeholder="اختر من الأعلى أو اكتب الاسم والتركيز" />
      <Field label="الوزن (كغ)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
      <Text className="text-xs text-muted mb-1">
        {ageMonths !== undefined ? `العمر: ${ageText(ageMonths)}${manual === undefined ? " (تقريبي من سنة الميلاد)" : ""}` : "العمر غير معروف: أدخله يدويًا."}
      </Text>
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Field label="العمر الفعلي: سنوات" value={ageY} onChangeText={setAgeY} keyboardType="number-pad" />
        </View>
        <View className="flex-1">
          <Field label="أشهر" value={ageM} onChangeText={setAgeM} keyboardType="number-pad" />
        </View>
      </View>
      <Field label="الجرعة (ملغ لكل كغ)" value={mgKg} onChangeText={setMgKg} keyboardType="decimal-pad" />
      <View className="flex-row gap-2 mb-2">
        <Chip label="للجرعة الواحدة" selected={basis === "dose"} color={hex} onPress={() => setBasis("dose")} />
        <Chip label="لكامل اليوم" selected={basis === "day"} color={hex} onPress={() => setBasis("day")} />
      </View>
      <Field label="عدد الجرعات في اليوم" value={n} onChangeText={setN} keyboardType="number-pad" />
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Field label="أعلى جرعة (ملغ)" value={maxS} onChangeText={setMaxS} keyboardType="decimal-pad" />
        </View>
        <View className="flex-1">
          <Field label="أعلى يوميًا (ملغ)" value={maxD} onChangeText={setMaxD} keyboardType="decimal-pad" />
        </View>
      </View>
      <Field label="تركيز الشراب (ملغ لكل 5 مل)" value={conc} onChangeText={setConc} keyboardType="decimal-pad" hint="اتركه فارغًا لغير الشراب" />

      {started ? (
        <View className="mt-2 mb-3" style={{ gap: 4 }}>
          {res.ok ? (
            <>
              <Text w="bold" style={{ fontSize: 16 }}>
                {doseLine(res)}
              </Text>
              <Text className="text-xs text-muted">المجموع اليومي {res.dailyMg} ملغ</Text>
            </>
          ) : null}
          {res.warnings.map((w, k) => (
            <Text key={k} className="text-sm" style={{ color: res.ok ? Clr.warnInk : Clr.bad }}>
              {w}
            </Text>
          ))}
        </View>
      ) : null}
      <Button
        label="أضف إلى الوصفة"
        icon="add"
        type="private"
        onPress={() => {
          if (!res.ok || !name.trim()) return;
          onAdd({ drug: name.trim(), dosage: doseLine(res) });
          onClose();
        }}
      />
      {res.ok && !name.trim() ? <Text className="text-xs text-muted mt-1">اكتب اسم الدواء لإضافته.</Text> : null}
    </Sheet>
  );
}
