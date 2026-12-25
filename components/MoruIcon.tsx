"use client";

import React from "react";
import {
  Trees,
  Waves,
  Landmark,
  Building2,
  Mountain,
  Footprints,
  Utensils,
  Camera,
  User,
  Users,
  Heart,
  Map,
  FileText,
  Compass,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  // Destinations & categories
  "🌿": Trees,
  "🏞️": Waves,
  "⛰️": Mountain,
  "🏛️": Landmark,
  "🌆": Building2,
  "🥾": Footprints,
  // Interests
  "🍲": Utensils,
  "📸": Camera,
  // Companions
  "🧍": User,
  "👯": Users,
  "👨‍👩‍👧": Users,
  "💑": Heart,
  // Trips
  "🗺️": Map,
  "📝": FileText,
};

export default function MoruIcon({
  symbol,
  className = "h-5 w-5",
}: {
  symbol: string;
  className?: string;
}) {
  const Icon = ICON_MAP[symbol] || Compass;
  return <Icon className={className} />;
}
