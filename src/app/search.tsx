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
import { GUIDE_ITEMS } from "@/lib/featureGuide";
import { useClinic } from "@/store/useClinic";
import { useRecents } from "@/store/useRecents";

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
  { title: "إعدادات العيادة", hint: "العملة، الهوية، المستندات، التذكير", icon: "settings", href: "/clinic/settings", words: "اعدادات عياده عمله شعار اسم مستندات ترويسه ختم تذكير مواعيد" },
  { title: "إعدادات الصلاة", hint: "الموقع، طريقة الحساب، المسجد", icon: "moon", href: "/prayer-settings", words: "اعدادات صلاه موقع طريقه حساب مذهب مسجد اذان" },
  { title: "تذكيرات الصلاة والأذكار", hint: "قبل الأذان وبعده والأذكار", icon: "moon", href: "/reminders-prayer", words: "تذكيرات صلاه اذكار اذان تكرار صليت" },
  { title: "شكل التطبيق (أنماط التخصص والكثافة)", hint: "الصفحة الأولى، بطاقات العيادة", icon: "options", href: "/ui-prefs", words: "شكل نمط انماط تخصص تقويم زرع اطفال كثافه مضغوطه صفحه اولى بطاقات" },
  { title: "تخصيص الرئيسية والمظهر", hint: "الكتل، الألوان، الوضع الليلي، حجم الخط", icon: "color-palette", href: "/?customize=1", words: "تخصيص رئيسيه مظهر الوان لون شعار اسم التطبيق ليلي خط حجم تحيه" },
  { title: "الحساب والمزامنة والأمان", hint: "تسجيل الدخول، المزامنة، القفل، النسخ الاحتياطي", icon: "cloud", href: "/account", words: "حساب مزامنه سحابه تسجيل دخول امان نسخ احتياطي قفل بصمه تصدير استعاده" },
  { title: "الأدوات المصغرة والساعة", hint: "ودجت وXiaomi Watch", icon: "watch", href: "/connect", words: "ودجت اداه مصغره ساعه شاومي اشعارات" },
  { title: "دليل الميزات (كيف أستعمل التطبيق)", hint: "شرح الوصفات وأين تجد كل شيء", icon: "book", href: "/guide", words: "دليل شرح مساعده كيف استعمل تعليمات جوله ميزات جديد وصفه ادويه" },
  { title: "دليل الأدوية", hint: "العيادة", icon: "medkit", href: "/clinic/drugs", words: "ادويه دواء وصفه" },
  { title: "المصاريف", hint: "العيادة", icon: "cash", href: "/clinic/expenses", words: "مصاريف مصروف ايجار" },
  { title: "التقارير", hint: "العيادة", icon: "bar-chart", href: "/clinic/reports", words: "تقارير ارباح دخل" },
  { title: "المخزون", hint: "العيادة", icon: "cube", href: "/clinic/inventory", words: "مخزون مواد نقص" },
  { title: "المتابعات والاستدعاء", hint: "العيادة", icon: "chatbubbles", href: "/clinic/followups", words: "متابعه استدعاء واتساب تذكير" },
  { title: "استيراد من البرنامج السابق", hint: "إعدادات العيادة ← البيانات • ملف JSON", icon: "download", href: "/clinic/import", words: "استيراد json برنامج سابق نقل" },
  { title: "الإعدادات", hint: "كل إعدادات التطبيق", icon: "settings", href: "/settings", words: "اعدادات ضبط خيارات تفضيلات" },
  { title: "العيادة", hint: "اليوم والمرضى والمالية", icon: "medkit", href: "/clinic", words: "عياده مرضى مواعيد مريض" },
  { title: "المرضى", hint: "العيادة ← المرضى", icon: "people", href: "/clinic?tab=patients", words: "مرضى مريض ملف مريض اسماء بحث مريض" },
  { title: "المالية", hint: "العيادة ← المالية (الذمم والدفعات)", icon: "cash", href: "/clinic?tab=money", words: "ماليه ذمم ديون دفعات مدفوعات متبقي" },
  { title: "اليوم في العيادة", hint: "وصل، بدء، إنهاء، دفع", icon: "today", href: "/clinic/today", words: "اليوم عياده كرسي جلسه جاريه وصول بدء انهاء زياره" },
  { title: "موعد جديد", hint: "العيادة", icon: "add-circle", href: "/clinic/appointment-form", words: "موعد جديد حجز حجز موعد اضافه موعد" },
  { title: "مريض جديد", hint: "العيادة", icon: "person-add", href: "/clinic/patient-form", words: "مريض جديد اضافه مريض تسجيل" },
  { title: "الفواتير", hint: "العيادة", icon: "receipt", href: "/clinic/invoices", words: "فواتير فاتوره ايصال" },
  { title: "الأقساط", hint: "العيادة", icon: "calendar", href: "/clinic/installments", words: "اقساط قسط تقسيط" },
  { title: "الربح الشهري", hint: "العيادة", icon: "trending-up", href: "/clinic/profit", words: "ربح ارباح صافي شهري" },
  { title: "إحصاءات العيادة", hint: "العيادة", icon: "pie-chart", href: "/clinic/insights", words: "احصاءات احصائيات اشكال رسوم" },
  { title: "الإغلاق اليومي", hint: "العيادة", icon: "checkmark-done", href: "/clinic/daily-close", words: "اغلاق يومي صندوق تقفيل" },
  { title: "المخبر", hint: "العيادة", icon: "construct", href: "/clinic/lab", words: "مخبر معمل تيجان طلبات مخبريه" },
  { title: "قوالب الجلسات والوصفات", hint: "العيادة", icon: "bookmark", href: "/clinic/templates", words: "قوالب قالب جلسه وصفه" },
  { title: "قوالب رسائل واتساب", hint: "إعدادات العيادة", icon: "logo-whatsapp", href: "/wa-templates", words: "قوالب واتساب رسائل تذكير موعد" },
  { title: "ربط الدفعات بالخطط", hint: "العيادة ← أدوات", icon: "git-merge", href: "/clinic/link-payments", words: "ربط دفعات خطط" },
  { title: "ربط المواعيد بالخطة", hint: "العيادة ← أدوات", icon: "link", href: "/clinic/link-appts", words: "ربط مواعيد خطه بنود" },
  { title: "كتالوج التشخيصات", hint: "العيادة", icon: "list", href: "/clinic/diagnosis-catalog", words: "تشخيص تشخيصات كتالوج icd" },
  { title: "العيادة والأعضاء", hint: "الأعضاء والصلاحيات والدعوات", icon: "people-circle", href: "/clinic-members", words: "اعضاء صلاحيات دعوه سكرتيره ممرضه مساعد" },
  { title: "تعارضات المزامنة", hint: "الحساب والمزامنة", icon: "git-compare", href: "/sync-conflicts", words: "تعارضات مزامنه تضارب نسخ" },
  { title: "الصلاة", hint: "مواقيت الصلاة", icon: "moon", href: "/prayer", words: "صلاه مواقيت اذان فجر ظهر عصر مغرب عشاء" },
  { title: "إحصاءات الصلاة", hint: "الصلاة", icon: "stats-chart", href: "/prayer-stats", words: "احصاءات صلاه التزام سجل" },
  { title: "القرآن الكريم", hint: "الصلاة ← أدوات", icon: "book", href: "/quran", words: "قران مصحف تفسير تجويد ختمه" },
  { title: "القبلة", hint: "الصلاة ← أدوات", icon: "compass", href: "/qibla", words: "قبله اتجاه بوصله" },
  { title: "مسجدي", hint: "الصلاة ← أدوات", icon: "business", href: "/mosque", words: "مسجد جامع اقامه" },
  { title: "المنبّه", hint: "المنبهات", icon: "alarm", href: "/alarms", words: "منبه منبهات ايقاظ رنين" },
  { title: "الطقس", hint: "الطقس والتنبيهات", icon: "partly-sunny", href: "/weather", words: "طقس جو حراره مطر" },
  { title: "خريطة الطقس", hint: "الطقس ← تفاصيل", icon: "map", href: "/weather-map", words: "خريطه طقس رادار" },
  { title: "مقارنة الطقس", hint: "الطقس ← تفاصيل", icon: "git-compare", href: "/weather-compare", words: "مقارنه طقس مدن" },
  { title: "النوم", hint: "تتبع النوم وتقريره", icon: "bed", href: "/sleep", words: "نوم سهر تتبع نوم استيقاظ تقرير" },
  { title: "العدّادات (لحظاتي)", hint: "عدّ تنازلي وتصاعدي", icon: "hourglass", href: "/countdowns", words: "عداد عدادات لحظاتي تنازلي مناسبه" },
  { title: "المعرفة", hint: "قراءة وإشارات وملاحظات", icon: "library", href: "/knowledge", words: "معرفه قراءه كتب مقالات اشارات" },
  { title: "ملفات ZIM", hint: "موسوعات بلا إنترنت", icon: "archive", href: "/zim", words: "zim ويكيبيديا موسوعه بدون انترنت" },
  { title: "أماكني", hint: "الأماكن المحفوظة", icon: "location", href: "/places", words: "اماكن مواقع عناوين" },
];

