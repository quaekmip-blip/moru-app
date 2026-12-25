"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Home,
  Compass,
  CalendarPlus,
  Bot,
  Briefcase,
  Heart,
  Search,
  MapPin,
  Users,
  Wallet,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Send,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  UserCircle2,
  X,
  AlertCircle,
  Clock,
  Star,
} from "lucide-react";
import MagneticButton from "@/components/MagneticButton";
import MoruIcon from "@/components/MoruIcon";
import type { MoruPosition } from "@/components/MoruCompanion";
import {
  COMPANION_OPTIONS,
  INITIAL_TRIPS,
  INTEREST_OPTIONS,
  MORANG_DESTINATIONS,
  type Destination,
  type DestinationCategory,
  type NavSection,
  type TripRecord,
  type TripStatus,
} from "@/lib/moru-data";
import {
  resolveAnimationForEvent,
  type MoruAppEvent,
  type MoruClipName,
} from "@/lib/moru-controller";
import {
  DEFAULT_FAVOURITES,
  DEFAULT_MESSAGES,
  DEFAULT_PROFILE,
  parseFavourites,
  parseMessages,
  parseProfile,
  parseTrips,
} from "@/lib/saved-data";
import {
  buildDraftDays,
  clampNumber,
  formatTripDates,
  parseTripPlan,
} from "@/lib/trip-utils";
import { usePersistentState } from "@/lib/use-persistent-state";
import Modal from "@/components/Modal";

const MoruCompanion = dynamic(() => import("@/components/MoruCompanion"), {
  ssr: false,
});

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "explore", label: "Explore", icon: Compass },
  { id: "plan", label: "Plan", icon: CalendarPlus },
  { id: "guide", label: "Guide", icon: Bot },
  { id: "trips", label: "Trips", icon: Briefcase },
];

const CATEGORIES: DestinationCategory[] = [
  "All",
  "Nature",
  "Lake",
  "Heritage",
  "Town",
  "Adventure",
];

function getSafeMoruPosition(
  section: NavSection,
  onboardingOpen: boolean,
  isMobile: boolean
): MoruPosition {
  if (isMobile) {
    switch (section) {
      case "home":
        return onboardingOpen
          ? { xPct: 76, bottomPct: 12 }
          : { xPct: 50, bottomPct: 11 };
      case "explore":
        return { xPct: 80, bottomPct: 11 };
      case "plan":
        return { xPct: 80, bottomPct: 11 };
      case "guide":
        return { xPct: 80, bottomPct: 11 };
      case "trips":
      default:
        return { xPct: 80, bottomPct: 11 };
    }
  }

  switch (section) {
    case "home":
      return onboardingOpen
        ? { xPct: 80, bottomPct: 12 }
        : { xPct: 76, bottomPct: 10 };
    case "explore":
      return { xPct: 88, bottomPct: 5 };
    case "plan":
      return { xPct: 86, bottomPct: 8 };
    case "guide":
      return { xPct: 88, bottomPct: 6 };
    case "trips":
    default:
      return { xPct: 87, bottomPct: 5 };
  }
}

