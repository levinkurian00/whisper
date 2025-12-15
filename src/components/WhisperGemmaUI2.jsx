// WhisperGemmaUI2.jsx
// Same UI & CSS as WhisperGemmaUI.jsx, but AI generates the technical question.
// Place this at: src/components/WhisperGemmaUI2.jsx

import React, { useState, useRef, useEffect } from "react";
import "./WhisperGemmaUI.css";

export default function WhisperGemmaUI2() {
  // Local fallback questions (used if backend question-generation fails)
  const LOCAL_QUESTIONS = [
    "Explain how a hash table works and how collisions are handled.",
    "Describe the difference between stack and heap memory with an example.",
    "Explain OOP principles (encapsulation, inheritance, polymorphism, abstraction).",
    "How does quicksort work? Explain average and worst-case complexity."
  ];

  const [question, setQuestion] = useState("Generating question...");
  const [generatedByAI, setGeneratedByAI] = useState(false);

  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);
  const [transcript, setTranscript] = useState("");
  const [gemmaReply, setGemmaReply] = useState("");
  const [score, setScore] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [corrections, setCorrections] = useState(null);
  const [correctedAnswer, setCorrectedAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // ---------------------------
  // Fetch a question from backend AI. If that fails, pick a fallback.
  // Expected backend endpoint: POST /api/generate_question  (or GET). Returns { question: "..." }
  // ---------------------------
  async function fetchGeneratedQuestion() {
    setQuestion("Generating question...");
    setGeneratedByAI(false);
    try {
      // Try to GET first (some servers prefer GET for generation)
      const resp = await fetch("http://localhost:5000/api/generate_question");
      if (!resp.ok) throw new Error("no ai endpoint");
      const data = await resp.json();
      if (data && data.question) {
        setQuestion(data.question);
        setGeneratedByAI(true);
        return;
      }
      throw new Error("invalid response");
    } catch (err) {
      // Try POST fallback (some backends use POST)
      try {
        const resp2 = await fetch("http://localhost:5000/api/generate_question", {
          method: "POST",
        });
        if (!resp2.ok) throw new Error("no ai endpoint 2");
        const data2 = await resp2.json();
        if (data2 && data2.question) {
          setQuestion(data2.question);
          setGeneratedByAI(true);
          return;
        }
        throw new Error("invalid response 2");
      } catch (err2) {
        // Final fallback: pick a local random question
        const idx = Math.floor(Math.random() * LOCAL_QUESTIONS.length);
        setQuestion(LOCAL_QUESTIONS[idx]);
        setGeneratedByAI(false);
      }
    }
  }

  // On mount, fetch a question
  useEffect(() => {
    fetchGeneratedQuestion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------
  // Recording logic (no longer chooses a question — question already generated)
  // ---------------------------
  async function startRecording() {
    setTranscript("");
    setGemmaReply("");
    setScore(null);
    setFeedback("");
    setCorrections(null);
    setCorrectedAnswer("");
    setError("");
    setAudioUrl(null);
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/wav" });
        setAudioUrl(URL.createObjectURL(blob));
      };

      mediaRecorder.start();
      setRecording(true);
    } catch (err) {
      console.error(err);
      setError("Microphone access denied or unavailable.");
    }
  }

  function stopRecording() {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
      rec.stream.getTracks().forEach((t) => t.stop());
    }
    setRecording(false);
  }

  // ---------------------------
  // Send audio + current question to /api/evaluate (same as original)
  // ---------------------------
  async function sendToServer() {
    setLoading(true);
    setError("");

    try {
      const blob = new Blob(audioChunksRef.current, { type: "audio/wav" });
      const form = new FormData();
      form.append("audio", blob, "answer.wav");
      form.append("question", question);

      const resp = await fetch("http://localhost:5000/api/evaluate", {
        method: "POST",
        body: form,
      });

      if (!resp.ok) {
        const text = await resp.text();
        throw new Error("Server error: " + resp.status + " " + text);
      }

      const data = await resp.json();

      setTranscript(data.transcript || "");
      setGemmaReply(data.gemma_reply || "");
      setScore(data.score);
      setFeedback(data.feedback || "");
      setCorrections(Array.isArray(data.corrections) ? data.corrections : []);
      setCorrectedAnswer(data.corrected_answer || "");
    } catch (err) {
      console.error(err);
      setError("Failed to process audio: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  function resetAll() {
    audioChunksRef.current = [];
    setRecording(false);
    setAudioUrl(null);
    setTranscript("");
    setGemmaReply("");
    setScore(null);
    setFeedback("");
    setCorrections(null);
    setCorrectedAnswer("");
    setError("");
    setQuestion("Generating question...");
    setGeneratedByAI(false);
    fetchGeneratedQuestion();
  }

  // Optional: manual regenerate button
  async function regenerateQuestion() {
    await fetchGeneratedQuestion();
  }

  return (
    <div className="wg-container">
      <div className="wg-card">
        <header className="wg-header">
          <div>
            <h1 className="wg-title">Whisper + Gemma — AI Question Mode</h1>
            <div className="wg-sub">AI-generated technical questions</div>
          </div>
          <div className="wg-badge">{generatedByAI ? "AI" : "Fallback"}</div>
        </header>

        <section className="wg-top">
          <div className="wg-main">
            <label className="wg-label">Question</label>
            {/* Question is readonly because AI provides it */}
            <input className="wg-input" value={question} readOnly />

            <div className="wg-controls">
              {!recording ? (
                <button className="wg-btn wg-btn-record" onClick={startRecording}>
                  ● Record
                </button>
              ) : (
                <button className="wg-btn wg-btn-stop" onClick={stopRecording}>
                  ■ Stop
                </button>
              )}

              <button
                className="wg-btn wg-btn-send"
                onClick={sendToServer}
                disabled={recording || audioChunksRef.current.length === 0 || loading}
              >
                {loading ? "Processing..." : "Send & Score"}
              </button>

              <button className="wg-btn wg-btn-reset" onClick={resetAll}>
                Reset
              </button>

              <button
                className="wg-btn"
                onClick={regenerateQuestion}
                disabled={recording || loading}
                title="Ask the AI for a new question"
                style={{ marginLeft: 8, borderRadius: 12 }}
              >
                Generate new question
              </button>
            </div>

            {audioUrl && (
              <div className="wg-audio">
                <audio controls src={audioUrl}></audio>
              </div>
            )}

            {error && <div className="wg-error">{error}</div>}
          </div>

          <aside className="wg-aside">
            <h3 className="wg-aside-title">Tips</h3>
            <ul className="wg-tips">
              <li>Speak clearly and naturally.</li>
              <li>Record a complete answer (8–20s).</li>
              <li>Use 'Generate new question' to try another AI question.</li>
            </ul>
          </aside>
        </section>

        <section className="wg-bottom">
          <div className="wg-left">
            <h3>Transcript</h3>
            <p className="wg-transcript">{transcript || "—"}</p>

            <h3 className="wg-raw-title">Gemma Raw Reply</h3>
            <details>
              <summary style={{ cursor: "pointer", color: "#374151", marginBottom: 8 }}>
                View raw response
              </summary>
              <pre className="wg-raw" style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>
                {gemmaReply || "—"}
              </pre>
            </details>
          </div>

          <div className="wg-right">
            <div className="wg-score-ring">
              <div className="wg-score">{score == null ? "—" : score}</div>
            </div>
            <div className="wg-score-meta">Overall score (0–10)</div>

            <div style={{ marginTop: 12 }}>
              <h4>Corrections</h4>
              {corrections && corrections.length > 0 ? (
                <ul className="wg-feedback">
                  {corrections.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              ) : (
                <p className="wg-feedback">—</p>
              )}
            </div>

            <div style={{ marginTop: 12 }}>
              <h4>Corrected Answer</h4>
              <p className="wg-feedback">{correctedAnswer || "—"}</p>
            </div>

            <div style={{ marginTop: 12 }}>
              <h4>Feedback</h4>
              <p className="wg-feedback">{feedback || "—"}</p>
            </div>
          </div>
        </section>

        <footer className="wg-footer">
          Built with local Whisper + Gemma — your data stays on this machine
        </footer>
      </div>
    </div>
  );
}
