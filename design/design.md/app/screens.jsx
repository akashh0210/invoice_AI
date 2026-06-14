/* ============================================================
   screens.jsx — Login, Onboarding, Composer, Preview, Share, History
   Reads everything from a ctx object passed by app.jsx.
   ============================================================ */

/* ---------- shared bits ---------- */
function Mic({ live, onClick, size }) {
  return (
    <button className="mic" data-live={live ? "1" : "0"} onClick={onClick} aria-label="Voice input"
      style={size ? { width: size, height: size } : undefined}>
      <Icon name="mic" />
    </button>
  );
}
function Waveform() {
  const bars = [10, 18, 7, 22, 12, 20, 9, 16, 24, 11, 19, 8, 14];
  return (
    <div className="waveform" aria-hidden="true">
      {bars.map((h, i) => <i key={i} style={{ height: h, animationDelay: `${i * 0.07}s` }} />)}
    </div>
  );
}
function Brand({ size }) {
  return (
    <span className="brand">
      <span className="brand__mark"><Icon name="sparkle2" strokeWidth={0} style={{ fill: "currentColor" }} /></span>
      <span className="brand__name" style={size ? { fontSize: size } : undefined}>Invoice<b>AI</b></span>
    </span>
  );
}

/* responsive document scaler — keeps the full pro layout, scales to fit */
function DocScaler({ children, base = 720, max = 1, pad = 0 }) {
  const wrap = React.useRef(null);
  const [scale, setScale] = React.useState(max);
  const [h, setH] = React.useState(0);
  const inner = React.useRef(null);
  React.useLayoutEffect(() => {
    const measure = () => {
      if (!wrap.current || !inner.current) return;
      const w = wrap.current.clientWidth - pad * 2;
      const s = Math.min(max, w / base);
      setScale(s);
      setH(inner.current.offsetHeight * s);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  });
  return (
    <div ref={wrap} style={{ width: "100%", display: "flex", justifyContent: "center" }}>
      <div style={{ height: h, width: base * scale }}>
        <div ref={inner} style={{ width: base, transform: `scale(${scale})`, transformOrigin: "top left" }}>
          {children}
        </div>
      </div>
    </div>
  );
}

/* ======================= 1. LOGIN ======================= */
function LoginScreen({ ctx }) {
  const m = ctx.device === "mobile";
  return (
    <div className="screen" style={{ justifyContent: "center", alignItems: "center", padding: m ? 26 : 40, position: "relative", overflow: "hidden" }}>
      {/* faint sample doc behind */}
      <div aria-hidden="true" style={{
        position: "absolute", right: m ? -120 : -60, top: m ? 80 : 90, width: 360, opacity: 0.06,
        transform: "rotate(7deg)", pointerEvents: "none",
      }}>
        <InvoiceDoc inv={ctx.demoInvoice} aiFields={new Set()} feel={ctx.feel} readOnly aiHint={false} />
      </div>

      <div className="fade" style={{ width: "100%", maxWidth: 340, textAlign: "center", position: "relative", zIndex: 2 }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 26 }}>
          <span className="brand__mark" style={{ width: 56, height: 56, borderRadius: 16 }}>
            <Icon name="sparkle2" strokeWidth={0} style={{ fill: "currentColor", width: 30, height: 30 }} />
          </span>
        </div>
        <h1 style={{ fontSize: 30, margin: "0 0 10px", letterSpacing: "-0.02em", fontWeight: 700 }}>
          Invoice<span style={{ color: "var(--accent-2)" }}>AI</span>
        </h1>
        <p style={{ color: "var(--ink-2)", fontSize: 16, lineHeight: 1.5, margin: "0 0 32px" }}>
          Describe the work in a sentence.<br />Get a clean, professional invoice in seconds.
        </p>
        <button className="btn btn--ghost btn--block btn--lg" onClick={() => ctx.go("onboarding")}
          style={{ background: "var(--surface)", borderColor: "var(--line-2)", boxShadow: "var(--shadow-sm)" }}>
          <GoogleG /> Continue with Google
        </button>
        <p className="field__hint" style={{ marginTop: 18 }}>
          By continuing you agree to the Terms & Privacy Policy.
        </p>
      </div>
    </div>
  );
}

