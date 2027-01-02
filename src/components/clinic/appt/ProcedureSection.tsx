import { BInput, BLabel } from "@/components/bento/kit";
import { B } from "@/design/bento";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useState } from "react";
import { FoldRow } from "@/components/clinic/today/TodayHero";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import { Text } from "@/components/ui/Text";
import { ProcedureGrid } from "@/components/clinic/appt/ProcedureGrid";

export function ProcedureSection({ existing, procedure, setProcedure, setDuration }: { existing: boolean; procedure: string; setProcedure: (v: string) => void; setDuration: (m: number) => void }) {
  const router = useRouter();
  const procedures = useProcedures();
  // إجراء مكتوب يدويًا (ليس في الصور): يبقى حقل الكتابة ظاهرًا
  const [more, setMore] = useState(false);
  const all = more || !procedures.some((p) => p.name === procedure);
  return (
      <View style={{ marginTop: 12, gap: 8 }}>
        <View>
          <BLabel>الإجراء</BLabel>
          <ProcedureGrid
            selected={procedure}
            accent={B.accent}
            limit={all ? undefined : 6}
            onPick={(p) => {
              setProcedure(p.name);
              setDuration(p.minutes);
            }}
          />
        </View>
        <FoldRow label={all ? "إجراءات أقل" : "إجراءات أخرى أو كتابة يدوية"} open={all} onPress={() => setMore((v) => !v)} />
        {all ? (
        <>
        <BInput label="أو اكتب إجراءً آخر" value={procedure} onChangeText={(v) => { setMore(true); setProcedure(v); }} />
        <Pressable onPress={() => router.push("/clinic/procedures" as never)} hitSlop={8} style={{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center" }}>
          <Text w="semi" style={{ fontSize: 14, color: B.accent }}>
            تعديل الإجراءات ›
          </Text>
        </Pressable>
        </>
        ) : null}
      </View>
    );
}
