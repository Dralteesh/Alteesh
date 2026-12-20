import type { AlarmChallenge, AlarmChallengeData } from "@/types";
import { STEPS_DEFAULT } from "@/lib/alarmChallenge";
import { CameraKind } from "./challenges/CameraKind";
import { HoldChallenge } from "./challenges/HoldChallenge";
import { LocationChallenge } from "./challenges/LocationChallenge";
import { MathChallenge } from "./challenges/MathChallenge";
import { MemoryChallenge } from "./challenges/MemoryChallenge";
import { PhraseChallenge } from "./challenges/PhraseChallenge";
import { ShakeChallenge } from "./challenges/ShakeChallenge";
import { StepsChallenge } from "./challenges/StepsChallenge";

type Props = { kind: Exclude<AlarmChallenge, "none">; onSolved: () => void; data?: AlarmChallengeData };

export function ChallengeView({ kind, onSolved, data }: Props) {
  if (kind === "math") return <MathChallenge onSolved={onSolved} />;
  if (kind === "hold") return <HoldChallenge onSolved={onSolved} />;
  if (kind === "memory") return <MemoryChallenge onSolved={onSolved} />;
  if (kind === "shake") return <ShakeChallenge onSolved={onSolved} />;
  if (kind === "steps") return <StepsChallenge target={data?.steps ?? STEPS_DEFAULT} onSolved={onSolved} />;
  if (kind === "location") return <LocationChallenge data={data} onSolved={onSolved} />;
  if (kind === "qr" || kind === "photo") return <CameraKind kind={kind} data={data} onSolved={onSolved} />;
  return <PhraseChallenge onSolved={onSolved} />;
}
