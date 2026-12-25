import {
  MORANG_DESTINATIONS,
  type ItineraryDay,
  type OnboardingProfile,
  type TripRecord,
} from "./moru-data";
import { isRecord } from "./trip-utils";

export interface ChatMessage {
  id: string;
  role: "moru" | "user";
  text: string;
  destination?: string | null;
}

export const DEFAULT_PROFILE: OnboardingProfile = {
  name: "",
  startPoint: "Biratnagar Center",
  interests: ["Nature", "Lakes"],
  budgetNpr: 6000,
  days: 2,
  companion: "Friends",
  completed: false,
};

export const DEFAULT_FAVOURITES = ["betana-wetland", "raja-rani-lake"];

export const DEFAULT_MESSAGES: ChatMessage[] = [
  {
    id: "welcome",
    role: "moru",
    text: "Pick a spot on the Morang map or ask me where to go next!",
  },
];

const MAX_SAVED_MESSAGES = 50;

const text = (value: unknown, fallback: string) =>
  typeof value === "string" ? value : fallback;

const number = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const strings = (value: unknown, fallback: string[]) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : fallback;

export function parseProfile(value: unknown): OnboardingProfile | null {
  if (!isRecord(value)) return null;
  return {
    name: text(value.name, DEFAULT_PROFILE.name),
    startPoint: text(value.startPoint, DEFAULT_PROFILE.startPoint),
    interests: strings(value.interests, DEFAULT_PROFILE.interests),
    budgetNpr: number(value.budgetNpr, DEFAULT_PROFILE.budgetNpr),
    days: number(value.days, DEFAULT_PROFILE.days),
    companion: text(value.companion, DEFAULT_PROFILE.companion),
    completed: value.completed === true,
    signedIn: value.signedIn === true,
  };
}

export function parseFavourites(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  return MORANG_DESTINATIONS.map((d) => d.id).filter((id) =>
    value.includes(id)
  );
}

function parseDay(value: unknown, index: number): ItineraryDay[] {
  if (!isRecord(value)) return [];
  return [
    {
      day: number(value.day, index + 1),
      title: text(value.title, `Day ${index + 1}`),
      stops: strings(value.stops, []),
      estimatedNpr:
        typeof value.estimatedNpr === "number" ? value.estimatedNpr : undefined,
      note: typeof value.note === "string" ? value.note : undefined,
    },
  ];
}

function parseTrip(value: unknown): TripRecord[] {
  if (!isRecord(value) || typeof value.id !== "string") return [];
  const status = (["upcoming", "active", "completed", "draft"] as const).find(
    (item) => item === value.status
  );
  return [
    {
      id: value.id,
      title: text(value.title, "My Morang Trip"),
      destination: text(value.destination, "Morang District"),
      dates: text(value.dates, "Flexible dates"),
      travellers: number(value.travellers, 1),
      budgetNpr: number(value.budgetNpr, 0),
      status: status ?? "draft",
      progress: Math.min(100, Math.max(0, number(value.progress, 0))),
      gradient: text(value.gradient, "from-[#176B45] to-[#38A943]"),
      emoji: text(value.emoji, "🗺️"),
      days: Array.isArray(value.days) ? value.days.flatMap(parseDay) : [],
    },
  ];
}

export function parseTrips(value: unknown): TripRecord[] | null {
  return Array.isArray(value) ? value.flatMap(parseTrip) : null;
}

export function parseMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value)) return null;
  const messages = value.flatMap((item): ChatMessage[] => {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.text !== "string" ||
      (item.role !== "moru" && item.role !== "user")
    ) {
      return [];
    }
    return [
      {
        id: item.id,
        role: item.role,
        text: item.text,
        destination:
          typeof item.destination === "string" ? item.destination : null,
      },
    ];
  });
  return messages.length ? messages.slice(-MAX_SAVED_MESSAGES) : null;
}
