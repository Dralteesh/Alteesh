import { effectiveUiMode } from "@/lib/launchHidden";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useRef, useState, type ReactNode } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { PL } from "@/design/planner";
import { useSettings } from "@/store/useSettings";
import { BScreen, type BScreenProps, type BStat } from "@/components/bento/kit";
import { useBentoScope } from "@/hooks/useBento";
import { useDensity } from "@/hooks/useDensity";

type Props = {
  title?: string;
  subtitle?: string;
  /** يجعل السطر الفرعي (اسم المريض) رابطًا */
  onSubtitlePress?: () => void;
  /** يعرض زر الرجوع */
  back?: boolean;
  /** عنصر يظهر في طرف الترويسة */
  right?: ReactNode;
  children: ReactNode;
  /** false: بدون ScrollView (للشاشات التي تحتوي قوائم FlatList) */
  scroll?: boolean;
  /** زر عائم أو عناصر مطلقة الموضع */
  overlay?: ReactNode;
  /** شعار يظهر قبل العنوان */
  logo?: ReactNode;
  /** سحب القائمة للأسفل مع تثبيت بسيط ينفّذ هذا الإجراء (مثل إظهار البحث) */
  onPull?: () => void;
  /** false: يوقف التمرير (مثلًا أثناء سحب عنصر) */
  scrollEnabled?: boolean;
  /** ضغطة مطوّلة (1.5ث) على العنوان: مدخل مخفي */
  onTitleLongPress?: () => void;
  /** شريط يبقى ثابتًا تحت الترويسة أثناء التمرير (مثل التبويبات) */
  stickyHeader?: ReactNode;
  /** يفرض أن الشاشة من العيادة (لتبويب العيادة) ليُطبَّق شكل bento إن اختاره المستخدم */
  clinic?: boolean;
  /** (bento فقط، يُتجاهل في الكلاسيكي) كبسولات الأرقام داخل الترويسة */
  stats?: BStat[];
  /** (bento فقط) ترويسة مصغّرة */
  compactHead?: boolean;
  /** (bento فقط) عناصر بجانب «رجوع» في الصف العلوي */
  topStart?: ReactNode;
  /** (bento فقط) عنصر في طرف الصف العلوي بدل subtitle */
  topEnd?: ReactNode;
  /** (bento فقط) محتوى إضافي داخل الترويسة تحت الأرقام */
  headExtra?: ReactNode;
  /** (bento فقط) زر كحلي ثابت أسفل الشاشة */
  cta?: BScreenProps["cta"];
};

export function Screen({ title, subtitle, onSubtitlePress, back, right, children, scroll = true, overlay, logo, onPull, scrollEnabled = true, onTitleLongPress, stickyHeader, clinic, stats, topStart, topEnd, headExtra, cta, compactHead }: Props) {
  const router = useRouter();
  const bento = useBentoScope(clinic);
  const dn = useDensity();
  const pl = effectiveUiMode(useSettings((s) => s.uiMode)) === "planner";
  const [pulling, setPulling] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handlePull = () => {
    if (!onPull) return;
    setPulling(true);
    // تثبيت قصير ليشعر المستخدم بأن السحب مقصود، ثم يظهر البحث
    timer.current = setTimeout(() => {
      setPulling(false);
      onPull();
    }, 450);
  };

  if (bento) {
    return (
      <BScreen
        title={title}
        subtitle={subtitle}
        onSubtitlePress={onSubtitlePress}
        back={back}
        logo={logo}
        right={right}
        scroll={scroll}
        overlay={overlay}
        stickyHeader={stickyHeader}
        onPull={onPull}
        scrollEnabled={scrollEnabled}
        onTitleLongPress={onTitleLongPress}
        stats={stats}
        compactHead={compactHead}
        topStart={topStart}
        topEnd={topEnd}
        headExtra={headExtra}
        cta={cta}
      >
        {children}
      </BScreen>
    );
  }

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: pl ? PL.bg : Clr.page }}>
      {(title || back) && (
        <View className="flex-row items-center gap-3 px-4 pt-2 pb-3">
          {back && (
            <Pressable
              onPress={() => router.back()}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="رجوع"
              className="w-11 h-11 rounded-full bg-surface border border-line items-center justify-center"
            >
              <Ionicons name={pl ? "chevron-forward" : "arrow-forward"} size={20} color={pl ? PL.navy : Clr.ink} />
            </Pressable>
          )}
          {logo}
          <Pressable className="flex-1" onLongPress={onTitleLongPress} delayLongPress={1500} disabled={!onTitleLongPress}>
            {title ? (
              <Text w="bold" accessibilityRole="header" numberOfLines={2} className={pl ? "text-xl leading-8" : "text-2xl leading-8"} style={pl ? { color: PL.navy } : undefined}>
                {title}
              </Text>
            ) : null}
            {subtitle ? (
              <Text className="text-muted text-sm" onPress={onSubtitlePress} accessibilityRole={onSubtitlePress ? "link" : undefined} style={onSubtitlePress ? { textDecorationLine: "underline" } : undefined}>
                {subtitle}
              </Text>
            ) : null}
          </Pressable>
          {right}
        </View>
      )}

      {stickyHeader ? (
        <View className="px-4 pb-2" style={{ backgroundColor: pl ? PL.bg : Clr.page }}>
          {stickyHeader}
        </View>
      ) : null}

      {scroll ? (
        <ScrollView
          scrollEnabled={scrollEnabled}
          contentContainerStyle={{ padding: dn.screenPad, paddingBottom: 140 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            onPull ? (
              <RefreshControl
                refreshing={pulling}
                onRefresh={handlePull}
                colors={[pl ? PL.blue : Clr.accent]}
                tintColor={pl ? PL.blue : Clr.accent}
                progressBackgroundColor={pl ? PL.white : Clr.white}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View className="flex-1" style={{ paddingHorizontal: dn.screenPad }}>{children}</View>
      )}

      {overlay}
    </SafeAreaView>
  );
}
