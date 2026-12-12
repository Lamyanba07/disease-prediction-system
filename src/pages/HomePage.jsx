import React from "react";
import { Link } from "react-router-dom";

/**
 * Disease Prediction System using ML with Pharmacy Integration
 * Home / landing page — sits before the 3-step flow.
 *
 * Requires react-router-dom (npm install react-router-dom) and should be
 * wired up in App.jsx alongside SymptomIntakePage, e.g.:
 *
 *   import { BrowserRouter, Routes, Route } from "react-router-dom";
 *   import HomePage from "./pages/HomePage";
 *   import SymptomIntakePage from "./pages/SymptomIntakePage";
 *
 *   <BrowserRouter>
 *     <Routes>
 *       <Route path="/" element={<HomePage />} />
 *       <Route path="/symptom-intake" element={<SymptomIntakePage />} />
 *     </Routes>
 *   </BrowserRouter>
 */

export default function HomePage() {
  return (
    <div className="dps-home">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&display=swap');

        .dps-home {
          --paper: #F3F5F1;
          --card: #FFFFFF;
          --ink: #16241F;
          --ink-soft: #52655D;
          --ink-faint: #8B978F;
          --teal: #2F6F62;
          --teal-deep: #1E4A40;
          --teal-wash: #E4EEEA;
          --red: #C1443D;
          --red-wash: #F7E7E5;
          --line: #DBE1DC;
          font-family: 'IBM Plex Sans', system-ui, sans-serif;
          background: var(--paper);
          color: var(--ink);
          min-height: 100vh;
        }
        .dps-home *, .dps-home *::before, .dps-home *::after { box-sizing: border-box; }

        /* ---- Nav ---- */
        .dps-home-nav {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 20px 32px;
          border-bottom: 2px solid var(--ink);
        }
        .dps-home-brand {
          display: flex;
          align-items: center;
          gap: 10px;
          font-family: 'Archivo', sans-serif;
          font-weight: 800;
          font-size: 17px;
          letter-spacing: -0.01em;
        }
        .dps-home-brand .mark {
          width: 26px;
          height: 26px;
          border-radius: 5px;
          background: var(--teal);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .dps-home-brand .mark svg { width: 15px; height: 15px; }
        .dps-home-links {
          display: flex;
          gap: 28px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 12.5px;
          letter-spacing: 0.03em;
        }
        .dps-home-links a {
          color: var(--ink-soft);
          text-decoration: none;
          padding-bottom: 3px;
          border-bottom: 1.5px solid transparent;
        }
        .dps-home-links a:hover { color: var(--ink); border-color: var(--teal); }

        /* ---- Hero ---- */
        .dps-hero {
          max-width: 900px;
          margin: 0 auto;
          padding: 80px 24px 60px;
          text-align: center;
        }
        .dps-hero-eyebrow {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--teal-deep);
          margin: 0 0 18px;
        }
        .dps-hero h1 {
          font-family: 'Archivo', sans-serif;
          font-weight: 800;
          font-size: clamp(34px, 6vw, 56px);
          line-height: 1.05;
          letter-spacing: -0.015em;
          margin: 0 0 20px;
        }
        .dps-hero h1 span { color: var(--teal); }
        .dps-hero p {
          font-size: 16px;
          color: var(--ink-soft);
          max-width: 56ch;
          margin: 0 auto 34px;
          line-height: 1.55;
        }
        .dps-hero-cta {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 13.5px;
          font-weight: 600;
          letter-spacing: 0.02em;
          padding: 15px 26px;
          border-radius: 4px;
          background: var(--ink);
          color: #fff;
          text-decoration: none;
          transition: background 0.15s ease;
        }
        .dps-hero-cta:hover { background: var(--teal-deep); }
        .dps-hero-note {
          margin-top: 14px;
          font-size: 12px;
          color: var(--ink-faint);
          font-family: 'IBM Plex Mono', monospace;
        }

        .dps-hero-secondary {
          margin-top: 10px;
          font-size: 12.5px;
          color: var(--ink-faint);
        }
        .dps-hero-secondary a {
          color: var(--ink-soft);
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .dps-hero-secondary a:hover { color: var(--teal-deep); }

        /* ---- Pulse divider (signature motif, echoes the intake page) ---- */
        .dps-pulse {
          max-width: 640px;
          margin: 44px auto 0;
          height: 44px;
        }
        .dps-pulse svg { width: 100%; height: 100%; display: block; }

        /* ---- Steps preview ---- */
        .dps-flow {
          max-width: 980px;
          margin: 0 auto;
          padding: 0 24px 90px;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 18px;
        }
        @media (max-width: 760px) {
          .dps-flow { grid-template-columns: 1fr; }
        }
        .dps-flow-card {
          background: var(--card);
          border: 1.5px solid var(--line);
          border-radius: 6px;
          padding: 26px 22px;
          position: relative;
        }
        .dps-flow-card.active { border-color: var(--teal); }
        .dps-flow-num {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          color: var(--ink-faint);
          letter-spacing: 0.08em;
          margin-bottom: 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .dps-flow-card.active .dps-flow-num { color: var(--teal-deep); }
        .dps-flow-tag {
          background: var(--teal-wash);
          color: var(--teal-deep);
          font-size: 10px;
          padding: 3px 8px;
          border-radius: 10px;
          font-weight: 600;
        }
        .dps-flow-card h3 {
          font-family: 'Archivo', sans-serif;
          font-weight: 700;
          font-size: 18px;
          margin: 0 0 8px;
        }
        .dps-flow-card p {
          font-size: 13.5px;
          color: var(--ink-soft);
          line-height: 1.5;
          margin: 0;
        }

        /* ---- Footer ---- */
        .dps-home-foot {
          border-top: 2px solid var(--ink);
          padding: 24px 32px;
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 8px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11.5px;
          color: var(--ink-faint);
        }
      `}</style>

      <nav className="dps-home-nav">
        <div className="dps-home-brand">
          <span className="mark">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M2 12h5l2-7 4 14 2-7h7" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </span>
          Disease Prediction System
        </div>
        <div className="dps-home-links">
          <a href="#flow">How it works</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </div>
      </nav>

            <header className="dps-hero">
        <p className="dps-hero-eyebrow">ML-Based Diagnosis · Pharmacy Integration</p>
        <h1>Know what's going on <span>before you see a doctor.</span></h1>
        <p>
          Answer a few guided questions and get an ML-based prediction of likely
          conditions, along with suggested medicine and nearby pharmacies stocking
          it — all in one flow.
        </p>
        <Link to="/interactive" className="dps-hero-cta">
          Start Guided Check →
        </Link>
        <p className="dps-hero-note">Takes about 2 minutes · No account needed</p>

        <div className="dps-pulse" aria-hidden="true">
          <svg viewBox="0 0 640 44" preserveAspectRatio="none">
            <path
              d="M0,22 L120,22 L145,22 L160,4 L175,40 L190,22 L215,22 L640,22"
              fill="none"
              stroke="#2F6F62"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </header>

      <section className="dps-flow" id="flow">
        <div className="dps-flow-card active">
          <div className="dps-flow-num">01 <span className="dps-flow-tag">Start here</span></div>
          <h3>Log your symptoms</h3>
          <p>Search and select what you're experiencing — the more you add, the sharper the prediction.</p>
        </div>
        <div className="dps-flow-card">
          <div className="dps-flow-num">02</div>
          <h3>Get a prediction</h3>
          <p>Our model matches your symptoms against a trained clinical dataset to surface likely conditions.</p>
        </div>
        <div className="dps-flow-card">
          <div className="dps-flow-num">03</div>
          <h3>Find nearby pharmacy</h3>
          <p>See suggested pharmacies near you (within 5km).</p>
        </div>
      </section>


    </div>
  );
}