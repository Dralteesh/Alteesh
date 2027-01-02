import { useState, type ReactNode, type RefObject } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { inputAlign } from "@/lib/platform/rtl";

type InputProps = Pick<
  TextInputProps,
  "value" | "onChangeText" | "placeholder" | "keyboardType" | "autoCapitalize" | "textContentType" | "returnKeyType" | "onSubmitEditing" | "autoCorrect"
> & {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  secure?: boolean;
  trailing?: ReactNode;
  invalid?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  inputRef?: RefObject<TextInput | null>;
};

/** حقل على شكل كبسولة بأيقونة (مثل شاشة الدب) مع إطار عند التركيز والخطأ */
export function AuthInput({ icon, label, secure, trailing, invalid, onFocus, onBlur, inputRef, ...rest }: InputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        height: 54,
        borderRadius: 27,
        paddingHorizontal: 16,
        marginBottom: 12,
        backgroundColor: Clr.surface2,
        borderWidth: 2,
        borderColor: invalid ? Clr.bad : focused ? Clr.accent : Clr.line,
      }}
    >
      <Ionicons name={icon} size={20} color={focused ? Clr.accent : Clr.faint} />
      <TextInput
        ref={inputRef}
        {...rest}
        accessibilityLabel={label}
        secureTextEntry={secure}
        autoCapitalize={rest.autoCapitalize ?? "none"}
        autoCorrect={false}
        placeholderTextColor={Clr.faint}
        onFocus={() => {
          setFocused(true);
          onFocus?.();
        }}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
        style={{ flex: 1, fontFamily: "Cairo_400Regular", fontSize: 16, color: Clr.ink, textAlign: inputAlign(), paddingVertical: 0 }}
      />
      {trailing}
    </View>
  );
}
