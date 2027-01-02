import { create } from "zustand";
import { useOrg } from "@/lib/account/clinicOrg";
import { supabase } from "@/lib/sync/supabase";
import { expiryISO, firstName, linkUrl, type ApptLink } from "@/lib/messaging/patientLink";
import type { Appointment, Patient } from "@/types";

/** روابط المرضى: تحتاج إنترنت وحسابًا (لا تُخزَّن على الجهاز ولا تدخل المزامنة ولا النسخ الاحتياطي) */
type State = {
  links: Record<string, ApptLink>;
  load: () => Promise<void>;
  /** ينشئ الرابط (أو يعيد تفعيله) ويُرجع العنوان الكامل، أو null عند الفشل */
  create: (a: Appointment, p: Patient, clinicName: string, clinicPhone: string) => Promise<string | null>;
};

export const useApptLinks = create<State>((set) => ({
  links: {},
  load: async () => {
    const cid = useOrg.getState().activeId;
    if (!cid) return;
    try {
      const { data, error } = await supabase
        .from("clinic_appt_links")
        .select("appt_id, token, revoked, expires_at, response, response_pref, response_note, responded_at")
        .eq("clinic_id", cid);
      if (error || !data) return;
      const map: Record<string, ApptLink> = {};
      for (const r of data as ApptLink[]) map[r.appt_id] = r;
      set({ links: map });
    } catch {
      /* بلا إنترنت: تبقى الحالة كما هي */
    }
  },
  create: async (a, p, clinicName, clinicPhone) => {
    const cid = useOrg.getState().activeId;
    if (!cid) return null;
    try {
      const { data, error } = await supabase.rpc("create_appt_link", {
        cid,
        appt: a.id,
        p_clinic: clinicName,
        p_name: firstName(p.name),
        p_date: a.date,
        p_time: a.startTime,
        p_phone: clinicPhone,
        p_expires: expiryISO(a.date),
      });
      if (error || typeof data !== "string") return null;
      return linkUrl(data);
    } catch {
      return null;
    }
  },
}));
