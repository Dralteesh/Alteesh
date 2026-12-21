import { View } from "react-native";
import { useClinicBento } from "@/hooks/useBento";
import { BSectionTitle, BSub } from "@/components/bento/kit";
import { Section } from "@/components/ui/Section";
import { MoneyField } from "@/components/MoneyField";
import { Text } from "@/components/ui/Text";
import type { MoneyInput } from "@/components/MoneyField";

export function AdvanceSection({ advance }: { advance: MoneyInput }) {
  const bento = useClinicBento();
  if (bento) {
    return (
      <View style={{ marginTop: 12, gap: 6 }}>
        <BSectionTitle title="دفعة مقدّمة (اختياري)" />
        <BSub numberOfLines={3}>تُسجَّل في حساب المريض وتُربط بخطة العلاج أعلاه.</BSub>
        <MoneyField label="المبلغ" m={advance} />
      </View>
    );
  }
  return (
    <Section title="دفعة مقدّمة (اختياري)" badge={advance.value > 0 ? "مُدخلة" : "بلا دفعة"} defaultOpen={advance.value > 0}>
      <Text className="text-xs text-muted mb-2">تُسجَّل في حساب المريض وتُربط بخطة العلاج أعلاه.</Text>
      <MoneyField label="المبلغ" m={advance} />
    </Section>
  );
}
