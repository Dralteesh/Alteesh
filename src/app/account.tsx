import { Chip } from "@/components/ui/Chip";
import { DAYS_SHORT } from "@/constants/arabic";
import { useDevice } from "@/store/settings/useDevice";
import { toast } from "@/store/ui/useToast";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { SettingsButton } from "@/components/ui/SettingsButton";
import { AccountExtras } from "@/components/settings/AccountExtras";
import { EraseDeviceSection } from "@/components/settings/EraseDeviceCard";
import { DeleteAccountSection, DeletionBanner, useDeletionDue } from "@/components/settings/DeleteAccountCard";
import { AuthForm } from "@/components/auth/AuthForm";
import { Screen } from "@/components/ui/Screen";
import { Skull, type SkullMood } from "@/components/brand/Skull";
import { SHOW_MASCOTS } from "@/components/brand/mascotFlag";
import { Section } from "@/components/ui/Section";
import { Text } from "@/components/ui/Text";
import { countPending, getOwner, setOwner, wipeLocal } from "@/lib/sync/cloudSync";
import { clearLocalClinic, getLocalClinic, useOrg } from "@/lib/account/clinicOrg";
import { runSync } from "@/lib/sync/syncRunner";
import { PhotoSyncCard } from "@/components/settings/PhotoSyncCard";
import { router } from "expo-router";
import { supabase } from "@/lib/sync/supabase";
import { useAuth } from "@/store/account/useAuth";
import { useVisibleConflicts } from "@/hooks/schedule/useVisibleConflicts";

const STATUS_LABEL = {
  idle: "جاهز",
  syncing: "جارٍ المزامنة…",
  ok: "تمت المزامنة",
  error: "فشلت المزامنة",
} as const;

/** حالة الجمجمة من حالة المزامنة: تفكّر أثناءها، تحتفل عند نجاحها، وتحزن عند الفشل */
const SYNC_MOOD: Record<keyof typeof STATUS_LABEL, SkullMood> = { idle: "idle", syncing: "thinking", ok: "celebrate", error: "offline" };

