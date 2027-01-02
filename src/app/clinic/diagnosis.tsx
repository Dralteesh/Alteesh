import { usePlansOn } from "@/hooks/clinic/usePlansOn";
import { useState } from "react";
import { Alert, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Odontogram } from "@/components/clinic/teeth/Odontogram";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { Field, FieldRow } from "@/components/ui/Field";
import { Pressable } from "@/components/ui/Press";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { Clr } from "@/design/ui";
import { withAccess } from "@/hooks/clinic/useRole";
import { useTheme } from "@/hooks/ui/useTheme";
import { openItems } from "@/lib/treatment/clinicLink";
import { todayISO } from "@/lib/common/dates";
import { diagnosisList, makeRecord, planItemsFor, recordLabel, sortRecords } from "@/lib/treatment/diagnosis";
import { uid } from "@/lib/common/id";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";
import { toast } from "@/store/ui/useToast";
import type { DiagnosisRecord } from "@/types";

/** سجل التشخيصات لمريض: نتائج لكل سن (تحديد عدة أسنان دفعة واحدة) أو عامة للفم، ثم توليد بنود خطة منها */
function DiagnosisScreen() {
  useTheme();
  const router = useRouter();
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const plans = useClinic((s) => s.plans);
  const plansOn = usePlansOn();
  const updatePatient = useClinic((s) => s.updatePatient);
  const addPlanItems = useClinic((s) => s.addPlanItems);
  const priceList = useExtras((s) => s.priceList);
  const usdRate = useSettings((s) => s.usdRate);
  const catalog = diagnosisList(useSettings((s) => s.diagnosisCatalog));
  const [defId, setDefId] = useState<string>();
  const [picked, setPicked] = useState<string[]>([]);
  const [option, setOption] = useState<string>();
  const [note, setNote] = useState("");
  const [moreFor, setMoreFor] = useState<string | null>(null);
  const hex = TYPE_META.private.hex;
  const def = catalog.find((d) => d.id === defId);

  if (!patient) return <Screen title="سجل التشخيصات" back><Text className="text-muted">المريض غير موجود</Text></Screen>;
  const records = sortRecords(patient.diagnoses ?? []);
  const setRecords = (next: DiagnosisRecord[]) => updatePatient(patient.id, { diagnoses: next.length ? next : undefined });

  const choose = (id: string) => {
    setDefId(id === defId ? undefined : id);
    setOption(undefined);
  };
  const toggleTooth = (t: string) => setPicked((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  const save = () => {
    if (!def) return toast("اختر التشخيص", "warn");
    const r = makeRecord(def, { teeth: picked, option, note, date: todayISO(), id: uid() });
    if ("error" in r) return toast(r.error, "warn");
    setRecords([...(patient.diagnoses ?? []), r.record]);
    setPicked([]);
    setOption(undefined);
    setNote("");
    toast("حُفظ التشخيص");
  };

  const generate = (r: DiagnosisRecord) => {
    const g = planItemsFor(r, catalog.find((d) => d.id === r.defId), priceList, usdRate, openItems(plans, patient.id));
    if (g.reason === "no-procedure") return toast("لا يوجد إجراء مقترح لهذا التشخيص، حدّده من كتالوج التشخيصات", "warn");
    if (g.reason === "not-plan") return toast("هذا الإجراء لا يُضاف إلى الخطة (كشف أو تنظيف)", "warn");
    if (g.items.length) addPlanItems(patient.id, g.items);
    setRecords((patient.diagnoses ?? []).map((x) => (x.id === r.id ? { ...x, planned: true } : x)));
    toast(g.items.length ? `أُضيف ${g.items.length} بند إلى الخطة${g.skipped ? ` (${g.skipped} موجود مسبقًا)` : ""}` : "كل البنود موجودة مسبقًا في الخطة");
  };

  const remove = (r: DiagnosisRecord) =>
    Alert.alert("حذف التشخيص", `«${recordLabel(r)}» يُحذف من السجل، وبنود الخطة التي وُلّدت منه تبقى كما هي.`, [
      { text: "إلغاء", style: "cancel" },
      { text: "حذف", style: "destructive", onPress: () => setRecords((patient.diagnoses ?? []).filter((x) => x.id !== r.id)) },
    ]);

  return (
    <Screen title="سجل التشخيصات" subtitle={patient.name} back>
      <Card accent="private">
        <Text w="bold" className="mb-2">تشخيص جديد</Text>
        <View className="flex-row flex-wrap gap-2 mb-3">
          {catalog.map((d) => (
            <Chip key={d.id} label={d.scope === "general" ? `${d.name} (عام)` : d.name} selected={defId === d.id} color={hex} onPress={() => choose(d.id)} />
          ))}
        </View>
        {catalog.length === 0 ? <Text className="text-xs text-muted mb-3">الكتالوج فارغ. أضف تشخيصًا أو استعد الافتراضي من «كتالوج التشخيصات».</Text> : null}
        {def?.options?.length ? (
          <FieldRow label="الدرجة / النوع">
            <View className="flex-row flex-wrap gap-2">
              {def.options.map((o) => (
                <Chip key={o} label={o} selected={option === o} color={hex} onPress={() => setOption(option === o ? undefined : o)} />
              ))}
            </View>
          </FieldRow>
        ) : null}
        {def?.scope !== "general" ? (
          <>
            <Text className="text-xs text-muted mb-1">{picked.length ? `الأسنان المحددة: ${picked.join("، ")}` : "اضغط الأسنان لتحديدها (يمكن أكثر من سن)"}</Text>
            <Odontogram teeth={patient.teeth} onSelect={toggleTooth} highlight={picked} birthYear={patient.birthYear} dentition={patient.dentition} marks={patient.toothMarks} bridges={patient.bridges} />
          </>
        ) : null}
        <CollapsibleSection title="ملاحظة" summary={note || "اختياري"}>
          <Field label="ملاحظة" value={note} onChangeText={setNote} placeholder="اختياري" multiline />
        </CollapsibleSection>
        <View className="h-3" />
        <Button label="حفظ التشخيص" icon="checkmark" type="private" onPress={save} />
      </Card>

      <Text w="bold" className="mt-4 mb-2">السجل ({records.length})</Text>
      {records.length === 0 ? <Text className="text-muted text-sm">لا تشخيصات مسجّلة بعد.</Text> : null}
      {records.map((r) => (
        <Card key={r.id} className="mb-3">
          <View className="flex-row items-center">
            <View className="flex-1">
              <Text w="bold" style={{ fontSize: 16, lineHeight: 24 }}>{recordLabel(r)}</Text>
              <Text className="text-xs text-muted">{r.date}</Text>
            </View>
            <Pressable onPress={() => setMoreFor(moreFor === r.id ? null : r.id)} accessibilityRole="button" accessibilityLabel="المزيد لهذا التشخيص" accessibilityState={{ expanded: moreFor === r.id }} style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name={moreFor === r.id ? "chevron-up" : "ellipsis-horizontal"} size={20} color={Clr.soft} />
            </Pressable>
          </View>
          {r.note ? <Text className="text-sm mt-1">{r.note}</Text> : null}
          <View className="mt-2 self-start">
            {r.planned ? (
              <Text className="text-xs" style={{ color: Clr.good }}>✓ في الخطة</Text>
            ) : plansOn ? (
              <Button small variant="soft" type="private" label="إنشاء بنود خطة" icon="clipboard-outline" onPress={() => generate(r)} />
            ) : null}
          </View>
          {moreFor === r.id ? (
            <View className="mt-2 self-start">
              <Button small variant="outline" label="حذف التشخيص" icon="trash-outline" onPress={() => remove(r)} />
            </View>
          ) : null}
        </Card>
      ))}

      <CollapsibleSection title="المزيد" summary="كتالوج التشخيصات" defaultOpen={catalog.length === 0}>
        <View className="mt-2 self-start">
          <Button small variant="soft" label="كتالوج التشخيصات" icon="options-outline" onPress={() => router.push("/clinic/diagnosis-catalog" as never)} />
        </View>
      </CollapsibleSection>
    </Screen>
  );
}

export default withAccess(DiagnosisScreen, "clinic_patients", true);
