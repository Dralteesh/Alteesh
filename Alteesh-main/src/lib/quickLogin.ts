import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";

/**
 * الدخول بالبصمة (اختياري): كلمة المرور تُحفظ في مخزن الأمان بالهاتف (Android Keystore) بقيد
 * `requireAuthentication` فلا تُقرأ إلا بعد بصمة/وجه/رمز القفل، ويُبطَل المفتاح إن تغيّرت البصمات المسجّلة.
 * العلامة والبريد يُحفظان دون قيد (لا يُعرض زر البصمة إلا بوجودهما) حتى لا تُطلب البصمة لمجرد الفحص.
 * لا تُكتب كلمة المرور في أي سجلّ ولا في أي تخزين آخر.
 */
const K_ON = "dp.quick.on";
const K_EMAIL = "dp.quick.email";
const K_PW = "dp.quick.pw";
const K_DECLINED = "dp.quick.declined";

export type QuickState = { available: boolean; enabled: boolean; email: string | null };

export async function quickState(): Promise<QuickState> {
  try {
    const [hw, enrolled, on, email] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      SecureStore.getItemAsync(K_ON),
      SecureStore.getItemAsync(K_EMAIL),
    ]);
    const available = hw && enrolled;
    return { available, enabled: available && on === "1" && !!email, email: email ?? null };
  } catch {
    return { available: false, enabled: false, email: null };
  }
}

export async function enableQuick(email: string, password: string): Promise<boolean> {
  try {
    await SecureStore.setItemAsync(K_PW, password, {
      requireAuthentication: true,
      authenticationPrompt: "تأكيد تفعيل الدخول بالبصمة",
    });
    await SecureStore.setItemAsync(K_EMAIL, email);
    await SecureStore.setItemAsync(K_ON, "1");
    return true;
  } catch {
    await disableQuick();
    return false;
  }
}

/** يقرأ كلمة المرور المحفوظة بعد طلب البصمة؛ null عند الإلغاء أو الفشل */
export async function readQuick(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(K_PW, {
      requireAuthentication: true,
      authenticationPrompt: "سجّل الدخول ببصمتك",
    });
  } catch {
    return null;
  }
}

export async function disableQuick(): Promise<void> {
  for (const k of [K_PW, K_EMAIL, K_ON]) {
    try {
      await SecureStore.deleteItemAsync(k);
    } catch {
      /* تجاهل */
    }
  }
}

export async function wasDeclined(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(K_DECLINED)) === "1";
  } catch {
    return false;
  }
}

export async function setDeclined(): Promise<void> {
  try {
    await SecureStore.setItemAsync(K_DECLINED, "1");
  } catch {
    /* تجاهل */
  }
}
