import { useMemo, useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { useTheme } from "@/hooks/useTheme";
import { useRole, withAccess } from "@/hooks/useRole";
import { sanitizePlanTemplates, templateSummary } from "@/lib/planTemplates";
import { sanitizeRxTemplates, sanitizeSessionTemplates, uniqueName } from "@/lib/templates";
import { deleteWithUndo } from "@/lib/undoDelete";
import { toast } from "@/store/useToast";
import { useSettings } from "@/store/useSettings";
import { useClinicBento } from "@/hooks/useBento";
import { toneAt } from "@/design/bento";
import { BBig, BBtn, BEmpty, BSectionTitle, BSub, BTile } from "@/components/bento/kit";

type Kind = "session" | "rx" | "plan";
type Editing = { kind: Kind; id: string; name: string } | null;

const clip = (s: string, n = 70) => (s.length > n ? `${s.slice(0, n).trim()}…` : s);

/**
 * «قوالبي»: قوالب الجلسات والوصفات الشخصية للطبيب (تُنشأ من «حفظ كقالب» في نافذة الجلسة ونموذج الوصفة).
 * هنا فقط إعادة التسمية والحذف (مع «تراجع»). تُخزَّن في الإعدادات الشخصية، لا في بيانات العيادة المشتركة.
 */
function TemplatesScreen() {
  useTheme();
  const bento = useClinicBento();
  const canRx = useRole().can("clinic_prescriptions");
  const canPlans = useRole().can("clinic_treatment_plans");
  const rawS = useSettings((s) => s.sessionTemplates);
  const rawR = useSettings((s) => s.rxTemplates);
  const rawP = useSettings((s) => s.planTemplates);
  const update = useSettings((s) => s.update);
  const sessionTpls = useMemo(() => sanitizeSessionTemplates(rawS), [rawS]);
  const rxTpls = useMemo(() => sanitizeRxTemplates(rawR), [rawR]);
  const planTpls = useMemo(() => sanitizePlanTemplates(rawP), [rawP]);
  const [editing, setEditing] = useState<Editing>(null);

  const rename = () => {
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) {
      toast("اكتب اسمًا للقالب", "warn");
      return;
    }
    if (editing.kind === "session") {
      const others = sessionTpls.filter((t) => t.id !== editing.id);
      update({ sessionTemplates: sessionTpls.map((t) => (t.id === editing.id ? { ...t, name: uniqueName(name, others) } : t)) });
    } else if (editing.kind === "plan") {
      const others = planTpls.filter((t) => t.id !== editing.id);
      update({ planTemplates: planTpls.map((t) => (t.id === editing.id ? { ...t, name: uniqueName(name, others) } : t)) });
    } else {
      const others = rxTpls.filter((t) => t.id !== editing.id);
      update({ rxTemplates: rxTpls.map((t) => (t.id === editing.id ? { ...t, name: uniqueName(name, others) } : t)) });
    }
    setEditing(null);
  };

  const total = sessionTpls.length + (canPlans ? planTpls.length : 0) + (canRx ? rxTpls.length : 0);

  return (
    <Screen title="قوالب الجلسات والوصفات" subtitle={`${total} قالب`} back stats={[{ label: "الجلسات", value: sessionTpls.length }, ...(canPlans ? [{ label: "الخطط", value: planTpls.length }] : []), ...(canRx ? [{ label: "الوصفات", value: rxTpls.length }] : [])]}>
      {bento ? (
        <View style={{ gap: 8 }}>
          <BSub numberOfLines={4} size={12}>قوالبك الشخصية فقط، لا يراها غيرك. أنشئ قالبًا بزر «حفظ كقالب» عند تسجيل جلسة أو كتابة وصفة، وعدّل اسمه أو احذفه من هنا.</BSub>
          {total === 0 ? <BEmpty icon="docs" title="لا قوالب بعد" hint="اكتب ملاحظات جلسة أو وصفة متكررة ثم اضغط «حفظ كقالب»" /> : null}
          {sessionTpls.length > 0 ? <BSectionTitle title={`قوالب الجلسات (${sessionTpls.length})`} /> : null}
          {sessionTpls.map((t, i) => (
            <BTile key={t.id} tone={toneAt(i)} gap={4}>
              <BBig tone={toneAt(i)} size={15}>{t.name}</BBig>
              <BSub tone={toneAt(i)} size={12} numberOfLines={3}>{`${t.procedure ? `${t.procedure} • ` : ""}${clip(t.notes.replace(/\s*\n\s*/g, "، "))}`}</BSub>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                <BBtn label="إعادة تسمية" icon="create-outline" variant="soft" onPress={() => setEditing({ kind: "session", id: t.id, name: t.name })} />
                <BBtn
                  label="حذف"
                  icon="trash-outline"
                  variant="soft"
                  onPress={() => deleteWithUndo(useSettings, "sessionTemplates", t.id, () => update({ sessionTemplates: sessionTpls.filter((x) => x.id !== t.id) }), "حُذف القالب")}
                />
              </View>
            </BTile>
          ))}
          {canRx && rxTpls.length > 0 ? <BSectionTitle title={`قوالب الوصفات (${rxTpls.length})`} /> : null}
          {canRx
            ? rxTpls.map((t, i) => (
                <BTile key={t.id} tone={toneAt(i)} gap={4}>
                  <BBig tone={toneAt(i)} size={15}>{t.name}</BBig>
                  <BSub tone={toneAt(i)} size={12} numberOfLines={3}>{`${t.lines.length} دواء: ${clip(t.lines.map((l) => l.drug).join("، "))}${t.notes ? ` • ${clip(t.notes, 40)}` : ""}`}</BSub>
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                    <BBtn label="إعادة تسمية" icon="create-outline" variant="soft" onPress={() => setEditing({ kind: "rx", id: t.id, name: t.name })} />
                    <BBtn
                      label="حذف"
                      icon="trash-outline"
                      variant="soft"
                      onPress={() => deleteWithUndo(useSettings, "rxTemplates", t.id, () => update({ rxTemplates: rxTpls.filter((x) => x.id !== t.id) }), "حُذف القالب")}
                    />
                  </View>
                </BTile>
              ))
            : null}
        </View>
      ) : (
        <>
      <Text className="text-xs text-muted mb-3 leading-5">
        قوالبك الشخصية فقط، لا يراها غيرك. أنشئ قالبًا بزر «حفظ كقالب» عند تسجيل جلسة أو كتابة وصفة، وعدّل اسمه أو احذفه من هنا.
      </Text>

      {total === 0 ? (
        <EmptyState icon="bookmark-outline" title="لا قوالب بعد" hint="اكتب ملاحظات جلسة أو وصفة متكررة ثم اضغط «حفظ كقالب»" />
      ) : null}

      {sessionTpls.length > 0 ? (
        <View className="mb-4">
          <Text w="semi" className="mb-2">قوالب الجلسات ({sessionTpls.length})</Text>
          {sessionTpls.map((t) => (
            <Card key={t.id} className="mb-2">
              <Text w="semi" numberOfLines={1}>{t.name}</Text>
              <Text className="text-xs text-muted mt-0.5">
                {t.procedure ? `${t.procedure} • ` : ""}
                {clip(t.notes.replace(/\s*\n\s*/g, "، "))}
              </Text>
              <View className="flex-row gap-2 mt-2">
                <Button small label="إعادة تسمية" icon="create-outline" variant="soft" onPress={() => setEditing({ kind: "session", id: t.id, name: t.name })} />
                <Button
                  small
                  label="حذف"
                  icon="trash-outline"
                  variant="soft"
                  onPress={() =>
                    deleteWithUndo(useSettings, "sessionTemplates", t.id, () => update({ sessionTemplates: sessionTpls.filter((x) => x.id !== t.id) }), "حُذف القالب")
                  }
                />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      {canRx && rxTpls.length > 0 ? (
        <View className="mb-4">
          <Text w="semi" className="mb-2">قوالب الوصفات ({rxTpls.length})</Text>
          {rxTpls.map((t) => (
            <Card key={t.id} className="mb-2">
              <Text w="semi" numberOfLines={1}>{t.name}</Text>
              <Text className="text-xs text-muted mt-0.5">
                {t.lines.length} دواء: {clip(t.lines.map((l) => l.drug).join("، "))}
                {t.notes ? ` • ${clip(t.notes, 40)}` : ""}
              </Text>
              <View className="flex-row gap-2 mt-2">
                <Button small label="إعادة تسمية" icon="create-outline" variant="soft" onPress={() => setEditing({ kind: "rx", id: t.id, name: t.name })} />
                <Button
                  small
                  label="حذف"
                  icon="trash-outline"
                  variant="soft"
                  onPress={() => deleteWithUndo(useSettings, "rxTemplates", t.id, () => update({ rxTemplates: rxTpls.filter((x) => x.id !== t.id) }), "حُذف القالب")}
                />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

        </>
      )}

      {canPlans && planTpls.length > 0 ? (
        <View className="mb-4">
          <Text w="semi" className="mb-2">قوالب الخطط ({planTpls.length})</Text>
          {planTpls.map((t) => (
            <Card key={t.id} className="mb-2">
              <Text w="semi" numberOfLines={1}>{t.name}</Text>
              <Text className="text-xs text-muted mt-0.5">{templateSummary(t)}</Text>
              <View className="flex-row gap-2 mt-2">
                <Button small label="إعادة تسمية" icon="create-outline" variant="soft" onPress={() => setEditing({ kind: "plan", id: t.id, name: t.name })} />
                <Button
                  small
                  label="حذف"
                  icon="trash-outline"
                  variant="soft"
                  onPress={() => deleteWithUndo(useSettings, "planTemplates", t.id, () => update({ planTemplates: planTpls.filter((x) => x.id !== t.id) }), "حُذف القالب")}
                />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title="إعادة تسمية القالب">
        <Field label="الاسم" value={editing?.name ?? ""} onChangeText={(v) => setEditing((e) => (e ? { ...e, name: v } : e))} />
        <Button label="حفظ" icon="checkmark" type="private" onPress={rename} />
      </Sheet>
    </Screen>
  );
}

export default withAccess(TemplatesScreen, "clinic_sessions");
