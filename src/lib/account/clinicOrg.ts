import { setMoneyHidden } from "@/lib/common/format";
import { canSeeMoney } from "@/lib/account/permissions";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { supabase } from "@/lib/sync/supabase";
import { parseGrants, type Grants } from "@/lib/account/permissions";

export type ClinicRole = "owner" | "doctor" | "secretary" | "assistant" | "nurse";
/** grants: تخصيص المالك لهذا العضو (يتقدّم على قالب دوره؛ فارغ = قالب الدور كما هو) */
export type ClinicInfo = { id: string; name: string; role: ClinicRole; ownerId: string; grants: Grants };
export type Member = { uid: string; role: ClinicRole; name: string; email: string | null };

export const ROLE_LABEL: Record<ClinicRole, string> = {
  owner: "المالك",
  doctor: "طبيب",
  secretary: "سكرتارية",
  assistant: "مساعد",
  nurse: "ممرضة",
};

// مؤشرات فقط (لا بيانات مرضى): العيادة النشطة، والعيادة التي تخصّها بيانات العيادة المخزّنة على هذا الجهاز
const ACTIVE_KEY = "dp.cloud.clinic.active";
const LOCAL_KEY = "dp.cloud.clinic.local";
const STALE_MS = 60_000;

type OrgState = {
  clinics: ClinicInfo[];
  activeId: string | null;
  loadedAt: number;
  load: (userId: string, force?: boolean) => Promise<void>;
  setActive: (id: string) => Promise<void>;
  active: () => ClinicInfo | null;
  reset: () => void;
};

export const useOrg = create<OrgState>((set, get) => ({
  clinics: [],
  activeId: null,
  loadedAt: 0,
  active: () => get().clinics.find((c) => c.id === get().activeId) ?? null,
  reset: () => set({ clinics: [], activeId: null, loadedAt: 0 }),
  setActive: async (id) => {
    await AsyncStorage.setItem(ACTIVE_KEY, id);
    set({ activeId: id });
  },
  load: async (userId, force = false) => {
    if (!force && get().loadedAt && Date.now() - get().loadedAt < STALE_MS) return;
    const q = () => supabase.from("clinic_members").select("clinic_id, role, clinics(id, name, owner_id)").eq("user_id", userId);
    let { data, error } = await q();
    if (error) throw error;
    // حساب بلا أي عيادة (لم يعمل مشغّل التسجيل): ننشئ عيادته الشخصية
    if (!data?.length) {
      const r = await supabase.rpc("create_clinic", { clinic_name: "العيادة" });
      if (r.error) throw r.error;
      ({ data, error } = await q());
      if (error) throw error;
    }
    // تخصيصات صلاحياتي (0022). فشل القراءة (ترحيل غير مطبَّق بعد) = بلا تخصيص: قوالب الأدوار كما كانت
    const mine = await supabase.from("clinic_member_grants").select("clinic_id, grants").eq("user_id", userId);
    const grantsOf = new Map<string, Grants>(mine.error ? [] : ((mine.data ?? []) as { clinic_id: string; grants: unknown }[]).map((g) => [g.clinic_id, parseGrants(g.grants)]));
    const clinics: ClinicInfo[] = (data ?? [])
      .map((m: any) => {
        const c = Array.isArray(m.clinics) ? m.clinics[0] : m.clinics;
        return c
          ? { id: m.clinic_id as string, name: (c.name as string) || "العيادة", role: m.role as ClinicRole, ownerId: c.owner_id as string, grants: grantsOf.get(m.clinic_id as string) ?? {} }
          : null;
      })
      .filter(Boolean) as ClinicInfo[];
    const stored = await AsyncStorage.getItem(ACTIVE_KEY);
    const activeId =
      clinics.find((c) => c.id === stored)?.id ?? clinics.find((c) => c.ownerId === userId && c.role === "owner")?.id ?? clinics[0]?.id ?? null;
    set({ clinics, activeId, loadedAt: Date.now() });
    if (activeId && activeId !== stored) await AsyncStorage.setItem(ACTIVE_KEY, activeId);
  },
}));

