"use client";

import { useState, type FormEvent, type ReactNode } from "react";

/**
 * Wraps the gated portion of a piece. Children are server-rendered and stay in
 * the DOM (inside `.article-paywalled-content`) so search engines index the full
 * article (paired with `isAccessibleForFree: false` JSON-LD — no cloaking); for
 * humans they are clipped + blurred behind a signup popup until they register.
 */
export default function SignupGate({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  const [email, setEmail] = useState("");

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim()) return;
    setUnlocked(true);
  }

  return (
    <div className={`relative mt-6 ${unlocked ? "" : "max-h-96 overflow-hidden"}`}>
      <div
        className="article-paywalled-content"
        aria-hidden={!unlocked}
        style={unlocked ? undefined : { filter: "blur(5px)", userSelect: "none", pointerEvents: "none" }}
      >
        {children}
      </div>

      {!unlocked && (
        <div className="absolute inset-0 flex items-end justify-center bg-linear-to-b from-transparent via-white/70 to-white dark:via-zinc-950/70 dark:to-zinc-950">
          <div className="mb-2 w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Keep reading — it&apos;s free</h3>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Sign up with your email to unlock the full article.
            </p>
            <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
              >
                Unlock
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
