import { useState } from "react";
import { View } from "react-native";
import { Segmented } from "@/components/ui/Chip";
import { BentoContext } from "@/hooks/ui/useBento";
import { headColor, logoPalette } from "@/lib/theme/cardColors";
import { toast } from "@/store/ui/useToast";
import { LogoPixels } from "./LogoPixels";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { useSettings } from "@/store/settings/useSettings";

/** قسم «الوضع والخط»: فاتح/ليلي وحجم الخط */
export function ModeFontBody() {
  const s = useSettings();
  const logo = s.clinicLogo || s.logo;
  const [reading, setReading] = useState(false);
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

      <SectionHeader title="معاينة (شكل العيادة)" />
      <BentoContext.Provider value={true}>
        <Card>
          <Text w="bold" style={{ fontSize: 17 }}>سارة أحمد (مريضة تجريبية)</Text>
          <Text style={{ fontSize: 13 }}>٣٤ سنة · حشوة ضوئية للسن ١٦</Text>
          <View className="flex-row justify-between mt-1">
            <Text w="semi" className="text-xs text-muted">الموعد ١٠:٣٠</Text>
            <Text w="semi" className="text-xs text-muted">المتبقي ٥٠٬٠٠٠</Text>
          </View>
          <Text className="text-[11px] text-muted mt-1">ملاحظة: حساسية من البنسلين</Text>
        </Card>
      </BentoContext.Provider>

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

      <SectionHeader title="لون الخط في العيادة" />
      <Card>
        <Segmented
          value={s.textInk ?? "navy"}
          onChange={(v) => {
            if (v !== "logo") return s.update({ textInk: v as "navy" | "black" });
            if (!logo) return toast("أضف شعار عيادتك أولًا");
            setReading(true);
          }}
          options={[
            { value: "navy", label: "كحلي" },
            { value: "black", label: "أسود" },
            { value: "logo", label: "لون الشعار" },
          ]}
        />
        {reading ? (
          <LogoPixels
            uri={logo}
            onPixels={(px) => {
              setReading(false);
              const c = logoPalette(px)[0];
              if (c) s.update({ textInk: "logo", textInkLogo: headColor(c) });
              else toast("لم أجد لونًا في الشعار");
            }}
          />
        ) : null}
        <Text className="text-xs text-muted mt-2">في الوضع الليلي يبقى الخط فاتحًا.</Text>
      </Card>

      <SectionHeader title="خط عريض" />
      <Card>
        <Segmented
          value={s.boldText ? "1" : "0"}
          onChange={(v) => s.update({ boldText: v === "1" })}
          options={[
            { value: "0", label: "عادي" },
            { value: "1", label: "عريض" },
          ]}
        />
      </Card>
    </>
  );
}
