import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { photoSyncReady, setupPhotoSync, syncPhotos } from "@/lib/sync/photoSync";

export function PhotoSyncCard({ userId }: { userId: string }) {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void photoSyncReady(userId).then(setReady);
  }, [userId]);

  const run = async () => {
    setBusy(true);
    setMessage("");
    try {
      if (!ready) {
        if (password !== again) throw new Error("الكلمتان غير متطابقتين.");
        await setupPhotoSync(userId, password);
        setReady(true);
        setPassword("");
        setAgain("");
      }
      const r = await syncPhotos(userId);
      setMessage(r ? `رُفع ${r.up}، نُزّل ${r.down}، حُذف ${r.removed}${r.failed ? `، تعذّر ${r.failed}` : ""}.` : "زامن بيانات الحساب أولًا.");
    } catch (e: any) {
      setMessage(e?.message ?? "تعذّرت مزامنة الصور.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Text className="text-center mb-2">مزامنة صور المرضى والأشعة (مشفّرة)</Text>
      {ready ? null : (
        <>
          <Text className="text-xs text-center mb-2">اختر كلمة مرور للصور، واستعملها نفسها على كل جهاز. إن نسيتها لا يمكن فتح النسخة السحابية.</Text>
          <Field label="كلمة مرور الصور" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
          <Field label="أعد كتابتها" value={again} onChangeText={setAgain} secureTextEntry autoCapitalize="none" />
        </>
      )}
      <Button label={busy ? "جارٍ المزامنة…" : ready ? "زامن الصور الآن" : "تفعيل ومزامنة"} onPress={() => void (busy ? undefined : run())} />
      {message ? <Text className="text-xs text-center mt-2">{message}</Text> : null}
    </Card>
  );
}
