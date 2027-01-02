import { useState } from "react";
import { View } from "react-native";
import { ProcedureGlyph } from "@/components/clinic/tools/ProcedureIcon";
import { ProcedureImageSheet } from "@/components/clinic/tools/ProcedureImageSheet";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import type { ProcedureDef } from "@/types";

/**
 * شبكة صور الإجراءات (منقولة من واجهة Planner): اضغط صورة لاختيار الإجراء، واضغط مطوّلًا لتعديل صورته.
 * تستبدل صفّ الأزرار النصية في نموذج الموعد؛ الاختيار يمرّ عبر `onPick` نفسه كما كان.
 */
export function ProcedureGrid({ selected, onPick, accent = Clr.accent, limit }: { selected: string; onPick: (p: ProcedureDef) => void; accent?: string; /** أول كم إجراء يظهر (والمختار دائمًا)؛ بلا حد يظهر الكل */ limit?: number }) {
  const all = useProcedures();
  const top = limit ? all.slice(0, limit) : all;
  const picked = all.find((p) => p.name === selected);
  // المختار من خارج الأوائل يأخذ الخانة الأخيرة حتى لا يختفي
  const procedures = limit && picked && !top.includes(picked) ? [...top.slice(0, -1), picked] : top;
  const [imgFor, setImgFor] = useState<ProcedureDef | null>(null);
  return (
    <View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {procedures.map((p) => {
          const on = selected === p.name;
          return (
            <Pressable
              key={p.id}
              onPress={() => onPick(p)}
              onLongPress={() => setImgFor(p)}
              delayLongPress={350}
              accessibilityLabel={p.name}
              accessibilityState={{ selected: on }}
              style={{
                width: "31%",
                flexGrow: 1,
                minHeight: 76,
                borderRadius: 16,
                borderWidth: 2,
                borderColor: on ? accent : Clr.line,
                backgroundColor: on ? Clr.bgSoft : Clr.surface,
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                paddingVertical: 8,
              }}
            >
              <ProcedureGlyph icon={p.icon} size={40} color={accent} />
              <Text w={on ? "bold" : "semi"} numberOfLines={1} style={{ fontSize: 12, color: on ? accent : Clr.ink }}>
                {p.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ fontSize: 12, color: Clr.soft, textAlign: "center", marginTop: 6 }}>اضغط مطوّلًا على إجراء لتعديل صورته</Text>
      <ProcedureImageSheet proc={imgFor} onClose={() => setImgFor(null)} />
    </View>
  );
}