export default function MoruApp() {
  const [section, setSection] = useState<NavSection>("home");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Floating 3D Moru companion state
  const [moruClip, setMoruClip] = useState<MoruClipName>("Hi_Wave");
  const [moruSpeech, setMoruSpeech] = useState("Ready to explore Morang?");

  const triggerMoru = (event: MoruAppEvent, speech?: string) => {
    const spec = resolveAnimationForEvent(event);
    setMoruClip(spec.clip);
    if (speech) setMoruSpeech(speech);
  };

  useEffect(() => {
    const update = () => setIsMobile(window.innerWidth < 768);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  // Auth modal
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authInput, setAuthInput] = useState("");

  // 6-step conversational onboarding
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [profile, setProfile] = usePersistentState(
    "moru.profile",
    DEFAULT_PROFILE,
    parseProfile
  );
  const signedInUser = profile.signedIn ? profile.name || "Explorer" : null;

  // Explore
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] =
    useState<DestinationCategory>("All");
  const [favourites, setFavourites] = usePersistentState(
    "moru.favourites",
    DEFAULT_FAVOURITES,
    parseFavourites
  );
  const [previewDest, setPreviewDest] = useState<Destination | null>(null);

  // Plan (null means "not edited, follow the saved profile")
  const [planStartInput, setPlanStart] = useState<string | null>(null);
  const [planSelectedIds, setPlanSelectedIds] = useState<string[]>([
    "betana-wetland",
    "raja-rani-lake",
  ]);
  const [planDate, setPlanDate] = useState("2027-01-12");
  const [travellersText, setTravellersText] = useState("2");
  const [budgetInput, setBudgetInput] = useState<string | null>(null);
  const [daysInput, setDaysInput] = useState<string | null>(null);
  const [planStyle, setPlanStyle] = useState("Balanced");
  const planStart = planStartInput ?? profile.startPoint;
  const planInterests = profile.interests;
  const budgetText =
    budgetInput ?? String(profile.completed ? profile.budgetNpr : 6500);
  const daysText = daysInput ?? String(profile.days);
  const planTravellers = clampNumber(travellersText, 1, 20);
  const planBudget = clampNumber(budgetText, 500, Number.MAX_SAFE_INTEGER);
  const planDays = clampNumber(daysText, 1, 7);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planStep, setPlanStep] = useState(0);

  // Guide AI & Map
  const [guideStatus, setGuideStatus] = useState<{
    guideConfigured: boolean | null;
    planConfigured: boolean | null;
  }>({ guideConfigured: null, planConfigured: null });
  const [selectedMapDest, setSelectedMapDest] = useState<Destination>(
    MORANG_DESTINATIONS[0]
  );
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = usePersistentState(
    "moru.chat",
    DEFAULT_MESSAGES,
    parseMessages
  );
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const list = chatScrollRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, chatLoading, section]);

  // Trips
  const [trips, setTrips] = usePersistentState(
    "moru.trips",
    INITIAL_TRIPS,
    parseTrips
  );
  const [tripFilter, setTripFilter] = useState<"all" | TripStatus>("all");
  const [expandedTripId, setExpandedTripId] = useState<string | null>(
    INITIAL_TRIPS[0].id
  );

  // Check backend AI API status (never exposes secrets)
  useEffect(() => {
    Promise.all([
      fetch("/api/moru-guide")
        .then((r) => r.json())
        .catch(() => ({ configured: false })),
      fetch("/api/trip-plan")
        .then((r) => r.json())
        .catch(() => ({ configured: false })),
    ]).then(([g, p]) => {
      setGuideStatus({
        guideConfigured: Boolean(g?.configured),
        planConfigured: Boolean(p?.configured),
      });
    });
  }, []);

  const navigateTo = (next: NavSection) => {
    setSection(next);
    setMoruClip("Idle");
    if (next === "home") {
      setMoruSpeech(profile.name ? `Hey ${profile.name}!` : "Ready to explore Morang?");
    } else if (next === "explore") {
      setMoruSpeech("Where shall we go?");
    } else if (next === "plan") {
      setMoruSpeech("Let's build your trip!");
    } else if (next === "guide") {
      setMoruSpeech("Tap a place on the map!");
    } else if (next === "trips") {
      setMoruSpeech("Your saved adventures!");
    }
  };

  const filteredDestinations = useMemo(() => {
    return MORANG_DESTINATIONS.filter((d) => {
      const matchCat = categoryFilter === "All" || d.category === categoryFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.location.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [categoryFilter, searchQuery]);

  const filteredTrips = useMemo(() => {
    if (tripFilter === "all") return trips;
    return trips.filter((t) => t.status === tripFilter);
  }, [trips, tripFilter]);

  const toggleFav = (id: string) => {
    const adding = !favourites.includes(id);
    setFavourites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    if (adding) triggerMoru("interest_selected", "Great choice!");
  };

  const togglePlanDest = (id: string) => {
    const adding = !planSelectedIds.includes(id);
    setPlanSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setPlanError(null);
    if (adding) triggerMoru("destination_selected", "Added that stop!");
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = authInput.trim() || "Explorer";
    setProfile((p) => ({ ...p, name, signedIn: true }));
    setShowAuthModal(false);
    triggerMoru("name_entered", `Hi ${name}! Let's begin.`);
    setSection("home");
    setOnboardingOpen(true);
    setOnboardingStep(0);
  };

  const handleFinishOnboarding = () => {
    setProfile((p) => ({ ...p, completed: true }));
    setOnboardingOpen(false);
    setPlanStart(null);
    setBudgetInput(null);
    setDaysInput(null);
    triggerMoru("plan_success", "Your adventure is ready!");
    setSection("explore");
  };

  const getChosenDestinations = () => {
    const names = MORANG_DESTINATIONS.filter((d) =>
      planSelectedIds.includes(d.id)
    ).map((d) => d.name);

    if (!names.length) {
      setPlanError("Pick at least one destination first.");
      triggerMoru("idle", "Pick a place first!");
    }
    return names;
  };

  const handleGenerateTripPlan = async () => {
    const chosenNames = getChosenDestinations();
    if (!chosenNames.length) return;

    setPlanLoading(true);
    setPlanError(null);
    triggerMoru("ai_thinking", "Thinking up a great plan...");

    try {
      const res = await fetch("/api/trip-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startPoint: planStart,
          destinations: chosenNames,
          days: planDays,
          travellers: planTravellers,
          budgetNpr: planBudget,
          style: planStyle,
          interests: planInterests,
          dates: planDate,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setPlanError(
          data?.error ||
            "Add TRIP_PLAN_AI_API_KEY in .env.local to generate AI plans."
        );
        triggerMoru("idle", "AI key needed for planning.");
        return;
      }

      const aiPlan = parseTripPlan(data.plan);
      if (!aiPlan) {
        setPlanError("Trip Plan AI sent an incomplete plan. Please try again.");
        triggerMoru("idle", "Let's try that again.");
        return;
      }

      const newTrip: TripRecord = {
        id: `trip-${Date.now()}`,
        title: aiPlan.title || "My Morang Trip",
        destination: chosenNames.join(" → "),
        dates: formatTripDates(planDate, planDays),
        travellers: planTravellers,
        budgetNpr: planBudget,
        status: "upcoming",
        progress: 10,
        gradient: "from-[#176B45] to-[#38A943]",
        emoji: "🗺️",
        days: aiPlan.days,
      };
      setTrips((prev) => [newTrip, ...prev]);
      setExpandedTripId(newTrip.id);
      triggerMoru("plan_success", "Your adventure is ready!");
      setSection("trips");
    } catch {
      setPlanError("Could not reach /api/trip-plan.");
      triggerMoru("idle", "Connection error.");
    } finally {
      setPlanLoading(false);
    }
  };

  const handleSaveManualDraft = () => {
    const chosenNames = getChosenDestinations();
    if (!chosenNames.length) return;

    const newTrip: TripRecord = {
      id: `trip-draft-${Date.now()}`,
      title: `${chosenNames[0]} Plan`,
      destination: chosenNames.join(" → "),
      dates: formatTripDates(planDate, planDays),
      travellers: planTravellers,
      budgetNpr: planBudget,
      status: "draft",
      progress: 25,
      gradient: "from-[#176B45] to-[#38A943]",
      emoji: "📝",
      days: buildDraftDays({
        stops: chosenNames,
        days: planDays,
        budgetNpr: planBudget,
        startPoint: planStart,
        note: `${planStyle} pace for ${planTravellers} traveller(s).`,
      }),
    };
    setTrips((prev) => [newTrip, ...prev]);
    setExpandedTripId(newTrip.id);
    triggerMoru("plan_success", "Saved to your trips!");
    setSection("trips");
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || chatLoading) return;

    setChatInput("");
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text },
    ]);
    setChatLoading(true);
    triggerMoru("ai_thinking", "Let me think...");

    try {
      const res = await fetch("/api/moru-guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          destination: selectedMapDest.name,
          userName: profile.name || signedInUser || undefined,
          budgetNpr: planBudget,
          days: planDays,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "moru",
            text:
              data?.error ||
              "Add MORU_GUIDE_AI_API_KEY in .env.local to chat live.",
          },
        ]);
        triggerMoru("idle", "Add my API key to chat!");
        return;
      }

      const clip: MoruClipName = data.animation || "Idle";
      setMoruClip(clip);
      setMoruSpeech(
        data.reply?.length > 56
          ? `${data.reply.slice(0, 56)}…`
          : data.reply || "Let's go!"
      );

      if (data.suggestedDestination) {
        const match = MORANG_DESTINATIONS.find(
          (d) =>
            d.name.toLowerCase() ===
            String(data.suggestedDestination).toLowerCase()
        );
        if (match) setSelectedMapDest(match);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: "moru",
          text: data.reply,
          destination: data.suggestedDestination,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "moru",
          text: "Could not reach /api/moru-guide.",
        },
      ]);
      triggerMoru("idle", "Connection error.");
    } finally {
      setChatLoading(false);
    }
  };

  const moruPos = getSafeMoruPosition(section, onboardingOpen, isMobile);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#F7F8F5] text-[#17231D]">
      {/* Global floating transparent 3D Moru companion — zero card/box behind him */}
      <MoruCompanion
        animation={moruClip}
        position={moruPos}
        speech={moruSpeech}
        hidden={Boolean(previewDest) || showAuthModal}
        onAnimationEnd={(finished) => {
          if (finished !== "Idle") setMoruClip("Idle");
        }}
      />

      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        {/* Desktop Collapsible Icon-led Sidebar */}
        <aside
          className={`hidden border-r border-[#E6ECE7] bg-white transition-all duration-200 md:flex md:flex-col md:justify-between ${
            sidebarCollapsed ? "w-[76px]" : "w-[220px]"
          } sticky top-0 h-screen p-3`}
        >
          <div>
            <div className="mb-6 flex items-center justify-between px-2 pt-1">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#38A943] text-lg font-extrabold text-white shadow-sm">
                  M
                </div>
                {!sidebarCollapsed && (
                  <span className="text-xl font-extrabold tracking-tight text-[#176B45]">
                    MORU
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSidebarCollapsed((s) => !s)}
                className="rounded-xl p-1.5 text-[#747E76] hover:bg-[#E8F6E8] hover:text-[#176B45]"
                aria-label="Toggle sidebar"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            </div>

            <nav className="flex flex-col gap-1.5">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = section === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigateTo(id)}
                    className={`flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-bold transition-all ${
                      active
                        ? "border-2 border-[#38A943] bg-[#E8F6E8] text-[#176B45]"
                        : "border-2 border-transparent text-[#747E76] hover:bg-[#F2F6F2] hover:text-[#17231D]"
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    {!sidebarCollapsed && <span>{label}</span>}
                  </button>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={() => setShowAuthModal(true)}
            className="flex items-center gap-2.5 rounded-2xl border border-[#E6ECE7] bg-[#F7F8F5] px-3 py-2.5 text-left text-xs font-bold text-[#17231D] hover:bg-[#E8F6E8]"
          >
            <UserCircle2 className="h-6 w-6 shrink-0 text-[#38A943]" />
            {!sidebarCollapsed && (
              <span className="truncate">{signedInUser || "Sign in"}</span>
            )}
          </button>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-4 pb-36 pt-4 md:px-10 md:pb-12 md:pt-8">
          {/* Compact mobile header */}
          <header className="mb-5 flex items-center justify-between md:hidden">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#38A943] text-base font-extrabold text-white">
                M
              </div>
              <span className="text-lg font-extrabold text-[#176B45]">MORU</span>
            </div>
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="flex items-center gap-1.5 rounded-full border border-[#E6ECE7] bg-white px-3 py-1.5 text-xs font-bold text-[#17231D]"
            >
              <UserCircle2 className="h-4 w-4 text-[#38A943]" />
              {signedInUser || "Sign in"}
            </button>
          </header>

          {/* ================= HOME ================= */}
          {section === "home" && (
            <div className="mx-auto max-w-4xl">
              {!onboardingOpen ? (
                <div className="space-y-8 pt-2 md:max-w-[56%] md:pt-10">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F6E8] px-3.5 py-1 text-xs font-bold text-[#176B45]">
                      <MapPin className="h-3.5 w-3.5" /> Morang District, Nepal
                    </span>
                    <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-[#17231D] md:text-5xl">
                      {profile.name
                        ? `Welcome back, ${profile.name}`
                        : "Discover Morang with Moru"}
                    </h1>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row">
                    <MagneticButton
                      type="button"
                      onClick={() => {
                        triggerMoru("app_open", "Let's plan your adventure!");
                        setOnboardingOpen(true);
                        setOnboardingStep(0);
                      }}
                      className="flex items-center justify-center gap-2 rounded-2xl bg-[#38A943] px-7 py-4 text-sm font-extrabold text-white shadow-[0_4px_0_#176B45]"
                    >
                      Start Exploring <ChevronRight className="h-4 w-4" />
                    </MagneticButton>

                    <MagneticButton
                      type="button"
                      onClick={() => navigateTo("explore")}
                      className="rounded-2xl border-2 border-[#E6ECE7] bg-white px-6 py-4 text-sm font-bold text-[#17231D] hover:border-[#38A943]/40"
                    >
                      Browse Places
                    </MagneticButton>
                  </div>

                  {/* Quick discovery cards (real destinations, zero fake stats) */}
                  <div className="pt-2">
                    <p className="mb-3 text-xs font-bold uppercase tracking-wider text-[#747E76]">
                      Popular in Morang
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      {MORANG_DESTINATIONS.slice(0, 2).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setPreviewDest(d);
                            setSelectedMapDest(d);
                            triggerMoru("destination_selected", `${d.name} is awesome!`);
                          }}
                          className="group overflow-hidden rounded-3xl border border-[#E6ECE7] bg-white text-left shadow-sm transition hover:border-[#38A943]"
                        >
                          <div
                            className={`flex h-24 items-end bg-gradient-to-br p-3 ${d.gradient}`}
                          >
                            <MoruIcon symbol={d.emoji} className="h-8 w-8 text-white drop-shadow" />
                          </div>
                          <div className="p-3">
                            <p className="truncate text-sm font-extrabold">
                              {d.name}
                            </p>
                            <p className="text-xs font-semibold text-[#747E76]">
                              {d.location}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* 6-step conversational onboarding */
                <section className="max-w-xl rounded-[32px] border border-[#E6ECE7] bg-white p-6 shadow-sm md:p-8">
                  <div className="mb-5 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onboardingStep === 0
                          ? setOnboardingOpen(false)
                          : setOnboardingStep((s) => s - 1)
                      }
                      className="rounded-xl p-2 text-[#747E76] hover:bg-[#F2F6F2]"
                      aria-label="Back"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-[#E8F6E8]">
                      <div
                        className="h-full rounded-full bg-[#38A943] transition-all duration-300"
                        style={{
                          width: `${((onboardingStep + 1) / 6) * 100}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs font-extrabold text-[#176B45]">
                      {onboardingStep + 1}/6
                    </span>
                  </div>

                  <div className="space-y-4">
                    {onboardingStep === 0 && (
                      <>
                        <h2 className="text-2xl font-extrabold">
                          What is your name?
                        </h2>
                        <input
                          type="text"
                          value={profile.name}
                          onChange={(e) =>
                            setProfile((p) => ({ ...p, name: e.target.value }))
                          }
                          placeholder="Type your name..."
                          className="w-full rounded-2xl border-2 border-[#E6ECE7] bg-[#F7F8F5] px-4 py-3 text-base font-semibold outline-none focus:border-[#38A943] focus:bg-white"
                        />
                        <MagneticButton
                          type="button"
                          onClick={() => {
                            triggerMoru(
                              "name_entered",
                              `Nice to meet you, ${profile.name || "friend"}!`
                            );
                            setOnboardingStep(1);
                          }}
                          className="rounded-2xl bg-[#38A943] px-6 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#176B45]"
                        >
                          Continue
                        </MagneticButton>
                      </>
                    )}

                    {onboardingStep === 1 && (
                      <>
                        <h2 className="text-2xl font-extrabold">
                          Where are you starting from?
                        </h2>
                        <div className="grid grid-cols-2 gap-2.5">
                          {[
                            "Biratnagar Center",
                            "Belbari",
                            "Letang",
                            "Urlabari",
                          ].map((place) => (
                            <button
                              key={place}
                              type="button"
                              onClick={() => {
                                setProfile((p) => ({ ...p, startPoint: place }));
                                triggerMoru(
                                  "destination_selected",
                                  `Starting from ${place}!`
                                );
                              }}
                              className={`rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition ${
                                profile.startPoint === place
                                  ? "border-[#38A943] bg-[#E8F6E8] text-[#176B45]"
                                  : "border-[#E6ECE7] bg-white hover:border-[#38A943]/40"
                              }`}
                            >
                              <MapPin className="mb-1 h-4 w-4" />
                              {place}
                            </button>
                          ))}
                        </div>
                        <MagneticButton
                          type="button"
                          onClick={() => setOnboardingStep(2)}
                          className="rounded-2xl bg-[#38A943] px-6 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#176B45]"
                        >
                          Continue
                        </MagneticButton>
                      </>
                    )}

                    {onboardingStep === 2 && (
                      <>
                        <h2 className="text-2xl font-extrabold">
                          What places do you enjoy?
                        </h2>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                          {INTEREST_OPTIONS.map((opt) => {
                            const selected = profile.interests.includes(opt.id);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  setProfile((p) => ({
                                    ...p,
                                    interests: selected
                                      ? p.interests.filter((i) => i !== opt.id)
                                      : [...p.interests, opt.id],
                                  }));
                                  triggerMoru(
                                    "interest_selected",
                                    `Great choice!`
                                  );
                                }}
                                className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-3 text-sm font-bold transition ${
                                  selected
                                    ? "border-[#38A943] bg-[#E8F6E8] text-[#176B45]"
                                    : "border-[#E6ECE7] bg-white"
                                }`}
                              >
                                <MoruIcon symbol={opt.emoji} className="h-6 w-6 text-[#a3e635]" />
                                <span>{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                        <MagneticButton
                          type="button"
                          onClick={() => {
                            triggerMoru(
                              "budget_entered",
                              "Noting your budget..."
                            );
                            setOnboardingStep(3);
                          }}
                          className="rounded-2xl bg-[#38A943] px-6 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#176B45]"
                        >
                          Continue
                        </MagneticButton>
                      </>
                    )}

                    {onboardingStep === 3 && (
                      <>
                        <h2 className="text-2xl font-extrabold">
                          Preferred budget (NPR)?
                        </h2>
                        <div className="rounded-2xl bg-[#E8F6E8] p-4 text-center text-2xl font-extrabold text-[#176B45]">
                          NPR {profile.budgetNpr.toLocaleString()}
                        </div>
                        <input
                          type="range"
                          min={1500}
                          max={25000}
                          step={500}
                          value={profile.budgetNpr}
                          onChange={(e) => {
                            setProfile((p) => ({
                              ...p,
                              budgetNpr: Number(e.target.value),
                            }));
                            triggerMoru("budget_entered", "Writing it down!");
                          }}
                          className="w-full accent-[#38A943]"
                        />
                        <MagneticButton
                          type="button"
                          onClick={() => setOnboardingStep(4)}
                          className="rounded-2xl bg-[#38A943] px-6 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#176B45]"
                        >
                          Continue
                        </MagneticButton>
                      </>
                    )}

                    {onboardingStep === 4 && (
                      <>
                        <h2 className="text-2xl font-extrabold">
                          How many days?
                        </h2>
                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() =>
                              setProfile((p) => ({
                                ...p,
                                days: Math.max(1, p.days - 1),
                              }))
                            }
                            className="h-12 w-12 rounded-2xl border-2 border-[#E6ECE7] bg-white text-xl font-extrabold"
                          >
                            -
                          </button>
                          <div className="min-w-[90px] text-center text-3xl font-extrabold text-[#176B45]">
                            {profile.days}d
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setProfile((p) => ({
                                ...p,
                                days: Math.min(7, p.days + 1),
                              }))
                            }
                            className="h-12 w-12 rounded-2xl border-2 border-[#E6ECE7] bg-white text-xl font-extrabold"
                          >
                            +
                          </button>
                        </div>
                        <MagneticButton
                          type="button"
                          onClick={() => setOnboardingStep(5)}
                          className="rounded-2xl bg-[#38A943] px-6 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#176B45]"
                        >
                          Continue
                        </MagneticButton>
                      </>
                    )}

                    {onboardingStep === 5 && (
                      <>
                        <h2 className="text-2xl font-extrabold">
                          Who do you travel with?
                        </h2>
                        <div className="grid grid-cols-2 gap-2.5">
                          {COMPANION_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                setProfile((p) => ({ ...p, companion: opt.id }))
                              }
                              className={`flex items-center gap-2.5 rounded-2xl border-2 p-3 text-sm font-bold ${
                                profile.companion === opt.id
                                  ? "border-[#38A943] bg-[#E8F6E8] text-[#176B45]"
                                  : "border-[#E6ECE7] bg-white"
                              }`}
                            >
                              <MoruIcon symbol={opt.emoji} className="h-5 w-5 text-[#a3e635]" />
                              <span>{opt.label}</span>
                            </button>
                          ))}
                        </div>
                        <MagneticButton
                          type="button"
                          onClick={handleFinishOnboarding}
                          className="rounded-2xl bg-[#38A943] px-6 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#176B45]"
                        >
                          Explore Morang!
                        </MagneticButton>
                      </>
                    )}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ================= EXPLORE ================= */}
          {section === "explore" && (
            <div className="mx-auto max-w-5xl space-y-5 md:pr-28">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h1 className="text-2xl font-extrabold">Explore Morang</h1>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#747E76]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search places..."
                    className="w-full rounded-2xl border border-[#E6ECE7] bg-white py-2.5 pl-10 pr-4 text-sm font-semibold outline-none focus:border-[#38A943]"
                  />
                </div>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                      categoryFilter === cat
                        ? "bg-[#38A943] text-white"
                        : "border border-[#E6ECE7] bg-white text-[#747E76] hover:bg-[#E8F6E8] hover:text-[#176B45]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {filteredDestinations.length === 0 && (
                <div className="flex flex-col items-center gap-3 rounded-[28px] border border-dashed border-[#DCE8DD] bg-white p-10 text-center">
                  <Search className="h-6 w-6 text-[#38A943]" />
                  <p role="status" className="text-sm font-extrabold">
                    No places match your search
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setCategoryFilter("All");
                    }}
                    className="min-h-11 rounded-2xl border-2 border-[#E6ECE7] px-4 text-sm font-bold text-[#176B45]"
                  >
                    Clear filters
                  </button>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredDestinations.map((dest) => {
                  const isFav = favourites.includes(dest.id);
                  return (
                    <article
                      key={dest.id}
                      className="relative overflow-hidden rounded-[28px] border border-[#E6ECE7] bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#38A943] has-[h3_button:focus-visible]:ring-4 has-[h3_button:focus-visible]:ring-[#176B45]"
                    >
                      <div
                        className={`relative flex h-40 items-end justify-between bg-gradient-to-br p-4 ${dest.gradient}`}
                      >
                        <MoruIcon symbol={dest.emoji} className="h-11 w-11 text-white drop-shadow" />
                        <button
                          type="button"
                          onClick={() => toggleFav(dest.id)}
                          className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 shadow-sm"
                          aria-label={`Favourite ${dest.name}`}
                          aria-pressed={isFav}
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              isFav
                                ? "fill-[#E14D4D] text-[#E14D4D]"
                                : "text-[#747E76]"
                            }`}
                          />
                        </button>
                      </div>
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-extrabold">
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewDest(dest);
                                  setSelectedMapDest(dest);
                                  triggerMoru(
                                    "destination_selected",
                                    `${dest.name} looks great!`
                                  );
                                }}
                                className="text-left outline-none after:absolute after:inset-0"
                              >
                                {dest.name}
                              </button>
                            </h3>
                            <p className="text-xs font-semibold text-[#747E76]">
                              {dest.location}
                            </p>
                          </div>
                          <span className="flex items-center gap-1 rounded-full bg-[#E8F6E8] px-2 py-0.5 text-xs font-bold text-[#176B45]">
                            <Star className="h-3 w-3 fill-[#38A943] text-[#38A943]" />
                            {dest.rating}
                          </span>
                        </div>
                        <div className="mt-3 flex items-center justify-between text-xs font-bold text-[#747E76]">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />{" "}
                            {dest.durationHours}h
                          </span>
                          <span className="text-[#176B45]">
                            NPR {dest.estimatedCostNpr.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= PLAN (ONE QUESTION AT A TIME) ================= */}
          {section === "plan" && (
            <div className="mx-auto max-w-2xl md:mr-auto md:ml-0 md:max-w-[64%]">
              <section className="space-y-6 rounded-[32px] border border-[#E6ECE7] bg-white p-6 shadow-sm md:p-8">
                {/* Progress Header */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPlanStep((s) => Math.max(0, s - 1))}
                    disabled={planStep === 0}
                    className="rounded-xl p-2 text-[#747E76] transition hover:bg-[#F2F6F2] disabled:opacity-30"
                    aria-label="Previous question"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E8F6E8]">
                    <div
                      className="h-full rounded-full bg-[#38A943] transition-all duration-300"
                      style={{ width: `${((planStep + 1) / 6) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs font-extrabold text-[#176B45]">
                    {planStep + 1}/6
                  </span>
                </div>

                {/* Step 1: Starting Point */}
                {planStep === 0 && (
                  <div className="space-y-4">
                    <h1 className="text-2xl font-extrabold">
                      Where are you starting from?
                    </h1>
                    <input
                      value={planStart}
                      onChange={(e) => setPlanStart(e.target.value)}
                      placeholder="e.g. Biratnagar Center"
                      className="w-full rounded-2xl border-2 border-[#E6ECE7] bg-[#F7F8F5] px-4 py-3.5 text-base font-bold outline-none focus:border-[#38A943]"
                    />
                    <div className="flex flex-wrap gap-2">
                      {["Biratnagar Center", "Belbari", "Letang", "Urlabari"].map(
                        (place) => (
                          <button
                            key={place}
                            type="button"
                            onClick={() => setPlanStart(place)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                              planStart === place
                                ? "bg-[#38A943] text-white"
                                : "bg-[#F2F6F2] text-[#747E76]"
                            }`}
                          >
                            {place}
                          </button>
                        )
                      )}
                    </div>
                    <MagneticButton
                      type="button"
                      onClick={() => {
                        triggerMoru("destination_selected", "Nice starting point!");
                        setPlanStep(1);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#38A943] px-5 py-3.5 text-sm font-extrabold text-white"
                    >
                      Confirm & Continue <ChevronRight className="h-4 w-4" />
                    </MagneticButton>
                  </div>
                )}

                {/* Step 2: Destinations */}
                {planStep === 1 && (
                  <div className="space-y-4">
                    <h1 className="text-2xl font-extrabold">
                      Which places do you want to visit?
                    </h1>
                    <div className="flex flex-wrap gap-2.5">
                      {MORANG_DESTINATIONS.map((d) => {
                        const active = planSelectedIds.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => togglePlanDest(d.id)}
                            className={`flex items-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-xs font-bold transition ${
                              active
                                ? "border-[#38A943] bg-[#E8F6E8] text-[#176B45]"
                                : "border-[#E6ECE7] bg-white text-[#747E76]"
                            }`}
                          >
                            <MoruIcon symbol={d.emoji} className="h-4 w-4" />
                            <span>{d.name}</span>
                            {active && <Check className="h-3.5 w-3.5" />}
                          </button>
                        );
                      })}
                    </div>
                    <MagneticButton
                      type="button"
                      onClick={() => {
                        triggerMoru("interest_selected", "Great picks!");
                        setPlanStep(2);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#38A943] px-5 py-3.5 text-sm font-extrabold text-white"
                    >
                      Confirm & Continue <ChevronRight className="h-4 w-4" />
                    </MagneticButton>
                  </div>
                )}

                {/* Step 3: Start Date & Days */}
                {planStep === 2 && (
                  <div className="space-y-4">
                    <h1 className="text-2xl font-extrabold">
                      When are you going & for how many days?
                    </h1>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="space-y-1.5">
                        <span className="text-xs font-bold text-[#747E76]">
                          Start date
                        </span>
                        <input
                          type="date"
                          value={planDate}
                          onChange={(e) => setPlanDate(e.target.value)}
                          className="w-full rounded-2xl border-2 border-[#E6ECE7] bg-[#F7F8F5] px-4 py-3 text-sm font-bold outline-none focus:border-[#38A943]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="flex items-center gap-1 text-xs font-bold text-[#747E76]">
                          <Clock className="h-3.5 w-3.5" /> Days
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={7}
                          value={daysText}
                          onChange={(e) => setDaysInput(e.target.value)}
                          onBlur={() => setDaysInput(String(planDays))}
                          className="w-full rounded-2xl border-2 border-[#E6ECE7] bg-[#F7F8F5] px-4 py-3 text-sm font-bold outline-none focus:border-[#38A943]"
                        />
                      </label>
                    </div>
                    <MagneticButton
                      type="button"
                      onClick={() => {
                        triggerMoru("idle", "Got your dates!");
                        setPlanStep(3);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#38A943] px-5 py-3.5 text-sm font-extrabold text-white"
                    >
                      Confirm & Continue <ChevronRight className="h-4 w-4" />
                    </MagneticButton>
                  </div>
                )}

                {/* Step 4: Travellers */}
                {planStep === 3 && (
                  <div className="space-y-4">
                    <h1 className="text-2xl font-extrabold">
                      How many people are travelling?
                    </h1>
                    <label className="block space-y-1.5">
                      <span className="flex items-center gap-1 text-xs font-bold text-[#747E76]">
                        <Users className="h-3.5 w-3.5" /> Travellers
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={travellersText}
                        onChange={(e) => setTravellersText(e.target.value)}
                        onBlur={() => setTravellersText(String(planTravellers))}
                        className="w-full rounded-2xl border-2 border-[#E6ECE7] bg-[#F7F8F5] px-4 py-3.5 text-base font-bold outline-none focus:border-[#38A943]"
                      />
                    </label>
                    <MagneticButton
                      type="button"
                      onClick={() => {
                        triggerMoru("budget_entered", "Now let's note your budget!");
                        setPlanStep(4);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#38A943] px-5 py-3.5 text-sm font-extrabold text-white"
                    >
                      Confirm & Continue <ChevronRight className="h-4 w-4" />
                    </MagneticButton>
                  </div>
                )}

                {/* Step 5: Budget */}
                {planStep === 4 && (
                  <div className="space-y-4">
                    <h1 className="text-2xl font-extrabold">
                      What is your total budget (NPR)?
                    </h1>
                    <label className="block space-y-1.5">
                      <span className="flex items-center gap-1 text-xs font-bold text-[#747E76]">
                        <Wallet className="h-3.5 w-3.5" /> Budget (NPR)
                      </span>
                      <input
                        type="number"
                        min={500}
                        step={500}
                        value={budgetText}
                        onChange={(e) => {
                          setBudgetInput(e.target.value);
                          triggerMoru("budget_entered", "Noting your budget!");
                        }}
                        onBlur={() => setBudgetInput(String(planBudget))}
                        className="w-full rounded-2xl border-2 border-[#E6ECE7] bg-[#F7F8F5] px-4 py-3.5 text-base font-bold outline-none focus:border-[#38A943]"
                      />
                    </label>
                    <MagneticButton
                      type="button"
                      onClick={() => {
                        triggerMoru("idle", "One last question!");
                        setPlanStep(5);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#38A943] px-5 py-3.5 text-sm font-extrabold text-white"
                    >
                      Confirm & Continue <ChevronRight className="h-4 w-4" />
                    </MagneticButton>
                  </div>
                )}

                {/* Step 6: Travel Style + Generate / Save */}
                {planStep === 5 && (
                  <div className="space-y-5">
                    <h1 className="text-2xl font-extrabold">
                      Pick your travel style
                    </h1>
                    <div className="grid grid-cols-2 gap-2.5">
                      {["Relaxed", "Balanced", "Adventure", "Budget"].map(
                        (style) => (
                          <button
                            key={style}
                            type="button"
                            onClick={() => {
                              setPlanStyle(style);
                              triggerMoru(
                                "interest_selected",
                                `${style} sounds fun!`
                              );
                            }}
                            className={`rounded-2xl border-2 px-4 py-3 text-sm font-bold transition ${
                              planStyle === style
                                ? "border-[#38A943] bg-[#E8F6E8] text-[#176B45]"
                                : "border-[#E6ECE7] bg-white text-[#747E76]"
                            }`}
                          >
                            {style}
                          </button>
                        )
                      )}
                    </div>

                    {planError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{planError}</span>
                      </div>
                    )}

                    <div className="flex flex-col gap-3 sm:flex-row">
                      <MagneticButton
                        type="button"
                        disabled={planLoading}
                        onClick={handleGenerateTripPlan}
                        className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#38A943] px-5 py-3.5 text-sm font-extrabold text-white disabled:opacity-60"
                      >
                        <Sparkles className="h-4 w-4" />
                        {planLoading ? "Generating..." : "Confirm & Generate AI Plan"}
                      </MagneticButton>
                      <MagneticButton
                        type="button"
                        onClick={handleSaveManualDraft}
                        className="rounded-2xl border-2 border-[#E6ECE7] bg-white px-5 py-3.5 text-sm font-bold text-[#17231D]"
                      >
                        Save Draft
                      </MagneticButton>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ================= GUIDE (AI + MAP) ================= */}
          {section === "guide" && (
            <div className="mx-auto max-w-5xl space-y-5 md:pr-28">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-2xl font-extrabold">Moru AI Guide</h1>
                <div
                  role="status"
                  className="flex flex-wrap gap-2 text-xs font-bold"
                >
                  {(
                    [
                      ["Guide AI", guideStatus.guideConfigured],
                      ["Plan AI", guideStatus.planConfigured],
                    ] as const
                  ).map(([label, configured]) => (
                    <span
                      key={label}
                      className={`rounded-full px-3 py-1 ${
                        configured === null
                          ? "animate-pulse bg-[#F2F6F2] text-[#5F6961] motion-reduce:animate-none"
                          : configured
                            ? "bg-[#E8F6E8] text-[#176B45]"
                            : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {label}:{" "}
                      {configured === null
                        ? "Checking…"
                        : configured
                          ? "Ready"
                          : "Key Missing"}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                {/* Map */}
                <section className="flex flex-col gap-4 rounded-[32px] border border-[#E6ECE7] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-extrabold">
                      Morang District Map
                    </h2>
                    <span className="text-xs font-bold text-[#747E76]">
                      Tap a pin
                    </span>
                  </div>

                  <div className="relative h-[260px] w-full overflow-hidden rounded-3xl border border-[#DCE8DD] bg-gradient-to-br from-[#EDF7ED] via-[#E2F3E4] to-[#D4ECD7]">
                    <svg
                      viewBox="0 0 100 100"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      <path
                        d="M 30 80 Q 45 70 46 74 T 58 46 T 64 22 T 74 26"
                        fill="none"
                        stroke="#38A943"
                        strokeWidth="1.2"
                        strokeDasharray="2.5 2.5"
                      />
                    </svg>

                    {MORANG_DESTINATIONS.map((dest) => {
                      const active = selectedMapDest.id === dest.id;
                      return (
                        <button
                          key={dest.id}
                          type="button"
                          onClick={() => {
                            setSelectedMapDest(dest);
                            triggerMoru(
                              "destination_selected",
                              `Exploring ${dest.name}!`
                            );
                          }}
                          style={{
                            left: `${dest.coordinates.x}%`,
                            top: `${dest.coordinates.y}%`,
                          }}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 px-2.5 py-1 text-[11px] font-extrabold shadow transition ${
                            active
                              ? "z-10 scale-110 border-[#176B45] bg-[#38A943] text-white"
                              : "border-white bg-white text-[#17231D] hover:border-[#38A943]"
                          }`}
                        >
                          <span className="inline-flex items-center gap-1"><MoruIcon symbol={dest.emoji} className="h-3 w-3" /> {dest.name.split(" ")[0]}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-2xl bg-[#F7F8F5] p-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-base font-extrabold">
                          {selectedMapDest.name}
                        </h3>
                        <p className="text-xs font-semibold text-[#747E76]">
                          {selectedMapDest.location} · Best:{" "}
                          {selectedMapDest.bestTime}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#E8F6E8] px-2.5 py-1 text-xs font-bold text-[#176B45]">
                        NPR {selectedMapDest.estimatedCostNpr}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Conversation */}
                <section className="flex flex-col overflow-hidden rounded-[32px] border border-[#E6ECE7] bg-white shadow-sm">
                  <div
                    ref={chatScrollRef}
                    className="flex max-h-[340px] flex-1 flex-col gap-2.5 overflow-y-auto p-4"
                  >
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm font-medium ${
                          msg.role === "user"
                            ? "self-end bg-[#38A943] text-white"
                            : "self-start bg-[#F2F6F2] text-[#17231D]"
                        }`}
                      >
                        {msg.text}
                      </div>
                    ))}
                    {chatLoading && (
                      <div className="self-start rounded-2xl bg-[#E8F6E8] px-4 py-2 text-xs font-bold text-[#176B45]">
                        Moru is thinking...
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={handleSendChat}
                    className="flex items-center gap-2 border-t border-[#E6ECE7] p-3"
                  >
                    <input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask Moru about Morang..."
                      className="flex-1 rounded-2xl bg-[#F7F8F5] px-4 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#38A943]"
                    />
                    <MagneticButton
                      type="submit"
                      disabled={chatLoading}
                      className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#38A943] text-white shadow-[0_3px_0_#176B45] disabled:opacity-60"
                      aria-label="Send message"
                    >
                      <Send className="h-4 w-4" />
                    </MagneticButton>
                  </form>
                </section>
              </div>
            </div>
          )}

          {/* ================= TRIPS ================= */}
          {section === "trips" && (
            <div className="mx-auto max-w-4xl space-y-5 md:pr-28">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-extrabold">My Trips</h1>
                <div className="flex gap-1.5 overflow-x-auto">
                  {(
                    ["all", "upcoming", "active", "completed", "draft"] as const
                  ).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setTripFilter(status)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize ${
                        tripFilter === status
                          ? "bg-[#38A943] text-white"
                          : "border border-[#E6ECE7] bg-white text-[#747E76]"
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                {filteredTrips.length === 0 && (
                  <div className="flex flex-col items-center gap-3 rounded-[28px] border border-dashed border-[#DCE8DD] bg-white p-10 text-center">
                    <Briefcase className="h-6 w-6 text-[#38A943]" />
                    <p role="status" className="text-sm font-extrabold">
                      No {tripFilter === "all" ? "" : tripFilter} trips yet
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateTo("plan")}
                      className="min-h-11 rounded-2xl border-2 border-[#E6ECE7] px-4 text-sm font-bold text-[#176B45]"
                    >
                      Plan a trip
                    </button>
                  </div>
                )}
                {filteredTrips.map((trip) => {
                  const expanded = expandedTripId === trip.id;
                  return (
                    <article
                      key={trip.id}
                      className="overflow-hidden rounded-[28px] border border-[#E6ECE7] bg-white shadow-sm"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setExpandedTripId(expanded ? null : trip.id);
                          if (trip.status === "completed") {
                            triggerMoru(
                              "trip_complete",
                              "What a great journey!"
                            );
                          }
                        }}
                        className="flex w-full items-center gap-4 p-4 text-left md:p-5"
                      >
                        <div
                          className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-3xl text-white ${trip.gradient}`}
                        >
                          <MoruIcon symbol={trip.emoji} className="h-7 w-7 text-white" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate text-base font-extrabold">
                              {trip.title}
                            </h3>
                            <span className="rounded-full bg-[#E8F6E8] px-2.5 py-0.5 text-[11px] font-bold capitalize text-[#176B45]">
                              {trip.status}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs font-semibold text-[#747E76]">
                            {trip.destination} · {trip.dates}
                          </p>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E8F6E8]">
                            <div
                              className="h-full rounded-full bg-[#38A943]"
                              style={{ width: `${trip.progress}%` }}
                            />
                          </div>
                        </div>
                        <ChevronDown
                          className={`h-5 w-5 shrink-0 text-[#747E76] transition ${
                            expanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {expanded && (
                        <div className="border-t border-[#E6ECE7] bg-[#F7F8F5] p-4 md:p-5">
                          <div className="mb-3 flex flex-wrap gap-3 text-xs font-bold text-[#747E76]">
                            <span>{trip.travellers} travellers</span>
                            {trip.budgetNpr > 0 && (
                              <span>NPR {trip.budgetNpr.toLocaleString()}</span>
                            )}
                            <span>{trip.days.length} day(s)</span>
                          </div>
                          <div className="space-y-3">
                            {trip.days.map((day, index) => (
                              <div
                                key={index}
                                className="rounded-2xl border border-[#E6ECE7] bg-white p-3.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sm font-extrabold">
                                    Day {day.day}: {day.title}
                                  </span>
                                  {day.estimatedNpr !== undefined && (
                                    <span className="shrink-0 text-xs font-bold text-[#176B45]">
                                      NPR {day.estimatedNpr.toLocaleString()}
                                    </span>
                                  )}
                                </div>
                                {day.stops.length > 0 && (
                                  <p className="mt-1 text-xs font-semibold text-[#747E76]">
                                    {day.stops.join(" → ")}
                                  </p>
                                )}
                                {day.note && (
                                  <p className="mt-1 text-xs text-[#747E76]">
                                    {day.note}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 Icons) */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-[#E6ECE7] bg-white/95 px-2 py-2 backdrop-blur md:hidden">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigateTo(id)}
              className={`flex flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[11px] font-bold transition min-[360px]:px-3 ${
                active ? "bg-[#E8F6E8] text-[#176B45]" : "text-[#747E76]"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Sign-in Modal */}
      {showAuthModal && (
        <Modal
          labelledBy="auth-title"
          onClose={() => setShowAuthModal(false)}
          className="max-w-sm"
        >
          <form onSubmit={handleAuthSubmit} className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="auth-title" className="text-xl font-extrabold">
                Sign in to Moru
              </h2>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#747E76] hover:bg-[#F2F6F2]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              value={authInput}
              onChange={(e) => setAuthInput(e.target.value)}
              placeholder="Your name or email"
              aria-label="Your name or email"
              data-autofocus
              className="mb-4 w-full rounded-2xl border-2 border-[#E6ECE7] bg-[#F7F8F5] px-4 py-3 text-sm font-semibold outline-none focus:border-[#38A943]"
            />
            <MagneticButton
              type="submit"
              className="w-full rounded-2xl bg-[#38A943] py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#176B45]"
            >
              Continue
            </MagneticButton>
          </form>
        </Modal>
      )}

      {/* Destination Preview Modal */}
      {previewDest && (
        <Modal
          labelledBy="preview-title"
          onClose={() => setPreviewDest(null)}
          className="max-w-md"
        >
            <div
              className={`relative flex h-36 items-end bg-gradient-to-br p-5 ${previewDest.gradient}`}
            >
              <MoruIcon symbol={previewDest.emoji} className="h-12 w-12 text-white drop-shadow" />
              <button
                type="button"
                onClick={() => setPreviewDest(null)}
                className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/90"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <h2 id="preview-title" className="text-xl font-extrabold">
                {previewDest.name}
              </h2>
              <p className="text-sm text-[#747E76]">
                {previewDest.description}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {previewDest.highlights.map((h) => (
                  <span
                    key={h}
                    className="rounded-full bg-[#E8F6E8] px-3 py-1 text-xs font-bold text-[#176B45]"
                  >
                    {h}
                  </span>
                ))}
              </div>
              <div className="flex gap-2 pt-2">
                <MagneticButton
                  type="button"
                  onClick={() => {
                    if (!planSelectedIds.includes(previewDest.id)) {
                      setPlanSelectedIds((prev) => [...prev, previewDest.id]);
                    }
                    setPreviewDest(null);
                    navigateTo("plan");
                  }}
                  className="flex-1 rounded-2xl bg-[#38A943] py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#176B45]"
                >
                  Add to Plan
                </MagneticButton>
                <MagneticButton
                  type="button"
                  onClick={() => {
                    setSelectedMapDest(previewDest);
                    setPreviewDest(null);
                    navigateTo("guide");
                  }}
                  className="rounded-2xl border-2 border-[#E6ECE7] px-4 py-3 text-sm font-bold"
                >
                  Map
                </MagneticButton>
              </div>
            </div>
        </Modal>
      )}
    </div>
  );
}
