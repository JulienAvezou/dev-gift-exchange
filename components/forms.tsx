"use client";

import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

interface FormResult {
  slug?: string;
  revealPath?: string;
  error?: { message: string };
}

export function ParticipationForm({ onWindowChanged }: { onWindowChanged: () => void }) {
  const router = useRouter();
  const busy = useRef(false);
  const [loading, setLoading] = useState(false);
  const [issue, setIssue] = useState<FormResult>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const form = new FormData(event.currentTarget);
    busy.current = true;
    setLoading(true);
    setIssue(undefined);
    let navigating = false;
    try {
      const response = await fetch("/api/participate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: form.get("url"), ownsArticle: form.get("ownsArticle") === "on", website: form.get("website") }),
      });
      const result: FormResult = await response.json();
      if (response.ok && result.slug) {
        router.push(`/success/${encodeURIComponent(result.slug)}`);
        navigating = true;
        return;
      }
      setIssue(result);
      if (response.status === 409 && !result.revealPath) onWindowChanged();
    } catch {
      setIssue({ error: { message: "We couldn’t submit your article right now. Please try again." } });
    } finally {
      if (!navigating) {
        busy.current = false;
        setLoading(false);
      }
    }
  }

  return <form className="form" onSubmit={submit} aria-busy={loading}>
    <label className="field-label" htmlFor="article-url">Your DEV article</label>
    <div className="form-row">
      <input className="field" type="url" id="article-url" name="url" placeholder="https://dev.to/username/my-article" autoComplete="url" maxLength={2048} required />
      <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? "Checking your article…" : "Count me in!"} {!loading && <ArrowRight size={16} />}</button>
    </div>
    <label className="check-label"><input type="checkbox" name="ownsArticle" required /> <span>I wrote this article and agree to the <a href="#rules" className="text-link">participation rules</a>.</span></label>
    <div className="honeypot" aria-hidden="true"><label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <p className="form-note">No login. No email. Just knowledge.</p>
    {issue?.error && <p className="status-message" role="alert">{issue.error.message} {issue.revealPath && <Link className="text-link" href={issue.revealPath} prefetch={false}>Visit the reveal page.</Link>}</p>}
  </form>;
}

export function ParticipantLookup() {
  const router = useRouter();
  const busy = useRef(false);
  const [loading, setLoading] = useState(false);
  const [issue, setIssue] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const username = String(new FormData(event.currentTarget).get("username")).trim();
    setIssue("");
    setLoading(true);
    busy.current = true;
    try {
      const query = new URLSearchParams({ username });
      const response = await fetch(`/api/lookup?${query}`, { cache: "no-store" });
      const result: FormResult = await response.json();
      if (response.ok && result.revealPath) router.push(result.revealPath);
      else setIssue(result.error?.message ?? "We couldn’t find that reveal page.");
    } catch {
      setIssue("Lookup is temporarily unavailable. Please try again.");
    } finally {
      setLoading(false);
      busy.current = false;
    }
  }

  return <form className="lookup-form" onSubmit={submit} aria-busy={loading}>
    <label className="field-label" htmlFor="lookup-username">DEV username</label>
    <div className="form-row">
      <input className="field" id="lookup-username" name="username" placeholder="@yourname" maxLength={97} autoCapitalize="none" autoComplete="username" spellCheck={false} required />
      <button className="btn btn-outline" disabled={loading} type="submit"><Search size={16} />{loading ? "Looking…" : "Find my gift"}</button>
    </div>
    {issue && <p className="status-message" role="alert">{issue}</p>}
  </form>;
}
