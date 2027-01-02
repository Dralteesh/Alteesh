// ويندوز: قفل بكلمة مرور (بدل البصمة). يغطي التطبيق عند البدء وبعد 10 دقائق بلا نشاط.
// هذا حاجز أمام من يجلس إلى الجهاز؛ حماية البيانات نفسها بتشفير حساب ويندوز (DPAPI).
// في المتصفح (آيفون): كلمة المرور تفكّ مفتاح البيانات نفسه (web/idbStore).
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, TextInput, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { reportLocked } from "@/lib/desktop/desktopWindows";
import { lockRequestSignal, lockedSignal } from "@/lib/desktop/desktopSignals";
import { useLockUi } from "@/store/settings/useLockUi";
import { checkPassword, createLimiter, createRecord, verifyPassword, verifyRecovery, withNewPassword } from "../../web/lockCore";

const idb = require("../../web/idbStore");
const KEY = "dp.lock.v1";
const IDLE_MS = 10 * 60 * 1000;
const limiter = createLimiter();
type Mode = "loading" | "setup" | "showcode" | "locked" | "reset" | "open";
type Rec = Awaited<ReturnType<typeof createRecord>>["record"];

const bridge = () => (globalThis as any).planner as { secret: { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void> }; shot?: boolean } | undefined;

