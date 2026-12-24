import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { BBtn, BChip, BChipRow, BEmpty, BInput, BListCard, BListRow, BPill, BSub } from "@/components/bento/kit";
import { SwipeRow } from "@/components/ui/SwipeRow";
import { Text } from "@/components/ui/Text";
import { patientFlags } from "@/lib/alerts";
import { initial } from "@/lib/format";
import { Clr } from "@/design/ui";
import { DoctorFilterRow } from "@/components/clinic/DoctorFilterRow";
import type { PatientList, PFilter } from "@/components/clinic/hub/usePatientList";
import { B, BS } from "@/design/bento";
import { telLink, whatsappLink } from "@/lib/phone";
import { waPhone } from "@/lib/guardian";
import { fmtMoneyP } from "@/lib/privacy";

const FILTERS: { value: PFilter; label: string }[] = [
  { value: "active", label: "قيد المعالجة" },
  { value: "finished", label: "أنهى العلاج" },
  { value: "all", label: "الكل" },
];

type Props = { list: PatientList; balanceById: Map<string, number>; rwPat: boolean; currency: string };

/** تبويب المرضى: سطر لكل مريض بأول حرف من اسمه */
export function PatientsTabBento({ list, balanceById, rwPat, currency }: Props) {
  const router = useRouter();
  const { query, setQuery, pFilter, setPFilter, doctor, setDoctor, shown, setShown, filtered, page } = list;
  return (
    <View style={{ marginTop: BS.gapLg, gap: BS.gap }}>
      <BInput value={query} onChangeText={setQuery} placeholder="ابحث بالاسم أو الهاتف" accessibilityLabel="بحث المرضى" />
      <BChipRow>
        {FILTERS.map((f) => (
          <BChip key={f.value} label={f.label} selected={pFilter === f.value} onPress={() => setPFilter(f.value)} />
        ))}
      </BChipRow>
      <DoctorFilterRow value={doctor} onChange={setDoctor} />

      {filtered.length === 0 ? (
        query.trim() ? (
          <BEmpty icon="search" title="لا نتائج" hint={`لا مريض يطابق «${query.trim()}»`} actionLabel="مسح البحث" onAction={() => setQuery("")} />
        ) : (
          <BEmpty
            icon="people"
            title="لا يوجد مرضى"
            hint="أضف أول مريض لتبدأ"
            actionLabel={rwPat ? "مريض جديد" : undefined}
            onAction={rwPat ? () => router.push("/clinic/patient-form") : undefined}
          />
        )
      ) : (
        <>
          <BSub size={12}>{`${filtered.length} مريض`}</BSub>
          <BListCard>
            {filtered.slice(0, shown).map((p, i, arr) => {
              const bal = balanceById.get(p.id) ?? 0;
              const phone = waPhone(p);
              const alert = patientFlags(p).length > 0 || !!p.medicalAlerts?.trim();
              const sub = [p.phone || "بدون هاتف", p.status === "finished" ? "أنهى العلاج" : null, ...(p.tags ?? [])].filter(Boolean).join(" • ");
              return (
                // سحب السطر يُظهر واتساب والاتصال (وهما أيضًا داخل ملف المريض)
                <SwipeRow
                  key={p.id}
                  left={phone ? { label: "واتساب", icon: "logo-whatsapp", color: Clr.good, onPress: () => Linking.openURL(whatsappLink(phone, "")) } : undefined}
                  right={phone ? { label: "اتصال", icon: "call-outline", color: Clr.accent, onPress: () => Linking.openURL(telLink(phone)) } : undefined}
                >
                  <View>
                    <BListRow
                      title={p.name}
                      sub={sub}
                      leading={
                        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: B.blue }}>
                          <Text w="bold" style={{ fontSize: 17, color: B.ink }}>{initial(p.name)}</Text>
                        </View>
                      }
                      trailing={
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          {alert ? <Ionicons name="warning" size={16} color={Clr.bad} accessibilityLabel="تنبيه طبي" /> : null}
                          {bal > 0 ? <BPill label={fmtMoneyP(bal, currency)} tone="bad" /> : null}
                        </View>
                      }
                      onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: p.id } })}
                      last={i === arr.length - 1}
                    />
                  </View>
                </SwipeRow>
              );
            })}
          </BListCard>
        </>
      )}
      {filtered.length > shown ? (
        <BBtn label={`عرض المزيد (${filtered.length - shown})`} icon="chevron-down" flex={false} onPress={() => setShown((n) => n + page)} />
      ) : null}
    </View>
  );
}
