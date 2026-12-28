import type { ReactNode } from "react";
import { Pressable } from "@/components/ui/Press";

/** يغلّف اسم المريض: يصير زرًا يفتح ملفه إن أُعطي onPress */
export function PatientNameLink({ name, onPress, children }: { name: string; onPress?: () => void; children: ReactNode }) {
  if (!onPress) return <>{children}</>;
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ alignSelf: "flex-start", maxWidth: "100%" }} accessibilityRole="link" accessibilityLabel={`فتح ملف ${name}`}>
      {children}
    </Pressable>
  );
}
