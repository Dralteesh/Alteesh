import { select } from "@/lib/haptics";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { Image, Vibration, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter, useLocalSearchParams, usePathname } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Logo } from "@/components/Logo";
import { PrayerCard } from "@/components/PrayerCard";
import { HomeEditor } from "@/components/home/HomeEditor";
import { ClinicHomeCard } from "@/components/home/ClinicHomeCard";
import { SmartCard } from "@/components/home/SmartCard";
import { HomeCountdownCard } from "@/components/countdown/HomeCountdownCard";
import { RecentDocs } from "@/components/home/RecentDocs";
import { UpcomingAlarmsCard } from "@/components/home/UpcomingAlarmsCard";
import { WeatherTile } from "@/components/home/WeatherTile";
import { TimelineCard, remainingMinutes } from "@/components/home/TimelineRow";
import { WeekTimeline } from "@/components/home/WeekTimeline";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchButton } from "@/components/ui/SearchButton";
import { SettingsButton } from "@/components/ui/SettingsButton";
import { Screen } from "@/components/ui/Screen";
import { ShortcutMenuHost } from "@/components/ui/ShortcutMenu";
import { Text } from "@/components/ui/Text";
import { NAV_ICONS, TREATMENT_ICONS } from "@/constants/icons";
import { BlockBox, useCompact } from "@/components/home/BlockBox";
import { SPAN_PCT, effectiveSpan, useHomeLayout, type BlockId } from "@/store/useHomeLayout";
import { useDocs } from "@/store/useDocs";
import { useKnowledge } from "@/store/useKnowledge";
import { usePlaces } from "@/store/usePlaces";
import { useAgenda, useAgendaInput } from "@/hooks/useAgenda";
import { useNow } from "@/hooks/useNow";
import { useOpenAgendaItem } from "@/hooks/useOpenAgendaItem";
import { useTheme } from "@/hooks/useTheme";
import { addDays, relativeDay, toISO, toMinutes } from "@/lib/dates";
import { FARD, nextPrayer } from "@/lib/prayer";
import { useFabRequest } from "@/store/useFabRequest";
import { usePrayerLog, type FardKey } from "@/store/usePrayerLog";
import { usePrayerTools } from "@/store/usePrayerTools";
import { useQuickAdd } from "@/store/useQuickAdd";
import { useShortcutMenu } from "@/store/useShortcutMenu";
import { switchUi } from "@/lib/ui";
import { useSettings } from "@/store/useSettings";
import { SetupLaterCard } from "@/components/onboarding/SetupLaterCard";
import { perfStartup, usePerfMount } from "@/lib/perf";
import { useUiPrefs } from "@/store/useUiPrefs";
import { START_ROUTE, densityGap } from "@/lib/uiPrefs";

/** يُنفَّذ مرة واحدة لكل تشغيل للتطبيق */
let startHandled = false;

const TIP_KEY = "dp.longpress.tip.v1";
const PRAYER_NAMES: Record<FardKey, string> = { fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" };

/** بطاقة المستندات: أفقية في العرض الواسع، وعمودية مدمجة في العرض الضيق (حتى لا ينكسر النص حرفًا حرفًا) */
function DocsTile({ count, onPress, onLongPress }: { count: number; onPress: () => void; onLongPress: () => void }) {
  const compact = useCompact();
  const sub = count > 0 ? `${count} ملف • PDF وWord وExcel وصور` : "PDF وWord وExcel وصور";
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityLabel="المستندات"
      className={compact ? "bg-surface border border-line rounded-[24px] p-3" : "flex-row items-center gap-3 bg-surface border border-line rounded-[24px] p-3"}
    >
      <View className={compact ? "w-11 h-11 rounded-2xl items-center justify-center mb-2" : "w-14 h-14 rounded-2xl items-center justify-center"} style={{ backgroundColor: Clr.privSoft }}>
        <Image source={NAV_ICONS.docs.on} style={{ width: compact ? 34 : 44, height: compact ? 34 : 44 }} resizeMode="contain" />
      </View>
      <View className={compact ? "" : "flex-1"}>
        <Text w="bold" className="text-base" numberOfLines={1}>
          المستندات
        </Text>
        <Text className="text-xs text-muted" numberOfLines={compact ? 2 : 1}>
          {sub}
        </Text>
      </View>
      {compact ? null : <Ionicons name="chevron-back" size={20} color={Clr.faint} />}
    </Pressable>
  );
}

