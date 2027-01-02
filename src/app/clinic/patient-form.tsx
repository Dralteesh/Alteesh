import { Clr } from "@/design/ui";
import { useTheme } from "@/hooks/ui/useTheme";
import { withAccess } from "@/hooks/clinic/useRole";
import { withDrawer } from "@/components/ui/DrawerFrame";
import { TYPE_META } from "@/constants/shiftTypes";
import { useEffect, useRef, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Section } from "@/components/ui/Section";
import { warn } from "@/lib/platform/haptics";
import { toast, useToast } from "@/store/ui/useToast";
import { usePatientDraft } from "@/store/clinic/usePatientDraft";
import { Alert, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AlertFlagPicker } from "@/components/clinic/patient/AlertFlagPicker";
import { MedHistoryPicker } from "@/components/clinic/patient/MedHistoryPicker";
import { DictateField } from "@/components/ui/DictateField";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { toWesternDigits } from "@/lib/common/format";
import { parseTags, tagColor } from "@/lib/theme/tags";
import type { AlertFlag } from "@/types";
import { useClinic } from "@/store/clinic/useClinic";
import { pickContact } from "@/lib/platform/nativeExtras";
import { RELATIONS, isChild } from "@/lib/patients/guardian";
import { DoctorPicker } from "@/components/clinic/tools/DoctorPicker";


