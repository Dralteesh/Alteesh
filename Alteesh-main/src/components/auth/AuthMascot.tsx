import { memo } from "react";
import { Skull, type SkullMood } from "@/components/brand/Skull";

/**
 * شخصية شاشة الدخول: جمجمة العلامة (src/components/brand/Skull).
 * الواجهة الخارجية ثابتة: <AuthMascot mood look />
 *   mood: idle | email | password | peek | busy | success | error | worried | happy
 *   look: -1..1 اتجاه نظر العينين أفقيًا (يتبع المؤشر أثناء كتابة البريد)
 */
export type MascotMood = SkullMood;

type Props = { mood: MascotMood; look?: number };

function MascotImpl({ mood, look = 0 }: Props) {
  return <Skull mood={mood} look={look} size={170} />;
}

export const AuthMascot = memo(MascotImpl);
