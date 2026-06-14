"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { useSpeechInput } from "@/components/useSpeechInput";

const EXAMPLES = [
  "Logo design 5000, two banners at 1500 each, 3 hours of revisions at 800 an hour, plus 18% GST, due in 14 days.",
  "Website redesign for Anand Sweets, 45000, 50% advance, due by month end.",
  "Math tuition, 12 sessions at 600 each for Priya, due next Friday.",
];

export function Composer() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<"idle" | "parsing">("idle");
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<string[]>([]);
  const voice = useSpeechInput();

  const generate = async () => {
    voice.stop();
    if (!text.trim()) return;
    setPhase("parsing");
    setError(null);
    setQuestions([]);
    try {
      const res = await fetch("/api/invoice/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Couldn't read that into an invoice.");
        setQuestions(data.clarifyingQuestions ?? []);
        setPhase("idle");
        return;
      }
      router.push(`/invoices/${data.id}/edit`);
    } catch {
      setError("Something went wrong. Please try again.");
      setPhase("idle");
    }
  };

  const busy = phase === "parsing";

  const handleMic = () => {
    if (busy) return;
    if (voice.listening) {
      voice.stop();
    } else {
      voice.start((t) =>
        setText((prev) => (prev.trim() ? prev.trimEnd() + " " : "") + t.trim()),
      );
    }
  };

  return (
    <div className="screen">
      <div className="topbar">
        <div className="topbar__left">
          <span className="brand">
            <span className="brand__mark">
              <Icon
                name="sparkle2"
                strokeWidth={0}
                style={{ fill: "currentColor" }}
              />
            </span>
            <span className="brand__name">
              Invoice<b>AI</b>
            </span>
          </span>
        </div>
        <Link className="chip" href="/invoices">
          <Icon name="receipt" /> Invoices
        </Link>
      </div>

      <div
        style={{
          padding: "30px 24px 40px",
          maxWidth: 620,
          margin: "0 auto",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <div className="eyebrow">New invoice</div>
          <h2
            style={{
              fontSize: 26,
              margin: 0,
              letterSpacing: "-0.02em",
              lineHeight: 1.18,
            }}
          >
            What did you do, and for whom?
          </h2>
          <p style={{ color: "var(--ink-2)", margin: 0, fontSize: 14.5 }}>
            Type one messy sentence — items, amounts, who it&rsquo;s for, when
            it&rsquo;s due. I&rsquo;ll structure it.
          </p>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <textarea
            className="textarea"
            rows={5}
            value={text}
            disabled={busy}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. “Logo design 5000, two banners at 1500 each, 3 hrs revisions at 800/hr, plus 18% GST, due in 14 days.”"
            style={{
              border: "none",
              padding: 0,
              fontSize: 16,
              minHeight: 110,
            }}
          />
          {voice.listening && voice.interim && (
            <div
              className="field__hint"
              style={{
                marginTop: 8,
                fontStyle: "italic",
                color: "var(--ink-3)",
              }}
            >
              {voice.interim}
            </div>
          )}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 12,
            }}
          >
            <span className="field__hint">
              {voice.listening ? (
                <span
                  style={{
                    display: "inline-flex",
                    gap: 8,
                    alignItems: "center",
                    color: "#c0392b",
                  }}
                >
                  <span className="waveform">
                    {[10, 18, 7, 22, 12, 20, 9].map((h, i) => (
                      <i
                        key={i}
                        style={{ height: h, animationDelay: `${i * 0.07}s` }}
                      />
                    ))}
                  </span>{" "}
                  Listening…
                </span>
              ) : (
                `${text.length} chars`
              )}
            </span>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              {voice.supported && (
                <button
                  type="button"
                  className="mic"
                  data-live={voice.listening ? "1" : "0"}
                  onClick={handleMic}
                  disabled={busy}
                  aria-label={
                    voice.listening ? "Stop voice input" : "Start voice input"
                  }
                  style={{ width: 44, height: 44 }}
                >
                  <Icon name="mic" />
                </button>
              )}
              <button
                className="btn btn--primary"
                disabled={!text.trim() || busy}
                onClick={generate}
              >
                <Icon name="sparkle" />{" "}
                {busy ? "Reading your words…" : "Generate"}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="qbox">
            <div className="qbox__head">
              <Icon name="sparkle" style={{ width: 15, height: 15 }} /> {error}
            </div>
            {questions.map((q, i) => (
              <div
                key={i}
                style={{
                  fontSize: 13,
                  color: "var(--accent-2)",
                  display: "flex",
                  gap: 8,
                }}
              >
                <span className="needsdot" style={{ marginTop: 6 }} /> {q}
              </div>
            ))}
          </div>
        )}

        {phase === "idle" && (
          <div>
            <div className="field__hint" style={{ marginBottom: 8 }}>
              Or try one of these
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {EXAMPLES.map((ex, i) => (
                <button
                  key={i}
                  className="chip"
                  style={{
                    textAlign: "left",
                    justifyContent: "flex-start",
                    lineHeight: 1.4,
                    padding: "10px 13px",
                  }}
                  onClick={() => setText(ex)}
                >
                  <Icon name="receipt" style={{ flex: "none" }} />{" "}
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {ex}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
