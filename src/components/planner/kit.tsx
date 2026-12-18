import { Pressable } from "@/components/ui/Press";
import type { ReactNode } from "react";
import { ScrollView, View, type StyleProp, type ViewStyle } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { ProcedureBadge } from "@/components/clinic/ProcedureIcon";
import { Text } from "@/components/ui/Text";
import { PL } from "@/design/planner";
import { initial } from "@/lib/format";
import type { AppointmentStatus } from "@/types";

/** غلاف شاشات الواجهة الجديدة: خلفية زرقاء فاتحة + ترويسة (بلا شريط تنقل؛ التنقل من الرئيسية وزر الرجوع) */
export function PlannerShell({
  title,
  left,
  right,
  back,
  scroll = true,
  maxWidth = 820,
  children,
  overlay,
}: {
  title: string;
  left?: ReactNode;
  right?: ReactNode;
  back?: boolean;
  scroll?: boolean;
  /** أقصى عرض للمحتوى على الشاشات العريضة */
  maxWidth?: number;
  children: ReactNode;
  overlay?: ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // مع زر عائم: مساحة أسفل المحتوى كي لا يحجب آخر بطاقة (الزر 56 + بعده عن الأسفل 28 + هامش)
  const bottomRoom = (overlay ? 112 : 32) + insets.bottom;
  return (
    <View style={{ flex: 1, backgroundColor: PL.bg, paddingTop: insets.top }}>
      <View style={{ flex: 1 }}>
      {/* الترويسة بالعمود نفسه الذي فيه المحتوى: سهم الرجوع والعنوان لا يبتعدان إلى طرف النافذة العريضة */}
      <View style={{ paddingHorizontal: 16, alignItems: "center" }}>
        <View style={{ width: "100%", maxWidth, flexDirection: "row", alignItems: "center", paddingVertical: 10, gap: 10 }}>
          {back ? (
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              accessibilityLabel="رجوع"
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: PL.white, borderWidth: 1, borderColor: PL.border, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="chevron-forward" size={22} color={PL.navy} />
            </Pressable>
          ) : (
            left
          )}
          <Text w="bold" style={{ flex: 1, textAlign: "center", fontSize: 18, color: PL.navy }}>
            {title}
          </Text>
          {right ?? <View style={{ width: 40 }} />}
        </View>
      </View>
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: bottomRoom, alignItems: "center" }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ width: "100%", maxWidth }}>{children}</View>
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingHorizontal: 16, paddingBottom: insets.bottom, alignItems: "center" }}>
          <View style={{ flex: 1, width: "100%", maxWidth }}>{children}</View>
        </View>
      )}
      {/* الزر العائم يلتصق بحافة عمود المحتوى لا بحافة النافذة العريضة */}
      {overlay ? (
        <View pointerEvents="box-none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, alignItems: "center" }}>
          <View pointerEvents="box-none" style={{ flex: 1, width: "100%", maxWidth }}>
            {overlay}
          </View>
        </View>
      ) : null}
      </View>
    </View>
  );
}

export function PCard({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const base: ViewStyle = { backgroundColor: PL.card, borderRadius: PL.rCard, borderWidth: 1, borderColor: PL.border, padding: 14 };
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={[base, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[base, style]}>{children}</View>;
}

/** أفاتار بالحرف الأول (ألوان بحسب الجنس) */
export function Avatar({ name, gender, size = 46 }: { name: string; gender?: "male" | "female"; size?: number }) {
  const bg = gender === "female" ? "#F6D8E6" : "#BFD9F2";
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, borderWidth: 2, borderColor: PL.white, alignItems: "center", justifyContent: "center" }}>
      <Text w="bold" style={{ fontSize: size * 0.42, color: PL.navy }}>
        {initial(name)}
      </Text>
    </View>
  );
}

/** أفاتار بصورة الإجراء بدل حرف المريض؛ بلا إجراء يرجع للحرف الأول */
export function ProcAvatar({ procedure, name, gender, size = 46 }: { procedure?: string; name: string; gender?: "male" | "female"; size?: number }) {
  if (!procedure) return <Avatar name={name} gender={gender} size={size} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: PL.white, borderWidth: 2, borderColor: PL.border, alignItems: "center", justifyContent: "center" }}>
      <ProcedureBadge name={procedure} size={Math.round(size * 0.78)} />
    </View>
  );
}

const PILL: Record<AppointmentStatus, { label: string; bg: string; fg: string }> = {
  scheduled: { label: "مجدول", bg: PL.warnSoft, fg: PL.warn },
  arrived: { label: "وصل", bg: "#CFEFF5", fg: "#0E7490" },
  done: { label: "مؤكد ✓", bg: PL.goodSoft, fg: PL.good },
  no_show: { label: "لم يحضر", bg: PL.badSoft, fg: PL.bad },
  postponed: { label: "مؤجل", bg: PL.warnSoft, fg: PL.warn },
  cancelled: { label: "ملغى", bg: "#E5E7EB", fg: "#6B7280" },
};

export function StatusPill({ status }: { status: AppointmentStatus }) {
  const m = PILL[status];
  return (
    <View style={{ backgroundColor: m.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text w="semi" style={{ fontSize: 11, color: m.fg }}>
        {status === "scheduled" ? "قيد الانتظار" : m.label}
      </Text>
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 18, marginBottom: 10 }}>
      <Text w="bold" style={{ fontSize: 17, color: PL.navy }}>
        {title}
      </Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text w="semi" style={{ fontSize: 13, color: PL.blue }}>
            {action} ←
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
