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
import { inputAlign } from "@/lib/rtl";
import { useClinic } from "@/store/useClinic";
import { PATH_TABLE } from "@/lib/permissions";
import { useRole } from "@/hooks/useRole";
import { useRecents } from "@/store/useRecents";
import { LAUNCH_HIDDEN } from "@/lib/launchHidden";

type Icon = keyof typeof Ionicons.glyphMap;
type Dest = { title: string; hint: string; icon: Icon; href: string; words: string; hex?: string; soft?: string };

/** كل الشاشات القابلة للوصول بالبحث (words = كلمات مرادفة لتحسين المطابقة) */
const DESTS: Dest[] = [
  { title: "المساعد الذكي", hint: "اقتراحات وإضافة بجملة واحدة", icon: "sparkles", href: "/smart", words: "مساعد ذكي ذكاء اقتراحات اضافه جمله صوت املاء تنبيهات", hex: "#6366F1", soft: "#E0E7FF" },
  { title: "التقويم", hint: "الأسبوع والشهر", icon: "calendar", href: "/calendar", words: "تقويم جدول شهر اسبوع مواعيد", hex: Clr.accent, soft: Clr.privSoft },
  { title: "المهام", hint: "كل المهام", icon: "checkbox", href: "/tasks", words: "مهام مهمه تاسك قائمه", hex: Clr.good, soft: Clr.goodBg },
  { title: "الملاحظات", hint: "ملاحظات مثبّتة وملوّنة", icon: "create", href: "/notes", words: "ملاحظات ملاحظه نوت مذكره", hex: "#CA8A04", soft: Clr.warnBg },
  { title: "المستندات", hint: "PDF وWord وExcel وصور", icon: "document-text", href: "/documents", words: "مستندات ملفات وثائق pdf word excel", hex: Clr.accent, soft: Clr.privSoft },
  { title: "أماكن العمل", hint: "أنواع الدوام والمناوبة", icon: "briefcase", href: "/work-setup?tab=places", words: "اماكن عمل دوام مناوبه مشفى نوع", hex: "#EA580C", soft: "#FFEDD5" },
  { title: "دخلي الشهري", hint: "الراتب والدوامات وصافي العيادة", icon: "cash", href: "/income", words: "دخل راتب اجور شهري ارباح", hex: Clr.good, soft: Clr.goodBg },
  { title: "جدولة الدوامات", hint: "املأ الشهر بالدوامات", icon: "calendar-number", href: "/work-setup", words: "جدوله دوامات مناوبات شهر تكرار نمط", hex: "#7C3AED", soft: "#EDE9FE" },
  { title: "قائمة الأسعار", hint: "العيادة", icon: "pricetags", href: "/clinic/prices", words: "اسعار قائمه تسعيره اجرة" },
  { title: "قائمة الانتظار", hint: "العيادة", icon: "hourglass", href: "/clinic/waitlist", words: "انتظار قائمه مرضى موعد شاغر" },
  { title: "تعديل الإجراءات", hint: "العيادة", icon: "construct", href: "/clinic/procedures", words: "اجراءات علاج ايقونات مدة كتالوج حشوة" },
  { title: "سجل التعقيم", hint: "العيادة", icon: "flask", href: "/clinic/sterilization", words: "تعقيم اوتوكلاف سجل اختبار اسبور" },
  { title: "الإعدادات", hint: "المظهر، الخط، الرئيسية، أبلغ عن مشكلة", icon: "settings", href: "/settings", words: "اعدادات الاعدادات ضبط خيارات مظهر خط" },
  { title: "إعدادات العيادة", hint: "العملة، الهوية، المستندات، التذكير", icon: "settings", href: "/clinic/settings", words: "اعدادات عياده عمله شعار اسم مستندات ترويسه ختم تذكير مواعيد" },
  { title: "إعدادات الصلاة", hint: "الموقع، طريقة الحساب، المسجد", icon: "moon", href: "/prayer-settings", words: "اعدادات صلاه موقع طريقه حساب مذهب مسجد اذان" },
  { title: "تذكيرات الصلاة والأذكار", hint: "قبل الأذان وبعده والأذكار", icon: "moon", href: "/prayer-settings?s=reminders", words: "تذكيرات صلاه اذكار اذان تكرار صليت" },
  { title: "شكل التطبيق (أنماط التخصص والكثافة)", hint: "الصفحة الأولى، بطاقات العيادة", icon: "options", href: "/appearance?s=look", words: "شكل نمط انماط تخصص تقويم زرع اطفال كثافه مضغوطه صفحه اولى بطاقات" },
  { title: "تخصيص الرئيسية والمظهر", hint: "الكتل، الألوان، الوضع الليلي، حجم الخط", icon: "color-palette", href: "/appearance", words: "تخصيص رئيسيه مظهر الوان لون شعار اسم التطبيق ليلي خط حجم تحيه" },
  { title: "الحساب والمزامنة والأمان", hint: "تسجيل الدخول، المزامنة، القفل، النسخ الاحتياطي", icon: "cloud", href: "/account", words: "حساب مزامنه سحابه تسجيل دخول امان نسخ احتياطي قفل بصمه تصدير استعاده" },
  { title: LAUNCH_HIDDEN.watch ? "الأدوات المصغرة والإشعارات" : "الأدوات المصغرة والساعة", hint: LAUNCH_HIDDEN.watch ? "ودجت واختبار الإشعارات" : "ودجت وXiaomi Watch", icon: "watch", href: "/connect", words: "ودجت اداه مصغره ساعه شاومي اشعارات" },
  { title: "دليل الميزات (كيف أستعمل التطبيق)", hint: "شرح الوصفات وأين تجد كل شيء", icon: "book", href: "/guide", words: "دليل شرح مساعده كيف استعمل تعليمات جوله ميزات جديد وصفه ادويه" },
  { title: "أبلغ عن مشكلة", hint: "اكتب ما حدث وأرسله بنفسك", icon: "bug", href: "/report-problem", words: "ابلاغ بلاغ مشكله خطا عطل بطيء تعليق ملاحظه دعم" },
  { title: "دليل الأدوية", hint: "العيادة", icon: "medkit", href: "/clinic/drugs", words: "ادويه دواء وصفه" },
  { title: "المصاريف", hint: "العيادة", icon: "cash", href: "/clinic/expenses", words: "مصاريف مصروف ايجار" },
  { title: "التقارير", hint: "العيادة", icon: "bar-chart", href: "/clinic/reports", words: "تقارير ارباح دخل" },
  { title: "المخزون", hint: "العيادة", icon: "cube", href: "/clinic/inventory", words: "مخزون مواد نقص" },
  { title: "المتابعات والاستدعاء", hint: "العيادة", icon: "chatbubbles", href: "/clinic/followups", words: "متابعه استدعاء واتساب تذكير" },
  { title: "استيراد من البرنامج السابق", hint: "إعدادات العيادة ← صيانة البيانات • ملف JSON", icon: "download", href: "/clinic/import", words: "استيراد json برنامج سابق نقل" },
];

