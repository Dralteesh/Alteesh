import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { Linking, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { BActions, BBtn, BTile } from "@/components/bento/kit";
import { Text } from "@/components/ui/Text";
import { todayISO } from "@/lib/common/dates";
import { initial } from "@/lib/common/format";
import { absentLabel, type NeedRow } from "@/lib/patients/needs";
import { whatsappLink } from "@/lib/messaging/phone";
import { waPhone, waName } from "@/lib/patients/guardian";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";

export const KIND: Record<NeedRow["kind"], { label: string; hex: string }> = {
  plan: { label: "خطة علاج", get hex() { return Clr.teal; } },
  ortho: { label: "تقويم", get hex() { return "#0E7490"; } },
  lab: { label: "مخبر", get hex() { return Clr.warn; } },
  manual: { label: "انتظار", get hex() { return Clr.info; } },
};

/** يفتح نموذج الموعد مملوءًا من صف الاحتياج (بنود الخطة والأسنان والإجراء) */
export function bookParams(r: NeedRow): Record<string, string> {
  const params: Record<string, string> = { patientId: r.patient.id, procedure: r.procedure.split("،")[0] };
  const d = r.due && r.due >= todayISO() ? r.due : todayISO();
  params.date = d;
  if (r.planItemIds.length) params.planItemIds = r.planItemIds.join(",");
  if (r.teeth.length) params.teeth = r.teeth.join(",");
  if (r.waitId) params.waitId = r.waitId;
  return params;
}

/** رسالة واتساب «نودّ ترتيب موعدك»؛ وللمُدخل يدويًا تُعلَّم «تمت مراسلته». مشتركة بين القائمة والجدول */
export function needsWhatsapp(r: NeedRow, clinicName: string | undefined, setWaitStatus: (id: string, s: "notified") => void): void {
  if (!waPhone(r.patient)) return;
  if (r.waitId) setWaitStatus(r.waitId, "notified");
  const what = `${r.procedure}${r.teeth.length ? ` (سن ${r.teeth.join("،")})` : ""}`;
  Linking.openURL(
    whatsappLink(waPhone(r.patient)!, `السلام عليكم ${waName(r.patient)}، نودّ ترتيب موعدك القادم: ${what}. متى يناسبك؟${clinicName ? ` — ${clinicName}` : ""}`),
  );
}

/** أول احتياج (الأهم) لكل مريض، والباقي يُذكر نصًّا */
export function onePerPatient(rows: NeedRow[]): { row: NeedRow; more: string[] }[] {
  const m = new Map<string, { row: NeedRow; more: string[] }>();
  for (const r of rows) {
    const g = m.get(r.patient.id);
    if (g) g.more.push(r.procedure);
    else m.set(r.patient.id, { row: r, more: [] });
  }
  return [...m.values()];
}

/** قائمة صفوف «يحتاجون موعدًا»: احجز / واتساب / (إسقاط للمُدخل يدويًا) */
export function NeedsList({ rows, compact }: { rows: NeedRow[]; compact?: boolean }) {
  const router = useRouter();
  const clinicName = useSettings((s) => s.clinicName);
  const setWaitStatus = useExtras((s) => s.setWaitStatus);

  const whatsapp = (r: NeedRow) => needsWhatsapp(r, clinicName, setWaitStatus);

  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {onePerPatient(rows).map(({ row: r, more }) => {
        const k = KIND[r.kind];
        return (
          <View key={r.key} style={{ flexGrow: 1, flexBasis: 320, maxWidth: "100%" }}>
          <BTile>
            <View className="flex-row items-center gap-3">
              <View className="w-10 h-10 rounded-full bg-private-soft items-center justify-center">
                <Text w="bold" className="text-private-ink">
                  {initial(r.patient.name)}
                </Text>
              </View>
              <Pressable className="flex-1" onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: r.patient.id } })}>
                <Text w="bold">{r.patient.name}</Text>
                <Text className="text-xs text-muted" numberOfLines={compact ? 1 : 2}>
                  {r.procedure}
                  {r.teeth.length ? ` • سن ${r.teeth.join("،")}` : ""}
                </Text>
                {more.length ? <Text className="text-xs text-muted" numberOfLines={1}>{`أيضًا: ${more.join("، ")}`}</Text> : null}
              </Pressable>
              <View style={{ alignItems: "flex-end", gap: 4 }}>
                <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: k.hex + "22" }}>
                  <Text w="semi" className="text-xs" style={{ color: k.hex }}>
                    {k.label}
                  </Text>
                </View>
                {r.absentWeeks ? (
                  <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: Clr.badBg }} accessibilityLabel={`${absentLabel(r.absentWeeks)} عن التقويم`}>
                    <Text w="bold" className="text-xs" style={{ color: Clr.badInk }}>
                      {absentLabel(r.absentWeeks)}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
            <View className="flex-row items-center gap-1.5 mt-2">
              <Ionicons name={r.overdue ? "alert-circle" : "time-outline"} size={15} color={r.overdue ? Clr.bad : Clr.mute} />
              <Text className="text-xs" style={{ color: r.overdue ? Clr.bad : Clr.mute }}>
                {r.reason}
              </Text>
            </View>
            {(
              <BActions>
                <BBtn label="احجز" onPress={() => router.push({ pathname: "/clinic/appointment-form", params: bookParams(r) })} />
                {waPhone(r.patient) ? <BBtn label="واتساب" variant="good" onPress={() => whatsapp(r)} /> : null}
                {r.waitId && !compact ? <BBtn label="إسقاط" variant="soft" onPress={() => setWaitStatus(r.waitId!, "dropped")} /> : null}
              </BActions>
            )}
          </BTile>
          </View>
        );
      })}
    </View>
  );
}
