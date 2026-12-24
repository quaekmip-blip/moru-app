import Link from "next/link";
import { Suspense } from "react";
import "./reference.css";

type Props = {
  params: Promise<{ variant: "mobile" | "laptop"; screen: string }>;
};

const screens = ["home", "explore", "plan", "guide", "trips"];

const nav = [
  ["home", "Home", "⌂"],
  ["explore", "Explore", "⌕"],
  ["plan", "Plan", "＋"],
  ["guide", "Guide", "◇"],
  ["trips", "Trips", "▱"],
] as const;

function BottomNav({ screen, laptop }: { screen: string; laptop: boolean }) {
  return (
    <nav className={laptop ? "laptop-nav" : "bottom-nav"} aria-label="Primary navigation">
      {nav.map(([key, label, icon]) => (
        <Link className={key === screen ? "active" : ""} href={`/references/${laptop ? "laptop" : "mobile"}/${key}`} key={key}>
          <span>{icon}</span>
          <b>{label}</b>
        </Link>
      ))}
    </nav>
  );
}

function Character({ className = "" }: { className?: string }) {
  return <img className={`character ${className}`} src="/references/moru-character.png" alt="Moru character" />;
}

function HomeScreen() {
  return (
    <div className="screen-inner home-screen">
      <div className="brand-row"><div className="brand">M</div><div><b>MORU</b><span>Morang, Nepal</span></div></div>
      <div className="onboarding">
        <Character />
        <div className="speech"><b>Hi! I&apos;m Moru.</b><span>Let&apos;s plan somewhere wonderful.</span></div>
      </div>
      <div className="question-card">
        <span>Start here</span>
        <h2>What should I call you?</h2>
        <div className="answer"><b>A</b><span>Your name</span></div>
        <button>Continue <i>→</i></button>
      </div>
      <div className="sign-in">Sign in · Continue as guest</div>
    </div>
  );
}

function ExploreScreen() {
  const places = [
    ["Betana Wetland", "Nature", "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=700&q=85"],
    ["Raja Rani Lake", "Lake", "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=700&q=85"],
  ];
  return (
    <div className="screen-inner explore-screen">
      <header><div><span>Explore</span><h1>Where feels right?</h1></div><button>•••</button></header>
      <div className="search-pill">⌕ <span>Search Morang</span></div>
      <div className="chips"><b>All</b><span>Nature</span><span>Lakes</span><span>Food</span></div>
      <div className="map-preview">
        <div className="contour c1" /><div className="contour c2" />
        <i className="pin p1">●</i><i className="pin p2">●</i><i className="pin p3">●</i>
        <Character className="map-character" />
      </div>
      <div className="place-row">
        {places.map(([title, kind, image]) => (
          <article key={title}><img src={image} alt="" /><button>♡</button><b>{title}</b><span>{kind}</span></article>
        ))}
      </div>
    </div>
  );
}

function PlanScreen() {
  return (
    <div className="screen-inner plan-screen">
      <header><button>‹</button><div className="progress"><i /><i /><i /><i /></div><span>3 of 7</span></header>
      <Character className="planner-character" />
      <div className="speech plan-speech"><b>When are we going?</b><span>Pick the dates that feel right.</span></div>
      <section className="calendar">
        <div className="cal-head"><b>October 2026</b><span>‹ &nbsp; ›</span></div>
        <div className="week"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>
        <div className="dates">
          {Array.from({ length: 35 }, (_, i) => <i className={i >= 12 && i <= 17 ? "selected" : i === 12 ? "start" : i === 17 ? "end" : ""} key={i}>{i < 6 ? "" : i - 5}</i>)}
        </div>
      </section>
      <div className="plan-options"><button><span>People</span><b>2 travellers</b></button><button><span>Budget</span><b>NPR 12,000</b></button></div>
      <button className="primary">Continue <i>→</i></button>
    </div>
  );
}

function GuideScreen() {
  return (
    <div className="screen-inner guide-screen">
      <header><div><span>Moru Guide</span><h1>Your day</h1></div><div className="day-switch">Day 1 · Day 2 · Day 3</div></header>
      <div className="route-map">
        <div className="route-line" /><i className="route-pin rp1">1</i><i className="route-pin rp2">2</i><i className="route-pin rp3">3</i>
        <Character className="guide-character" />
      </div>
      <div className="guide-chat"><Character className="tiny-character" /><div><b>Let&apos;s take the scenic stop</b><span>Betana is 18 min away</span></div></div>
      <section className="itinerary">
        <h2>Today · 3 stops</h2>
        <div><i>1</i><b>Betana Wetland</b><span>09:00</span></div>
        <div><i>2</i><b>Local lunch</b><span>12:30</span></div>
        <div><i>3</i><b>Raja Rani Lake</b><span>15:00</span></div>
      </section>
    </div>
  );
}

function TripsScreen() {
  return (
    <div className="screen-inner trips-screen">
      <header><div><span>MORU · Morang, Nepal</span><h1>My trips</h1></div><button>○</button></header>
      <div className="trip-tabs"><b>Upcoming</b><span>Completed</span><span>Drafts</span></div>
      <article className="featured-trip">
        <img src="https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85" alt="" />
        <div className="trip-title"><h2>Morang<br/>weekend</h2><span>Oct 12–14</span></div>
        <div className="trip-summary"><div className="mini-map">⌁<i>●</i><i>●</i></div><div><b>Trip readiness</b><strong>3/5</strong><div className="bar"><i /></div><span>NPR 12,000</span></div></div>
        <button>View trip</button>
      </article>
      <h3>Completed</h3>
      <article className="compact-trip"><div>Biratnagar<br/>walk</div><b>✓</b></article>
      <h3>Draft</h3>
      <article className="compact-trip draft"><div>Danda Bazar<br/>escape</div><b>›</b></article>
    </div>
  );
}

async function ReferenceContent({ params }: Props) {
  const { variant, screen } = await params;
  const laptop = variant === "laptop";
  const validScreen = screens.includes(screen) ? screen : "home";
  return (
    <main className={`reference-page ${variant}`}>
      <div className="reference-frame">
        {laptop && <BottomNav screen={validScreen} laptop />}
        {validScreen === "home" && <HomeScreen />}
        {validScreen === "explore" && <ExploreScreen />}
        {validScreen === "plan" && <PlanScreen />}
        {validScreen === "guide" && <GuideScreen />}
        {validScreen === "trips" && <TripsScreen />}
        {!laptop && <BottomNav screen={validScreen} laptop={false} />}
      </div>
    </main>
  );
}

export default function ReferencePage(props: Props) {
  return (
    <Suspense fallback={<main className="reference-page">Loading reference…</main>}>
      <ReferenceContent {...props} />
    </Suspense>
  );
}
