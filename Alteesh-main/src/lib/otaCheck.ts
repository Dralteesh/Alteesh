import { Platform } from "react-native";

/**
 * فحص التحديثات عبر الهواء (OTA) للمطوّر: يعرض أي نسخة JS تعمل الآن، ويسأل الخادم هل من أحدث منها، وينزّلها ويعيد التشغيل لتطبيقها.
 * يُحمَّل `expo-updates` عند الطلب داخل try/catch، فلا يتأثر الإقلاع ولا نسخة ويندوز (تُستبدل المكتبة ببديل فارغ في metro.config.js).
 */
export type OtaInfo = {
  /** هل التحديثات مفعّلة في هذا البناء (بلا EXPO_PROJECT_ID أو في بناء تطوير تكون معطّلة) */
  enabled: boolean;
  /** النسخة الأصلية؛ تحديث JS لا يصل إلا إن تطابقت مع runtimeVersion التحديث المنشور */
  runtime: string;
  /** معرّف التحديث الذي يعمل الآن، أو «مضمّن» إن كان JS المدمج في الـAPK */
  updateId: string;
  /** وقت إنشاء حزمة JS الشغّالة (إن كانت تحديثًا) */
  createdAt: string;
  channel: string;
  embedded: boolean;
};

function lib(): any | null {
  if (Platform.OS === "web") return null;
  try {
    const m = require("expo-updates");
    return m?.default && !m.checkForUpdateAsync ? m.default : m;
  } catch {
    return null;
  }
}

const fmt = (d: Date | null | undefined) => (d instanceof Date && !isNaN(+d) ? d.toISOString().replace("T", " ").slice(0, 16) + " UTC" : "—");

export function otaInfo(): OtaInfo | null {
  const U = lib();
  if (!U) return null;
  try {
    return {
      enabled: !!U.isEnabled,
      runtime: String(U.runtimeVersion ?? "—"),
      updateId: U.updateId ? String(U.updateId).slice(0, 8) : "مضمّن",
      createdAt: fmt(U.createdAt),
      channel: String(U.channel ?? "—"),
      embedded: !!U.isEmbeddedLaunch,
    };
  } catch {
    return null;
  }
}

export type OtaResult =
  | { kind: "unavailable"; text: string }
  | { kind: "uptodate"; text: string }
  | { kind: "downloaded"; text: string }
  | { kind: "error"; text: string };

/** يفحص الخادم وينزّل التحديث إن وُجد (لا يطبّقه حتى `otaReload`). */
export async function otaCheckAndFetch(): Promise<OtaResult> {
  const U = lib();
  if (!U) return { kind: "unavailable", text: "ميزة التحديثات غير متاحة في هذا الإصدار (ويندوز أو مكتبة غائبة)." };
  if (!U.isEnabled) return { kind: "unavailable", text: "التحديثات معطّلة في هذا البناء: لم يُضبط EXPO_PROJECT_ID وقت البناء، أو هذا بناء تطوير. ثبّت APK مبنيًا بعد ضبط السرّين." };
  try {
    const c = await U.checkForUpdateAsync();
    if (!c?.isAvailable) return { kind: "uptodate", text: "لا تحديث أحدث: أنت على آخر نسخة منشورة لهذا البناء." };
    const f = await U.fetchUpdateAsync();
    if (f?.isNew || f?.isRollBackToEmbedded) return { kind: "downloaded", text: "نُزّل تحديث جديد. أعد تشغيل التطبيق الآن لتطبيقه." };
    return { kind: "uptodate", text: "لا تحديث جديد لتنزيله." };
  } catch (e) {
    return { kind: "error", text: `تعذّر الفحص: ${String((e as Error)?.message ?? e).slice(0, 120)}` };
  }
}

/** يعيد تحميل التطبيق ليشغّل التحديث المنزَّل */
export async function otaReload(): Promise<void> {
  const U = lib();
  if (U) await U.reloadAsync();
}
