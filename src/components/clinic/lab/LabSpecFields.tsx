// حقلا «المادة» و«لون السن» في نموذج طلب المخبر (الشكلان)، باقتراحات سريعة والنص حر.
import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { LAB_MATERIALS, LAB_SHADES } from "@/lib/treatment/labFlow";

type Props = { material: string; shade: string; onMaterial: (v: string) => void; onShade: (v: string) => void };

export function LabSpecFields({ material, shade, onMaterial, onShade }: Props) {
  return (
    <>
      <Field label="مادة التاج (اختياري)" value={material} onChangeText={onMaterial} placeholder="زركون، E-max..." />
      <View className="flex-row flex-wrap gap-2 mb-3">
        {LAB_MATERIALS.map((m) => (
          <Chip key={m} label={m} selected={material.trim() === m} onPress={() => onMaterial(material.trim() === m ? "" : m)} />
        ))}
      </View>
      <Field label="لون السن (اختياري)" value={shade} onChangeText={onShade} placeholder="A2، B1..." autoCapitalize="characters" />
      <View className="flex-row flex-wrap gap-2 mb-3">
        {LAB_SHADES.map((c) => (
          <Chip key={c} label={c} selected={shade.trim() === c} onPress={() => onShade(shade.trim() === c ? "" : c)} />
        ))}
      </View>
    </>
  );
}
