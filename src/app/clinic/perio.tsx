import { useOpenPatient } from "@/hooks/clinic/useOpenPatient";
import { toast } from "@/store/ui/useToast";
import { deleteWithUndo } from "@/lib/common/undoDelete";
import { Clr } from "@/design/ui";
import { buildDocCtx } from "@/lib/documents/docCtx";
import { Pressable } from "@/components/ui/Press";
import { useState } from "react";
import { Alert, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { LOWER_TEETH, UPPER_TEETH } from "@/constants/clinic";
import { fmtDateShort, todayISO } from "@/lib/common/dates";
import { EMPTY_TOOTH, parsePd, perioStats } from "@/lib/dental/perio";
import { sharePdf } from "@/lib/documents/pdf";
import { perioHtml, type DocCtx } from "@/lib/documents/pdfHtml";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";
import type { PerioTooth } from "@/types/extras";
import { withAccess } from "@/hooks/clinic/useRole";
import { BBtn, BChip, BChipRow, BEmpty, BInput, BPill, BSub, BTile, BTileHead } from "@/components/bento/kit";
import { B } from "@/design/bento";

const SITES = ["وحشي", "وسط", "أنسي"];

/** مخطط اللثة: عمق الجيب على 6 مواقع لكل سن مع النزف والتراجع والحركة */
function PerioScreen() {
  const { patientId } = useLocalSearchParams<{ patientId: string }>();
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const openPatient = useOpenPatient();
  const charts = useExtras((s) => s.perioCharts);
  const addPerio = useExtras((s) => s.addPerio);
  const updatePerio = useExtras((s) => s.updatePerio);
  const removePerio = useExtras((s) => s.removePerio);
  const clinicName = useSettings((s) => s.clinicName);
  const clinicLogo = useSettings((s) => s.clinicLogo);
  const doctorName = useSettings((s) => s.doctorName);
  const currency = useSettings((s) => s.currency);
  const green = TYPE_META.private.hex;

  const [editing, setEditing] = useState<{ id?: string; date: string; teeth: Record<string, PerioTooth> } | null>(null);
  const [tooth, setTooth] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!patient) return <Screen title="اللثة" back><Text className="text-muted">المريض غير موجود.</Text></Screen>;
  const mine = charts.filter((c) => c.patientId === patient.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const ctx = (): DocCtx => buildDocCtx();

  const pdf = async (date: string, teeth: Record<string, PerioTooth>) => {
    setBusy(true);
    const err = await sharePdf(perioHtml(ctx(), patient, date, teeth, perioStats(teeth)), `لثة-${patient.name}`);
    setBusy(false);
    if (err) Alert.alert("PDF", err);
  };

  const patchTooth = (k: string, f: (t: PerioTooth) => PerioTooth) =>
    setEditing((e) => (e ? { ...e, teeth: { ...e.teeth, [k]: f(e.teeth[k] ?? EMPTY_TOOTH()) } } : e));

  const saveEditing = () => {
    if (!editing) return;
    const teeth = Object.fromEntries(Object.entries(editing.teeth).filter(([, t]) => t.bop || t.pd.some((v) => v != null) || t.rec != null || t.mob != null));
    if (!Object.keys(teeth).length) return toast("أدخل قياسات سن واحد على الأقل.", "warn");
    if (editing.id) updatePerio(editing.id, { teeth, date: editing.date });
    else addPerio({ patientId: patient.id, date: editing.date, teeth });
    setEditing(null);
    setTooth(null);
  };
  const leave = () => {
    setEditing(null);
    setTooth(null);
  };
  const iconBtn = { width: 44, height: 44, alignItems: "center", justifyContent: "center" } as const;

  if (editing) {
    const cur = tooth ? editing.teeth[tooth] ?? EMPTY_TOOTH() : null;
    const st = perioStats(editing.teeth);
    const row = (keys: string[]) => (
      <View className="flex-row flex-wrap gap-1.5 mb-1.5 justify-center">
        {keys.map((k) => {
          const t = editing.teeth[k];
          const has = !!t && (t.bop || t.pd.some((v) => v != null));
          const deep = !!t && t.pd.some((v) => (v ?? 0) >= 4);
          return (
            <Pressable
              key={k}
              onPress={() => setTooth(k)}
              className="rounded-lg items-center justify-center"
              style={{ width: 38, height: 38, backgroundColor: tooth === k ? green : deep ? Clr.badBg : has ? Clr.goodBg : Clr.bgSoft }}
            >
              <Text w="semi" style={{ color: tooth === k ? Clr.white : Clr.ink }}>
                {k}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
    const rowB = (keys: string[]) => (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
        {keys.map((k) => {
          const t = editing.teeth[k];
          const has = !!t && (t.bop || t.pd.some((v) => v != null));
          const deep = !!t && t.pd.some((v) => (v ?? 0) >= 4);
          const on = tooth === k;
          return (
            <Pressable
              key={k}
              accessibilityLabel={`السن ${k}`}
              onPress={() => setTooth(k)}
              style={{ width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: on ? B.navy : deep ? B.badBg : has ? B.goodBg : B.light }}
            >
              <Text w="semi" style={{ color: on ? B.onNavy : B.ink }}>
                {k}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
    return (
        <Screen
          title="قياسات اللثة"
          subtitle={patient.name}
          onSubtitlePress={openPatient(patient)}
          back
          stats={[{ label: "أسنان مقاسة", value: st.teeth }, { label: "نزف", value: `${Math.round(st.bopPct * 100)}٪` }]}
          cta={{ label: "حفظ", onPress: saveEditing, icon: "checkmark" }}
        >
          <BTile tone="light">
            <BTileHead label="مخطط الأسنان" icon="dentition" />
            {rowB(UPPER_TEETH)}
            {rowB(LOWER_TEETH)}
            <BSub numberOfLines={3} size={12}>
              {st.teeth} أسنان مقاسة • متوسط {st.avg.toFixed(1)} مم • ≥4 مم: {Math.round(st.deepPct * 100)}% • نزف {Math.round(st.bopPct * 100)}%
            </BSub>
          </BTile>
          {tooth && cur ? (
            <BTile tone="blue">
              <BTileHead label={`السن ${tooth}`} icon="tooth" tone="blue" />
              {[0, 1].map((side) => (
                <View key={side} style={{ gap: 4 }}>
                  <BSub tone="blue" size={12}>
                    {side === 0 ? "الجهة الدهليزية" : "الجهة اللسانية"} (عمق الجيب مم)
                  </BSub>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {[0, 1, 2].map((j) => {
                      const idx = side * 3 + j;
                      return (
                        <BInput
                          key={j}
                          style={{ flex: 1 }}
                          label={SITES[j]}
                          value={cur.pd[idx] == null ? "" : String(cur.pd[idx])}
                          onChangeText={(v) => patchTooth(tooth, (t) => ({ ...t, pd: t.pd.map((x, i) => (i === idx ? parsePd(v) : x)) }))}
                          keyboardType="number-pad"
                          maxLength={2}
                        />
                      );
                    })}
                  </View>
                </View>
              ))}
              <BChipRow>
                <BChip label="نزف عند الجس" selected={cur.bop} onPress={() => patchTooth(tooth, (t) => ({ ...t, bop: !t.bop }))} />
                {[0, 1, 2, 3].map((m) => (
                  <BChip key={m} label={`حركة ${m}`} selected={(cur.mob ?? 0) === m && cur.mob !== undefined} onPress={() => patchTooth(tooth, (t) => ({ ...t, mob: t.mob === m ? undefined : m }))} />
                ))}
              </BChipRow>
              <BChipRow>
                {[0, 1, 2, 3, 4, 5].map((r) => (
                  <BChip key={r} label={`تراجع ${r} مم`} selected={cur.rec === r} onPress={() => patchTooth(tooth, (t) => ({ ...t, rec: t.rec === r ? undefined : r }))} />
                ))}
              </BChipRow>
            </BTile>
          ) : (
            <Text style={{ fontSize: 14, color: B.muted, textAlign: "center", marginTop: 8 }}>اضغط سنًا من المخطط لإدخال قياساته.</Text>
          )}
          <BBtn label="رجوع بدون حفظ" variant="soft" flex={false} onPress={leave} />
        </Screen>
      );
  }

  return (
    <Screen
      title="مخطط اللثة"
      subtitle={patient.name}
      onSubtitlePress={openPatient(patient)}
      back
      stats={[{ label: "الفحوصات", value: mine.length }]}
      cta={{ label: "فحص لثة جديد", onPress: () => setEditing({ date: todayISO(), teeth: {} }), icon: "add" }}
    >
      {(
        mine.length === 0 ? (
          <BEmpty icon="dentition" title="لا فحوصات لثة" hint="سجّل قياسات الجيوب وتابع تطورها" />
        ) : (
          mine.map((c, i) => {
            const st = perioStats(c.teeth);
            const prev = mine[i + 1] ? perioStats(mine[i + 1].teeth) : null;
            const diff = prev ? st.avg - prev.avg : null;
            const t = "light" as const;
            return (
              <BTile key={c.id} tone={t}>
                <BTileHead label={fmtDateShort(c.date)} icon="dentition" tone={t} />
                <BSub tone={t} numberOfLines={3} size={12}>
                  {st.teeth} أسنان • متوسط {st.avg.toFixed(1)} مم • ≥4 مم {Math.round(st.deepPct * 100)}% • نزف {Math.round(st.bopPct * 100)}%
                </BSub>
                {diff != null ? (
                  <View style={{ flexDirection: "row" }}>
                    <BPill
                      tone={diff > 0.05 ? "bad" : diff < -0.05 ? "good" : "gray"}
                      label={`${diff > 0.05 ? "ساء" : diff < -0.05 ? "تحسّن" : "ثابت"} عن الفحص السابق (${diff > 0 ? "+" : ""}${diff.toFixed(1)} مم)`}
                    />
                  </View>
                ) : null}
                <BChipRow>
                  <BChip label="تعديل" onPress={() => setEditing({ id: c.id, date: c.date, teeth: { ...c.teeth } })} />
                  <BChip label="PDF" onPress={() => !busy && pdf(c.date, c.teeth)} />
                  <Pressable
                    accessibilityLabel="حذف فحص اللثة"
                    style={iconBtn}
                    onPress={() => deleteWithUndo(useExtras, "perioCharts", c.id, () => removePerio(c.id), "حُذف فحص اللثة")}
                  >
                    <Ionicons name="trash-outline" size={20} color={B.badInk} />
                  </Pressable>
                </BChipRow>
              </BTile>
            );
          })
        )
      )}
    </Screen>
  );
}

export default withAccess(PerioScreen, "clinic_perio_charts");