/** تطبيع عربي: أ إ آ←ا، ة←ه، ى←ي، إزالة التشكيل، وأحرف صغيرة */
const norm = (s: string) =>
  s
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .toLowerCase();

const MAX_RESULTS = 12;
/** الشاشات المعروضة عند الفراغ */
const QUICK = DESTS.slice(0, 6);

/** البحث الشامل: شاشات وإعدادات ومرضى (بالاسم أو الهاتف) */
export default function SearchScreen() {
  const router = useRouter();
  const patients = useClinic((s) => s.patients);
  const appointments = useClinic((s) => s.appointments);
  const payments = useClinic((s) => s.payments);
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
      const need = PATH_TABLE[d.href];
      if (need && !can(need)) continue; // C2: لا تُعرض شاشة لا يملك الدور صلاحيتها
      if (norm(`${d.title} ${d.hint} ${d.words}`).includes(k)) {
        out.push({ key: d.href, title: d.title, hint: d.hint, icon: d.icon, go: () => goTo(d.href, d.title, String(d.icon)) });
      }
    }
    for (const p of patients) {
      if (norm(p.name).includes(k) || (p.phone ?? "").includes(q.trim())) {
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
      for (const p of newest(payments, (x) => `${names.get(x.patientId) ?? ""} ${x.note ?? ""} ${x.date}`)) {
        records.push({ key: `m:${p.id}`, title: names.get(p.patientId) ?? "", hint: `دفعة • ${p.date}`, icon: "cash", go: open(p.patientId) });
      }
    }
    return [...out.slice(0, MAX_RESULTS - records.length), ...records];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, patients, appointments, payments, can, router]);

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
              style={{ backgroundColor: t.soft, minHeight: 112 }}
              onPress={() => goTo(t.href, t.title, String(t.icon))}
            >
              <View className="w-12 h-12 rounded-2xl items-center justify-center" style={{ backgroundColor: t.hex }}>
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
