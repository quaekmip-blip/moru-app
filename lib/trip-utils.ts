import type { ItineraryDay } from "./moru-data";

export interface TripPlan {
  title?: string;
  summary?: string;
  days: ItineraryDay[];
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toNumber(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Returns null unless every day has a stops array and a numeric estimatedNpr. */
export function parseTripPlan(value: unknown): TripPlan | null {
  if (!isRecord(value) || !Array.isArray(value.days) || !value.days.length) {
    return null;
  }

  const days: ItineraryDay[] = [];
  for (const [index, day] of value.days.entries()) {
    if (!isRecord(day) || !Array.isArray(day.stops)) return null;
    const estimatedNpr = toNumber(day.estimatedNpr);
    if (estimatedNpr === null || estimatedNpr < 0) return null;

    days.push({
      day: toNumber(day.day) ?? index + 1,
      title: typeof day.title === "string" ? day.title : `Day ${index + 1}`,
      stops: day.stops.filter((stop) => typeof stop === "string"),
      estimatedNpr,
      note: typeof day.note === "string" ? day.note : undefined,
    });
  }

  return {
    ...value,
    title: typeof value.title === "string" ? value.title : undefined,
    summary: typeof value.summary === "string" ? value.summary : undefined,
    days,
  };
}

export function clampNumber(text: string, min: number, max: number): number {
  const parsed = toNumber(text);
  if (parsed === null) return min;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

/** Matches the sample trips, e.g. "Jan 12 – Jan 13, 2027". */
export function formatTripDates(startDate: string, days: number): string {
  const first = new Date(`${startDate}T00:00:00Z`);
  if (Number.isNaN(first.getTime())) return "Flexible dates";

  const last = new Date(first);
  last.setUTCDate(last.getUTCDate() + days - 1);

  const monthDay = (date: Date) =>
    date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  const firstYear = first.getUTCFullYear();
  const lastYear = last.getUTCFullYear();

  if (days <= 1) return `${monthDay(first)}, ${firstYear}`;
  if (firstYear === lastYear) {
    return `${monthDay(first)} – ${monthDay(last)}, ${lastYear}`;
  }
  return `${monthDay(first)}, ${firstYear} – ${monthDay(last)}, ${lastYear}`;
}

/** Spreads the chosen stops and the budget evenly over the selected days. */
export function buildDraftDays({
  stops,
  days,
  budgetNpr,
  startPoint,
  note,
}: {
  stops: string[];
  days: number;
  budgetNpr: number;
  startPoint: string;
  note: string;
}): ItineraryDay[] {
  const perDay = Math.floor(budgetNpr / days);

  return Array.from({ length: days }, (_, index) => {
    const dayStops = stops.slice(
      Math.ceil((index * stops.length) / days),
      Math.ceil(((index + 1) * stops.length) / days)
    );

    return {
      day: index + 1,
      title:
        index === 0 && startPoint.trim()
          ? `Start from ${startPoint.trim()}`
          : dayStops.join(" & ") || "Open day",
      stops: dayStops,
      estimatedNpr: index === 0 ? budgetNpr - perDay * (days - 1) : perDay,
      note: dayStops.length ? note : "No stops added yet.",
    };
  });
}