// يُسجَّل قبل أي شاشة، فيكون الإخفاء جاهزًا عند إعادة رسمها
useOrg.subscribe((s) => setMoneyHidden(!canSeeMoney(s.clinics.find((c) => c.id === s.activeId) ?? null)));

export const getLocalClinic = () => AsyncStorage.getItem(LOCAL_KEY);
export const clearLocalClinic = () => AsyncStorage.removeItem(LOCAL_KEY);
export const setLocalClinic = (id: string) => AsyncStorage.setItem(LOCAL_KEY, id);

// ── دوال الخادم (RPC) ──
type MemberRow = { member_uid: string; member_role: Member["role"]; display_name?: string | null; email?: string | null };
type AuditDbRow = { at: AuditRow["at"]; who: AuditRow["who"]; table_name: string; action: AuditRow["action"]; label: AuditRow["label"] };

export async function listMembers(clinicId: string): Promise<Member[]> {
  const { data, error } = await supabase.rpc("clinic_member_list", { cid: clinicId });
  if (error) throw error;
  return ((data as MemberRow[] | null) ?? []).map((m) => ({ uid: m.member_uid, role: m.member_role, name: m.display_name || "", email: m.email ?? null }));
}

/** grants: تخصيص مسبق يُنسخ للعضو عند انضمامه (يُرسل فقط إن وُجد، فتبقى الدعوة العادية تعمل قبل تطبيق 0022) */
export async function createInvite(clinicId: string, role: Exclude<ClinicRole, "owner">, days = 7, grants: Grants = {}): Promise<string> {
  const args: Record<string, unknown> = { cid: clinicId, member_role: role, valid_days: days };
  if (Object.keys(grants).length) args.member_grants = grants;
  const { data, error } = await supabase.rpc("create_invite", args);
  if (error) throw error;
  return data as string;
}

/** تخصيصات كل أعضاء العيادة (للمالك فقط؛ غيره يرى صفّه وحده) */
export async function listMemberGrants(clinicId: string): Promise<Record<string, Grants>> {
  const { data, error } = await supabase.from("clinic_member_grants").select("user_id, grants").eq("clinic_id", clinicId);
  if (error) throw error;
  return Object.fromEntries(((data ?? []) as { user_id: string; grants: unknown }[]).map((g) => [g.user_id, parseGrants(g.grants)]));
}

/** يحفظ تخصيص عضو (المالك فقط). كائن فارغ = العودة لقالب الدور */
export async function setMemberGrants(clinicId: string, userId: string, grants: Grants): Promise<void> {
  const { error } = await supabase.rpc("set_member_grants", { cid: clinicId, target: userId, member_grants: grants });
  if (error) throw error;
}

export async function joinClinic(code: string): Promise<string> {
  const { data, error } = await supabase.rpc("join_clinic", { invite_code: code.trim() });
  if (error) throw error;
  return data as string;
}

export async function removeMember(clinicId: string, userId: string): Promise<void> {
  const { error } = await supabase.rpc("remove_member", { cid: clinicId, target: userId });
  if (error) throw error;
}

// ── حذف الحساب (0024، B16) ──

/** يطلب الحذف: ينقل عياداتي لطبيب مختار (إن وُجد) وإلا تُؤرشف. يعيد تاريخ الحذف النهائي */
export async function requestAccountDeletion(transferTo: string | null): Promise<string> {
  const { data, error } = await supabase.rpc("request_account_deletion", { transfer_to: transferTo });
  if (error) throw error;
  return String(data);
}

/** التراجع خلال المهلة. ما نُقل لطبيب آخر لا يعود */
export async function cancelAccountDeletion(): Promise<void> {
  const { error } = await supabase.rpc("cancel_account_deletion");
  if (error) throw error;
}

