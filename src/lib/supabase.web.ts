// ويندوز: جلسة الدخول تُحفظ مشفّرة بحماية ويندوز (DPAPI) عبر جسر الأسرار، لا نصًا عاديًا في localStorage.
// خارج Electron (متصفح/تطوير) تعود إلى localStorage.
import { createClient } from "@supabase/supabase-js";

// مفتاح "publishable" معدّ للنشر مع التطبيق وتحميه سياسات RLS (نفسه في supabase.ts)
export const SUPABASE_URL = "https://sqtunbbzvimwzxljgxtp.supabase.co";
export const SUPABASE_KEY = "sb_publishable_61ZKwchvorgERMvEQI1SFw_7wmx3IRu";

type Secret = { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void>; delete(k: string): Promise<void> };
const secret = (): Secret | undefined => (globalThis as any).planner?.secret;

const storage = {
  getItem: async (k: string) => (secret() ? secret()!.get(k) : globalThis.localStorage?.getItem(k) ?? null),
  setItem: async (k: string, v: string) => {
    if (secret()) await secret()!.set(k, v);
    else globalThis.localStorage?.setItem(k, v);
  },
  removeItem: async (k: string) => {
    if (secret()) await secret()!.delete(k);
    else globalThis.localStorage?.removeItem(k);
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});
