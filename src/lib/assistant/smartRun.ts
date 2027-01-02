import { Vibration } from "react-native";
import type { SmartAction } from "@/lib/assistant/smart";
import { usePlanner } from "@/store/personal/usePlanner";

type Router = { push: (to: never) => void };

/** ينفّذ إجراء اقتراح: فتح شاشة أو إنجاز مهمة */
export function runSmartAction(router: Router, action: SmartAction) {
  if (action.kind === "route") {
    router.push((action.params ? { pathname: action.path, params: action.params } : action.path) as never);
    return;
  }
  Vibration.vibrate(15);
  if (action.kind === "completeTask") {
    const t = usePlanner.getState().tasks.find((x) => x.id === action.taskId);
    if (t && !t.done) usePlanner.getState().toggleTask(t.id);
  }
}
