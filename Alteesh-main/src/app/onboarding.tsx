import { toast } from "@/store/useToast";
import { useEffect, useState } from "react";
import { Alert, BackHandler } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ROLE_LABEL, joinClinic, orgError, renameClinic, useOrg, type ClinicRole } from "@/lib/clinicOrg";
import { pickLogo } from "@/lib/logo";
import { ensureNotificationPermission } from "@/lib/notifications";
import { switchClinic } from "@/lib/syncRunner";
import { useAuth } from "@/store/useAuth";
import { useDevice } from "@/store/useDevice";
import { useHomeLayout } from "@/store/useHomeLayout";
import { useSettings } from "@/store/useSettings";
import type { PrayerMethodKey, Settings } from "@/types";
import { AccountStep } from "@/components/onboarding/AccountStep";
import { AppStep } from "@/components/onboarding/AppStep";
import { ClinicStep } from "@/components/onboarding/ClinicStep";
import { JoinStep } from "@/components/onboarding/JoinStep";
import { MeStep } from "@/components/onboarding/MeStep";
import { PrayerStep } from "@/components/onboarding/PrayerStep";
import { UiStep } from "@/components/onboarding/UiStep";
import { WorkStep } from "@/components/onboarding/WorkStep";
import { OnboardingCtx, type OnboardingActions } from "@/components/onboarding/OnboardingContext";
import { STEPS, toNum, type Step } from "@/components/onboarding/constants";
import { authenticate, claimDevice, confirmLocalData, enableDeviceLock, locateDevice } from "@/lib/onboardingActions";

/** الخطوات التي يمكن تأجيلها بترتيبها */
const LATER_STEPS: Step[] = ["work", "prayer", "ui", "app"];
const pendingOf = (): Step[] => ((useDevice.getState().onboardLater ?? []) as Step[]).filter((x) => LATER_STEPS.includes(x));
const firstPending = (): Step | null => LATER_STEPS.find((x) => pendingOf().includes(x)) ?? null;
const setPending = (list: Step[]) => useDevice.getState().set({ onboardLater: LATER_STEPS.filter((x) => list.includes(x)) });

/**
 * شاشة الإعداد الأولي (تظهر مرة واحدة عند أول فتح):
 * ١) الحساب (أو المتابعة بدونه) ٢) هوية العيادة ٣) الدوام والعطلة والعملة ٤) الموقع وطريقة حساب الصلاة والإشعارات ٥) الواجهة وقفل التطبيق.
 * من يدخل بحساب عليه عيادة مضبوطة (جهاز جديد) يتخطّى الخطوات ٢–٥.
 */