export default function HomeScreen() {
  usePerfMount("الرئيسية");
  useEffect(() => perfStartup("بدء التشغيل إلى الرئيسية (JS)"), []);
  useTheme();
  const router = useRouter();
  // كل 30 ثانية تكفي للجدول والأجندة (عدّاد الصلاة له ساعته الخاصة): إعادة رسم الرئيسية كل ثانية كانت تُثقل واجهة JS وتُضيّع الضغطات
  const now = useNow(30_000);
  const today = toISO(now);
  const minuteKey = Math.floor(now.getTime() / 60000);
  const [selected, setSelected] = useState(today);
  const isToday = selected === today;

  const doctorName = useSettings((s) => s.doctorName);
  const logo = useSettings((s) => s.logo);
  const appName = useSettings((s) => s.appName);
  const prayerMethod = useSettings((s) => s.prayerMethod);
  const madhab = useSettings((s) => s.madhab);
  const prayerAdjust = useSettings((s) => s.prayerAdjust);
  const showTasks = useSettings((s) => s.homeShowTasks);
  const showDocs = useSettings((s) => s.homeShowDocs);
  const showQuickAdd = useQuickAdd((s) => s.show);
  const docsCount = useDocs((s) => s.docs.length);
  const knowCount = useKnowledge((s) => s.items.length);
  const placesCount = usePlaces((s) => s.places.length);

  const input = useAgendaInput();
  const agenda = useAgenda(selected);
  const open = useOpenAgendaItem();

  const np = useMemo(
    () => nextPrayer(new Date(), { prayerMethod, madhab, prayerAdjust }),
    // يُعاد الحساب كل دقيقة فقط
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [minuteKey, prayerMethod, madhab, prayerAdjust],
  );

  const nowMin = now.getHours() * 60 + now.getMinutes();

  /** حالة كل عنصر في يوم اليوم: جارٍ / منتهٍ */
  const state = (it: (typeof agenda)[number]) => {
    if (!isToday) return { live: false, past: selected < today };
    const s = toMinutes(it.startTime);
    const e = toMinutes(it.endTime);
    if (it.continuation && !it.endsNextDay) return { live: nowMin < e, past: nowMin >= e };
    if (it.endsNextDay) return { live: it.continuation ? true : nowMin >= s, past: false };
    return { live: nowMin >= s && nowMin < e, past: nowMin >= e };
  };

  const doneCount = agenda.filter((a) => state(a).past || a.status === "done").length;

  /** الجاري الآن، وإلا أول ما لم يبدأ بعد، وإلا أول عنصر في اليوم */
  const focus = agenda.find((a) => state(a).live) ?? agenda.find((a) => !state(a).past) ?? agenda[0];

  // ───── اختصارات الضغط المطوّل ─────
  const showMenu = useShortcutMenu((s) => s.show);
  const doneLog = usePrayerLog((s) => s.done);
  const markDone = usePrayerLog((s) => s.markDone);
  const [tip, setTip] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    AsyncStorage.getItem(TIP_KEY)
      .then((v) => {
        if (v) return;
        setTip(true);
        AsyncStorage.setItem(TIP_KEY, "1").catch(() => undefined);
        t = setTimeout(() => setTip(false), 6000);
      })
      .catch(() => undefined);
    return () => t && clearTimeout(t);
  }, []);

  const quickAddNow = () => {
    Vibration.vibrate(15);
    showQuickAdd();
  };

  /** الصلاة الحالية (التي قبل القادمة) تظهر «صليت» لها إن لم تُسجَّل بعد */
  const prayerMenu = () => {
    let prev: FardKey = "fajr";
    let iso = today;
    if (np.key === "fajr") {
      prev = "isha";
      if (toISO(np.time) === today) iso = addDays(today, -1);
    } else if (np.key !== "sunrise") {
      prev = FARD[FARD.indexOf(np.key) - 1] as FardKey;
    }
    const items = [];
    if (!doneLog[iso]?.[prev]) {
      items.push({ label: `صليت ${PRAYER_NAMES[prev]}`, icon: "checkmark-circle-outline", onPress: () => markDone(iso, prev) });
    }
    items.push(
      {
        label: "أدوات الصلاة",
        icon: "apps-outline",
        onPress: () => {
          usePrayerTools.getState().request();
          router.push("/prayer");
        },
      },
      { label: "القبلة", icon: "compass-outline", onPress: () => router.push("/qibla" as never) },
      { label: "القرآن", icon: "book-outline", onPress: () => router.push("/quran" as never) },
      { label: "إحصاءات الصلاة", icon: "stats-chart-outline", onPress: () => router.push("/prayer-stats" as never) },
      { label: "التذكيرات والأذكار", icon: "moon-outline", onPress: () => router.push("/prayer-settings?s=reminders") },
    );
    showMenu("الصلاة", items);
  };

  const docsMenu = () =>
    showMenu("المستندات", [
      {
        label: "إضافة ملف",
        icon: "document-attach-outline",
        onPress: () => {
          useFabRequest.getState().request("documents");
          router.push("/documents");
        },
      },
      { label: "فتح المستندات", icon: "document-text-outline", onPress: () => router.push("/documents") },
    ]);

  const [editing, setEditing] = useState(false);
  const pathname = usePathname();
  const gap = densityGap(useUiPrefs((s) => s.density));
  // الصفحة الأولى: عند أول فتح للتطبيق فقط (لا عند كل رجوع للرئيسية)، وبعد إنهاء الإعداد الأول
  useEffect(() => {
    if (startHandled) return;
    startHandled = true;
    const start = useUiPrefs.getState().startPage;
    // لا نخطف فتحًا من إشعار أو رابط (المنبّه الرنّان مثلًا): فقط إن كان المسار الحالي هو الرئيسية نفسها
    if (start === "home" || customize || pathname !== "/" || !useSettings.getState().onboarded) return;
    router.push(START_ROUTE[start] as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // ‎/?customize=1 (من البحث) يفتح تخصيص الرئيسية مباشرة
  const { customize } = useLocalSearchParams<{ customize?: string }>();
  useEffect(() => {
    if (customize) setEditing(true);
  }, [customize]);
  const [scrollOn, setScrollOn] = useState(true);
  const layoutItems = useHomeLayout((st) => st.items);

  const hour = now.getHours();
  const greeting = hour < 12 ? "صباح الخير" : hour < 18 ? "مساء الخير" : "مساء النور";

  /** كتل الرئيسية: الترتيب والعرض والإخفاء تتحكم بها useHomeLayout */
  const blocks: Record<BlockId, ReactNode> = {
    prayer: (
      <View style={{ flexDirection: "row" }}>
        <PrayerCard compact next={np} now={now} onPress={() => router.push("/prayer")} onLongPress={prayerMenu} />
      </View>
    ),
    weather: <WeatherTile fill />,
    week: (
        <WeekTimeline
          selected={selected}
          onSelect={setSelected}
          onOpenCalendar={() => router.push("/calendar")}
          onOpenItem={open}
          input={input}
          nowMin={nowMin}
        />
    ),
    day: (
        <View className="bg-surface rounded-[28px] border border-line p-4">
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-1">
              <Text w="bold" className="text-xl">
                {relativeDay(selected)}
              </Text>
              <Text className="text-xs text-muted">
                {agenda.length === 0
                  ? "لا شيء مجدول"
                  : isToday || selected < today
                    ? `أُنجز ${doneCount} من ${agenda.length}`
                    : `${agenda.length} ${agenda.length === 1 ? "نشاط" : "أنشطة"} مجدولة`}
              </Text>
            </View>
            <Pressable
              onPress={() => showQuickAdd(selected)}
              className="w-11 h-11 rounded-full items-center justify-center"
              style={{ backgroundColor: Clr.accent }}
              accessibilityRole="button"
              accessibilityLabel="إضافة"
            >
              <Ionicons name="add" size={24} color={Clr.white} />
            </Pressable>
          </View>
          {agenda.length === 0 ? (
            <EmptyState icon="sunny-outline" title="يوم هادئ" hint="أضف دوامًا أو موعدًا أو مهمة" actionLabel="إضافة" onAction={() => showQuickAdd(selected)} />
          ) : focus ? (
            <TimelineCard
              item={focus}
              live={state(focus).live}
              past={state(focus).past}
              remainingMin={state(focus).live ? remainingMinutes(focus, nowMin) : undefined}
              onPress={() => open(focus)}
            />
          ) : null}
        </View>
    ),
    smart: <SmartCard now={now} />,
    clinic: <ClinicHomeCard />,
    alarms: showTasks ? <UpcomingAlarmsCard now={now} /> : null,
    docs: <DocsTile count={docsCount} onPress={() => router.push("/documents")} onLongPress={docsMenu} />,
    knowledge: (
        <Pressable onPress={() => router.push("/knowledge")} accessibilityLabel="المعرفة" className="bg-surface border border-line rounded-[24px] p-3">
          <View className="w-11 h-11 rounded-2xl items-center justify-center mb-2" style={{ backgroundColor: Clr.blueSoft }}>
            <Ionicons name="library" size={22} color="#2563EB" />
          </View>
          <Text w="bold">المعرفة</Text>
          <Text className="text-xs text-muted">{knowCount > 0 ? `${knowCount} مادة • بلا إنترنت` : "مكتبة قراءة بلا إنترنت"}</Text>
        </Pressable>
    ),
    places: (
        <Pressable onPress={() => router.push("/places")} accessibilityLabel="أماكني" className="bg-surface border border-line rounded-[24px] p-3">
          <View className="w-11 h-11 rounded-2xl items-center justify-center mb-2" style={{ backgroundColor: Clr.goodBg }}>
            <Ionicons name="map" size={22} color={Clr.good} />
          </View>
          <Text w="bold">أماكني</Text>
          <Text className="text-xs text-muted">{placesCount > 0 ? `${placesCount} مكان • مسارات GPS` : "مواقع ومسارات GPS"}</Text>
        </Pressable>
    ),
    countdown: <HomeCountdownCard />,
    recent: showDocs ? <RecentDocs /> : null,
  };

  return (
    <Screen
      title={doctorName ? `${greeting} د. ${doctorName}` : greeting}
      subtitle={appName || "Dentist Planner"}
      onTitleLongPress={() => switchUi("planner")}
      right={
        <View style={{ flexDirection: "row", gap: 8 }}>
          <SearchButton />
          <SettingsButton />
        </View>
      }
      logo={
        <Pressable onPress={() => router.push("/account" as never)} onLongPress={quickAddNow} delayLongPress={350} hitSlop={8} accessibilityLabel="الحساب والمزامنة (اضغط مطوّلًا للإضافة السريعة)">
          <Logo uri={logo} size={44} app />
        </Pressable>
      }
      onPull={editing ? undefined : () => router.push("/search")}
      scrollEnabled={scrollOn}
      overlay={
        <>
          <ShortcutMenuHost />
          {tip ? (
            <Pressable
              onPress={() => setTip(false)}
              style={{ position: "absolute", left: 24, right: 24, bottom: 28, backgroundColor: Clr.navy, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 16 }}
            >
              <Text className="text-white text-center text-sm">اضغط مطوّلًا على أي بطاقة أو اللوغو لاختصارات سريعة، وفي أي فراغ لتخصيص الرئيسية</Text>
            </Pressable>
          ) : null}
        </>
      }
    >
      {editing ? null : <SetupLaterCard />}
      {editing ? (
        <HomeEditor onDone={() => setEditing(false)} onLock={(l) => setScrollOn(!l)} />
      ) : (
        /* ضغط مطوّل على أي فراغ في الرئيسية = تخصيص الرئيسية (الإضافة السريعة بالضغط المطوّل على الشعار) */
        <Pressable
          onLongPress={() => {
            select();
            setEditing(true);
          }}
          delayLongPress={500}
          accessibilityHint="اضغط مطوّلًا في أي فراغ لتخصيص الرئيسية"
        >
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
            {layoutItems.map((it) => {
              const node = blocks[it.id];
              if (it.hidden || !node) return null;
              return (
                <BlockBox
                  key={it.id}
                  style={{ width: SPAN_PCT[effectiveSpan(it.id, it.span)], marginBottom: gap, ...(it.height > 0 ? { height: it.height, overflow: "hidden" as const } : null) }}
                >
                  {node}
                </BlockBox>
              );
            })}
          </View>
        </Pressable>
      )}
    </Screen>
  );
}
