import { useClinicBento } from "@/hooks/useBento";
import { BInput, BLabel } from "@/components/bento/kit";
import { B } from "@/design/bento";
import { Pressable } from "@/components/ui/Press";
import { TYPE_META } from "@/constants/shiftTypes";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Section } from "@/components/ui/Section";
import { Field, FieldRow } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { ProcedureGrid } from "@/components/clinic/appt/ProcedureGrid";

export function ProcedureSection({ existing, procedure, setProcedure, setDuration }: { existing: boolean; procedure: string; setProcedure: (v: string) => void; setDuration: (m: number) => void }) {
  const router = useRouter();
  const bento = useClinicBento();
  if (bento) {
    return (
      <View style={{ marginTop: 12, gap: 8 }}>
        <View>
          <BLabel>الإجراء</BLabel>
          <ProcedureGrid
            selected={procedure}
            accent={B.accent}
            onPick={(p) => {
              setProcedure(p.name);
              setDuration(p.minutes);
            }}
          />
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
        <ProcedureGrid
          selected={procedure}
          accent={TYPE_META.private.hex}
          onPick={(p) => {
            setProcedure(p.name);
            setDuration(p.minutes);
          }}
        />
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
