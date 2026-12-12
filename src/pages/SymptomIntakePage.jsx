import PharmacyFinder from "../components/PharmacyFinder";
import React, { useState, useMemo, useRef, useEffect } from "react";
/**
 * Disease Prediction System using ML with Pharmacy Integration
 * Page 1 of 3 — Symptom Intake (DDXPlus-based structured Q&A)
 */
const API_BASE = "http://localhost:5000";
const SEARCH_ALIASES = {
  E_173: { label: "Heartburn / acid reflux", aliases: ["acid reflux", "acid", "heartburn", "reflux", "sour taste", "bitter taste", "acid coming up", "burning in stomach", "burning up throat"] },
  E_215: { label: "Symptoms worse after eating", aliases: ["worse after eating", "after eating", "after meals", "after meal", "eating makes it worse", "food makes it worse"] },
  E_217: { label: "Symptoms worse when lying down", aliases: ["worse lying down", "worse when lying down", "lying down makes it worse", "better sitting up"] },
  E_201: { label: "Cough", aliases: ["coughing", "cough"] },
  E_91: { label: "Fever", aliases: ["temperature", "high temperature", "feverish", "hot"] },
  E_97: { label: "Sore throat", aliases: ["throat pain", "painful throat", "scratchy throat"] },
  E_65: { label: "Difficulty swallowing", aliases: ["trouble swallowing", "pain swallowing", "painful swallowing", "swallowing difficulty", "can't swallow"] },
  E_181: { label: "Runny or stuffy nose", aliases: ["runny nose", "blocked nose", "stuffy nose", "nasal congestion", "congested nose"] },
  E_89: { label: "Fatigue", aliases: ["tired", "tiredness", "exhausted", "lack of energy", "low energy", "not rested"] },
  E_88: { label: "Severe fatigue", aliases: ["extreme fatigue", "severe fatigue", "too tired to function", "too tired to do anything", "stuck in bed"] },
  E_66: { label: "Shortness of breath", aliases: ["breathlessness", "difficulty breathing", "trouble breathing", "can't catch my breath", "hard to breathe"] },
  E_14: { label: "Chest pain at rest", aliases: ["chest pain", "pain in chest", "chest discomfort"] },
  E_148: { label: "Nausea", aliases: ["feeling sick", "feel like vomiting", "queasy"] },
  E_211: { label: "Repeated vomiting", aliases: ["vomiting", "vomited several times", "throwing up", "threw up repeatedly"] },
  E_214: { label: "Wheezing", aliases: ["wheeze", "wheezing sound", "whistling when breathing"] },
  E_155: { label: "Fast or pounding heartbeat", aliases: ["racing heart", "fast heartbeat", "heart racing", "palpitations", "pounding heart"] },
  E_175: { label: "Body aches and fatigue", aliases: ["body aches", "muscle aches", "aches all over", "general body pain"] },
};
function normalizeSearchText(value) {
  return value.toLowerCase().trim().replace(/\s+/g, " ");
}
export default function SymptomIntakePage() {
  const [query, setQuery] = useState("");
  const [patientName, setPatientName] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("");
  const inputRef = useRef(null);
  const [evidenceOptions, setEvidenceOptions] = useState([]);
  const [selectedEvidences, setSelectedEvidences] = useState([]);
  const [excludedEvidences, setExcludedEvidences] = useState([]);
  const [activeQuestion, setActiveQuestion] = useState(null);
  const [backendConnected, setBackendConnected] = useState(null);
  const [predicting, setPredicting] = useState(false);
  const [predictionResult, setPredictionResult] = useState(null);
  const [predictionError, setPredictionError] = useState(null);
  const [showPrediction, setShowPrediction] = useState(false);
  const [showPharmacy, setShowPharmacy] = useState(false);
  useEffect(() => {
    fetch(`${API_BASE}/api/symptoms`)
      .then((res) => {
        if (!res.ok) throw new Error("bad response");
        return res.json();
      })
      .then((data) => {
        setEvidenceOptions(data);
        setBackendConnected(true);
      })
      .catch(() => setBackendConnected(false));
  }, []);
  const filtered = useMemo(() => {
    const q = normalizeSearchText(query);
    if (!q) return [];
    const askedCodes = new Set([
      ...selectedEvidences.map((e) => e.code),
      ...excludedEvidences.map((e) => e.code),
    ]);
    const results = evidenceOptions
      .filter((o) => !askedCodes.has(o.code))
      .map((o) => {
        const question = normalizeSearchText(o.question);
        const alias = SEARCH_ALIASES[o.code];
        const aliasMatches = alias?.aliases?.filter((a) => normalizeSearchText(a).includes(q) || q.includes(normalizeSearchText(a))) || [];
        const directMatch = question.includes(q);
        if (!directMatch && aliasMatches.length === 0) return null;
        return {
          ...o,
          friendlyLabel: alias?.label || o.question,
          searchMatch: aliasMatches.length > 0 ? "friendly" : "dataset",
          score: aliasMatches.length > 0 ? 2 : 1,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score || a.friendlyLabel.localeCompare(b.friendlyLabel))
      .slice(0, 7);
    return results;
  }, [query, selectedEvidences, excludedEvidences, evidenceOptions]);
  function handlePickQuestion(evidence) {
    setQuery("");
    setActiveQuestion(evidence);
  }
  function confirmBinaryValue(evidence, answer) {
  // Remove any previous answer for this evidence
  setSelectedEvidences((prev) =>
    prev.filter((e) => e.code !== evidence.code)
  );
  setExcludedEvidences((prev) =>
    prev.filter((e) => e.code !== evidence.code)
  );
  if (answer === "yes") {
    setSelectedEvidences((prev) => [
      ...prev,
      {
        code: evidence.code,
        displayLabel: `${evidence.friendlyLabel || evidence.question} — Yes`,
        evidenceCode: evidence.code,
      },
    ]);
  } else {
    setExcludedEvidences((prev) => [
      ...prev,
      {
        code: evidence.code,
        displayLabel: `${evidence.friendlyLabel || evidence.question} — No`,
        evidenceCode: evidence.code,
      },
    ]);
  }
  setActiveQuestion(null);
  setQuery("");
  inputRef.current?.focus();
}
  function confirmCategoricalValue(evidence, valueCode, valueLabel) {
    const evidenceCode = `${evidence.code}_@_${valueCode}`;
    if (selectedEvidences.some((e) => e.evidenceCode === evidenceCode)) return;
    setSelectedEvidences((prev) => [
      ...prev,
      { code: evidence.code, displayLabel: `${evidence.question} — ${valueLabel}`, evidenceCode },
    ]);
  }
  function confirmNumericValue(evidence, numValue) {
    const evidenceCode = `${evidence.code}_@_${numValue}`;
    setSelectedEvidences((prev) => [
      ...prev.filter((e) => e.code !== evidence.code),
      { code: evidence.code, displayLabel: `${evidence.question} — ${numValue}`, evidenceCode },
    ]);
    setActiveQuestion(null);
  }
  function removeEvidence(evidenceCode) {
    setSelectedEvidences((prev) => prev.filter((e) => e.evidenceCode !== evidenceCode));
    setExcludedEvidences((prev) => prev.filter((e) => e.evidenceCode !== evidenceCode));
    setPredictionResult(null);
    setShowPrediction(false);
  }
  async function handleContinue() {
    setPredictionError(null);
    setPredictionResult(null);
    setShowPrediction(false);
    if (backendConnected === false) {
      setPredictionError(
        "Can't reach the prediction backend at " + API_BASE + " — make sure app.py is running."
      );
      return;
    }
    setPredicting(true);
    try {
      const res = await fetch(`${API_BASE}/api/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          age: age ? Number(age) : null,
          sex,
          evidences: selectedEvidences.map((e) => e.evidenceCode),
        }),
      });
      if (!res.ok) throw new Error("Prediction request failed");
      const data = await res.json();
      setPredictionResult(data);
      setShowPrediction(true);
    } catch (err) {
      setPredictionError("Something went wrong reaching the prediction backend.");
    } finally {
      setPredicting(false);
    }
  }
  const canContinue = selectedEvidences.length >= 3;
  const reportPositive = selectedEvidences.map((e) => ({
    question: String(e.displayLabel || e.question || "").replace(/ — (Yes|No)$/, ""),
    answer: "Yes",
  }));
  const reportNegative = excludedEvidences.map((e) => ({
    question: String(e.displayLabel || e.question || "").replace(/ — (Yes|No)$/, ""),
    answer: "No",
  }));
  const reportAnswers = [...reportPositive, ...reportNegative];
  const positiveNames = reportPositive.map((x) => x.question).filter(Boolean);
  const negativeNames = reportNegative.map((x) => x.question).filter(Boolean);
  const reportNarrative = (() => {
    const parts = [];
    if (positiveNames.length) parts.push(`The patient reported ${positiveNames.join(", ")}.`);
    if (negativeNames.length) parts.push(`The patient denied ${negativeNames.join(", ")}.`);
    return parts.join(" ") || "No symptom findings were recorded.";
  })();
  function escapeReportHtml(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function downloadPatientReport() {
    const disease = predictionResult?.predicted_disease || "Not available";
    const probability = predictionResult?.differential_diagnosis?.[0]?.probability;
    const diseaseDescription = predictionResult?.description || "No description available.";
    const rows = reportAnswers.map((a, i) => `<tr><td>${String(i + 1).padStart(2, "0")}</td><td>${escapeReportHtml(a.question)}</td><td>${escapeReportHtml(a.answer)}</td></tr>`).join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Patient Report</title><style>body{font-family:Arial,sans-serif;max-width:820px;margin:40px auto;color:#16241f;line-height:1.5;padding:0 24px}h1{margin-bottom:4px}h2{margin-top:28px;font-size:16px;text-transform:uppercase;letter-spacing:.08em}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:8px;border-bottom:1px solid #ddd}th{font-size:12px;text-transform:uppercase} .result{background:#e4eeea;padding:16px;border:1px solid #2f6f62}.note{font-size:12px;color:#52655d;margin-top:28px}</style></head><body><p>Clinical Intake Report</p><h1>Patient Report</h1><p><strong>Name:</strong> ${escapeReportHtml(patientName || "Not provided")} &nbsp; <strong>Age:</strong> ${escapeReportHtml(age || "Not provided")} &nbsp; <strong>Sex:</strong> ${escapeReportHtml(sex === "F" ? "Female" : sex === "M" ? "Male" : "Not provided")}</p><h2>Current symptom history</h2><p>${escapeReportHtml(reportNarrative)}</p><h2>Preliminary screening result</h2><div class="result"><strong>${escapeReportHtml(disease)}</strong><p>Model probability: ${probability != null ? `${(probability * 100).toFixed(1)}%` : "Not available"}</p><p>${escapeReportHtml(diseaseDescription)}</p></div><h2>Clinical information collected</h2><table><thead><tr><th>#</th><th>Finding / response</th><th>Answer</th></tr></thead><tbody>${rows || '<tr><td colspan="3">No clinical information was recorded.</td></tr>'}</tbody></table><p class="note">This report summarizes information provided by the patient and the output of the screening system. The preliminary screening result is not a confirmed diagnosis. Clinical history, physical examination and appropriate diagnostic investigations should be considered by a qualified healthcare professional before making a diagnosis or treatment decision.</p></body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `patient-report-${(patientName || "report").trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "report"}.html`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }
  function printPatientReport() { window.print(); }
  return (
    <div className="dps-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&display=swap');
        .dps-root {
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
          padding: 32px 24px 64px;
          box-sizing: border-box;
        }
        .dps-root *, .dps-root *::before, .dps-root *::after { box-sizing: border-box; }
        .dps-shell { max-width: 1080px; margin: 0 auto; }
        .dps-masthead {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: nowrap;
          border-bottom: 2px solid var(--ink);
          padding-bottom: 18px;
          margin-bottom: 8px;
        }
        .dps-masthead > div:first-child {
          flex: 1 1 auto;
          min-width: 0;
        }
        .dps-eyebrow {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--teal-deep);
          margin: 0 0 6px;
        }
        .dps-title {
          font-family: 'Archivo', sans-serif;
          font-weight: 800;
          font-size: clamp(28px, 4vw, 40px);
          letter-spacing: -0.01em;
          margin: 0;
          line-height: 1.05;
        }
        .dps-title span { color: var(--teal); }
        .dps-subtitle {
          font-size: 13.5px;
          color: var(--ink-soft);
          margin: 8px 0 0;
          max-width: 46ch;
        }
        .dps-subtitle-prediction {
          max-width: none;
          white-space: nowrap;
        }
        .dps-stepper {
          display: flex;
          flex: 0 0 auto;
          gap: 10px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11.5px;
          margin-top: 0;
        }
        .dps-step {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 7px 12px;
          border: 1.5px solid var(--line);
          border-radius: 3px;
          color: var(--ink-faint);
          background: var(--card);
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .dps-step:hover {
          border-color: var(--teal);
          color: var(--teal-deep);
          background: var(--teal-wash);
          transform: translateY(-1px);
        }
        .dps-step.active {
          border-color: var(--teal);
          color: var(--teal-deep);
          background: var(--teal-wash);
          font-weight: 600;
        }
        .dps-step .n { font-weight: 700; }
        .dps-back-link {
          margin-top: 12px;
          padding: 0;
          border: none;
          background: transparent;
          color: var(--teal-deep);
          font-family: 'IBM Plex Sans', system-ui, sans-serif;
          font-size: 13px;
          font-weight: 600;
          text-decoration: underline;
          text-underline-offset: 3px;
          cursor: pointer;
        }
        .dps-back-link:hover { color: var(--teal); }
        .dps-prediction-only {
          max-width: 940px;
          margin: 24px auto 0;
        }
        .dps-prediction-layout {
          display: grid;
          grid-template-columns: 0.72fr 1.28fr;
          gap: 18px;
          align-items: start;
        }
        .dps-history-card,
        .dps-prediction-panel {
          background: var(--teal-wash);
          border: 1.5px solid var(--teal);
          border-radius: 6px;
          padding: 20px 22px;
        }
        .dps-history-card {
          background: #fff;
          border-color: var(--line);
        }
        .dps-history-list { margin-top: 8px; }
        .dps-history-item {
          display: grid;
          grid-template-columns: 28px minmax(0, 1fr) auto;
          gap: 8px;
          align-items: start;
          padding: 10px 0;
          border-bottom: 1px solid var(--line);
          font-size: 12.5px;
        }
        .dps-history-item:last-child { border-bottom: none; }
        .dps-history-index {
          font-family: 'IBM Plex Mono', monospace;
          color: var(--ink-faint);
          font-size: 10px;
          padding-top: 2px;
        }
        .dps-history-question {
          color: var(--ink-soft);
          line-height: 1.45;
        }
        .dps-history-answer {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px;
          font-weight: 600;
          color: var(--teal-deep);
          background: var(--teal-wash);
          padding: 3px 7px;
          border-radius: 3px;
          white-space: nowrap;
        }
        .dps-history-answer.no {
          color: var(--red);
          background: var(--red-wash);
        }
        .dps-prediction-panel {
          min-width: 0;
          margin: 0 !important;
        }
        .dps-patient-report {
          max-width: 940px;
          margin: 18px auto 0;
          background: var(--card);
          border: 1.5px solid var(--line);
          border-radius: 6px;
          padding: 24px;
        }
        .dps-report-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 16px;
          padding-bottom: 14px;
          margin-bottom: 18px;
          border-bottom: 1px solid var(--line);
        }
        @media (max-width: 900px) {
          .dps-masthead { flex-wrap: wrap; }
          .dps-stepper { width: 100%; }
        }
        .dps-report-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        .dps-report-action { border: 1px solid var(--teal); background: var(--teal-deep); color: white; padding: 8px 11px; border-radius: 4px; font: 600 11px 'IBM Plex Mono', monospace; cursor: pointer; }
        .dps-report-action.secondary { background: white; color: var(--teal-deep); }
        .dps-report-action:hover { opacity: .88; }
        @media print { .dps-root { background: white !important; padding: 0 !important; } .dps-masthead, .dps-prediction-layout, .dps-report-actions { display: none !important; } .dps-patient-report { max-width: none !important; border: none !important; margin: 0 !important; } }
        .dps-report-title {
          font-family: 'Archivo', sans-serif;
          font-size: 22px;
          margin: 3px 0 5px;
          color: var(--ink);
        }
        .dps-report-subtitle {
          margin: 0;
          color: var(--ink-soft);
          font-size: 12px;
        }
        .dps-report-section { margin-top: 20px; }
        .dps-report-section:first-of-type { margin-top: 0; }
        .dps-report-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px;
        }
        .dps-report-meta {
          border: 1px solid var(--line);
          padding: 11px 12px;
          border-radius: 4px;
          background: #fafcf9;
        }
        .dps-report-meta-label {
          display: block;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 9px;
          text-transform: uppercase;
          letter-spacing: .08em;
          color: var(--ink-faint);
          margin-bottom: 4px;
        }
        .dps-report-meta-value { font-size: 13px; color: var(--ink); }
        .dps-report-narrative {
          font-size: 13px;
          line-height: 1.65;
          color: var(--ink-soft);
          margin: 0;
        }
        .dps-report-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
          margin-top: 8px;
        }
        .dps-report-table th {
          text-align: left;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 9px;
          text-transform: uppercase;
          letter-spacing: .08em;
          color: var(--ink-faint);
          padding: 8px 0;
          border-bottom: 1px solid var(--line);
        }
        .dps-report-table td {
          padding: 9px 0;
          border-bottom: 1px solid var(--line);
          color: var(--ink-soft);
          vertical-align: top;
        }
        .dps-report-table td:first-child { width: 34px; color: var(--ink-faint); font-family: 'IBM Plex Mono', monospace; font-size: 10px; }
        .dps-report-table td:last-child { width: 80px; text-align: right; font-family: 'IBM Plex Mono', monospace; font-weight: 600; }
        .dps-report-yes { color: var(--teal-deep) !important; }
        .dps-report-no { color: var(--red) !important; }
        .dps-report-screening {
          background: var(--teal-wash);
          border: 1px solid #b9d3ca;
          border-radius: 5px;
          padding: 15px;
        }
        .dps-report-screening-name {
          font-family: 'Archivo', sans-serif;
          font-size: 19px;
          font-weight: 700;
          color: var(--teal-deep);
          margin: 4px 0 6px;
        }
        .dps-report-screening p { margin: 0; font-size: 12px; line-height: 1.55; color: var(--ink-soft); }
        .dps-report-note {
          margin: 0;
          padding: 12px 14px;
          border-left: 3px solid var(--teal);
          background: #fafcf9;
          color: var(--ink-soft);
          font-size: 11.5px;
          line-height: 1.55;
        }
        @media (max-width: 700px) {
          .dps-report-grid { grid-template-columns: 1fr; }
          .dps-patient-report { padding: 18px; }
          .dps-report-header { flex-direction: column; }
        }
        @media (max-width: 820px) {
          .dps-prediction-layout { grid-template-columns: 1fr; }
        }
        .dps-grid {
          display: grid;
          grid-template-columns: 1.15fr 0.85fr;
          gap: 22px;
          margin-top: 26px;
        }
        @media (max-width: 860px) {
          .dps-grid { grid-template-columns: 1fr; }
        }
        .dps-card {
          background: var(--card);
          border: 1.5px solid var(--line);
          border-radius: 6px;
          padding: 24px;
        }
        .dps-section-label {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10.5px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--ink-faint);
          margin: 0 0 14px;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .dps-section-label::after {
          content: '';
          flex: 1;
          height: 1px;
          background: var(--line);
        }
        .dps-field-row {
          display: grid;
          grid-template-columns: 1.4fr 0.7fr 0.9fr;
          gap: 12px;
          margin-bottom: 22px;
        }
        @media (max-width: 520px) {
          .dps-field-row { grid-template-columns: 1fr; }
        }
        .dps-field label {
          display: block;
          font-size: 11.5px;
          color: var(--ink-soft);
          margin-bottom: 5px;
          font-weight: 500;
        }
        .dps-field input, .dps-field select {
          width: 100%;
          border: 1.5px solid var(--line);
          border-radius: 4px;
          padding: 9px 10px;
          font-size: 14px;
          font-family: inherit;
          color: var(--ink);
          background: var(--paper);
        }
        .dps-field input:focus, .dps-field select:focus,
        .dps-search input:focus {
          outline: none;
          border-color: var(--teal);
          background: #fff;
        }
        .dps-search { position: relative; margin-bottom: 6px; }
        .dps-search input {
          width: 100%;
          border: 1.5px solid var(--ink);
          border-radius: 4px;
          padding: 13px 14px;
          font-size: 15px;
          font-family: inherit;
          background: #fff;
        }
        .dps-search-hint {
          font-size: 11.5px;
          color: var(--ink-faint);
          margin: 7px 2px 20px;
        }
        .dps-suggestions {
          position: absolute;
          top: calc(100% + 6px);
          left: 0;
          right: 0;
          background: #fff;
          border: 1.5px solid var(--line);
          border-radius: 4px;
          overflow: hidden;
          z-index: 5;
          box-shadow: 0 8px 22px rgba(22,36,31,0.08);
        }
        .dps-suggestion {
          width: 100%;
          text-align: left;
          background: none;
          border: none;
          padding: 10px 14px;
          font-size: 13.5px;
          font-family: inherit;
          color: var(--ink);
          cursor: pointer;
          border-bottom: 1px solid var(--line);
        }
        .dps-suggestion:last-child { border-bottom: none; }
        .dps-suggestion:hover { background: var(--teal-wash); color: var(--teal-deep); }
        .dps-suggestion-main { display: flex; justify-content: space-between; align-items: center; gap: 18px; }
        .dps-suggestion-copy { min-width: 0; }
        .dps-suggestion-label { font-weight: 600; color: var(--ink); }
        .dps-suggestion-question { margin-top: 3px; font-size: 11.5px; line-height: 1.45; color: var(--ink-faint); }
        .dps-suggestion-action { flex: 0 0 auto; color: var(--teal-deep); font-size: 12px; font-weight: 600; }
        .dps-suggestion:hover .dps-suggestion-label { color: var(--teal-deep); }
        .dps-subquestion {
          border: 1.5px solid var(--teal);
          background: var(--teal-wash);
          border-radius: 6px;
          padding: 16px 18px;
          margin-bottom: 20px;
        }
        .dps-subquestion-title {
          font-weight: 600;
          font-size: 14px;
          color: var(--teal-deep);
          margin: 0 0 12px;
        }
        .dps-binary-actions {
          display: flex;
          gap: 10px;
          margin-top: 14px;
        }
        .dps-answer-button {
          flex: 1;
          padding: 11px 16px;
          border-radius: 4px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          border: 1.5px solid var(--line);
          background: #fff;
          transition: all 0.15s ease;
        }
        .dps-answer-button.yes {
          color: var(--teal-deep);
          border-color: var(--teal);
        }
        .dps-answer-button.yes:hover {
          background: var(--teal);
          color: #fff;
        }
        .dps-answer-button.no {
          color: var(--red);
          border-color: var(--red);
        }
        .dps-answer-button.no:hover {
          background: var(--red);
          color: #fff;
        }
        .dps-subquestion input {
          width: 100%;
          border: 1.5px solid var(--line);
          border-radius: 4px;
          padding: 9px 10px;
          font-size: 14px;
          font-family: inherit;
          background: #fff;
        }
        .dps-subquestion-cancel {
          margin-top: 12px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11.5px;
          background: none;
          border: none;
          color: var(--ink-soft);
          text-decoration: underline;
          cursor: pointer;
          padding: 0;
        }
        .dps-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          min-height: 40px;
        }
        .dps-chip {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          background: var(--teal-wash);
          color: var(--teal-deep);
          border: 1px solid #c3dbd4;
          border-radius: 20px;
          padding: 6px 8px 6px 13px;
          font-size: 13px;
          font-weight: 500;
        }
        .dps-chip-no {
          background: var(--red-wash);
          color: var(--red);
          border-color: #e7c5c2;
        }
        .dps-chip-no button {
          color: var(--red);
          background: rgba(193,68,61,0.10);
        }
        .dps-chip-no button:hover {
          background: var(--red);
          color: #fff;
        }
        .dps-chip button {
          border: none;
          background: rgba(30,74,64,0.12);
          color: var(--teal-deep);
          width: 18px;
          height: 18px;
          border-radius: 50%;
          font-size: 12px;
          line-height: 1;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .dps-chip button:hover { background: var(--red); color: #fff; }
        .dps-empty-note {
          font-size: 13px;
          color: var(--ink-faint);
          font-style: italic;
        }
        .dps-continue-row {
          margin-top: 24px;
          display: flex;
          align-items: center;
          gap: 14px;
          flex-wrap: wrap;
        }
        .dps-continue {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 13px;
          font-weight: 600;
          letter-spacing: 0.03em;
          padding: 13px 22px;
          border-radius: 4px;
          border: none;
          cursor: pointer;
          background: var(--ink);
          color: #fff;
          transition: background 0.15s ease;
        }
        .dps-continue:not(:disabled):hover { background: var(--teal-deep); }
        .dps-continue:disabled {
          background: var(--line);
          color: var(--ink-faint);
          cursor: not-allowed;
        }
        .dps-continue-note { font-size: 12px; color: var(--ink-faint); }
        .dps-result {
          margin-top: 20px;
          padding: 18px 20px;
          border: 1.5px solid var(--teal);
          background: var(--teal-wash);
          border-radius: 6px;
        }
        .dps-result-error {
          border-color: var(--red);
          background: var(--red-wash);
          color: var(--red);
          font-size: 13.5px;
        }
        .dps-ddx-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 13.5px;
          padding: 9px 0;
          border-bottom: 1px solid #c3dbd4;
          color: var(--ink);
        }
        .dps-ddx-item:last-child { border-bottom: none; }
        .dps-ddx-item:first-child {
          font-family: 'Archivo', sans-serif;
          font-weight: 800;
          font-size: 18px;
          color: var(--teal-deep);
        }
        .dps-ddx-item .idx {
          font-family: 'IBM Plex Mono', monospace;
          color: var(--ink-faint);
          margin-right: 8px;
          font-size: 11px;
        }
        .dps-vitals { display: flex; flex-direction: column; height: 100%; }
        .dps-vitals-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 4px;
        }
        .dps-vitals-count {
          font-family: 'Archivo', sans-serif;
          font-weight: 800;
          font-size: 36px;
          line-height: 1;
          color: var(--ink);
        }
        .dps-vitals-count small {
          font-family: 'IBM Plex Mono', monospace;
          font-weight: 500;
          font-size: 11px;
          color: var(--ink-faint);
          letter-spacing: 0.08em;
          text-transform: uppercase;
          display: block;
          margin-top: 4px;
        }
        .dps-vitals-status {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          padding: 5px 10px;
          border-radius: 3px;
          background: var(--red-wash);
          color: var(--red);
          font-weight: 600;
        }
        .dps-vitals-status.calm { background: var(--teal-wash); color: var(--teal-deep); }
        .dps-scope {
          background: #0F1B17;
          border-radius: 5px;
          padding: 14px 4px;
          margin: 14px 0 18px;
          overflow: hidden;
          position: relative;
        }
        .dps-scope svg { display: block; width: 100%; height: auto; }
        .dps-scope-grid {
          position: absolute;
          inset: 0;
          background-image:
            repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0 1px, transparent 1px 20px),
            repeating-linear-gradient(90deg, rgba(255,255,255,0.04) 0 1px, transparent 1px 20px);
          pointer-events: none;
        }
        .dps-prediction-panel {
          border: 1.5px solid var(--teal);
          background: var(--teal-wash);
          border-radius: 6px;
          padding: 20px;
          margin: 14px 0 18px;
        }
        .dps-side-disease {
          margin: 0 0 10px;
          font-family: 'Archivo', sans-serif;
          font-size: clamp(20px, 2vw, 28px);
          line-height: 1.15;
          color: var(--teal-deep);
        }
        .dps-side-description {
          margin: 0 0 20px;
          font-size: 13px;
          line-height: 1.6;
          color: var(--ink-soft);
        }
        .dps-history {
          margin-bottom: 22px;
        }
        .dps-history-list {
          display: flex;
          flex-direction: column;
        }
        .dps-history-item {
          display: grid;
          grid-template-columns: 34px 1fr auto;
          gap: 10px;
          align-items: center;
          padding: 9px 0;
          border-bottom: 1px solid #c3dbd4;
          font-size: 13px;
        }
        .dps-history-item:last-child { border-bottom: none; }
        .dps-history-index {
          font-family: 'IBM Plex Mono', monospace;
          color: var(--ink-faint);
          font-size: 10px;
        }
        .dps-history-question {
          color: var(--ink);
          line-height: 1.4;
        }
        .dps-history-answer {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          font-weight: 600;
          color: var(--teal-deep);
          background: var(--teal-wash);
          padding: 4px 8px;
          border-radius: 3px;
          white-space: nowrap;
        }
        .dps-history-answer.no {
          color: var(--red);
          background: var(--red-wash);
        }
        .dps-differential-label {
          margin-top: 18px;
        }
        .dps-side-differential {
          margin-top: 2px;
        }
        .dps-side-ddx-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 9px 0;
          border-bottom: 1px solid #c3dbd4;
          font-size: 13px;
          color: var(--ink);
        }
        .dps-side-ddx-item:last-child {
          border-bottom: none;
        }
        .dps-side-ddx-item:first-child {
          font-family: 'Archivo', sans-serif;
          font-weight: 700;
          font-size: 15px;
          color: var(--teal-deep);
        }
        .dps-side-ddx-item .idx {
          font-family: 'IBM Plex Mono', monospace;
          color: var(--ink-faint);
          margin-right: 8px;
          font-size: 10px;
        }
        .dps-side-ddx-item strong {
          white-space: nowrap;
          font-family: 'IBM Plex Mono', monospace;
        }
        .dps-symptom-tally {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .dps-tally-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 12.5px;
          padding: 7px 0;
          border-bottom: 1px solid var(--line);
          color: var(--ink-soft);
        }
        .dps-tally-item:last-child { border-bottom: none; }
        .dps-tally-item .idx {
          font-family: 'IBM Plex Mono', monospace;
          color: var(--ink-faint);
          margin-right: 8px;
          font-size: 11px;
        }
        .dps-tally-empty {
          font-size: 12.5px;
          color: var(--ink-faint);
          font-style: italic;
          padding: 10px 0;
        }
        .dps-vitals-foot {
          margin-top: 16px;
          font-size: 11px;
          color: var(--ink-faint);
          border-top: 1px solid var(--line);
          padding-top: 12px;
        }
      `}</style>
      <div className="dps-shell">
        <header className="dps-masthead">
          <div>
            <p className="dps-eyebrow">Disease Prediction System · ML + Pharmacy Integration</p>
            <h1 className="dps-title">
              {showPharmacy ? <>Find a nearby <span>pharmacy</span>.</> : showPrediction ? <>Your <span>prediction</span> is ready.</> : <>Tell us what you're <span>feeling</span>.</>}
            </h1>
            <p className={`dps-subtitle${showPrediction ? " dps-subtitle-prediction" : ""}`}>
              {showPharmacy
                ? "Search for pharmacies near your location. Listings may be incomplete or outdated."
                : showPrediction
                ? "Review the model's predicted disease and differential diagnosis."
                : "Search for a symptom or finding below. Some questions ask for a location, intensity, or type — answer what applies to you."}
            </p>
            <button
              type="button"
              className="dps-back-link"
              onClick={() => {
                if (showPharmacy) {
                  setShowPharmacy(false);
                  setShowPrediction(true);
                } else if (showPrediction) {
                  setShowPrediction(false);
                } else {
                  window.location.href = "/interactive";
                }
              }}
            >
              {showPharmacy ? "← Back to prediction" : showPrediction ? "← Back to symptoms" : "← Back to guided check"}
            </button>
          </div>
          <nav className="dps-stepper">
            <div
              className={`dps-step ${!showPrediction && !showPharmacy ? "active" : ""}`}
              onClick={() => {
                setShowPharmacy(false);
                setShowPrediction(false);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  setShowPharmacy(false);
                  setShowPrediction(false);
                }
              }}
            >
              <span className="n">01</span> Symptoms
            </div>
            <div
              className={`dps-step ${showPrediction && !showPharmacy ? "active" : ""}`}
              onClick={() => {
                if (predictionResult) {
                  setShowPharmacy(false);
                  setShowPrediction(true);
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && predictionResult) {
                  setShowPharmacy(false);
                  setShowPrediction(true);
                }
              }}
            >
              <span className="n">02</span> Prediction
            </div>
            <div
              className={`dps-step ${showPharmacy ? "active" : ""}`}
              onClick={() => {
                setShowPharmacy(true);
                setShowPrediction(false);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  setShowPharmacy(true);
                  setShowPrediction(false);
                }
              }}
              title="Find nearby pharmacies"
            >
              <span className="n">03</span> Pharmacy
            </div>
          </nav>
        </header>
        {showPharmacy ? (
          <main className="dps-prediction-only">
            <PharmacyFinder />
          </main>
        ) : showPrediction ? (
          <main className="dps-prediction-only">
            <div className="dps-prediction-layout">
              <section className="dps-history-card">
                <p className="dps-section-label">Questions answered</p>
                {([...selectedEvidences, ...excludedEvidences].length > 0) ? (
                  <div className="dps-history-list">
                    {[...selectedEvidences, ...excludedEvidences].map((e, i) => {
                      const isNo = excludedEvidences.some(
                        (x) => x.evidenceCode === e.evidenceCode
                      );
                      const parts = String(e.displayLabel || "").split(" — ");
                      const answer = parts.length > 1 ? parts.pop() : "Answered";
                      const question = parts.join(" — ");
                      return (
                        <div className="dps-history-item" key={`${e.evidenceCode}-${i}`}>
                          <span className="dps-history-index">
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <span className="dps-history-question">{question}</span>
                          <span className={`dps-history-answer ${isNo ? "no" : ""}`}>
                            {answer}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="dps-tally-empty">No findings recorded.</p>
                )}
              </section>
              <section className="dps-prediction-panel">
                {predictionResult && (
                  <>
                    <p className="dps-section-label">Predicted disease</p>
                    <h2 className="dps-side-disease">
                      {predictionResult.predicted_disease}
                    </h2>
                    <p className="dps-side-description">
                      {predictionResult.description}
                    </p>
                    <p className="dps-section-label dps-differential-label">
                      Differential diagnosis
                    </p>
                    <div className="dps-side-differential">
                      {predictionResult.differential_diagnosis.slice(0, 5).map((d, i) => (
                        <div key={d.disease} className="dps-side-ddx-item">
                          <span>
                            <span className="idx">{String(i + 1).padStart(2, "0")}</span>
                            {d.disease}
                          </span>
                          <strong>{(d.probability * 100).toFixed(1)}%</strong>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            </div>
            <section className="dps-patient-report">
              <div className="dps-report-header">
                <div>
                  <p className="dps-section-label">Clinical intake report</p>
                  <h2 className="dps-report-title">Patient Report</h2>
                  <p className="dps-report-subtitle">A concise summary for healthcare professional review.</p>
                </div>
                <div className="dps-report-actions">
                  <button type="button" className="dps-report-action" onClick={downloadPatientReport}>↓ Download report</button>
                  <button type="button" className="dps-report-action secondary" onClick={printPatientReport}>Print / Save PDF</button>
                </div>
              </div>
              <div className="dps-report-section">
                <p className="dps-section-label">Patient information</p>
                <div className="dps-report-grid">
                  <div className="dps-report-meta"><span className="dps-report-meta-label">Name</span><span className="dps-report-meta-value">{patientName || "Not provided"}</span></div>
                  <div className="dps-report-meta"><span className="dps-report-meta-label">Age</span><span className="dps-report-meta-value">{age || "Not provided"}</span></div>
                  <div className="dps-report-meta"><span className="dps-report-meta-label">Sex</span><span className="dps-report-meta-value">{sex === "F" ? "Female" : sex === "M" ? "Male" : "Not provided"}</span></div>
                </div>
              </div>
              <div className="dps-report-section">
                <p className="dps-section-label">Current symptom history</p>
                <p className="dps-report-narrative">{reportNarrative}</p>
              </div>
              {predictionResult && (
                <div className="dps-report-section">
                  <p className="dps-section-label">Preliminary screening result</p>
                  <div className="dps-report-screening">
                    <div className="dps-report-screening-name">{predictionResult.predicted_disease}</div>
                    <p><strong>Model probability:</strong> {predictionResult.differential_diagnosis?.[0] ? `${(predictionResult.differential_diagnosis[0].probability * 100).toFixed(1)}%` : "Not available"}</p>
                    <p style={{ marginTop: 7 }}>{predictionResult.description}</p>
                  </div>
                </div>
              )}
              <div className="dps-report-section">
                <p className="dps-section-label">Clinical information collected</p>
                {reportAnswers.length ? (
                  <table className="dps-report-table">
                    <thead><tr><th>#</th><th>Finding / response</th><th>Answer</th></tr></thead>
                    <tbody>{reportAnswers.map((a, i) => (
                      <tr key={`${a.question}-${i}`}><td>{String(i + 1).padStart(2, "0")}</td><td>{a.question}</td><td className={a.answer === "Yes" ? "dps-report-yes" : "dps-report-no"}>{a.answer}</td></tr>
                    ))}</tbody>
                  </table>
                ) : <p className="dps-tally-empty">No clinical information was recorded.</p>}
              </div>
              {predictionResult?.differential_diagnosis?.length > 0 && (
                <div className="dps-report-section">
                  <p className="dps-section-label">Differential diagnosis</p>
                  <div className="dps-side-differential">
                    {predictionResult.differential_diagnosis.map((d, i) => (
                      <div key={d.disease} className="dps-side-ddx-item">
                        <span><span className="idx">{String(i + 1).padStart(2, "0")}</span>{d.disease}</span>
                        <strong>{(d.probability * 100).toFixed(1)}%</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="dps-report-section">
                <p className="dps-report-note">This report summarizes information provided by the patient and the output of the screening system. The preliminary screening result is not a confirmed diagnosis. Clinical history, physical examination and appropriate diagnostic investigations should be considered by a qualified healthcare professional before making a diagnosis or treatment decision.</p>
              </div>
            </section>
          </main>
        ) : (
        <div className="dps-grid">
          <section className="dps-card">
            <p className="dps-section-label">Patient details</p>
            <div className="dps-field-row">
              <div className="dps-field">
                <label htmlFor="name">Full name</label>
                <input id="name" type="text" placeholder="e.g. Chabungbam Jakson"
                  value={patientName} onChange={(e) => setPatientName(e.target.value)} />
              </div>
              <div className="dps-field">
                <label htmlFor="age">Age</label>
                <input id="age" type="number" min="0" max="120" placeholder="22"
                  value={age} onChange={(e) => setAge(e.target.value)} />
              </div>
              <div className="dps-field">
                <label htmlFor="sex">Sex</label>
                <select id="sex" value={sex} onChange={(e) => setSex(e.target.value)}>
                  <option value="">Select</option>
                  <option value="F">Female</option>
                  <option value="M">Male</option>
                </select>
              </div>
            </div>
            <p className="dps-section-label">Symptoms &amp; findings</p>
            <div className="dps-search">
              <input
                ref={inputRef}
                type="text"
                placeholder="Search symptoms — e.g. acid reflux, fever, sore throat..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filtered.length > 0) handlePickQuestion(filtered[0]);
                }}
              />
              {filtered.length > 0 && (
                <div className="dps-suggestions">
                  {filtered.map((o) => (
                    <button key={o.code} className="dps-suggestion" onClick={() => handlePickQuestion(o)}>
                      <span className="dps-suggestion-main">
                        <span className="dps-suggestion-copy">
                          <span className="dps-suggestion-label">{o.friendlyLabel}</span>
                          <span className="dps-suggestion-question">{o.question}</span>
                        </span>
                        <span className="dps-suggestion-action">Add</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {activeQuestion && (
              <div className="dps-subquestion">
                <p className="dps-subquestion-title">{activeQuestion.friendlyLabel || activeQuestion.question}</p>
                {activeQuestion.friendlyLabel && activeQuestion.friendlyLabel !== activeQuestion.question && (
                  <p style={{ margin: "-4px 0 12px", fontSize: 12, color: "var(--ink-soft)", lineHeight: 1.5 }}>
                    {activeQuestion.question}
                  </p>
                )}
                {activeQuestion.data_type === "B" && (
                  <div className="dps-binary-actions">
                    <button
                      type="button"
                      className="dps-answer-button yes"
                      onClick={() => confirmBinaryValue(activeQuestion, "yes")}
                    >
                      ✓ Yes
                    </button>
                    <button
                      type="button"
                      className="dps-answer-button no"
                      onClick={() => confirmBinaryValue(activeQuestion, "no")}
                    >
                      ✕ No
                    </button>
                  </div>
                )}
                {(activeQuestion.data_type === "M" || activeQuestion.data_type === "C") &&
                  activeQuestion.values && (
                    <div className="dps-chips">
                      {activeQuestion.values.map((v) => (
                        <button
                          key={v.code}
                          className="dps-suggestion"
                          style={{ width: "auto", borderRadius: 20, borderBottom: "none" }}
                          onClick={() => confirmCategoricalValue(activeQuestion, v.code, v.label)}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  )}
                {activeQuestion.data_type !== "B" &&
                  activeQuestion.data_type !== "M" &&
                  activeQuestion.data_type !== "C" && (
                  <input
                    type="number"
                    min={activeQuestion.range?.[0] ?? 0}
                    max={activeQuestion.range?.[1] ?? 10}
                    placeholder={`Enter a value (${activeQuestion.range?.[0] ?? 0}-${activeQuestion.range?.[1] ?? 10})`}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && e.target.value !== "") {
                        confirmNumericValue(activeQuestion, e.target.value);
                      }
                    }}
                  />
                )}
                <button className="dps-subquestion-cancel" onClick={() => setActiveQuestion(null)}>
                  Cancel
                </button>
              </div>
            )}
            <p className="dps-search-hint">
              Search using everyday terms. We match them to the structured findings used by the model. Add at least 3 findings for a reliable prediction. {selectedEvidences.length}/3 minimum met
              {selectedEvidences.length >= 3 ? " ✓" : "."}
            </p>
            <div className="dps-chips">
              {selectedEvidences.length === 0 && excludedEvidences.length === 0 && (
                <span className="dps-empty-note">No findings added yet — search above to begin.</span>
              )}
              {selectedEvidences.map((e) => (
                <span key={e.evidenceCode} className="dps-chip">
                  {e.displayLabel}
                  <button
                    aria-label={`Remove ${e.displayLabel}`}
                    onClick={() => removeEvidence(e.evidenceCode)}
                  >
                    ×
                  </button>
                </span>
              ))}
              {excludedEvidences.map((e) => (
                <span key={e.evidenceCode} className="dps-chip dps-chip-no">
                  {e.displayLabel}
                  <button
                    aria-label={`Remove ${e.displayLabel}`}
                    onClick={() => removeEvidence(e.evidenceCode)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="dps-continue-row">
              <button className="dps-continue" disabled={!canContinue || predicting} onClick={handleContinue}>
                {predicting ? "Predicting…" : "Continue to prediction →"}
              </button>
              <span className="dps-continue-note">
                {backendConnected === false
                  ? `Backend not connected — start app.py on ${API_BASE} to enable live prediction.`
                  : canContinue
                  ? "Runs the real model as a demo preview."
                  : `Add ${3 - selectedEvidences.length} more finding${3 - selectedEvidences.length === 1 ? "" : "s"} to continue.`}
              </span>
            </div>
            {predictionError && (
              <div className="dps-result dps-result-error">{predictionError}</div>
            )}
          </section>
          <aside className="dps-card dps-vitals">
            <div className="dps-vitals-top">
              <div className="dps-vitals-count">
                {selectedEvidences.length + excludedEvidences.length}
                <small>Findings logged</small>
              </div>
              <span className={`dps-vitals-status ${
                selectedEvidences.length + excludedEvidences.length === 0 ? "calm" : ""
              }`}>
                {selectedEvidences.length + excludedEvidences.length === 0
                  ? "Baseline"
                  : selectedEvidences.length < 3
                  ? "Reading"
                  : "Signal ready"}
              </span>
            </div>
            <div className="dps-prediction-panel">
              {predictionResult ? (
                <>
                  <p className="dps-section-label">Predicted disease</p>
                  <h2 className="dps-side-disease">
                    {predictionResult.predicted_disease}
                  </h2>
                  <p className="dps-side-description">
                    {predictionResult.description}
                  </p>
                  <p className="dps-section-label dps-differential-label">
                    Differential diagnosis
                  </p>
                  <div className="dps-side-differential">
                    {predictionResult.differential_diagnosis.map((d, i) => (
                      <div key={d.disease} className="dps-side-ddx-item">
                        <span>
                          <span className="idx">
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          {d.disease}
                        </span>
                        <strong>
                          {(d.probability * 100).toFixed(1)}%
                        </strong>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <p className="dps-section-label">Prediction</p>
                  <p className="dps-tally-empty">
                    Your predicted disease and differential diagnosis will appear here after you continue to prediction.
                  </p>
                </>
              )}
            </div>
            <p className="dps-vitals-foot">
              This trace is illustrative — it reflects how many findings you've entered,
              not a real vital sign. The prediction model runs on this page as a demo preview.
            </p>
          </aside>
        </div>
        )}
      </div>
    </div>
  );
}
