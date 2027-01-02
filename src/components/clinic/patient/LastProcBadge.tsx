import { View } from "react-native";
import { ProcedureGlyph } from "@/components/clinic/tools/ProcedureIcon";
import { Clr } from "@/design/ui";
import type { ProcedureIcon } from "@/types";

/** شارة صغيرة (آخر إجراء للمريض) تُوضع على زاوية دائرة المريض. الأب يحدّد موضعها بالنسبي. */
export function LastProcBadge({ icon, size = 20, ring }: { icon: ProcedureIcon; size?: number; ring?: string }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        bottom: -3,
        end: -3,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: Clr.surface,
        borderWidth: ring ? 2 : 1,
        borderColor: ring ?? Clr.line,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <ProcedureGlyph icon={icon} size={Math.round(size * 0.78)} color={ring ?? Clr.accent} />
    </View>
  );
}
