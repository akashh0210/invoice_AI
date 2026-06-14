/* ============================================================
   app.jsx — store, side-by-side desktop+mobile frames, tweaks, mount
   ============================================================ */
const { useState, useRef, useEffect, useCallback, useMemo } = React;

const ACCENTS = [
  { hex: "#bf6038", accent: "oklch(0.60 0.125 42)", accent2: "oklch(0.55 0.115 44)", soft: "oklch(0.95 0.03 50)", line: "oklch(0.86 0.06 48)" },
  { hex: "#c8932f", accent: "oklch(0.66 0.12 72)",  accent2: "oklch(0.60 0.115 72)", soft: "oklch(0.95 0.04 82)", line: "oklch(0.86 0.07 80)" },
  { hex: "#5159b0", accent: "oklch(0.55 0.12 268)", accent2: "oklch(0.50 0.12 268)", soft: "oklch(0.95 0.03 270)", line: "oklch(0.87 0.05 270)" },
  { hex: "#4a4744", accent: "oklch(0.40 0.02 60)",  accent2: "oklch(0.33 0.02 60)",  soft: "oklch(0.93 0.008 70)", line: "oklch(0.85 0.01 70)" },
];

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": "#bf6038",
  "feel": "classic",
  "aiHint": true
}/*EDITMODE-END*/;

const BLANK_BUSINESS = {
  name: "", role: "", monogram: "", logoUrl: null, address: "", email: "", phone: "",
  currency: "INR", terms: "Net 14 — payment due within 14 days of issue.",
  taxLabel: "GST", taxRate: 0,
  bankName: "HDFC Bank · Indiranagar", bankAcct: "5012 8841 0023", bankIfsc: "HDFC0001234", upi: "ravikumar@hdfcbank",
};

function monogramOf(name) {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "—";
  return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
}

// demo invoice used decoratively on the login screen
function demoInvoiceFor(business) {
  const { invoice } = buildSeedInvoice({ ...SEED_BUSINESS });
  return { ...invoice, client: { ...CLIENT_SUGGESTION } };
}

function invoiceFromHistory(h, business) {
  return {
    invoiceNumber: h.number, issueDate: fmtDate(h.date), dueDate: fmtDate(addDaysISO(h.date, 14)),
    currency: "INR", business: { ...business },
    client: { name: h.client, email: "", address: "" },
    lineItems: [{ id: "x1", description: "Professional services", detail: "", quantity: 1, unitPrice: h.amount }],
    taxLabel: business.taxLabel, taxRate: 0, notes: business.terms, clarifyingQuestions: [],
  };
}

