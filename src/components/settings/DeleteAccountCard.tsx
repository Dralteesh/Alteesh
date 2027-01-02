import { toast } from "@/store/ui/useToast";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { accountDeletionDue, cancelAccountDeletion, listMembers, orgError, requestAccountDeletion, useOrg } from "@/lib/account/clinicOrg";
import { BackupNotice, finishErase } from "@/components/settings/EraseDeviceCard";
import { eraseAllDeviceData } from "@/lib/data/eraseAll";
import { CONFIRM_WORD, daysLeft, impactLines, isConfirmWord, transferCandidates, type Candidate } from "@/lib/account/accountDeletion";
import { supabase } from "@/lib/sync/supabase";

/** موعد الحذف النهائي لحسابي (null = الحساب غير مجدول للحذف). فشل الجلب = غير مجدول دون إزعاج */
export function useDeletionDue(uid: string | undefined) {
  const [due, setDue] = useState<string | null>(null);
  useEffect(() => {
    if (!uid) return setDue(null);
    let off = false;
    accountDeletionDue()
      .then((d) => !off && setDue(d))
      .catch(() => !off && setDue(null));
    return () => {
      off = true;
    };
  }, [uid]);
  return { due, setDue };
}

/** لافتة «حسابك مجدول للحذف» مع زر التراجع. لا تظهر إن لم يكن الحساب مجدولًا */
export function DeletionBanner({ due, onUndone }: { due: string | null; onUndone: () => void }) {
  const [busy, setBusy] = useState(false);
  if (!due) return null;
  const days = daysLeft(due);
  const undo = async () => {
    setBusy(true);
    try {
      await cancelAccountDeletion();
      toast("أُلغي حذف حسابك.", "success");
      onUndone();
    } catch (e) {
      Alert.alert("تعذّر التراجع", orgError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <Text w="bold" className="text-danger">
        حسابك مجدول للحذف
      </Text>
      <Text className="text-muted text-sm mt-1">
        {days != null ? `يتبقى ${days} يومًا على الحذف النهائي لحسابك وبياناته.` : "حسابك مجدول للحذف النهائي."} يمكنك التراجع الآن. العيادات المؤرشفة تعود، أما ما نُقل لطبيب آخر فلا يعود.
      </Text>
      <View className="h-3" />
      <Button label="تراجع عن الحذف" icon="refresh" loading={busy} disabled={busy} onPress={undo} />
    </Card>
  );
}

type Props = { userId: string; email: string; pending: number | null };

/** زر «حذف الحساب والبيانات»: خطوتان. (1) شرح الأثر واختيار الطبيب الوارث للمالك. (2) كتابة كلمة التأكيد */
export function DeleteAccountSection({ userId, email, pending }: Props) {
  const clinics = useOrg((s) => s.clinics);
  const activeId = useOrg((s) => s.activeId);
  // عيادتي التي قد تُنقل: النشطة إن كنت مالكها، وإلا أول عيادة أملكها
  const owned = clinics.filter((c) => c.role === "owner" && c.ownerId === userId);
  const mine = owned.find((c) => c.id === activeId) ?? owned[0] ?? null;
  const other = clinics.find((c) => c.role !== "owner") ?? null;
  const clinic = mine ?? other;

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);

  const open = useCallback(async () => {
    setStep(1);
    setPick(null);
    setWord("");
    setCandidates(null);
    if (!mine) return setCandidates([]);
    try {
      setCandidates(transferCandidates(await listMembers(mine.id), userId));
    } catch {
      // تعذّر جلب الأعضاء: نكمل بخيار الأرشفة فقط
      setCandidates([]);
    }
  }, [mine, userId]);

  const close = () => {
    if (!busy) setStep(0);
  };

  const run = async () => {
    if (!isConfirmWord(word) || busy) return;
    setBusy(true);
    try {
      const due = await requestAccountDeletion(pick);
      // الطلب نجح على الخادم: نمسح الجهاز كاملًا (G1: يشمل حالة المزامنة، فيسحب التراجع القادم كل شيء) ثم نخرج
      await eraseAllDeviceData();
      setStep(0);
      await supabase.auth.signOut();
      const days = daysLeft(due);
      Alert.alert(
        "تم طلب حذف الحساب",
        `مُسحت بيانات هذا الجهاز. بيانات حسابك محفوظة ${days != null ? `${days} يومًا` : "مدة المهلة"} ثم تُحذف نهائيًا. للتراجع سجّل الدخول وافتح «الحساب والأمان».`,
        [{ text: "حسنًا", onPress: () => void finishErase() }],
      );
    } catch (e) {
      Alert.alert("تعذّر طلب الحذف", `لم يتغيّر شيء في حسابك ولا في بيانات الجهاز.\n${orgError(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const transferName = candidates?.find((c) => c.uid === pick)?.name;
  const lines = impactLines({
    role: mine ? "owner" : other ? "member" : "none",
    clinicName: clinic?.name,
    transferName,
    ownedCount: owned.length,
    pending,
  });

  return (
    <>
      <View className="h-4" />
      <Card>
        <Text w="semi">حذف الحساب والبيانات</Text>
        <Text className="text-muted text-sm mt-1">لك حق حذف حسابك. تُمسح بيانات الجهاز فورًا، وبيانات السحابة بعد مهلة تستطيع التراجع خلالها.</Text>
        <View className="h-3" />
        <Button label="حذف الحساب والبيانات" icon="trash" variant="danger" onPress={open} />
      </Card>

      <Sheet visible={step > 0} onClose={close} title={step === 1 ? "ماذا سيحدث عند الحذف؟" : "تأكيد أخير"}>
        {step === 1 ? (
          <>
            {lines.map((l) => (
              <Text key={l} className="text-sm mb-2">
                • {l}
              </Text>
            ))}
            {mine ? (
              <View className="mt-2">
                <Text w="semi" className="mb-2">
                  لمن تنتقل ملكية «{mine.name}»؟
                </Text>
                {candidates == null ? (
                  <ActivityIndicator />
                ) : (
                  <View className="flex-row flex-wrap gap-2">
                    <Chip label="لا أحد: أرشفة العيادة" selected={pick === null} onPress={() => setPick(null)} />
                    {candidates.map((c) => (
                      <Chip key={c.uid} label={c.name} selected={pick === c.uid} onPress={() => setPick(c.uid)} />
                    ))}
                  </View>
                )}
                {candidates && candidates.length === 0 ? (
                  <Text className="text-muted text-xs mt-2">لا يوجد طبيب آخر في العيادة. أضف طبيبًا من «العيادة والأعضاء» إن أردت نقلها إليه بدل الأرشفة.</Text>
                ) : null}
              </View>
            ) : null}
            <View className="h-3" />
            <BackupNotice />
            <Button label="متابعة" variant="danger" disabled={mine != null && candidates == null} onPress={() => setStep(2)} />
            <View className="h-2" />
            <Button label="إلغاء" variant="ghost" onPress={close} />
          </>
        ) : (
          <>
            <Text className="text-sm mb-3">
              ستُحذف بيانات حسابك ({email}). للتأكيد اكتب «{CONFIRM_WORD}» ثم اضغط الزر.
            </Text>
            <Field label={`اكتب: ${CONFIRM_WORD}`} value={word} onChangeText={setWord} autoCapitalize="none" autoCorrect={false} />
            <Button label="احذف حسابي" variant="danger" icon="trash" loading={busy} disabled={!isConfirmWord(word) || busy} onPress={run} />
            <View className="h-2" />
            <Button label="رجوع" variant="ghost" disabled={busy} onPress={() => setStep(1)} />
          </>
        )}
      </Sheet>
    </>
  );
}
