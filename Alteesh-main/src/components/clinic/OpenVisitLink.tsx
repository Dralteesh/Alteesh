import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";

/** ز1: زر «افتح الزيارة» في بطاقة سجل مربوط بزيارة (وصفة، صورة، دفعة). لا يظهر لسجل بلا ربط */
export function OpenVisitLink({ patientId, sessionId, apptId, onBefore, dark }: { patientId: string; sessionId?: string; apptId?: string; onBefore?: () => void; dark?: boolean }) {
  const router = useRouter();
  if (!sessionId && !apptId) return null;
  const c = dark ? "#93C5FD" : Clr.infoInk;
  return (
    <Pressable
      onPress={() => {
        onBefore?.();
        router.push({ pathname: "/clinic/visit", params: { patientId, ...(sessionId ? { visitId: sessionId } : {}), ...(apptId ? { apptId } : {}) } } as never);
      }}
      accessibilityRole="button"
      accessibilityLabel="افتح الزيارة"
      hitSlop={6}
      style={{ flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", minHeight: 32 }}
    >
      <Ionicons name="albums-outline" size={14} color={c} />
      <Text w="semi" style={{ fontSize: 12, color: c }}>
        افتح الزيارة
      </Text>
    </Pressable>
  );
}
