import { useInputInk } from "@/hooks/useInputInk";
import { effectiveUiMode } from "@/lib/launchHidden";
import { Clr } from "@/design/ui";
import { useState, type ReactNode } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { Text, useFontScale } from "@/components/ui/Text";
import { PL } from "@/design/planner";
import { inputAlign } from "@/lib/rtl";
import { useSettings } from "@/store/useSettings";
import { B, BS } from "@/design/bento";
import { useBento } from "@/hooks/useBento";
import { useDensity } from "@/hooks/useDensity";

type Props = TextInputProps & {
  label?: string;
  hint?: string;
  /** رسالة خطأ تحت الحقل مع إطار أحمر */
  error?: string;
};

/** حقل إدخال بعنوان */
export function Field({ label, hint, error, style, onFocus, onBlur, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  const pl = effectiveUiMode(useSettings((s) => s.uiMode)) === "planner";
  const bento = useBento();
  const dn = useDensity();
  const fontScale = useFontScale();
  const { inkColor, bold } = useInputInk();
  return (
    <View style={{ marginBottom: dn.fieldGap }}>
      {label ? (
        <Text w={bento ? "bold" : "semi"} className="text-sm text-slate-600" style={bento ? { color: B.ink, fontSize: 13, marginBottom: dn.labelGap } : { marginBottom: dn.labelGap }}>
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={bento ? B.muted : pl ? PL.muted : Clr.faint}
        accessibilityLabel={label}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          {
            fontFamily: "Cairo_400Regular",
            fontSize: Math.round((bento ? 15 : 16) * fontScale),
            ...(bento && bold ? { fontFamily: "Cairo_600SemiBold" } : null),
            color: bento ? (inkColor ?? B.ink) : pl ? PL.navy : Clr.ink,
            backgroundColor: bento ? B.page : pl ? PL.white : Clr.surface2,
            borderWidth: focused || error ? 2 : 1,
            borderColor: error ? Clr.bad : focused ? (bento ? B.navy : pl ? PL.blue : "#6366F1") : bento ? B.line : pl ? PL.border : Clr.line,
            borderRadius: bento ? BS.r.field : 12,
            paddingHorizontal: 14,
            paddingVertical: bento ? 8 : 10,
            textAlign: inputAlign(),
            minHeight: rest.multiline ? 90 : bento ? dn.fieldMin : undefined,
            textAlignVertical: rest.multiline ? "top" : "center",
          },
          style,
        ]}
      />
      {error ? (
        <Text accessibilityRole="alert" className="text-xs text-danger mt-1">
          {error}
        </Text>
      ) : hint ? (
        <Text className="text-xs text-muted mt-1">{hint}</Text>
      ) : null}
    </View>
  );
}

/** صف بعنوان لأي محتوى (مثل مجموعة Chips) */
export function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  const bento = useBento();
  const dn = useDensity();
  return (
    <View style={{ marginBottom: dn.fieldGap }}>
      <Text w={bento ? "bold" : "semi"} className="text-sm text-slate-600" style={bento ? { color: B.ink, fontSize: 13, marginBottom: dn.labelGap } : { marginBottom: dn.labelGap }}>
        {label}
      </Text>
      {children}
    </View>
  );
}
