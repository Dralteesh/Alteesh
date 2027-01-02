import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/Press";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import { ARCH_SCOPES, archItems, archLabel, itemsFromTemplate, sanitizePlanTemplates, templateSummary, type ArchScope } from "@/lib/treatment/planTemplates";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";
import { toast } from "@/store/ui/useToast";
import type { Patient } from "@/types";
import { notify } from "./notify";

/**
 * المرحلة 3: تطبيق قالب على مريض ← تُنشأ «خطة جديدة» دائمًا (لا تُلصق في خطة قائمة فتختلط البنود).
 *  - «قوالبي»: القوالب المحفوظة من الخطط.
 *  - «جاهزة»: الفم كاملاً/العلوي/السفلي + إجراء ← بند لكل سنّ (المفقود يُتخطّى، رحى العقل اختيارية).
 */
export function ApplyTemplateSheet({ visible, patient, onClose }: { visible: boolean; patient: Patient; onClose: () => void }) {
  const green = TYPE_META.private.hex;
  const procedures = useProcedures();
  const raw = useSettings((s) => s.planTemplates);
  const tpls = useMemo(() => sanitizePlanTemplates(raw), [raw]);
  const priceList = useExtras((s) => s.priceList);
  const usdRate = useSettings((s) => s.usdRate);
  const addPlan = useClinic((s) => s.addPlan);
  const [scope, setScope] = useState<ArchScope>("full");
  const [proc, setProc] = useState("");
  const [wisdom, setWisdom] = useState(false);
  useEffect(() => {
    if (visible) {
      setScope("full");
      setProc("");
      setWisdom(false);
    }
  }, [visible]);

  const preview = useMemo(() => archItems(scope, proc, patient, priceList, usdRate, { wisdom }), [scope, proc, patient, priceList, usdRate, wisdom]);
  const mixed = patient.dentition === "mixed";

  const applySaved = (id: string) => {
    const t = tpls.find((x) => x.id === id);
    if (!t) return;
    const items = itemsFromTemplate(t, priceList, usdRate);
    addPlan(patient.id, t.name, items);
    toast(`أُنشئت خطة «${t.name}» (${items.length} بند)`, "success");
    onClose();
  };

  const applyArch = () => {
    if (mixed) return notify("الأسنان مختلطة: حدّد الأسنان يدويًا من «إضافة بند»");
    if (!proc.trim()) return notify("اختر الإجراء أولًا");
    if (!preview || preview.items.length === 0) return notify("لا أسنان لتُضاف في هذا النطاق");
    addPlan(patient.id, `${proc.trim()} — ${archLabel(scope)}`, preview.items);
    toast(`أُنشئت خطة بـ${preview.items.length} بند${preview.skipped.length ? ` (تخطّينا ${preview.skipped.length} سنًّا مفقودًا)` : ""}`, "success");
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="خطة من قالب">
      <Text w="semi" className="mb-1">قوالبي</Text>
      {tpls.length === 0 ? (
        <Text className="text-xs text-muted leading-5 mb-3">لا قوالب بعد. افتح «المزيد» في أي خطة ← «حفظ كقالب».</Text>
      ) : (
        <View className="mb-3">
          {tpls.map((t) => (
            <Pressable key={t.id} onPress={() => applySaved(t.id)} accessibilityRole="button" className="py-3 border-b border-line">
              <Text w="semi">{t.name}</Text>
              <Text className="text-xs text-muted">{templateSummary(t)}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Text w="semi" className="mb-1">قوالب جاهزة بالنطاق</Text>
      <FieldRow label="النطاق">
        <View className="flex-row flex-wrap gap-2">
          {ARCH_SCOPES.map((s) => (
            <Chip key={s.id} label={s.label} selected={scope === s.id} color={green} onPress={() => setScope(s.id)} />
          ))}
        </View>
      </FieldRow>
      <FieldRow label="إجراء شائع">
        <View className="flex-row flex-wrap gap-2">
          {procedures.slice(0, 10).map((p) => (
            <Chip key={p.name} label={p.name} selected={proc === p.name} color={green} onPress={() => setProc(p.name)} />
          ))}
        </View>
      </FieldRow>
      <Field label="الإجراء" value={proc} onChangeText={setProc} />
      <View className="flex-row mb-2">
        <Chip label="تضمين رحى العقل" selected={wisdom} color={green} onPress={() => setWisdom((w) => !w)} />
      </View>
      <Text className="text-xs text-muted leading-5 mb-2">
        {mixed
          ? "الأسنان مختلطة: لا يمكن تحديد النطاق تلقائيًا."
          : preview
            ? `${preview.items.length} سنًّا${preview.skipped.length ? ` • يُتخطّى المفقود: ${preview.skipped.join("، ")}` : ""}${preview.items[0]?.cost ? "" : " • لا سعر لهذا الإجراء في قائمة الأسعار (التكلفة 0، تُعدَّل من البند)"}`
            : "اختر الإجراء لمعاينة الأسنان"}
      </Text>
      <Button label="إنشاء الخطة" icon="checkmark" type="private" onPress={applyArch} />
    </Sheet>
  );
}
