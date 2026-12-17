'use client';

// The review page from the follow-up email: no account, just the private link. Shown on the website only
// if the customer ticks the box and the owner approves it.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { httpsCallable } from 'firebase/functions';
import { firebase } from '@/lib/firebase';
import styles from './review.module.css';

type Info = { rating: number; name: string; town: string; text: string; consent: boolean; sent: boolean };
const errorText = (e: unknown) => (e && typeof e === 'object' && 'message' in e ? String((e as { message: string }).message) : 'Something went wrong. Please try again.');

export function ReviewForm() {
  const token = useSearchParams().get('t') ?? '';
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState('');
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [town, setTown] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) { setError('This review link isn’t complete. Please use the link from your email.'); return; }
    httpsCallable<unknown, Info>(firebase().functions, 'reviewInfo')({ token })
      .then((r) => { setInfo(r.data); setRating(r.data.rating); setText(r.data.text); setName(r.data.name); setTown(r.data.town); setConsent(r.data.consent); })
      .catch((e) => setError(errorText(e)));
  }, [token]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await httpsCallable(firebase().functions, 'submitReview')({ token, rating, text, name, town, consent });
      setDone(true);
    } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  }

  if (done) return (
    <div className="stack">
      <p className="eyebrow">Paragon Painting</p>
      <h1>Thank you!</h1>
      <p>{consent ? 'We read every review. Once we’ve had a look, yours may appear on our website with your first name and town.' : 'We read every review. Yours stays private, as you asked.'}</p>
      <p><Link href="/">Back to the home page</Link></p>
    </div>
  );
  if (error && !info) return <div className="stack"><h1>Write a review</h1><p role="alert">{error}</p><p>You’re always welcome to call <a href="tel:+17744525245">(774) 452-5245</a> or email <a href="mailto:paragonpainting@yahoo.com">paragonpainting@yahoo.com</a>.</p></div>;
  if (!info) return <p className="muted">Loading…</p>;

  return (
    <form className="stack" onSubmit={send}>
      <p className="eyebrow">Paragon Painting</p>
      <h1>How was your project?</h1>
      {info.sent && <p className="muted">You already sent a review. You can change it here.</p>}
      <div className={styles.stars} role="radiogroup" aria-label="Your rating">
        {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={styles.star} data-on={n <= rating} onClick={() => setRating(n)}>★</button>)}
      </div>
      <div className="field">
        <label htmlFor="rv-text">Your review</label>
        <textarea id="rv-text" rows={6} maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} placeholder="What did we paint, and how did it go?" required />
        <small className="muted">{text.length}/1500</small>
      </div>
      <div className="grid grid-2">
        <div className="field"><label htmlFor="rv-name">Your name</label><input id="rv-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>
        <div className="field"><label htmlFor="rv-town">Town (optional)</label><input id="rv-town" value={town} maxLength={60} onChange={(e) => setTown(e.target.value)} placeholder="e.g. Sturbridge" /></div>
      </div>
      <label className={styles.consent}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>Paragon Painting may show this review on its website, with my first name, last initial and town. (Optional: without it, only we see your review.)</span>
      </label>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <button className="btn btn-primary" disabled={busy || !rating || text.trim().length < 3}>{busy ? 'Sending…' : 'Send review'}</button>
    </form>
  );
}
