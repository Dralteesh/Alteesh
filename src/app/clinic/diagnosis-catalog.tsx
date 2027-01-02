import { useState } from "react";
import { Alert, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Pressable } from "@/components/ui/Press";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { Clr } from "@/design/ui";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import { withAccess } from "@/hooks/clinic/useRole";
import { useTheme } from "@/hooks/ui/useTheme";
import { diagnosisList, parseOptions } from "@/lib/treatment/diagnosis";
import { uid } from "@/lib/common/id";
import { useSettings } from "@/store/settings/useSettings";
import { toast } from "@/store/ui/useToast";
import type { DiagnosisDef } from "@/types";

type Form = { id: string; isNew: boolean; name: string; scope: DiagnosisDef["scope"]; options: string; procedure?: string };

/** تعديل كتالوج التشخيصات: الاسم، سنّ أو عامّ، الخيارات الفرعية، والإجراء المقترح لبند الخطة */
function DiagnosisCatalogScreen() {
  useTheme();
  const update = useSettings((s) => s.update);
  const list = diagnosisList(useSettings((s) => s.diagnosisCatalog));
  const procs = useProcedures();
  const [form, setForm] = useState<Form | null>(null);
  const hex = TYPE_META.private.hex;
  const save = (next: DiagnosisDef[]) => update({ diagnosisCatalog: next });

  const openEdit = (d: DiagnosisDef) => setForm({ id: d.id, isNew: false, name: d.name, scope: d.scope, options: (d.options ?? []).join("، "), procedure: d.procedure });
  const openNew = () => setForm({ id: uid(), isNew: true, name: "", scope: "tooth", options: "" });

  const submit = () => {
    if (!form) return;
    const name = form.name.trim();
    if (!name) return toast("اكتب اسم التشخيص", "warn");
    if (list.some((d) => d.id !== form.id && d.name.trim() === name)) return toast("هذا الاسم موجود", "warn");
    const options = parseOptions(form.options);
    const def: DiagnosisDef = { id: form.id, name, scope: form.scope, ...(options.length ? { options } : {}), ...(form.procedure ? { procedure: form.procedure } : {}) };
    save(form.isNew ? [...list, def] : list.map((d) => (d.id === form.id ? def : d)));
    setForm(null);
  };

  const remove = (d: DiagnosisDef) =>
    Alert.alert("حذف التشخيص", `«${d.name}» يُحذف من الكتالوج، وتبقى التشخيصات المسجّلة سابقًا بمرضاها كما هي.`, [
      { text: "إلغاء", style: "cancel" },
      { text: "حذف", style: "destructive", onPress: () => save(list.filter((x) => x.id !== d.id)) },
    ]);

  const restore = () =>
    Alert.alert("استعادة الافتراضي", "تعود القائمة للتشخيصات الافتراضية وتُفقد تعديلاتك.", [
      { text: "إلغاء", style: "cancel" },
      { text: "استعادة", onPress: () => update({ diagnosisCatalog: null }) },
    ]);

  return (
    <Screen title="كتالوج التشخيصات" subtitle="نتائج الفحص التي تظهر عند تسجيل تشخيص" back>
      {form ? (
        <Card accent="private" className="mb-4">
          <Field label="اسم التشخيص" value={form.name} onChangeText={(name) => setForm({ ...form, name })} placeholder="مثال: تسوس" />
          <FieldRow label="النوع">
            <View className="flex-row gap-2">
              <Chip label="لسنّ أو أكثر" selected={form.scope === "tooth"} color={hex} onPress={() => setForm({ ...form, scope: "tooth" })} />
              <Chip label="عام للفم" selected={form.scope === "general"} color={hex} onPress={() => setForm({ ...form, scope: "general" })} />
            </View>
          </FieldRow>
          <Field label="خيارات فرعية (افصل بفاصلة)" value={form.options} onChangeText={(options) => setForm({ ...form, options })} placeholder="سطحي، متوسط، عميق" />
          <FieldRow label="الإجراء المقترح لبند الخطة">
            <View className="flex-row flex-wrap gap-2">
              {procs.map((p) => (
                <Chip key={p.id} label={p.name} selected={form.procedure === p.name} color={hex} onPress={() => setForm({ ...form, procedure: form.procedure === p.name ? undefined : p.name })} />
              ))}
            </View>
          </FieldRow>
          <View className="flex-row gap-2 mt-2">
            <Button label="حفظ" icon="checkmark" type="private" onPress={submit} />
            <Button label="إلغاء" variant="soft" onPress={() => setForm(null)} />
          </View>
        </Card>
      ) : (
        <View className="flex-row gap-2 mb-3">
          <Button label="تشخيص جديد" icon="add" type="private" onPress={openNew} />
          <Button label="استعادة الافتراضي" variant="soft" icon="refresh-outline" onPress={restore} />
        </View>
      )}
      {list.length === 0 ? <Text className="text-sm text-muted mb-3">القائمة فارغة. أضف تشخيصًا أو اضغط «استعادة الافتراضي».</Text> : null}
      {list.map((d) => (
        <Card key={d.id} className="mb-2">
          <View className="flex-row items-center">
            <Pressable onPress={() => openEdit(d)} className="flex-1">
              <Text w="semi">{d.name}</Text>
              <Text className="text-xs text-muted">
                {d.scope === "general" ? "عام للفم" : "لسنّ"}
                {d.options?.length ? ` • ${d.options.join("، ")}` : ""}
                {d.procedure ? ` • ${d.procedure}` : ""}
              </Text>
            </Pressable>
            <Pressable onPress={() => remove(d)} hitSlop={10} accessibilityLabel="حذف">
              <Ionicons name="trash-outline" size={18} color={Clr.bad} />
            </Pressable>
          </View>
        </Card>
      ))}
    </Screen>
  );
}

export default withAccess(DiagnosisCatalogScreen, "clinic_patients", true);
