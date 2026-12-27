import { warn } from "@/lib/haptics";
import { toast } from "@/store/useToast";

/** تنبيه غير معطِّل لنقص حقل (بدل نافذة Alert) */
export const notify = (msg: string) => {
  warn();
  toast(msg, "warn");
};
