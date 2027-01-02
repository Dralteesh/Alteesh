import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { uid } from "@/lib/common/id";
import { sanitizePlanTemplates, templateFromPlan } from "@/lib/treatment/planTemplates";
import { actWithUndo } from "@/lib/common/undoDelete";
import { useSettings } from "@/store/settings/useSettings";
import type { TreatmentPlan } from "@/types";
import { notify } from "./notify";

/** المرحلة 3: يحفظ خطة قالبًا شخصيًا (إجراءات وأسنان وتكاليف، بلا خصم ولا إنجاز). يُدار من «قوالب الجلسات والوصفات» */
export function SaveTemplateSheet({ plan, onClose }: { plan: TreatmentPlan | null; onClose: () => void }) {
  const raw = useSettings((s) => s.planTemplates);
  const update = useSettings((s) => s.update);
  const tpls = useMemo(() => sanitizePlanTemplates(raw), [raw]);
  const [name, setName] = useState("");
  useEffect(() => {
    if (plan) setName(plan.title);
  }, [plan?.id]);

  const save = () => {
    if (!plan) return;
    const t = templateFromPlan(uid(), name, plan, tpls);
    if (!t) return notify("لا بنود صالحة في الخطة لتُحفظ قالبًا");
    actWithUndo(
      `حُفظ القالب «${t.name}»`,
      () => update({ planTemplates: [...tpls, t] }),
      () => update({ planTemplates: sanitizePlanTemplates(useSettings.getState().planTemplates).filter((x) => x.id !== t.id) }),
    );
    onClose();
  };

  return (
    <Sheet visible={!!plan} onClose={onClose} title="حفظ الخطة كقالب">
      <Text className="text-xs text-muted leading-5 mb-2">يُحفظ لك وحدك: الإجراءات والأسنان والتكاليف. الخصومات والمدفوعات وحالة الإنجاز لا تدخل القالب.</Text>
      <Field label="اسم القالب" value={name} onChangeText={setName} />
      <Button label="حفظ القالب" icon="bookmark-outline" type="private" onPress={save} />
    </Sheet>
  );
}
