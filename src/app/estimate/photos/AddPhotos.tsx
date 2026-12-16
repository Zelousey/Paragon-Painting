'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { signInAnonymously } from 'firebase/auth';
import { ref, uploadBytesResumable } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import { firebase, firebaseConfigured } from '@/lib/firebase';
import { photoContentType } from '@/lib/submitEstimate';
import { RollerLoader } from '@/components/RollerLoader';
import { mainPhone } from '@/content/site';
import { MAX_PHOTO_MB, PHOTO_TYPES } from '../../../../shared/estimateValidation';
import styles from '../estimate.module.css';

// The private "add photos" link from the customer's emails (functions/src/photoRequests.ts).
type Info = { ref: string; firstName: string; photoCount: number; max: number; stopped: boolean };
const msg = (e: unknown, fallback: string) => {
  const m = ((e as { message?: string }).message ?? '').replace(/\s*\[\d{3}\]$/, '');
  return m && !/^internal$/i.test(m) ? m : fallback;
};

export function AddPhotos() {
  const p = useSearchParams();
  const id = p.get('id') ?? '', key = p.get('k') ?? '', stop = p.get('stop') === '1';
  const [info, setInfo] = useState<Info | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'sending' | 'done' | 'stopped' | 'error'>('loading');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [added, setAdded] = useState(0);

  useEffect(() => {
    if (!firebaseConfigured) { setState('error'); setError('Not available in draft mode.'); return; }
    const call = httpsCallable<unknown, Info>(firebase().functions, 'photoRequestAction');
    (async () => {
      try {
        if (stop) { await call({ id, key, action: 'stop' }); setState('stopped'); return; }
        setInfo((await call({ id, key, action: 'info' })).data); setState('ready');
      } catch (e) { setError(msg(e, `This link didn’t work. Please call us at ${mainPhone.display}.`)); setState('error'); }
    })();
  }, [id, key, stop]);

  function pick(list: FileList | null) {
    if (!list) return;
    setError('');
    const ok = Array.from(list).filter((f) => PHOTO_TYPES.includes(photoContentType(f)) && f.size <= MAX_PHOTO_MB * 1024 * 1024);
    if (ok.length < list.length) setError(`Some files were skipped: photos only (JPEG, PNG, WebP or HEIC), up to ${MAX_PHOTO_MB} MB each.`);
    setFiles((c) => [...c, ...ok].slice(0, Math.max(1, (info?.max ?? 30) - (info?.photoCount ?? 0))));
  }

  async function send() {
    if (!files.length) return setError('Choose at least one photo.');
    setState('sending'); setError('');
    try {
      const { auth, storage, functions } = firebase();
      const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
      const draftId = crypto.randomUUID();
      for (const [i, f] of files.entries()) {
        setProgress(`Uploading photo ${i + 1} of ${files.length}`);
        const name = f.name.replace(/[^A-Za-z0-9._-]+/g, '-').slice(-60) || 'photo.jpg';
        const t = uploadBytesResumable(ref(storage, `estimate-uploads/${user.uid}/${draftId}/${i + 1}-${name}`), f, { contentType: photoContentType(f) });
        await new Promise<void>((res, rej) => t.on('state_changed', null, rej, () => res()));
      }
      setProgress('Adding them to your estimate');
      const r = await httpsCallable<unknown, { added: number }>(functions, 'addEstimatePhotos')({ id, key, draftId });
      setAdded(r.data.added); setState('done');
    } catch (e) { setError(msg(e, `That didn’t work. Please try again, or call us at ${mainPhone.display}.`)); setState('ready'); }
  }

  if (state === 'loading') return <RollerLoader label="Opening your estimate" />;
  if (state === 'sending') return <RollerLoader label={progress} />;
  if (state === 'error') return <div className="stack"><h1 className={styles.h}>Add photos</h1><p className={styles.err} role="alert">{error}</p></div>;
  if (state === 'stopped') return <div className="stack"><h1 className={styles.h}>Reminders stopped</h1><p>We won’t send more photo reminders. You can still add photos with the link in your email whenever you like, or call us at {mainPhone.display}.</p></div>;
  if (state === 'done') return (
    <div className="stack">
      <h1 className={styles.h}>Thank you!</h1>
      <p className="lede">We got your {added} photo{added === 1 ? '' : 's'} for estimate {info?.ref}. We’ll take a look and get back to you.</p>
    </div>
  );
  return (
    <div className="stack" style={{ '--gap': '16px' } as React.CSSProperties}>
      <p className="eyebrow">Estimate {info?.ref}</p>
      <h1 className={styles.h}>Add photos{info?.firstName ? `, ${info.firstName}` : ''}</h1>
      <p className="muted">One wide shot of each wall or side of the house, plus close-ups of any damage. Include a door or window so we can judge the size.</p>
      <label className={styles.drop}>
        <input className="sr-only" type="file" accept="image/*,.heic,.heif" multiple onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
        <strong>Take or choose photos</strong>
        <span className="muted">{files.length} chosen{info?.photoCount ? ` · ${info.photoCount} already sent` : ''}</span>
      </label>
      {files.length > 0 && (
        <ul className={styles.thumbs}>
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className={styles.thumb}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={URL.createObjectURL(f)} alt={`Photo ${f.name}`} />
              <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}>×</button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className={styles.err} role="alert">{error}</p>}
      <button className="btn btn-primary" onClick={send} disabled={!files.length}>Send {files.length || ''} photo{files.length === 1 ? '' : 's'}</button>
      <p className="muted" style={{ fontSize: '0.86rem' }}>Your photos stay private. We only use them for your estimate.</p>
    </div>
  );
}
