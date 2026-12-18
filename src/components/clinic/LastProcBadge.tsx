import { View } from "react-native";
import { ProcedureGlyph } from "@/components/clinic/ProcedureIcon";
import { Clr } from "@/design/ui";
import type { ProcedureIcon } from "@/types";

/** شارة صغيرة (آخر إجراء للمريض) تُوضع على زاوية دائرة المريض. الأب يحدّد موضعها بالنسبي. */
export function LastProcBadge({ icon, size = 20 }: { icon: ProcedureIcon; size?: number }) {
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
        borderWidth: 1,
        borderColor: Clr.line,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <ProcedureGlyph icon={icon} size={Math.round(size * 0.78)} color={Clr.accent} />
    </View>
  );
}
