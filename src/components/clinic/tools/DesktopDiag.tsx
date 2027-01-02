import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { SectionHeader } from "@/components/ui/EmptyState";
import { lockedSignal } from "@/lib/desktop/desktopSignals";

type Diag = {
  supported: boolean;
  appId: string;
  electron: string;
  scheduled: number;
  nextAt: number | null;
  ticks: number;
  lastTickAt: number | null;
  lastTryAt: number | null;
  lastShownAt: number | null;
  lastError: string | null;
  now: number;
};
type Bridge = { diag?: { info(): Promise<Diag>; test(): Promise<{ supported: boolean; shown: boolean; failed: string | null }> } };
const bridge = () => (globalThis as unknown as { planner?: Bridge }).planner?.diag;
const fmt = (t: number | null) => (t ? new Date(t).toLocaleTimeString("en-GB") : "—");

/** تشخيص ويندوز: الإشعارات والاختصارات. يظهر داخل برنامج ويندوز فقط */
export function DesktopDiag() {
  const [d, setD] = useState<Diag | null>(null);
  const [test, setTest] = useState("");
  const [key, setKey] = useState<any>(null);

  const refresh = useCallback(() => {
    bridge()?.info().then(setD).catch((e) => setTest("خطأ: " + String(e)));
  }, []);
  useEffect(() => {
    refresh();
    const t = setInterval(() => setKey({ ...((globalThis as any).__plannerKey ?? {}) }), 400);
    return () => clearInterval(t);
  }, [refresh]);

  if (!bridge()) return null;
  return (
    <>
      <SectionHeader title="تشخيص ويندوز" />
      <Card>
        <Text w="semi">الإشعارات</Text>
        <Text className="text-sm text-muted my-1">
          {d
            ? `مدعومة: ${d.supported ? "نعم" : "لا"} • مجدولة: ${d.scheduled} • أقربها: ${fmt(d.nextAt)} • فحوصات: ${d.ticks} (آخرها ${fmt(d.lastTickAt)}) • آخر عرض: ${fmt(d.lastShownAt)} • آخر خطأ: ${d.lastError ?? "—"} • Electron ${d.electron}`
            : "..."}
        </Text>
        <Button
          label="إشعار تجريبي الآن"
          icon="notifications-outline"
          onPress={async () => {
            setTest("...");
            try {
              const r = await bridge()!.test();
              setTest(`مدعوم: ${r.supported ? "نعم" : "لا"} • أُرسل لويندوز: ${r.shown ? "نعم" : "لا"} • فشل: ${r.failed ?? "لا"}`);
            } catch (e) {
              setTest("خطأ: " + String(e));
            }
            refresh();
          }}
        />
        {test ? <Text className="text-sm my-2">{test}</Text> : null}
        <Button label="تحديث" variant="outline" icon="refresh-outline" onPress={refresh} />

        <Text w="semi" className="mt-4">الاختصارات</Text>
        <Text className="text-sm text-muted my-1">اضغط أي اختصار الآن (مثل Ctrl+M أو Esc) وانظر ما يظهر:</Text>
        <Text className="text-sm">
          {key?.code
            ? `المفتاح: ${key.code} • قُرئ: ${key.spec ?? "—"} • النتيجة: ${key.result} • مقفل: ${lockedSignal.get() ? "نعم" : "لا"} • شاشة عارية: ${key.bare ? "نعم" : "لا"} • طبقة مفتوحة: ${key.overlay ?? "لا"}`
            : `لم يصل أي ضغط للمعالج بعد (مقفل: ${lockedSignal.get() ? "نعم" : "لا"})`}
        </Text>
      </Card>
    </>
  );
}
