import { View } from "react-native";
import { BSectionTitle, BSub } from "@/components/bento/kit";
import { MoneyField } from "@/components/ui/MoneyField";
import type { MoneyInput } from "@/components/ui/MoneyField";

export function AdvanceSection({ advance }: { advance: MoneyInput }) {
  return (
      <View style={{ marginTop: 12, gap: 6 }}>
        <BSectionTitle title="دفعة مقدّمة (اختياري)" />
        <BSub numberOfLines={3}>تُسجَّل في حساب المريض وتُربط بخطة العلاج أعلاه.</BSub>
        <MoneyField label="المبلغ" m={advance} />
      </View>
    );
}
