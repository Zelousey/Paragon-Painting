'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { towns } from '@/content/towns';
import { RollerLoader } from '@/components/RollerLoader';
import { firebaseConfigured } from '@/lib/firebase';
import { sendEstimate, photoContentType, type SendResult } from '@/lib/submitEstimate';
import { useStaff } from '@/lib/staff';
import { EstimateResult } from './EstimateResult';
import { MAX_PHOTOS, MAX_PHOTO_MB as MAX_MB, PHOTO_TYPES, CONTACT_PREFS } from '../../../shared/estimateValidation';
import { applies, branches, branchTitles, legacyOptions, projectTypes, timelines, type ProjectType, type Question } from '../../../shared/estimateQuestions';
import { recommendations } from '../../../shared/recommend';
import { usePriority } from '@/lib/priority';
import { isPriorityAnswer, priorityOptions } from '../../../shared/priority';
import styles from './estimate.module.css';

// The estimate as a short journey (owner's brief 2026-12-16): pick the project, add photos (or be
// reminded later), answer one question at a time with picture choices while "Your project" notes fill
// in, leave contact details, then see the estimate. Questions come from shared/estimateQuestions.ts.

type Photo = { id: string; file: File; url: string };
type Answers = Record<string, string | string[]>;
type Contact = { first: string; last: string; email: string; phone: string; address: string; town: string; contactPref: string; smsOk: boolean; heard: string };
type Q = Question & { branch: ProjectType | 'common' };

const STAGES = ['Project type', 'Photos', 'Project details', 'Contact', 'Your estimate!'] as const;
const DRAFT = 'paragon.estimateDraft';
const TEST_KEY = 'paragon.estimateTest';
const TEST_CONTACT: Contact = { first: 'Test', last: 'Customer', email: 'test@example.com', phone: '7745550100', address: '1 Test Rd', town: 'holland', contactPref: 'Phone call', smsOk: false, heard: '' };
const EMPTY_CONTACT: Contact = { first: '', last: '', email: '', phone: '', address: '', town: '', contactPref: 'Phone call', smsOk: false, heard: '' };

// Asked of everyone, after the project's own questions. Kept apart from the project answers.
const COMMON: Q[] = [
  { id: '_built', branch: 'common', kind: 'choice', label: 'When was the building built?', summary: 'Built', hint: 'Homes built before 1978 may have lead paint, so we plan the work differently.', options: ['Before 1978', '1978 or later', 'Not sure'] },
  { id: '_timeline', branch: 'common', kind: 'choice', label: 'When would you like it done?', summary: 'Timing', options: timelines },
  { id: '_notes', branch: 'common', kind: 'text', label: 'Anything else we should know?', summary: 'Notes', hint: 'Optional: colors you have in mind, timing, pets, access…', optional: true },
];

const short = (v: string) => v.replace(/\s*\(.*\)$/, '').replace(/ – .*$/, '');
const shown = (v: string | string[] | undefined) => (Array.isArray(v) ? v.map(short).join(', ') : v ? short(v) : '');
const answered = (q: Q, v: string | string[] | undefined) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '');

function readDraft() {
  try { const d = JSON.parse(localStorage.getItem(DRAFT) ?? 'null'); return d && Date.now() - d.at < 3 * 86400000 ? d : null; } catch { return null; }
}

