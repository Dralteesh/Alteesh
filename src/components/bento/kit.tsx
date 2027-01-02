import { normAr } from "@/lib/smartParse/text";
import { PatientNameLink } from "@/components/clinic/patient/PatientNameLink";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { BIcon } from "@/components/bento/BIcon";
import type { BentoIconName } from "@/components/bento/icons";
import { Pressable } from "@/components/ui/Press";
import { Text, useFontScale } from "@/components/ui/Text";
import { useInputInk } from "@/hooks/ui/useInputInk";
import { MicButton, useDictate } from "@/components/ui/DictateField";
import { B, BS, toneStyle, type BTone } from "@/design/bento";
import { BentoContext } from "@/hooks/ui/useBento";
import { useDensity } from "@/hooks/ui/useDensity";
import { inputAlign } from "@/lib/platform/rtl";

/* ───────────────────────── الشاشة والترويسة ───────────────────────── */

export type BStat = { label: string; value: string | number; onPress?: () => void };

export type BScreenProps = {
  title?: string;
  /** سطر صغير في طرف الترويسة (تاريخ/عدّاد) */
  subtitle?: string;
  onSubtitlePress?: () => void;
  back?: boolean;
  onBack?: () => void;
  /** عناصر بجانب «رجوع» في الصف العلوي (أزرار نصية) */
  topStart?: ReactNode;
  /** عنصر في طرف الصف العلوي بدل subtitle */
  topEnd?: ReactNode;
  /** شعار قبل العنوان */
  logo?: ReactNode;
  /** عناصر بجانب العنوان (أزرار أيقونات) */
  right?: ReactNode;
  /** كبسولات الأرقام الزجاجية داخل الترويسة */
  stats?: BStat[];
  /** ترويسة مصغّرة: حواف أقل وعنوان أصغر */
  compactHead?: boolean;
  /** الرقم الكبير في رأس الشاشة */
  hero?: { label: string; value: string | number };
  /** محتوى إضافي داخل الترويسة تحت الأرقام (تنبيه…) */
  headExtra?: ReactNode;
  /** شريط ثابت تحت الترويسة (تبويبات) */
  stickyHeader?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  overlay?: ReactNode;
  /** زر سفلي كحلي ثابت */
  cta?: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean; icon?: string };
  onPull?: () => void;
  scrollEnabled?: boolean;
  onTitleLongPress?: () => void;
};

/** كبسولة رقم زجاجية داخل الترويسة */
function StatChip({ s }: { s: BStat }) {
  const body = (
    <>
      <Text w="semi" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 12, color: B.onNavy, lineHeight: 18 }}>
        {s.label}
      </Text>
      <Text w="bold" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontSize: 16, color: B.onNavy, lineHeight: 24 }}>
        {s.value}
      </Text>
    </>
  );
  const st: ViewStyle = { flex: 1, minHeight: BS.touch, borderRadius: BS.r.chip, backgroundColor: B.glass, paddingHorizontal: 10, paddingVertical: 4, minWidth: 0 };
  return s.onPress ? (
    <Pressable onPress={s.onPress} accessibilityLabel={`${s.label} ${s.value}`} style={st}>
      {body}
    </Pressable>
  ) : (
    <View style={st}>{body}</View>
  );
}

