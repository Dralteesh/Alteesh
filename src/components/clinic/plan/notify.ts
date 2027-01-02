import { warn } from "@/lib/platform/haptics";
import { toast } from "@/store/ui/useToast";

/** تنبيه غير معطِّل لنقص حقل (بدل نافذة Alert) */
export const notify = (msg: string) => {
  warn();
  toast(msg, "warn");
};
