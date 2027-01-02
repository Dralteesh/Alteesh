import { toast } from "@/store/ui/useToast";
import { Clr } from "@/design/ui";
import { useState } from "react";
import { Alert, Switch, View } from "react-native";
import { Pressable } from "@/components/ui/Press";
import * as LocalAuthentication from "expo-local-authentication";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { LOCK_DELAYS, normalizeLockDelay } from "@/lib/security/lockPolicy";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { applyBackup, decryptPicked, exportBackup, pickBackup, rotateBackupPassword } from "@/lib/backups/backup";
import { Field } from "@/components/ui/Field";
import { PhotoBackupCard } from "@/components/settings/PhotoBackupCard";
import { PerfCard } from "@/components/settings/PerfCard";
import type { Backup } from "@/lib/backups/backupFormat";
import { backupCounts, formatReport, inspectBackupText } from "@/lib/backups/backupFormat";
import { useDevice } from "@/store/settings/useDevice";

const DAY = 86_400_000;

function ago(ts?: number): string {
  if (!ts) return "لم تؤخذ نسخة بعد";
  const d = Math.floor((Date.now() - ts) / DAY);
  return d <= 0 ? "اليوم" : d === 1 ? "أمس" : `منذ ${d} يومًا`;
}

export function SecurityContent() {
  const lockEnabled = useDevice((s) => s.lockEnabled);
  const lockDelay = useDevice((s) => normalizeLockDelay(s.lockDelaySec));
  const secureScreens = useDevice((s) => s.secureScreens !== false);
  const hideClinicOnLock = useDevice((s) => s.hideClinicOnLock !== false);
  const lastBackupAt = useDevice((s) => s.lastBackupAt);
  const perfDev = useDevice((s) => s.perfDev === true);
  const setDevice = useDevice((s) => s.set);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState("");
  const [encText, setEncText] = useState<string | null>(null);
  const [restorePw, setRestorePw] = useState("");
  const [newPw, setNewPw] = useState("");
  /** الملف المشفّر المختار للتجربة فقط (لا استعادة) */
  const [trial, setTrial] = useState(false);

  const toggleLock = async (v: boolean) => {
    if (!v) return setDevice({ lockEnabled: false });
    const hw = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (!hw || (!enrolled && level === LocalAuthentication.SecurityLevel.NONE)) {
      toast("فعّل بصمة أو رمزًا/نمطًا لشاشة القفل من إعدادات الهاتف أولًا، ثم أعد المحاولة.", "warn");
      return;
    }
    // نتأكد أنك تستطيع الفتح قبل التفعيل حتى لا تُقفل خارج تطبيقك
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: "أكّد هويتك لتفعيل القفل", cancelLabel: "إلغاء" });
    if (r.success) setDevice({ lockEnabled: true });
  };

  const runExport = async (password?: string) => {
    setBusy(true);
    try {
      // نترك الواجهة ترسم حالة الانتظار قبل اشتقاق المفتاح (يستغرق ثوانيَ)
      await new Promise((r) => setTimeout(r, 60));
      const err = await exportBackup(password);
      if (err) Alert.alert("تعذّر التصدير", err);
    } catch (e) {
      Alert.alert("تعذّر التصدير", String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const doExport = () => {
    if (pw && pw.length < 8) return toast("استعمل 8 أحرف على الأقل (الأفضل عبارة طويلة).", "warn");
    if (pw) return void runExport(pw);
    Alert.alert(
      "تصدير بلا تشفير؟",
      "الملف سيحوي بيانات المرضى مكشوفة لمن يحصل عليه. اكتب كلمة مرور للنسخة لتشفيره، أو تابع دونها.",
      [
        { text: "إلغاء", style: "cancel" },
        { text: "تصدير غير مشفّر", style: "destructive", onPress: () => void runExport() },
      ],
    );
  };

  const confirmRestore = (b: Backup) => {
    const date = b.exportedAt && new Date(b.exportedAt).getTime() > 0 ? new Date(b.exportedAt).toLocaleDateString("ar-SY") : "غير معروف";
    const lines = backupCounts(b).filter((c) => c.n > 0).map((c) => `${c.label}: ${c.n}`).join(" • ") || "نسخة فارغة";
    Alert.alert(
      "استعادة النسخة؟",
      `تاريخ النسخة: ${date}\n${lines}\n\nستُستبدل بيانات هذا الهاتف بالكامل بمحتوى النسخة. وإن كنت مسجّلًا للدخول فستُزامَن النتيجة مع حسابك (أي شيء أحدث من النسخة سيُحذف من السحابة أيضًا).`,
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "استعادة",
          style: "destructive",
          onPress: () => {
            applyBackup(b);
            setEncText(null);
            setRestorePw("");
            toast("استُعيدت البيانات من النسخة.", "warn");
          },
        },
      ],
    );
  };

  /** تجربة نسخة: تقرير فقط، بلا أي كتابة فوق البيانات */
  const showTrial = (text: string) => {
    const r = inspectBackupText(text);
    Alert.alert("نتيجة تجربة النسخة", formatReport(r));
  };

  const doRestore = async (asTrial = false) => {
    setBusy(true);
    try {
      const res = await pickBackup();
      if (res.canceled) return;
      if (res.encryptedText) {
        setTrial(asTrial);
        setEncText(res.encryptedText);
        return;
      }
      if (asTrial) {
        if (res.text) showTrial(res.text);
        else Alert.alert("تعذّرت القراءة", res.error ?? "تعذّرت قراءة الملف.");
        return;
      }
      if (res.error || !res.backup) return Alert.alert("ملف غير صالح", res.error ?? "تعذّرت قراءة الملف.");
      confirmRestore(res.backup);
    } catch (e) {
      Alert.alert("تعذّرت الاستعادة", String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const doDecrypt = async () => {
    if (!encText || !restorePw) return;
    setBusy(true);
    try {
      await new Promise((r) => setTimeout(r, 60));
      const res = decryptPicked(encText, restorePw);
      if (trial) {
        // خطأ كلمة المرور لا نص فيه؛ غير ذلك يُفحص النص كاملًا
        if (res.text) {
          showTrial(res.text);
          setEncText(null);
          setRestorePw("");
          setTrial(false);
        } else Alert.alert("تعذّر فك التشفير", res.error ?? "تعذّرت قراءة الملف.");
        return;
      }
      if (res.error || !res.backup) return Alert.alert("تعذّر فك التشفير", res.error ?? "تعذّرت قراءة الملف.");
      confirmRestore(res.backup);
    } finally {
      setBusy(false);
    }
  };

  const doRotate = async () => {
    if (!encText || !restorePw || !newPw) return;
    setBusy(true);
    try {
      await new Promise((r) => setTimeout(r, 60));
      const err = await rotateBackupPassword(encText, restorePw, newPw);
      if (err) return Alert.alert("تعذّر تغيير الكلمة", err);
      toast("حُفظت النسخة بالكلمة الجديدة. احذف الملف القديم.", "success");
      setEncText(null);
      setRestorePw("");
      setNewPw("");
      setTrial(false);
    } catch (e) {
      Alert.alert("تعذّر تغيير الكلمة", String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const stale = !lastBackupAt || Date.now() - lastBackupAt > 7 * DAY;

  return (
    <>
      <SectionHeader title="قفل التطبيق" />
      <Card>
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pe-3">
            <Text w="semi">القفل ببصمة الهاتف أو رمزه</Text>
            <Text className="text-sm text-muted">
              يُطلب عند فتح التطبيق وبعد غيابه المدة التي تختارها. خاص بهذا الهاتف.
            </Text>
          </View>
          <Switch value={lockEnabled} onValueChange={toggleLock} trackColor={{ true: Clr.good, false: Clr.line2 }} thumbColor={Clr.white} />
        </View>
        {lockEnabled ? (
          <View className="mt-3">
            <Text className="text-sm text-muted mb-2">اقفل بعد الغياب:</Text>
            <View className="flex-row flex-wrap gap-2">
              {LOCK_DELAYS.map((d) => (
                <Chip key={d.sec} label={d.label} selected={lockDelay === d.sec} onPress={() => setDevice({ lockDelaySec: d.sec })} />
              ))}
            </View>
          </View>
        ) : null}
      </Card>

      <Card>
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pe-3">
            <Text w="semi">منع لقطات الشاشة في العيادة</Text>
            <Text className="text-sm text-muted">
              يمنع تصوير شاشات المرضى والمال، ويُخفي محتواها في «التطبيقات الأخيرة». خاص بهذا الهاتف.
            </Text>
          </View>
          <Switch value={secureScreens} onValueChange={(v) => setDevice({ secureScreens: v })} trackColor={{ true: Clr.good, false: Clr.line2 }} thumbColor={Clr.white} />
        </View>
      </Card>

      <Card>
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pe-3">
            <Text w="semi">إخفاء بيانات المرضى على شاشة القفل</Text>
            <Text className="text-sm text-muted">
              تذكيرات المواعيد والذمم تُظهر «محتوى مخفي» والهاتف مقفول (أندرويد). قد تظهر كذلك على الساعة. خاص بهذا الهاتف.
            </Text>
          </View>
          <Switch value={hideClinicOnLock} onValueChange={(v) => setDevice({ hideClinicOnLock: v })} trackColor={{ true: Clr.good, false: Clr.line2 }} thumbColor={Clr.white} />
        </View>
      </Card>

      <Pressable
        onLongPress={() => {
          setDevice({ perfDev: !perfDev });
          toast(perfDev ? "أُخفي قياس الأداء." : "ظهر قياس الأداء (للمطوّر) أسفل الصفحة.", "success");
        }}
        delayLongPress={1500}
        accessibilityLabel="النسخة الاحتياطية"
      >
        <SectionHeader title="النسخة الاحتياطية" />
      </Pressable>
      <Card>
        <Text className="text-sm" style={{ color: stale ? "#B45309" : "#166534" }}>
          آخر نسخة: {ago(lastBackupAt)}
          {stale ? " — يُنصح بنسخة أسبوعيًا" : ""}
        </Text>
        <Text className="text-xs text-muted mt-1 mb-3">
          ملف واحد يضم المرضى والمواعيد والجلسات والدفعات والوصفات والمخزون والأحداث والمهام والإعدادات. احفظه
          في Drive أو أرسله لنفسك. اكتب كلمة مرور لتشفيره (يلزم تذكّرها: لا يمكن استرجاع النسخة بدونها).
        </Text>
        <Field
          label="كلمة مرور النسخة (اختياري، 8 أحرف فأكثر)"
          value={pw}
          onChangeText={setPw}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          hint="التشفير والفك يستغرقان بضع ثوانٍ."
        />
        <View className="gap-2">
          <Button label={busy ? "..." : "تصدير نسخة احتياطية"} icon="download" type="private" onPress={doExport} disabled={busy} />
          <Button label="استعادة من ملف" icon="cloud-upload" variant="soft" onPress={() => void doRestore()} disabled={busy} />
          <Button label="تجربة نسخة (دون استعادة)" icon="shield-checkmark" variant="soft" onPress={() => void doRestore(true)} disabled={busy} />
        </View>
      </Card>

      <PhotoBackupCard />

      {perfDev ? <PerfCard /> : null}

      {encText ? (
        <>
          <SectionHeader title="نسخة مشفّرة" />
          <Card>
            <Text className="text-sm mb-2">هذا الملف مشفّر. اكتب كلمة مرور النسخة لفتحه.</Text>
            <Field
              label="كلمة المرور"
              value={restorePw}
              onChangeText={setRestorePw}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View className="gap-2">
              <Button label={busy ? "..." : trial ? "فحص النسخة" : "فك التشفير"} icon="lock-open" type="private" onPress={doDecrypt} disabled={busy || !restorePw} />
            </View>
            <Text className="text-xs text-muted mt-3 mb-1">أو غيّر كلمة مرور هذه النسخة (تدوير المفتاح) بدل الاستعادة:</Text>
            <Field
              label="كلمة المرور الجديدة (8 أحرف فأكثر)"
              value={newPw}
              onChangeText={setNewPw}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View className="gap-2">
              <Button label={busy ? "..." : "تغيير كلمة المرور وحفظ"} icon="key" variant="soft" onPress={doRotate} disabled={busy || !restorePw || newPw.length < 8} />
              <Button
                label="إلغاء"
                variant="soft"
                onPress={() => {
                  setEncText(null);
                  setRestorePw("");
                  setNewPw("");
                  setTrial(false);
                }}
                disabled={busy}
              />
            </View>
          </Card>
        </>
      ) : null}
    </>
  );
}
