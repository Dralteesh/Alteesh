import { View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { Logo } from "@/components/app/Logo";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { AuthForm } from "@/components/auth/AuthForm";
import { Dots } from "./Dots";
import type { SessionLike, Step } from "./constants";

type Props = {
  step: Step;
  session: SessionLike;
  busy: boolean;
  afterAuth: (userId: string) => Promise<void>;
  onContinue: () => void;
  onJoin: () => void;
  onSkip: () => void;
};

export function AccountStep({ step, session, busy, afterAuth, onContinue, onJoin, onSkip }: Props) {
  return (
    <Screen title="أهلًا بك" subtitle="لنجهّز التطبيق لعيادتك">
      <Dots step={step} />
      {session ? (
        <View className="items-center mb-4">
          <Logo size={88} app />
        </View>
      ) : null}
      {session ? (
        <Card>
          <View className="flex-row items-center gap-2 mb-1">
            <Ionicons name="checkmark-circle" size={20} color={Clr.good} />
            <Text w="semi" className="flex-1" numberOfLines={1}>
              {session.user.email}
            </Text>
          </View>
          <Text className="text-muted text-sm mb-3">أنت مسجّل الدخول. تابع لإعداد العيادة.</Text>
          <Button label="متابعة" icon="arrow-back" disabled={busy} onPress={onContinue} />
          <View className="h-2" />
          <Button label="لدي رمز دعوة لعيادة" icon="person-add" variant="ghost" disabled={busy} onPress={onJoin} />
        </Card>
      ) : (
        <>
          <AuthForm
            subtitle="سجّل الدخول لحفظ بيانات عيادتك في السحابة ومزامنتها بين أجهزتك، أو أنشئ حسابًا جديدًا إن كانت أول مرة."
            onAuthenticated={afterAuth}
            onForgot={() => router.push("/account" as never)}
          />
          <View className="h-3" />
          <Button label="لدي رمز دعوة (سكرتارية / طبيب مدعو)" variant="soft" icon="person-add" disabled={busy} onPress={onJoin} />
          <View className="h-2" />
          <Button label="المتابعة بدون حساب" variant="ghost" icon="phone-portrait-outline" disabled={busy} onPress={onSkip} />
          <Text className="text-muted text-xs text-center mt-2 leading-5">
            التطبيق يعمل بدون حساب، وتبقى البيانات على هذا الجهاز. يمكنك ربط حساب لاحقًا من «الحساب والمزامنة».
          </Text>
        </>
      )}
      <View className="h-2" />
      <Button small label="سياسة الخصوصية" variant="ghost" onPress={() => router.push("/privacy" as never)} />
    </Screen>
  );
}
