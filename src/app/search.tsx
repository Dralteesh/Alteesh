import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useMemo, useState } from "react";
import { TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { PressableScale } from "@/components/ui/PressableScale";
import { EmptyState } from "@/components/ui/EmptyState";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { inputAlign } from "@/lib/platform/rtl";
import { useClinic } from "@/store/clinic/useClinic";
import { PATH_TABLE } from "@/lib/account/permissions";
import { useRole } from "@/hooks/clinic/useRole";
import { useRecents } from "@/store/clinic/useRecents";
import { isHiddenRoute } from "@/lib/guide/launchHidden";
import { FEATURES } from "@/lib/guide/features";
import { guideSections } from "@/lib/guide/featureGuide";
import { appointmentsByType, parseTypeQuery, typeQueryShort } from "@/lib/patients/typeQuery";
import { patientMatches } from "@/lib/patients/patientSearch";
import { normAr } from "@/lib/smartParse/text";
import { toISO } from "@/lib/common/dates";

type Icon = keyof typeof Ionicons.glyphMap;
/** ألوان بطاقات الوصول السريع (أول ستة في السجل) */
const COLORS: Record<string, [string, string]> = {
  "/smart": ["#6366F1", "#E0E7FF"],
  "/calendar": [Clr.accent, Clr.privSoft],
  "/tasks": [Clr.good, Clr.goodBg],
  "/documents": [Clr.accent, Clr.privSoft],
  "/work-setup?tab=places": ["#EA580C", "#FFEDD5"],
};
const DESTS = FEATURES.map((f) => ({ ...f, icon: f.icon as Icon }));

const MAX_RESULTS = 12;
/** الشاشات المعروضة عند الفراغ */
const QUICK = DESTS.slice(0, 6);
const norm = normAr;

/** البحث الشامل: شاشات وإعدادات ومرضى (بالاسم أو الهاتف) */
export default function SearchScreen() {
  const router = useRouter();
  const patients = useClinic((s) => s.patients);
  const appointments = useClinic((s) => s.appointments);
  const payments = useClinic((s) => s.payments);
  const plans = useClinic((s) => s.plans);
  const sessions = useClinic((s) => s.sessions);
  const { can } = useRole();
  const [q, setQ] = useState("");
  const recents = useRecents((s) => s.items);
  const pushRecent = useRecents((s) => s.push);
  const clearRecents = useRecents((s) => s.clear);
  /** يسجّل الوجهة في «الأحدث» ثم ينتقل */
  const goTo = (href: string, title: string, icon: string) => {
    pushRecent({ href, title, icon });
    router.push(href as never);
  };

  const results = useMemo(() => {
    const k = norm(q.trim());
    if (!k) return [];
    const out: { key: string; title: string; hint: string; icon: Icon; go: () => void }[] = [];
    for (const d of DESTS) {
      if (isHiddenRoute(d.href)) continue;
      const need = PATH_TABLE[d.href];
      if (need && !can(need)) continue; // C2: لا تُعرض شاشة لا يملك الدور صلاحيتها
      if (norm(`${d.title} ${d.hint} ${d.words}`).includes(k)) {
        out.push({ key: d.href, title: d.title, hint: d.hint, icon: d.icon, go: () => goTo(d.href, d.title, String(d.icon)) });
      }
    }
    for (const p of patients) {
      if (patientMatches(p, q)) {
        out.push({
          key: `p:${p.id}`,
          title: p.name,
          hint: p.phone ? `مريض • ${p.phone}` : "مريض",
          icon: "person",
          go: () => router.push({ pathname: "/clinic/patient/[id]", params: { id: p.id } }),
        });
      }
    }
    // المواعيد والدفعات: باسم المريض أو الإجراء أو الملاحظة أو التاريخ، الأحدث أولًا
    const names = new Map(patients.map((p) => [p.id, p.name]));
    const newest = <T extends { date: string }>(list: T[], text: (x: T) => string) =>
      list.filter((x) => norm(text(x)).includes(k)).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3);
    const open = (id: string) => () => router.push({ pathname: "/clinic/patient/[id]", params: { id } });
    const records: typeof out = [];
    if (can("clinic_appointments")) {
      for (const a of newest(appointments, (x) => `${names.get(x.patientId) ?? ""} ${x.procedure} ${x.date}`)) {
        records.push({ key: `a:${a.id}`, title: `${names.get(a.patientId) ?? ""} • ${a.procedure}`, hint: `موعد • ${a.date} ${a.startTime}`, icon: "calendar", go: open(a.patientId) });
      }
    }
    if (can("clinic_payments")) {
      for (const p of newest(payments, (x) => `${names.get(x.patientId) ?? ""} ${x.note ?? ""} ${x.date} ${Math.abs(x.amount)}`)) {
        records.push({ key: `m:${p.id}`, title: names.get(p.patientId) ?? "", hint: `دفعة • ${p.date}`, icon: "cash", go: open(p.patientId) });
      }
    }
    if (can("clinic_treatment_plans")) {
    for (const x of newest(plans.map((p) => ({ ...p, date: String(p.createdAt) })), (x) => `${names.get(x.patientId) ?? ""} ${x.title} ${x.items.map((i) => i.procedure).join(" ")}`)) {
      records.push({ key: `l:${x.id}`, title: `${names.get(x.patientId) ?? ""} • ${x.title}`, hint: "خطة علاج", icon: "list", go: () => router.push({ pathname: "/clinic/plan", params: { patientId: x.patientId } } as never) });
    }
    }
    if (can("clinic_sessions")) {
      for (const x of newest(sessions, (x) => `${names.get(x.patientId) ?? ""} ${x.procedure} ${x.notes ?? ""} ${x.date}`)) {
        records.push({ key: `s:${x.id}`, title: `${names.get(x.patientId) ?? ""} • ${x.procedure}`, hint: `جلسة • ${x.date}`, icon: "medkit", go: open(x.patientId) });
      }
    }
    // «تقويم غدًا»: مواعيد حسب النوع واليوم في أول النتائج
    const today = toISO(new Date());
    const tq = parseTypeQuery(q, today);
    const typed: typeof out = [];
    if (tq && can("clinic_appointments")) {
      for (const a of appointmentsByType(tq, appointments, new Map(patients.map((p) => [p.id, p])), today).slice(0, 8)) {
        typed.push({ key: `t:${a.id}`, title: `${names.get(a.patientId) ?? ""} • ${a.procedure}`, hint: `${typeQueryShort(tq)} • ${a.date} ${a.startTime}`, icon: "calendar", go: () => router.push({ pathname: "/clinic/appointment-form", params: { id: a.id } } as never) });
      }
    }
    // الميزات من الدليل (ما ليس له وجهة ظاهرة أصلًا)
    const seen = new Set(out.map((r) => r.key));
    const guide = guideSections(q)
      .flatMap((s) => s.items)
      .filter((i) => !i.href || (!seen.has(i.href) && !isHiddenRoute(i.href) && (!PATH_TABLE[i.href] || can(PATH_TABLE[i.href]))))
      .slice(0, 3)
      .map((i) => ({ key: `g:${i.id}`, title: i.title, hint: `من الدليل • ${i.where}`, icon: "book" as Icon, go: () => router.push((i.href ?? "/guide") as never) }));
    return [...typed, ...out.slice(0, MAX_RESULTS), ...records, ...guide];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, patients, appointments, payments, plans, sessions, can, router]);

  return (
    <Screen title="بحث" back>
      <View className="flex-row items-center gap-2 bg-surface border border-line rounded-2xl px-3 mb-4">
        <Ionicons name="search" size={18} color={Clr.faint} />
        <TextInput
          autoFocus
          value={q}
          onChangeText={setQ}
          placeholder="ابحث عن شاشة أو مريض أو موعد أو دفعة"
          placeholderTextColor={Clr.faint}
          style={{ flex: 1, paddingVertical: 12, fontFamily: "Cairo_400Regular", fontSize: 15, textAlign: inputAlign() }}
        />
        {q ? (
          <Pressable onPress={() => setQ("")} hitSlop={12} accessibilityRole="button" accessibilityLabel="مسح">
            <Ionicons name="close-circle" size={18} color={Clr.faint} />
          </Pressable>
        ) : null}
      </View>

      {q.trim() ? (
        results.length ? (
          results.map((r) => (
            <PressableScale
              key={r.key}
              onPress={r.go}
              className="flex-row items-center gap-3 bg-surface border border-line rounded-2xl p-3 mb-2"
            >
              <Ionicons name={r.icon} size={20} color={Clr.accent} />
              <View className="flex-1">
                <Text w="semi">{r.title}</Text>
                {r.hint ? <Text className="text-xs text-muted">{r.hint}</Text> : null}
              </View>
              <Ionicons name="chevron-back" size={16} color={Clr.faint} />
            </PressableScale>
          ))
        ) : (
          <EmptyState icon="search-outline" title="لا نتائج" hint="جرّب كلمة أقصر أو اسم الشاشة (مثل: أسعار، تعقيم، مزامنة)" />
        )
      ) : (
        <>
        {recents.length > 0 ? (
          <View className="mb-4">
            <View className="flex-row items-center justify-between mb-2">
              <Text w="bold" className="text-base">
                الأحدث
              </Text>
              <Pressable onPress={clearRecents} accessibilityRole="button" className="py-1 pl-2">
                <Text className="text-xs text-muted">مسح</Text>
              </Pressable>
            </View>
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {recents.map((r) => (
                <PressableScale
                  key={r.href}
                  onPress={() => goTo(r.href, r.title, r.icon)}
                  className="flex-row items-center gap-2 bg-surface border border-line rounded-full px-3 py-2"
                  style={{ minHeight: 40 }}
                >
                  <Ionicons name={r.icon as Icon} size={16} color={Clr.accent} />
                  <Text w="semi" className="text-sm">
                    {r.title}
                  </Text>
                </PressableScale>
              ))}
            </View>
          </View>
        ) : null}
        <View className="flex-row flex-wrap" style={{ gap: 12 }}>
          {QUICK.map((t) => (
            <PressableScale
              key={t.href}
              containerClassName="w-[47.5%]"
              className="rounded-3xl p-4 items-start gap-3"
              style={{ backgroundColor: COLORS[t.href]?.[1], minHeight: 112 }}
              onPress={() => goTo(t.href, t.title, String(t.icon))}
            >
              <View className="w-12 h-12 rounded-2xl items-center justify-center" style={{ backgroundColor: COLORS[t.href]?.[0] }}>
                <Ionicons name={t.icon} size={24} color={Clr.white} />
              </View>
              <Text w="bold" className="text-base" style={{ color: Clr.ink }}>
                {t.title}
              </Text>
            </PressableScale>
          ))}
        </View>
        </>
      )}
    </Screen>
  );
}
