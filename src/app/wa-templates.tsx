import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import {
  WA_MAX_LEN,
  WA_SAMPLE,
  WA_TEMPLATES,
  WA_TEMPLATE_IDS,
  WA_VARS,
  renderWa,
  templateText,
  unknownVars,
  type WaTemplateId,
} from "@/lib/messaging/waTemplates";
import { useSettings } from "@/store/settings/useSettings";
import { toast } from "@/store/ui/useToast";

function TemplateCard({ id }: { id: WaTemplateId }) {
  const def = WA_TEMPLATES[id];
  const saved = useSettings((s) => s.waTemplates);
  const update = useSettings((s) => s.update);
  const [text, setText] = useState(templateText(id, saved));
  const isDefault = text === def.text;
  const dirty = text !== templateText(id, saved);
  const bad = unknownVars(text);

  const save = () => {
    if (bad.length) return toast(`متغيّر غير معروف: {${bad[0]}}`, "warn");
    const next = { ...saved };
    if (!text.trim() || text === def.text) delete next[id];
    else next[id] = text.slice(0, WA_MAX_LEN);
    update({ waTemplates: next });
    toast("حُفظ القالب.", "success");
  };
  const reset = () => {
    setText(def.text);
    const next = { ...saved };
    delete next[id];
    update({ waTemplates: next });
  };

  return (
    <Card className="mb-3">
      <Text w="semi">{def.label}</Text>
      <Text className="text-xs text-muted mb-2">{def.hint}{isDefault ? "" : " • معدَّل"}</Text>
      <Field label="نص الرسالة" value={text} onChangeText={setText} multiline />
      <Text className="text-xs text-muted mb-1">المتغيّرات المتاحة: {def.vars.map((v) => `{${v}}`).join("  ")}</Text>
      {bad.length ? <Text className="text-xs mb-1" style={{ color: "#B91C1C" }}>متغيّر غير معروف: {bad.map((b) => `{${b}}`).join(" ")}</Text> : null}
      <Text className="text-xs text-muted mb-1">معاينة:</Text>
      <Text className="text-sm mb-3">{renderWa(id, { [id]: text }, WA_SAMPLE)}</Text>
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button label="حفظ" small disabled={!dirty} onPress={save} />
        </View>
        <View className="flex-1">
          <Button label="الافتراضي" variant="outline" small disabled={isDefault && !saved[id]} onPress={reset} />
        </View>
      </View>
    </Card>
  );
}

/** تعديل نصوص رسائل واتساب للمرضى (شخصية لكل مستخدم وتتبعه عبر المزامنة) */
export default function WaTemplatesScreen() {
  return (
    <Screen title="قوالب رسائل واتساب" subtitle="عدّل نص كل رسالة تُرسَل للمريض بنقرة" back>
      <Card className="mb-3">
        <Text className="text-sm">
          اكتب المتغيّرات بين أقواس مثل {"{الاسم}"}. ما بين [ ] مقطع اختياري يُحذف كله إن كان متغيّر بداخله فارغًا، مثل [ لدى {"{العيادة}"}] إن لم يُسجَّل اسم العيادة.
        </Text>
        <Text className="text-xs text-muted mt-2">المتغيّرات كلها: {WA_VARS.map((v) => `{${v}}`).join("  ")}</Text>
      </Card>
      {WA_TEMPLATE_IDS.map((id) => (
        <TemplateCard key={id} id={id} />
      ))}
    </Screen>
  );
}
