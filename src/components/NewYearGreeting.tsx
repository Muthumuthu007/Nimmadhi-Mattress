import React, { useEffect, useRef } from 'react';
import './NewYearGreeting.css';

const startsAt = Date.parse('2027-01-01T00:00:00+05:30');
const endsAt = Date.parse('2027-01-02T00:00:00+05:30');
const seenThisSession = new Set<string>();


function greetingKey(username: string) {
  return `sparrow-new-year-2027-login:${username.trim().toLowerCase()}`;
}

export function resetNewYearGreeting(username: string) {
  if (!username) return;
  const key = greetingKey(username);
  seenThisSession.delete(key);
  try { sessionStorage.removeItem(key); } catch { /* In-memory fallback. */ }
}

export default function NewYearGreeting({ username }: { username?: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const now = Date.now();
    const element = dialog.current;
    if (!element || !username || now < startsAt || now >= endsAt) return;
    const key = greetingKey(username);
    if (!element.open) {
      if (seenThisSession.has(key)) return;
      try {
        if (sessionStorage.getItem(key)) return;
      } catch { /* In-memory fallback for browsers with storage disabled. */ }
      element.showModal();
      seenThisSession.add(key);
      try { sessionStorage.setItem(key, 'seen'); } catch { /* In-memory fallback. */ }
    }
    const expiry = window.setTimeout(() => element.close(), endsAt - now);
    return () => window.clearTimeout(expiry);
  }, [username]);

  return (
    <dialog ref={dialog} className="sparrow-new-year" aria-labelledby="sparrow-new-year-title">
      <span className="sparrow-new-year-sparkle" aria-hidden="true">✦</span>
      <h2 id="sparrow-new-year-title">Happy New Year 2027!</h2>
      <p>Wishing the Nimmadhi Mattress team a happy, healthy, and successful year ahead.</p>
      <p className="sparrow-new-year-signature">From Team Sparrow Tech</p>
      <form method="dialog"><button type="submit">Close</button></form>
    </dialog>
  );
}
