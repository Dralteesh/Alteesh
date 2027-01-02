import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { Button } from "@/components/ui/Button";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { PhotoThumb } from "@/components/clinic/photos/PhotoThumb";
import { PhotoViewer } from "@/components/clinic/photos/PhotoViewer";
import { deletePhoto, pickPhoto, savePhoto } from "@/lib/patients/patientPhotos";
import { photosOfPayment } from "@/lib/patients/photoModel";
import { usePatientPhotos } from "@/store/clinic/usePatientPhotos";
import { toast } from "@/store/ui/useToast";
import type { Payment } from "@/types";

/**
 * صور إيصال الدفعة (وصل حوالة، شيك، إيصال بنك...). تُحفظ مشفّرة كبقية صور المريض وتُربط بالدفعة (`paymentId`)
 * وتظهر أيضًا في معرض المريض تحت «أخرى». لا ترفع للسحابة ولا تدخل النسخة العادية (كبقية الصور).
 */
export function PaymentReceipt({ payment, canWrite }: { payment: Payment; canWrite: boolean }) {
  const all = usePatientPhotos((s) => s.photos);
  const mine = useMemo(() => photosOfPayment(all, payment.id), [all, payment.id]);
  const [idx, setIdx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const add = async (source: "camera" | "library") => {
    if (busy) return;
    const r = await pickPhoto(source);
    if (!r) return;
    if ("error" in r) return Alert.alert("الصور", r.error);
    setBusy(true);
    try {
      await savePhoto(r, { patientId: payment.patientId, kind: "other", takenAt: payment.date, paymentId: payment.id, sessionId: payment.sessionId, apptId: payment.apptId, caption: "إيصال دفعة" });
      toast("حُفظت صورة الإيصال", "success");
    } catch (e) {
      Alert.alert("الصور", (e as Error).message);
    }
    setBusy(false);
  };

  const del = (id: string) =>
    Alert.alert("حذف صورة الإيصال", "تُحذف الصورة من هذا الهاتف نهائيًا.", [
      { text: "إلغاء", style: "cancel" },
      { text: "حذف", style: "destructive", onPress: () => void deletePhoto(id) },
    ]);

  if (!canWrite && mine.length === 0) return null;
  return (
    <View className="mb-3">
      <Text w="semi" className="text-sm mb-1.5">
        صورة الإيصال {mine.length ? `(${mine.length})` : ""}
      </Text>
      {mine.length ? (
        <View className="flex-row flex-wrap gap-2 mb-2">
          {mine.map((p, i) => (
            <View key={p.id}>
              <PhotoThumb photo={p} size={72} showKind={false} onPress={() => setIdx(i)} />
              {canWrite ? (
                <Pressable hitSlop={6} onPress={() => del(p.id)} accessibilityLabel="حذف الصورة" style={{ position: "absolute", top: 2, right: 2, backgroundColor: "rgba(0,0,0,.55)", borderRadius: 10, padding: 2 }}>
                  <Ionicons name="close" size={14} color="#fff" />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      {canWrite ? (
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button label="تصوير" icon="camera-outline" variant="soft" type="private" disabled={busy} onPress={() => add("camera")} />
          </View>
          <View className="flex-1">
            <Button label="من المعرض" icon="image-outline" variant="soft" type="private" disabled={busy} onPress={() => add("library")} />
          </View>
        </View>
      ) : null}
      <PhotoViewer list={mine} index={idx} sessions={[]} canWrite={false} onIndex={setIdx} onCompare={() => toast("المقارنة من معرض المريض", "info")} onEdit={() => undefined} onDelete={() => undefined} />
      <Text className="text-[11px] text-muted mt-1" style={{ color: Clr.mute }}>
        الصورة مشفّرة على هذا الهاتف فقط.
      </Text>
    </View>
  );
}
