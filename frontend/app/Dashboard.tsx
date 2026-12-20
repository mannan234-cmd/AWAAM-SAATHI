"use client";

import { cloneElement, isValidElement, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "../lib/supabase/client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { t, type Language } from "./translations";

type ModuleKey = "overview" | "bill" | "form";
type BillRecord = {
  id: string;
  utility_type: "electricity" | "gas" | "other";
  provider_name: string | null;
  bill_amount: string | number | null;
  units_consumed: string | number | null;
  due_date: string | null;
  currency: string;
  created_at: string;
};

type BillDashboardData = {
  extracted_fields?: Record<string, unknown>;
  issuing_organization?: string | null;
  purpose?: string | null;
  visible_fields?: string[];
  instructions?: string[];
  required_documents?: string[];
  findings?: string[];
  missing_information?: string[];
  recommended_actions?: string[];
};

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8002").replace(/\/$/, "");

const modules = [
  { key: "bill" as const, name: "Bill Saathi", subtitle: "Understand and solve bill problems", icon: "▤", tone: "blue", tag: "BILL HELP" },
  { key: "form" as const, name: "Form Saathi", subtitle: "Understand and complete forms", icon: "▧", tone: "violet", tag: "FORM HELP" },
];
const money = (n: number) => `Rs. ${Math.max(0, n).toLocaleString("en-PK")}`;

function BrandMark() {
  return <span className="brand-mark brand-mark-image" aria-hidden="true"><img src="/awaam-saathi-logo.png" alt="" /></span>;
}
function Icon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    bill: "M6 2h9l4 4v16H6z M14 2v5h5 M9 12h7 M9 16h7", form: "M7 3h10v18H7z M10 8h4 M10 12h4 M10 16h4",
    home: "m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M19 13.5l2 1.2-2 3.4-2.1-1.2a8 8 0 0 1-2 .9L14.5 20h-5l-.4-2.2a8 8 0 0 1-2-.9L5 18.1l-2-3.4 2-1.2a8 8 0 0 1 0-2.3l-2-1.2 2-3.4 2.1 1.2a8 8 0 0 1 2-.9L9.5 4h5l.4 2.2a8 8 0 0 1 2 .9L19 5.9l2 3.4-2 1.2a8 8 0 0 1 0 3z",
    arrow: "M5 12h14 M13 6l6 6-6 6", upload: "M12 16V4 M7 9l5-5 5 5 M4 17v3h16v-3", spark: "m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
    help: "M12 18h.01 M9.1 9a3 3 0 1 1 5.8 1c-.8 1-2.9 1.5-2.9 3.5 M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name] || paths.grid} /></svg>;
}
function Sidebar({ active, onSelect, language, userEmail, onSignOut }: { active: ModuleKey; onSelect: (key: ModuleKey) => void; language: Language; userEmail: string; onSignOut: () => void }) {
  return <TranslateTree language={language}><aside className="sidebar"><a className="brand" href="#home" onClick={() => onSelect("overview")}><BrandMark/></a><div className="side-label">WORKSPACE</div><nav className="side-nav" aria-label="Main navigation"><button className={active === "overview" ? "nav-item active" : "nav-item"} onClick={() => onSelect("overview")}><Icon name="grid"/>Overview</button><div className="side-label module-label">YOUR SAATHIS</div>{modules.map(item => <button key={item.key} className={active === item.key ? "nav-item active" : "nav-item"} onClick={() => onSelect(item.key)}><Icon name={item.key === "bill" ? "bill" : item.key === "form" ? "form" : "home"}/>{item.name}<span className="nav-dot"/></button>)}</nav><div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><Icon name="help"/></div><b>Need a little help?</b><p>We’re here to make things clearer.</p><button onClick={() => onSelect("overview")}>Visit help centre <Icon name="arrow"/></button></div><button className="nav-item settings-item"><Icon name="settings"/>Settings</button><div className="profile"><div className="avatar">U</div><div className="profile-copy"><b>{userEmail || "Welcome, Saathi"}</b><small>Your personal space</small></div><button className="signout-button" onClick={onSignOut} title="Sign out">↗</button></div></div></aside></TranslateTree>;
}
function Header({ language, setLanguage, title }: { language: Language; setLanguage: (v: Language) => void; title: string }) {
  return <TranslateTree language={language}><header className="topbar"><div className="breadcrumb"><span>Workspace</span><i>/</i><b>{title}</b></div><div className="top-actions"><label className="language-select"><span>◉</span><select value={language} onChange={e => setLanguage(e.target.value as Language)} aria-label="Select language"><option>English</option><option>اردو</option><option>Punjabi</option></select></label><button className="icon-button" aria-label="Notifications"><Icon name="bell"/><em/></button><div className="top-avatar">U</div></div></header></TranslateTree>;
}
function Overview({ onSelect, language }: { onSelect: (key: ModuleKey) => void; language: Language }) {
  const [mode, setMode] = useState<"bill" | "form">("bill");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [chatHistory, setChatHistory] = useState<Array<{ role: "user" | "assistant"; content: string }>>([]);
  const [documentAnalyzed, setDocumentAnalyzed] = useState(false);
  const [billDashboard, setBillDashboard] = useState<BillDashboardData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [selectedDocument, setSelectedDocument] = useState<File | null>(null);
  const [showDocumentUpload, setShowDocumentUpload] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const documentInputRef = useRef<HTMLInputElement | null>(null);
  type SpeechRecognitionLike = {
    lang: string;
    interimResults: boolean;
    maxAlternatives: number;
    onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
    onerror: ((event: { error?: string }) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
  };
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    ttsAbortRef.current?.abort();
    audioRef.current?.pause();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
  }, []);

  const labelSets: Record<Language, {
    greeting: string; title: string; desc: string; bill: string; form: string;
    placeholder: string; send: string; thinking: string; billHint: string;
    formHint: string; uploadNext: string;
  }> = {
    English: {
      greeting: "Assalam-o-Alaikum!",
      title: "How can AWAAM SAATHI help you today?",
      desc: "Tell us what you need help with. You can write naturally in Urdu, Punjabi or English.",
      bill: "I have a bill problem",
      form: "I need help with a form",
      placeholder: "Describe your problem in your own words…",
      send: "Send message",
      thinking: "AWAAM SAATHI is preparing your guidance…",
      billHint: "High electricity or gas bill, extra charges, unusual units…",
      formHint: "Government forms, eligibility, required documents or applications…",
      uploadNext: "If needed, you can share a clear photo or PDF of your bill or form."
    },
    "اردو": {
      greeting: "السلام علیکم!",
      title: "آج عوام ساتھی آپ کی کیا مدد کر سکتا ہے؟",
      desc: "اپنا مسئلہ آسان الفاظ میں بتائیں۔ آپ اردو، پنجابی یا انگریزی میں بات کر سکتے ہیں۔",
      bill: "مجھے بل کے مسئلے میں مدد چاہیے",
      form: "مجھے فارم کے بارے میں مدد چاہیے",
      placeholder: "اپنا مسئلہ یہاں لکھیں…",
      send: "پیغام بھیجیں",
      thinking: "عوام ساتھی آپ کے لیے جواب تیار کر رہا ہے…",
      billHint: "زیادہ بجلی یا گیس کا بل، اضافی چارجز یا غیر معمولی یونٹس…",
      formHint: "سرکاری فارم، اہلیت، ضروری دستاویزات یا درخواست…",
      uploadNext: "ضرورت پڑنے پر آپ اپنے بل یا فارم کی واضح تصویر یا PDF بھی بھیج سکتے ہیں۔"
    },
    Punjabi: {
      greeting: "السلام علیکم!",
      title: "اج عوام ساتھی تہاڈی کیہڑی مدد کر سکدا اے؟",
      desc: "اپنا مسئلہ سوکھے لفظاں وچ دسو۔ تسی پنجابی، اردو یا انگریزی وچ گل کر سکدے او۔",
      bill: "مینوں بل دے مسئلے وچ مدد چاہیدی اے",
      form: "مینوں فارم بارے مدد چاہیدی اے",
      placeholder: "اپنا مسئلہ ایتھے لکھو…",
      send: "پیغام بھیجو",
      thinking: "عوام ساتھی جواب تیار کر ریا اے…",
      billHint: "بجلی یا گیس دا ودھ بل، اضافی چارجز یا غیر معمولی یونٹ…",
      formHint: "سرکاری فارم، اہلیت، ضروری کاغذات یا درخواست…",
      uploadNext: "لوڑ پئے تے اپنے بل یا فارم دی صاف تصویر یا PDF وی بھیج سکدے او۔"
    }
  };
  const labels = labelSets[language];

  function stopVoice() {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setListening(false);
  }

  function startVoiceInput() {
    if (typeof window === "undefined") return;
    const speechWindow = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceNotice("Voice input is not supported in this browser. Please use the latest Chrome or type your message.");
      return;
    }
    try {
      const recognition = new Recognition();
      recognition.lang = language === "اردو" ? "ur-PK" : language === "Punjabi" ? "pa-IN" : "en-PK";
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = Array.from(event.results).map((result) => result[0]?.transcript || "").join(" ").trim();
        if (transcript) setMessage(transcript);
      };
      recognition.onerror = (event) => {
        setVoiceNotice(event.error === "not-allowed" ? "Microphone permission was blocked. Allow microphone access in your browser." : `Voice input stopped (${event.error || "unknown error"}). You can type instead.`);
        setListening(false);
        recognitionRef.current = null;
      };
      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = recognition;
      setVoiceNotice("");
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceNotice("Could not start the microphone. Check browser permissions and try again.");
    }
  }

  async function speakReply() {
    if (!reply.trim()) return;

    ttsAbortRef.current?.abort();
    audioRef.current?.pause();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioRef.current = null;
    audioUrlRef.current = null;

    const controller = new AbortController();
    ttsAbortRef.current = controller;
    setSpeaking(true);
    setVoiceNotice("");

    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;

      if (!token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const response = await fetch(`${API_BASE}/api/v1/tts/synthesize`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text: reply, language }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.detail || "Voice generation failed. Please try again.");
      }

      const audioBlob = await response.blob();
      if (controller.signal.aborted) return;

      const audioUrl = URL.createObjectURL(audioBlob);
      audioUrlRef.current = audioUrl;

      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      const releaseAudio = () => {
        audio.pause();
        if (audioRef.current === audio) audioRef.current = null;
        if (audioUrlRef.current === audioUrl) {
          URL.revokeObjectURL(audioUrl);
          audioUrlRef.current = null;
        }
        if (!controller.signal.aborted) setSpeaking(false);
      };

      audio.onended = releaseAudio;
      audio.onerror = () => {
        releaseAudio();
        if (!controller.signal.aborted) {
          setVoiceNotice("Audio playback failed. Please try again.");
        }
      };

      await audio.play();
    } catch (error) {
      if (!controller.signal.aborted) {
        setSpeaking(false);
        setVoiceNotice(error instanceof Error ? error.message : "Voice playback failed.");
      }
    } finally {
      if (ttsAbortRef.current === controller) ttsAbortRef.current = null;
    }
  }

  function stopSpeaking() {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.currentTime = 0;
    audioRef.current = null;

    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
    setSpeaking(false);
  }

    async function sendMessage() {
    const text = message.trim();
    if (text.length < 3 || busy) return;
    setBusy(true); setError(""); setReply(""); setDocumentAnalyzed(false); setBillDashboard(null);
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Your session has expired. Please sign in again.");
      const conversationText = [...chatHistory, { role: "user" as const, content: text }]
        .map(item => `${item.role === "user" ? "USER" : "AWAAM SAATHI"}: ${item.content}`).join("\n");
      const response = await fetch(`${API_BASE}/api/v1/ai/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt: `You are AWAAM SAATHI, a respectful public assistance AI for people in Pakistan. Service: ${mode === "bill" ? "Bill Saathi" : "Form Saathi"}. Preferred response language: ${language}. Continue this case using the conversation history below. Reply in the same language and writing style as the user where possible, including Roman Urdu or Roman Punjabi. Ask exactly ONE relevant question at a time. Collect only information needed for this case, remember details already shared, and never ask for details that are clearly visible in an uploaded document. For Bill Saathi, understand the bill type and issue, then request a clear bill photo/PDF. For Form Saathi, NEVER demand an uploaded form, notification, or official instructions as a condition for helping. FIRST research the user's named scheme, scholarship, admission, government assistance program, or application using Google Search grounding. Prioritize official government, university, and issuing-organization websites. Explain the available information in the user's preferred language using simple wording. Include the official source links when available. Clearly distinguish verified information from information that could not be confirmed. Do not invent eligibility rules, deadlines, required documents, fees, application status, or links. If the user has not named a specific scheme, ask what scheme or application they mean. Once identified, research it before asking personal eligibility questions. Then ask exactly ONE relevant question at a time, such as university or college, degree, semester, marks or CGPA, or domicile, depending on the official criteria. Remember answers already provided. Request an uploaded document only when it is genuinely needed to inspect the user's own form, application, or supporting evidence. Never claim an application was submitted. Once a document is supplied, analyze it and present a useful dashboard summary with extracted fields, missing details, findings and next actions. Never invent official rules, tariffs, fees, deadlines, eligibility or guarantees. Do not claim a complaint/application was submitted.\nCONVERSATION HISTORY:\n${conversationText}` }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || "We could not get a response. Please try again.");
      const answer = result.response || "I could not prepare a response. Please try again.";
      setReply(answer);
      setShowDocumentUpload(/upload|attach|photo|picture|image|pdf|document|scan|tasveer|bhej|copy of (your )?(bill|form)/i.test(answer));
      setChatHistory(prev => [...prev, { role: "user" as const, content: text }, { role: "assistant" as const, content: answer }].slice(-16));
      setMessage("");
    } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  }

  async function analyzeSelectedDocument() {
    if (!selectedDocument || uploadBusy) return;
    setUploadBusy(true); setError(""); setReply("");
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Your session has expired. Please sign in again.");
      const form = new FormData();
      form.append("service", mode);
      form.append("language", language);
      form.append("conversation", chatHistory.map(item => `${item.role}: ${item.content}`).join("\n"));
      form.append("file", selectedDocument);
      const response = await fetch(`${API_BASE}/api/v1/ai/analyze-document`, {
        method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || "We could not analyze this document.");
      const answer = result.response || "The document was received, but no analysis was returned.";
      setReply(answer);
      setDocumentAnalyzed(true);
      setBillDashboard(result.dashboard || null);
      setShowDocumentUpload(false);
      setChatHistory(prev => [...prev, { role: "assistant" as const, content: `Document analysis: ${answer}` }].slice(-16));
      setSelectedDocument(null);
      if (documentInputRef.current) documentInputRef.current.value = "";
    } catch (e) { setError(e instanceof Error ? e.message : "Document analysis failed. Please try again."); }
    finally { setUploadBusy(false); }
  }

  return <TranslateTree language={language}><section className="assistant-home">
    <div className="assistant-welcome"><span className="assistant-eyebrow">YOUR EVERYDAY AI COMPANION</span><h1>{labels.greeting}</h1><h2>{labels.title}</h2><p>{labels.desc}</p></div>
    <div className="assistant-panel">
      <div className="assistant-panel-head"><span className="assistant-orb">A</span><div><b>AWAAM SAATHI</b><small>AI · Here to help, one step at a time</small></div><span className="assistant-online">● Online</span></div>
      <div className="assistant-module-choice"><button type="button" className={mode === "bill" ? "assistant-choice selected" : "assistant-choice"} onClick={() => {setMode("bill");setReply("");setChatHistory([]);setDocumentAnalyzed(false);setBillDashboard(null);setShowDocumentUpload(false);setSelectedDocument(null);}}><span>▤</span><b>{labels.bill}</b><small>{labels.billHint}</small></button><button type="button" className={mode === "form" ? "assistant-choice selected" : "assistant-choice"} onClick={() => {setMode("form");setReply("");setChatHistory([]);setDocumentAnalyzed(false);setBillDashboard(null);setShowDocumentUpload(false);setSelectedDocument(null);}}><span>▧</span><b>{labels.form}</b><small>{labels.formHint}</small></button></div>
      <div className="assistant-chat-area"><div className="assistant-bubble"><b>{labels.greeting}</b><p>{mode === "bill" ? labels.billHint : labels.formHint}</p><small>{labels.uploadNext}</small></div>{reply && <div className={documentAnalyzed ? "assistant-analysis-dashboard" : "assistant-bubble assistant-reply"}><b>{documentAnalyzed ? "✦ AI DOCUMENT ANALYSIS DASHBOARD" : "AWAAM SAATHI"}</b><div className="assistant-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{reply}</ReactMarkdown></div>{documentAnalyzed && billDashboard && <div className="bill-ai-dashboard">
        <h3>{mode === "bill" ? "Extracted bill details" : "Form details"}</h3>
        <div className="bill-ai-fields">{Object.entries(billDashboard.extracted_fields || {}).filter(([, value]) => value !== null && value !== "" && value !== undefined).map(([key, value]) => <div className="bill-ai-field" key={key}><small>{key.replaceAll("_", " ")}</small><b>{Array.isArray(value) ? value.join(", ") : String(value)}</b></div>)}</div>
        {mode === "form" && billDashboard.issuing_organization && <p><b>Issuing organization:</b> {billDashboard.issuing_organization}</p>}
        {mode === "form" && billDashboard.purpose && <p><b>Form purpose:</b> {billDashboard.purpose}</p>}
        {mode === "form" && billDashboard.visible_fields?.length && <><h3>Visible fields</h3><ul>{billDashboard.visible_fields.map((item: string, index: number) => <li key={index}>{item}</li>)}</ul></>}
        {mode === "form" && billDashboard.instructions?.length && <><h3>Form instructions</h3><ul>{billDashboard.instructions.map((item: string, index: number) => <li key={index}>{item}</li>)}</ul></>}
        {mode === "form" && billDashboard.required_documents?.length && <><h3>Documents to prepare</h3><ul>{billDashboard.required_documents.map((item: string, index: number) => <li key={index}>{item}</li>)}</ul></>}
        {billDashboard.findings?.length && <><h3>Findings</h3><ul>{billDashboard.findings.map((item: string, index: number) => <li key={index}>{item}</li>)}</ul></>}
        {billDashboard.missing_information?.length && <><h3>Missing information</h3><ul>{billDashboard.missing_information.map((item: string, index: number) => <li key={index}>{item}</li>)}</ul></>}
        {billDashboard.recommended_actions?.length && <><h3>Recommended actions</h3><ul>{billDashboard.recommended_actions.map((item: string, index: number) => <li key={index}>{item}</li>)}</ul></>}

      </div>}<div className="assistant-voice-actions"><button type="button" onClick={speaking ? stopSpeaking : speakReply}>{speaking ? "Stop voice" : "▶ Play voice"}</button></div></div>}{busy && <div className="assistant-thinking">{labels.thinking}</div>}</div>
      {(showDocumentUpload || selectedDocument) && <div className="assistant-document-drop">
        <input ref={documentInputRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" hidden onChange={e=>setSelectedDocument(e.target.files?.[0] || null)}/>
        <div><b>{mode === "bill" ? "Please place your bill here with AI" : "Please place your form here with AI"}</b><small>Upload a clear PDF, JPG, PNG or WebP · Maximum 10 MB</small></div>
        <div className="assistant-document-actions"><button type="button" onClick={()=>documentInputRef.current?.click()} disabled={uploadBusy}>＋ Choose file</button><button type="button" onClick={()=>void analyzeSelectedDocument()} disabled={!selectedDocument || uploadBusy}>{uploadBusy ? "AI is reading…" : "Analyze with AI"}</button></div>
        {selectedDocument && <small className="assistant-selected-file">Selected: {selectedDocument.name}</small>}
      </div>}
      <div className="assistant-composer"><textarea value={message} onChange={e=>setMessage(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void sendMessage();}}} placeholder={labels.placeholder} rows={3}/><div className="assistant-composer-foot"><small>Urdu · English · Punjabi</small><div className="assistant-composer-actions"><button className={listening ? "assistant-mic-button listening" : "assistant-mic-button"} type="button" onClick={listening ? stopVoice : startVoiceInput} aria-label={listening ? "Stop voice input" : "Start voice input"} title={listening ? "Stop listening" : "Speak your message"}>{listening ? "■ Stop" : "🎙 Speak"}</button><button type="button" onClick={()=>void sendMessage()} disabled={busy || message.trim().length<3}>{busy?"…":labels.send}<span>➤</span></button></div></div></div>
      {listening && <p className="assistant-voice-status" role="status">Listening… Speak clearly, then press Stop.</p>}
      {voiceNotice && <p className="assistant-voice-status" role="status">{voiceNotice}</p>}
      {error && <p className="assistant-error" role="alert">{error}</p>}
    </div>
    <div className="assistant-privacy-note">Your information is private to your account. AI guidance can help you understand a problem; official decisions must be confirmed with the relevant provider or department.</div>
    <div className="assistant-secondary"><h3>Choose a service to explore</h3><div className="assistant-service-grid"><button onClick={()=>onSelect("bill")}><span>▤</span><b>Bill Saathi</b><small>Bill details and saved records</small><i>→</i></button><button onClick={()=>onSelect("form")}><span>▧</span><b>Form Saathi</b><small>Form guidance and checklist</small><i>→</i></button></div></div>
  </section></TranslateTree>;
}

