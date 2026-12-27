import { View } from "react-native";
import { useRouter } from "expo-router";
import { Button } from "@/components/ui/Button";
import { BSectionTitle } from "@/components/bento/kit";
import { useRole } from "@/hooks/useRole";
import { PATH_TABLE } from "@/lib/permissions";

const ITEMS = [
  ["الخطة", "clipboard-outline", "/clinic/plan"],
  ["الفحوصات", "search-outline", "/clinic/exams"],
  ["الموافقات", "create-outline", "/clinic/consents"],
  ["التقويم", "happy-outline", "/clinic/ortho"],
  ["اللثة", "pulse-outline", "/clinic/perio"],
  ["المخبر", "flask-outline", "/clinic/lab"],
  ["المستندات", "document-text-outline", "/clinic/patient-docs"],
] as const;

/** «أقسام المريض»: فهرس واحد لكل أقسام الملف */
export function PatientSections({ patientId }: { patientId: string }) {
  const router = useRouter();
  const { can } = useRole();
  const items = ITEMS.filter(([, , path]) => {
    const need = (PATH_TABLE as Record<string, string>)[path];
    return !need || can(need as Parameters<typeof can>[0]);
  });
  return (
    <View className="mb-3" style={{ gap: 6 }}>
      <BSectionTitle title="أقسام المريض" />
      <View className="flex-row flex-wrap gap-2">
        {items.map(([label, icon, path]) => (
          <Button key={path} small label={label} icon={icon} variant="soft" onPress={() => router.push({ pathname: path as never, params: { patientId } })} />
        ))}
      </View>
    </View>
  );
}
