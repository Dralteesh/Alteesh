import { useClinicBento } from "@/hooks/useBento";
import { BChip, BChipRow, BInput, BLabel } from "@/components/bento/kit";
import { B } from "@/design/bento";
import { Pressable } from "@/components/ui/Press";
import { TYPE_META } from "@/constants/shiftTypes";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Chip } from "@/components/ui/Chip";
import { Section } from "@/components/ui/Section";
import { Field, FieldRow } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { useProcedures } from "@/hooks/useProcedures";

export function ProcedureSection({ existing, procedure, setProcedure, setDuration }: { existing: boolean; procedure: string; setProcedure: (v: string) => void; setDuration: (m: number) => void }) {
  const router = useRouter();
  const procedures = useProcedures();
  const bento = useClinicBento();
  if (bento) {
    return (
      <View style={{ marginTop: 12, gap: 8 }}>
        <View>
          <BLabel>الإجراء</BLabel>
          <BChipRow>
            {procedures.map((p) => (
              <BChip
                key={p.name}
                label={p.name}
                selected={procedure === p.name}
                onPress={() => {
                  setProcedure(p.name);
                  setDuration(p.minutes);
                }}
              />
            ))}
          </BChipRow>
        </View>
        <BInput label="أو اكتب إجراءً آخر" value={procedure} onChangeText={setProcedure} />
        <Pressable onPress={() => router.push("/clinic/procedures" as never)} hitSlop={8} style={{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center" }}>
          <Text w="semi" style={{ fontSize: 13, color: B.accent }}>
            تعديل الإجراءات ›
          </Text>
        </Pressable>
      </View>
    );
  }
  return (
    <Section title="نوع الإجراء" badge={procedure.trim() || "لم يُحدَّد"} defaultOpen={!existing || !procedure.trim()}>
      <FieldRow label="الإجراء">
        <View className="flex-row flex-wrap gap-2">
          {procedures.map((p) => (
            <Chip
              key={p.name}
              label={p.name}
              selected={procedure === p.name}
              color={TYPE_META.private.hex}
              onPress={() => {
                setProcedure(p.name);
                setDuration(p.minutes);
              }}
            />
          ))}
        </View>
      </FieldRow>
      <Field label="أو اكتب إجراءً آخر" value={procedure} onChangeText={setProcedure} />
      <Pressable onPress={() => router.push("/clinic/procedures" as never)} className="self-start mb-2" hitSlop={8}>
        <Text w="semi" className="text-xs" style={{ color: TYPE_META.private.hex }}>
          تعديل الإجراءات ›
        </Text>
      </Pressable>
    </Section>
  );
}
