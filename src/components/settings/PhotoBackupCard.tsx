import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { currentPhotoScope, deleteAllPhotoFiles, deletePhotos, exportPhotoBackup, importPhotoBackup } from "@/lib/patients/patientPhotos";
import { fmtBytes, orphanPhotos, photoBackupStale, photoStats } from "@/lib/patients/photoModel";
import { useClinic } from "@/store/clinic/useClinic";
import { useDevice } from "@/store/settings/useDevice";
import { usePatientPhotos } from "@/store/clinic/usePatientPhotos";


/** نسخة الصور المستقلة: أجزاء مشفّرة بكلمة مرور في مجلد تختاره، تُستعاد بالدمج. وإدارة التخزين (يتيمة/حذف الكل) */
export function PhotoBackupCard() {
  const photos = usePatientPhotos((s) => s.photos);
  const patients = useClinic((s) => s.patients);
  const last = useDevice((s) => s.lastPhotoBackupAt);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");

  const stats = photoStats(photos);
  const orphans = useMemo(() => orphanPhotos(photos, new Set(patients.map((p) => p.id)), currentPhotoScope()), [photos, patients]);
  const unsaved = photos.filter((p) => !last || p.createdAt > last).length;
  const stale = photoBackupStale(photos, last, Date.now());

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
      setProgress("");
    }
  };

  const doExport = () =>
    run(async () => {
      const r = await exportPhotoBackup(pw, (d, t) => setProgress(`جارٍ التشفير والحفظ: ${d} / ${t}`));
      if (!r.ok) return Alert.alert("نسخة الصور", r.error);
      Alert.alert("تمت النسخة", `حُفظت ${r.photos} صورة في ${r.parts} ${r.parts === 1 ? "ملف" : "ملفات"}. احتفظ بكلمة المرور: لا يمكن استرجاع الصور بدونها.`);
    });

  const doImport = () => {
    if (pw.length < 8) return Alert.alert("نسخة الصور", "اكتب كلمة مرور النسخة (8 أحرف فأكثر) ثم اختر الملفات.");
    return run(async () => {
      const r = await importPhotoBackup(pw, (d, t) => setProgress(`جارٍ الاستعادة: ${d} / ${t}`));
      if (!r) return;
      if (!r.ok) return Alert.alert("تعذّرت الاستعادة", r.error);
      const notes = [
        r.skipped ? `${r.skipped} موجودة مسبقًا (تُخطّيت)` : "",
        r.invalid ? `${r.invalid} فاسدة (تُجوهلت)` : "",
        r.missingParts.length ? `أجزاء ناقصة: ${r.missingParts.join("، ")}. اختر بقية الملفات لاستعادة الباقي` : "",
      ].filter(Boolean);
      Alert.alert("اكتملت الاستعادة", [`أُضيفت ${r.added} صورة.`, ...notes].join("\n"));
    });
  };

  const cleanOrphans = () =>
    Alert.alert("صور بلا مريض", `${orphans.length} صورة (${fmtBytes(orphans.reduce((n, p) => n + p.bytes, 0))}) مريضها غير موجود في هذه العيادة. تُحذف نهائيًا من الهاتف.`, [
      { text: "إلغاء", style: "cancel" },
      { text: "حذفها", style: "destructive", onPress: () => run(() => deletePhotos(orphans.map((p) => p.id))) },
    ]);

  const wipeAll = () =>
    Alert.alert("حذف كل الصور", `تُحذف ${stats.count} صورة من هذا الهاتف نهائيًا (لكل العيادات). لا رجوع إلا من نسخة الصور.${stale ? "\n\nتنبيه: لديك صور لم تُحفظ في نسخة بعد." : ""}`, [
      { text: "إلغاء", style: "cancel" },
      { text: "حذف الكل", style: "destructive", onPress: () => run(deleteAllPhotoFiles) },
    ]);

  return (
    <>
      <SectionHeader title="نسخة الصور (مستقلة)" />
      <Card>
        <Text className="text-sm" style={{ color: stale ? "#B45309" : "#166534" }}>
          {stats.count ? `${stats.count} صورة · ${fmtBytes(stats.bytes)}` : "لا صور مخزّنة على هذا الهاتف."}
          {stats.count ? (last ? ` — آخر نسخة: ${new Date(last).toLocaleDateString("ar")}` : " — لم تؤخذ نسخة بعد") : ""}
          {unsaved && last ? ` — ${unsaved} صورة جديدة لم تُحفظ` : ""}
        </Text>
        <Text className="text-xs text-muted mt-1 mb-3">
          الصور لا تدخل النسخة الاحتياطية العادية ولا السحابة لحجمها، فهي مشفّرة على هذا الهاتف فقط. هنا تحفظها في مجلد تختاره (Drive أو الذاكرة) كملفات مشفّرة بكلمة مرور، وتستعيدها على أي هاتف. الاستعادة تضيف ولا تستبدل.
        </Text>
        <Field label="كلمة مرور نسخة الصور (8 أحرف فأكثر)" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" autoCorrect={false} hint="تُكتب نفسها عند الحفظ وعند الاستعادة. لا يمكن استرجاعها." />
        {progress ? <Text className="text-xs text-muted mb-2">{progress}</Text> : null}
        <View className="gap-2">
          <Button label={busy ? "..." : "حفظ الصور في مجلد"} icon="download" type="private" onPress={doExport} disabled={busy || !stats.count} />
          <Button label="استعادة صور من ملفات" icon="cloud-upload" variant="soft" onPress={doImport} disabled={busy} />
          {orphans.length ? <Button label={`حذف صور بلا مريض (${orphans.length})`} icon="trash" variant="outline" onPress={cleanOrphans} disabled={busy} /> : null}
          {stats.count ? <Button label="حذف كل الصور من الهاتف" icon="trash" variant="danger" onPress={wipeAll} disabled={busy} /> : null}
        </View>
      </Card>
    </>
  );
}
