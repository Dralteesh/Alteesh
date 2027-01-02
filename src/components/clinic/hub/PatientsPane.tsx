// قائمة المرضى لشاشة «قائمة + تفاصيل» على ويندوز (clinic/patients). صفوف ثابتة الارتفاع، وتنقّل بالأسهم، و«/» للبحث.
import { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { IconButton } from "@/components/ui/Button";
import { BBtn, BChip, BChipRow, BEmpty, BPill } from "@/components/bento/kit";
import { B, BS } from "@/design/bento";
import { patientFlags } from "@/lib/patients/alerts";
import { Text, useFontScale } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { useRole } from "@/hooks/clinic/useRole";
import { useScreenShortcuts } from "@/hooks/ui/useScreenShortcuts";
import { scrollToReveal, shownFor, stepIndex } from "@/lib/desktop/listNav";
import { initial } from "@/lib/common/format";
import { fmtMoneyP } from "@/lib/security/privacy";
import { inputAlign } from "@/lib/platform/rtl";
import { patientBalance, useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { canOpenViewer, openPatientViewer } from "@/lib/desktop/desktopWindows";
import { DoctorFilterRow } from "@/components/clinic/tools/DoctorFilterRow";
import { usePatientList } from "./usePatientList";
import { LastProcBadge } from "@/components/clinic/patient/LastProcBadge";
import { useTypeColors } from "@/hooks/clinic/useTypeColors";
import { procedureHex } from "@/lib/patients/typeColor";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import { lastProcedureMap } from "@/lib/patients/lastProcedure";
import { procedureIcon } from "@/lib/treatment/procedures";

const ROW_H = 72;
const GAP = BS.gap;

type Props = { selectedId?: string; onSelect: (id: string) => void };

export function PatientsPane({ selectedId, onSelect }: Props) {
  const router = useRouter();
  const { can } = useRole();
  // الصف يكبر مع «حجم الخط» كي لا يُقصّ الاسم
  const rowH = Math.round(ROW_H * useFontScale());
  const rwPat = can("clinic_patients", true);
  const canPay = can("clinic_payments");
  const currency = useSettings((s) => s.currency);
  const patients = useClinic((s) => s.patients);
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const appointments = useClinic((s) => s.appointments);
  const seesAppts = can("clinic_appointments");
  const procList = useProcedures();
  const lastProc = useMemo(() => (seesAppts ? lastProcedureMap(appointments, sessions) : new Map<string, string>()), [seesAppts, appointments, sessions]);
  const typeColors = useTypeColors();
  const list = usePatientList(patients);
  const { query, setQuery, pFilter, setPFilter, doctor, setDoctor, shown, setShown, filtered, page } = list;

  // الأرصدة لا تُحسب لمن لا يرى المال
  const balanceById = useMemo(() => {
    const m = new Map<string, number>();
    if (!canPay) return m;
    for (const p of patients) m.set(p.id, patientBalance(p.id, sessions, payments).balance);
    return m;
  }, [canPay, patients, sessions, payments]);

  const [hover, setHover] = useState<string | null>(null);
  const searchRef = useRef<TextInput>(null);
  const scroller = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const viewH = useRef(0);

  const cur = filtered.findIndex((p) => p.id === selectedId);
  const live = useRef({ filtered, cur, shown });
  live.current = { filtered, cur, shown };

  const move = useCallback(
    (delta: number) => {
      const { filtered: items, cur: at, shown: n } = live.current;
      const next = stepIndex(items.length, at, delta);
      if (next < 0) return;
      if (next >= n) setShown(shownFor(next, n, page));
      const y = scrollToReveal(next * (rowH + GAP), rowH, scrollY.current, viewH.current);
      if (y !== null) scroller.current?.scrollTo({ y, animated: false });
      onSelect(items[next].id);
    },
    [onSelect, page, setShown, rowH],
  );

  useScreenShortcuts([
    { spec: "/", label: "البحث في المرضى", run: () => searchRef.current?.focus() },
    { spec: "Down", label: "المريض التالي", run: () => move(1) },
    { spec: "Up", label: "المريض السابق", run: () => move(-1) },
    ...(selectedId && canOpenViewer() ? [{ spec: "Ctrl+Shift+O", label: "فتح ملف المريض في نافذة منفصلة (عرض)", run: () => void openPatientViewer(selectedId) }] : []),
    ...(rwPat && selectedId ? [{ spec: "Ctrl+E", label: "تعديل المريض المحدد", run: () => router.push({ pathname: "/clinic/patient-form", params: { id: selectedId } }) }] : []),
  ]);

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 18, paddingBottom: 10, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text w="bold" style={{ fontSize: 22, color: Clr.ink, textAlign: "right" }}>
              المرضى
            </Text>
            <Text style={{ fontSize: 12, color: Clr.mute, textAlign: "right" }}>{`${filtered.length} من ${patients.length}`}</Text>
          </View>
          {selectedId && canOpenViewer() ? <IconButton icon="open-outline" label="فتح الملف في نافذة منفصلة (Ctrl+Shift+O)" onPress={() => void openPatientViewer(selectedId)} /> : null}
          {rwPat ? <BBtn label="مريض جديد" icon="add" flex={false} onPress={() => router.push("/clinic/patient-form")} /> : null}
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: BS.field, backgroundColor: B.light, borderRadius: BS.r.field, paddingHorizontal: 12 }}>
          <Ionicons name="search" size={19} color={Clr.faint} />
          <TextInput
            ref={searchRef}
            value={query}
            onChangeText={setQuery}
            placeholder="ابحث بالاسم أو الهاتف أو رقم الملف"
            placeholderTextColor={Clr.faint}
            accessibilityLabel="بحث المرضى"
            onKeyPress={(e) => {
              const k = e.nativeEvent.key;
              if (k === "ArrowDown" || k === "ArrowUp") {
                e.preventDefault();
                move(k === "ArrowDown" ? 1 : -1);
              }
            }}
            onSubmitEditing={() => {
              if (cur < 0 && filtered[0]) onSelect(filtered[0].id);
            }}
            style={[{ flex: 1, fontFamily: "Cairo_400Regular", fontSize: 16, paddingVertical: 11, textAlign: inputAlign(), color: Clr.ink }, { outlineWidth: 0 } as object]}
          />
          {query ? (
            <Pressable accessibilityLabel="مسح البحث" onPress={() => setQuery("")} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={Clr.faint} />
            </Pressable>
          ) : null}
        </View>

        <BChipRow>
          <BChip label="قيد المعالجة" selected={pFilter === "active"} onPress={() => setPFilter("active")} />
          <BChip label="أنهى العلاج" selected={pFilter === "finished"} onPress={() => setPFilter("finished")} />
          <BChip label="الكل" selected={pFilter === "all"} onPress={() => setPFilter("all")} />
        </BChipRow>
        <DoctorFilterRow value={doctor} onChange={setDoctor} />
      </View>

      {filtered.length === 0 ? (
        <View style={{ paddingHorizontal: 16 }}>
          {query.trim() ? (
            <BEmpty icon="search" title="لا نتائج" hint={`لا مريض يطابق «${query.trim()}»`} actionLabel="مسح البحث" onAction={() => setQuery("")} />
          ) : (
            <BEmpty icon="people" title="لا يوجد مرضى" hint="أضف أول مريض لتبدأ" actionLabel={rwPat ? "مريض جديد" : undefined} onAction={rwPat ? () => router.push("/clinic/patient-form") : undefined} />
          )}
        </View>
      ) : (
        <ScrollView
          ref={scroller}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 12, gap: GAP }}
          scrollEventThrottle={16}
          onScroll={(e) => {
            scrollY.current = e.nativeEvent.contentOffset.y;
          }}
          onLayout={(e) => {
            viewH.current = e.nativeEvent.layout.height;
          }}
        >
          {filtered.slice(0, shown).map((p) => {
            const on = p.id === selectedId;
            const bal = balanceById.get(p.id) ?? 0;
            return (
              <Pressable
                key={p.id}
                onPress={() => onSelect(p.id)}
                onHoverIn={() => setHover(p.id)}
                onHoverOut={() => setHover(null)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={{
                  height: rowH,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingHorizontal: 10,
                  borderRadius: BS.r.tile,
                  backgroundColor: on || hover === p.id ? B.blue : B.light,
                  borderWidth: 2,
                  borderColor: on ? B.navy : "transparent",
                }}
              >
                <View>
                  <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: on ? B.navy : B.blue }}>
                    <Text w="bold" style={{ fontSize: 16, color: on ? B.onNavy : B.ink }}>
                      {initial(p.name)}
                    </Text>
                  </View>
                  {lastProc.has(p.id) ? <LastProcBadge icon={procedureIcon(lastProc.get(p.id), procList)} size={18} ring={procedureHex(lastProc.get(p.id), typeColors)} /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text w="bold" numberOfLines={1} style={{ flexShrink: 1, fontSize: 16, color: B.ink, textAlign: "right" }}>
                      {p.name}
                    </Text>
                                      </View>
                  <Text numberOfLines={1} style={{ fontSize: 12, color: B.muted, textAlign: "right", writingDirection: p.phone ? "ltr" : "rtl" }}>
                    {p.phone || (p.fileNumber ? `ملف ${p.fileNumber}` : "بدون هاتف")}
                  </Text>
                </View>
                {patientFlags(p).length > 0 || p.medicalAlerts?.trim() ? <Ionicons name="warning" size={16} color={Clr.bad} accessibilityLabel="تنبيه طبي" /> : null}
                {bal > 0 ? <BPill label={fmtMoneyP(bal, currency)} tone="bad" /> : null}
              </Pressable>
            );
          })}
          {filtered.length > shown ? <BBtn variant="soft" flex={false} label={`عرض المزيد (${filtered.length - shown})`} icon="chevron-down" onPress={() => setShown((n) => n + page)} /> : null}
        </ScrollView>
      )}
      <View style={{ paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, borderTopColor: Clr.line }}>
        <Text style={{ fontSize: 12, color: Clr.mute, textAlign: "right" }}>↑ ↓ للتنقّل بين المرضى، و/ للبحث، وCtrl+E لتعديل المحدَّد</Text>
      </View>
    </View>
  );
}
