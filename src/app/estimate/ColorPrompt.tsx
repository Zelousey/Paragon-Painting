'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { preparePhoto, saveDraft } from '@/lib/colorDraft';
import styles from './estimate.module.css';

// After an estimate that involves a color change (owner, 2026-12-17): a small, dismissable invitation
// to see the new color on their own photo. The photo goes straight into the colour tool.
export const COLOR_EMAIL = 'paragon.colorEmail';

export function ColorPrompt({ scene, email }: { scene: 'house' | 'room'; email?: string }) {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { const t = setTimeout(() => setShow(true), window.matchMedia('(max-width: 520px)').matches ? 600 : 3000); return () => clearTimeout(t); }, []);
  if (!show) return null;
  async function pick(f: File | undefined) {
    if (!f) return;
    setBusy(true); setError('');
    try {
      saveDraft({ photo: await preparePhoto(f), scene, picks: {} });
      try { if (email) localStorage.setItem(COLOR_EMAIL, email); } catch { /* ignore */ }
      router.push('/colors');
    } catch { setError('That photo couldn’t be opened. Try another one.'); setBusy(false); }
  }
  return (
    <aside className={styles.colorPrompt} aria-labelledby="cp-h">
      <button className={styles.colorClose} aria-label="Close" onClick={() => setShow(false)}>×</button>
      <p id="cp-h" className={styles.colorTitle}>Picturing a new color?</p>
      <p className={styles.colorText}>Take or choose a photo of your {scene === 'room' ? 'room' : 'house'} and try Sherwin-Williams colors on it.</p>
      <label className={`btn btn-primary ${styles.colorBtn}`}>
        {busy ? 'Opening…' : 'Take or choose a photo'}
        <input className="sr-only" type="file" accept="image/*,.heic,.heif" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {error && <p className={styles.err} role="alert">{error}</p>}
    </aside>
  );
}
