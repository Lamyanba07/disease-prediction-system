import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PharmacyFinder from "../components/PharmacyFinder";

const API_BASE = "http://localhost:5000";

export default function InteractiveIntakePage() {
  const [patientName, setPatientName] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("");

  const [evidences, setEvidences] = useState([]);
  const [excluded, setExcluded] = useState([]);
  const [answeredLog, setAnsweredLog] = useState([]);

  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [topDiseases, setTopDiseases] = useState([]);
  const [done, setDone] = useState(false);
  const [showPrediction, setShowPrediction] = useState(false);
  const [showPharmacy, setShowPharmacy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [description, setDescription] = useState(null);
  const [reasoning, setReasoning] = useState([]);
  const [numericInput, setNumericInput] = useState("");

  async function fetchNextQuestion(currentEvidences, currentExcluded) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/next-question`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evidences: currentEvidences, excluded: currentExcluded }),
      });
      if (!res.ok) throw new Error("Request failed");
      const data = await res.json();
      setTopDiseases(data.top_diseases || []);
      if (data.done) {
        setDone(true);
        setCurrentQuestion(null);
        setDescription(data.description || null);
        setReasoning(data.reasoning || []);
        setShowPrediction(true);
      } else {
        setCurrentQuestion(data.next_question);
      }
    } catch (err) {
      setError("Couldn't reach the prediction backend — make sure app.py is running.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchNextQuestion([], []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function answerYes() {
    const code = currentQuestion.code;
    const newEvidences = [...evidences, code];
    setEvidences(newEvidences);
    setAnsweredLog((prev) => [...prev, { question: currentQuestion.question, answer: "Yes" }]);
    fetchNextQuestion(newEvidences, excluded);
  }

  function answerNo() {
    const code = currentQuestion.code;
    const newExcluded = [...excluded, code];
    setExcluded(newExcluded);
    setAnsweredLog((prev) => [...prev, { question: currentQuestion.question, answer: "No" }]);
    fetchNextQuestion(evidences, newExcluded);
  }

  function answerCategorical(valueCode, valueLabel) {
    const code = `${currentQuestion.code}_@_${valueCode}`;
    const newEvidences = [...evidences, code];
    setEvidences(newEvidences);
    setAnsweredLog((prev) => [...prev, { question: currentQuestion.question, answer: valueLabel }]);
    fetchNextQuestion(newEvidences, excluded);
  }

  function answerNumeric() {
    if (numericInput === "") return;
    const code = `${currentQuestion.code}_@_${numericInput}`;
    const newEvidences = [...evidences, code];
    setEvidences(newEvidences);
    setAnsweredLog((prev) => [...prev, { question: currentQuestion.question, answer: numericInput }]);
    setNumericInput("");
    fetchNextQuestion(newEvidences, excluded);
  }

  async function stopEarly() {
    setLoading(true);
    setError(null);

    try {
      // "I've answered enough" means: stop asking questions and
      // generate the prediction from the answers collected so far.
      const res = await fetch(`${API_BASE}/api/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          age: age ? Number(age) : null,
          sex,
          evidences,
        }),
      });

      if (!res.ok) throw new Error("Prediction request failed");

      const data = await res.json();

      setTopDiseases(data.differential_diagnosis || []);
      setDescription(data.description || null);
      setReasoning([]);
      setCurrentQuestion(null);
      setDone(true);
      setShowPrediction(true);
    } catch (err) {
      setError("Couldn't generate the prediction — make sure app.py is running.");
    } finally {
      setLoading(false);
    }
  }

  const answeredCount = answeredLog.length;
  const predictionResult = topDiseases.length ? { predicted_disease: topDiseases[0].disease, differential_diagnosis: topDiseases, description } : null;
  const reportAnswers = answeredLog;
  const reportNarrative = reportAnswers.length ? reportAnswers.map(a => `${a.question} — ${a.answer}`).join("; ") + "." : "No symptom findings were recorded.";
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
          align-items: baseline;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          border-bottom: 2px solid var(--ink);
          padding-bottom: 18px;
          margin-bottom: 8px;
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
          max-width: 50ch;
        }
        .dps-stepper {
          display: flex;
          gap: 10px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11.5px;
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
          max-width: 1040px;
          margin: 24px auto 0;
        }
        .dps-pharmacy-only {
          max-width: 1040px;
          margin: 24px auto 0;
        }
        .dps-pharmacy-panel {
          width: 100%;
          background: #fff;
          border: 1.5px solid var(--line);
          border-radius: 18px;
          padding: 28px;
        }
        .dps-pharmacy-panel .pharmacy-finder {
          width: 100%;
          max-width: none;
          margin: 0;
          box-shadow: none;
        }
        @media (max-width: 600px) {
          .dps-pharmacy-panel { padding: 18px; }
        }
        .dps-prediction-layout {
          display: grid;
          grid-template-columns: 0.72fr 1.28fr;
          gap: 18px;
          align-items: start;
        }
        .dps-history-card,
        .dps-prediction-panel {
          background: #e4efec;
          border: 1.5px solid var(--teal);
          border-radius: 6px;
          padding: 20px 22px;
        }
        .dps-history-card {
          background: #fff;
          border-color: var(--line);
        }
        .dps-history-list {
          margin-top: 8px;
        }
        .dps-prediction-history-item {
          display: grid;
          grid-template-columns: 28px minmax(0, 1fr) auto;
          gap: 8px;
          align-items: start;
          padding: 10px 0;
          border-bottom: 1px solid var(--line);
          font-size: 12.5px;
        }
        .dps-prediction-history-item:last-child { border-bottom: none; }
        .dps-prediction-history-item .idx {
          font-family: 'IBM Plex Mono', monospace;
          color: var(--ink-faint);
          font-size: 10px;
          padding-top: 2px;
        }
        .dps-prediction-history-item .ans {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px;
          font-weight: 600;
          color: var(--teal-deep);
          background: var(--teal-wash);
          padding: 3px 7px;
          border-radius: 3px;
          white-space: nowrap;
        }
        .dps-prediction-history-item .ans.no {
          color: var(--red);
          background: var(--red-wash);
        }
        .dps-prediction-panel {
          min-width: 0;
          margin: 0 !important;
        }
        .dps-prediction-panel .dps-side-disease {
          font-size: clamp(24px, 3vw, 34px);
          line-height: 1.08;
          margin: 8px 0 12px;
        }
        .dps-prediction-panel .dps-side-description {
          font-size: 12.5px;
          line-height: 1.55;
          margin-bottom: 20px;
        }
        .dps-prediction-panel .dps-differential-label {
          margin-top: 18px;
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
        @media (max-width: 860px) { .dps-grid { grid-template-columns: 1fr; } }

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
        .dps-section-label::after { content: ''; flex: 1; height: 1px; background: var(--line); }

        .dps-field-row {
          display: grid;
          grid-template-columns: 1.4fr 0.7fr 0.9fr;
          gap: 12px;
          margin-bottom: 22px;
        }
        @media (max-width: 520px) { .dps-field-row { grid-template-columns: 1fr; } }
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
        .dps-field input:focus, .dps-field select:focus { outline: none; border-color: var(--teal); background: #fff; }

        .dps-question-card {
          border: 1.5px solid var(--ink);
          border-radius: 6px;
          padding: 22px;
          background: #fff;
          margin-bottom: 22px;
        }
        .dps-question-count {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          color: var(--ink-faint);
          margin-bottom: 10px;
        }
        .dps-question-text {
          font-family: 'Archivo', sans-serif;
          font-weight: 700;
          font-size: 19px;
          margin: 0 0 18px;
          line-height: 1.3;
        }
        .dps-answer-row { display: flex; flex-wrap: wrap; gap: 10px; }
        .dps-answer-btn {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 13px;
          font-weight: 600;
          padding: 11px 20px;
          border-radius: 4px;
          border: 1.5px solid var(--ink);
          background: #fff;
          color: var(--ink);
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .dps-answer-btn:hover { background: var(--ink); color: #fff; }
        .dps-answer-btn.yes { border-color: var(--teal); color: var(--teal-deep); }
        .dps-answer-btn.yes:hover { background: var(--teal); color: #fff; }
        .dps-answer-btn.no { border-color: var(--red); color: var(--red); }
        .dps-answer-btn.no:hover { background: var(--red); color: #fff; }
        .dps-answer-btn.value {
          border-color: var(--line);
          color: var(--ink-soft);
          font-weight: 500;
          border-radius: 20px;
        }
        .dps-answer-btn.value:hover { border-color: var(--teal); color: var(--teal-deep); background: var(--teal-wash); }

        .dps-numeric-row { display: flex; gap: 10px; align-items: center; }
        .dps-numeric-row input {
          border: 1.5px solid var(--line);
          border-radius: 4px;
          padding: 10px 12px;
          font-size: 14px;
          font-family: inherit;
          width: 140px;
        }
        .dps-numeric-row input:focus { outline: none; border-color: var(--teal); }

        .dps-skip-row { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--line); }
        .dps-skip-link {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11.5px;
          background: none;
          border: none;
          color: var(--ink-faint);
          text-decoration: underline;
          text-underline-offset: 2px;
          cursor: pointer;
          padding: 0;
        }
        .dps-skip-link:hover { color: var(--teal-deep); }

        .dps-loading {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 12.5px;
          color: var(--ink-faint);
          margin-bottom: 20px;
        }

        .dps-result {
          margin-top: 4px;
          padding: 18px 20px;
          border: 1.5px solid var(--teal);
          background: var(--teal-wash);
          border-radius: 6px;
          margin-bottom: 20px;
        }
        .dps-result-error { border-color: var(--red); background: var(--red-wash); color: var(--red); font-size: 13.5px; padding: 16px 20px; border-radius: 6px; }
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
        .dps-ddx-item .idx { font-family: 'IBM Plex Mono', monospace; color: var(--ink-faint); margin-right: 8px; font-size: 11px; }

        .dps-about-card {
          background: #fff;
          border: 1.5px solid var(--line);
          border-radius: 6px;
          padding: 22px;
          margin-bottom: 20px;
        }
        .dps-about-card h3 {
          font-family: 'Archivo', sans-serif;
          font-weight: 700;
          font-size: 18px;
          margin: 0 0 10px;
        }
        .dps-about-card p { font-size: 13.5px; color: var(--ink-soft); line-height: 1.6; margin: 0 0 14px; }
        .dps-about-card ul { margin: 0; padding-left: 18px; }
        .dps-about-card li { font-size: 13px; color: var(--ink-soft); padding: 3px 0; }

        .dps-vitals { display: flex; flex-direction: column; height: 100%; }
        .dps-vitals-top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 4px; }
        .dps-vitals-count { font-family: 'Archivo', sans-serif; font-weight: 800; font-size: 36px; line-height: 1; color: var(--ink); }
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
          background: var(--teal-wash);
          color: var(--teal-deep);
          font-weight: 600;
        }
        .dps-live-ddx { margin: 14px 0 18px; }
        .dps-live-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 12.5px;
          padding: 6px 0;
          border-bottom: 1px solid var(--line);
          color: var(--ink-soft);
        }
        .dps-live-item:last-child { border-bottom: none; }
        .dps-live-item strong { color: var(--ink); }

        .dps-symptom-tally { flex: 1; display: flex; flex-direction: column; gap: 8px; }
        .dps-tally-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 12px;
          padding: 7px 0;
          border-bottom: 1px solid var(--line);
          color: var(--ink-soft);
        }
        .dps-tally-item:last-child { border-bottom: none; }
        .dps-tally-item .idx { font-family: 'IBM Plex Mono', monospace; color: var(--ink-faint); margin-right: 8px; font-size: 11px; }
        .dps-tally-item .ans { font-weight: 600; color: var(--ink); }
        .dps-tally-empty { font-size: 12.5px; color: var(--ink-faint); font-style: italic; padding: 10px 0; }

        .dps-prediction-history {
          margin-bottom: 22px;
        }
        .dps-prediction-history-item {
          display: grid;
          grid-template-columns: 34px 1fr auto;
          gap: 10px;
          align-items: center;
          padding: 9px 0;
          border-bottom: 1px solid var(--line);
          font-size: 13px;
        }
        .dps-prediction-history-item:last-child { border-bottom: none; }
        .dps-prediction-history-item .idx {
          font-family: 'IBM Plex Mono', monospace;
          color: var(--ink-faint);
          font-size: 10px;
        }
        .dps-prediction-history-item .ans {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          font-weight: 600;
          color: var(--teal-deep);
          background: var(--teal-wash);
          padding: 4px 8px;
          border-radius: 3px;
          white-space: nowrap;
        }
        .dps-prediction-history-item .ans.no {
          color: var(--red);
          background: var(--red-wash);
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
        .dps-prediction-only:not(.dps-pharmacy-only) { max-width: 940px; }
        .dps-prediction-panel { background: var(--teal-wash); }
        .dps-prediction-panel .dps-side-disease { font-size: clamp(20px, 2vw, 28px); line-height: 1.15; margin: 0 0 10px; }
        .dps-prediction-panel .dps-side-description { font-size: 13px; line-height: 1.6; }
        .dps-side-ddx-item > span { min-width: 0; overflow-wrap: anywhere; }
      `}</style>

      <div className="dps-shell">
        <header className="dps-masthead">
          <div>
            <p className="dps-eyebrow">
              {showPharmacy ? "Disease Prediction System · ML + Pharmacy Integration" : "Disease Prediction System · Guided Check"}
            </p>
            <h1 className="dps-title">
              {showPharmacy ? (
                <>Find a nearby <span>pharmacy.</span></>
              ) : showPrediction ? (
                <>Your <span>prediction</span> is ready.</>
              ) : (
                <>Let's figure out what's <span>going on</span>.</>
              )}
            </h1>
            <p className="dps-subtitle">
              {showPharmacy
                ? "Search for pharmacies near your location. Listings may be incomplete or outdated."
                : showPrediction
                  ? "Review the model's predicted disease and differential diagnosis."
                  : "Answer one question at a time — the model narrows the diagnosis as you go."}
            </p>

            {(showPrediction || showPharmacy) && (
              <button
                type="button"
                className="dps-back-link"
                onClick={() => {
                  setShowPharmacy(false);
                  setShowPrediction(showPharmacy);
                  if (showPrediction) setDone(false);
                }}
              >
                {showPharmacy ? "← Back to prediction" : "← Back to questions"}
              </button>
            )}

            {!showPrediction && !showPharmacy && (
              <p style={{ fontSize: 12.5, color: "var(--ink-faint)", marginTop: 6 }}>
                Already know exactly what you're experiencing?{" "}
                <Link
                  to="/symptom-intake"
                  style={{
                    color: "var(--ink-soft)",
                    textDecoration: "underline",
                    textUnderlineOffset: 2
                  }}
                >
                  Enter all your symptoms at once →
                </Link>
              </p>
            )}


          </div>

          <nav className="dps-stepper">
            <div
              className={`dps-step ${!showPrediction && !showPharmacy ? "active" : ""}`}
              onClick={() => {
                setShowPharmacy(false);
                setShowPrediction(false);
                setDone(false);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  setShowPharmacy(false);
                  setShowPrediction(false);
                  setDone(false);
                }
              }}
            >
              <span className="n">01</span> Symptoms
            </div>

            <div
              className={`dps-step ${showPrediction && !showPharmacy ? "active" : ""}`}
              onClick={() => {
                setShowPharmacy(false);
                setShowPrediction(true);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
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
                  e.preventDefault();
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
          <main className="dps-prediction-only dps-pharmacy-only">
            <div className="dps-pharmacy-panel">
              <PharmacyFinder />
            </div>
          </main>
        ) : showPrediction ? (
          <main className="dps-prediction-only">
            <div className="dps-prediction-layout">
              <section className="dps-history-card">
                <p className="dps-section-label">Questions answered</p>
                {answeredLog.length > 0 ? (
                  <div className="dps-history-list">
                    {answeredLog.map((a, i) => (
                      <div
                        className="dps-prediction-history-item"
                        key={`${a.question}-${i}`}
                      >
                        <span className="idx">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span>{a.question}</span>
                        <span className={`ans ${a.answer === "No" ? "no" : ""}`}>
                          {a.answer}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="dps-tally-empty">No questions recorded.</p>
                )}
              </section>

              <section className="dps-prediction-panel">
                {topDiseases.length > 0 && (
                  <>
                    <p className="dps-section-label">Predicted disease</p>

                    <h2 className="dps-side-disease">
                      {topDiseases[0].disease}
                    </h2>

                    {description && (
                      <p className="dps-side-description">
                        {description}
                      </p>
                    )}

                    <p className="dps-section-label dps-differential-label">
                      Differential diagnosis
                    </p>

                    <div className="dps-side-differential">
                      {topDiseases.map((d, i) => (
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
                )}
              </section>
            </div>
            {predictionResult && (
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
                      <tr key={`${a.question}-${i}`}><td>{String(i + 1).padStart(2, "0")}</td><td>{a.question}</td><td className={a.answer === "No" ? "dps-report-no" : "dps-report-yes"}>{a.answer}</td></tr>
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
            )}
          </main>
        ) : (
        <div className="dps-grid">
          <section className="dps-card">
            <p className="dps-section-label">Patient details</p>
            <div className="dps-field-row">
              <div className="dps-field">
                <label htmlFor="name">Full name</label>
                <input id="name" type="text" placeholder="e.g. Angom Devi"
                  value={patientName} onChange={(e) => setPatientName(e.target.value)} />
              </div>
              <div className="dps-field">
                <label htmlFor="age">Age</label>
                <input id="age" type="number" min="0" max="120" placeholder="24"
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

            {error && <div className="dps-result-error">{error}</div>}

            {!done && currentQuestion && (
              <div className="dps-question-card">
                <p className="dps-question-count">Question {answeredCount + 1}</p>
                <p className="dps-question-text">{currentQuestion.question}</p>

                {currentQuestion.input_type === "binary" && (
                  <div className="dps-answer-row">
                    <button className="dps-answer-btn yes" onClick={answerYes}>Yes</button>
                    <button className="dps-answer-btn no" onClick={answerNo}>No</button>
                  </div>
                )}

                {currentQuestion.input_type === "categorical" && currentQuestion.values && (
                  <div className="dps-answer-row">
                    {currentQuestion.values.map((v) => (
                      <button key={v.code} className="dps-answer-btn value" onClick={() => answerCategorical(v.code, v.label)}>
                        {v.label}
                      </button>
                    ))}
                    <button className="dps-answer-btn no" onClick={answerNo}>None of these</button>
                  </div>
                )}


                {currentQuestion.input_type === "numeric" && (
                  <div className="dps-numeric-row">
                    <input
                      type="number"
                      min={currentQuestion.range?.[0] ?? 0}
                      max={currentQuestion.range?.[1] ?? 10}
                      placeholder={`${currentQuestion.range?.[0] ?? 0}–${currentQuestion.range?.[1] ?? 10}`}
                      value={numericInput}
                      onChange={(e) => setNumericInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") answerNumeric(); }}
                    />
                    <button className="dps-answer-btn yes" onClick={answerNumeric}>Submit</button>
                    <button className="dps-answer-btn no" onClick={answerNo}>Not applicable</button>
                  </div>
                )}

                {!["binary", "categorical", "numeric"].includes(currentQuestion.input_type) && (
                  <div className="dps-answer-row">
                    <button className="dps-answer-btn yes" onClick={answerYes}>Yes</button>
                    <button className="dps-answer-btn no" onClick={answerNo}>No</button>
                  </div>
                )}

                <div className="dps-skip-row">
                  <button className="dps-skip-link" onClick={stopEarly}>
                    I've answered enough — show me the result
                  </button>
                </div>
              </div>
            )}

            {loading && <p className="dps-loading">Thinking…</p>}

            {done && description && (
              <div className="dps-about-card">
                <p className="dps-section-label">About {topDiseases[0]?.disease}</p>
                <p>{description}</p>
                {reasoning.length > 0 && (
                  <>
                    <p className="dps-section-label" style={{ marginTop: 14 }}>Why this diagnosis</p>
                    <ul>
                      {reasoning.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  </>
                )}
              </div>
            )}

            {topDiseases.length > 0 && done && (
              <div className="dps-result">
                <p className="dps-section-label">Final differential diagnosis</p>
                {topDiseases.map((d, i) => (
                  <div key={d.disease} className="dps-ddx-item">
                    <span><span className="idx">{String(i + 1).padStart(2, "0")}</span>{d.disease}</span>
                    <strong>{(d.probability * 100).toFixed(1)}%</strong>
                  </div>
                ))}
              </div>
            )}
          </section>

          <aside className="dps-card dps-vitals">
            <div className="dps-vitals-top">
              <div className="dps-vitals-count">
                {answeredCount}
                <small>Questions answered</small>
              </div>
              <span className="dps-vitals-status">{done ? "Complete" : "In progress"}</span>
            </div>

            {topDiseases.length > 0 && answeredCount > 0 &&(
              <div className="dps-live-ddx">
                <p className="dps-section-label">Current leading guesses</p>
                {topDiseases.slice(0, 5).map((d) => (
                  <div key={d.disease} className="dps-live-item">
                    <span>{d.disease}</span>
                    <strong>{(d.probability * 100).toFixed(1)}%</strong>
                  </div>
                ))}
              </div>
            )}

            <p className="dps-section-label">Answered so far</p>
            <div className="dps-symptom-tally">
              {answeredLog.length === 0 && (
                <p className="dps-tally-empty">Your answers will appear here as you go.</p>
              )}
              {answeredLog.map((a, i) => (
                <div className="dps-tally-item" key={i}>
                  <span><span className="idx">{String(i + 1).padStart(2, "0")}</span>{a.question}</span>
                  <span className="ans">{a.answer}</span>
                </div>
              ))}
            </div>
          </aside>
        </div>
        )}
      </div>
    </div>
  );
}