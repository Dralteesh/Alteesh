import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { Dots } from "./Dots";
import type { SessionLike, Step } from "./constants";

type Props = {
  step: Step;
  session: SessionLike;
  busy: boolean;
  joinCode: string;
  setJoinCode: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  onRun: (mode?: "in" | "up") => void;
  onBack: () => void;
};

export function JoinStep({ step, session, busy, joinCode, setJoinCode, email, setEmail, password, setPassword, onRun, onBack }: Props) {
  return (
    <Screen title="الانضمام إلى عيادة" subtitle="بدعوة من مالك العيادة">
      <Dots step={step} />
      <Card>
        <Text className="text-muted mb-3 leading-6">
          اطلب من مالك العيادة رمز دعوة (من «العيادة والأعضاء» في تطبيقه). تحصل على دورك وبيانات العيادة تلقائيًا، فلا تحتاج لإعداد عيادة جديدة.
        </Text>
        <Field
          label="رمز الدعوة"
          value={joinCode}
          onChangeText={(t: string) => setJoinCode(t.toUpperCase())}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        {session ? (
          <>
            <Text className="text-xs text-muted mb-3" numberOfLines={1}>
              الحساب: {session.user.email}
            </Text>
            <Button label="انضمام" icon="enter" disabled={busy} onPress={() => onRun()} />
          </>
        ) : (
          <>
            <Field
              label="البريد الإلكتروني"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
            />
            <Field
              label="كلمة المرور"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              textContentType="password"
              hint="8 أحرف على الأقل"
            />
            <Button label="إنشاء حساب والانضمام" icon="person-add" disabled={busy} onPress={() => onRun("up")} />
            <View className="h-2" />
            <Button label="لدي حساب — دخول والانضمام" icon="log-in" variant="outline" disabled={busy} onPress={() => onRun("in")} />
          </>
        )}
      </Card>
      <View className="h-3" />
      <Button label="رجوع" variant="ghost" onPress={onBack} />
    </Screen>
  );
}
