import * as FileSystem from "expo-file-system/legacy";
import { wipeLocal } from "@/lib/cloudSync";
import { clearLocalClinic, useOrg } from "@/lib/clinicOrg";
import { isKeptInDocDir } from "@/lib/eraseModel";
import { disableQuick } from "@/lib/quickLogin";
import { eraseAllSecure } from "@/lib/secureStore";
import { useDocs } from "@/store/useDocs";
import { useHomeLayout } from "@/store/useHomeLayout";
import { useKnowledge } from "@/store/useKnowledge";
import { usePlaces } from "@/store/usePlaces";
import { useUiPrefs } from "@/store/useUiPrefs";

async function emptyDir(dir: string | null, keep: (name: string) => boolean) {
  if (!dir) return;
  const names = await FileSystem.readDirectoryAsync(dir).catch(() => [] as string[]);
  for (const n of names) if (!keep(n)) await FileSystem.deleteAsync(`${dir}${n}`, { idempotent: true }).catch(() => undefined);
}

/** يعيد تشغيل التطبيق ليبدأ من الصفر. false = غير متاح (يونيت/ويب): يتولى المستدعي التوجيه */
export async function reloadApp(): Promise<boolean> {
  try {
    const U = require("expo-updates");
    if (U?.reloadAsync) {
      await U.reloadAsync();
      return true;
    }
  } catch {
    /* غير متاح */
  }
  return false;
}

/**
 * يمسح كل بيانات هذا الجهاز (G1). الترتيب مهم (ERASE_STEPS):
 * memory: تصفير المتاجر في الذاكرة أولًا • native: إلغاء المنبّهات والإشعارات المجدولة •
 * secure: تفريغ التخزين المشفّر وحذف المفتاح • files: ملفات التطبيق والكاش • signal: لا شيء يُكتب بعده.
 * كل خطوة تتحمّل فشلها (لا نترك المسح نصفه بسبب خطأ واحد)، ويُعاد عدد الخطوات التي فشلت.
 */
export async function eraseAllDeviceData(): Promise<{ failed: string[] }> {
  const failed: string[] = [];
  const step = async (name: string, fn: () => Promise<unknown> | unknown) => {
    try {
      await fn();
    } catch {
      failed.push(name);
    }
  };

  // memory
  await step("memory", () => {
    wipeLocal();
    useOrg.getState().reset();
    useDocs.setState({ docs: [] });
    useKnowledge.setState({ items: [], marks: [], notes: [] });
    usePlaces.setState({ places: [], tracks: [] });
    useHomeLayout.getState().reset();
    useUiPrefs.getState().reset();
  });
  // native
  await step("native", async () => {
    const { syncAlarms } = await import("@/lib/alarm");
    await syncAlarms([], []);
    const N = await import("expo-notifications");
    await N.cancelAllScheduledNotificationsAsync();
  });
  await step("quick-login", disableQuick);
  await step("local-clinic", clearLocalClinic);
  // secure
  await step("secure", eraseAllSecure);
  // files
  await step("files", async () => {
    await emptyDir(FileSystem.documentDirectory, isKeptInDocDir);
    await emptyDir(FileSystem.cacheDirectory, () => false);
  });
  return { failed };
}
