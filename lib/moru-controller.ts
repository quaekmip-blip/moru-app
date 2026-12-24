export type MoruClipName =
  | "Idle"
  | "Hi_Wave"
  | "Sleep"
  | "Writing"
  | "Walk"
  | "Jump";

export type MoruAppEvent =
  | "app_open"
  | "name_entered"
  | "interest_selected"
  | "budget_entered"
  | "ai_thinking"
  | "destination_selected"
  | "plan_success"
  | "trip_complete"
  | "sleep"
  | "idle";

export interface MoruAnimationSpec {
  clip: MoruClipName;
  loop: boolean;
  label: string;
}

export const MORU_CLIPS: Record<MoruClipName, { loop: boolean; durationSec: number; description: string }> = {
  Idle: {
    loop: true,
    durationSec: 6.0,
    description: "Breathing, looking around, blinking and tail movement.",
  },
  Hi_Wave: {
    loop: false,
    durationSec: 2.4,
    description: "Waves hello with the right hand, then returns to Idle.",
  },
  Sleep: {
    loop: true,
    durationSec: 4.0,
    description: "Sits, closes eyes, lowers head and breathes.",
  },
  Writing: {
    loop: true,
    durationSec: 6.0,
    description: "Sits and writes in a book.",
  },
  Walk: {
    loop: true,
    durationSec: 1.0,
    description: "Walking in place.",
  },
  Jump: {
    loop: false,
    durationSec: 1.6,
    description: "Crouches, jumps and lands, then returns to Idle.",
  },
};

export function resolveAnimationForEvent(event: MoruAppEvent): MoruAnimationSpec {
  switch (event) {
    case "app_open":
      return { clip: "Hi_Wave", loop: false, label: "Waving hello!" };
    case "name_entered":
      return { clip: "Hi_Wave", loop: false, label: "Nice to meet you!" };
    case "interest_selected":
      return { clip: "Jump", loop: false, label: "Ooh, fun choice!" };
    case "budget_entered":
      return { clip: "Writing", loop: true, label: "Noting your budget..." };
    case "ai_thinking":
      // There is no dedicated thinking clip in Tilly_rigged.glb, so use Idle.
      return { clip: "Idle", loop: true, label: "Thinking..." };
    case "destination_selected":
      return { clip: "Walk", loop: true, label: "Let's explore there!" };
    case "plan_success":
      return { clip: "Jump", loop: false, label: "Your plan is ready!" };
    case "trip_complete":
      return { clip: "Jump", loop: false, label: "Journey complete!" };
    case "sleep":
      return { clip: "Sleep", loop: true, label: "Resting quietly..." };
    case "idle":
    default:
      return { clip: "Idle", loop: true, label: "Ready to explore!" };
  }
}

export function isValidMoruClip(name: string): name is MoruClipName {
  return name in MORU_CLIPS;
}
