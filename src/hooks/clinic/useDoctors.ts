import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { listMembers, useOrg, type Member } from "@/lib/account/clinicOrg";
import { doctorOptions, type DoctorOpt } from "@/lib/patients/doctors";

type S = { clinicId: string | null; members: Member[]; loading: boolean; load: (cid: string) => Promise<void> };

// ذاكرة مؤقتة في الجلسة فقط (أسماء الأعضاء ليست بيانات مرضى). فشل الجلب = قائمة فارغة دون إعادة محاولة متكررة.
const useStore = create<S>((set, get) => ({
  clinicId: null,
  members: [],
  loading: false,
  load: async (cid) => {
    if (get().loading) return;
    set({ loading: true });
    try {
      set({ clinicId: cid, members: await listMembers(cid), loading: false });
    } catch {
      set({ clinicId: cid, members: [], loading: false });
    }
  },
}));

/** الأطباء الذين يصلحون مسؤولين عن المرضى في العيادة النشطة (فارغة بلا حساب سحابي) */
export function useDoctors(): DoctorOpt[] {
  const activeId = useOrg((s) => s.activeId);
  const cached = useStore((s) => s.clinicId);
  const members = useStore((s) => s.members);
  useEffect(() => {
    if (activeId && cached !== activeId) void useStore.getState().load(activeId);
  }, [activeId, cached]);
  return useMemo(() => (activeId && cached === activeId ? doctorOptions(members) : []), [activeId, cached, members]);
}