const SCREEN_PATH = { login: "login", onboarding: "setup", composer: "new", preview: "review", share: "share", history: "invoices" };

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [screen, setScreen] = useState("login");
  const [business, setBusinessState] = useState(BLANK_BUSINESS);
  const [composer, setComposer] = useState({ phase: "idle", text: "", revealed: 0 });
  const [invoice, setInvoiceState] = useState(null);
  const [original, setOriginal] = useState(null);
  const [aiFields, setAiFields] = useState(new Set());
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState(null);
  const [history, setHistory] = useState(seedHistory);
  const timers = useRef([]);
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const after = (ms, fn) => { const id = setTimeout(fn, ms); timers.current.push(id); return id; };

  // apply accent to CSS vars
  useEffect(() => {
    const a = ACCENTS.find((x) => x.hex.toLowerCase() === String(t.accent).toLowerCase()) || ACCENTS[0];
    const root = document.getElementById("root");
    root.style.setProperty("--accent", a.accent);
    root.style.setProperty("--accent-2", a.accent2);
    root.style.setProperty("--accent-soft", a.soft);
    root.style.setProperty("--accent-line", a.line);
  }, [t.accent]);

  const flashToast = (msg) => { setToast(msg); after(1900, () => setToast(null)); };

  // ----- actions -----
  const go = (name) => { setScreen(name); const v = document.querySelectorAll(".viewport"); v.forEach((el) => (el.scrollTop = 0)); };

  const setBusiness = (k, v) => setBusinessState((b) => {
    const next = { ...b, [k]: v };
    if (k === "name") next.monogram = monogramOf(v);
    return next;
  });
  const captureBusiness = () => setBusinessState({ ...SEED_BUSINESS, monogram: monogramOf(SEED_BUSINESS.name) });

  const buildInvoice = useCallback(() => {
    const biz = business.name ? business : { ...SEED_BUSINESS };
    const { invoice: inv, aiFields: af } = buildSeedInvoice(biz);
    inv.issueDate = fmtDate(inv.issueDate);
    inv.dueDate = fmtDate(inv.dueDate);
    setInvoiceState(inv);
    setOriginal(structuredCloneSafe(inv));
    setAiFields(af);
    return inv;
  }, [business]);

  const runParse = () => {
    buildInvoice();
    setComposer((c) => ({ ...c, phase: "parsing", revealed: 0 }));
    const items = parsedLineItemsCount();
    after(750, () => {
      const reveal = (i) => {
        setComposer((c) => ({ ...c, revealed: i }));
        if (i < items) after(430, () => reveal(i + 1));
        else setComposer((c) => ({ ...c, phase: "done" }));
      };
      reveal(1);
    });
  };

  const composerSetText = (text) => setComposer((c) => ({ ...c, text }));
  const composerGenerate = () => { clearTimers(); runParse(); };
  const composerExample = (ex) => { clearTimers(); setComposer({ phase: "idle", text: ex, revealed: 0 }); after(120, runParse); };
  const composerVoice = () => {
    clearTimers();
    setComposer({ phase: "listening", text: "", revealed: 0 });
    const full = COMPOSER_SPEECH;
    let i = 0;
    const type = () => {
      i += Math.max(1, Math.round(Math.random() * 2) + 1);
      setComposer((c) => ({ ...c, text: full.slice(0, i) }));
      if (i < full.length) after(34, type);
      else after(380, runParse);
    };
    type();
  };
  const newInvoice = () => { clearTimers(); setComposer({ phase: "idle", text: "", revealed: 0 }); setInvoiceState(null); go("composer"); };

  const setInvoice = (updater) => setInvoiceState((prev) => (typeof updater === "function" ? updater(prev) : updater));
  const applyClientSuggestion = () => setInvoiceState((prev) => ({ ...prev, client: { ...CLIENT_SUGGESTION } }));

  const copyLink = () => {
    try { navigator.clipboard && navigator.clipboard.writeText(shareUrl); } catch (e) {}
    setCopied(true); flashToast("Link copied to clipboard"); after(1700, () => setCopied(false));
  };
  const downloadPdf = () => { flashToast("Opening print dialog…"); after(450, () => window.print()); };

  const openInvoice = (h) => {
    const inv = invoiceFromHistory(h, business.name ? business : SEED_BUSINESS);
    setInvoiceState(inv); setOriginal(structuredCloneSafe(inv)); setAiFields(new Set());
    go("share");
  };

  const shareUrl = useMemo(() => {
    const id = invoice ? invoice.invoiceNumber.split("-").pop().toLowerCase() : "draft";
    return `invoiceai.app/i/${id}9f2`;
  }, [invoice]);

  const editStats = useMemo(
    () => (invoice && original ? computeEditStats(invoice, original, aiFields) : { filled: 0, edited: 0 }),
    [invoice, original, aiFields]
  );

  const demoInvoice = useMemo(() => demoInvoiceFor(business), []);

  const makeCtx = (device) => ({
    device, screen, go,
    business, setBusiness, captureBusiness,
    composer, composerSetText, composerGenerate, composerExample, composerVoice,
    draft: invoice, invoice, original, aiFields, setInvoice, applyClientSuggestion,
    feel: t.feel, aiHint: t.aiHint, setAiHint: (v) => setTweak("aiHint", v),
    editStats, shareUrl, copied, copyLink, downloadPdf, history, openInvoice, newInvoice,
    demoInvoice, toast,
  });

  // ----- stage fit-to-viewport -----
  const innerRef = useRef(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => {
      const pad = 80;
      const w = 1000 + 56 + 384;      // browser + gap + phone
      const h = 820;                  // tallest frame + label
      const s = Math.min(1, (window.innerWidth - pad) / w, (window.innerHeight - pad) / h);
      setScale(Math.max(0.34, s));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const ctxD = makeCtx("desktop");
  const ctxM = makeCtx("mobile");

  return (
    <div className="stage">
      <div className="stage__inner" ref={innerRef} style={{ transform: `scale(${scale})` }}>
        {/* desktop */}
        <div className="framewrap">
          <div className="framewrap__label"><Icon name="globe" /> Desktop web</div>
          <div className="browser">
            <div className="browser__bar">
              <div className="browser__dots"><i /><i /><i /></div>
              <div className="browser__url"><Icon name="lock" strokeWidth={2} /> invoiceai.app/{SCREEN_PATH[screen]}</div>
            </div>
            <div className="browser__body"><div className="viewport"><AppShell ctx={ctxD} /></div></div>
          </div>
        </div>
        {/* mobile */}
        <div className="framewrap">
          <div className="framewrap__label"><Icon name="mic" /> Mobile web</div>
          <div className="phone">
            <div className="phone__screen">
              <div className="phone__notch" />
              <StatusBar />
              <div className="viewport"><AppShell ctx={ctxM} /></div>
            </div>
          </div>
        </div>
      </div>

      {/* hidden print sheet */}
      <div className="print-sheet">
        {invoice && <InvoiceDoc inv={invoice} aiFields={new Set()} feel={t.feel} readOnly aiHint={false} />}
      </div>

      <TweaksPanel title="Tweaks">
        <TweakSection label="Brand" />
        <TweakColor label="Accent" value={t.accent} options={ACCENTS.map((a) => a.hex)} onChange={(v) => setTweak("accent", v)} />
        <TweakSection label="Invoice template" />
        <TweakRadio label="Feel" value={t.feel} options={["classic", "swiss", "minimal"]} onChange={(v) => setTweak("feel", v)} />
        <TweakToggle label="Highlight AI fields" value={t.aiHint} onChange={(v) => setTweak("aiHint", v)} />
      </TweaksPanel>
    </div>
  );
}

function parsedLineItemsCount() { return 3; }

function AppShell({ ctx }) {
  const map = {
    login: LoginScreen, onboarding: OnboardingScreen, composer: ComposerScreen,
    preview: PreviewScreen, share: ShareScreen, history: HistoryScreen,
  };
  let S = map[ctx.screen] || LoginScreen;
  // guard: preview/share need an invoice
  if ((ctx.screen === "preview" || ctx.screen === "share") && !ctx.invoice) S = ComposerScreen;
  return (
    <>
      <S ctx={ctx} />
      {ctx.toast && <div className="toast"><Icon name="checkCircle" strokeWidth={2} /> {ctx.toast}</div>}
    </>
  );
}

function StatusBar() {
  return (
    <div className="statusbar">
      <span>9:41</span>
      <div className="statusbar__icons">
        <Icon name="cellular" strokeWidth={0} />
        <Icon name="wifi" strokeWidth={1.8} />
        <Icon name="battery" strokeWidth={1.6} />
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