/** غلاف شاشات bento: ترويسة كحلية بزاوية سفلية 32 + محتوى بعرض أقصى + زر سفلي اختياري */
export function BScreen({
  title,
  subtitle,
  onSubtitlePress,
  back,
  onBack,
  topStart,
  topEnd,
  logo,
  right,
  stats,
  compactHead,
  hero,
  headExtra,
  stickyHeader,
  children,
  scroll = true,
  overlay,
  cta,
  onPull,
  scrollEnabled = true,
  onTitleLongPress,
}: BScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const dn = useDensity();
  const [pulling, setPulling] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handlePull = () => {
    if (!onPull) return;
    setPulling(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setPulling(false);
      onPull();
    }, 450);
  };
  const hasHead = !!(title || back || topStart || topEnd || subtitle || stats?.length || hero || right || logo);
  const goBack = () => (onBack ? onBack() : router.back());

  return (
    <BentoContext.Provider value={true}>
      <View style={{ flex: 1, backgroundColor: B.page }}>
        {hasHead ? (
          <View
            style={{
              backgroundColor: B.head,
              paddingTop: insets.top + (compactHead ? 4 : 12),
              paddingHorizontal: BS.pad,
              paddingBottom: compactHead ? 10 : BS.pad,
              borderBottomLeftRadius: BS.r.head,
              borderBottomRightRadius: BS.r.head,
              gap: compactHead ? 4 : dn.gridGap,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: BS.touch }}>
              {back ? (
                <Pressable
                  onPress={goBack}
                  accessibilityLabel="رجوع"
                  style={{ minHeight: BS.touch, paddingHorizontal: 12, borderRadius: BS.r.ctl, justifyContent: "center" }}
                >
                  <Text w="semi" style={{ fontSize: 14, color: B.onNavy }}>
                    رجوع
                  </Text>
                </Pressable>
              ) : null}
              {topStart}
              <View style={{ flex: 1 }} />
              {topEnd ??
                (subtitle ? (
                  <Text w="semi" numberOfLines={2} onPress={onSubtitlePress} accessibilityRole={onSubtitlePress ? "link" : undefined} style={{ fontSize: 14, color: B.onNavySoft, flexShrink: 1, textDecorationLine: onSubtitlePress ? "underline" : "none" }}>
                    {subtitle}
                  </Text>
                ) : null)}
              {right}
            </View>
            {title ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                {logo}
                <Pressable
                  style={{ flex: 1 }}
                  onLongPress={onTitleLongPress}
                  delayLongPress={1500}
                  disabled={!onTitleLongPress}
                >
                  <Text w="bold" accessibilityRole="header" numberOfLines={2} style={{ fontSize: compactHead ? 20 : 26, lineHeight: compactHead ? 30 : 38, color: B.onNavy }}>
                    {title}
                  </Text>
                </Pressable>
              </View>
            ) : null}
            {hero ? (
              <View>
                <Text style={{ fontSize: 14, color: B.onNavySoft }}>{hero.label}</Text>
                <Text w="bold" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 34, lineHeight: 48, color: B.onNavy }}>
                  {hero.value}
                </Text>
              </View>
            ) : null}
            {stats && stats.length > 0 ? (
              <View style={{ flexDirection: "row", gap: 6 }}>
                {stats.map((s, i) => (
                  <StatChip key={`${s.label}-${i}`} s={s} />
                ))}
              </View>
            ) : null}
            {headExtra}
          </View>
        ) : (
          <View style={{ height: insets.top }} />
        )}

        {stickyHeader ? (
          <View style={{ alignSelf: "center", width: "100%", maxWidth: BS.maxW, paddingHorizontal: BS.pad, paddingTop: dn.stackGap }}>{stickyHeader}</View>
        ) : null}

        {scroll ? (
          <ScrollView
            scrollEnabled={scrollEnabled}
            contentContainerStyle={{ paddingTop: dn.stackGap, paddingBottom: cta ? 24 : 120, alignItems: "center" }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={
              onPull ? <RefreshControl refreshing={pulling} onRefresh={handlePull} colors={[B.accent]} tintColor={B.accent} /> : undefined
            }
          >
            <View style={{ width: "100%", maxWidth: BS.maxW, paddingHorizontal: BS.pad, gap: dn.stackGap }}>{children}</View>
          </ScrollView>
        ) : (
          <View style={{ flex: 1, alignItems: "center", paddingTop: dn.stackGap }}>
            <View style={{ flex: 1, width: "100%", maxWidth: BS.maxW, paddingHorizontal: BS.pad, gap: dn.stackGap }}>{children}</View>
          </View>
        )}

        {cta ? (
          <View style={{ alignItems: "center", paddingTop: 6, paddingBottom: Math.max(insets.bottom, 12) }}>
            <View style={{ width: "100%", maxWidth: BS.maxW, paddingHorizontal: BS.pad }}>
              <BBtn label={cta.label} onPress={cta.onPress} disabled={cta.disabled} loading={cta.loading} icon={cta.icon} flex={false} big />
            </View>
          </View>
        ) : null}

        {overlay}
      </View>
    </BentoContext.Provider>
  );
}

/* ───────────────────────── الشبكة والبطاقات ───────────────────────── */

const GridCtx = createContext<{ col: number; gap: number }>({ col: 50, gap: BS.gap });