/* ======================= 2. ONBOARDING ======================= */
function OnboardingScreen({ ctx }) {
  const m = ctx.device === "mobile";
  const b = ctx.business;
  const setB = ctx.setBusiness;
  const [text, setText] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const capture = () => {
    setBusy(true);
    setText(ONBOARDING_SPEECH);
    setTimeout(() => { ctx.captureBusiness(); setBusy(false); }, 900);
  };

  const Field = ({ label, k, ph, multiline }) => (
    <div className="field">
      <label className="field__label">{label}</label>
      {multiline
        ? <textarea className="textarea" rows={2} value={b[k]} placeholder={ph} onChange={(e) => setB(k, e.target.value)} />
        : <input className="input" value={b[k]} placeholder={ph} onChange={(e) => setB(k, e.target.value)} />}
    </div>
  );

  return (
    <div className="screen">
      <div className="topbar">
        <div className="topbar__left"><Brand /></div>
        <span className="tag tag--muted">Set up once</span>
      </div>
      <div style={{ padding: m ? "22px 18px 32px" : "30px 40px 40px", maxWidth: 680, margin: "0 auto", width: "100%" }}>
        <h2 style={{ fontSize: m ? 23 : 27, margin: "0 0 6px", letterSpacing: "-0.02em" }}>Tell me about your business</h2>
        <p style={{ color: "var(--ink-2)", margin: "0 0 22px", fontSize: 15 }}>
          Say it once and I’ll put it on every invoice — name, address, how you get paid, tax.
        </p>

        {/* voice / free-text capture */}
        <div className="card" style={{ padding: 16, marginBottom: 20 }}>
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            <Mic live={busy} onClick={capture} />
            <div style={{ flex: 1 }}>
              <textarea className="textarea" rows={m ? 3 : 2} value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="e.g. “I’m Ravi, brand designer in Bengaluru, bill in rupees, net 14 days, no GST.”" />
              <div style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center", flexWrap: "wrap" }}>
                {busy
                  ? <span className="field__hint" style={{ display: "inline-flex", gap: 8, alignItems: "center", color: "var(--accent-2)" }}><Waveform /> Listening…</span>
                  : <span className="chip chip--accent" onClick={capture}><Icon name="sparkle" /> Try the example</span>}
              </div>
            </div>
          </div>
        </div>

        <div className="orline" style={{ margin: "4px 0 20px" }}>or fill the details</div>

        <div style={{ display: "grid", gridTemplateColumns: m ? "1fr" : "1fr 1fr", gap: 16 }}>
          <Field label="Business / your name" k="name" ph="Your name or studio" />
          <Field label="What you do" k="role" ph="e.g. Brand & Visual Design" />
          <div style={{ gridColumn: m ? "auto" : "1 / -1" }}><Field label="Address" k="address" ph="Street, city, PIN" multiline /></div>
          <Field label="Email" k="email" ph="you@email.com" />
          <Field label="Phone" k="phone" ph="+91 …" />
        </div>

        {/* defaults row */}
        <div style={{ display: "grid", gridTemplateColumns: m ? "1fr 1fr" : "repeat(3, 1fr)", gap: 16, marginTop: 18 }}>
          <div className="field">
            <label className="field__label">Currency</label>
            <div className="input" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", color: "var(--ink)" }}>
              <span>₹ Indian Rupee</span><span className="tag tag--muted">INR</span>
            </div>
          </div>
          <div className="field">
            <label className="field__label">Payment terms</label>
            <input className="input" value={b.terms} onChange={(e) => setB("terms", e.target.value)} placeholder="Net 14" />
          </div>
          <div className="field" style={{ gridColumn: m ? "1 / -1" : "auto" }}>
            <label className="field__label">Tax line <span className="field__hint" style={{ fontWeight: 400 }}>· optional</span></label>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="input" style={{ flex: 1 }} value={b.taxLabel} onChange={(e) => setB("taxLabel", e.target.value)} placeholder="GST" />
              <div className="input" style={{ width: 92, display: "flex", alignItems: "center", gap: 4 }}>
                <input value={b.taxRate} onChange={(e) => setB("taxRate", Number(e.target.value) || 0)} type="number"
                  style={{ border: "none", outline: "none", width: "100%", background: "transparent", font: "inherit", textAlign: "right" }} />
                <span style={{ color: "var(--ink-3)" }}>%</span>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 26 }}>
          <button className="btn btn--primary btn--lg" disabled={!b.name} onClick={() => ctx.go("composer")}>
            Continue <Icon name="arrowRight" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ======================= 3. COMPOSER ======================= */
