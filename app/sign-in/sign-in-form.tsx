"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { inputClass, labelClass, primaryButton, Notice } from "@/components/ui";

export function SignInForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError(null);
    setPending(true);
    // Auth.js emails the magic link and redirects to /sign-in/check-email.
    try {
      const res = await signIn("email", { email, redirect: false, callbackUrl: "/dashboard" });
      if (!res || res.error) throw new Error("send failed");
      window.location.href = res.url ?? "/sign-in/check-email";
    } catch {
      // Covers both delivery failures and rate limits (HTTP 429).
      setError("We couldn’t send a link right now. Please wait a few minutes and try again.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className={labelClass}>
          Email
        </label>
        <input id="email" name="email" type="email" required autoComplete="email" className={inputClass} />
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Sending link…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
