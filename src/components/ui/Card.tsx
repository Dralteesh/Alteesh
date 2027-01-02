import type { ReactNode } from "react";
import { View } from "react-native";
import { TYPE_META } from "@/constants/shiftTypes";
import type { ShiftType } from "@/types";
import { useTheme } from "@/hooks/ui/useTheme";
import { UI } from "@/design/ui";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import { BS, toneStyle, type BTone } from "@/design/bento";
import { useBento } from "@/hooks/ui/useBento";

type Props = {
  children: ReactNode;
  className?: string;
  /** شريط جانبي ملوّن حسب النوع */
  accent?: ShiftType;
  /** لون المعنى (مواعيد/مال/مخبر) */
  tone?: BTone;
};

export function Card({ children, className = "", accent, tone = "light" }: Props) {
  useTheme();
  const bento = useBento();
  const compact = useUiPrefs((s) => s.density) === "compact";
  if (bento) {
    return (
      <View style={{ backgroundColor: toneStyle(tone).bg, borderRadius: BS.r.tile, padding: compact ? 12 : 14, overflow: "hidden", marginBottom: 2 }}>
        {children}
      </View>
    );
  }
  return (
    <View
      className={`bg-surface rounded-2xl border border-line ${compact ? "p-3" : "p-4"} overflow-hidden ${className}`}
      style={UI.shadow.soft}
    >
      {accent ? (
        <View
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            start: 0,
            width: 5,
            backgroundColor: TYPE_META[accent].hex,
          }}
        />
      ) : null}
      {children}
    </View>
  );
}
