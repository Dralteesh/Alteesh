import { useState } from "react";
import { View } from "react-native";
import CryptoJS from "crypto-js";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { nativeCryptoStatus, nativePbkdf2Available, nativePbkdf2Hex } from "@/lib/security/nativeCrypto";
import { otaCheckAndFetch, otaInfo, otaReload, type OtaResult } from "@/lib/platform/otaCheck";
import { clearPerf, perfRecord, usePerfEntries } from "@/lib/common/perf";
import { useClinic } from "@/store/clinic/useClinic";

/** يقيس زمن PBKDF2-SHA256 (كما في تشفير النسخة الاحتياطية)، مسار JS (CryptoJS) أو الأصلي، ويسجّله. قياس فقط: لا يحفظ ولا يشفّر شيئًا */
function benchKdf(iter: number, native: boolean) {
  const salt = "00112233445566778899aabbccddeeff";
  const t = Date.now();
  if (native) {
    if (!nativePbkdf2Hex("benchmark", salt, iter)) {
      perfRecord(`قياس PBKDF2 أصلي × ${iter}`, Date.now() - t, "فشل");
      return;
    }
  } else {
    CryptoJS.PBKDF2("benchmark", CryptoJS.enc.Hex.parse(salt), { keySize: 8, iterations: iter, hasher: CryptoJS.algo.SHA256 });
  }
  perfRecord(`قياس PBKDF2 ${native ? "أصلي" : "JS"} × ${iter}`, Date.now() - t, "تشفير النسخة");
}

/** قياس الأداء (للمطوّر): يظهر بعد ضغط مطوّل على عنوان «النسخة الاحتياطية». الأزمنة بالميلي ثانية */
export function PerfCard() {
  const entries = usePerfEntries();
  const patients = useClinic((s) => s.patients.length);
  const [busy, setBusy] = useState(false);
  const [otaBusy, setOtaBusy] = useState(false);
  const [ota, setOta] = useState<OtaResult | null>(null);
  const info = otaInfo();
  const checkOta = async () => {
    setOtaBusy(true);
    setOta(await otaCheckAndFetch());
    setOtaBusy(false);
  };
  const runBench = () => {
    setBusy(true);
    // تأخير بسيط ليظهر «جارٍ القياس» قبل أن يشغل الحساب الواجهة
    setTimeout(() => {
      try {
        benchKdf(10_000, false);
        if (nativePbkdf2Available()) {
          benchKdf(10_000, true);
          benchKdf(600_000, true);
        }
      } finally {
        setBusy(false);
      }
    }, 50);
  };
  return (
    <>
      <SectionHeader title="قياس الأداء (للمطوّر)" />
      <Card>
        <Text className="text-xs text-muted mb-2 leading-5">
          عدد المرضى الآن: {patients}. افتح الرئيسية وتبويب العيادة وقائمة المرضى واكتب في البحث ثم ارجع هنا. الأزمنة بالميلي ثانية (الأحدث أولًا).
        </Text>
        <Text className="text-xs text-muted mb-2">التشفير: {nativeCryptoStatus()}</Text>
        {entries.length ? (
          entries.map((e) => (
            <View key={e.id} className="flex-row justify-between py-1">
              <Text className="text-sm flex-1 pe-3">
                {e.label}
                {e.note ? ` (${e.note})` : ""}
              </Text>
              <Text w="semi" className="text-sm">
                {e.ms}
              </Text>
            </View>
          ))
        ) : (
          <Text className="text-sm text-muted">لا قياسات بعد.</Text>
        )}
        <View className="h-2" />
        <Button label={busy ? "جارٍ القياس… (قد تتجمّد الشاشة لحظات)" : "قياس سرعة تشفير النسخة"} variant="soft" onPress={runBench} disabled={busy} />
        <View className="h-2" />
        <Text className="text-xs text-muted mb-1 leading-5">
          {info
            ? `التحديثات: ${info.enabled ? "مفعّلة" : "معطّلة"} • النسخة الأصلية ${info.runtime} • ${info.embedded ? "تعمل نسخة JS المدمجة في الـAPK" : `تعمل نسخة JS محدَّثة ${info.updateId} (${info.createdAt})`} • قناة ${info.channel}`
            : "التحديثات: غير متاحة هنا."}
        </Text>
        <Button label={otaBusy ? "جارٍ الفحص…" : "التحقق من تحديثات OTA"} variant="soft" icon="cloud-download" onPress={() => void checkOta()} disabled={otaBusy} />
        {ota ? (
          <Text className="text-xs mt-2 leading-5" style={{ color: ota.kind === "error" ? "#DC2626" : undefined }}>
            {ota.text}
          </Text>
        ) : null}
        {ota?.kind === "downloaded" ? (
          <>
            <View className="h-2" />
            <Button label="إعادة التشغيل لتطبيق التحديث" variant="soft" icon="refresh" onPress={() => void otaReload()} />
          </>
        ) : null}
        <View className="h-2" />
        <Button label="مسح القياسات" variant="soft" onPress={clearPerf} />
      </Card>
    </>
  );
}