/** شبكة 6 أعمدة بفجوة 8: البطاقات تمتدّ بـspan (من 1 إلى 6) */
export function BGrid({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const win = useWindowDimensions().width;
  const dn = useDensity();
  const gap = dn.gridGap;
  const initial = Math.min(win, BS.maxW) - BS.pad * 2;
  const [w, setW] = useState<number>(initial);
  const col = Math.max(10, (w - gap * (BS.cols - 1)) / BS.cols);
  return (
    <GridCtx.Provider value={{ col, gap }}>
      <View
        onLayout={(e) => {
          const nw = Math.floor(e.nativeEvent.layout.width);
          if (nw > 0 && Math.abs(nw - w) > 1) setW(nw);
        }}
        style={[{ flexDirection: "row", flexWrap: "wrap", gap }, style]}
      >
        {children}
      </View>
    </GridCtx.Provider>
  );
}

/** بطاقة bento: زاوية 24، حشوة 10×12، نغمة لونية */
export function BTile({
  tone = "light",
  span,
  onPress,
  children,
  style,
  minH,
  gap = 2,
  accessibilityLabel,
}: {
  tone?: BTone;
  /** عدد الأعمدة (1..6) داخل BGrid؛ بلا span تمتدّ بعرض الحاوية */
  span?: 1 | 2 | 3 | 4 | 5 | 6;
  onPress?: () => void;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  minH?: number;
  gap?: number;
  accessibilityLabel?: string;
}) {
  const { col, gap: gridGap } = useContext(GridCtx);
  const dn = useDensity();
  const t = toneStyle(tone);
  const width = span ? Math.floor(col * span + gridGap * (span - 1)) : undefined;
  const base: ViewStyle = {
    backgroundColor: t.bg,
    borderRadius: BS.r.tile,
    paddingVertical: dn.tilePadV,
    paddingHorizontal: dn.tilePadH,
    minWidth: 0,
    gap,
    ...(t.border ? { borderWidth: 1, borderColor: t.border } : null),
    ...(width ? { width } : null),
    ...(minH ? { minHeight: minH } : null),
  };
  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityLabel={accessibilityLabel} style={[base, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[base, style]}>{children}</View>;
}

/** رأس البطاقة: عنوان صغير + أيقونة ثلاثية الأبعاد في الطرف */
export function BTileHead({ label, icon, iconSize = BS.icon.md, tone = "light" }: { label?: string; icon?: BentoIconName; iconSize?: number; tone?: BTone }) {
  const t = toneStyle(tone);
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 4 }}>
      <Text w="bold" numberOfLines={2} style={{ fontSize: 12, color: t.sub, flexShrink: 1, lineHeight: 18 }}>
        {label ?? ""}
      </Text>
      {icon ? <BIcon name={icon} size={iconSize} backdrop={tone === "navy"} /> : null}
    </View>
  );
}

/** الرقم/الاسم الكبير في البطاقة */
export function BBig({ children, size = 20, tone = "light", numberOfLines = 1 }: { children: ReactNode; size?: number; tone?: BTone; numberOfLines?: number }) {
  const t = toneStyle(tone);
  return (
    <Text w="bold" numberOfLines={numberOfLines} adjustsFontSizeToFit={numberOfLines === 1} minimumFontScale={0.6} style={{ fontSize: size, lineHeight: Math.round(size * 1.25), color: t.fg }}>
      {children}
    </Text>
  );
}

/** سطر ثانوي في البطاقة */
export function BSub({ children, tone = "light", numberOfLines = 2, size = 14 }: { children: ReactNode; tone?: BTone; numberOfLines?: number; size?: number }) {
  const t = toneStyle(tone);
  return (
    <Text w="semi" numberOfLines={numberOfLines} style={{ fontSize: size, color: t.sub, lineHeight: Math.round(size * 1.5) }}>
      {children}
    </Text>
  );
}

/** صف أزرار داخل البطاقة */
export function BActions({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: "row", gap: 6, marginTop: 6 }, style]}>{children}</View>;
}

/* ───────────────────────── الأزرار والكبسولات ───────────────────────── */

export type BBtnVariant = "primary" | "inverse" | "glass" | "soft" | "good" | "bad" | "outline" | "text";

function btnStyle(v: BBtnVariant): { bg: string; fg: string; border?: string } {
  switch (v) {
    case "inverse": return { bg: B.white, fg: B.navy };
    case "glass": return { bg: B.glass2, fg: B.onNavy };
    case "soft": return { bg: B.blue2, fg: B.ink };
    case "good": return { bg: B.goodBg, fg: B.goodInk };
    case "bad": return { bg: B.badBg, fg: B.badInk };
    case "outline": return { bg: "transparent", fg: B.ink, border: B.line };
    case "text": return { bg: "transparent", fg: B.ink };
    case "primary":
    default: return { bg: B.navy, fg: B.onNavy };
  }
}

