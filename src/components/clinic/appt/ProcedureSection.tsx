import { BInput, BLabel } from "@/components/bento/kit";
import { B } from "@/design/bento";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Text } from "@/components/ui/Text";
import { ProcedureGrid } from "@/components/clinic/appt/ProcedureGrid";

export function ProcedureSection({ existing, procedure, setProcedure, setDuration }: { existing: boolean; procedure: string; setProcedure: (v: string) => void; setDuration: (m: number) => void }) {
  const router = useRouter();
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
