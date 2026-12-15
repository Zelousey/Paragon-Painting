'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectType } from '@/content/services';
import { towns } from '@/content/towns';
import { RollerLoader } from '@/components/RollerLoader';
import { firebaseConfigured } from '@/lib/firebase';
import { sendEstimate, photoContentType, type SendResult } from '@/lib/submitEstimate';
import { useStaff } from '@/lib/staff';
import { EstimateResult } from './EstimateResult';
import { MAX_PHOTOS, MAX_PHOTO_MB as MAX_MB, PHOTO_TYPES, CONTACT_PREFS } from '../../../shared/estimateValidation';
import { branches, branchTitles, projectTypes, timelines, type Question } from '../../../shared/estimateQuestions';
import styles from './estimate.module.css';

type Photo = { id: string; file: File; url: string };
type Answers = Record<string, string | string[]>;
type Contact = { name: string; email: string; phone: string; address: string; town: string; contactPref: string; smsOk: boolean; timeline: string; heard: string };

const STEPS = ['Project', 'Photos', 'Details', 'Contact', 'Review'] as const;

export function EstimateForm() {
  const params = useSearchParams();
  const [step, setStep] = useState(0);
  const [types, setTypes] = useState<ProjectType[]>([]);
  const [pre1978, setPre1978] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoError, setPhotoError] = useState('');
  const [answers, setAnswers] = useState<Answers>({});
  const [notes, setNotes] = useState('');
  const [contact, setContact] = useState<Contact>({ name: '', email: '', phone: '', address: '', town: '', contactPref: 'Phone call', smsOk: false, timeline: '', heard: '' });
  const [state, setState] = useState<'editing' | 'sending' | 'done'>('editing');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [ref, setRef] = useState('');
  const [result, setResult] = useState<SendResult | null>(null);
  const [priority, setPriority] = useState(false);
  // Staff sandbox: /estimate?test=1 while signed in as staff. Test requests never become leads.
  const staff = useStaff();
  const testMode = params.get('test') === '1' && staff.status === 'signed-in' && !!staff.role;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const src = params.get('src');

  // From the "See it in a new color" tool: /estimate?color=SW 7008 Alabaster; SW 6258 Tricorn Black
  useEffect(() => {
    const col = params.get('color');
    if (col && /^[A-Za-z0-9 &'.;\-]{3,200}$/.test(col)) setNotes((n) => n || `Colors I picked in the color tool: ${col}`);
  }, [params]);

  // ?type=exterior (or several: ?type=interior,cabinets) pre-selects the project; ?q= carries answers
  // from the colour tool's quick estimate. Only known questions and allowed options are taken.
  useEffect(() => {
    const ts = (params.get('type') ?? '').split(',').filter((t): t is ProjectType => projectTypes.some((p) => p.id === t));
    if (!ts.length) return;
    setTypes(ts);
    try {
      const raw = JSON.parse(params.get('q') ?? '{}') as Record<string, unknown>;
      const ok: Answers = {};
      for (const q of ts.flatMap((t) => branches[t])) {
        const v = raw[q.id];
        if (q.kind === 'choice' && typeof v === 'string' && q.options.includes(v)) ok[q.id] = v;
        if (q.kind === 'multi' && Array.isArray(v) && v.every((x) => typeof x === 'string' && q.options.includes(x))) ok[q.id] = v as string[];
        if (q.kind === 'number' && typeof v === 'string' && /^\d{1,3}$/.test(v) && (q.min === undefined || +v >= q.min) && (q.max === undefined || +v <= q.max)) ok[q.id] = v;
      }
      setAnswers((a) => (Object.keys(a).length ? a : ok));
    } catch { /* ignore a bad link */ }
  }, [params]);

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { headingRef.current?.focus(); }, [step, state]);
  // Each new step (and the result) starts at the top of the page, not where the last one was scrolled.
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); }, [step, state]);

  const questions = useMemo(() => types.flatMap((t) => branches[t].map((q) => ({ ...q, branch: t }))), [types]);

  function addPhotos(list: FileList | null) {
    if (!list) return;
    setPhotoError('');
    const next: Photo[] = [];
    for (const f of Array.from(list)) {
      if (!PHOTO_TYPES.includes(photoContentType(f))) { setPhotoError(`${f.name} isn't a photo we can use (JPEG, PNG, WebP or HEIC).`); continue; }
      if (f.size > MAX_MB * 1024 * 1024) { setPhotoError(`${f.name} is over ${MAX_MB} MB.`); continue; }
      next.push({ id: `${f.name}-${f.size}-${f.lastModified}`, file: f, url: URL.createObjectURL(f) });
    }
    setPhotos((cur) => {
      const merged = [...cur, ...next.filter((n) => !cur.some((c) => c.id === n.id))];
      if (merged.length > MAX_PHOTOS) setPhotoError(`Up to ${MAX_PHOTOS} photos. The first ${MAX_PHOTOS} were kept.`);
      return merged.slice(0, MAX_PHOTOS);
    });
  }
  function removePhoto(id: string) {
    setPhotos((cur) => { const p = cur.find((x) => x.id === id); if (p) URL.revokeObjectURL(p.url); return cur.filter((x) => x.id !== id); });
  }

  function validate(s: number): string {
    if (s === 0) { if (!types.length) return 'Choose at least one type of project.'; if (!pre1978) return 'Tell us roughly when the building was built.'; }
    if (s === 1 && !photos.length && !testMode && !types.every((t) => t === 'commercial')) return 'Add at least one photo. A wide shot of each area is ideal.';
    if (s === 3) {
      if (!contact.name.trim()) return 'Please enter your name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) return 'Please enter a valid email address.';
      if (contact.phone.replace(/\D/g, '').length < 10) return 'Please enter a 10-digit phone number.';
      if (!contact.address.trim() || !contact.town) return 'Please enter the project address and town.';
      if (!contact.timeline) return 'When would you like the work done?';
    }
    return '';
  }
  function next() { const e = validate(step); setError(e); if (!e) setStep((s) => Math.min(s + 1, STEPS.length - 1)); }
  function back() { setError(''); setStep((s) => Math.max(0, s - 1)); }
  async function submit() {
    setError('');
    setState('sending');
    if (!firebaseConfigured) {
      // Draft mode (no Firebase settings): show the flow without sending anything.
      setTimeout(() => { setRef(''); setState('done'); }, 1500);
      return;
    }
    try {
      const built = pre1978 === 'Before 1978' ? 'before-1978' : pre1978 === '1978 or later' ? '1978-or-later' : 'unsure';
      const r = await sendEstimate(
        { projectTypes: types, built, answers, notes, contact: { ...contact, contactPref: contact.contactPref as (typeof CONTACT_PREFS)[number], heard: src ? '' : contact.heard }, smsConsent: contact.smsOk, source: src, priority, test: testMode },
        photos.map((p) => p.file),
        setProgress,
      );
      setRef(r.ref);
      setResult(r);
      setState('done');
    } catch (e) {
      const msg = e instanceof Error ? e.message.replace(/^.*?:\s*/, '') : '';
      setError(msg && msg.length < 200 ? msg : 'Something went wrong sending your request. Please try again, or call us.');
      setState('editing');
    }
  }

  if (state === 'sending') return <RollerLoader label={progress || 'Sending your photos and details'} />;
  if (state === 'done') {
    if (!result) {
      // Draft mode (no Firebase settings): nothing was sent.
      return <p className={styles.notice}>Draft mode: nothing was actually sent. This screen shows what a customer would see.</p>;
    }
    return (
      <EstimateResult name={contact.name} refNo={ref} id={result.id} estimate={result.estimate} test={!!result.test} contactPref={contact.contactPref} photoCount={photos.length}
        onAgain={result.test ? () => { setState('editing'); setStep(0); setResult(null); setAnswers({}); setPriority(false); } : undefined} />
    );
  }

  return (
    <form className={styles.form} onSubmit={(e) => { e.preventDefault(); if (step < STEPS.length - 1) next(); else submit(); }} noValidate>
      {testMode && (
        <div className={styles.testBar}>
          Test mode: this goes to Estimates → Test estimates on the dashboard, never to real leads, and nobody is emailed. Photos are optional.{' '}
          {step === 3 && <button type="button" className="btn" style={{ minHeight: 36, marginLeft: 8 }} onClick={() => setContact({ ...contact, name: 'Test Customer', email: 'test@example.com', phone: '7745550100', address: '1 Test Rd', town: contact.town || 'holland', timeline: contact.timeline || 'Flexible' })}>Fill test contact details</button>}
        </div>
      )}
      <ol className={styles.progress} aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} data-state={i < step ? 'done' : i === step ? 'current' : 'todo'} aria-current={i === step ? 'step' : undefined}>
            <span className={styles.swatch} aria-hidden="true" />
            <span className={styles.stepLabel}>{s}</span>
          </li>
        ))}
      </ol>
      <p className="eyebrow">Step {step + 1} of {STEPS.length}</p>

      {step === 0 && (
        <div className="stack" style={{ '--gap': '22px' } as React.CSSProperties}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.h}>What would you like painted?</h1>
          <fieldset>
            <legend className="sr-only">Project types (choose one or more)</legend>
            <div className={styles.choices}>
              {projectTypes.map((p) => (
                <label key={p.id} className={styles.choice} data-on={types.includes(p.id) || undefined}>
                  <input type="checkbox" checked={types.includes(p.id)} onChange={(e) => setTypes((cur) => (e.target.checked ? [...cur, p.id] : cur.filter((x) => x !== p.id)))} />
                  <span><strong>{p.label}</strong><br /><span className="muted">{p.hint}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="field">
            <legend>When was the building built?</legend>
            <span className="hint">Homes built before 1978 may have lead paint, so we plan the work differently.</span>
            <div className={styles.pills}>
              {['Before 1978', '1978 or later', 'Not sure'].map((o) => (
                <label key={o} className={styles.pill} data-on={pre1978 === o || undefined}>
                  <input type="radio" name="pre1978" checked={pre1978 === o} onChange={() => setPre1978(o)} />{o}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      {step === 1 && (
        <div className="stack" style={{ '--gap': '18px' } as React.CSSProperties}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.h}>Add photos</h1>
          <p className="muted">One wide shot of each wall or side of the house, plus close-ups of any damage. Include a door or window so we can judge the size.</p>
          <div className={styles.dropRow}>
            <label className="btn btn-primary">
              Take or choose photos
              <input className="sr-only" type="file" accept="image/*,.heic,.heif" multiple onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
            </label>
            <span className="muted">{photos.length} of {MAX_PHOTOS} · up to {MAX_MB} MB each</span>
          </div>
          {photoError && <p className={styles.err} role="alert">{photoError}</p>}
          {photos.length > 0 && (
            <ul className={styles.thumbs}>
              {photos.map((p) => (
                <li key={p.id} className={styles.thumb}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={`Your photo ${p.file.name}`} />
                  <button type="button" onClick={() => removePhoto(p.id)} aria-label={`Remove ${p.file.name}`}>Remove</button>
                </li>
              ))}
            </ul>
          )}
          <p className="hint muted" style={{ fontSize: '0.88rem' }}>Your photos stay private. We only use them to prepare your estimate, and never publish them without asking you.</p>
        </div>
      )}

      {step === 2 && (
        <div className="stack" style={{ '--gap': '26px' } as React.CSSProperties}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.h}>A few details</h1>
          {types.map((t) => (
            <section key={t} className="stack" style={{ '--gap': '18px' } as React.CSSProperties}>
              {types.length > 1 && <h2 className={styles.branch}>{branchTitles[t]}</h2>}
              {questions.filter((q) => q.branch === t).map((q) => (
                <QuestionField key={q.id} q={q} value={answers[q.id]} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
              ))}
            </section>
          ))}
          <div className="field">
            <label htmlFor="notes">Anything else we should know? (optional)</label>
            <textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="stack" style={{ '--gap': '18px' } as React.CSSProperties}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.h}>Where and how to reach you</h1>
          <div className={styles.two}>
            <TextField id="name" label="Your name" autoComplete="name" value={contact.name} onChange={(v) => setContact({ ...contact, name: v })} />
            <TextField id="phone" label="Mobile phone" type="tel" autoComplete="tel" value={contact.phone} onChange={(v) => setContact({ ...contact, phone: v })} />
          </div>
          <TextField id="email" label="Email" type="email" autoComplete="email" value={contact.email} onChange={(v) => setContact({ ...contact, email: v })} />
          <div className={styles.two}>
            <TextField id="address" label="Project street address" autoComplete="street-address" hint="Kept private. Never shown on our website or map." value={contact.address} onChange={(v) => setContact({ ...contact, address: v })} />
            <div className="field">
              <label htmlFor="town">Town</label>
              <select id="town" value={contact.town} onChange={(e) => setContact({ ...contact, town: e.target.value })}>
                <option value="">Choose…</option>
                {towns.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
                <option value="other">Another town</option>
              </select>
            </div>
          </div>
          {contact.town === 'other' && <p className={styles.notice}>We mainly work within about 40 minutes of Holland. Send your request anyway and we will tell you honestly whether we can help.</p>}
          <div className={styles.two}>
            <div className="field">
              <label htmlFor="pref">Preferred contact</label>
              <select id="pref" value={contact.contactPref} onChange={(e) => setContact({ ...contact, contactPref: e.target.value })}>
                {['Phone call', 'Text message', 'Email'].map((o) => <option key={o}>{o}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="timeline">When would you like it done?</label>
              <select id="timeline" value={contact.timeline} onChange={(e) => setContact({ ...contact, timeline: e.target.value })}>
                <option value="">Choose…</option>
                {timelines.map((o) => <option key={o}>{o}</option>)}
              </select>
            </div>
          </div>
          <label className={styles.check}>
            <input type="checkbox" checked={priority} onChange={(e) => setPriority(e.target.checked)} />
            <span><strong>Priority scheduling:</strong> get on our schedule sooner. Adds about 10% to the estimate.</span>
          </label>
          <div className="field">
            <label htmlFor="heard">How did you hear about us? (optional)</label>
            <select id="heard" value={src ? 'code' : contact.heard} disabled={!!src} onChange={(e) => setContact({ ...contact, heard: e.target.value })}>
              {src ? <option value="code">Scanned code {src}</option> : <option value="">Choose…</option>}
              {['Google', 'Friend or neighbour', 'Yard sign', 'Paint can label', 'Saw the truck', 'Facebook or Nextdoor', 'Paint store', 'Realtor or property manager', 'Other'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <label className={styles.check}>
            <input type="checkbox" checked={contact.smsOk} onChange={(e) => setContact({ ...contact, smsOk: e.target.checked })} />
            <span>Paragon Painting may text me about this estimate. Message and data rates may apply; reply STOP to opt out. (Optional; we can still call or email.)</span>
          </label>
        </div>
      )}

      {step === 4 && (
        <div className="stack" style={{ '--gap': '18px' } as React.CSSProperties}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.h}>Check and send</h1>
          <dl className={styles.summary}>
            <div><dt>Project</dt><dd>{types.map((t) => branchTitles[t]).join(', ')} · built {pre1978.toLowerCase()}</dd></div>
            <div><dt>Photos</dt><dd>{photos.length}</dd></div>
            {questions.filter((q) => answers[q.id] && String(answers[q.id]).length).map((q) => (
              <div key={q.id}><dt>{q.label}</dt><dd>{Array.isArray(answers[q.id]) ? (answers[q.id] as string[]).join(', ') : answers[q.id]}</dd></div>
            ))}
            {notes && <div><dt>Notes</dt><dd>{notes}</dd></div>}
            <div><dt>Contact</dt><dd>{contact.name} · {contact.phone} · {contact.email} · prefers {contact.contactPref.toLowerCase()}</dd></div>
            <div><dt>Where</dt><dd>{contact.address}, {towns.find((t) => t.slug === contact.town)?.name ?? 'another town'}</dd></div>
            <div><dt>Timeline</dt><dd>{contact.timeline}{priority ? ' · priority scheduling' : ''}</dd></div>
          </dl>
          <p className="muted" style={{ fontSize: '0.92rem' }}>
            By sending, you agree that we may use these details and photos to prepare your estimate. See our privacy policy (draft). Next you’ll see a preliminary price range. It is an estimate, not a final price.
          </p>
        </div>
      )}

      {error && <p className={styles.err} role="alert">{error}</p>}
      <div className={styles.nav}>
        {step > 0 ? <button type="button" className="btn" onClick={back}>Back</button> : <span />}
        <button type="submit" className="btn btn-primary">{step === STEPS.length - 1 ? (testMode ? 'Send test request' : 'Send and see my estimate') : 'Continue'}</button>
      </div>
    </form>
  );
}

function TextField({ id, label, hint, type = 'text', autoComplete, value, onChange }: { id: string; label: string; hint?: string; type?: string; autoComplete?: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} />
      {hint && <span id={`${id}-hint`} className="hint">{hint}</span>}
    </div>
  );
}

function QuestionField({ q, value, onChange }: { q: Question; value: string | string[] | undefined; onChange: (v: string | string[]) => void }) {
  if (q.kind === 'number' || q.kind === 'text') {
    return (
      <div className="field">
        <label htmlFor={q.id}>{q.label}</label>
        {q.hint && <span className="hint">{q.hint}</span>}
        {q.kind === 'number'
          ? <input id={q.id} type="number" inputMode="numeric" min={q.min} max={q.max} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} style={{ maxWidth: 160 }} />
          : <input id={q.id} type="text" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />}
      </div>
    );
  }
  const multi = q.kind === 'multi';
  const arr = (Array.isArray(value) ? value : []) as string[];
  return (
    <fieldset className="field">
      <legend>{q.label}</legend>
      {q.hint && <span className="hint">{q.hint}</span>}
      <div className={styles.pills}>
        {q.options.map((o) => {
          const on = multi ? arr.includes(o) : value === o;
          return (
            <label key={o} className={styles.pill} data-on={on || undefined}>
              <input type={multi ? 'checkbox' : 'radio'} name={q.id} checked={on}
                onChange={(e) => onChange(multi ? (e.target.checked ? [...arr, o] : arr.filter((x) => x !== o)) : o)} />
              {o}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