const formGuides: Record<string, { intro: string; docs: string[]; tips: string[] }> = {
  "Government assistance form": { intro: "Commonly requested details for public assistance applications. Exact requirements depend on the department and scheme.", docs: ["Applicant's CNIC", "Household information", "Proof of income (if requested)", "Recent utility bill (if requested)"], tips: ["Use the applicant's name exactly as printed on the CNIC.", "Check the official department instructions before submission."] },
  "Education / scholarship form": { intro: "A preparation checklist for education and scholarship applications. Always follow the institution's official notice.", docs: ["Applicant's CNIC or B-Form", "Recent photograph", "Academic transcripts / certificates", "Proof of admission or enrollment (if required)"], tips: ["Check the eligibility criteria and deadline.", "Keep scanned copies clear and readable."] },
  "Utility connection form": { intro: "A general preparation checklist for a new utility connection. Requirements vary by provider and location.", docs: ["Applicant's CNIC", "Proof of ownership or tenancy (as required)", "Property address details", "Recent utility bill or neighbour reference (if requested)"], tips: ["Confirm the required documents with the relevant utility provider.", "Do not submit original documents unless specifically required."] },
  "Employment application": { intro: "A basic checklist for job applications. The employer's advertisement is the final source of requirements.", docs: ["Updated CV / resume", "CNIC copy (if requested)", "Education certificates", "Experience letters (if applicable)"], tips: ["Match your CV details with your certificates.", "Check the application deadline and submission method."] },
  "Other / I’m not sure": { intro: "Start with these general items, then confirm the exact requirements from the issuing organization.", docs: ["Read the complete form instructions", "Identify the issuing department", "Keep CNIC details available", "Note any deadline or reference number"], tips: ["Do not guess answers on official forms.", "Ask the issuing office when a requirement is unclear."] },
};

