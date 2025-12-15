// WhisperGemmaUI.jsx — Full UI with collapsible Gemma raw reply (Option B)
import React, { useState, useRef } from "react";
import "./WhisperGemmaUI.css";

export default function WhisperGemmaUI() {
  // 4 random technical questions
  const TECH_QUESTIONS = [
    "Explain how a hash table works and how collisions are handled.",
    "Describe the difference between stack and heap memory with an example.",
    "Explain OOP principles (encapsulation, inheritance, polymorphism, abstraction).",
    "How does quicksort work? Explain average and worst-case complexity."
  ];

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
  const [question, setQuestion] = useState("Introduce yourself");

  // -----------------------------
  // Start recording → choose random question
  // -----------------------------
  async function startRecording() {
    const idx = Math.floor(Math.random() * TECH_QUESTIONS.length);
    const chosen = TECH_QUESTIONS[idx];
    setQuestion(chosen);   // update UI with random question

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
      setError("Microphone access denied.");
    }
  }

  // -----------------------------
  // Stop recording
  // -----------------------------
  function stopRecording() {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
      rec.stream.getTracks().forEach((t) => t.stop());
    }
    setRecording(false);
  }

  // -----------------------------
  // Send audio to backend
  // -----------------------------
  async function sendToServer() {
    setLoading(true);
    setError("");

    try {
      const blob = new Blob(audioChunksRef.current, { type: "audio/wav" });
      const formData = new FormData();
      formData.append("audio", blob, "answer.wav");
      formData.append("question", question);

      const resp = await fetch("http://localhost:5000/api/evaluate", {
        method: "POST",
        body: formData,
      });

      if (!resp.ok) throw new Error("Server error " + resp.status);

      const data = await resp.json();
      setTranscript(data.transcript || "");
      setGemmaReply(data.gemma_reply || "");
      setScore(data.score);
      setFeedback(data.feedback || "");
      setCorrections(
        Array.isArray(data.corrections) ? data.corrections : []
      );
      setCorrectedAnswer(data.corrected_answer || "");
    } catch (err) {
      setError("Processing failed: " + err.message);
    }

    setLoading(false);
  }

  // -----------------------------
  // Reset everything
  // -----------------------------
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
    setQuestion("Introduce yourself");
    setError("");
  }

  return (
    <div className="wg-container">
      <div className="wg-card">
        {/* Header */}
        <header className="wg-header">
          <div>
            <h1 className="wg-title">Whisper + Gemma</h1>
            <div className="wg-sub">Local speech scoring</div>
          </div>
          <div className="wg-badge">Offline</div>
        </header>

        {/* Question + Controls */}
        <section className="wg-top">
          <div className="wg-main">
            <label className="wg-label">Question</label>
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
            </div>

            {audioUrl && (
              <div className="wg-audio">
                <audio controls src={audioUrl}></audio>
              </div>
            )}

            {error && <div className="wg-error">{error}</div>}
          </div>

          {/* Sidebar */}
          <aside className="wg-aside">
            <h3 className="wg-aside-title">Tips</h3>
            <ul className="wg-tips">
              <li>Speak clearly and naturally.</li>
              <li>Answer fully (8–20s).</li>
              <li>Reset to try again.</li>
            </ul>
          </aside>
        </section>

        {/* Transcript + Gemma Output */}
        <section className="wg-bottom">
          <div className="wg-left">
            {/* Transcript */}
            <h3>Transcript</h3>
            <p className="wg-transcript">{transcript || "—"}</p>

            {/* Collapsible Gemma Raw Reply (Option B) */}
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

          {/* Score + Feedback */}
          <div className="wg-right">
            {/* Score Ring */}
            <div className="wg-score-ring">
              <div className="wg-score">{score == null ? "—" : score}</div>
            </div>
            <div className="wg-score-meta">Overall score (0–10)</div>

            {/* Corrections */}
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

            {/* Corrected Answer */}
            <div style={{ marginTop: 12 }}>
              <h4>Corrected Answer</h4>
              <p className="wg-feedback">{correctedAnswer || "—"}</p>
            </div>

            {/* Feedback */}
            <div style={{ marginTop: 12 }}>
              <h4>Feedback</h4>
              <p className="wg-feedback">{feedback || "—"}</p>
            </div>
          </div>
        </section>

        <footer className="wg-footer">
          Built with local Whisper + Gemma — your data never leaves your PC
        </footer>
      </div>
    </div>
  );
}
