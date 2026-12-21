import { type ReactNode } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthMascot, type MascotMood } from "@/components/auth/AuthMascot";
import { STRENGTH, strengthOf } from "@/components/auth/passwordStrength";
import { useAuthFlow } from "@/components/auth/useAuthFlow";
import { SHOW_MASCOTS } from "@/components/brand/mascotFlag";
import { Button } from "@/components/ui/Button";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr, UI } from "@/design/ui";

type Props = {
  /** يُستدعى بعد نجاح الدخول/إنشاء الحساب بجلسة فعّالة */
  onAuthenticated: (userId: string) => void | Promise<void>;
  /** «نسيت كلمة المرور؟» (يُمرَّر البريد المكتوب) */
  onForgot: (email: string) => void;
  subtitle?: string;
  footer?: ReactNode;
};

/**
 * نموذج الدخول التفاعلي: شخصية تتابع الكتابة وتغطي عينيها عند كلمة المرور وتتفاعل مع النجاح والخطأ.
 * الدخول في شاشة واحدة مضغوطة، وإنشاء الحساب في خطوتين (البريد ثم كلمة المرور بمؤشر قوة).
 * بعد أول دخول ناجح يُعرض تفعيل الدخول بالبصمة (اختياري).
 */
export function AuthForm({ onAuthenticated, onForgot, subtitle, footer }: Props) {
  const {
    mode, setMode, step, setStep, email, setEmail, password, setPassword, confirm, setConfirm,
    showPw, setShowPw, focus, setFocus, busy, ok, error, setError, fails, quick,
    pwRef, confirmRef, clearError, login, loginWithFingerprint, create, nextStep,
  } = useAuthFlow(onAuthenticated);

  const strength = strengthOf(password);
  const look = Math.max(-1, Math.min(1, (email.length / 22) * 2 - 1));
  const mood: MascotMood = ok
    ? "success"
    : busy
      ? "busy"
      : error
        ? "error"
        : mode === "login"
          ? focus === "password"
            ? showPw
              ? "peek"
              : "password"
            : focus === "email"
              ? "email"
              : "idle"
          : step === 1
            ? focus === "email"
              ? "email"
              : "idle"
            : !password
              ? "idle"
              : strength <= 1
                ? "worried"
                : "happy";

  const welcomeBack = mode === "login" && quick.enabled && !!quick.email;
  const title = mode === "login" ? (welcomeBack ? "مرحبًا من جديد" : "أهلًا بك") : step === 1 ? "حساب جديد" : "اختر كلمة مرور قوية";
  const sub =
    mode === "login"
      ? welcomeBack
        ? quick.email!
        : (subtitle ?? "سجّل الدخول لحفظ بياناتك ومزامنتها بين أجهزتك. التطبيق يعمل بدون حساب أيضًا.")
      : step === 1
        ? "ما بريدك الإلكتروني؟"
        : "بيانات المرضى حساسة، فاختر كلمة يصعب تخمينها.";

  const eyeToggle = (
    <Pressable onPress={() => setShowPw((v) => !v)} hitSlop={10} accessibilityLabel={showPw ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}>
      <Ionicons name={showPw ? "eye-off-outline" : "eye-outline"} size={22} color={Clr.mute} />
    </Pressable>
  );

  return (
    <View>
      <View style={{ alignItems: "center", marginBottom: 12 }}>
        {SHOW_MASCOTS ? <AuthMascot mood={mood} look={look} /> : null}
        <Text w="bold" className="text-2xl mt-2" accessibilityRole="header">
          {title}
        </Text>
        <Text className="text-muted text-center mt-1 px-4" numberOfLines={3}>
          {sub}
        </Text>
      </View>

      <View style={[{ backgroundColor: Clr.surface, borderRadius: 26, padding: 16, borderWidth: 1, borderColor: Clr.line }, UI.shadow.soft]}>
        {mode === "signup" ? (
          <View className="flex-row justify-center gap-2 mb-4" accessibilityLabel={`الخطوة ${step} من 2`}>
            {[1, 2].map((n) => (
              <View key={n} style={{ width: n === step ? 26 : 8, height: 8, borderRadius: 4, backgroundColor: n <= step ? Clr.accent : Clr.line2 }} />
            ))}
          </View>
        ) : null}

        {mode === "login" || step === 1 ? (
          <AuthInput
            icon="mail-outline"
            label="البريد الإلكتروني"
            placeholder="البريد الإلكتروني"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              clearError();
            }}
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => (mode === "login" ? pwRef.current?.focus() : nextStep())}
            onFocus={() => setFocus("email")}
            onBlur={() => setFocus(null)}
            invalid={!!error && mode === "login"}
          />
        ) : null}

        {mode === "login" ? (
          <AuthInput
            icon="key-outline"
            label="كلمة المرور"
            placeholder="كلمة المرور"
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              clearError();
            }}
            secure={!showPw}
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={() => void login()}
            onFocus={() => setFocus("password")}
            onBlur={() => setFocus(null)}
            inputRef={pwRef}
            trailing={eyeToggle}
            invalid={!!error}
          />
        ) : null}

        {mode === "signup" && step === 2 ? (
          <>
            <AuthInput
              icon="key-outline"
              label="كلمة المرور"
              placeholder="كلمة المرور (8 أحرف على الأقل)"
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                clearError();
              }}
              secure={!showPw}
              textContentType="newPassword"
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
              onFocus={() => setFocus("password")}
              onBlur={() => setFocus(null)}
              inputRef={pwRef}
              trailing={eyeToggle}
            />
            <View className="flex-row items-center gap-2 mb-3 -mt-1" accessibilityLabel={`قوة كلمة المرور: ${STRENGTH[strength].label || "فارغة"}`}>
              {[1, 2, 3].map((n) => (
                <View key={n} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: n <= strength ? STRENGTH[strength].color : Clr.line }} />
              ))}
              <Text className="text-xs" style={{ minWidth: 48, color: STRENGTH[strength].color }}>
                {STRENGTH[strength].label}
              </Text>
            </View>
            <AuthInput
              icon="shield-checkmark-outline"
              label="تأكيد كلمة المرور"
              placeholder="أعد كتابة كلمة المرور"
              value={confirm}
              onChangeText={(v) => {
                setConfirm(v);
                clearError();
              }}
              secure={!showPw}
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={() => void create()}
              onFocus={() => setFocus("confirm")}
              onBlur={() => setFocus(null)}
              inputRef={confirmRef}
              invalid={!!confirm && confirm !== password}
            />
          </>
        ) : null}

        {error ? (
          <Text accessibilityRole="alert" className="text-sm text-danger mb-3 text-center">
            {error}
          </Text>
        ) : null}

        {mode === "login" ? (
          <>
            <Button label="دخول" icon="log-in" loading={busy} disabled={busy} onPress={() => void login()} />
            {quick.enabled ? (
              <View className="mt-2">
                <Button label="الدخول بالبصمة" icon="finger-print" variant="soft" disabled={busy} onPress={() => void loginWithFingerprint()} />
              </View>
            ) : null}
            <View className="flex-row items-center justify-between mt-3">
              <Pressable onPress={() => onForgot(email.trim())} hitSlop={8} accessibilityRole="button" className="py-1">
                <Text w={fails > 0 ? "bold" : "regular"} className="text-sm" style={{ color: fails > 0 ? Clr.accent : Clr.mute }}>
                  نسيت كلمة المرور؟
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMode("signup");
                  setStep(1);
                  setError(null);
                  setPassword("");
                }}
                hitSlop={8}
                accessibilityRole="button"
                className="py-1"
              >
                <Text w="semi" className="text-sm" style={{ color: Clr.accent }}>
                  إنشاء حساب جديد
                </Text>
              </Pressable>
            </View>
          </>
        ) : step === 1 ? (
          <>
            <Button label="التالي" icon="arrow-back" onPress={nextStep} />
            <View className="mt-2">
              <Button
                label="لدي حساب"
                variant="ghost"
                onPress={() => {
                  setMode("login");
                  setError(null);
                }}
              />
            </View>
          </>
        ) : (
          <>
            <Button label="إنشاء الحساب" icon="person-add" loading={busy} disabled={busy} onPress={() => void create()} />
            <View className="mt-2">
              <Button
                label="رجوع"
                variant="ghost"
                onPress={() => {
                  setStep(1);
                  setError(null);
                }}
              />
            </View>
          </>
        )}
      </View>
      {footer}
    </View>
  );
}
