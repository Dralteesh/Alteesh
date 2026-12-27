import { createModuleProxy } from './ModuleProxy';

// نسخة dp: react-native-haptic-feedback غير مثبّتة (نستعمل expo-haptics)؛ لا require لوحدة غير موجودة حتى لا يفشل Metro.
export const ReactNativeHapticFeedbackProxy = createModuleProxy<any>(() => {
  throw new Error('react-native-haptic-feedback is not installed');
});