function PatientFormScreen() {
  useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const patients = useClinic((s) => s.patients);
  const addPatient = useClinic((s) => s.addPatient);
  const updatePatient = useClinic((s) => s.updatePatient);
  const removePatient = useClinic((s) => s.removePatient);

  const existing = id ? patients.find((p) => p.id === id) : undefined;

  const [name, setName] = useState(existing?.name ?? "");
  const [phone, setPhone] = useState(existing?.phone ?? "");
  const [gender, setGender] = useState<"male" | "female" | undefined>(existing?.gender);
  const [birthYear, setBirthYear] = useState(existing?.birthYear ? String(existing.birthYear) : "");
  const [status, setStatus] = useState<"active" | "finished">(existing?.status ?? "active");
  const [alerts, setAlerts] = useState(existing?.medicalAlerts ?? "");
  const [flags, setFlags] = useState<AlertFlag[]>(existing?.alertFlags ?? []);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [tags, setTags] = useState(existing?.tags?.join("، ") ?? "");
  const [tried, setTried] = useState(false);
  // الطبيب المسؤول (مرحلة 1): معرّف العضو ونسخة اسمه
  const [doctor, setDoctor] = useState<{ id?: string; name?: string }>({ id: existing?.doctorId, name: existing?.doctorName });
  // مرافق الطفل (د2)
  const [gName, setGName] = useState(existing?.guardianName ?? "");
  const [gPhone, setGPhone] = useState(existing?.guardianPhone ?? "");
  const [gRel, setGRel] = useState(existing?.guardianRelation ?? "");

  // مسودة مشفّرة للمريض الجديد: تُستعاد عند الفتح وتُحفظ أثناء الكتابة وتُمسح بعد الحفظ
  const draft = usePatientDraft((s) => s.draft);
  const restored = useRef(!!existing);
  useEffect(() => {
    if (restored.current || !draft) return;
    restored.current = true;
    setName(draft.name);
    setPhone(draft.phone);
    setGender(draft.gender);
    setBirthYear(draft.birthYear);
    setAlerts(draft.alerts);
    setFlags(draft.flags);
    setNotes(draft.notes);
    setTags(draft.tags);
    useToast.getState().show("استعدنا مسودة المريض غير المحفوظة", {
      action: { label: "تجاهل", onPress: () => { usePatientDraft.getState().clearDraft(); setName(""); setPhone(""); setGender(undefined); setBirthYear(""); setAlerts(""); setFlags([]); setNotes(""); setTags(""); } },
    });
  }, [draft]);
  useEffect(() => {
    if (existing) return;
    if (![name, phone, birthYear, alerts, notes, tags].some((v) => v.trim()) && !flags.length) return;
    restored.current = true;
    usePatientDraft.getState().setDraft({ savedAt: Date.now(), name, phone, gender, birthYear, alerts, flags, notes, tags });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, phone, gender, birthYear, alerts, flags, notes, tags]);
  const insets = useSafeAreaInsets();
  const childNow = isChild({ birthYear: Number(toWesternDigits(birthYear)) || undefined });
  const allPatients = useClinic((s) => s.patients);
  const known = [...new Set(allPatients.flatMap((p) => p.tags ?? []))].slice(0, 12);

  const save = () => {
    const n = name.trim();
    if (!n) {
      setTried(true);
      warn();
      toast("اكتب اسم المريض", "warn");
      return;
    }
    const year = Number(toWesternDigits(birthYear));
    const payload = {
      name: n,
      phone: phone.trim() || undefined,
      gender,
      birthYear: year >= 1900 && year <= new Date().getFullYear() ? year : undefined,
      status,
      medicalAlerts: alerts.trim() || undefined,
      alertFlags: flags.length ? flags : undefined,
      notes: notes.trim() || undefined,
      tags: parseTags(tags).length ? parseTags(tags) : undefined,
      guardianName: gName.trim() || undefined,
      guardianPhone: gPhone.trim() || undefined,
      guardianRelation: gRel.trim() || undefined,
      doctorId: doctor.id,
      doctorName: doctor.id ? doctor.name : undefined,
    };
    if (existing) {
      updatePatient(existing.id, payload);
      router.back();
    } else {
      const newId = addPatient(payload);
      usePatientDraft.getState().clearDraft();
      router.replace({ pathname: "/clinic/patient/[id]", params: { id: newId } });
    }
  };

  const confirmDelete = () =>
    Alert.alert("حذف المريض", "سيُحذف المريض مع كل مواعيده وجلساته ودفعاته نهائيًا.", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف",
        style: "destructive",
        onPress: () => {
          // نرجع لقائمة المرضى لا لملف صار محذوفًا
          router.dismissTo({ pathname: "/clinic/patients", params: { id: "" } });
          removePatient(existing!.id);
        },
      },
    ]);

  return (
    <Screen
      title={existing ? "تعديل المريض" : "مريض جديد"}
      back
      cta={{ label: "حفظ", onPress: save, icon: "checkmark" }}
      overlay={
        undefined
      }
    >
      <Card accent="private">
        <Field
          label="الاسم"
          value={name}
          onChangeText={setName}
          placeholder="اسم المريض"
          autoFocus={!existing}
          returnKeyType="next"
          error={tried && !name.trim() ? "الاسم مطلوب" : undefined}
        />
        <Field
          label="الهاتف"
          value={phone}
          onChangeText={setPhone}
          placeholder="09xxxxxxxx"
          keyboardType="phone-pad"
          hint="يُستعمل للاتصال وتذكير واتساب"
        />
        <View className="mb-3">
          <Button
            small
            variant="soft"
            icon="person-add-outline"
            label="استيراد من جهات الاتصال"
            onPress={async () => {
              const c = await pickContact();
              if (!c) return;
              if (c.name && !name.trim()) setName(c.name);
              if (c.phone) setPhone(c.phone.replace(/[^\d+]/g, ""));
            }}
          />
        </View>
        <FieldRow label="الجنس">
          <View className="flex-row gap-2">
            <Chip label="ذكر" selected={gender === "male"} color={TYPE_META.private.hex} onPress={() => setGender(gender === "male" ? undefined : "male")} />
            <Chip label="أنثى" selected={gender === "female"} color={TYPE_META.private.hex} onPress={() => setGender(gender === "female" ? undefined : "female")} />
          </View>
        </FieldRow>
        <Field label="سنة الميلاد" value={birthYear} onChangeText={setBirthYear} placeholder="1990" keyboardType="number-pad" maxLength={4} />
        <FieldRow label="حالة العلاج">
          <View className="flex-row gap-2">
            <Chip label="قيد المعالجة" selected={status === "active"} color={TYPE_META.private.hex} onPress={() => setStatus("active")} />
            <Chip label="أنهى العلاج" selected={status === "finished"} color={Clr.mute} onPress={() => setStatus("finished")} />
          </View>
        </FieldRow>
        <DoctorPicker id={doctor.id} onChange={(id, name) => setDoctor({ id, name })} />
      </Card>

      {childNow || gName.trim() || gPhone.trim() ? (
        <Section title="مرافق الطفل (ولي الأمر)" badge={gName.trim() || gPhone.trim() ? "مسجّل" : "فارغ"} defaultOpen={childNow || !!gName.trim() || !!gPhone.trim()}>
          <Field label="اسم ولي الأمر" value={gName} onChangeText={setGName} placeholder="مثال: أحمد" />
          <FieldRow label="الصلة">
            <View className="flex-row flex-wrap gap-2">
              {RELATIONS.map((r) => (
                <Chip key={r} label={r} selected={gRel === r} color={TYPE_META.private.hex} onPress={() => setGRel(gRel === r ? "" : r)} />
              ))}
            </View>
          </FieldRow>
          <Field label="هاتف ولي الأمر" value={gPhone} onChangeText={setGPhone} placeholder="09xxxxxxxx" keyboardType="phone-pad" hint="واتساب والاتصال يذهبان إليه ما دام المريض طفلًا (أقل من 13) أو بلا رقم خاص، والموافقة يوقّعها هو" />
        </Section>
      ) : null}

      <Section
        title="التنبيهات الطبية والوسوم والملاحظات"
        badge={flags.length || alerts.trim() ? "فيها تنبيهات" : "فارغة"}
        defaultOpen={!existing || !!alerts.trim() || flags.length > 0 || !!notes.trim() || !!tags.trim()}
      >
        <Field
          label="تنبيهات طبية"
          value={alerts}
          onChangeText={setAlerts}
          placeholder="حساسية، سكري، سيولة دم، حمل..."
          multiline
        />
        <MedHistoryPicker text={alerts} onText={setAlerts} flags={flags} onFlags={setFlags} />
        <AlertFlagPicker value={flags} onChange={setFlags} />
        <Field label="وسوم (افصل بفاصلة)" value={tags} onChangeText={setTags} placeholder="VIP، تقويم، قلق من الإبر" />
        {known.length ? (
          <View className="flex-row flex-wrap gap-2 mb-3">
            {known.map((t) => {
              const cur = parseTags(tags);
              const on = cur.includes(t);
              return (
                <Chip
                  key={t}
                  label={t}
                  selected={on}
                  color={tagColor(t)}
                  onPress={() => setTags((on ? cur.filter((x) => x !== t) : [...cur, t]).join("، "))}
                />
              );
            })}
          </View>
        ) : null}
        <DictateField label="ملاحظات" value={notes} onChangeText={setNotes} placeholder="ملاحظات عامة" multiline />
      </Section>

      {existing ? (
        <View className="mt-6">
          <Button label="حذف المريض" variant="danger" icon="trash-outline" onPress={confirmDelete} />
        </View>
      ) : null}
    </Screen>
  );
}

export default withDrawer(withAccess(PatientFormScreen, "clinic_patients", true));