export function LockGate() {
  const [mode, setMode] = useState<Mode>(idb.available() && idb.isOpen() ? "open" : "loading");
  const web = idb.available();
  const commit = useRef<(() => Promise<void>) | null>(null);
  const rec = useRef<Rec | null>(null);
  const firstInput = useRef<TextInput>(null);
  const code = useRef("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [rc, setRc] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (web) {
      if (!idb.isOpen()) idb.state().then((s: string) => setMode(s === "none" ? "setup" : "locked"), () => setErr("تعذّر فتح التخزين. أعد تحميل الصفحة."));
      return;
    }
    const b = bridge();
    if (!b || b.shot) return setMode("open"); // متصفح/تطوير أو وضع اللقطات الآلي
    b.secret
      .get(KEY)
      .then((raw) => {
        rec.current = raw ? JSON.parse(raw) : null;
        setMode(rec.current ? "locked" : "setup");
      })
      .catch(() => setMode("setup"));
  }, []);

  // يُبلغ بقية الواجهة (الاختصارات ولوحة الأوامر) بحالة القفل: لا شيء منها يعمل ولا يظهر أثناءه
  useEffect(() => {
    lockedSignal.set(mode !== "open");
    // ودجت سطح المكتب: تُخفي المواعيد ما دام البرنامج مقفلًا (وتُبلَّغ مقفلة قبل أي فتح)
    reportLocked(mode !== "open");
    useLockUi.setState({ covering: mode !== "open" });
  }, [mode]);

  // قفل فوري عند طلبه (Ctrl+L أو زر القفل في الشريط الجانبي). لا يعمل في وضع اللقطات ولا قبل إنشاء كلمة المرور
  useEffect(
    () =>
      lockRequestSignal.subscribe(() => {
        const b = bridge();
        if (!b || b.shot || !rec.current) return;
        setMode((m) => (m === "open" ? "locked" : m));
      }),
    [],
  );

  // قفل تلقائي بعد خمول
  useEffect(() => {
    if (mode !== "open" || (!web && (!bridge() || bridge()!.shot))) return;
    let last = Date.now();
    let t = setTimeout(() => setMode("locked"), IDLE_MS);
    const bump = () => {
      last = Date.now();
      clearTimeout(t);
      t = setTimeout(() => setMode("locked"), IDLE_MS);
    };
    // الآيفون يوقف المؤقتات في الخلفية: نقيس المدة عند العودة
    const back = () => {
      if (document.visibilityState === "visible" && Date.now() - last >= IDLE_MS) setMode("locked");
    };
    const ev = ["pointerdown", "keydown", "wheel"];
    ev.forEach((e) => document.addEventListener(e, bump, true));
    document.addEventListener("visibilitychange", back);
    return () => {
      clearTimeout(t);
      ev.forEach((e) => document.removeEventListener(e, bump, true));
      document.removeEventListener("visibilitychange", back);
    };
  }, [mode]);

  const clear = () => {
    setPw("");
    setPw2("");
    setRc("");
    setErr("");
  };
  const run = useCallback(async (f: () => Promise<void>) => {
    setBusy(true);
    setErr("");
    try {
      await f();
    } catch (e: any) {
      setErr(String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  }, []);

  const doSetup = () =>
    run(async () => {
      if (pw !== pw2) throw new Error("كلمتا المرور غير متطابقتين");
      if (web) {
        const s = await idb.setup(pw);
        commit.current = s.commit;
        code.current = s.recoveryCode;
        clear();
        setMode("showcode");
        return;
      }
      const { record, recoveryCode } = await createRecord(pw);
      await bridge()!.secret.set(KEY, JSON.stringify(record));
      rec.current = record;
      code.current = recoveryCode;
      clear();
      setMode("showcode");
    });
  const doUnlock = () =>
    run(async () => {
      const wait = limiter.waitMs();
      if (wait > 0) throw new Error(`محاولات كثيرة. انتظر ${Math.ceil(wait / 1000)} ثانية`);
      if (!(await (web ? idb.unlock(pw) : verifyPassword(rec.current!, pw)))) {
        limiter.fail();
        // نفرّغ الحقل ونعيد التركيز إليه ليكتب مباشرة (كان يبقى النص الخاطئ ويضيع التركيز)
        setPw("");
        setTimeout(() => firstInput.current?.focus(), 50);
        throw new Error("كلمة المرور غير صحيحة");
      }
      limiter.ok();
      clear();
      setMode("open");
    });
  const doReset = () =>
    run(async () => {
      const wait = limiter.waitMs();
      if (wait > 0) throw new Error(`محاولات كثيرة. انتظر ${Math.ceil(wait / 1000)} ثانية`);
      const bad = checkPassword(pw);
      if (bad) throw new Error(bad);
      if (pw !== pw2) throw new Error("كلمتا المرور غير متطابقتين");
      if (!(await (web ? idb.reset(rc, pw) : verifyRecovery(rec.current!, rc)))) {
        limiter.fail();
        throw new Error("رمز الاسترداد غير صحيح");
      }
      limiter.ok();
      if (web) {
        clear();
        setMode("open");
        return;
      }
      const next = await withNewPassword(rec.current!, pw);
      await bridge()!.secret.set(KEY, JSON.stringify(next));
      rec.current = next;
      clear();
      setMode("open");
    });

  if (mode === "open") return null;

  const input = (v: string, set: (s: string) => void, ph: string, onSubmit?: () => void, secure = true) => (
    <TextInput
      ref={ph === "كلمة المرور" ? firstInput : undefined}
      value={v}
      onChangeText={set}
      placeholder={ph}
      secureTextEntry={secure}
      autoFocus={!secure ? false : ph === "كلمة المرور"}
      onSubmitEditing={onSubmit}
      style={{ borderWidth: 1, borderColor: "#d5d9e0", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, textAlign: "right", backgroundColor: "#fff" }}
    />
  );

  const screen = (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 99999, backgroundColor: "#0e131c", alignItems: "center", justifyContent: "center", padding: 16 }}>
      {mode === "loading" ? null : (
        <View style={{ width: "100%", maxWidth: 380, backgroundColor: "#fff", borderRadius: 20, padding: 20, gap: 12 }}>
          <Text w="bold" style={{ fontSize: 20, textAlign: "center", color: "#0e131c" }}>
            {mode === "setup" ? "اختر كلمة مرور للبرنامج" : mode === "showcode" ? "رمز الاسترداد" : mode === "reset" ? "استرداد الوصول" : "Planner مقفل"}
          </Text>

          {mode === "setup" && (
            <>
              <Text style={{ textAlign: "center", color: "#5e6675" }}>تُطلب عند فتح البرنامج وبعد 10 دقائق بلا استعمال.</Text>
              {input(pw, setPw, "كلمة المرور")}
              {input(pw2, setPw2, "أعد كتابتها", doSetup)}
              <Button label="حفظ ومتابعة" onPress={doSetup} loading={busy} />
            </>
          )}

          {mode === "showcode" && (
            <>
              <Text style={{ textAlign: "center", color: "#5e6675" }}>إن نسيت كلمة المرور فهذا الرمز وحده يعيد لك الوصول. اكتبه في ورقة واحفظه بعيدًا عن الجهاز. لن يظهر مرة أخرى.</Text>
              <Text w="bold" selectable style={{ fontSize: 26, textAlign: "center", letterSpacing: 2, color: "#0e131c", writingDirection: "ltr" }}>
                {code.current}
              </Text>
              <Button
                label="كتبته، متابعة"
                loading={busy}
                onPress={() =>
                  run(async () => {
                    await commit.current?.(); // المتصفح: لا تُنشأ الخزنة قبل تدوين الرمز
                    commit.current = null;
                    code.current = "";
                    setMode("open");
                  })
                }
              />
            </>
          )}

          {mode === "locked" && (
            <>
              {input(pw, setPw, "كلمة المرور", doUnlock)}
              <Button label="فتح" onPress={doUnlock} loading={busy} />
              <Button
                label="نسيت كلمة المرور"
                variant="ghost"
                small
                onPress={() => {
                  clear();
                  setMode("reset");
                }}
              />
            </>
          )}

          {mode === "reset" && (
            <>
              {input(rc, setRc, "رمز الاسترداد", undefined, false)}
              {input(pw, setPw, "كلمة مرور جديدة")}
              {input(pw2, setPw2, "أعد كتابتها", doReset)}
              <Button label="تغيير كلمة المرور" onPress={doReset} loading={busy} />
              <Button
                label="رجوع"
                variant="ghost"
                small
                onPress={() => {
                  clear();
                  setMode("locked");
                }}
              />
            </>
          )}

          {err ? (
            <Text style={{ textAlign: "center", color: "#b91c1c" }}>{err}</Text>
          ) : null}
        </View>
      )}
    </View>
  );
  // في المتصفح تُرسم النوافذ المنبثقة فوق الصفحة: القفل نافذة مثلها كي يغطيها
  return web ? (
    <Modal visible transparent animationType="none">
      {screen}
    </Modal>
  ) : (
    screen
  );
}
