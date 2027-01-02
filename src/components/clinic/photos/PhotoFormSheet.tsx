import { useEffect, useRef, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { Image } from "expo-image";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { DateField } from "@/components/ui/pickers";
import { PhotoCropper } from "@/components/clinic/photos/PhotoCropper";
import { fmtDateShort, todayISO } from "@/lib/common/dates";
import { editPending, savePhoto } from "@/lib/patients/patientPhotos";
import { XRAY_CAPTIONS, XRAY_STAGES } from "@/lib/dental/endoXray";
import { PHOTO_KINDS, type PatientPhoto, type PhotoCrop, type PhotoCropRect, type PhotoKind, type PhotoRotation } from "@/lib/patients/photoModel";
import { toast } from "@/store/ui/useToast";
import { usePatientPhotos } from "@/store/clinic/usePatientPhotos";
import type { ClinicSession } from "@/types";

export type PendingPhoto = { uri: string; width: number; height: number; temp: boolean };

type Props = {
  visible: boolean;
  onClose: () => void;
  patientId: string;
  sessions: ClinicSession[];
  /** إضافة: الصورة الملتقطة. تعديل: وصف صورة موجودة */
  pending?: PendingPhoto | null;
  editing?: PatientPhoto | null;
  defaultKind?: PhotoKind;
};

/** نموذج وصف الصورة: النوع والتاريخ والسن والجلسة (اختيارية) والتعليق. يحفظ الجديدة مشفّرة أو يعدّل وصف الموجودة */
export function PhotoFormSheet({ visible, onClose, patientId, sessions, pending, editing, defaultKind = "before" }: Props) {
  const [kind, setKind] = useState<PhotoKind>(defaultKind);
  const [takenAt, setTakenAt] = useState(todayISO());
  const [tooth, setTooth] = useState("");
  const [caption, setCaption] = useState("");
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  // تدوير/قصّ قبل الحفظ: الأصل (pending) لا يُمسّ، و`work` ناتج مؤقت يُعاد حسابه من الأصل
  const [rot, setRot] = useState<PhotoRotation>(0);
  const [crop, setCrop] = useState<PhotoCrop | PhotoCropRect>("none");
  const [cropSrc, setCropSrc] = useState<PendingPhoto | null>(null);
  const [work, setWork] = useState<PendingPhoto | null>(null);
  const workRef = useRef<PendingPhoto | null>(null);
  const savedRef = useRef(false);
  // الأب يصفّر pending عند الإغلاق في نفس الإطار، فنحتفظ بالأصل في مرجع لتنظيفه
  const origRef = useRef<PendingPhoto | null>(null);
  workRef.current = work;
  if (pending) origRef.current = pending;

  const dropWork = async (w: PendingPhoto | null) => {
    if (w && w.temp && w.uri !== origRef.current?.uri) await FileSystem.deleteAsync(w.uri, { idempotent: true }).catch(() => undefined);
  };

  /** عند الإغلاق دون حفظ: لا نترك لقطة الكاميرا ولا الناتج المؤقت (صور مرضى غير مشفّرة) في الكاش */
  useEffect(() => {
    const orig = origRef.current;
    if (visible || !orig) return;
    origRef.current = null;
    if (savedRef.current) return;
    void dropWork(workRef.current);
    if (orig.temp) void FileSystem.deleteAsync(orig.uri, { idempotent: true }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (!visible || !pending) return;
    savedRef.current = false;
    setRot(0);
    setCrop("none");
    setWork(pending);
  }, [visible, pending]);

  const applyEdit = async (nextRot: PhotoRotation, nextCrop: PhotoCrop | PhotoCropRect) => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      const prev = workRef.current;
      const next = await editPending(pending, nextRot, nextCrop);
      setRot(nextRot);
      setCrop(nextCrop);
      setWork(next.temp ? next : pending);
      await dropWork(prev);
    } catch {
      Alert.alert("الصور", "تعذّر تعديل الصورة.");
    } finally {
      setBusy(false);
    }
  };
  // القصّ الحر نِسَبٌ من الصورة المدوّرة: يُصفَّر عند تدوير جديد، أما القصّ الجاهز فيبقى
  const rotate = (d: 90 | -90) => applyEdit((((rot + d) % 360) + 360) % 360 as PhotoRotation, typeof crop === "object" ? "none" : crop);

  /** يفتح أداة القصّ الحر على الصورة بعد التدوير الحالي (دون قصّ) */
  const openCropper = async () => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      setCropSrc(await editPending(pending, rot, "none"));
    } catch {
      Alert.alert("الصور", "تعذّر فتح أداة القصّ.");
    } finally {
      setBusy(false);
    }
  };
  const closeCropper = async () => {
    const c = cropSrc;
    setCropSrc(null);
    if (c?.temp) await FileSystem.deleteAsync(c.uri, { idempotent: true }).catch(() => undefined);
  };

  useEffect(() => {
    if (!visible) return;
    setKind(editing?.kind ?? defaultKind);
    setTakenAt(editing?.takenAt ?? todayISO());
    setTooth(editing?.tooth ?? "");
    setCaption(editing?.caption ?? "");
    setSessionId(editing?.sessionId);
    setBusy(false);
  }, [visible, editing, defaultKind]);

  const recent = [...sessions].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 15);

  const save = async () => {
    if (editing) {
      usePatientPhotos.getState().update(editing.id, { kind, takenAt, sessionId, tooth: tooth || undefined, caption: caption || undefined });
      toast("تم حفظ التعديل.", "success");
      onClose();
      return;
    }
    if (!pending) return;
    setBusy(true);
    try {
      const src = work ?? pending;
      await savePhoto(src, { patientId, kind, takenAt, sessionId, tooth, caption });
      savedRef.current = true;
      // savePhoto يحذف المصدر المؤقت؛ إن كان الناتج مختلفًا عن الأصل فنحذف الأصل المؤقت أيضًا
      if (src.uri !== pending.uri && pending.temp) await FileSystem.deleteAsync(pending.uri, { idempotent: true }).catch(() => undefined);
      toast("حُفظت الصورة مشفّرة على هذا الهاتف.", "success");
      onClose();
    } catch (e) {
      Alert.alert("الصور", (e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={busy ? () => undefined : onClose} title={editing ? "تعديل وصف الصورة" : "حفظ الصورة"}>
      {pending && !editing ? (
        <>
          <Image source={{ uri: (work ?? pending).uri }} style={{ width: "100%", height: 180, borderRadius: 12, marginBottom: 8 }} contentFit="contain" />
          <View className="flex-row flex-wrap items-center gap-2 mb-3">
            <Chip label="↺ تدوير" selected={false} onPress={() => rotate(-90)} />
            <Chip label="↻ تدوير" selected={false} onPress={() => rotate(90)} />
            <Chip label="قص: أصلي" selected={crop === "none"} onPress={() => applyEdit(rot, "none")} />
            <Chip label="قص: مربع" selected={crop === "square"} onPress={() => applyEdit(rot, "square")} />
            <Chip label="قص: 4:3" selected={crop === "4:3"} onPress={() => applyEdit(rot, "4:3")} />
            <Chip label="قص حر ✂" selected={typeof crop === "object"} onPress={openCropper} />
          </View>
        </>
      ) : null}

      <Text w="semi" className="mb-2">النوع</Text>
      <View className="flex-row flex-wrap gap-2 mb-3">
        {PHOTO_KINDS.map((k) => (
          <Chip key={k.value} label={k.label} selected={kind === k.value} onPress={() => setKind(k.value)} />
        ))}
      </View>

      <DateField label="تاريخ الصورة" value={takenAt} onChange={(v) => v && setTakenAt(v)} />
      <Field label="السن (اختياري)" value={tooth} onChangeText={(t) => setTooth(t.replace(/[^0-9]/g, "").slice(0, 2))} keyboardType="number-pad" placeholder="مثال: 16" />
      {kind === "xray" ? (
        <View className="flex-row flex-wrap gap-2 mb-2">
          {XRAY_STAGES.map((s) => (
            <Chip key={s.key} label={s.label} selected={caption === XRAY_CAPTIONS[s.key]} onPress={() => setCaption(caption === XRAY_CAPTIONS[s.key] ? "" : XRAY_CAPTIONS[s.key])} />
          ))}
        </View>
      ) : null}
      <Field label="تعليق (اختياري)" value={caption} onChangeText={setCaption} maxLength={200} placeholder="مثال: قبل الحشو" />

      <Text w="semi" className="mt-1 mb-2">ربط بجلسة (اختياري)</Text>
      {recent.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
          <Chip label="بلا ربط" selected={!sessionId} onPress={() => setSessionId(undefined)} />
          {recent.map((s) => (
            <Chip key={s.id} label={`${fmtDateShort(s.date)} · ${s.procedure}`} selected={sessionId === s.id} onPress={() => setSessionId(s.id)} />
          ))}
        </ScrollView>
      ) : (
        <Text className="text-xs text-muted">لا جلسات مسجّلة لهذا المريض بعد.</Text>
      )}

      <View className="mt-4 mb-2">
        <Button label={busy ? "جارٍ التشفير والحفظ..." : editing ? "حفظ التعديل" : "حفظ الصورة"} icon="checkmark" disabled={busy} loading={busy} onPress={save} />
      </View>
      <PhotoCropper
        visible={!!cropSrc}
        uri={cropSrc?.uri ?? null}
        width={cropSrc?.width ?? 0}
        height={cropSrc?.height ?? 0}
        onCancel={closeCropper}
        onDone={async (r) => {
          await closeCropper();
          await applyEdit(rot, r);
        }}
      />
    </Sheet>
  );
}
