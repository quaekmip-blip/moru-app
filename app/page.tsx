"use client";

import {
  Compass,
  Heart,
  Home as HomeIcon,
  Map,
  MapPin,
  Navigation,
  Search,
  Sparkles,
  Luggage,
  UserRound,
  Utensils,
  Waves,
  Mountain,
  Trees,
} from "lucide-react";
import { motion } from "motion/react";

const destinations = [
  {
    name: "Betana Wetland",
    area: "Belbari",
    type: "Nature",
    image: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85",
  },
  {
    name: "Raja Rani Lake",
    area: "Letang",
    type: "Lake",
    image: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=85",
  },
  {
    name: "Letang",
    area: "Morang",
    type: "Culture",
    image: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=85",
  },
];

const categories = [
  { name: "Nature", icon: Trees, tone: "green" },
  { name: "Lakes", icon: Waves, tone: "blue" },
  { name: "Food", icon: Utensils, tone: "orange" },
  { name: "Hikes", icon: Mountain, tone: "purple" },
];

const navItems = [
  { label: "Home", icon: HomeIcon },
  { label: "Explore", icon: Compass },
  { label: "Plan", icon: Sparkles },
  { label: "Map", icon: Map },
  { label: "My Trips", icon: Luggage },
];

export default function Home() {
  return (
    <div className="app-shell">
      <aside className="desktop-sidebar" aria-label="Primary navigation">
        <div className="brand-mark">M</div>
        <nav>
          {navItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <button className={`side-nav-item ${index === 0 ? "active" : ""}`} key={item.label} title={item.label}>
                <Icon size={20} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <button className="side-profile" title="Profile" aria-label="Open profile">
          <UserRound size={20} />
        </button>
      </aside>

      <main className="app-main">
        <header className="mobile-header">
          <div className="brand-lockup"><div className="brand-mark small">M</div><span>Moru</span></div>
          <button className="profile-button" aria-label="Open profile"><UserRound size={19} /></button>
        </header>

        <div className="content">
          <section className="top-row">
            <div>
              <p className="eyebrow">Morang, Nepal</p>
              <h1>Where to next?</h1>
            </div>
            <button className="weather-chip" aria-label="Current weather"><span>24°</span></button>
          </section>

          <label className="search-box">
            <Search size={19} />
            <input aria-label="Search destinations" placeholder="Search places, stays or experiences" />
            <button type="button" aria-label="Use my location"><Navigation size={18} /></button>
          </label>

          <motion.section
            className="featured-card"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <div className="featured-image" style={{ backgroundImage: `url(${destinations[0].image})` }}>
              <button className="save-button" aria-label="Save Betana Wetland"><Heart size={18} /></button>
              <div className="featured-copy">
                <span>Today&apos;s pick</span>
                <h2>Betana Wetland</h2>
                <p><MapPin size={13} /> Belbari · Nature</p>
              </div>
            </div>
          </motion.section>

          <section className="section-block">
            <div className="section-heading">
              <h2>Discover</h2>
              <button>See all</button>
            </div>
            <div className="category-row">
              {categories.map((category) => {
                const Icon = category.icon;
                return (
                  <button className="category-item" key={category.name}>
                    <span className={`category-icon ${category.tone}`}><Icon size={21} /></span>
                    <span>{category.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="section-block">
            <div className="section-heading">
              <h2>Popular nearby</h2>
              <button>View map</button>
            </div>
            <div className="destination-row">
              {destinations.map((destination, index) => (
                <motion.article className="destination-card" key={destination.name} whileTap={{ scale: 0.98 }}>
                  <div className="destination-photo" style={{ backgroundImage: `url(${destination.image})` }}>
                    {index === 0 && <span className="distance-badge">12 km</span>}
                    <button aria-label={`Save ${destination.name}`}><Heart size={17} /></button>
                  </div>
                  <h3>{destination.name}</h3>
                  <p>{destination.area} · {destination.type}</p>
                </motion.article>
              ))}
            </div>
          </section>

          <section className="continue-card">
            <div className="route-dots"><i /><i /><i /></div>
            <div>
              <span>Continue planning</span>
              <h2>Morang weekend</h2>
              <p>Day 1 · 3 stops</p>
            </div>
            <button aria-label="Continue Morang weekend">›</button>
          </section>

          <section className="assistant-card">
            <div className="assistant-orb"><Sparkles size={20} /></div>
            <div><strong>Moru Assistant</strong><p>Coming soon · contextual trip help</p></div>
          </section>
        </div>
      </main>

      <nav className="bottom-nav" aria-label="Primary navigation">
        {navItems.map((item, index) => {
          const Icon = item.icon;
          return (
            <button className={index === 0 ? "active" : ""} key={item.label}>
              <Icon size={21} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
