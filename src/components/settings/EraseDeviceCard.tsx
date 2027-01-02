import { router } from "expo-router";
import { useState } from "react";
import { Alert, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { eraseAllDeviceData, reloadApp } from "@/lib/data/eraseAll";
import { ERASE_WORD, backupNotice, eraseDeviceLines, isEraseWord } from "@/lib/data/eraseModel";
import { useDevice } from "@/store/settings/useDevice";

/** تنبيه النسخة الاحتياطية قبل أي حذف: يحمرّ إن لم تُؤخذ نسخة أو مرّ عليها أسبوع */
export function BackupNotice() {
  const last = useDevice((s) => s.lastBackupAt);
  const n = backupNotice(last);
  return <Text className={`text-sm mb-2 ${n.warn ? "text-danger" : "text-muted"}`}>{n.text} خذ نسخة من «الأمان والنسخ الاحتياطي» في هذه الشاشة قبل أن تتابع.</Text>;
}

/** بعد المسح: إعادة تشغيل التطبيق ليبدأ كأول مرة، وإلا نوجّه إلى الإعداد الأولي */
export async function finishErase() {
  if (!(await reloadApp())) router.replace("/onboarding" as never);
}

/** «مسح بيانات هذا الجهاز» للوضع المحلي (بلا حساب): خطوتان مع كلمة تأكيد */
export function EraseDeviceSection() {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!isEraseWord(word) || busy) return;
    setBusy(true);
    try {
      const { failed } = await eraseAllDeviceData();
      setStep(0);
      Alert.alert(
        failed.length ? "اكتمل المسح مع تنبيه" : "تم مسح بيانات الجهاز",
        failed.length ? `تعذّر جزء من التنظيف (${failed.join("، ")}). أعد تشغيل التطبيق ثم كرّر المسح للتأكد.` : "سيُعاد تشغيل التطبيق الآن.",
        [{ text: "حسنًا", onPress: () => void finishErase() }],
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <View className="h-4" />
      <Card>
        <Text w="semi">مسح بيانات هذا الجهاز</Text>
        <Text className="text-muted text-sm mt-1">يحذف كل ما خزّنه التطبيق على هذا الجهاز نهائيًا. لا يوجد حساب سحابي مرتبط به.</Text>
        <View className="h-3" />
        <Button label="مسح بيانات الجهاز" icon="trash" variant="danger" onPress={() => { setWord(""); setStep(1); }} />
      </Card>
      <Sheet visible={step > 0} onClose={() => !busy && setStep(0)} title={step === 1 ? "ماذا سيُمسح؟" : "تأكيد أخير"}>
        {step === 1 ? (
          <>
            {eraseDeviceLines().map((l) => (
              <Text key={l} className="text-sm mb-2">• {l}</Text>
            ))}
            <BackupNotice />
            <Button label="متابعة" variant="danger" onPress={() => setStep(2)} />
            <View className="h-2" />
            <Button label="إلغاء" variant="ghost" onPress={() => setStep(0)} />
          </>
        ) : (
          <>
            <Text className="text-sm mb-3">لا رجعة بعد هذه الخطوة. للتأكيد اكتب «{ERASE_WORD}» ثم اضغط الزر.</Text>
            <Field label={`اكتب: ${ERASE_WORD}`} value={word} onChangeText={setWord} autoCapitalize="none" autoCorrect={false} />
            <Button label="امسح كل شيء" variant="danger" icon="trash" loading={busy} disabled={!isEraseWord(word) || busy} onPress={run} />
            <View className="h-2" />
            <Button label="رجوع" variant="ghost" disabled={busy} onPress={() => setStep(1)} />
          </>
        )}
      </Sheet>
    </>
  );
}
