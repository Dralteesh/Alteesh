// غلاف ويندوز: شريط جانبي ثابت + اختصارات لوحة المفاتيح + لوحة الأوامر. يلفّ الـStack في _layout.tsx.
// الهاتف يستعمل DesktopShell.tsx (يمرّر الأبناء فقط). القفل يغطي كل شيء، وأثناءه لا اختصارات ولا لوحة.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { CommandPalette } from "@/components/desktop/CommandPalette";
import { Text } from "@/components/ui/Text";
import { closeViewerWindows, editInMainWindow, isViewerWindow, onMainNavigate } from "@/lib/desktop/desktopWindows";
import { startViewerSync } from "@/lib/sync/viewerSync";
import { ShortcutsSheet } from "@/components/desktop/ShortcutsSheet";
import { Sidebar } from "@/components/desktop/Sidebar";
import { useRole } from "@/hooks/clinic/useRole";
import { hubTabSignal, lockedSignal, requestLock } from "@/lib/desktop/desktopSignals";
import {
  GLOBAL_SHORTCUTS,
  PINNED,
  SETTINGS,
  SIDEBAR,
  activeNavId,
  builtinKey,
  eventToSpec,
  findGlobal,
  findScreenShortcut,
  hasCtrlOrAlt,
  navAllowed,
  type ActionId,
  type NavItem,
  type PaletteEntry,
} from "@/lib/desktop/desktopNav";
import { toISO } from "@/lib/common/dates";
import { canAccess } from "@/lib/account/permissions";
import { useDesktopPrefs } from "@/store/settings/useDesktopPrefs";
import { useRecents } from "@/store/clinic/useRecents";
import { useSettings } from "@/store/settings/useSettings";
import { useToast } from "@/store/ui/useToast";

type Overlay = "palette" | "help" | null;
/** أضيق من هذا يُطوى الشريط تلقائيًا ليبقى للمحتوى مساحة */
const AUTO_COLLAPSE_BELOW = 980;

const isEditable = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el?.tagName) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable;
};

