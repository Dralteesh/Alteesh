import { useEffect, useRef, useState } from "react";
import { Alert, Keyboard, type TextInput } from "react-native";
import { useReduceMotion } from "@/hooks/ui/useReduceMotion";
import { friendlyAuthError } from "@/lib/account/authErrors";
import { success as hapticSuccess, warn as hapticWarn } from "@/lib/platform/haptics";
import { disableQuick, enableQuick, quickState, readQuick, setDeclined, wasDeclined, type QuickState } from "@/lib/security/quickLogin";
import { supabase } from "@/lib/sync/supabase";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

/** حالة نموذج الدخول وإنشاء الحساب وإجراءاته (دخول، بصمة، إنشاء، الخطوة التالية) */
export function useAuthFlow(onAuthenticated: (userId: string) => void | Promise<void>) {
  const reduce = useReduceMotion();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [focus, setFocus] = useState<"email" | "password" | "confirm" | null>(null);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fails, setFails] = useState(0);
  const [quick, setQuick] = useState<QuickState>({ available: false, enabled: false, email: null });
  const pwRef = useRef<TextInput | null>(null);
  const confirmRef = useRef<TextInput | null>(null);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const refreshQuick = async () => {
    const q = await quickState();
    if (!alive.current) return;
    setQuick(q);
    if (q.enabled && q.email) setEmail((cur) => cur || q.email!);
  };
  useEffect(() => void refreshQuick(), []);

  const clearError = () => error && setError(null);
  const fail = (msg: string) => {
    setError(msg);
    setFails((n) => n + 1);
    hapticWarn();
  };

  /** تفعيل البصمة بعد أول دخول ناجح (مرة واحدة؛ «لاحقًا» لا يُسأل عنها ثانية، ويمكن تفعيلها لاحقًا من الأمان) */
  const offerQuick = (em: string, pw: string) =>
    new Promise<void>((resolve) => {
      Alert.alert(
        "الدخول بالبصمة؟",
        "هل تريد تسجيل الدخول لاحقًا ببصمتك بدل كتابة كلمة المرور؟ تُحفظ كلمة المرور مشفّرة في مخزن الأمان بالهاتف ولا تُفتح إلا ببصمتك.",
        [
          { text: "لاحقًا", style: "cancel", onPress: () => void setDeclined().then(() => resolve()) },
          {
            text: "تفعيل",
            onPress: () =>
              void enableQuick(em, pw).then((done) => {
                if (!done) Alert.alert("تعذّر التفعيل", "لم نتمكن من حفظ الدخول بالبصمة على هذا الهاتف.");
                resolve();
              }),
          },
        ],
        { cancelable: false },
      );
    });

  const afterSuccess = async (userId: string, em: string, pw: string, viaQuick: boolean) => {
    setOk(true);
    hapticSuccess();
    await new Promise((r) => setTimeout(r, reduce ? 0 : 750));
    if (!viaQuick && quick.available && !quick.enabled && !(await wasDeclined())) await offerQuick(em, pw);
    if (alive.current) {
      setPassword("");
      setConfirm("");
    }
    await onAuthenticated(userId);
    if (alive.current) setOk(false);
  };

  const login = async (em = email, pw = password, viaQuick = false) => {
    if (busy) return;
    const e = em.trim();
    if (!EMAIL_RE.test(e) || pw.length < 8) {
      fail("أدخل بريدًا صحيحًا وكلمة مرور من 8 أحرف على الأقل.");
      return;
    }
    Keyboard.dismiss();
    setBusy(true);
    setError(null);
    let uid: string | null = null;
    try {
      const res = await supabase.auth.signInWithPassword({ email: e, password: pw });
      if (res.error) throw res.error;
      uid = res.data.session?.user.id ?? null;
      if (!uid) throw new Error("no session");
    } catch (err) {
      if (viaQuick) {
        await disableQuick();
        await refreshQuick();
        fail("كلمة المرور المحفوظة لم تعد صحيحة. سجّل الدخول يدويًا ثم فعّل البصمة من جديد.");
      } else {
        fail(friendlyAuthError(err));
      }
      if (alive.current) setBusy(false);
      return;
    }
    try {
      await afterSuccess(uid, e, pw, viaQuick);
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const loginWithFingerprint = async () => {
    if (busy || !quick.email) return;
    const pw = await readQuick();
    if (!pw) {
      fail("تعذّر التحقق بالبصمة. سجّل الدخول بكلمة المرور.");
      return;
    }
    await login(quick.email, pw, true);
  };

  const create = async () => {
    if (busy) return;
    if (password.length < 8) return fail("كلمة المرور 8 أحرف على الأقل (بيانات المرضى حساسة).");
    if (password !== confirm) return fail("كلمتا المرور غير متطابقتين.");
    Keyboard.dismiss();
    setBusy(true);
    setError(null);
    const e = email.trim();
    let uid: string | null = null;
    try {
      const res = await supabase.auth.signUp({ email: e, password });
      if (res.error) throw res.error;
      uid = res.data.session?.user.id ?? null;
    } catch (err) {
      fail(friendlyAuthError(err));
      setBusy(false);
      return;
    }
    if (!uid) {
      // التأكيد بالبريد مفعّل: لا جلسة حتى يفتح المستخدم الرابط
      setBusy(false);
      setMode("login");
      setStep(1);
      setPassword("");
      setConfirm("");
      Alert.alert("تحقق من بريدك", "أرسلنا رابط تأكيد. افتحه ثم عُد وسجّل الدخول.");
      return;
    }
    try {
      await afterSuccess(uid, e, password, false);
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const nextStep = () => {
    if (!EMAIL_RE.test(email.trim())) return fail("صيغة البريد غير صحيحة.");
    setError(null);
    setStep(2);
    setTimeout(() => pwRef.current?.focus(), 150);
  };

  return {
    mode, setMode, step, setStep, email, setEmail, password, setPassword, confirm, setConfirm,
    showPw, setShowPw, focus, setFocus, busy, ok, error, setError, fails, quick,
    pwRef, confirmRef, clearError, login, loginWithFingerprint, create, nextStep,
  };
}
