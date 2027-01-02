// إجراءات شاشة الإعداد الأولي (onboarding) بلا حالة واجهة: ربط الجهاز بالحساب، تسجيل الدخول، الموقع، القفل.
import { Alert } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { toast } from "@/store/ui/useToast";
import { useAuth } from "@/store/account/useAuth";
import { useClinic } from "@/store/clinic/useClinic";
import { useDevice } from "@/store/settings/useDevice";
import { useSettings } from "@/store/settings/useSettings";
import { useWeather } from "@/store/personal/useWeather";
import { getOwner, setOwner, wipeLocal } from "@/lib/sync/cloudSync";
import { clearLocalClinic, useOrg } from "@/lib/account/clinicOrg";
import { setCity } from "@/lib/islamic/prayer";
import { supabase } from "@/lib/sync/supabase";
import { runSync } from "@/lib/sync/syncRunner";
import { DEFAULT_CITY } from "@/lib/forecast/weather";

export const syncNow = async (userId: string) => {
  const setSync = useAuth.getState().setSync;
  setSync({ syncStatus: "syncing", syncError: null });
  try {
    await runSync(userId, true);
    setSync({ syncStatus: "ok", lastSyncAt: Date.now() });
  } catch (e: any) {
    setSync({ syncStatus: "error", syncError: e?.message ?? "تعذّرت المزامنة" });
  }
};

/** يربط الجهاز بالحساب ويسحب بياناته. يعيد false إن ألغى المستخدم (لحساب مختلف عمّا على الجهاز) */
export const claimDevice = (userId: string) =>
  new Promise<boolean>((resolve) => {
    (async () => {
      const owner = await getOwner();
      if (owner && owner !== userId) {
        Alert.alert(
          "حساب مختلف",
          "هذا الجهاز يحتوي بيانات حساب آخر. للمتابعة ستُحذف بيانات الجهاز المحلية ويُحمَّل محتوى هذا الحساب.",
          [
            { text: "إلغاء", style: "cancel", onPress: () => { supabase.auth.signOut(); resolve(false); } },
            {
              text: "متابعة",
              style: "destructive",
              onPress: async () => {
                wipeLocal();
                useOrg.getState().reset();
                await clearLocalClinic();
                await setOwner(userId);
                await syncNow(userId);
                resolve(true);
              },
            },
          ],
          { cancelable: false },
        );
        return;
      }
      await setOwner(userId);
      await syncNow(userId);
      resolve(true);
    })().catch(() => resolve(false));
  });

/** تسجيل دخول أو إنشاء حساب. يعيد معرّف المستخدم، أو null (بيانات ناقصة، أو بانتظار تأكيد البريد) */
export const authenticate = async (mode: "in" | "up", email: string, password: string, afterConfirm = ""): Promise<string | null> => {
  if (!email.trim() || password.length < 8) {
    toast("أدخل بريدًا صحيحًا وكلمة مرور من 8 أحرف على الأقل (بيانات المرضى حساسة).", "warn");
    return null;
  }
  const creds = { email: email.trim(), password };
  const res = mode === "in" ? await supabase.auth.signInWithPassword(creds) : await supabase.auth.signUp(creds);
  if (res.error) throw res.error;
  if (!res.data.session) {
    Alert.alert("تحقق من بريدك", `أرسلنا رابط تأكيد. افتحه ثم عُد وسجّل الدخول. ${afterConfirm}`.trim());
    return null;
  }
  return res.data.session.user.id;
};

/** بيانات مرضى على الجهاز تُرفع لعيادتك الشخصية ثم تُستبدل ببيانات العيادة المدعوّ إليها: نطلب تأكيدًا قبل ذلك */
export const confirmLocalData = () =>
  new Promise<boolean>((resolve) => {
    if (!useClinic.getState().patients.length) {
      resolve(true);
      return;
    }
    Alert.alert(
      "بيانات على هذا الجهاز",
      "على هذا الجهاز بيانات مرضى. عند الانضمام تُرفع إلى عيادتك الشخصية في السحابة (تبقى محفوظة)، ثم تُستبدل على الجهاز ببيانات العيادة المدعوّ إليها.",
      [
        { text: "إلغاء", style: "cancel", onPress: () => resolve(false) },
        { text: "متابعة", onPress: () => resolve(true) },
      ],
      { cancelable: false },
    );
  });

/** يحدّد موقع الجهاز ويضبط الصلاة والطقس عليه. يعيد اسم المكان، أو null عند الفشل (مع تنبيه) */
export async function locateDevice(): Promise<string | null> {
  try {
    const Location = await import("expo-location");
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      toast("فعّل إذن الموقع للتطبيق من إعدادات الهاتف، أو غيّر الموقع لاحقًا من إعدادات الصلاة.", "warn");
      return null;
    }
    const pos =
      (await Location.getLastKnownPositionAsync()) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    const { latitude: lat, longitude: lng } = pos.coords;
    let name = "موقعي";
    try {
      const g = (await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }))[0];
      name = g?.city || g?.subregion || g?.region || name;
    } catch {}
    useSettings.getState().update({ location: { name, lat, lng } });
    setCity({ name, lat, lng });
    // الطقس: مدينة الجهاز بدل المدينة الافتراضية إن لم يضف المستخدم غيرها
    const w = useWeather.getState();
    const city = { id: `gps-${lat.toFixed(2)}-${lng.toFixed(2)}`, name, lat, lng };
    if (w.cities.length === 1 && w.cities[0].id === DEFAULT_CITY.id) {
      useWeather.setState({ cities: [city], index: 0 });
      w.refresh(true);
    } else {
      w.addCity(city);
    }
    return name;
  } catch {
    toast("شغّل GPS وجرّب مجددًا، أو اضبطه لاحقًا من إعدادات الصلاة.", "warn");
    return null;
  }
}

/** القفل: نتأكد أن الهاتف فيه بصمة/رمز ونجرّب المصادقة مرة قبل التفعيل حتى لا يُقفل المستخدم خارج تطبيقه. يعيد true إن فُعّل */
export async function enableDeviceLock(): Promise<boolean> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) {
      toast("فعّل بصمة أو رمزًا أو نمطًا لقفل الهاتف من إعدادات النظام ثم أعد المحاولة.", "warn");
      return false;
    }
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: "تأكيد تفعيل القفل", cancelLabel: "إلغاء", disableDeviceFallback: false });
    if (!r.success) return false;
    useDevice.getState().set({ lockEnabled: true });
    return true;
  } catch {
    toast("جرّب لاحقًا من «الأمان» في الإعدادات.", "warn");
    return false;
  }
}