function StructPreview({ ctx }) {
  const c = ctx.composer;
  const inv = ctx.draft;
  if (c.phase === "idle") {
    return (
      <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", color: "var(--ink-3)", gap: 12, padding: 24 }}>
        <Icon name="receipt" style={{ width: 34, height: 34 }} strokeWidth={1.4} />
        <div style={{ maxWidth: 220, fontSize: 14, lineHeight: 1.5 }}>Your invoice builds here as you speak — line items, totals and tax, live.</div>
      </div>
    );
  }
  if (c.phase === "parsing" && c.revealed === 0) {
    return (
      <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "var(--accent-2)", gap: 14 }}>
        <Icon name="sparkle" style={{ width: 30, height: 30 }} />
        <span style={{ display: "inline-flex", gap: 9, alignItems: "center", fontWeight: 600 }}>
          Reading your words <span className="dots-load"><i /><i /><i /></span>
        </span>
      </div>
    );
  }
  const totals = computeTotals(inv);
  const items = inv.lineItems.slice(0, c.revealed);
  const allIn = c.revealed >= inv.lineItems.length;
  return (
    <div className="struct">
      <div className="eyebrow" style={{ display: "flex", alignItems: "center", gap: 8 }}><Icon name="sparkle" style={{ width: 14, height: 14 }} /> Live preview</div>
      {items.map((it) => (
        <div className="struct__row" key={it.id}>
          <div className="struct__desc">{it.description}<small>{it.quantity} × {formatMoney(it.unitPrice)}</small></div>
          <div className="struct__amt">{formatMoney(it.quantity * it.unitPrice)}</div>
        </div>
      ))}
      {allIn && (
        <div className="fade" style={{ padding: "4px 4px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, color: "var(--ink-2)", padding: "5px 0" }}>
            <span>Subtotal</span><span style={{ fontFamily: "var(--mono)" }}>{formatMoney(totals.subtotal)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, color: "var(--ink-2)", padding: "5px 0" }}>
            <span>{inv.taxLabel} {inv.taxRate}%</span><span style={{ fontFamily: "var(--mono)" }}>{formatMoney(totals.tax)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 17, padding: "9px 0 0", marginTop: 4, borderTop: "1px solid var(--line-2)" }}>
            <span>Total</span><span style={{ fontFamily: "var(--mono)", color: "var(--accent-2)" }}>{formatMoney(totals.total)}</span>
          </div>
        </div>
      )}
      {allIn && inv.clarifyingQuestions.length > 0 && (
        <div className="qbox fade">
          <div className="qbox__head"><Icon name="sparkle" style={{ width: 15, height: 15 }} /> A couple of things I didn’t want to guess</div>
          {inv.clarifyingQuestions.map((q, i) => (
            <div key={i} style={{ fontSize: 13, color: "var(--accent-2)", display: "flex", gap: 8 }}>
              <span className="needsdot" style={{ marginTop: 6 }} /> {q}
            </div>
          ))}
          <div className="field__hint" style={{ color: "var(--accent-2)", opacity: .8 }}>You’ll fill these on the next screen — I never invent client details.</div>
        </div>
      )}
      {allIn && (
        <button className="btn btn--primary btn--block fade" style={{ marginTop: 6 }} onClick={() => ctx.go("preview")}>
          Review &amp; edit invoice <Icon name="arrowRight" />
        </button>
      )}
    </div>
  );
}

