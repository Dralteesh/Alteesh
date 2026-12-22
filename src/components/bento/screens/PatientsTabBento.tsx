import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { BActions, BBig, BBtn, BChip, BChipRow, BEmpty, BGrid, BInput, BPill, BSub, BTile, BTileHead } from "@/components/bento/kit";
import { TagPills } from "@/components/clinic/TagPills";
import { DoctorFilterRow } from "@/components/clinic/DoctorFilterRow";
import type { PatientList, PFilter } from "@/components/clinic/hub/usePatientList";
import { BS, toneAt } from "@/design/bento";
import { telLink, whatsappLink } from "@/lib/phone";
import { waPhone } from "@/lib/guardian";
import { fmtMoneyP } from "@/lib/privacy";

const FILTERS: { value: PFilter; label: string }[] = [
  { value: "active", label: "قيد المعالجة" },
  { value: "finished", label: "أنهى العلاج" },
  { value: "all", label: "الكل" },
];

type Props = { list: PatientList; balanceById: Map<string, number>; rwPat: boolean; currency: string };

/** تبويب المرضى بشكل bento: بطاقتان في الصف */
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
          <BGrid>
            {filtered.slice(0, shown).map((p, i) => {
              const bal = balanceById.get(p.id) ?? 0;
              const tone = toneAt(i);
              const open = () => router.push({ pathname: "/clinic/patient/[id]", params: { id: p.id } });
              return (
                <BTile key={p.id} span={3} tone={tone} onPress={open} accessibilityLabel={p.name}>
                  <BTileHead tone={tone} icon="patient-plus" label={p.status === "finished" ? "أنهى العلاج" : "قيد المعالجة"} />
                  <BBig tone={tone}>{p.name}</BBig>
                  <BSub tone={tone} numberOfLines={1}>{bal > 0 ? `عليه ${fmtMoneyP(bal, currency)}` : "لا متبقٍ"}</BSub>
                  {p.medicalAlerts ? <BPill label="تنبيه طبي" tone="bad" /> : null}
                  {p.tags?.length ? <TagPills tags={p.tags} /> : null}
                  {waPhone(p) ? (
                    <BActions>
                      <BBtn label="واتساب" variant="good" onPress={() => Linking.openURL(whatsappLink(waPhone(p)!, ""))} />
                      <BBtn icon="call-outline" variant="soft" flex={false} accessibilityLabel="اتصال" onPress={() => Linking.openURL(telLink(waPhone(p)!))} />
                    </BActions>
                  ) : (
                    <BSub tone={tone} size={12}>بدون هاتف</BSub>
                  )}
                </BTile>
              );
            })}
          </BGrid>
        </>
      )}
      {filtered.length > shown ? (
        <BBtn label={`عرض المزيد (${filtered.length - shown})`} icon="chevron-down" flex={false} onPress={() => setShown((n) => n + page)} />
      ) : null}
    </View>
  );
}