export default function AccountScreen() {
  const session = useAuth((s) => s.session);
  const status = useAuth((s) => s.syncStatus);
  const lastSyncAt = useAuth((s) => s.lastSyncAt);
  const syncError = useAuth((s) => s.syncError);
  const setSync = useAuth((s) => s.setSync);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  // استعادة كلمة المرور برمز يصل بالبريد: none → أدخل البريد → أدخل الرمز وكلمة المرور الجديدة
  const [reset, setReset] = useState<"none" | "email" | "code">("none");
  const [code, setCode] = useState("");
  // الاحتفال قصير (نحو 3 ثوانٍ) ثم تبقى مبتسمة، كي لا تدور حركة بلا نهاية
  const [party, setParty] = useState(false);
  useEffect(() => {
    if (status !== "ok") return setParty(false);
    setParty(true);
    const t = setTimeout(() => setParty(false), 3000);
    return () => clearTimeout(t);
  }, [status]);

  // التغييرات المحلية التي لم تُرفع بعد (تُحسب بعد كل مزامنة وعند فتح الشاشة)
  const [pending, setPending] = useState<number | null>(null);
  const uid = session?.user.id;
  useEffect(() => {
    if (!uid || status === "syncing") return;
    let off = false;
    countPending(uid, useOrg.getState().active()?.id ?? null)
      .then((n) => !off && setPending(n))
      .catch(() => !off && setPending(null));
    return () => {
      off = true;
    };
  }, [uid, status, lastSyncAt]);

  const conflicts = useVisibleConflicts();
  // حذف الحساب: موعد الحذف النهائي إن كان مجدولًا (يظهر معه زر التراجع)
  const { due, setDue } = useDeletionDue(uid);

  const claimDevice = async (userId: string) => {
    const owner = await getOwner();
    if (owner && owner !== userId) {
      // تغييرات الحساب السابق التي لم تُرفع ستضيع مع المسح: نخبر المستخدم بعددها قبل أن يؤكد
      // بعد الخروج تُفرَّغ العيادة النشطة من الذاكرة، فنقرأ معرّف العيادة المحفوظ مع بيانات الجهاز
      const lost = await getLocalClinic().then((cid) => countPending(owner, cid)).catch(() => 0);
      Alert.alert(
        "حساب مختلف",
        `هذا الجهاز يحتوي بيانات حساب آخر. للمتابعة ستُحذف بيانات الجهاز المحلية ويُحمَّل محتوى هذا الحساب.${lost > 0 ? `\n\nتنبيه: فيه ${lost} تغيير للحساب السابق لم يُرفع بعد وسيضيع. إن أردت إنقاذه اضغط «إلغاء»، ثم ادخل بالحساب السابق وزامن، أو صدّر نسخة احتياطية أولًا.` : ""}`,
        [
          { text: "إلغاء", style: "cancel", onPress: () => supabase.auth.signOut() },
          {
            text: "متابعة",
            style: "destructive",
            onPress: async () => {
              wipeLocal();
              useOrg.getState().reset();
              await clearLocalClinic();
              await setOwner(userId);
              syncNow(userId);
            },
          },
        ],
      );
      return;
    }
    await setOwner(userId);
    syncNow(userId);
  };

  const syncNow = async (userId: string) => {
    setSync({ syncStatus: "syncing", syncError: null });
    try {
      await runSync(userId, true);
      setSync({ syncStatus: "ok", lastSyncAt: Date.now() });
    } catch (e: any) {
      setSync({ syncStatus: "error", syncError: e?.message ?? "تعذّرت المزامنة" });
    }
  };

  const sendResetCode = async () => {
    if (!email.trim()) {
      toast("أدخل بريد حسابك أولًا.", "warn");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (error) throw error;
      setReset("code");
      toast("أرسلنا رمز استعادة إلى بريدك. أدخله مع كلمة المرور الجديدة.", "warn");
    } catch (e: any) {
      Alert.alert("تعذّر الإرسال", e?.message ?? "حدث خطأ غير متوقع");
    } finally {
      setBusy(false);
    }
  };

  const confirmReset = async () => {
    if (code.trim().length < 6 || password.length < 8) {
      toast("أدخل الرمز المكوّن من أرقام وكلمة مرور جديدة من 8 أحرف على الأقل.", "warn");
      return;
    }
    setBusy(true);
    try {
      const v = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "recovery" });
      if (v.error) throw v.error;
      const u = await supabase.auth.updateUser({ password });
      if (u.error) throw u.error;
      const userId = v.data.session?.user.id;
      setPassword("");
      setCode("");
      setReset("none");
      if (userId) await claimDevice(userId);
    } catch (e: any) {
      Alert.alert("تعذّر التغيير", e?.message ?? "الرمز غير صحيح أو منتهٍ");
    } finally {
      setBusy(false);
    }
  };

  if (!session && reset !== "none") {
    return (
      <Screen title="استعادة كلمة المرور" back>
        <Card>
          <Field
            label="البريد الإلكتروني"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={reset === "email"}
          />
          {reset === "code" ? (
            <>
              <Field label="الرمز المرسل إلى بريدك" value={code} onChangeText={setCode} keyboardType="number-pad" autoCapitalize="none" />
              <Field label="كلمة المرور الجديدة" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
              <Button label="تغيير كلمة المرور" icon="key" disabled={busy} onPress={confirmReset} />
              <View className="h-2" />
              <Button label="إعادة إرسال الرمز" variant="outline" disabled={busy} onPress={sendResetCode} />
            </>
          ) : (
            <Button label="إرسال الرمز" icon="mail" disabled={busy} onPress={sendResetCode} />
          )}
          <View className="h-2" />
          <Button label="رجوع" variant="ghost" onPress={() => setReset("none")} />
        </Card>
      </Screen>
    );
  }

  if (!session) {
    return (
      <Screen title="الحساب" subtitle="تسجيل الدخول والمزامنة" back right={<SettingsButton />}>
        <AuthForm
          onAuthenticated={claimDevice}
          onForgot={(em) => {
            if (em) setEmail(em);
            setReset("email");
          }}
        />
        <View className="h-4" />
        <Section title="الأمان والنسخ الاحتياطي" badge="قفل التطبيق، تصدير، استعادة" defaultOpen={false}>
          <AccountExtras />
        </Section>
        <EraseDeviceSection />
      </Screen>
    );
  }

  return (
    <Screen title="الحساب والأمان" subtitle="تسجيل الدخول، المزامنة، القفل، النسخ الاحتياطي" back right={<SettingsButton />}>
      <DeletionBanner
        due={due}
        onUndone={() => {
          setDue(null);
          void syncNow(session.user.id);
        }}
      />
      {due ? <View className="h-3" /> : null}
      {session ? <PhotoSyncCard userId={session.user.id} /> : null}

      <Card>
        {SHOW_MASCOTS ? (
          <View className="items-center mb-2">
            <Skull mood={status === "ok" && !party ? "happy" : SYNC_MOOD[status]} size={110} />
          </View>
        ) : null}
        <Text w="semi">{session.user.email}</Text>
        <Text className="text-muted text-sm mt-1">
          {STATUS_LABEL[status]}
          {lastSyncAt ? ` • ${new Date(lastSyncAt).toLocaleTimeString("ar")}` : ""}
        </Text>
        {pending != null ? (
          <Text className="text-muted text-sm mt-1">
            {pending === 0 ? "لا تغييرات معلّقة" : `تغييرات معلّقة لم تُرفع: ${pending}`}
          </Text>
        ) : null}
        {conflicts.length > 0 ? (
          <View className="mt-2">
            <Button label={`تعارضات المزامنة (${conflicts.length})`} variant="soft" small icon="sync" onPress={() => router.push("/sync-conflicts" as never)} />
          </View>
        ) : null}
        {syncError ? <Text className="text-danger text-sm mt-1">{syncError}</Text> : null}
        <View className="h-3" />
        <Button
          label="مزامنة الآن"
          icon="sync"
          disabled={status === "syncing"}
          onPress={() => syncNow(session.user.id)}
        />
        <View className="h-2" />
        <AutoSyncDay />
        <View className="h-2" />
        <Button label="العيادة والأعضاء" icon="people" variant="outline" onPress={() => router.push("/clinic-members" as never)} />
        <View className="h-2" />
        <Button
          label="تسجيل الخروج"
          variant="danger"
          icon="log-out"
          onPress={() => supabase.auth.signOut()}
        />
      </Card>
      <Text className="text-muted text-xs mt-3">
        بعد الخروج تبقى بيانات هذا الجهاز كما هي. إن دخل حساب آخر سيُطلب تأكيد استبدالها.
      </Text>
      <AccountExtras />
      {due ? null : <DeleteAccountSection userId={session.user.id} email={session.user.email ?? ""} pending={pending} />}
    </Screen>
  );
}

/** يوم المزامنة الأسبوعية التلقائية الذي يختاره الطبيب */
function AutoSyncDay() {
  const day = useDevice((s) => s.autoSyncDay);
  const set = useDevice((s) => s.set);
  return (
    <View className="mb-1">
      <Text w="semi" className="mb-1.5">يوم المزامنة التلقائية</Text>
      <View className="flex-row flex-wrap gap-1.5">
        <Chip label="بدون" selected={day === undefined} onPress={() => set({ autoSyncDay: undefined })} />
        {DAYS_SHORT.map((label, i) => (
          <Chip key={label} label={label} selected={day === i} onPress={() => set({ autoSyncDay: i, lastAutoSyncAt: undefined })} />
        ))}
      </View>
    </View>
  );
}