function ComposerInput({ ctx, m }) {
  const c = ctx.composer;
  const live = c.phase === "listening";
  const editing = c.phase === "idle";
  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        <div className="eyebrow">New invoice</div>
        <h2 style={{ fontSize: m ? 21 : 26, margin: 0, letterSpacing: "-0.02em", lineHeight: 1.18 }}>What did you do, and for whom?</h2>
        <p style={{ color: "var(--ink-2)", margin: 0, fontSize: 14.5 }}>Type it or tap the mic. One messy sentence is fine.</p>
      </div>

      <div className="card" style={{ padding: 16, position: "relative" }}>
        <textarea className="textarea" rows={m ? 4 : 5} value={c.text} disabled={!editing}
          onChange={(e) => ctx.composerSetText(e.target.value)}
          placeholder="e.g. “Logo design 5000, two banners at 1500 each, 3 hrs revisions at 800/hr, plus 18% GST, due in 14 days.”"
          style={{ border: "none", padding: 0, fontSize: 16, minHeight: m ? 90 : 110 }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
          {live
            ? <span className="field__hint" style={{ display: "inline-flex", gap: 9, alignItems: "center", color: "#c0392b" }}><Waveform /> Listening…</span>
            : <span className="field__hint">{c.text.length} chars</span>}
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Mic live={live} onClick={ctx.composerVoice} size={44} />
            <button className="btn btn--primary" disabled={!c.text.trim() || c.phase === "parsing"} onClick={ctx.composerGenerate}>
              <Icon name="sparkle" /> Generate
            </button>
          </div>
        </div>
      </div>

      {editing && (
        <div>
          <div className="field__hint" style={{ marginBottom: 8 }}>Or try one of these</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {[COMPOSER_SPEECH,
              "Website redesign for Anand Sweets, 45000, 50% advance, due by month end.",
              "Math tuition, 12 sessions at 600 each for Priya, due next Friday."].map((ex, i) => (
              <button key={i} className="chip" style={{ textAlign: "left", justifyContent: "flex-start", lineHeight: 1.4, padding: "10px 13px" }}
                onClick={() => ctx.composerExample(ex)}>
                <Icon name="receipt" style={{ flex: "none" }} /> <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ex}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function ComposerScreen({ ctx }) {
  const m = ctx.device === "mobile";
  if (m) {
    return (
      <div className="screen">
        <div className="topbar">
          <div className="topbar__left">
            <button className="iconbtn" onClick={() => ctx.go("history")} aria-label="Invoices"><Icon name="arrowLeft" /></button>
            <span className="topbar__title">New invoice</span>
          </div>
          <Brand />
        </div>
        <div style={{ padding: "18px 18px 28px", display: "flex", flexDirection: "column", gap: 18 }}>
          <ComposerInput ctx={ctx} m />
          {ctx.composer.phase !== "idle" && (
            <div className="card" style={{ padding: 16, minHeight: 160 }}><StructPreview ctx={ctx} /></div>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="screen">
      <div className="topbar">
        <div className="topbar__left">
          <button className="iconbtn" onClick={() => ctx.go("history")} aria-label="Invoices"><Icon name="arrowLeft" /></button>
          <Brand />
        </div>
        <span className="tag tag--muted">Step 1 · Describe</span>
      </div>
      <div className="compose">
        <div className="compose__left"><ComposerInput ctx={ctx} /></div>
        <div className="compose__right"><StructPreview ctx={ctx} /></div>
      </div>
    </div>
  );
}

/* ======================= 4. PREVIEW (editable) ======================= */
function PreviewScreen({ ctx }) {
  const m = ctx.device === "mobile";
  const stats = ctx.editStats;
  const inv = ctx.invoice;
  const needsClient = !inv.client.name;
  return (
    <div className="screen">
      <div className="topbar">
        <div className="topbar__left">
          <button className="iconbtn" onClick={() => ctx.go("composer")} aria-label="Back"><Icon name="arrowLeft" /></button>
          {!m && <span className="topbar__title">Review &amp; edit</span>}
          <span className="tag tag--ai" title="Of the fields the AI filled, how many you changed">
            <Icon name="sparkle" style={{ width: 12, height: 12 }} /> {stats.edited}/{stats.filled} edited
          </span>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {!m && (
            <button className={"chip" + (ctx.aiHint ? " chip--accent" : "")} onClick={() => ctx.setAiHint(!ctx.aiHint)}>
              <Icon name="sparkle" /> {ctx.aiHint ? "Highlighting AI fields" : "Show AI fields"}
            </button>
          )}
          <button className="btn btn--primary" onClick={() => ctx.go("share")}>
            {m ? "Save" : "Looks good"} <Icon name="arrowRight" />
          </button>
        </div>
      </div>

      <div style={{ padding: m ? "14px 12px 30px" : "22px 28px 36px", background: "var(--surface-2)", flex: 1, overflowY: "auto" }}>
        {/* AI explainer + clarifying */}
        <div style={{ maxWidth: 720, margin: "0 auto 16px" }}>
          {needsClient ? (
            <div className="qbox">
              <div className="qbox__head"><Icon name="sparkle" style={{ width: 15, height: 15 }} /> Two fields I left for you</div>
              <div style={{ fontSize: 13.5, color: "var(--accent-2)" }}>I never invent a client — add who this is for. Tap the highlighted fields, or use what I found in your history:</div>
              <div>
                <button className="chip chip--accent" onClick={ctx.applyClientSuggestion}>
                  <Icon name="plus" /> Use “{CLIENT_SUGGESTION.name}”
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--ink-2)", fontSize: 13.5 }}>
              <Icon name="sparkle" style={{ width: 16, height: 16, color: "var(--accent-2)" }} />
              Every highlighted field is editable. We log the AI’s draft vs. your final values.
              {m && (
                <button className={"chip" + (ctx.aiHint ? " chip--accent" : "")} style={{ marginLeft: "auto" }} onClick={() => ctx.setAiHint(!ctx.aiHint)}>
                  <Icon name="sparkle" /> AI
                </button>
              )}
            </div>
          )}
        </div>

        {/* the document */}
        <div style={{ maxWidth: 760, margin: "0 auto" }}>
          <div className="card" style={{ overflow: "hidden", boxShadow: "var(--shadow-lg)", border: "1px solid var(--line-2)" }}>
            <DocScaler base={720} max={m ? 1 : 1}>
              <InvoiceDoc inv={inv} original={ctx.original} aiFields={ctx.aiFields}
                feel={ctx.feel} aiHint={ctx.aiHint} onChange={ctx.setInvoice} />
            </DocScaler>
          </div>
          <p className="field__hint" style={{ textAlign: "center", marginTop: 14 }}>
            One template, sized for A4 — exactly how it prints and shares.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ======================= 5. SHARE ======================= */
function ShareScreen({ ctx }) {
  const m = ctx.device === "mobile";
  const inv = ctx.invoice;
  const totals = computeTotals(inv);
  return (
    <div className="screen">
      <div className="topbar">
        <div className="topbar__left">
          <button className="iconbtn" onClick={() => ctx.go("preview")} aria-label="Back to edit"><Icon name="arrowLeft" /></button>
          {!m && <span className="topbar__title">Share invoice</span>}
        </div>
        <button className="chip" onClick={() => ctx.go("history")}>All invoices <Icon name="chevronRight" /></button>
      </div>

      <div style={{ padding: m ? "26px 20px 34px" : "34px 40px", maxWidth: 560, margin: "0 auto", width: "100%" }}>
        <div className="fade" style={{ textAlign: "center", marginBottom: 26 }}>
          <div style={{ width: 56, height: 56, borderRadius: "50%", background: "var(--positive-soft)", color: "var(--positive)", display: "grid", placeItems: "center", margin: "0 auto 14px" }}>
            <Icon name="check" strokeWidth={2.4} style={{ width: 28, height: 28 }} />
          </div>
          <h2 style={{ fontSize: m ? 22 : 26, margin: "0 0 6px", letterSpacing: "-0.02em" }}>Invoice ready to send</h2>
          <p style={{ color: "var(--ink-2)", margin: 0, fontSize: 15 }}>
            {inv.invoiceNumber} · {formatMoney(totals.total)} to {inv.client.name || "your client"}
          </p>
        </div>

        {/* thumbnail */}
        <div className="card" style={{ overflow: "hidden", marginBottom: 20, boxShadow: "var(--shadow)" }}>
          <div style={{ maxHeight: 230, overflow: "hidden", borderBottom: "1px solid var(--line)" }}>
            <DocScaler base={720} max={1}>
              <InvoiceDoc inv={inv} aiFields={new Set()} feel={ctx.feel} readOnly aiHint={false} />
            </DocScaler>
          </div>
        </div>

        {/* share link */}
        <div className="field" style={{ marginBottom: 16 }}>
          <label className="field__label"><Icon name="link" style={{ width: 15, height: 15 }} /> Shareable link <span className="tag tag--muted" style={{ marginLeft: 4 }}><Icon name="lock" style={{ width: 11, height: 11 }} /> view-only</span></label>
          <div className="linkbox">
            <span className="linkbox__url">{ctx.shareUrl}</span>
            <button className="btn btn--soft btn--sm" onClick={ctx.copyLink}>
              <Icon name={ctx.copied ? "check" : "copy"} /> {ctx.copied ? "Copied" : "Copy"}
            </button>
          </div>
          <span className="field__hint">Anyone with the link can view &amp; download. Only you can edit.</span>
        </div>

        <div style={{ display: "flex", gap: 10, flexDirection: m ? "column" : "row" }}>
          <button className="btn btn--primary btn--lg" style={{ flex: 1 }} onClick={ctx.downloadPdf}>
            <Icon name="download" /> Download PDF
          </button>
          <button className="btn btn--ghost btn--lg" style={{ flex: 1 }} onClick={ctx.copyLink}>
            <Icon name="share" /> Copy link
          </button>
        </div>
      </div>
    </div>
  );
}

/* ======================= 6. HISTORY ======================= */
function HistoryScreen({ ctx }) {
  const m = ctx.device === "mobile";
  const statusTag = { paid: "tag--positive", sent: "tag--muted", viewed: "tag--ai", draft: "tag--muted" };
  return (
    <div className="screen">
      <div className="topbar">
        <div className="topbar__left"><Brand /></div>
        <button className="btn btn--primary btn--sm" onClick={ctx.newInvoice}><Icon name="plus" /> New invoice</button>
      </div>
      <div style={{ padding: m ? "20px 16px 30px" : "26px 36px 36px", maxWidth: 760, margin: "0 auto", width: "100%" }}>
        <h2 style={{ fontSize: m ? 21 : 24, margin: "0 0 4px", letterSpacing: "-0.02em" }}>Your invoices</h2>
        <p style={{ color: "var(--ink-2)", margin: "0 0 18px", fontSize: 14.5 }}>{ctx.history.length} invoices · tap to view or re-share.</p>
        <div className="card" style={{ overflow: "hidden" }}>
          {ctx.history.map((h) => (
            <div className="row" key={h.id} onClick={() => ctx.openInvoice(h)}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: "var(--surface-3)", color: "var(--ink-2)", display: "grid", placeItems: "center", flex: "none" }}>
                <Icon name="receipt" style={{ width: 18, height: 18 }} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{h.client}</div>
                <div className="row__num">{h.number} · {fmtDate(h.date)}</div>
              </div>
              <span className={"tag " + statusTag[h.status]} style={{ textTransform: "capitalize" }}>{h.status}</span>
              <div className="row__amt">{formatMoney(h.amount)}</div>
              {!m && <Icon name="chevronRight" style={{ width: 18, height: 18, color: "var(--ink-3)" }} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

Object.assign(window, {
  LoginScreen, OnboardingScreen, ComposerScreen, PreviewScreen, ShareScreen, HistoryScreen, DocScaler, Brand,
});
