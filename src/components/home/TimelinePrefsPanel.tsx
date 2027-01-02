import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Chip, Segmented } from "@/components/ui/Chip";
import { Text } from "@/components/ui/Text";
import { DEFAULT_TIMELINE, useSettings } from "@/store/settings/useSettings";
import { TYPE_META } from "@/constants/shiftTypes";
import { useActiveTypes } from "@/hooks/schedule/useActiveTypes";
import { CAPSULE_SWATCHES, capsuleColors, type CapsuleKey } from "@/lib/theme/roadStyle";
import type { TimelinePrefs } from "@/types";

type Row = { key: Exclude<keyof TimelinePrefs, "days" | "style" | "roadColors" | "roadArt">; label: string; hint: string; min: number; max: number; step: number; unit: string };

const ROWS: Row[] = [
  { key: "roadDepth", label: "عمق التعرّج", hint: "مدى انحناء الطريق جانبًا", min: 30, max: 110, step: 8, unit: "px" },
  { key: "roadSpread", label: "عرض التعرّج", hint: "المسافة بين محطة وأخرى", min: 38, max: 90, step: 6, unit: "px" },
  { key: "densePx", label: "ارتفاع الوقت الذي فيه مواعيد", hint: "لكل 15 دقيقة — كلما زاد اتّسعت المواعيد", min: 8, max: 32, step: 1, unit: "px" },
  { key: "basePx", label: "ارتفاع الوقت الفارغ", hint: "لكل 15 دقيقة — كلما قلّ انضغطت الفراغات", min: 1, max: 12, step: 1, unit: "px" },
  { key: "maxH", label: "أقصى ارتفاع للجدول", hint: "إن تجاوزه اليوم تُصغَّر الشرائح قليلًا", min: 240, max: 800, step: 20, unit: "px" },
  { key: "minCardH", label: "أدنى ارتفاع لبطاقة الموعد", hint: "يمنع تكدّس المواعيد القصيرة", min: 22, max: 56, step: 2, unit: "px" },
  { key: "longHours", label: "حدّ الدوام/المناوبة", hint: "ما طوله هذا العدد من الساعات فأكثر يُعدّ خلفية", min: 2, max: 12, step: 1, unit: "س" },
];

/** لوحة ضبط الجدول الأسبوعي (تُستخدم في الإعدادات وفي نافذة الضغط المطوّل على اسم الشهر) */
export function TimelinePrefsPanel() {
  const tl = useSettings((s) => s.timeline);
  const update = useSettings((s) => s.update);
  const typeColors = useSettings((s) => s.typeColors);
  const types = useActiveTypes();
  const capsules: { key: CapsuleKey; label: string }[] = [{ key: "appointment", label: "مواعيد المرضى" }, ...types.map((t) => ({ key: t, label: TYPE_META[t].label }))];
  const paint = (key: CapsuleKey, color?: string) => {
    const next = { ...tl.roadColors };
    if (color) next[key] = color;
    else delete next[key];
    set({ roadColors: next });
  };
  const set = (patch: Partial<TimelinePrefs>) => update({ timeline: { ...tl, ...patch } });
  const clamp = (r: Row, v: number) => Math.max(r.min, Math.min(r.max, v));

  return (
    <View>
      <Text w="semi" className="mb-1.5">شكل الخط الزمني</Text>
      <View className="mb-3">
        <Segmented
          value={tl.style ?? "week"}
          options={[{ value: "week", label: "أعمدة الأسبوع" }, { value: "road", label: "الطريق المتعرّج" }]}
          onChange={(style) => set({ style })}
        />
      </View>
      {tl.style === "road" ? null : (
        <>
      <Text w="semi" className="mb-1.5">
        عدد الأيام (اليوم المحدّد في المنتصف)
      </Text>
      <View className="flex-row gap-2 mb-3">
        {[3, 5, 7].map((n) => (
          <Chip key={n} label={`${n} أيام`} selected={tl.days === n} onPress={() => set({ days: n })} />
        ))}
      </View>
        </>
      )}

      {ROWS.filter((r) => (tl.style === "road" ? r.key === "longHours" || r.key.startsWith("road") : !r.key.startsWith("road"))).map((r) => (
        <View key={r.key} className="flex-row items-center justify-between py-2" style={{ borderTopWidth: 1, borderTopColor: "#EFEDE5" }}>
          <View className="flex-1 pe-3">
            <Text w="semi" className="text-sm">
              {r.label}
            </Text>
            <Text className="text-xs text-muted">{r.hint}</Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Pressable onPress={() => set({ [r.key]: clamp(r, tl[r.key] - r.step) } as Partial<TimelinePrefs>)} hitSlop={6} className="w-9 h-9 rounded-full bg-slate-100 items-center justify-center" accessibilityLabel="أنقص">
              <Ionicons name="remove" size={18} color={Clr.ink} />
            </Pressable>
            <Text w="bold" className="text-center" style={{ minWidth: 52, fontVariant: ["tabular-nums"] }}>
              {tl[r.key]} {r.unit}
            </Text>
            <Pressable onPress={() => set({ [r.key]: clamp(r, tl[r.key] + r.step) } as Partial<TimelinePrefs>)} hitSlop={6} className="w-9 h-9 rounded-full bg-slate-100 items-center justify-center" accessibilityLabel="زِد">
              <Ionicons name="add" size={18} color={Clr.ink} />
            </Pressable>
          </View>
        </View>
      ))}

      {tl.style === "road" ? (
        <View className="pt-2" style={{ borderTopWidth: 1, borderTopColor: "#EFEDE5" }}>
          <Text w="semi" className="mb-1.5">شعارات المواعيد</Text>
          <View className="mb-3">
            <Segmented
              value={tl.roadArt ?? "line"}
              options={[{ value: "line", label: "خطية" }, { value: "color", label: "ملوّنة" }]}
              onChange={(roadArt) => set({ roadArt })}
            />
          </View>
          <Text w="semi" className="mb-1">ألوان الكبسولات</Text>
          <Text className="text-xs text-muted mb-2">الدائرة الأولى تعيد اللون التلقائي</Text>
          {capsules.map((c) => (
            <View key={c.key} className="mb-3">
              <View className="flex-row items-center gap-2 mb-1.5">
                <View style={{ width: 36, height: 14, borderRadius: 7, backgroundColor: capsuleColors(c.key, tl.roadColors, typeColors, c.key === "appointment" ? undefined : TYPE_META[c.key].hex)[0] }} />
                <Text className="text-sm">{c.label}</Text>
              </View>
              <View className="flex-row flex-wrap gap-2">
                <Pressable onPress={() => paint(c.key)} accessibilityLabel={`لون تلقائي: ${c.label}`} className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center">
                  <Ionicons name="refresh" size={16} color={Clr.ink} />
                </Pressable>
                {CAPSULE_SWATCHES.map((hex) => (
                  <Pressable key={hex} onPress={() => paint(c.key, hex)} accessibilityLabel={`لون ${hex}`} className="w-8 h-8 rounded-full items-center justify-center" style={{ backgroundColor: hex }}>
                    {tl.roadColors?.[c.key] === hex ? <Ionicons name="checkmark" size={18} color="#FFFFFF" /> : null}
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <View className="mt-2">
        <Button label="استعادة الافتراضي" icon="refresh" variant="ghost" onPress={() => update({ timeline: { ...DEFAULT_TIMELINE, style: tl.style } })} />
      </View>
    </View>
  );
}