/** موعد الحذف النهائي إن كان الحساب مجدولًا للحذف، وإلا null */
export async function accountDeletionDue(): Promise<string | null> {
  const { data, error } = await supabase.rpc("account_deletion_due");
  if (error) throw error;
  return (data as string | null) ?? null;
}

/** رسالة عربية لأخطاء الدوال */
export function orgError(e: any): string {
  const m = String(e?.message ?? e ?? "");
  if (/invalid or expired invite/i.test(m)) return "رمز الدعوة غير صحيح أو منتهٍ أو مستعمل.";
  if (/owner only/i.test(m)) return "هذه العملية للمالك فقط.";
  if (/cannot remove the owner/i.test(m)) return "لا يمكن إزالة مالك العيادة.";
  if (/not a member/i.test(m)) return "لم تعد عضوًا في هذه العيادة.";
  if (/cannot edit the owner/i.test(m)) return "صلاحيات المالك لا تُعدَّل.";
  if (/bad grants/i.test(m)) return "تخصيص الصلاحيات غير صالح.";
  if (/transfer target must be a doctor/i.test(m)) return "الطبيب المختار ليس عضوًا بدور طبيب في عيادتك.";
  if (/not signed in/i.test(m)) return "انتهت جلستك. سجّل الدخول ثم أعد المحاولة.";
  if (/request_account_deletion|cancel_account_deletion|account_deletion_due/i.test(m)) return "حذف الحساب يحتاج تشغيل الترحيل 0024 في Supabase أولًا.";
  if (/set_member_grants|clinic_member_grants|schema cache/i.test(m)) return "ميزة تخصيص الصلاحيات تحتاج تشغيل الترحيل 0022 في Supabase أولًا.";
  return m || "حدث خطأ غير متوقع";
}

// ── سجل النشاط وإعادة التسمية (للمالك) ──
export type AuditRow = { at: string; who: string; table: string; action: "create" | "update" | "delete"; label: string | null };

const TABLE_LABEL: Record<string, string> = {
  clinic_patients: "مريض", clinic_appointments: "موعد", clinic_sessions: "جلسة", clinic_payments: "دفعة", clinic_drugs: "دواء",
  clinic_prescriptions: "وصفة", clinic_inventory: "مخزون", clinic_stock_moves: "حركة مخزون", clinic_treatment_plans: "خطة علاج",
  clinic_expenses: "مصروف", clinic_price_list: "سعر", clinic_packages: "حزمة", clinic_waitlist: "انتظار", clinic_sterilization: "تعقيم", clinic_settings: "إعدادات العيادة", clinic_members: "عضو", clinic_invites: "دعوة", clinic_member_grants: "صلاحيات عضو",
  clinic_ortho_cases: "ملف تقويم", clinic_consents: "موافقة", clinic_install_plans: "أقساط", clinic_lab_orders: "طلب مخبر",
  clinic_perio_charts: "مخطط لثة", clinic_dental_exams: "فحص", clinic_invoices: "فاتورة",
};
export const tableLabel = (t: string) => TABLE_LABEL[t] ?? t;
export const ACTION_LABEL = { create: "أضاف", update: "عدّل", delete: "حذف" } as const;

export async function listAudit(clinicId: string, limit = 50): Promise<AuditRow[]> {
  const { data, error } = await supabase.rpc("clinic_audit_list", { cid: clinicId, lim: limit });
  if (error) throw error;
  return ((data as AuditDbRow[] | null) ?? []).map((r) => ({ at: r.at, who: r.who, table: r.table_name, action: r.action, label: r.label }));
}

export async function renameClinic(clinicId: string, name: string): Promise<void> {
  const n = name.trim();
  if (!n) throw new Error("اكتب اسمًا للعيادة");
  const { data, error } = await supabase.from("clinics").update({ name: n }).eq("id", clinicId).select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("owner only");
}