/** زر bento: ارتفاع ≥44، زاوية 12، خط 13 */
export function BBtn({
  label,
  onPress,
  variant = "primary",
  icon,
  disabled,
  loading,
  flex = true,
  big,
  style,
  accessibilityLabel,
}: {
  label?: string;
  onPress?: () => void;
  variant?: BBtnVariant;
  /** اسم Ionicons */
  icon?: string;
  disabled?: boolean;
  loading?: boolean;
  /** true: يتمدّد ليملأ الصف (flex:1) */
  flex?: boolean;
  big?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const c = btnStyle(variant);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        {
          minHeight: big ? BS.field : BS.touch,
          minWidth: BS.touch,
          paddingHorizontal: label ? 12 : 0,
          borderRadius: BS.r.ctl,
          backgroundColor: c.bg,
          borderWidth: c.border ? 1 : 0,
          borderColor: c.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          opacity: disabled ? 0.4 : loading ? 0.8 : 1,
        },
        flex ? { flex: 1 } : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={c.fg} />
      ) : icon ? (
        <Ionicons name={icon as never} size={18} color={c.fg} />
      ) : null}
      {label ? (
        <Text w="semi" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontSize: big ? 15 : 13, color: c.fg }}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

export type BPillTone = "good" | "info" | "warn" | "bad" | "gray" | "navy" | "light";

export function pillColors(t: BPillTone): { bg: string; fg: string } {
  switch (t) {
    case "good": return { bg: B.goodBg, fg: B.goodInk };
    case "info": return { bg: B.infoBg, fg: B.infoInk };
    case "warn": return { bg: B.warnBg, fg: B.warnInk };
    case "bad": return { bg: B.badBg, fg: B.badInk };
    case "navy": return { bg: B.navy, fg: B.onNavy };
    case "light": return { bg: B.light, fg: B.ink };
    case "gray":
    default: return { bg: B.grayBg, fg: B.grayInk };
  }
}

/** شارة حالة صغيرة */
export function BPill({ label, tone = "gray", style }: { label: string; tone?: BPillTone; style?: StyleProp<ViewStyle> }) {
  const c = pillColors(tone);
  return (
    <View style={[{ alignSelf: "flex-start", backgroundColor: c.bg, borderRadius: BS.r.pill, paddingHorizontal: 9, paddingVertical: 2 }, style]}>
      <Text w="bold" numberOfLines={1} style={{ fontSize: 12, color: c.fg, lineHeight: 18 }}>
        {label}
      </Text>
    </View>
  );
}

