export type NavSection = "home" | "explore" | "plan" | "guide" | "trips";

export type DestinationCategory = "All" | "Nature" | "Lake" | "Heritage" | "Town" | "Adventure";

export interface Destination {
  id: string;
  name: string;
  location: string;
  category: Exclude<DestinationCategory, "All">;
  description: string;
  highlights: string[];
  bestTime: string;
  estimatedCostNpr: number;
  durationHours: number;
  coordinates: { x: number; y: number }; // relative % on interactive Morang map
  lat: number;
  lng: number;
  gradient: string;
  emoji: string;
  rating: number;
}

export const MORANG_DESTINATIONS: Destination[] = [
  {
    id: "betana-wetland",
    name: "Betana Wetland",
    location: "Belbari, Morang",
    category: "Nature",
    description:
      "Peaceful wetland forest with boardwalk trails, boating, rare birds, and picnic spots.",
    highlights: ["Boating", "Bird watching", "Forest walk", "Mini zoo"],
    bestTime: "Oct – Mar",
    estimatedCostNpr: 1200,
    durationHours: 3,
    coordinates: { x: 58, y: 46 },
    lat: 26.6634,
    lng: 87.4342,
    gradient: "from-[#176B45] via-[#2D8F52] to-[#68C26D]",
    emoji: "🌿",
    rating: 4.8,
  },
  {
    id: "raja-rani-lake",
    name: "Raja Rani Lake",
    location: "Letang, Morang",
    category: "Lake",
    description:
      "Hidden twin lakes surrounded by green hills, known for orchids and quiet sunrise views.",
    highlights: ["Twin lakes", "Orchid trail", "Hillside views", "Local food"],
    bestTime: "Nov – Apr",
    estimatedCostNpr: 1800,
    durationHours: 4,
    coordinates: { x: 74, y: 26 },
    lat: 26.7523,
    lng: 87.4791,
    gradient: "from-[#145B5E] via-[#1E8170] to-[#56B89A]",
    emoji: "🏞️",
    rating: 4.9,
  },
  {
    id: "letang",
    name: "Letang",
    location: "Northern Morang",
    category: "Town",
    description:
      "Gateway town to the Morang hills with lively markets, orange orchards, and riverbanks.",
    highlights: ["Hill gateway", "Local markets", "Orange farms", "Culture"],
    bestTime: "Sep – Mar",
    estimatedCostNpr: 1500,
    durationHours: 3,
    coordinates: { x: 64, y: 22 },
    lat: 26.7318,
    lng: 87.4547,
    gradient: "from-[#2D7A3E] via-[#48A94E] to-[#87D17D]",
    emoji: "⛰️",
    rating: 4.6,
  },
  {
    id: "dhanpalgarh",
    name: "Dhanpalgarh",
    location: "Dhanpalthan, Morang",
    category: "Heritage",
    description:
      "Historic site associated with ancient royal ruins, ponds, and peaceful rural scenery.",
    highlights: ["Historic ruins", "Sacred ponds", "Village walk", "Photography"],
    bestTime: "Oct – Feb",
    estimatedCostNpr: 900,
    durationHours: 2.5,
    coordinates: { x: 46, y: 74 },
    lat: 26.4712,
    lng: 87.3679,
    gradient: "from-[#6D5A2C] via-[#9C803F] to-[#D2B66A]",
    emoji: "🏛️",
    rating: 4.5,
  },
  {
    id: "biratnagar-center",
    name: "Biratnagar Center",
    location: "Biratnagar, Morang",
    category: "Town",
    description:
      "Vibrant city hub with street food, Rani border access, Kali Mandir, and local heritage.",
    highlights: ["Kali Mandir", "Street food", "Shopping", "Clock Tower"],
    bestTime: "Oct – Mar",
    estimatedCostNpr: 1100,
    durationHours: 3,
    coordinates: { x: 30, y: 80 },
    lat: 26.4525,
    lng: 87.2718,
    gradient: "from-[#176B45] via-[#38A943] to-[#74CF77]",
    emoji: "🌆",
    rating: 4.4,
  },
  {
    id: "jamunkhadi-ridge",
    name: "Chisang River Trail",
    location: "Letang – Kerabari",
    category: "Adventure",
    description:
      "Scenic riverside biking and light trekking route across peaceful foothills and forests.",
    highlights: ["River crossing", "Day hike", "Picnic spots", "Wildlife"],
    bestTime: "Nov – Mar",
    estimatedCostNpr: 1600,
    durationHours: 4.5,
    coordinates: { x: 40, y: 30 },
    lat: 26.7401,
    lng: 87.3212,
    gradient: "from-[#1B5E3F] via-[#2F8B57] to-[#68C481]",
    emoji: "🥾",
    rating: 4.7,
  },
];

