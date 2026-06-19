import React, { useState, useRef, useEffect } from "react";

// ─────────────────────────────────────────────────────────────
// Clearpath AI Systems — The One Box
// One input. No tool-picking. A router decides what you actually
// needed: translate · sort · decode · estimate · reflect · trivial
//
// DEPLOY NOTE: callClaude posts to /api/onebox (a serverless
// function), NOT to Anthropic directly. The key stays server-side.
// ─────────────────────────────────────────────────────────────

const C = {
  void: "#111111",
  deepTeal: "#1E5C57",
  studioTeal: "#3A8A83",
  bone: "#E8E4DC",
  offWhite: "#F7F5F2",
  alert: "#E5564B",
};

async function callClaude(system, userText, maxTokens = 1600) {
  const res = await fetch("/api/onebox", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system, userText, maxTokens }),
  });
  if (!res.ok) {
    throw new Error("Request failed");
  }
  return res.json();
}

const ROUTES = {
  translate: { label: "Said clearly", tint: C.studioTeal },
  sort: { label: "Sorted out", tint: C.deepTeal },
  decode: { label: "Decoded", tint: "#7A6FB0" },
  estimate: { label: "Time check", tint: "#C08A3E" },
  reflect: { label: "The seed of it", tint: "#8A8578" },
  trivial: { label: "Got it", tint: "#8A8578" },
};

const EXAMPLES = [
  {
    tag: "A mess to send",
    text: `ok I need to write back to this client who's been waiting like four days for the pro forma and honestly I dropped the ball, I got buried, I want to send the numbers and say the 223f is the right call but timing's tight if they want to close before their rate lock expires, and I need the rent roll by end of week or it slips, but I don't want to sound pushy because it's a big relationship`,
  },
  {
    tag: "A full head",
    text: `payroll runs Thursday and I haven't approved it, need to call the Henderson renewal back, keep meaning to fire the vendor who misses SLAs but feel guilty, what if I'm a bad boss, kid's recital Friday, renew my E&O before it lapses, Slack has 40 unreads`,
  },
  {
    tag: "Something they sent me",
    text: `My boss just replied to my project update with only: "Let's circle back on this. Can you loop in Dana before EOD?" That's it. I can't tell if I'm in trouble or not.`,
  },
  {
    tag: "How long will this take",
    text: `I need to put together the quarterly portfolio review deck for the partners meeting. Pull the numbers, build the slides, write the talking points.`,
  },
];