/** شريحة تصفية/اختيار: المحدّدة كحلية والباقي فاتح */
export function BChip({ label, selected, onPress, style }: { label: string; selected?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityState={{ selected: !!selected }}
      style={[{ minHeight: BS.touch - 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: BS.r.pill, backgroundColor: selected ? B.navy : B.light, justifyContent: "center" }, style]}
    >
      <Text w="semi" style={{ fontSize: 14, color: selected ? B.onNavy : B.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** صف شرائح قابل للالتفاف */
export function BChipRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{children}</View>;
}

/* ───────────────────────── القوائم والحقول ───────────────────────── */

export function BSectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
      <Text w="bold" accessibilityRole="header" style={{ fontSize: 16, color: B.ink }}>
        {title}
      </Text>
      {action ? (
        <Pressable onPress={onAction} accessibilityLabel={action} style={{ minHeight: BS.touch, justifyContent: "center", paddingHorizontal: 4 }}>
          <Text w="semi" style={{ fontSize: 14, color: B.accent }}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** بطاقة قائمة: صفوف يفصلها خط رفيع */
export function BListCard({ children, tone = "light", title, onTitlePress }: { children: ReactNode; tone?: BTone; title?: string; onTitlePress?: () => void }) {
  const t = toneStyle(tone);
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: BS.r.tile, paddingHorizontal: 14, paddingVertical: 6 }}>
      {title ? (
        <PatientNameLink name={title} onPress={onTitlePress}>
          <Text w="bold" style={{ fontSize: 16, color: t.fg, paddingTop: 8, paddingBottom: 4, textDecorationLine: onTitlePress ? "underline" : "none" }}>
            {title}
          </Text>
        </PatientNameLink>
      ) : null}
      {children}
    </View>
  );
}

/** صف قائمة: عنوان+وصف في البداية، قيمة+شارة في النهاية */
export function BListRow({
  title,
  sub,
  value,
  valueSub,
  pill,
  pillTone,
  onPress,
  onTitlePress,
  last,
  leading,
  trailing,
}: {
  title: string;
  /** ضغط العنوان وحده (يفتح ملف المريض) */
  onTitlePress?: () => void;
  sub?: string;
  value?: string;
  valueSub?: string;
  pill?: string;
  pillTone?: BPillTone;
  onPress?: () => void;
  last?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
}) {
  const dn = useDensity();
  const body = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: dn.rowMin,
        paddingVertical: dn.rowPadV,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: B.line2,
      }}
    >
      {leading}
      <View style={{ flex: 1, minWidth: 0 }}>
        <PatientNameLink name={title} onPress={onTitlePress}>
          <Text w="bold" numberOfLines={1} style={{ fontSize: 16, color: B.ink, lineHeight: 22, textDecorationLine: onTitlePress ? "underline" : "none" }}>
            {title}
          </Text>
        </PatientNameLink>
        {sub ? (
          <Text numberOfLines={1} style={{ fontSize: 14, color: B.muted, lineHeight: 20 }}>
            {sub}
          </Text>
        ) : null}
      </View>
      {value || pill || valueSub ? (
        <View style={{ alignItems: "flex-end", gap: 2 }}>
          {value ? (
            <Text w="bold" numberOfLines={1} style={{ fontSize: 14, color: B.ink }}>
              {value}
            </Text>
          ) : null}
          {valueSub ? (
            <Text numberOfLines={1} style={{ fontSize: 12, color: B.muted }}>
              {valueSub}
            </Text>
          ) : null}
          {pill ? <BPill label={pill} tone={pillTone ?? "gray"} /> : null}
        </View>
      ) : null}
      {trailing}
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityLabel={title}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

/** عنوان حقل */
export function BLabel({ children }: { children: ReactNode }) {
  return (
    <Text w="bold" style={{ fontSize: 14, color: B.ink, marginBottom: 4 }}>
      {children}
    </Text>
  );
}

type BInputProps = TextInputProps & { label?: string; style?: StyleProp<ViewStyle> };

function BInputBase({ label, style, mic, ...rest }: BInputProps & { mic?: ReactNode }) {
  const [focused, setFocused] = useState(false);
  const dn = useDensity();
  const fontScale = useFontScale();
  const { inkColor, bold } = useInputInk();
  return (
    <View style={style}>
      {label ? <BLabel>{label}</BLabel> : null}
      {mic}
      <TextInput
        placeholderTextColor={B.muted}
        accessibilityLabel={label}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={{
          fontFamily: bold ? "Cairo_600SemiBold" : "Cairo_400Regular",
          fontSize: Math.round(15 * fontScale),
          color: inkColor ?? B.ink,
          backgroundColor: B.page,
          minHeight: rest.multiline ? 90 : dn.fieldMin,
          borderRadius: BS.r.field,
          borderWidth: focused ? 2 : 1,
          borderColor: focused ? B.navy : B.line,
          paddingHorizontal: 14,
          paddingVertical: 8,
          textAlign: inputAlign(),
          textAlignVertical: rest.multiline ? "top" : "center",
        }}
      />
    </View>
  );
}

/** نسخة بزر إملاء صوتي: الخطّاف في مكوّن مستقل كي لا تشترك بقية الحقول بأحداث الإملاء */
function BInputDictate(p: BInputProps) {
  const d = useDictate(p.value ?? "", (v) => p.onChangeText?.(v));
  return <BInputBase {...p} mic={d.available ? <MicButton on={d.on} onPress={d.toggle} top={p.label ? -2 : 4} /> : null} />;
}

/** حقل إدخال: ارتفاع ≥48، حدّ 1px، زاوية 14. `dictate` يضيف زر إملاء صوتي (يتطلّب value وonChangeText) */
export function BInput({ dictate, ...p }: BInputProps & { dictate?: boolean }) {
  return dictate ? <BInputDictate {...p} /> : <BInputBase {...p} />;
}

/** صف خيار (عنوان + مفتاح) */
export function BSwitchRow({ title, sub, value, onChange }: { title: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: B.light, borderRadius: BS.r.field + 2, paddingHorizontal: 14, paddingVertical: 8 }}
    >
      <View style={{ flex: 1 }}>
        <Text w="bold" style={{ fontSize: 14, color: B.ink }}>
          {title}
        </Text>
        {sub ? <Text style={{ fontSize: 12, color: B.muted }}>{sub}</Text> : null}
      </View>
      <View style={{ width: 46, height: 26, borderRadius: 13, backgroundColor: value ? B.navy : B.line, padding: 3, alignItems: value ? "flex-end" : "flex-start" }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: B.white }} />
      </View>
    </Pressable>
  );
}

