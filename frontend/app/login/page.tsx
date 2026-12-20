"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup";

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setIsError(false);
    try {
      const supabase = createClient();
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password, options: { data: { full_name: name.trim() }, emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard` },
        });
        if (error) throw error;
        if (data.session) window.location.assign("/dashboard");
        else setMessage("Account created. Please check your email and confirm your address before signing in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        window.location.assign("/dashboard");
      }
    } catch (error) {
      setIsError(true); setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  }

  return (
    <main className="auth-page">
      <section className="auth-visual">
        <Link className="auth-brand" href="/"><span className="auth-brand-mark" aria-hidden="true"><img src="/awaam-saathi-logo.png" alt="" /></span></Link>
        <div className="auth-visual-copy"><span className="auth-eyebrow">YOUR EVERYDAY COMPANION</span><h1>A little clarity.<br/><em>A lot more confidence.</em></h1><p>One secure space for bills, forms and the everyday decisions that matter.</p><div className="auth-visual-foot"><span>✓</span> Your information stays yours</div></div>
        <div className="auth-orbit auth-orbit-one"/><div className="auth-orbit auth-orbit-two"/><span className="auth-visual-mark">A</span>
      </section>
      <section className="auth-panel-wrap"><div className="auth-panel">
        <div className="auth-mobile-brand"><span className="auth-brand-mark" aria-hidden="true"><img src="/awaam-saathi-logo.png" alt="" /></span></div>
        <span className="auth-eyebrow auth-eyebrow-light">WELCOME TO YOUR SPACE</span>
        <h2>{mode === "signin" ? "Welcome back." : "Create your account."}</h2>
        <p className="auth-subtitle">{mode === "signin" ? "Sign in to continue with your Saathis." : "A few details and your personal space is ready."}</p>
        <div className="auth-tabs"><button className={mode === "signin" ? "selected" : ""} onClick={() => {setMode("signin");setMessage("");}}>Sign in</button><button className={mode === "signup" ? "selected" : ""} onClick={() => {setMode("signup");setMessage("");}}>Create account</button></div>
        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "signup" && <label>FULL NAME<input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" required maxLength={80}/></label>}
          <label>EMAIL ADDRESS<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required/></label>
          <label>PASSWORD<input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" required minLength={8}/></label>
          {message && <div className={isError ? "auth-message error" : "auth-message"} role="status">{message}</div>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in securely" : "Create my account"}<span>→</span></button>
        </form>
        <p className="auth-privacy">By continuing, you agree to use AWAAM SAATHI responsibly. Your account is protected by Supabase Authentication.</p>
        <div className="auth-back"><Link href="/">← Back to AWAAM SAATHI</Link></div>
      </div><footer className="auth-footer">© 2026 AWAAM SAATHI <span>PRIVACY FIRST · SIMPLE BY DESIGN</span></footer></section>
    </main>
  );
}