export default function App() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [recording, setRecording] = useState(false);
  const recogRef = useRef(null);
  const baseRef = useRef("");

  const supported =
    typeof window !== "undefined" &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  function toggleRecord() {
    if (!supported) return;
    if (recording) {
      recogRef.current && recogRef.current.stop();
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    r.continuous = true;
    r.interimResults = true;
    r.lang = "en-US";
    baseRef.current = text ? text + " " : "";
    r.onresult = (e) => {
      let interim = "", final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else interim += t;
      }
      if (final) baseRef.current = baseRef.current + final + " ";
      setText(baseRef.current + interim);
    };
    r.onend = () => setRecording(false);
    r.onerror = () => setRecording(false);
    recogRef.current = r;
    r.start();
    setRecording(true);
  }
  useEffect(() => () => recogRef.current && recogRef.current.stop(), []);

  async function go(forceRoute) {
    if (!text.trim() || loading) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setCopied(false);

    const today = new Date().toLocaleDateString("en-US", {
      weekday: "long", month: "long", day: "numeric",
    });

    const system = `You are the Clearpath One Box. A person with ADHD and an expressive-language gap pastes ANYTHING into a single box without choosing a tool. Your job is to silently decide what they actually need, then deliver it. They never picked a mode. You pick it. This is the entire point: no tool-selection tax.

Today is ${today}.

STEP 1 — Route. Read what they pasted and choose ONE "route":
- "translate": they're trying to SAY something to someone (an email, a text, a hard conversation) and it came out as a rambling, anxious, looping mess. They need the clear version in their own voice.
- "sort": they dumped many things at once, a full head, a list of everything weighing on them. They need it sorted into action vs. worry with what's actually urgent flagged.
- "decode": they PASTED something someone else sent them (an email, a message, a clause) and they're unsure what it means, what's being asked, or how to read it. They need it read back plainly.
- "estimate": they're describing a task or project and the real question is how long it will take, or they're clearly underestimating it. They need an honest, ADHD-adjusted time read.
- "reflect": it's mostly emotion with no real message or task yet, venting or spiraling. They need the one true thing underneath reflected back gently, NOT a fabricated email or task list.

Pick the single best fit. When torn between translate and sort: one outbound message is translate; many separate items is sort.

ALSO set "altRoute": if the input genuinely has a second dimension you did NOT serve (e.g. it's an outbound message AND carries real dread, or a task list AND a spiral underneath), name the single most useful OTHER route as a string. If there's no meaningful second read, set altRoute to "". This powers a one-tap "actually, do this instead" option, so the person is never trapped in a wrong route.

TRIVIAL FLOOR: if the input is already short and clear and needs almost nothing from you (a single simple task, a one-line note, something a friend would just say "got it" to), set "route" to "trivial" and do not apply heavy processing. Don't dress it up. Hand it back plainly.

STEP 2 — Deliver, per route. Always obey: never use em dashes; never invent facts, names, numbers, or reasons they didn't give; never make them grovel or sound needy; shorter is better; keep their real details.

CRITICAL for "decode": you are giving a LENS, not a verdict. You cannot actually know another person's intent, mood, or what's happening in a relationship you can't see. Never tell them definitively whether someone is mad, fine, or threatening. Instead: give the plain neutral reading, then name what an anxious reading might be ADDING on top, and hand the judgment back to them, since they know the relationship and you don't. The goal is to give them a calmer second perspective to weigh, never to make the call for them.

If genuine distress is present (not ordinary venting, but real hopelessness, despair, or someone sounding like they may be in crisis), use route "reflect", keep it warm and human, do not problem-solve or fabricate anything, and gently note that a real person they trust, or a professional, is worth reaching toward. Do not play therapist.

Respond ONLY with valid JSON, no markdown. Shape depends on route:

translate →
{ "route": "translate", "altRoute": "", "headline": "the clear message", "note": "one warm sentence naming what they were really trying to say" }

sort →
{ "route": "sort", "altRoute": "", "firstStep": "smallest 2-minute action to start", "groups": { "now": [{"text":"...","due":"Thursday","urgent":true}], "soon": [...], "someday": [...], "release": ["the worry, named plainly"] }, "note": "one warm sentence" }

decode →
{ "route": "decode", "altRoute": "", "meaning": "what it plainly says, neutrally", "added": "what an anxious or ADHD reading might be adding on top that may not be there", "yourCall": "the question handed back to them, e.g. which reading fits what they know of this person", "asked": "the concrete thing being requested of them, if any, or 'nothing specific'", "note": "one warm sentence" }

estimate →
{ "route": "estimate", "altRoute": "", "yourGuess": "what they probably think it'll take", "realistic": "honest ADHD-adjusted estimate", "why": "one line on where the time actually goes", "firstStep": "smallest startable piece", "note": "one warm sentence" }

reflect →
{ "route": "reflect", "altRoute": "", "underneath": "the one true thing under the noise", "reachOut": true only if genuine distress is present else false, "note": "one warm, human sentence, like a friend who gets it" }

trivial →
{ "route": "trivial", "altRoute": "", "echo": "the thing, stated plainly, barely touched", "note": "" }`;

    const forceLine = forceRoute
      ? `\n\nOVERRIDE: The person asked you to treat this specifically as the "${forceRoute}" route. Use that route. Still set altRoute to "" this time.`
      : "";

    try {
      setStage("reading");
      const r = await callClaude(system + forceLine, text);
      setStage("");
      setResult(r);
    } catch {
      setError("That didn't go through. Give it another tap.");
      setStage("");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setText("");
    setResult(null);
    setError(null);
    setCopied(false);
  }

  async function copyText(t) {
    try {
      await navigator.clipboard.writeText(t);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn't copy automatically — select it and copy.");
    }
  }

  const route = result?.route;
  const meta = route ? ROUTES[route] : null;

  return (
    <div style={S.page}>
      <style>{CSS}</style>
      <div style={S.shell}>
        <header style={S.header}>
          <div style={S.brandRow}>
            <span style={S.brandMark}>CLEARPATH</span>
            <span style={S.brandSub}>AI SYSTEMS</span>
          </div>
          <span style={S.tag}>The One Box</span>
        </header>

        {!result && (
          <section style={S.hero}>
            <span style={S.eyebrow}>One box. You don't pick a tool.</span>
            <h1 style={S.h1}>
              Just say it.
              <br />
              <span style={S.h1accent}>It figures out the rest.</span>
            </h1>
            <p style={S.lede}>
              Don't sort it, don't label it, don't decide which tool you need.
              Dump whatever's in your head or whatever landed in your inbox. The
              box reads it and does the right thing: says it clearly, sorts it
              out, decodes it, or tells you how long it'll really take.
            </p>
          </section>
        )}

        <section style={S.boxWrap}>
          <div style={S.taField}>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste the mess. The email you can't write, the email you can't read, the full head, the task you're dreading. Anything."
              style={S.textarea}
              aria-label="Say anything"
            />
            <div style={S.taFooter}>
              {supported ? (
                <button
                  onClick={toggleRecord}
                  style={{ ...S.micBtn, ...(recording ? S.micBtnOn : {}) }}
                  aria-pressed={recording}
                >
                  <span style={S.micDot(recording)} />
                  {recording ? "Listening… tap to stop" : "Talk it out"}
                </button>
              ) : (
                <span style={S.micUnsupported}>Type away.</span>
              )}
            </div>
          </div>
          <p style={S.privacy}>
            Nothing is saved. Sent once, then gone. Paste the real thing.
          </p>

          {!result && (
            <div style={S.examples}>
              <span style={S.examplesLabel}>Or try one</span>
              <div style={S.exampleChips}>
                {EXAMPLES.map((ex, i) => (
                  <button key={i} onClick={() => setText(ex.text)} style={S.exampleChip}>
                    {ex.tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            onClick={() => go()}
            disabled={loading || !text.trim()}
            style={{ ...S.cta, ...(loading || !text.trim() ? S.ctaDisabled : {}) }}
          >
            {loading ? "Reading what you need…" : "Go"}
          </button>
          {error && <p style={S.error}>{error}</p>}
        </section>

        {result && (
          <section style={S.result}>
            <div style={S.routeTag}>
              <span style={{ ...S.routeDot, background: meta.tint }} />
              <span style={S.routeLabel}>{meta.label}</span>
              {route !== "trivial" && (
                <span style={S.routeHint}>· it decided this for you</span>
              )}
            </div>

            {route === "translate" && (
              <div style={S.card}>
                <p style={S.bigText}>{result.headline}</p>
                <div style={S.actions}>
                  <button onClick={() => copyText(result.headline)} style={S.primaryBtn}>
                    {copied ? "Copied ✓" : "Copy it"}
                  </button>
                </div>
                {result.note && <p style={S.note}>{result.note}</p>}
              </div>
            )}

            {route === "sort" && (
              <div style={S.card}>
                <div style={S.firstStep}>
                  <span style={S.firstStepLabel}>Start with this</span>
                  <p style={S.firstStepText}>{result.firstStep}</p>
                </div>
                {["now", "soon", "someday", "release"].map((k) => {
                  const items = (result.groups && result.groups[k]) || [];
                  if (!items.length) return null;
                  const labels = {
                    now: "Do now", soon: "Do soon",
                    someday: "Someday / maybe", release: "Let it go",
                  };
                  return (
                    <div key={k} style={S.group}>
                      <span style={S.groupLabel}>{labels[k]}</span>
                      <ul style={S.list}>
                        {items.map((it, i) => {
                          const obj = typeof it === "string" ? { text: it } : it;
                          return (
                            <li key={i} style={{ ...S.li, ...(k === "release" ? S.liRelease : {}) }}>
                              <span style={S.liText}>{obj.text}</span>
                              {obj.due && (
                                <span style={{ ...S.due, ...(obj.urgent ? S.dueUrgent : {}) }}>
                                  {obj.urgent && <span style={S.dueDot} />}{obj.due}
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
                {result.note && <p style={S.note}>{result.note}</p>}
              </div>
            )}

            {route === "decode" && (
              <div style={S.card}>
                <div style={S.decodeRow}>
                  <span style={S.decodeLabel}>What it plainly says</span>
                  <p style={S.decodeText}>{result.meaning}</p>
                </div>
                {result.added && (
                  <div style={S.decodeRow}>
                    <span style={S.decodeLabel}>What worry might be adding</span>
                    <p style={S.decodeText}>{result.added}</p>
                  </div>
                )}
                {result.asked && (
                  <div style={S.decodeRow}>
                    <span style={S.decodeLabel}>What's actually being asked</span>
                    <p style={S.decodeText}>{result.asked}</p>
                  </div>
                )}
                {result.yourCall && (
                  <div style={S.yourCall}>
                    <span style={S.yourCallLabel}>Your call, not mine</span>
                    <p style={S.decodeText}>{result.yourCall}</p>
                  </div>
                )}
                {result.note && <p style={S.note}>{result.note}</p>}
              </div>
            )}

            {route === "estimate" && (
              <div style={S.card}>
                <div style={S.estRow}>
                  <div style={S.estCol}>
                    <span style={S.estLabel}>You think</span>
                    <p style={S.estGuess}>{result.yourGuess}</p>
                  </div>
                  <div style={S.estCol}>
                    <span style={S.estLabel}>Realistically</span>
                    <p style={S.estReal}>{result.realistic}</p>
                  </div>
                </div>
                <p style={S.estWhy}>{result.why}</p>
                {result.firstStep && (
                  <div style={S.firstStep}>
                    <span style={S.firstStepLabel}>Smallest way in</span>
                    <p style={S.firstStepText}>{result.firstStep}</p>
                  </div>
                )}
                {result.note && <p style={S.note}>{result.note}</p>}
              </div>
            )}

            {route === "reflect" && (
              <div style={S.card}>
                <p style={S.bigText}>{result.underneath}</p>
                {result.reachOut && (
                  <p style={S.reachOut}>
                    This sounds heavy. You don't have to sort it alone in a box.
                    A person you trust, or someone trained to help, is worth
                    reaching toward right now.
                  </p>
                )}
                {result.note && <p style={S.note}>{result.note}</p>}
              </div>
            )}

            {route === "trivial" && (
              <div style={S.card}>
                <p style={S.bigText}>{result.echo}</p>
                <p style={S.trivialNote}>This didn't need much. Carry on.</p>
              </div>
            )}

            {result.altRoute && ROUTES[result.altRoute] && (
              <button onClick={() => go(result.altRoute)} style={S.altBtn}>
                Actually, {ROUTES[result.altRoute].label.toLowerCase()} instead
              </button>
            )}

            <button onClick={reset} style={S.again}>
              Say something else
            </button>
          </section>
        )}

        <footer style={S.footer}>
          Clearpath AI Systems · the brain is the engine, AI bridges the gap
        </footer>
      </div>
    </div>
  );
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap');
* { box-sizing: border-box; }
body { margin: 0; }
::placeholder { color: #9A9488; }
@keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:.35 } }
@keyframes rise { from { opacity:0; transform: translateY(12px) } to { opacity:1; transform:none } }
button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid ${C.studioTeal}; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
`;

const mono = "'DM Sans', -apple-system, system-ui, sans-serif";
const serif = "'DM Serif Display', Georgia, serif";

const S = {
  page: { minHeight: "100vh", background: C.void, fontFamily: mono, color: C.offWhite },
  shell: { maxWidth: 720, margin: "0 auto", padding: "28px 20px 48px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 28, borderBottom: `1px solid rgba(232,228,220,0.12)` },
  brandRow: { display: "flex", alignItems: "baseline", gap: 8 },
  brandMark: { fontFamily: serif, fontSize: 20, letterSpacing: "0.04em", color: C.offWhite },
  brandSub: { fontSize: 10, letterSpacing: "0.22em", color: C.studioTeal, fontWeight: 600 },
  tag: { fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: "#8A8578" },

  hero: { padding: "52px 0 30px" },
  eyebrow: { fontSize: 12.5, letterSpacing: "0.14em", textTransform: "uppercase", color: C.studioTeal, fontWeight: 600 },
  h1: { fontFamily: serif, fontSize: "clamp(38px, 8vw, 58px)", lineHeight: 1.03, margin: "18px 0 0", letterSpacing: "-0.01em" },
  h1accent: { color: C.studioTeal },
  lede: { fontSize: 17.5, lineHeight: 1.6, color: C.bone, maxWidth: 560, marginTop: 22 },

  boxWrap: { paddingTop: 8 },
  taField: { background: "#1A1A1A", border: `1px solid rgba(232,228,220,0.14)`, borderRadius: 14, padding: 4 },
  textarea: { width: "100%", minHeight: 150, background: "transparent", border: "none", resize: "vertical", color: C.offWhite, fontFamily: mono, fontSize: 16, lineHeight: 1.6, padding: "16px 16px 8px" },
  taFooter: { display: "flex", justifyContent: "flex-start", padding: "8px 12px 10px" },
  micBtn: { display: "inline-flex", alignItems: "center", gap: 8, background: "transparent", border: `1px solid rgba(232,228,220,0.2)`, color: C.bone, borderRadius: 999, padding: "7px 14px", fontSize: 13, fontFamily: mono, cursor: "pointer" },
  micBtnOn: { borderColor: C.studioTeal, color: C.offWhite, background: "rgba(58,138,131,0.12)" },
  micDot: (on) => ({ width: 8, height: 8, borderRadius: "50%", background: on ? C.alert : C.studioTeal, animation: on ? "pulse 1.2s ease infinite" : "none" }),
  micUnsupported: { fontSize: 12, color: "#8A8578" },
  privacy: { fontSize: 12.5, color: "#6A655C", margin: "12px 2px 0", lineHeight: 1.5 },

  examples: { marginTop: 24 },
  examplesLabel: { fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", color: "#8A8578", fontWeight: 600 },
  exampleChips: { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 },
  exampleChip: { background: "transparent", border: `1px solid rgba(232,228,220,0.18)`, color: C.bone, borderRadius: 999, padding: "9px 16px", fontSize: 14, fontFamily: mono, cursor: "pointer" },

  cta: { width: "100%", marginTop: 24, background: C.studioTeal, color: C.void, border: "none", borderRadius: 12, padding: "16px", fontSize: 16, fontWeight: 700, fontFamily: mono, cursor: "pointer", letterSpacing: "0.01em" },
  ctaDisabled: { background: "#2A2A2A", color: "#6A655C", cursor: "default" },
  error: { color: C.alert, fontSize: 14, marginTop: 12 },

  result: { paddingTop: 30, animation: "rise .5s ease both" },
  routeTag: { display: "flex", alignItems: "center", gap: 9, marginBottom: 14 },
  routeDot: { width: 10, height: 10, borderRadius: "50%" },
  routeLabel: { fontFamily: serif, fontSize: 18, color: C.offWhite },
  routeHint: { fontSize: 12.5, color: "#6A655C" },

  card: { background: "#171717", border: `1px solid rgba(232,228,220,0.12)`, borderRadius: 14, padding: "24px" },
  bigText: { fontSize: 17, lineHeight: 1.65, color: C.offWhite, whiteSpace: "pre-wrap", margin: 0 },
  actions: { display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" },
  primaryBtn: { background: C.studioTeal, color: C.void, border: "none", borderRadius: 10, padding: "12px 22px", fontSize: 15, fontWeight: 700, fontFamily: mono, cursor: "pointer" },
  note: { fontSize: 14, lineHeight: 1.55, color: C.studioTeal, fontStyle: "italic", margin: "18px 0 0", borderTop: `1px solid rgba(232,228,220,0.1)`, paddingTop: 16 },

  firstStep: { background: C.deepTeal, borderRadius: 12, padding: "18px 20px", marginBottom: 18 },
  firstStepLabel: { fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", color: C.bone, fontWeight: 600 },
  firstStepText: { fontFamily: serif, fontSize: 21, lineHeight: 1.25, margin: "8px 0 0", color: C.offWhite },

  group: { marginBottom: 18 },
  groupLabel: { fontFamily: serif, fontSize: 17, color: C.offWhite },
  list: { listStyle: "none", margin: "8px 0 0", padding: 0 },
  li: { display: "flex", alignItems: "baseline", gap: 12, fontSize: 15.5, lineHeight: 1.5, color: C.bone, padding: "9px 0", borderTop: `1px solid rgba(232,228,220,0.08)` },
  liRelease: { color: "#9A9488", fontStyle: "italic" },
  liText: { flex: 1 },
  due: { flexShrink: 0, fontSize: 12, fontWeight: 600, color: "#8A8578", border: `1px solid rgba(232,228,220,0.18)`, borderRadius: 999, padding: "3px 10px", whiteSpace: "nowrap", fontStyle: "normal", display: "inline-flex", alignItems: "center", gap: 6 },
  dueUrgent: { color: C.alert, borderColor: "rgba(229,86,75,0.5)", background: "rgba(229,86,75,0.1)" },
  dueDot: { width: 6, height: 6, borderRadius: "50%", background: C.alert },

  decodeRow: { marginBottom: 18 },
  decodeLabel: { fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", color: "#7A6FB0", fontWeight: 600 },
  decodeText: { fontSize: 16, lineHeight: 1.6, color: C.bone, margin: "8px 0 0" },
  yourCall: { marginTop: 4, marginBottom: 4, padding: "16px 18px", background: "rgba(122,111,176,0.1)", border: `1px solid rgba(122,111,176,0.3)`, borderRadius: 12 },
  yourCallLabel: { fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", color: "#9A8FD0", fontWeight: 600 },
  reachOut: { fontSize: 15, lineHeight: 1.6, color: C.offWhite, background: "rgba(58,138,131,0.12)", border: `1px solid rgba(58,138,131,0.35)`, borderRadius: 12, padding: "16px 18px", margin: "18px 0 0" },
  trivialNote: { fontSize: 13.5, color: "#6A655C", margin: "14px 0 0" },
  altBtn: { width: "100%", marginTop: 22, background: "rgba(58,138,131,0.12)", color: C.offWhite, border: `1px solid ${C.studioTeal}`, borderRadius: 12, padding: "14px", fontSize: 15, fontWeight: 600, fontFamily: mono, cursor: "pointer" },

  estRow: { display: "flex", gap: 14, marginBottom: 16, flexWrap: "wrap" },
  estCol: { flex: "1 1 140px" },
  estLabel: { fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", color: "#8A8578", fontWeight: 600 },
  estGuess: { fontFamily: serif, fontSize: 22, color: "#9A9488", margin: "8px 0 0", textDecoration: "line-through", textDecorationColor: "rgba(154,148,136,0.5)" },
  estReal: { fontFamily: serif, fontSize: 26, color: "#C08A3E", margin: "8px 0 0" },
  estWhy: { fontSize: 15, lineHeight: 1.55, color: C.bone, margin: "0 0 18px" },

  again: { width: "100%", marginTop: 22, background: "transparent", color: C.bone, border: `1px solid rgba(232,228,220,0.2)`, borderRadius: 12, padding: "14px", fontSize: 15, fontFamily: mono, cursor: "pointer" },
  footer: { marginTop: 44, paddingTop: 22, borderTop: `1px solid rgba(232,228,220,0.1)`, fontSize: 12, color: "#6A655C", textAlign: "center", letterSpacing: "0.02em" },
};
