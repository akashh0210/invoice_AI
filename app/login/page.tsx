"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithPopup } from "firebase/auth";
import { getClientAuth, googleProvider } from "@/lib/firebase/client";
import { Icon, GoogleG } from "@/components/Icon";

export default function LoginPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const cred = await signInWithPopup(getClientAuth(), googleProvider);
      const idToken = await cred.user.getIdToken();
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      if (!res.ok) throw new Error("session");
      router.replace("/");
      router.refresh();
    } catch {
      setError("Sign-in failed. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div
      className="screen"
      style={{
        justifyContent: "center",
        alignItems: "center",
        padding: 40,
        minHeight: "100vh",
      }}
    >
      <div
        className="fade"
        style={{ width: "100%", maxWidth: 340, textAlign: "center" }}
      >
        <div
          style={{ display: "flex", justifyContent: "center", marginBottom: 26 }}
        >
          <span
            className="brand__mark"
            style={{ width: 56, height: 56, borderRadius: 16 }}
          >
            <Icon
              name="sparkle2"
              strokeWidth={0}
              style={{ fill: "currentColor", width: 30, height: 30 }}
            />
          </span>
        </div>
        <h1
          style={{
            fontSize: 30,
            margin: "0 0 10px",
            letterSpacing: "-0.02em",
            fontWeight: 700,
          }}
        >
          Invoice<span style={{ color: "var(--accent-2)" }}>AI</span>
        </h1>
        <p
          style={{
            color: "var(--ink-2)",
            fontSize: 16,
            lineHeight: 1.5,
            margin: "0 0 32px",
          }}
        >
          Describe the work in a sentence.
          <br />
          Get a clean, professional invoice in seconds.
        </p>
        <button
          className="btn btn--ghost btn--block btn--lg"
          onClick={signIn}
          disabled={busy}
          style={{
            background: "var(--surface)",
            borderColor: "var(--line-2)",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          <GoogleG /> {busy ? "Signing in…" : "Continue with Google"}
        </button>
        {error && (
          <p
            className="field__hint"
            style={{ marginTop: 14, color: "#c0392b" }}
          >
            {error}
          </p>
        )}
        <p className="field__hint" style={{ marginTop: 18 }}>
          By continuing you agree to the Terms &amp; Privacy Policy.
        </p>
      </div>
    </div>
  );
}