export type TripStatus = "upcoming" | "active" | "completed" | "draft";

export interface ItineraryDay {
  day: number;
  title: string;
  stops: string[];
  estimatedNpr?: number;
  note?: string;
}

export interface TripRecord {
  id: string;
  title: string;
  destination: string;
  dates: string;
  travellers: number;
  budgetNpr: number;
  status: TripStatus;
  progress: number;
  gradient: string;
  emoji: string;
  days: ItineraryDay[];
}

export const INITIAL_TRIPS: TripRecord[] = [
  {
    id: "trip-morang-weekend",
    title: "Wetland & Twin Lakes",
    destination: "Betana Wetland → Raja Rani Lake",
    dates: "Jan 12 – Jan 13, 2027",
    travellers: 2,
    budgetNpr: 6500,
    status: "upcoming",
    progress: 35,
    gradient: "from-[#176B45] to-[#38A943]",
    emoji: "🌿",
    days: [
      {
        day: 1,
        title: "Betana Wetland Escape",
        stops: ["Biratnagar Center", "Betana Wetland", "Belbari Bazaar"],
        estimatedNpr: 3000,
        note: "Start early for calm water boating and bird spotting.",
      },
      {
        day: 2,
        title: "Hills & Raja Rani Lake",
        stops: ["Letang", "Raja Rani Lake", "Chisang River Trail"],
        estimatedNpr: 3500,
        note: "Bring a light jacket for the morning breeze near the lakes.",
      },
    ],
  },
  {
    id: "trip-heritage-day",
    title: "Morang Heritage Loop",
    destination: "Dhanpalgarh",
    dates: "Dec 28, 2026",
    travellers: 4,
    budgetNpr: 4200,
    status: "draft",
    progress: 20,
    gradient: "from-[#8F7033] to-[#C9A858]",
    emoji: "🏛️",
    days: [
      {
        day: 1,
        title: "Royal Ruins & Local Food",
        stops: ["Biratnagar Center", "Dhanpalgarh"],
        estimatedNpr: 4200,
        note: "Ideal for a relaxed family picnic and golden-hour photos.",
      },
    ],
  },
  {
    id: "trip-completed-letang",
    title: "Letang Sunrise Ride",
    destination: "Letang",
    dates: "Nov 18, 2026",
    travellers: 3,
    budgetNpr: 4800,
    status: "completed",
    progress: 100,
    gradient: "from-[#1E755B] to-[#49B58A]",
    emoji: "⛰️",
    days: [
      {
        day: 1,
        title: "Orange Orchards & Foothills",
        stops: ["Letang", "Raja Rani Lake"],
        estimatedNpr: 4800,
        note: "Visited during orange harvest season with clear views.",
      },
    ],
  },
];

export interface OnboardingProfile {
  name: string;
  startPoint: string;
  interests: string[];
  budgetNpr: number;
  days: number;
  companion: string;
  completed: boolean;
  signedIn?: boolean;
}

export const INTEREST_OPTIONS = [
  { id: "Nature", label: "Nature", emoji: "🌿" },
  { id: "Lakes", label: "Lakes", emoji: "🏞️" },
  { id: "Heritage", label: "Heritage", emoji: "🏛️" },
  { id: "Food", label: "Local Food", emoji: "🍲" },
  { id: "Adventure", label: "Adventure", emoji: "🥾" },
  { id: "Photography", label: "Photos", emoji: "📸" },
];

export const COMPANION_OPTIONS = [
  { id: "Solo", label: "Solo", emoji: "🧍" },
  { id: "Friends", label: "Friends", emoji: "👯" },
  { id: "Family", label: "Family", emoji: "👨‍👩‍👧" },
  { id: "Partner", label: "Partner", emoji: "💑" },
];
