import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { EmptyState } from "@/components/ui/EmptyState";
import { PhotoFormSheet, type PendingPhoto } from "@/components/clinic/photos/PhotoFormSheet";
import { PhotoThumb } from "@/components/clinic/photos/PhotoThumb";
import { PhotoCompare, PhotoViewer } from "@/components/clinic/photos/PhotoViewer";
import { fmtDateLong } from "@/lib/dates";
import { deletePhoto, pickPhoto } from "@/lib/patientPhotos";
import { PHOTO_KINDS, filterByKind, fmtBytes, groupByDate, pairBeforeAfter, photoBackupStale, photoStats, photosOf, suggestPartner, type PatientPhoto, type PhotoKind } from "@/lib/photoModel";
import { toast } from "@/store/useToast";
import { useDevice } from "@/store/useDevice";
import { usePatientPhotos } from "@/store/usePatientPhotos";
import { useClinicBento } from "@/hooks/useBento";
import { BActions, BAlert, BBig, BBtn, BChip, BChipRow, BSub, BTile, BTileHead } from "@/components/bento/kit";
import type { ClinicSession, Patient } from "@/types";

type Props = { patient: Patient; sessions: ClinicSession[]; canWrite: boolean };

/** قسم «الصور» في ملف المريض: معرض قبل/بعد/أشعة مشفّر على الهاتف، مع مقارنة جنبًا إلى جنب */
export function PhotosSection({ patient, sessions, canWrite }: Props) {
  const all = usePatientPhotos((s) => s.photos);
  const mine = useMemo(() => photosOf(all, patient.id), [all, patient.id]);
  const [kind, setKind] = useState<PhotoKind | "all">("all");
  const shown = useMemo(() => filterByKind(mine, kind), [mine, kind]);
  const groups = useMemo(() => groupByDate(shown), [shown]);
  const pairs = useMemo(() => pairBeforeAfter(mine), [mine]);
  const stats = photoStats(all, patient.id);
  const router = useRouter();
  const bento = useClinicBento();
  const lastBackup = useDevice((s) => s.lastPhotoBackupAt);
  const backupDue = photoBackupStale(all, lastBackup, Date.now());

  const [width, setWidth] = useState(0);
  const cell = width > 0 ? Math.floor((width - 16) / 3) : 100;

  const [pending, setPending] = useState<PendingPhoto | null>(null);
  const [editing, setEditing] = useState<PatientPhoto | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [viewIdx, setViewIdx] = useState<number | null>(null);
  const [pair, setPair] = useState<[PatientPhoto, PatientPhoto] | null>(null);

  const add = async (source: "camera" | "library") => {
    const r = await pickPhoto(source);
    if (!r) return;
    if ("error" in r) return Alert.alert("الصور", r.error);
    setEditing(null);
    setPending(r);
    setFormOpen(true);
  };

  const flat = shown; // نفس ترتيب العرض للتنقل بالعارض
  const openCompare = (p: PatientPhoto) => {
    const partner = suggestPartner(mine, p);
    if (!partner) return toast("أضف صورة ثانية لهذا المريض لتتم المقارنة.", "info");
    const before = p.kind === "after" ? partner : p;
    const after = p.kind === "after" ? p : partner;
    setViewIdx(null);
    setPair(p.kind === "before" || p.kind === "after" ? [before, after] : [p, partner]);
  };
  const confirmDelete = (p: PatientPhoto) =>
    Alert.alert("حذف الصورة", "تُحذف الصورة من هذا الهاتف نهائيًا، ولا يمكن استرجاعها إلا من نسخة الصور الاحتياطية إن وُجدت.", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف",
        style: "destructive",
        onPress: async () => {
          setViewIdx(null);
          await deletePhoto(p.id);
        },
      },
    ]);

  return (
    <View>
      {bento ? (
        <BTile tone="light">
          <BTileHead icon="lock" label="صور المريض" />
          <BBig size={18}>{stats.count ? `${stats.count} صورة · ${fmtBytes(stats.bytes)}` : "لا صور بعد"}</BBig>
          <BSub numberOfLines={4} size={12}>مشفّرة على هذا الهاتف فقط، ولا تُزامَن ولا تدخل النسخة الاحتياطية العادية. للحفظ خارج الهاتف: «الأمان» ← نسخة الصور.</BSub>
          {canWrite ? (
            <BActions>
              <BBtn label="التقاط" icon="camera" onPress={() => add("camera")} />
              <BBtn label="من المعرض" icon="images" variant="soft" onPress={() => add("library")} />
            </BActions>
          ) : null}
        </BTile>
      ) : (
      <Card>
        <View className="flex-row items-center gap-2 mb-1">
          <Ionicons name="lock-closed" size={16} color={Clr.good} />
          <Text className="text-xs text-muted flex-1">مشفّرة على هذا الهاتف فقط، ولا تُزامَن ولا تدخل النسخة الاحتياطية العادية. للحفظ خارج الهاتف: «الأمان» ← نسخة الصور.</Text>
        </View>
        <Text className="text-xs text-muted">{stats.count ? `${stats.count} صورة · ${fmtBytes(stats.bytes)}` : "لا صور بعد."}</Text>
        {canWrite ? (
          <View className="flex-row gap-2 mt-3">
            <View className="flex-1"><Button label="التقاط" icon="camera" onPress={() => add("camera")} /></View>
            <View className="flex-1"><Button label="من المعرض" icon="images" variant="outline" onPress={() => add("library")} /></View>
          </View>
        ) : null}
      </Card>
      )}

      {backupDue && bento ? (
        <View className="mt-3">
          <BAlert tone="warn" onPress={() => router.push("/security" as never)} text={`الصور بحاجة لنسخة احتياطية. ${lastBackup ? "مرّ أكثر من 14 يومًا أو أُضيفت صور جديدة بعد آخر نسخة." : "لم تُحفظ نسخة للصور بعد."} اضغط للانتقال إلى «الأمان».`} />
        </View>
      ) : null}
      {backupDue && !bento ? (
        <Pressable onPress={() => router.push("/security" as never)} className="mt-3 flex-row items-center gap-3 rounded-2xl p-3" style={{ backgroundColor: Clr.warnBg }}>
          <Ionicons name="alert-circle-outline" size={22} color={Clr.warnInk} />
          <View className="flex-1">
            <Text w="semi">الصور بحاجة لنسخة احتياطية</Text>
            <Text className="text-xs text-muted">{lastBackup ? "مرّ أكثر من 14 يومًا أو أُضيفت صور جديدة بعد آخر نسخة." : "لم تُحفظ نسخة للصور بعد."} اضغط للانتقال إلى «الأمان».</Text>
          </View>
        </Pressable>
      ) : null}

      {pairs.length && bento ? (
        <View className="mt-3">
          <BAlert tone="info" onPress={() => setPair([pairs[0].before, pairs[0].after])} text={`مقارنة قبل/بعد جاهزة. ${pairs.length > 1 ? `${pairs.length} مقارنات مطابقة بالسن أو الجلسة. اضغط لعرض أحدثها` : "مطابقة بالسن أو الجلسة. اضغط للعرض"}`} />
        </View>
      ) : null}
      {pairs.length && !bento ? (
        <Pressable onPress={() => setPair([pairs[0].before, pairs[0].after])} className="mt-3 flex-row items-center gap-3 rounded-2xl p-3" style={{ backgroundColor: Clr.accentBg }}>
          <Ionicons name="git-compare-outline" size={22} color={Clr.accent} />
          <View className="flex-1">
            <Text w="semi">مقارنة قبل/بعد جاهزة</Text>
            <Text className="text-xs text-muted">{pairs.length > 1 ? `${pairs.length} مقارنات مطابقة بالسن أو الجلسة. اضغط لعرض أحدثها` : "مطابقة بالسن أو الجلسة. اضغط للعرض"}</Text>
          </View>
        </Pressable>
      ) : null}

      {mine.length && bento ? (
        <View className="mt-3">
          <BChipRow>
            {[{ value: "all" as const, label: "الكل" }, ...PHOTO_KINDS].map((k) => (
              <BChip key={k.value} label={k.label} selected={kind === k.value} onPress={() => setKind(k.value)} />
            ))}
          </BChipRow>
        </View>
      ) : null}
      {mine.length && !bento ? (
        <View className="flex-row flex-wrap gap-2 mt-3">
          {[{ value: "all" as const, label: "الكل" }, ...PHOTO_KINDS].map((k) => {
            const active = kind === k.value;
            return (
              <Pressable key={k.value} onPress={() => setKind(k.value)} className="rounded-full px-4 py-2 border" style={{ backgroundColor: active ? Clr.navy : Clr.surface, borderColor: active ? Clr.ink : Clr.line, minHeight: 40, justifyContent: "center" }}>
                <Text w={active ? "bold" : "semi"} style={{ color: active ? Clr.white : Clr.soft }}>{k.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {groups.map((g) => (
          <View key={g.date} className="mt-4">
            <Text w="semi" className="text-sm text-muted mb-2">{fmtDateLong(g.date)}</Text>
            <View className="flex-row flex-wrap gap-2">
              {g.items.map((p) => (
                <PhotoThumb key={p.id} photo={p} size={cell} onPress={() => setViewIdx(flat.findIndex((x) => x.id === p.id))} />
              ))}
            </View>
          </View>
        ))}
        {mine.length > 0 && shown.length === 0 ? <EmptyState icon="images-outline" title="لا صور من هذا النوع" actionLabel="عرض كل الصور" onAction={() => setKind("all")} /> : null}
      </View>

      <PhotoFormSheet visible={formOpen} onClose={() => { setFormOpen(false); setEditing(null); setPending(null); }} patientId={patient.id} sessions={sessions.filter((s) => s.patientId === patient.id)} pending={pending} editing={editing} defaultKind={kind === "all" ? "before" : kind} />
      <PhotoViewer
        list={flat}
        index={viewIdx}
        sessions={sessions}
        canWrite={canWrite}
        onIndex={setViewIdx}
        onCompare={openCompare}
        onEdit={(p) => { setViewIdx(null); setPending(null); setEditing(p); setFormOpen(true); }}
        onDelete={confirmDelete}
      />
      <PhotoCompare pair={pair} all={mine} onClose={() => setPair(null)} onChange={setPair} />
    </View>
  );
}
