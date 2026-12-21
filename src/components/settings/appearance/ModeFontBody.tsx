import { Segmented } from "@/components/ui/Chip";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { useSettings } from "@/store/useSettings";

/** قسم «الوضع والخط»: فاتح/ليلي وحجم الخط */
export function ModeFontBody() {
  const s = useSettings();
  return (
    <>
      <SectionHeader title="المظهر" />
      <Card>
        <Segmented
          value={s.themeMode ?? "light"}
          onChange={(v) => s.update({ themeMode: v })}
          options={[
            { value: "light", label: "فاتح" },
            { value: "dark", label: "ليلي" },
            { value: "system", label: "حسب الجهاز" },
          ]}
        />
        <Text className="text-xs text-muted mt-2">الوضع الليلي تجريبي: يُعاد بناء الواجهة عند التبديل فتعود إلى الرئيسية. بعض الشاشات الخاصة (القرّاء، الواجهة الجديدة) تبقى بألوانها.</Text>
      </Card>

      <SectionHeader title="حجم الخط" />
      <Card>
        <Segmented
          value={String(s.fontScale ?? 1)}
          onChange={(v) => s.update({ fontScale: Number(v) })}
          options={[
            { value: "1", label: "عادي" },
            { value: "1.15", label: "كبير" },
            { value: "1.3", label: "كبير جدًا" },
          ]}
        />
        <Text className="text-xs text-muted mt-2">يكبّر نصوص التطبيق (وقد تتغيّر بعض الأسطر إلى سطرين). الأرقام والعناوين الثابتة في بعض البطاقات لا تتأثر.</Text>
      </Card>
    </>
  );
}
