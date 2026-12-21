import { Clr } from "@/design/ui";
import { TagPills } from "@/components/clinic/TagPills";
import { TYPE_META } from "@/constants/shiftTypes";
import { Linking, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { initial } from "@/lib/format";
import { fmtMoneyP } from "@/lib/privacy";
import { inputAlign } from "@/lib/rtl";
import { telLink, whatsappLink } from "@/lib/phone";
import { waPhone } from "@/lib/guardian";
import { SwipeRow, type SwipeAction } from "@/components/ui/SwipeRow";
import type { PatientList } from "./usePatientList";
import { DoctorFilterRow } from "@/components/clinic/DoctorFilterRow";
import { useClinicBento } from "@/hooks/useBento";
import { PatientsTabBento } from "@/components/bento/screens/PatientsTabBento";
import { usePerfMount } from "@/lib/perf";
import { LastProcBadge } from "@/components/clinic/LastProcBadge";
import { useTypeColors } from "@/hooks/useTypeColors";
import { procedureHex } from "@/lib/typeColor";
import { useProcedures } from "@/hooks/useProcedures";
import { useRole } from "@/hooks/useRole";
import { lastProcedureMap } from "@/lib/lastProcedure";
import { procedureIcon } from "@/lib/procedures";
import { useClinic } from "@/store/useClinic";
import { useMemo } from "react";

type Props = {
  list: PatientList;
  balanceById: Map<string, number>;
  rwPat: boolean;
  currency: string;
};

export function PatientsTab(props: Props) {
  usePerfMount("قائمة المرضى", `${props.list.filtered.length} صف`);
  return useClinicBento() ? <PatientsTabBento {...props} /> : <PatientsTabClassic {...props} />;
}

function PatientsTabClassic({ list, balanceById, rwPat, currency }: Props) {
  const router = useRouter();
  const { query, setQuery, pFilter, setPFilter, doctor, setDoctor, shown, setShown, filtered: filteredPatients, page } = list;
  // شارة «آخر إجراء» على دائرة المريض (لمن يحقّ له رؤية المواعيد فقط)
  const seesAppts = useRole().can("clinic_appointments");
  const appointments = useClinic((s) => s.appointments);
  const sessions = useClinic((s) => s.sessions);
  const procList = useProcedures();
  const lastProc = useMemo(() => (seesAppts ? lastProcedureMap(appointments, sessions) : new Map<string, string>()), [seesAppts, appointments, sessions]);
  const typeColors = useTypeColors();
  return (
    <View className="mt-4">
      <View className="flex-row items-center gap-2 bg-surface border border-line rounded-2xl px-3 mb-3">
        <Ionicons name="search" size={20} color={Clr.faint} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="ابحث بالاسم أو الهاتف"
          placeholderTextColor={Clr.faint}
          style={{
            flex: 1,
            fontFamily: "Cairo_400Regular",
            fontSize: 15,
            paddingVertical: 11,
            textAlign: inputAlign(),
            color: Clr.ink,
          }}
        />
      </View>
      <View className="flex-row gap-2 mb-3">
        <Chip label="قيد المعالجة" selected={pFilter === "active"} color={TYPE_META.private.hex} onPress={() => setPFilter("active")} />
        <Chip label="أنهى العلاج" selected={pFilter === "finished"} color={TYPE_META.private.hex} onPress={() => setPFilter("finished")} />
        <Chip label="الكل" selected={pFilter === "all"} color={TYPE_META.private.hex} onPress={() => setPFilter("all")} />
      </View>
      <DoctorFilterRow value={doctor} onChange={setDoctor} />

      {filteredPatients.length > 0 ? (
        <Text className="text-xs text-muted mb-2">{`${filteredPatients.length} مريض • اسحب الصف للاتصال أو واتساب`}</Text>
      ) : null}
      {filteredPatients.length === 0 ? (
        query.trim() ? (
          <EmptyState icon="search-outline" title="لا نتائج" hint={`لا مريض يطابق «${query.trim()}»`} actionLabel="مسح البحث" onAction={() => setQuery("")} />
        ) : (
          <EmptyState
            icon="people-outline"
            title="لا يوجد مرضى"
            hint="أضف أول مريض لتبدأ"
            actionLabel={rwPat ? "مريض جديد" : undefined}
            onAction={rwPat ? () => router.push("/clinic/patient-form") : undefined}
          />
        )
      ) : (
        filteredPatients.slice(0, shown).map((p) => {
          const bal = balanceById.get(p.id) ?? 0;
          const callAct: SwipeAction | undefined = waPhone(p)
            ? { label: "اتصال", icon: "call-outline", color: Clr.accent, onPress: () => Linking.openURL(telLink(waPhone(p)!)) }
            : undefined;
          const waAct: SwipeAction | undefined = waPhone(p)
            ? { label: "واتساب", icon: "logo-whatsapp", color: "#25A244", onPress: () => Linking.openURL(whatsappLink(waPhone(p)!, "")) }
            : undefined;
          return (
            <View key={p.id} className="mb-2">
            <SwipeRow left={callAct} right={waAct}>
            <PressableScale
              className="flex-row items-center gap-3 bg-surface border border-line rounded-2xl px-3 py-3"
              onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: p.id } })}
            >
              <View>
                <View className="w-11 h-11 rounded-full bg-private-soft items-center justify-center">
                  <Text w="bold" className="text-private-ink text-lg">
                    {initial(p.name)}
                  </Text>
                </View>
                {lastProc.has(p.id) ? <LastProcBadge icon={procedureIcon(lastProc.get(p.id), procList)} ring={procedureHex(lastProc.get(p.id), typeColors)} /> : null}
              </View>
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <Text w="bold" numberOfLines={1} className="flex-shrink">
                    {p.name}
                  </Text>
                  {p.medicalAlerts ? <Ionicons name="warning" size={15} color={Clr.bad} /> : null}
                </View>
                <Text className="text-xs text-muted">{p.phone || "بدون هاتف"}</Text>
                {p.tags?.length ? <View className="mt-1"><TagPills tags={p.tags} /></View> : null}
              </View>
              {bal > 0 ? (
                <View className="rounded-full bg-red-50 px-2.5 py-1">
                  <Text w="semi" className="text-xs text-danger">
                    {fmtMoneyP(bal, currency)}
                  </Text>
                </View>
              ) : null}
            </PressableScale>
            </SwipeRow>
            </View>
          );
        })
      )}
      {filteredPatients.length > shown ? (
        <View className="mt-1">
          <Button small variant="soft" label={`عرض المزيد (${filteredPatients.length - shown})`} icon="chevron-down" onPress={() => setShown((n) => n + page)} />
        </View>
      ) : null}
    </View>
  );
}
