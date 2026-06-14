"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { getClientAuth, getDb } from "@/lib/firebase/client";
import { Icon } from "@/components/Icon";

interface Form {
  businessName: string;
  role: string;
  address: string;
  email: string;
  phone: string;
  paymentTerms: string;
  taxLabel: string;
  taxRate: number;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Form>({
    businessName: "",
    role: "",
    address: "",
    email: "",
    phone: "",
    paymentTerms: "Net 14 — payment due within 14 days of issue.",
    taxLabel: "GST",
    taxRate: 0,
  });

  useEffect(() => {
    const unsub = onAuthStateChanged(getClientAuth(), (u) => {
      if (u) {
        setUid(u.uid);
        setForm((f) => (f.email ? f : { ...f, email: u.email ?? "" }));
      }
    });
    return () => unsub();
  }, []);

  const set = <K extends keyof Form>(k: K, v: Form[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!uid || !form.businessName.trim()) return;
    setSaving(true);
    await setDoc(
      doc(getDb(), "users", uid),
      {
        businessName: form.businessName.trim(),
        role: form.role.trim(),
        address: form.address.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        defaultCurrency: "INR",
        paymentTerms: form.paymentTerms.trim(),
        taxLabel: form.taxLabel.trim() || "GST",
        taxRate: Number(form.taxRate) || 0,
        onboardingComplete: true,
        updatedAt: Date.now(),
      },
      { merge: true },
    );
    router.replace("/");
    router.refresh();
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
        <span className="tag tag--muted">Set up once</span>
      </div>

      <div
        style={{
          padding: "30px 24px 48px",
          maxWidth: 680,
          margin: "0 auto",
          width: "100%",
        }}
      >
        <h2 style={{ fontSize: 27, margin: "0 0 6px", letterSpacing: "-0.02em" }}>
          Tell me about your business
        </h2>
        <p style={{ color: "var(--ink-2)", margin: "0 0 22px", fontSize: 15 }}>
          Say it once and I&rsquo;ll put it on every invoice — name, address, how
          you get paid, tax.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <div className="field">
            <label className="field__label">Business / your name</label>
            <input
              className="input"
              value={form.businessName}
              placeholder="Your name or studio"
              onChange={(e) => set("businessName", e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">What you do</label>
            <input
              className="input"
              value={form.role}
              placeholder="e.g. Brand & Visual Design"
              onChange={(e) => set("role", e.target.value)}
            />
          </div>
          <div style={{ gridColumn: "1 / -1" }} className="field">
            <label className="field__label">Address</label>
            <textarea
              className="textarea"
              rows={2}
              value={form.address}
              placeholder="Street, city, PIN"
              onChange={(e) => set("address", e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">Email</label>
            <input
              className="input"
              value={form.email}
              placeholder="you@email.com"
              onChange={(e) => set("email", e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">Phone</label>
            <input
              className="input"
              value={form.phone}
              placeholder="+91 …"
              onChange={(e) => set("phone", e.target.value)}
            />
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 16,
            marginTop: 18,
          }}
        >
          <div className="field">
            <label className="field__label">Currency</label>
            <div
              className="input"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                color: "var(--ink)",
              }}
            >
              <span>₹ Indian Rupee</span>
              <span className="tag tag--muted">INR</span>
            </div>
          </div>
          <div className="field">
            <label className="field__label">Payment terms</label>
            <input
              className="input"
              value={form.paymentTerms}
              onChange={(e) => set("paymentTerms", e.target.value)}
              placeholder="Net 14"
            />
          </div>
          <div className="field">
            <label className="field__label">
              Tax line{" "}
              <span className="field__hint" style={{ fontWeight: 400 }}>
                · optional
              </span>
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="input"
                style={{ flex: 1 }}
                value={form.taxLabel}
                onChange={(e) => set("taxLabel", e.target.value)}
                placeholder="GST"
              />
              <div
                className="input"
                style={{
                  width: 92,
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <input
                  value={form.taxRate}
                  onChange={(e) => set("taxRate", Number(e.target.value) || 0)}
                  type="number"
                  style={{
                    border: "none",
                    outline: "none",
                    width: "100%",
                    background: "transparent",
                    font: "inherit",
                    textAlign: "right",
                  }}
                />
                <span style={{ color: "var(--ink-3)" }}>%</span>
              </div>
            </div>
          </div>
        </div>

        <div
          style={{ display: "flex", justifyContent: "flex-end", marginTop: 26 }}
        >
          <button
            className="btn btn--primary btn--lg"
            disabled={!form.businessName.trim() || !uid || saving}
            onClick={submit}
          >
            {saving ? "Saving…" : "Continue"} <Icon name="arrowRight" />
          </button>
        </div>
      </div>
    </div>
  );
}
