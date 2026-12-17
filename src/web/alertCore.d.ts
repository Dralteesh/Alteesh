export type WebAlertButton = { text?: string; style?: "default" | "cancel" | "destructive"; onPress?: () => void };
export function text(title?: string, message?: string): string;
export function createAlert(win: {
  alert?: (m: string) => void;
  confirm?: (m: string) => boolean;
}): (title?: string, message?: string, buttons?: WebAlertButton[]) => void;