export function DesktopShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { who: role } = useRole();
  const win = useWindowDimensions();
  const locked = useSyncExternalStore(lockedSignal.subscribe, lockedSignal.get);
  const hubTab = useSyncExternalStore(hubTabSignal.subscribe, hubTabSignal.get);
  const manualCollapsed = useDesktopPrefs((s) => s.collapsed);
  const toggleCollapsed = useDesktopPrefs((s) => s.toggle);
  const clinicName = useSettings((s) => s.clinicName);
  const clinicLogo = useSettings((s) => s.clinicLogo);
  const [overlay, setOverlay] = useState<Overlay>(null);
  // نافذة «عرض فقط» لملف مريض: بلا شريط ولا إنشاء، وتتحدّث وحدها حين تحفظ النافذة الرئيسية
  const viewer = isViewerWindow();
  const viewerPatientId = /^\/clinic\/patient\/([^/]+)/.exec(pathname)?.[1];

  // شاشات بلا شريط: الإعداد الأول، رنين المنبّه، واجهة Planner القديمة (لها تنقّلها الخاص)
  // بعرض الهاتف (آيفون) لا شريط جانبي؛ نافذة ويندوز لا تنزل عن 640
  const bare = viewer || win.width < 600 || pathname.startsWith("/onboarding");
  const collapsed = manualCollapsed || win.width < AUTO_COLLAPSE_BELOW;

  const items = useMemo(() => SIDEBAR.filter((n) => navAllowed(n, role)), [role]);
  const pinned = useMemo(() => PINNED.filter((n) => navAllowed(n, role)), [role]);
  const settings = navAllowed(SETTINGS, role) ? SETTINGS : null;
  const specs = useMemo(() => {
    const m: Record<string, string> = {};
    for (const d of GLOBAL_SHORTCUTS) if (d.id.startsWith("nav:")) m[d.id.slice(4)] = d.spec;
    return m;
  }, []);

  /** تنقّل الشريط/اللوحة: نعود إلى جذر الـStack ثم نفتح الوجهة، فلا تتراكم الشاشات مهما تنقّلت */
  /** يسجّل الوجهة في «الأحدث» (لوحة الأوامر) */
  const remember = useCallback((r: { href: string; params?: Record<string, string>; title: string; icon: string }) => {
    useRecents.getState().push({ href: r.href, params: r.params, title: r.title, icon: r.icon });
  }, []);

  const goNav = useCallback(
    (item: { href: string; params?: Record<string, string> }) => {
      try {
        if (router.canDismiss()) router.dismissAll();
      } catch {
        // لا شيء نغلقه
      }
      // t يجعل لوحة العيادة تعيد قراءة tab حتى لو لم يتغيّر (انظر (tabs)/clinic.tsx)
      const params = item.href === "/clinic" ? { ...item.params, t: String(Date.now()) } : item.params;
      router.navigate({ pathname: item.href, params } as never);
    },
    [router],
  );

  const runAction = useCallback(
    (id: ActionId) => {
      switch (id) {
        case "new-patient":
          if (!viewer && canAccess(role, "clinic_patients", true) && pathname !== "/clinic/patient-form") router.push("/clinic/patient-form" as never);
          break;
        case "new-appt":
          if (!viewer && canAccess(role, "clinic_appointments", true) && pathname !== "/clinic/appointment-form") {
            router.push({ pathname: "/clinic/appointment-form", params: { date: toISO(new Date()) } } as never);
          }
          break;
        case "lock":
          requestLock();
          break;
        case "help":
          setOverlay("help");
          break;
        case "sidebar":
          toggleCollapsed();
          break;
      }
    },
    [role, pathname, router, toggleCollapsed, viewer],
  );

  const runGlobal = useCallback(
    (id: string) => {
      switch (id) {
        case "palette":
          setOverlay("palette");
          return;
        case "back":
          if (pathname !== "/clinic" && pathname !== "/" && router.canGoBack()) router.back();
          return;
        case "help":
        case "lock":
        case "sidebar":
        case "new-patient":
        case "new-appt":
          runAction(id);
          return;
      }
      if (id.startsWith("nav:")) {
        const nid = id.slice(4);
        const n = [...SIDEBAR, SETTINGS].find((x) => x.id === nid);
        if (n && navAllowed(n, role)) {
          remember({ href: n.href, params: n.params, title: n.label, icon: n.icon });
          goNav(n);
        }
      }
    },
    [pathname, router, role, goNav, remember, runAction],
  );

  // المعالج يقرأ آخر حالة عبر مرجع، فيبقى المستمع مسجَّلًا مرة واحدة
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
  }, [router]);
  const canBack = pathname !== "/clinic" && pathname !== "/" && router.canGoBack();
  const live = useRef({ runGlobal, overlay, bare, back, canBack });
  live.current = { runGlobal, overlay, bare, back, canBack };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || lockedSignal.get()) return;
      const spec = eventToSpec(e);
      const lv = live.current;
      (globalThis as any).__plannerKey = { code: e.code, spec, bare: lv.bare, overlay: lv.overlay, at: Date.now(), result: "لم يُعالَج" };
      if (!spec) return;
      const { runGlobal: run, overlay: open, bare: isBare } = live.current;
      if (open) {
        if (spec === "Esc") {
          e.preventDefault();
          setOverlay(null);
        } else if (spec === "Ctrl+K") {
          e.preventDefault();
          setOverlay(open === "palette" ? null : "palette");
        }
        return;
      }
      if (isBare) return;
      const toast = useToast.getState();
      const undo = toast.current?.action?.label === "تراجع" ? toast.current.action : undefined;
      const b = builtinKey(spec, {
        editable: isEditable(e.target),
        dialog: !!document.querySelector('[aria-modal="true"]'),
        canUndo: !!undo,
        canBack: live.current.canBack,
      });
      if (b) {
        (globalThis as any).__plannerKey.result = "مدمج: " + b;
        e.preventDefault();
        if (e.repeat) return;
        if (b === "undo") {
          undo?.onPress();
          toast.hide();
        } else if (b === "blur") (e.target as HTMLElement).blur();
        else live.current.back();
        return;
      }
      const g = findGlobal(spec);
      if (g) {
        (globalThis as any).__plannerKey.result = "عام: " + g.id;
        e.preventDefault();
        if (!e.repeat) run(g.id);
        return;
      }
      // الاختصارات بلا Ctrl لا تعمل أثناء الكتابة في حقل
      if (isEditable(e.target) && !hasCtrlOrAlt(spec)) return;
      const s = findScreenShortcut(spec);
      if (s) {
        (globalThis as any).__plannerKey.result = "شاشة: " + s.label;
        e.preventDefault();
        s.run();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);

  useEffect(() => startViewerSync(), []);
  // النافذة الرئيسية: إذا قُفل البرنامج تُغلق نوافذ العرض فلا تبقى بيانات مرضى ظاهرة خلف القفل
  useEffect(() => {
    if (locked && !viewer) void closeViewerWindows();
  }, [locked, viewer]);
  // النافذة الرئيسية: طلب «تعديل» من نافذة العرض يفتح المريض نفسه هنا
  useEffect(
    () =>
      onMainNavigate((p) => {
        const m = /^\/clinic\/patient\/([A-Za-z0-9_-]{1,80})$/.exec(p);
        if (m) router.navigate({ pathname: "/clinic/patient/[id]", params: { id: m[1] } } as never);
      }),
    [router],
  );

  // القفل يُغلق أي لوحة مفتوحة (حتى لا تبقى أسماء مرضى خلفه)
  useEffect(() => {
    if (locked) setOverlay(null);
  }, [locked]);

  const pick = (e: PaletteEntry) => {
    setOverlay(null);
    if (e.kind === "action" && e.action) runAction(e.action);
    else if (e.href) {
      remember({ href: e.href, params: e.params, title: e.label, icon: e.icon });
      goNav({ href: e.href, params: e.params });
    }
  };

  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      {bare ? null : (
        <Sidebar
          pinned={pinned}
          items={items}
          settings={settings}
          activeId={activeNavId(pathname, hubTab)}
          collapsed={collapsed}
          specs={specs}
          clinicName={clinicName}
          logoUri={clinicLogo || undefined}
          onNav={(it: NavItem) => {
            remember({ href: it.href, params: it.params, title: it.label, icon: it.icon });
            goNav(it);
          }}
          onSearch={() => setOverlay("palette")}
          onLock={requestLock}
          onToggle={toggleCollapsed}
        />
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        {viewer && !locked ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: "#FFF4D6", borderBottomWidth: 1, borderBottomColor: "#E8D9A8" }}>
            <Text style={{ flex: 1, fontSize: 13, color: "#6B5200", textAlign: "right" }}>نافذة عرض فقط: ما تغيّره هنا لا يُحفظ. للتعديل افتح الملف في النافذة الرئيسية.</Text>
            {viewerPatientId ? (
              <Pressable accessibilityRole="button" onPress={() => void editInMainWindow(viewerPatientId)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: "#6B5200" }}>
                <Text w="semi" style={{ fontSize: 13, color: "#FFF4D6" }}>تعديل في النافذة الرئيسية</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {children}
      </View>
      {overlay === "palette" && !locked ? <CommandPalette role={role} onClose={() => setOverlay(null)} onPick={pick} /> : null}
      {overlay === "help" && !locked ? <ShortcutsSheet onClose={() => setOverlay(null)} /> : null}
    </View>
  );
}