export function EstimateForm() {
  const params = useSearchParams();
  const staff = useStaff();
  const isStaff = staff.status === 'signed-in' && !!staff.role;
  const [testOn, setTestOn] = useState(false);
  const testMode = isStaff && testOn;

  const [stage, setStage] = useState(0);
  const [qi, setQi] = useState(0);
  const [types, setTypes] = useState<ProjectType[]>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoError, setPhotoError] = useState('');
  const [later, setLater] = useState<{ channel: 'sms' | 'email'; smsConsent: boolean } | null>(null);
  const [laterOpen, setLaterOpen] = useState(false);
  const [contact, setContact] = useState<Contact>(EMPTY_CONTACT);
  const [state, setState] = useState<'editing' | 'sending' | 'done'>('editing');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState<SendResult | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Taps right after the page moves on are ignored (double taps used to skip a question).
  const lockUntil = useRef(0);
  const lock = (ms: number) => { lockUntil.current = Date.now() + ms; };
  const locked = () => Date.now() < lockUntil.current;
  // When something is chosen but Continue isn't pressed, Continue pulses after a moment.
  const [nudge, setNudge] = useState(false);
  const restored = useRef(false);
  const src = params.get('src');

  // Test mode: on with ?test=1 or the switch, for signed-in staff only (the server checks too).
  useEffect(() => {
    if (!isStaff) return;
    let on = params.get('test') === '1';
    try { on = on || localStorage.getItem(TEST_KEY) === '1'; } catch { /* ignore */ }
    setTestOn(on);
  }, [isStaff, params]);
  function toggleTest(on: boolean) {
    setTestOn(on);
    try { if (on) localStorage.setItem(TEST_KEY, '1'); else localStorage.removeItem(TEST_KEY); } catch { /* ignore */ }
    if (on) setContact((c) => (c.first ? c : TEST_CONTACT));
  }
  useEffect(() => { if (testMode) setContact((c) => (c.first ? c : TEST_CONTACT)); }, [testMode]);

  // Picks up where they left off (answers are saved as they go; photos can't be).
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if (params.get('type')) return; // a link with its own project wins
    const d = readDraft();
    if (!d) return;
    setTypes(d.types ?? []); setAnswers(d.answers ?? {}); setContact({ ...EMPTY_CONTACT, ...(d.contact ?? {}) });
    setStage(Math.min(d.stage ?? 0, 3)); setQi(d.qi ?? 0); setLater(d.later ?? null);
  }, [params]);
  useEffect(() => {
    if (!restored.current || state !== 'editing') return;
    try { localStorage.setItem(DRAFT, JSON.stringify({ at: Date.now(), types, answers, contact: testMode ? {} : contact, stage, qi, later })); } catch { /* private mode */ }
  }, [types, answers, contact, stage, qi, later, state, testMode]);

  // From the colour tool: ?type=exterior&q={...}&color=SW 7008 Alabaster
  useEffect(() => {
    const ts = (params.get('type') ?? '').split(',').filter((t): t is ProjectType => projectTypes.some((p) => p.id === t));
    if (!ts.length) return;
    setTypes(ts);
    const ok: Answers = {};
    try {
      const raw = JSON.parse(params.get('q') ?? '{}') as Record<string, unknown>;
      for (const q of ts.flatMap((t) => branches[t])) {
        const v = raw[q.id];
        const allowed = (x: string) => q.kind !== 'number' && q.kind !== 'text' && (q.options.includes(x) || !!legacyOptions[q.id]?.includes(x));
        if (q.kind === 'choice' && typeof v === 'string' && allowed(v)) ok[q.id] = v;
        if (q.kind === 'multi' && Array.isArray(v) && v.every((x) => typeof x === 'string' && allowed(x))) ok[q.id] = v as string[];
        if (q.kind === 'number' && typeof v === 'string' && /^\d{1,3}$/.test(v) && (q.min === undefined || +v >= q.min) && (q.max === undefined || +v <= q.max)) ok[q.id] = v;
      }
    } catch { /* ignore a bad link */ }
    const col = params.get('color');
    if (col && /^[A-Za-z0-9 &'.:;\-]{3,300}$/.test(col)) ok._notes = `Colors I picked in the color tool: ${col}`;
    setAnswers(ok);
  }, [params]);

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, [stage, qi, state]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); }, [stage, state]);
  // Each new question starts in view (after a long one, the page could be scrolled down to the footer).
  const flowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const top = (flowRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 70;
    if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top), behavior: 'instant' as ScrollBehavior });
  }, [qi]);
  useEffect(() => () => { if (advance.current) clearTimeout(advance.current); }, []);

  // Priority is asked only when the owner offers it (Settings → Priority service).
  const priority = usePriority();
  const queue: Q[] = useMemo(() => {
    const pq: Q[] = priority?.offered
      ? [{ id: '_priority', branch: 'common', kind: 'choice', label: 'Want priority scheduling?', summary: 'Scheduling', hint: `${priority.settings.note} It adds about ${priority.settings.pct}% to the estimate.`, options: priorityOptions(priority.settings.pct) }]
      : [];
    const common = [...COMMON.slice(0, 2), ...pq, ...COMMON.slice(2)];
    return [...types.flatMap((t) => branches[t].filter((q) => applies(q, answers)).map((q) => ({ ...q, branch: t }))), ...common];
  }, [types, priority, answers]);
  const cur = queue[Math.min(qi, queue.length - 1)];
  useEffect(() => {
    setNudge(false);
    const waiting = stage === 0 ? types.length > 0 : stage === 2 && !!cur && cur.kind !== 'choice' && answered(cur, answers[cur.id]);
    if (!waiting) return;
    const t = setTimeout(() => setNudge(true), 2500);
    return () => clearTimeout(t);
  }, [stage, qi, types, answers]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = 2 + queue.length + 1;
  const pos = stage === 0 ? 0 : stage === 1 ? 1 : stage === 2 ? 2 + qi : stage === 3 ? 2 + queue.length : total;
  const pct = Math.round((pos / total) * 100);

  function addPhotos(list: FileList | null) {
    if (!list) return;
    setPhotoError('');
    const next: Photo[] = [];
    for (const f of Array.from(list)) {
      if (!PHOTO_TYPES.includes(photoContentType(f))) { setPhotoError(`${f.name} isn't a photo we can use (JPEG, PNG, WebP or HEIC).`); continue; }
      if (f.size > MAX_MB * 1024 * 1024) { setPhotoError(`${f.name} is over ${MAX_MB} MB.`); continue; }
      next.push({ id: `${f.name}-${f.size}-${f.lastModified}`, file: f, url: URL.createObjectURL(f) });
    }
    setPhotos((c) => {
      const merged = [...c, ...next.filter((n) => !c.some((x) => x.id === n.id))];
      if (merged.length > MAX_PHOTOS) setPhotoError(`Up to ${MAX_PHOTOS} photos. The first ${MAX_PHOTOS} were kept.`);
      return merged.slice(0, MAX_PHOTOS);
    });
    if (next.length) { setLater(null); setLaterOpen(false); }
  }
  function removePhoto(id: string) {
    setPhotos((c) => { const p = c.find((x) => x.id === id); if (p) URL.revokeObjectURL(p.url); return c.filter((x) => x.id !== id); });
  }

  const go = (s: number, q = 0) => { setError(''); setStage(s); setQi(q); };
  function nextFromProject() { if (!types.length) return setError('Choose at least one type of project.'); go(1); }
  function nextFromPhotos() {
    const onlyCommercial = types.every((t) => t === 'commercial');
    if (!photos.length && !later && !testMode && !onlyCommercial) return setError('Add a photo or two, or choose “Remind me later”.');
    go(2, 0);
  }
  function nextQuestion() {
    if (locked()) return;
    setError('');
    if (!answered(cur, answers[cur.id]) && !cur.optional) return setError(cur.kind === 'multi' ? 'Choose at least one.' : cur.kind === 'number' ? 'Enter a number.' : 'Choose one to continue.');
    lock(250);
    if (qi + 1 < queue.length) setQi(qi + 1); else go(3);
  }
  function back() {
    if (locked()) return;
    lock(250);
    setError('');
    if (stage === 2 && qi > 0) return setQi(qi - 1);
    if (stage === 2) return go(1);
    if (stage === 3) return go(2, queue.length - 1);
    go(Math.max(0, stage - 1));
  }
  function setAnswer(id: string, v: string | string[]) { setAnswers((a) => ({ ...a, [id]: v })); }
  function pick(q: Q, o: string) {
    if (locked()) return;
    setNudge(false);
    if (q.kind === 'multi') {
      const arr = (Array.isArray(answers[q.id]) ? answers[q.id] : []) as string[];
      const excl = q.exclusive ?? [];
      // "Good" and similar can't be combined: picking one clears the rest, and the other way round.
      const next = arr.includes(o) ? arr.filter((x) => x !== o) : excl.includes(o) ? [o] : [...arr.filter((x) => !excl.includes(x)), o];
      return setAnswer(q.id, next);
    }
    setAnswer(q.id, o);
    setError('');
    if (advance.current) clearTimeout(advance.current);
    lock(650); // the next question appears where this finger is (at 320 ms): a double tap mustn't answer it too
    advance.current = setTimeout(() => { if (qi + 1 < queue.length) setQi(qi + 1); else go(3); }, 320); // a moment to see the choice land
  }

  function contactError(c: Contact) {
    if (!c.first.trim() || !c.last.trim()) return 'Please enter your first and last name.';
    if (c.phone.replace(/\D/g, '').length < 10) return 'Please enter a 10-digit phone number.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return 'Please enter a valid email address.';
    if (!c.address.trim() || !c.town) return 'Please enter the project address and town.';
    return '';
  }

  async function submit(c: Contact = contact) {
    const e = contactError(c);
    if (e) return setError(e);
    setError(''); setState('sending');
    if (!firebaseConfigured) { setTimeout(() => setState('done'), 1200); return; }
    const built = answers._built === 'Before 1978' ? 'before-1978' : answers._built === '1978 or later' ? '1978-or-later' : 'unsure';
    const projectAnswers = Object.fromEntries(Object.entries(answers).filter(([k]) => !k.startsWith('_') && queue.some((q) => q.id === k)));
    try {
      const r = await sendEstimate(
        {
          projectTypes: types, built, answers: projectAnswers, notes: String(answers._notes ?? ''),
          contact: { name: `${c.first.trim()} ${c.last.trim()}`, email: c.email, phone: c.phone, address: c.address, town: c.town, contactPref: c.contactPref as (typeof CONTACT_PREFS)[number], timeline: String(answers._timeline ?? 'Flexible'), heard: src ? '' : c.heard },
          smsConsent: c.smsOk, source: src, priority: !!priority?.offered && isPriorityAnswer(answers._priority), photosLater: photos.length ? null : later, test: testMode,
        },
        photos.map((p) => p.file),
        setProgress,
      );
      setResult(r); setState('done');
      try { localStorage.removeItem(DRAFT); } catch { /* ignore */ }
    } catch (err) {
      const msg = err instanceof Error ? err.message.replace(/^.*?:\s*/, '') : '';
      setError(msg && msg.length < 240 ? msg : 'Something went wrong sending your request. Please try again, or call us.');
      setState('editing');
    }
  }

  function restart() {
    setState('editing'); setResult(null); setTypes([]); setAnswers({}); setPhotos([]); setLater(null); setLaterOpen(false);
    setContact(testMode ? TEST_CONTACT : EMPTY_CONTACT); go(0);
  }

  const notes = (
    <ProjectNotes types={types} queue={queue} answers={answers} photos={photos.length} later={later}
      onEdit={(i) => { setNotesOpen(false); go(2, i); }} />
  );

  if (state === 'sending') return <RollerLoader label={progress || 'Working out your estimate'} />;
  if (state === 'done') {
    if (!result) return <p className={styles.notice}>Draft mode: nothing was actually sent. This screen shows what a customer would see.</p>;
    return (
      <div className={styles.flow}>
        <Progress pct={100} stage={4} />
        <EstimateResult name={contact.first} refNo={result.ref} id={result.id} estimate={result.estimate} test={!!result.test} contactPref={contact.contactPref}
          photoCount={photos.length} photoUrl={result.photoUrl ?? null} preview={result.preview ?? null}
          summary={{ types: types.map((t) => branchTitles[t]), lines: queue.filter((q) => answered(q, answers[q.id]) && q.id !== '_notes').map((q) => ({ label: q.summary, value: shown(answers[q.id]) })) }}
          onAgain={result.test ? restart : undefined}
          recs={recommendations(types, answers)} colorScene={colorScene(types, answers)} email={contact.email} />
      </div>
    );
  }

  return (
    <div className={styles.flow} ref={flowRef}>
      {isStaff && (
        <div className={styles.testSwitch} data-on={testMode || undefined}>
          <label><input type="checkbox" checked={testMode} onChange={(e) => toggleTest(e.target.checked)} /> <strong>Test mode</strong></label>
          <span>{testMode ? 'On: nothing goes to real leads and nobody is emailed or texted. Contact details are filled in for you.' : 'Off: this is a real estimate request.'}</span>
        </div>
      )}
      <Progress pct={pct} stage={stage} />

      <div className={styles.layout} data-notes={stage === 2 || stage === 3 || undefined}>
        <div className={styles.main}>
          {stage === 0 && (
            <section className={styles.panelIn} key="s0">
              <h1 ref={headingRef} tabIndex={-1} className={styles.h}>What would you like painted?</h1>
              <p className="muted">Pick one, or more if it’s a bigger project.</p>
              <div className={styles.typeGrid} role="group" aria-label="Project types">
                {projectTypes.map((p) => {
                  const on = types.includes(p.id);
                  return (
                    <button key={p.id} type="button" className={styles.typeCard} aria-pressed={on}
                      onClick={() => { setError(''); setTypes((c) => (c.includes(p.id) ? c.filter((x) => x !== p.id) : [...c, p.id])); }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.image} alt="" loading="eager" />
                      <span className={styles.typeText}><strong>{p.label}</strong><span>{p.hint}</span></span>
                      <span className={styles.tick} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
              <Nav error={error} onNext={nextFromProject} pulse={nudge} nextLabel={types.length ? `Continue with ${types.map((t) => branchTitles[t]).join(' + ')}` : 'Continue'} />
            </section>
          )}

          {stage === 1 && (
            <section className={styles.panelIn} key="s1">
              <h1 ref={headingRef} tabIndex={-1} className={styles.h}>Add a few photos</h1>
              <p className="muted">Photos give you a more accurate estimate. One wide shot of each wall or side of the house, plus close-ups of any damage.</p>
              <label className={styles.drop}>
                <input className="sr-only" type="file" accept="image/*,.heic,.heif" multiple onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
                <span className={styles.dropIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
                </span>
                <strong>Take or choose photos</strong>
                <span className="muted">{photos.length} of {MAX_PHOTOS} · up to {MAX_MB} MB each</span>
              </label>
              {photoError && <p className={styles.err} role="alert">{photoError}</p>}
              {photos.length > 0 && (
                <ul className={styles.thumbs}>
                  {photos.map((p) => (
                    <li key={p.id} className={styles.thumb}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={`Your photo ${p.file.name}`} />
                      <button type="button" onClick={() => removePhoto(p.id)} aria-label={`Remove ${p.file.name}`}>×</button>
                    </li>
                  ))}
                </ul>
              )}
              {!photos.length && (
                <div className={styles.later} data-open={laterOpen || undefined}>
                  {!laterOpen ? (
                    <button type="button" className={styles.laterBtn} onClick={() => { setLaterOpen(true); setLater({ channel: 'email', smsConsent: false }); }}>
                      <strong>No photos handy? Remind me later</strong>
                      <span>Get your estimate now and send photos when you can.</span>
                    </button>
                  ) : (
                    <div className="stack" style={{ '--gap': '10px' } as React.CSSProperties}>
                      <p><strong>No problem: we’ll email you a link.</strong></p>
                      <p className="muted" style={{ fontSize: '0.92rem' }}>We’ll send it to the email you give us at the end, with a reminder every few days until you add photos (a few at most, and you can stop them any time).</p>
                      <button type="button" className={styles.linkBtn} onClick={() => { setLaterOpen(false); setLater(null); }}>Never mind, I’ll add photos now</button>
                    </div>
                  )}
                </div>
              )}
              <p className="muted" style={{ fontSize: '0.86rem' }}>Your photos stay private. We only use them for your estimate and never publish them without asking you.</p>
              <Nav error={error} onBack={back} onNext={nextFromPhotos} nextLabel={photos.length ? 'Continue' : later ? 'Continue without photos' : testMode ? 'Continue (test: no photos)' : 'Continue'} />
            </section>
          )}

          {stage === 2 && cur && (
            <section className={styles.panelIn} key={`q-${cur.id}`}>
              <p className={styles.kicker}>{cur.branch === 'common' ? 'Almost done' : branchTitles[cur.branch]} · question {qi + 1} of {queue.length}</p>
              <h1 ref={headingRef} tabIndex={-1} className={styles.qh}>{cur.label}</h1>
              {cur.hint && <p className="muted">{cur.hint}{cur.kind === 'multi' ? ' Then tap Continue.' : ''}</p>}
              {!cur.hint && cur.kind === 'multi' && <p className="muted">Choose all that apply, then tap Continue.</p>}
              <QuestionCard q={cur} value={answers[cur.id]} onPick={(o) => pick(cur, o)} onSet={(v) => setAnswer(cur.id, v)} onEnter={nextQuestion} />
              <Nav error={error} onBack={back} pulse={nudge} onNext={cur.kind === 'choice' ? (answered(cur, answers[cur.id]) || cur.optional ? nextQuestion : undefined) : nextQuestion}
                nextLabel={answered(cur, answers[cur.id]) || !cur.optional ? 'Continue' : 'Skip'} />
            </section>
          )}

          {stage === 3 && (
            <section className={styles.panelIn} key="s3">
              <h1 ref={headingRef} tabIndex={-1} className={styles.h}>Where should we send your estimate?</h1>
              <p className="muted">We use these to send your estimate and follow up about your project. Your address stays private.</p>
              {testMode && (
                <div className={styles.testBar}>
                  Test mode: test contact details are filled in. <button type="button" className="btn" style={{ minHeight: 36, marginLeft: 8 }} onClick={() => { setContact(TEST_CONTACT); submit(TEST_CONTACT); }}>Skip to the estimate</button>
                </div>
              )}
              <form className="stack" style={{ '--gap': '14px' } as React.CSSProperties} onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
                <div className={styles.two}>
                  <TextField id="first" label="First name" autoComplete="given-name" value={contact.first} onChange={(v) => setContact({ ...contact, first: v })} />
                  <TextField id="last" label="Last name" autoComplete="family-name" value={contact.last} onChange={(v) => setContact({ ...contact, last: v })} />
                </div>
                <div className={styles.two}>
                  <TextField id="phone" label="Mobile phone" type="tel" autoComplete="tel" value={contact.phone} onChange={(v) => setContact({ ...contact, phone: v })} />
                  <TextField id="email" label="Email" type="email" autoComplete="email" value={contact.email} onChange={(v) => setContact({ ...contact, email: v })} />
                </div>
                <div className={styles.two}>
                  <TextField id="address" label="Project address" autoComplete="street-address" value={contact.address} onChange={(v) => setContact({ ...contact, address: v })} />
                  <div className="field">
                    <label htmlFor="town">Town</label>
                    <select id="town" value={contact.town} onChange={(e) => setContact({ ...contact, town: e.target.value })}>
                      <option value="">Choose…</option>
                      {towns.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
                      <option value="other">Another town</option>
                    </select>
                  </div>
                </div>
                {contact.town === 'other' && <p className={styles.notice}>We mainly work within about 40 minutes of Holland. Send it anyway and we’ll tell you honestly whether we can help.</p>}
                <details className={styles.more}>
                  <summary>Contact preferences (optional)</summary>
                  <div className="stack" style={{ '--gap': '12px', marginTop: 12 } as React.CSSProperties}>
                    <div className={styles.two}>
                      <div className="field">
                        <label htmlFor="pref">Best way to reach you</label>
                        <select id="pref" value={contact.contactPref} onChange={(e) => setContact({ ...contact, contactPref: e.target.value })}>
                          {CONTACT_PREFS.map((o) => <option key={o}>{o}</option>)}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="heard">How did you hear about us?</label>
                        <select id="heard" value={src ? 'code' : contact.heard} disabled={!!src} onChange={(e) => setContact({ ...contact, heard: e.target.value })}>
                          {src ? <option value="code">Scanned code {src}</option> : <option value="">Choose…</option>}
                          {['Google', 'Friend or neighbor', 'Yard sign', 'Paint can label', 'Saw the truck', 'Facebook or Nextdoor', 'Paint store', 'Realtor or property manager', 'Other'].map((o) => <option key={o}>{o}</option>)}
                        </select>
                      </div>
                    </div>
                    <label className={styles.check}>
                      <input type="checkbox" checked={contact.smsOk} onChange={(e) => setContact({ ...contact, smsOk: e.target.checked })} />
                      <span>Paragon Painting may text me about this estimate. Message and data rates may apply; reply STOP to opt out.</span>
                    </label>
                  </div>
                </details>
                <p className="muted" style={{ fontSize: '0.88rem' }}>By continuing, you agree we may use these details and photos to prepare your estimate. Your estimate is a preliminary range, not a final price.</p>
                <Nav error={error} onBack={back} submit nextLabel={testMode ? 'See the test estimate' : 'See my estimate'} />
              </form>
            </section>
          )}
        </div>

        {(stage === 2 || stage === 3) && (
          <aside className={styles.notesWrap} aria-label="Your project so far">
            <button type="button" className={styles.notesToggle} aria-expanded={notesOpen} onClick={() => setNotesOpen(!notesOpen)}>
              Your project · {queue.filter((q) => answered(q, answers[q.id])).length} answers <span aria-hidden="true">{notesOpen ? '▴' : '▾'}</span>
            </button>
            <div className={styles.notesBody} data-open={notesOpen || undefined}>{notes}</div>
          </aside>
        )}
      </div>
      {stage === 0 && <p className="muted" style={{ fontSize: '0.9rem', marginTop: 8 }}>Prefer to talk? <Link href="/contact">Call or email us</Link>.</p>}
    </div>
  );
}

/** Which photo to suggest for the color tool, when the answers mention a color change; otherwise null. */
function colorScene(types: ProjectType[], a: Answers): 'house' | 'room' | null {
  const v = (k: string) => (typeof a[k] === 'string' ? (a[k] as string) : '');
  const changing = (k: string, same: string[]) => !!v(k) && !same.includes(v(k));
  if (types.includes('exterior') && changing('ext_color', ['Same or similar colors'])) return 'house';
  if (types.includes('other') && changing('fence_color', ['Same color'])) return 'house';
  if (types.includes('interior') && changing('int_color', ['Same or similar color'])) return 'room';
  if (types.includes('cabinets') && !!v('cab_color')) return 'room';
  if (types.includes('trim') && changing('trim_color', ['Same color'])) return 'room';
  return null;
}

function Progress({ pct, stage }: { pct: number; stage: number }) {
  return (
    <div className={styles.prog}>
      <div className={styles.progTop}>
        <span className={styles.progStage}>{STAGES[stage]}</span>
        <span className={styles.progPct} aria-hidden="true">{pct}%</span>
      </div>
      <div className={styles.progTrack} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Estimate progress">
        <span className={styles.progFill} style={{ width: `${Math.max(pct, 3)}%` }} />
      </div>
      <ol className={styles.progSteps}>
        {STAGES.map((s, i) => <li key={s} data-state={i < stage ? 'done' : i === stage ? 'current' : 'todo'}>{s}</li>)}
      </ol>
    </div>
  );
}

function Nav({ error, onBack, onNext, nextLabel, submit, pulse }: { error: string; onBack?: () => void; onNext?: () => void; nextLabel: string; submit?: boolean; pulse?: boolean }) {
  return (
    <>
      {error && <p className={styles.err} role="alert">{error}</p>}
      <div className={styles.nav}>
        {onBack ? <button type="button" className="btn" onClick={onBack}>Back</button> : <span />}
        {submit ? <button type="submit" className="btn btn-primary">{nextLabel}</button>
          : onNext ? <button type="button" className={`btn btn-primary ${pulse ? styles.pulse : ''}`} onClick={onNext}>{nextLabel}</button> : <span />}
      </div>
    </>
  );
}

function QuestionCard({ q, value, onPick, onSet, onEnter }: { q: Q; value: string | string[] | undefined; onPick: (o: string) => void; onSet: (v: string) => void; onEnter: () => void }) {
  if (q.kind === 'number') {
    const n = Number(value ?? '') || 0;
    const min = q.min ?? 0, max = q.max ?? 99;
    const set = (x: number) => onSet(String(Math.min(max, Math.max(min, x))));
    return (
      <div className={styles.numberQ}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {q.image && <img src={q.image} alt="" className={styles.numberImg} />}
        <div className={styles.stepper}>
          <button type="button" onClick={() => set((value === undefined || value === '' ? min + 1 : n) - 1)} aria-label="One less">−</button>
          <input aria-label={q.label} inputMode="numeric" value={value ?? ''} placeholder="0"
            onChange={(e) => onSet(e.target.value.replace(/\D/g, '').slice(0, 3))} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } }} />
          <button type="button" onClick={() => set((value === undefined || value === '' ? min - 1 : n) + 1)} aria-label="One more">+</button>
        </div>
      </div>
    );
  }
  if (q.kind === 'text') {
    return <textarea className={styles.textQ} aria-label={q.label} value={(value as string) ?? ''} maxLength={1500} onChange={(e) => onSet(e.target.value)} />;
  }
  const multi = q.kind === 'multi';
  const arr = (Array.isArray(value) ? value : []) as string[];
  const withImages = !!q.images && Object.keys(q.images).length > 0;
  return (
    <div className={withImages ? styles.optGrid : styles.optList} role={multi ? 'group' : 'radiogroup'} aria-label={q.label}>
      {q.options.map((o, i) => {
        const on = multi ? arr.includes(o) : value === o;
        const img = q.images?.[o];
        const shownText = (q.kind === 'choice' && q.labels?.[o]) || o;
        const [main, sub] = [short(shownText), shownText.match(/\((.*)\)$/)?.[1] ?? shownText.split(' – ')[1] ?? ''];
        return (
          <button key={o} type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={on} className={styles.opt} data-on={on || undefined}
            data-img={withImages || undefined} style={{ animationDelay: `${i * 35}ms` }} onClick={() => onPick(o)}>
            {withImages && (img
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={img} alt="" />
              : <span className={styles.optNoImg} aria-hidden="true">{main.slice(0, 1)}</span>)}
            <span className={styles.optText}><strong>{main}</strong>{sub && <span>{sub}</span>}</span>
            <span className={styles.tick} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

function ProjectNotes({ types, queue, answers, photos, later, onEdit }: {
  types: ProjectType[]; queue: Q[]; answers: Answers; photos: number; later: { channel: string } | null; onEdit: (i: number) => void;
}) {
  return (
    <div className={styles.notes}>
      <p className={styles.notesHead}>Your project</p>
      <p className={styles.notesTitle}>{types.map((t) => branchTitles[t]).join(' + ')}{types.length === 1 && types[0] !== 'other' && types[0] !== 'commercial' ? ' painting' : ''}</p>
      <ul>
        <li className={styles.noteLine}><span className={styles.noteTick} aria-hidden="true">✓</span>Photos: {photos ? `${photos} added` : later ? 'later (email reminder)' : 'none yet'}</li>
        {queue.map((q, i) => answered(q, answers[q.id]) && q.id !== '_notes' && (
          <li key={q.id} className={styles.noteLine}>
            <button type="button" onClick={() => onEdit(i)} title="Change this answer">
              <span className={styles.noteTick} aria-hidden="true">✓</span>{q.summary}: <em>{shown(answers[q.id])}</em>
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.notesHint}>Tap a line to change it.</p>
    </div>
  );
}

function TextField({ id, label, type = 'text', autoComplete, value, onChange }: { id: string; label: string; type?: string; autoComplete?: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
