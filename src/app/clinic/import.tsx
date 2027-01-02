import { toast } from "@/store/ui/useToast";
import { useState } from "react";
import { withAccess } from "@/hooks/clinic/useRole";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { Screen } from "@/components/ui/Screen";
import { uid } from "@/lib/common/id";
import { buildLegacyPlan, isLegacyExport, type LegacyPlan } from "@/lib/backups/legacyImport";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { BAlert, BBtn, BListCard, BListRow, BSectionTitle, BSub, BSwitchRow, BTile, BTileHead } from "@/components/bento/kit";


/** استيراد ملف JSON من البرنامج السابق: معاينة أولًا ثم دمج دون حذف بياناتك الحالية */
function ImportScreen() {
  const router = useRouter();
  const currency = useSettings((s) => s.currency);
  const clinicName = useSettings((s) => s.clinicName);
  const [plan, setPlan] = useState<LegacyPlan | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [applyName, setApplyName] = useState(true);
  const [done, setDone] = useState(false);

  const pick = async () => {
    setBusy(true);
    setDone(false);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ["application/json", "text/*", "*/*"], copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const text = await FileSystem.readAsStringAsync(asset.uri);
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        toast("الملف ليس JSON صحيحًا.", "warn");
        return;
      }
      if (!isLegacyExport(raw)) {
        Alert.alert(
          "صيغة غير معروفة",
          "هذا ليس تصدير البرنامج السابق. إن كان نسخة من Dentist Planner فاستعدها من «الأمان والنسخ الاحتياطي».",
        );
        return;
      }
      const c = useClinic.getState();
      setPlan(buildLegacyPlan(raw as never, c.patients, c.appointments, c.sessions, c.payments, uid));
      setFileName(asset.name);
    } catch (e) {
      Alert.alert("تعذّرت القراءة", String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const apply = () => {
    if (!plan) return;
    useClinic.setState((s) => {
      const extraNotes = new Map<string, string[]>();
      for (const n of plan.notesForExisting) extraNotes.set(n.patientId, [...(extraNotes.get(n.patientId) ?? []), n.text]);
      const patients = s.patients.map((p) => {
        const teeth = { ...p.teeth };
        let changed = false;
        for (const t of plan.teethForExisting) if (t.patientId === p.id) { teeth[t.tooth] = t.status; changed = true; }
        const add = extraNotes.get(p.id);
        if (!changed && !add) return p;
        return { ...p, teeth, notes: add ? [p.notes, ...add].filter(Boolean).join("\n") : p.notes };
      });
      return {
        patients: [...plan.patients, ...patients],
        appointments: [...plan.appointments, ...s.appointments],
        sessions: [...plan.sessions, ...s.sessions],
        payments: [...plan.payments, ...s.payments],
      };
    });
    if (applyName && plan.clinic?.name && !clinicName) useSettings.getState().update({ clinicName: plan.clinic.name });
    setDone(true);
    setPlan(null);
  };

  const st = plan?.stats;
  const rows: [string, number | undefined][] = [
    ["مرضى جدد", st?.patientsNew],
    ["مرضى موجودون مسبقًا (لن يُكرَّروا)", st?.patientsExisting],
    ["مواعيد", st?.appointments],
    ["جلسات/فواتير", st?.sessions],
    ["دفعات", st?.payments],
    ["سجلات أسنان", st?.teeth],
    ["ملاحظات جلسات", st?.sessionNotes],
  ];

  return (
    <Screen
      title="استيراد من البرنامج السابق"
      subtitle="ملف JSON مُصدَّر"
      back
      stats={plan ? [{ label: "مرضى جدد", value: st?.patientsNew ?? 0 }, { label: "مواعيد", value: st?.appointments ?? 0 }] : undefined}
      cta={plan ? { label: "استيراد الآن", onPress: apply, icon: "download" } : undefined}
    >
      {(
        <>
          {done ? (
            <BTile tone="good">
              <BTileHead label="تم الاستيراد" icon="check-gold" tone="good" />
              <BSub tone="good" numberOfLines={3}>أُضيفت البيانات إلى العيادة دون حذف أي شيء موجود.</BSub>
              <BBtn label="فتح العيادة" icon="medkit" flex={false} onPress={() => router.replace("/clinic" as never)} />
            </BTile>
          ) : null}
          <BTile tone="light">
            <BTileHead label="ملف JSON" icon="docs" />
            <BSub numberOfLines={6} size={12}>
              اختر ملف التصدير من البرنامج السابق. ستظهر معاينة بالأعداد والتنبيهات قبل أي إضافة، والاستيراد يدمج ولا يمسح بياناتك الحالية. يمكنك إعادته دون خوف من تكرار نفس المرضى والمواعيد.
            </BSub>
            <BBtn label={busy ? "جارٍ القراءة..." : plan ? "اختيار ملف آخر" : "اختيار ملف JSON"} icon="document-attach" variant="soft" flex={false} onPress={pick} disabled={busy} />
          </BTile>
          {plan ? (
            <>
              <BSectionTitle title={`معاينة: ${fileName}`} />
              <BListCard>
                {rows.map(([label, n], i) => (
                  <BListRow key={label} title={label} value={String(n ?? 0)} last={i === rows.length - 1} />
                ))}
              </BListCard>
              {plan.moneySample ? (
                <BAlert
                  tone="warn"
                  text={`تأكّد من العملة: المبالغ تُستورد كما هي دون تحويل. مثال من الملف: فاتورة ${plan.moneySample.total} مدفوع منها ${plan.moneySample.paid}. عملتك في التطبيق: «${currency}». إن كانت مبالغ الملف بعملة أخرى فعدّل العملة من الإعدادات.`}
                />
              ) : null}
              {plan.warnings.map((w, i) => (
                <BAlert key={i} tone="warn" text={w} />
              ))}
              {plan.clinic?.name && !clinicName ? <BSwitchRow title={`استخدام اسم العيادة: ${plan.clinic.name}`} value={applyName} onChange={setApplyName} /> : null}
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

export default withAccess(ImportScreen, "clinic_patients", true);