function ModulePage({ module, onBack, language }: { module: Exclude<ModuleKey,"overview">; onBack: () => void; language: Language }) {
  const [billType,setBillType] = useState("Electricity");
  const [fileName,setFileName] = useState("");
  const [fileError,setFileError] = useState("");
  const [billAmount,setBillAmount] = useState("12000");
  const [units,setUnits] = useState("250");
  const [dueDate,setDueDate] = useState("");
  const [billReviewed,setBillReviewed] = useState(false);
  const [billFile,setBillFile] = useState<File | null>(null);
  const [billAnalysis,setBillAnalysis] = useState("");
  const [billAnalysisBusy,setBillAnalysisBusy] = useState(false);
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [billsLoading, setBillsLoading] = useState(false);
  const [billSaving, setBillSaving] = useState(false);
  const [billMessage, setBillMessage] = useState("");
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [formType,setFormType] = useState("Government assistance form");
  const [checkedDocs,setCheckedDocs] = useState<string[]>([]);
  const config = {
    bill:{overline:"BILL SAATHI / BILL CLARITY",title:"Let’s make your bill make sense.",desc:"Upload your electricity or gas bill to receive an AI-assisted explanation of the details that are actually visible in the document.",steps:["Choose your utility type","Enter the bill details","Review your bill summary"]},
    form:{overline:"FORM SAATHI / PAPERWORK MADE SIMPLE",title:"Forms shouldn’t feel like a puzzle.",desc:"Choose a form category to see a practical preparation checklist. The issuing department's instructions always take priority.",steps:["Choose your form category","Review the suggested documents","Mark what you have ready"]},
  }[module];
  const formGuide=formGuides[formType];

  const billApiRequest = useCallback(async (path = "", options: RequestInit = {}) => {
    const supabase = createClient();
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(error.message);
    const token = data.session?.access_token;
    if (!token) throw new Error("Your session has expired. Please sign in again.");
    const response = await fetch(`${API_BASE}/api/v1/bills${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
    if (response.status === 204) return null;
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.detail || `Request failed (${response.status}).`);
    return result;
  }, []);

  const loadBills = useCallback(async () => {
    setBillsLoading(true);
    setBillMessage("");
    try {
      const result = await billApiRequest();
      setBills(Array.isArray(result) ? result : []);
    } catch (error) {
      setBillMessage(error instanceof Error ? error.message : "Could not load saved bills.");
    } finally {
      setBillsLoading(false);
    }
  }, [billApiRequest]);

  useEffect(() => {
    if (module === "bill") void loadBills();
  }, [module, loadBills]);

  async function saveBill() {
    const amount = billAmount.trim() === "" ? null : Number(billAmount);
    const consumed = units.trim() === "" ? null : Number(units);
    if ((amount !== null && (!Number.isFinite(amount) || amount < 0)) || (consumed !== null && (!Number.isFinite(consumed) || consumed < 0))) {
      setBillMessage("Enter valid non-negative numbers for amount and units.");
      return;
    }
    setBillSaving(true);
    setBillMessage("");
    try {
      const payload = {
        utility_type: billType.toLowerCase(),
        provider_name: null,
        bill_amount: amount,
        units_consumed: consumed,
        due_date: dueDate || null,
        currency: "PKR",
      };
      const successMessage = editingBillId ? "Bill updated and saved successfully." : "Bill saved successfully to your account.";
      if (editingBillId) {
        await billApiRequest(`/${editingBillId}`, { method: "PATCH", body: JSON.stringify(payload) });
      } else {
        await billApiRequest("", { method: "POST", body: JSON.stringify(payload) });
      }
      setEditingBillId(null);
      await loadBills();
      setBillMessage(successMessage);
    } catch (error) {
      setBillMessage(error instanceof Error ? error.message : "Could not save this bill.");
    } finally {
      setBillSaving(false);
    }
  }

  function editBill(bill: BillRecord) {
    setEditingBillId(bill.id);
    setBillType(bill.utility_type === "gas" ? "Gas" : "Electricity");
    setBillAmount(bill.bill_amount == null ? "" : String(bill.bill_amount));
    setUnits(bill.units_consumed == null ? "" : String(bill.units_consumed));
    setDueDate(bill.due_date || "");
    setBillReviewed(true);
    setBillMessage("Editing a saved bill. Make your changes and save them.");
  }

  async function removeBill(id: string) {
    if (!window.confirm("Delete this saved bill? This cannot be undone.")) return;
    setBillMessage("");
    try {
      await billApiRequest(`/${id}`, { method: "DELETE" });
      if (editingBillId === id) setEditingBillId(null);
      await loadBills();
      setBillMessage("Bill deleted.");
    } catch (error) {
      setBillMessage(error instanceof Error ? error.message : "Could not delete this bill.");
    }
  }

  function handleFile(file?: File) {
    setFileError(""); if(!file){setFileName("");setBillFile(null);setBillAnalysis("");return;}
    if(file.size>10*1024*1024){setFileError("This file is larger than 10 MB. Choose a smaller file.");setFileName("");setBillFile(null);return;}
    if(!(["application/pdf","image/jpeg","image/png","image/webp"].includes(file.type))){setFileError("Choose a PDF, JPG, PNG or WebP file.");setFileName("");setBillFile(null);return;}
    setFileName(file.name); setBillFile(file); setBillAnalysis(""); setBillReviewed(false);
  }

  async function analyzeBillFile() {
    if (!billFile || billAnalysisBusy) return;
    setBillAnalysisBusy(true); setBillMessage(""); setBillAnalysis("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.getSession();
      if (error) throw new Error(error.message);
      const token = data.session?.access_token;
      if (!token) throw new Error("Your session has expired. Please sign in again.");
      const form = new FormData();
      form.append("service", "bill");
      form.append("language", language);
      form.append("conversation", "Please analyze this uploaded utility bill. Extract only readable details, explain the visible charges and units, identify missing or unclear information, and suggest safe next steps. Do not guess any values.");
      form.append("file", billFile);
      const response = await fetch(`${API_BASE}/api/v1/ai/analyze-document`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || "The bill could not be analyzed. Please try again.");
      setBillAnalysis(typeof result.response === "string" ? result.response : "The analysis completed, but no readable explanation was returned.");
    } catch (error) {
      setBillMessage(error instanceof Error ? error.message : "Could not analyze this bill.");
    } finally { setBillAnalysisBusy(false); }
  }

  return <TranslateTree language={language}><div className="module-page"><button className="back-link" onClick={onBack}>← Back to overview</button><div className="module-page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/>{config.overline}</div><h1>{config.title}</h1><p>{config.desc}</p></div><div className={`large-module-icon ${module}`}>{module==="bill"?"▤":module==="form"?"▧":"⌂"}</div></div><div className="module-workspace"><div className="workspace-main">
    {module==="bill" && <><div className="workspace-title"><div><span className="step-label">STEP 01 · BILL DETAILS</span><h2>Start with your utility bill</h2><p>Upload a copy for your own reference, then enter the details printed on it.</p></div><span className="privacy-pill">◉ Local preview only</span></div><label className="field-label" htmlFor="bill-type">UTILITY TYPE</label><select id="bill-type" className="form-select" value={billType} onChange={e=>{setBillType(e.target.value);setBillReviewed(false);}}><option>Electricity</option><option>Gas</option></select><label className="upload-zone phase3-upload"><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e=>handleFile(e.target.files?.[0])}/><span className="upload-icon"><Icon name="upload"/></span><b>{fileName||"Choose a bill file (optional)"}</b><small>PDF, JPG, PNG or WebP · Maximum 10 MB · Sent securely to the configured AI analysis service after you choose Analyze.</small><span className="browse-button">Browse files</span></label>{fileError&&<p className="form-error" role="alert">{fileError}</p>}{billFile&&<button className="primary-action bill-analyze-action" type="button" disabled={billAnalysisBusy} onClick={()=>void analyzeBillFile()}>{billAnalysisBusy?"Analyzing your bill…":"Analyze bill with AI"} <Icon name="arrow"/></button>}{billAnalysis&&<section className="bill-upload-analysis" aria-live="polite"><span className="step-label">AI-ASSISTED BILL ANALYSIS</span><ReactMarkdown remarkPlugins={[remarkGfm]}>{billAnalysis}</ReactMarkdown><p className="disclaimer">AI-generated explanation. Check all amounts, dates and critical billing decisions against your original bill and your electricity provider.</p></section>}<div className="bill-entry-grid"><label className="field-label">BILL AMOUNT (PKR)<input className="phase3-input" type="number" min="0" step="1" value={billAmount} onChange={e=>{setBillAmount(e.target.value);setBillReviewed(false);}}/></label><label className="field-label">UNITS CONSUMED<input className="phase3-input" type="number" min="0" step="1" value={units} onChange={e=>{setUnits(e.target.value);setBillReviewed(false);}}/></label><label className="field-label">DUE DATE<input className="phase3-input" type="date" value={dueDate} onChange={e=>{setDueDate(e.target.value);setBillReviewed(false);}}/></label></div><button className="primary-action" onClick={()=>setBillReviewed(true)}>Review entered details <Icon name="arrow"/></button>{billReviewed&&<div className="result-panel" aria-live="polite"><span className="step-label">YOUR BILL SUMMARY · MANUAL ENTRY</span><h3>{billType} bill details</h3><div className="result-row"><span>Bill amount</span><b>{money(Number(billAmount)||0)}</b></div><div className="result-row"><span>Units consumed</span><b>{(Number(units)||0).toLocaleString("en-PK")}</b></div><div className="result-row"><span>Due date</span><b>{dueDate||"Not entered"}</b></div><p className="disclaimer">This summary repeats the values you entered. It does not verify charges, taxes, meter readings or the bill&apos;s authenticity.</p><button className="primary-action" type="button" disabled={billSaving} onClick={saveBill}>{billSaving ? "Saving…" : editingBillId ? "Save changes" : "Save bill to my account"} <Icon name="arrow"/></button>{editingBillId&&<button className="small-action" type="button" onClick={()=>{setEditingBillId(null);setBillMessage("Edit cancelled.");}}>Cancel editing</button>}</div>}
      {billMessage&&<p className="inline-status" role="status">{billMessage}</p>}
      <div className="workspace-title transaction-title"><div><span className="step-label">YOUR SAVED RECORDS</span><h2>Saved utility bills</h2><p>Your bills are stored securely in your account.</p></div><button className="small-action" type="button" onClick={()=>void loadBills()} disabled={billsLoading}>{billsLoading?"Loading…":"Refresh"}</button></div>
      {billsLoading?<p className="inline-status">Loading your saved bills…</p>:bills.length===0?<p className="disclaimer">No saved bills yet. Review your details and save your first bill.</p>:<div className="transaction-list">{bills.map(bill=><div className="transaction-row" key={bill.id}><span className="transaction-dot income-dot"/><span>{bill.utility_type.charAt(0).toUpperCase()+bill.utility_type.slice(1)} bill<small>{bill.due_date?`Due ${bill.due_date}`:"No due date"} · {bill.units_consumed??"—"} units</small></span><b>{money(Number(bill.bill_amount)||0)}</b><button className="small-action" type="button" onClick={()=>editBill(bill)}>Edit</button><button className="remove-action" type="button" aria-label="Delete bill" onClick={()=>void removeBill(bill.id)}>×</button></div>)}</div>}
    </>}
    {module==="form"&&<><div className="workspace-title"><div><span className="step-label">STEP 01 · FORM GUIDE</span><h2>What form do you need help with?</h2><p>Select the closest category to prepare a document checklist.</p></div></div><label className="field-label" htmlFor="form-kind">FORM CATEGORY</label><select id="form-kind" className="form-select" value={formType} onChange={e=>{setFormType(e.target.value);setCheckedDocs([]);}}>{Object.keys(formGuides).map(k=><option key={k}>{k}</option>)}</select><div className="info-callout"><span>i</span><p><b>General guidance, not an official document list.</b><br/>{formGuide.intro}</p></div><div className="checklist-heading"><div><span className="step-label">STEP 02 · PREPARATION CHECKLIST</span><h3>Documents to prepare</h3></div><span className="checklist-progress">{checkedDocs.length}/{formGuide.docs.length} ready</span></div><div className="document-checklist">{formGuide.docs.map(doc=><label key={doc} className="document-check"><input type="checkbox" checked={checkedDocs.includes(doc)} onChange={e=>setCheckedDocs(prev=>e.target.checked?[...prev,doc]:prev.filter(x=>x!==doc))}/><span>{doc}</span></label>)}</div><div className="form-tips"><b>Helpful reminders</b>{formGuide.tips.map(t=><p key={t}>• {t}</p>)}</div></>}

    </div><aside className="workspace-aside"><div className="aside-top"><span className="aside-spark">✳</span><span>HOW IT WORKS</span></div><h3>One clear step at a time.</h3><p>We’ll guide you through the process in simple language.</p><div className="steps-list">{config.steps.map((step,i)=><div className="step-item" key={step}><span className={i===0?"step-number current":"step-number"}>{i+1}</span><span>{step}</span></div>)}</div><div className="aside-divider"/><div className="aside-assurance"><span>✓</span><div><b>Designed for everyday people</b><small>No confusing technical language. Just practical guidance.</small></div></div></aside></div></div></TranslateTree>;
}


function TranslateTree({ children, language }: { children: ReactNode; language: Language }) {
  function translateNode(node: ReactNode): ReactNode {
    if (typeof node === "string") {
      if (!node.trim()) return node;
      const exact = t(language, node);
      if (exact !== node) return exact;
      const leading = node.match(/^\s*/)?.[0] || "";
      const trailing = node.match(/\s*$/)?.[0] || "";
      const content = node.trim();
      return leading + t(language, content) + trailing;
    }

    if (Array.isArray(node)) {
      return node.map((child, index) => (
        <TranslateFragment key={index}>{translateNode(child)}</TranslateFragment>
      ));
    }

    if (isValidElement(node)) {
      const props = node.props as Record<string, unknown>;
      const updatedProps: Record<string, unknown> = {};

      for (const attribute of ["placeholder", "aria-label", "title"]) {
        const value = props[attribute];
        if (typeof value === "string") {
          updatedProps[attribute] = t(language, value);
        }
      }

      return cloneElement(
        node,
        updatedProps,
        translateNode(props.children as ReactNode)
      );
    }

    return node;
  }

  return (
    <div lang={language === "English" ? "en" : language === "اردو" ? "ur" : "pa"} dir={language === "English" ? "ltr" : "rtl"}>
      {translateNode(children)}
    </div>
  );
}

function TranslateFragment({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export default function Dashboard({ userEmail }: { userEmail: string }) {
  const [active,setActive]=useState<ModuleKey>("overview"); const [language,setLanguage]=useState<Language>("English");
  const handleSignOut = async () => { const { createClient } = await import("@/lib/supabase/client"); const supabase = createClient(); const { error } = await supabase.auth.signOut(); if (error) { window.alert(error.message); return; } window.location.assign("/login"); };
  const title=active==="overview"?"Overview":modules.find(m=>m.key===active)?.name||"Overview";
  return <TranslateTree language={language as Language}><main id="home" className="app-shell" dir={language === "English" ? "ltr" : "rtl"}><Sidebar active={active} onSelect={setActive} language={language} userEmail={userEmail} onSignOut={handleSignOut}/><div className="main-area"><Header language={language} setLanguage={setLanguage} title={title}/><div className="page-content">{active==="overview"?<Overview onSelect={setActive} language={language}/>:<ModulePage key={active} module={active} onBack={()=>setActive("overview")} language={language}/>}<footer className="app-footer"><span>© 2026 AWAAM SAATHI</span><span>Made with care, for everyday life <i>♥</i></span><span>Privacy first · Simple by design</span></footer></div></div></main></TranslateTree>;
}