/** شريط تقدّم أفقي للتقارير */
export function BBar({ label, value, max, tone = "navy", valueLabel }: { label: string; value: number; max: number; tone?: "navy" | "accent"; valueLabel?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const fontScale = useFontScale();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 28 }}>
      <Text w="semi" numberOfLines={1} style={{ width: Math.round(84 * fontScale), fontSize: 12, color: B.ink }}>
        {label}
      </Text>
      <View style={{ flex: 1, height: 14, borderRadius: 7, backgroundColor: B.page, overflow: "hidden", flexDirection: "row" }}>
        <View style={{ width: `${Math.round(pct * 100)}%`, height: 14, borderRadius: 7, backgroundColor: tone === "navy" ? B.navy : B.bar2 }} />
      </View>
      {valueLabel ? (
        <Text w="bold" style={{ fontSize: 12, color: B.ink, minWidth: 40 }}>
          {valueLabel}
        </Text>
      ) : null}
    </View>
  );
}

/** حالة فارغة داخل بطاقة */
export function BEmpty({ title, hint, icon = "tooth", actionLabel, onAction }: { title: string; hint?: string; icon?: BentoIconName; actionLabel?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 24, paddingHorizontal: 16, gap: 6, backgroundColor: B.light, borderRadius: BS.r.tile }}>
      <BIcon name={icon} size={BS.icon.lg} />
      <Text w="bold" style={{ fontSize: 16, color: B.ink, textAlign: "center" }}>
        {title}
      </Text>
      {hint ? <Text style={{ fontSize: 14, color: B.muted, textAlign: "center" }}>{hint}</Text> : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: 8, alignSelf: "stretch" }}>
          <BBtn label={actionLabel} onPress={onAction} flex={false} />
        </View>
      ) : null}
    </View>
  );
}

/** تنبيه شريطي (تعارض/تحذير) */
export function BAlert({ text, tone = "warn", onPress }: { text: string; tone?: BPillTone; onPress?: () => void }) {
  const c = pillColors(tone);
  const body = (
    <View style={{ backgroundColor: c.bg, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, minHeight: 36, justifyContent: "center" }}>
      <Text w="bold" style={{ fontSize: 12, color: c.fg }}>
        {text}
      </Text>
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityLabel={text} style={{ alignSelf: "flex-start" }}>
      {body}
    </Pressable>
  ) : (
    <View style={{ alignSelf: "flex-start" }}>{body}</View>
  );
}

/** رابط نصي صغير في الترويسة (الأدوات / المتابعة) */
export function BHeadLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} style={{ minHeight: BS.touch, paddingHorizontal: 12, borderRadius: BS.r.ctl, justifyContent: "center" }}>
      <Text w="semi" style={{ fontSize: 14, color: B.onNavy }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** حقل البحث الموحّد لشاشات القوائم */
export function BSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <BInput value={value} onChangeText={onChange} placeholder="بحث…" accessibilityLabel="بحث" returnKeyType="search" />;
}

/** يطابق نص البحث أيًّا من الحقول، مع توحيد الهمزات والتاء المربوطة */
export function bMatch(q: string, ...fields: (string | number | undefined)[]): boolean {
  const n = normAr(q.trim().toLowerCase());
  return !n || normAr(fields.filter(Boolean).join(" ").toLowerCase()).includes(n);
}

/** حالة التحميل الموحّدة. color: للخلفيات الداكنة أو الملوّنة (بلا صندوق) */
export function BLoading({ label = "جارٍ التحميل…", color }: { label?: string; color?: string }) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} style={[{ alignItems: "center", paddingVertical: 24, paddingHorizontal: 16, gap: 8 }, color ? null : { backgroundColor: B.light, borderRadius: BS.r.tile }]}>
      <ActivityIndicator color={color ?? B.accent} />
      <Text style={{ fontSize: 14, color: color ?? B.muted }}>{label}</Text>
    </View>
  );
}