export default function OnboardingScreen() {
  const session = useAuth((s) => s.session);
  const saved = useSettings.getState();

  // ‎/onboarding?resume=1 (من بطاقة «أكمل إعدادك» في الرئيسية): يعرض الخطوات المؤجَّلة فقط
  const { resume: resumeParam } = useLocalSearchParams<{ resume?: string }>();
  const resume = resumeParam === "1";
  const [step, setStep] = useState<Step>(() => (resume ? firstPending() ?? "account" : "account"));
  const [busy, setBusy] = useState(false);

  // الانضمام بدعوة
  const [joinCode, setJoinCode] = useState("");
  const [joinedRole, setJoinedRole] = useState<ClinicRole | null>(null);

  // الحساب
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // العيادة
  const [clinicName, setClinicName] = useState(saved.clinicName);
  const [clinicLogo, setClinicLogo] = useState(saved.clinicLogo);
  const [doctorName, setDoctorName] = useState(saved.doctorName);
  const [specialty, setSpecialty] = useState(saved.clinicSpecialty);
  const [phone, setPhone] = useState(saved.clinicPhone);
  const [address, setAddress] = useState(saved.clinicAddress);

  // الدوام
  const [workDays, setWorkDays] = useState<number[]>(
    saved.onboarded || saved.workDays.length !== 7 ? saved.workDays : [6, 0, 1, 2, 3, 4], // الجمعة عطلة مقترحة
  );
  const [workFrom, setWorkFrom] = useState(saved.workFrom);
  const [workTo, setWorkTo] = useState(saved.workTo);

  // الصلاة
  const [method, setMethod] = useState<PrayerMethodKey>(saved.prayerMethod);
  const [madhab, setMadhab] = useState<"shafi" | "hanafi">(saved.madhab as "shafi" | "hanafi");

  // التطبيق
  const [uiMode, setUiMode] = useState<"classic" | "planner">(saved.uiMode);
  // الرئيسية الكلاسيكية: ما يظهر (الباقي يُخفى ويمكن إظهاره لاحقًا من محرّر الرئيسية)
  const [shown, setShown] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(useHomeLayout.getState().items.map((i) => [i.id, !i.hidden])),
  );
  const [showTasks, setShowTasks] = useState(saved.homeShowTasks);
  const [lockOn, setLockOn] = useState(useDevice.getState().lockEnabled);

  // التفضيلات
  const [currency, setCurrency] = useState(saved.currency || "ل.س");
  const [usd, setUsd] = useState(saved.usdRate ? String(saved.usdRate) : "");
  const [docLang, setDocLang] = useState<"ar" | "both">(saved.docLang);
  const [placeName, setPlaceName] = useState<string | null>(saved.location?.name ?? null);
  const [notifOk, setNotifOk] = useState<boolean | null>(null);

  /** الخطوة السابقة (null = لا رجوع). المدعو يتخطّى خطوتي العيادة والدوام لأنهما من إعدادات العيادة نفسها */
  const prevOf = (s: Step): Step | null => {
    if (s === "join") return "account";
    if (s === "me") return null; // تم الانضمام: لا عودة إلى شاشة الرمز
    if (s === "prayer" && joinedRole) return joinedRole === "doctor" ? "me" : "account";
    const i = STEPS.indexOf(s);
    return i > 0 ? STEPS[i - 1] : null;
  };

  // زر الرجوع في أندرويد: لا يخرج من الشاشة، بل يرجع خطوة
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (resume) {
        back(step, step);
        return true;
      }
      const p = prevOf(step);
      if (p) setStep(p);
      return true;
    });
    return () => sub.remove();
  }, [step, joinedRole, resume]);

  const finish = async (extra?: Partial<Settings>) => {
    useSettings.getState().update({ ...(extra ?? {}), onboarded: true });
    // اسم العيادة السحابية يطابق المُدخل (للمالك فقط؛ فشلها لا يمنع المتابعة)
    const name = (extra?.clinicName ?? useSettings.getState().clinicName).trim();
    const active = useOrg.getState().active();
    if (name && active && active.role === "owner" && active.name !== name) renameClinic(active.id, name).catch(() => {});
    router.replace((useSettings.getState().uiMode === "planner" ? "/planner/home" : "/") as never);
  };

  // ── الحساب ──
  /** بعد تسجيل الدخول: عيادة مضبوطة سابقًا (من السحابة) = نتخطّى الإعداد */
  const afterAuth = async (userId: string) => {
    const ok = await claimDevice(userId);
    if (!ok) return;
    const st = useSettings.getState();
    // عضو في عيادة غيره (سكرتيرة/طبيب مدعو): بيانات العيادة جاءت من مالكها، فلا نطلب منه إعداد عيادة
    const role = useOrg.getState().active()?.role;
    if (st.clinicName.trim() || (role && role !== "owner")) {
      await finish();
      return;
    }
    setClinicName(st.clinicName);
    setDoctorName(st.doctorName);
    setStep("clinic");
  };

  // ── الانضمام بدعوة ──
  /** يربط الجهاز بالحساب، ينضم بالرمز، ثم يبدّل إلى العيادة المدعوّ إليها ويسحب بياناتها وإعداداتها (الاسم، الشعار، الدوام، العملة) */
  const joinWithCode = async (userId: string) => {
    if (!(await confirmLocalData())) return;
    const ok = await claimDevice(userId);
    if (!ok) return;
    let cid: string;
    try {
      cid = await joinClinic(joinCode);
    } catch (e) {
      Alert.alert("تعذّر الانضمام", orgError(e));
      return;
    }
    try {
      await useOrg.getState().load(userId, true);
      await switchClinic(userId, cid);
    } catch {
      // الدعوة استُهلكت والعضوية قائمة؛ التبديل يُعاد لاحقًا من «العيادة والأعضاء»
      Alert.alert(
        "تم الانضمام",
        "انضممت إلى العيادة لكن تعذّر تحميل بياناتها الآن. عند توفر الاتصال افتح «الحساب والمزامنة ← العيادة والأعضاء» وبدّل إلى العيادة.",
      );
      await finish();
      return;
    }
    const active = useOrg.getState().active();
    const role = active?.role ?? null;
    setJoinCode("");
    setJoinedRole(role);
    if (role) Alert.alert("تم الانضمام", `أنت الآن «${ROLE_LABEL[role]}» في «${active?.name ?? "العيادة"}».`);
    setStep(role === "doctor" ? "me" : "prayer");
  };

  /** mode: تسجيل دخول/إنشاء حساب ثم انضمام؛ بلا mode = المستخدم مسجّل الدخول أصلًا */
  const runJoin = async (mode?: "in" | "up") => {
    if (joinCode.trim().length < 6) {
      toast("أدخل رمز الدعوة كاملًا.", "warn");
      return;
    }
    setBusy(true);
    try {
      const uid = mode ? await authenticate(mode, email, password, "ثم أعد إدخال رمز الدعوة.") : (session?.user.id ?? null);
      if (mode && uid) setPassword("");
      if (uid) await joinWithCode(uid);
    } catch (e: any) {
      Alert.alert("تعذّرت العملية", orgError(e));
    } finally {
      setBusy(false);
    }
  };

  // ── العيادة ──
  const choosePhoto = async () => {
    try {
      const v = await pickLogo();
      if (v) setClinicLogo(v);
    } catch {
      toast("تأكد من السماح للتطبيق بالوصول إلى الصور.", "warn");
    }
  };

  const nextFromClinic = () => {
    if (!clinicName.trim()) {
      toast("اكتب اسم عيادتك ليظهر في التطبيق والمستندات ورسائل المرضى.", "warn");
      return;
    }
    // نحفظ فورًا حتى لا يضيع ما كُتب لو أُغلق التطبيق
    useSettings.getState().update({
      clinicName: clinicName.trim(),
      clinicLogo,
      doctorName: doctorName.trim(),
      clinicSpecialty: specialty.trim(),
      clinicPhone: phone.trim(),
      clinicAddress: address.trim(),
    });
    setStep("work");
  };

  // ── التفضيلات ──
  const locate = async () => {
    setBusy(true);
    try {
      const name = await locateDevice();
      if (name) setPlaceName(name);
    } finally {
      setBusy(false);
    }
  };

  const askNotifications = async () => setNotifOk(await ensureNotificationPermission());

  const toggleDay = (d: number) => setWorkDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));

  const nextFromWork = () => {
    if (!workDays.length) {
      toast("يُستعمل لحجز المواعيد التلقائية.", "warn");
      return;
    }
    if (workFrom >= workTo) {
      toast("وقت النهاية يجب أن يكون بعد وقت البداية.", "warn");
      return;
    }
    const cur = currency.trim() || "ل.س";
    useSettings.getState().update({
      workDays: [...workDays].sort((a, b) => a - b),
      workFrom,
      workTo,
      currency: cur,
      usdRate: cur === "$" ? 0 : toNum(usd),
      docLang,
    });
    goNext("work");
  };

  const nextFromPrayer = () => {
    useSettings.getState().update({ prayerMethod: method, madhab });
    goNext("prayer");
  };

  const nextFromUi = () => {
    if (uiMode === "classic") {
      if (!Object.values(shown).some(Boolean) && !showTasks) {
        toast("الرئيسية لا يمكن أن تكون فارغة.", "warn");
        return;
      }
      useHomeLayout.setState((st) => ({ items: st.items.map((i) => ({ ...i, hidden: !shown[i.id] })) }));
      useSettings.getState().update({ homeShowTasks: showTasks });
    }
    useSettings.getState().update({ uiMode });
    goNext("ui");
  };

  // ── «أكمل لاحقًا» و«إنهاء الآن» ──
  /** تُكمَل الخطوة فتُزال من المؤجَّلات */
  const markDone = (s: Step) => setPending(pendingOf().filter((x) => x !== s));
  const markLater = (s: Step) => setPending([...pendingOf().filter((x) => x !== s), s]);

  /** الانتقال بعد خطوة: عاديًا للتالية؛ وفي وضع الاستكمال للتالية المؤجَّلة ثم الإنهاء */
  const goNext = (from: Step) => {
    markDone(from);
    const at = STEPS.indexOf(from);
    if (resume) {
      const next = LATER_STEPS.find((x) => STEPS.indexOf(x) > at && pendingOf().includes(x));
      if (next) setStep(next);
      else void finish();
      return;
    }
    setStep(STEPS[at + 1] ?? "app");
  };

  /** القيم الافتراضية للدوام (الجمعة عطلة) تُعتمد عند تأجيله، ما لم تكن قد ضُبطت */
  const applyWorkDefaults = () => {
    const valid = workDays.length > 0 && workFrom < workTo;
    useSettings.getState().update({
      workDays: valid ? [...workDays].sort((a, b) => a - b) : [6, 0, 1, 2, 3, 4],
      workFrom: valid ? workFrom : "09:00",
      workTo: valid ? workTo : "20:00",
    });
  };

  const later = (s: Step) => {
    if (s === "work") applyWorkDefaults();
    if (s === "app") {
      markLater(s);
      void finish({ uiMode });
      return;
    }
    markLater(s);
    if (resume) {
      // في وضع الاستكمال «لاحقًا» تبقى الخطوة مؤجَّلة وننتقل لما بعدها
      const at = STEPS.indexOf(s);
      const next = LATER_STEPS.find((x) => STEPS.indexOf(x) > at && pendingOf().includes(x));
      if (next) setStep(next);
      else void finish();
      return;
    }
    setStep(STEPS[STEPS.indexOf(s) + 1] ?? "app");
  };

  /** ما بعد الخطوة الحالية (وهي نفسها) يُؤجَّل؛ المدعو لا تظهر له خطوة الدوام أصلًا */
  const finishNow = () => {
    if (step === "work") applyWorkDefaults();
    const at = STEPS.indexOf(step);
    const rest = LATER_STEPS.filter((x) => STEPS.indexOf(x) >= at && !(x === "work" && joinedRole) && !(x === "app" && lockOn));
    setPending([...pendingOf().filter((x) => !rest.includes(x)), ...rest]);
    void finish({ uiMode });
  };

  /** رجوع: عاديًا للخطوة السابقة؛ وفي وضع الاستكمال لأقرب مؤجَّلة قبلها وإلا الرئيسية */
  const back = (from: Step, dflt: Step) => {
    if (!resume) {
      setStep(dflt);
      return;
    }
    const at = STEPS.indexOf(from);
    const prev = [...LATER_STEPS].reverse().find((x) => STEPS.indexOf(x) < at && pendingOf().includes(x));
    if (prev) setStep(prev);
    else router.replace("/" as never);
  };

  const canFinishNow = (s: Step) => !resume && (s === "work" || s === "prayer" || s === "ui");

  const ctx: OnboardingActions = { later, finishNow, canFinishNow };

  const toggleLock = async () => {
    if (lockOn) {
      useDevice.getState().set({ lockEnabled: false });
      setLockOn(false);
      return;
    }
    if (await enableDeviceLock()) setLockOn(true);
  };

  const done = async () => {
    markDone("app");
    await finish({ uiMode });
  };

  const toggleBlock = (id: string) => setShown((cur) => ({ ...cur, [id]: !cur[id] }));

  const continueSignedIn = async () => {
    if (!session) return;
    setBusy(true);
    try {
      await afterAuth(session.user.id);
    } finally {
      setBusy(false);
    }
  };

  // ───────────── الواجهة (الخطوات في components/onboarding) ─────────────
  const body = (() => {
    if (step === "account") {
      return (
        <AccountStep
          step={step}
          session={session}
          busy={busy}
          afterAuth={afterAuth}
          onContinue={continueSignedIn}
          onJoin={() => setStep("join")}
          onSkip={() => setStep("clinic")}
        />
      );
    }

    if (step === "join") {
      return (
        <JoinStep
          step={step}
          session={session}
          busy={busy}
          joinCode={joinCode}
          setJoinCode={setJoinCode}
          email={email}
          setEmail={setEmail}
          password={password}
          setPassword={setPassword}
          onRun={runJoin}
          onBack={() => setStep("account")}
        />
      );
    }

    if (step === "me") {
      return (
        <MeStep
          step={step}
          doctorName={doctorName}
          setDoctorName={setDoctorName}
          onNext={() => {
            useSettings.getState().update({ doctorName: doctorName.trim() });
            setStep("prayer");
          }}
        />
      );
    }

    if (step === "clinic") {
      return (
        <ClinicStep
          step={step}
          clinicName={clinicName}
          setClinicName={setClinicName}
          clinicLogo={clinicLogo}
          setClinicLogo={setClinicLogo}
          doctorName={doctorName}
          setDoctorName={setDoctorName}
          specialty={specialty}
          setSpecialty={setSpecialty}
          phone={phone}
          setPhone={setPhone}
          address={address}
          setAddress={setAddress}
          onChoosePhoto={choosePhoto}
          onNext={nextFromClinic}
          onBack={() => setStep("account")}
        />
      );
    }

    if (step === "work") {
      return (
        <WorkStep
          step={step}
          workDays={workDays}
          onToggleDay={toggleDay}
          workFrom={workFrom}
          setWorkFrom={setWorkFrom}
          workTo={workTo}
          setWorkTo={setWorkTo}
          currency={currency}
          setCurrency={setCurrency}
          usd={usd}
          setUsd={setUsd}
          docLang={docLang}
          setDocLang={setDocLang}
          onNext={nextFromWork}
          onBack={() => back("work", "clinic")}
        />
      );
    }

    if (step === "prayer") {
      return (
        <PrayerStep
          step={step}
          busy={busy}
          placeName={placeName}
          onLocate={locate}
          method={method}
          setMethod={setMethod}
          madhab={madhab}
          setMadhab={setMadhab}
          notifOk={notifOk}
          onAskNotifications={askNotifications}
          onNext={nextFromPrayer}
          onBack={() => back("prayer", prevOf("prayer") ?? "account")}
        />
      );
    }

    if (step === "ui") {
      return (
        <UiStep
          step={step}
          uiMode={uiMode}
          setUiMode={setUiMode}
          shown={shown}
          onToggleBlock={toggleBlock}
          showTasks={showTasks}
          onToggleTasks={() => setShowTasks((v) => !v)}
          onNext={nextFromUi}
          onBack={() => back("ui", "prayer")}
        />
      );
    }

    return <AppStep step={step} busy={busy} lockOn={lockOn} onToggleLock={toggleLock} onDone={done} onBack={() => back("app", "ui")} />;
  })();

  return <OnboardingCtx.Provider value={ctx}>{body}</OnboardingCtx.Provider>;
}