/** تطبيع عربي: أ إ آ←ا، ة←ه، ى←ي، إزالة التشكيل، وأحرف صغيرة */
const norm = (s: string) =>
  s
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .toLowerCase();

const MAX_RESULTS = 24;
/** الشاشات المعروضة عند الفراغ */
const QUICK = DESTS.slice(0, 6);

/** البحث الشامل: شاشات وإعدادات ومرضى (بالاسم أو الهاتف) */
export default function SearchScreen() {
  const router = useRouter();
  const patients = useClinic((s) => s.patients);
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
    const tokens = k.split(/\s+/).filter(Boolean);
    const hit = (hay: string) => {
      const h = norm(hay);
      return tokens.every((t) => h.includes(t));
    };
    const titled: typeof out = [];
    const others: typeof out = [];
    for (const d of DESTS) {
      if (hit(`${d.title} ${d.hint} ${d.words}`)) {
        const row = { key: d.href, title: d.title, hint: d.hint, icon: d.icon, go: () => goTo(d.href, d.title, String(d.icon)) };
        (norm(d.title).includes(k) ? titled : others).push(row);
      }
    }
    out.push(...titled, ...others);
    let nPat = 0;
    for (const p of patients) {
      if (nPat >= 8) break;
      if (norm(p.name).includes(k) || (p.phone ?? "").includes(q.trim())) {
        nPat++;
        out.push({
          key: `p:${p.id}`,
          title: p.name,
          hint: p.phone ? `مريض • ${p.phone}` : "مريض",
          icon: "person",
          go: () => router.push({ pathname: "/clinic/patient/[id]", params: { id: p.id } }),
        });
      }
    }
    // الميزات: كل بند في دليل الميزات (الاسم والشرح ومسار الوصول) يُبحث فيه ويفتح شاشته أو الدليل
    let nFeat = 0;
    for (const g of GUIDE_ITEMS) {
      if (nFeat >= 8) break;
      if (!hit(`${g.title} ${g.what} ${g.where}`)) continue;
      const href = g.href ?? "/guide";
      nFeat++;
      out.push({ key: `g:${g.id}`, title: g.title, hint: g.where, icon: (g.icon as Icon) ?? "book", go: () => goTo(href, g.title, g.icon) });
    }
    return out.slice(0, MAX_RESULTS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, patients, router]);

  return (
    <Screen title="بحث" back>
      <View className="flex-row items-center gap-2 bg-surface border border-line rounded-2xl px-3 mb-4">
        <Ionicons name="search" size={18} color={Clr.faint} />
        <TextInput
          autoFocus
          value={q}
          onChangeText={setQ}
          placeholder="ابحث عن شاشة أو ميزة أو إعداد أو مريض"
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
