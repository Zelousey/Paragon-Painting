'use client';

// Talk through the job. Speech becomes text on the tablet; every few seconds the new words go to
// Gemini (walkthroughParse), which sends back requests; shared/walkthroughVoice turns them into
// proposals that wait in "To confirm". Rooms change only when the owner taps ✓.
import { useCallback, useEffect, useRef, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { useSpeech } from '@/lib/useSpeech';
import { missingInfo, roomStatus, type Room } from '../../../../shared/walkthrough';
import { answerQuestion, applyProposal, groupProposals, toProposals, type Edit, type Proposal, type VoiceOp } from '../../../../shared/walkthroughVoice';
import styles from './walkthrough.module.css';

type Props = {
  id: string;
  rooms: Room[];
  transcript: string;
  pending: Proposal[];
  /** Change rooms, transcript and pending together (saved automatically). */
  update: (fn: (s: { rooms: Room[]; transcript: string; pending: Proposal[] }) => { rooms: Room[]; transcript: string; pending: Proposal[] }) => void;
};

const PAUSE_MS = 2500; // send what was said after this long without new words
const MAX_CHUNK = 700;

/** The rooms as they'd be if everything waiting were accepted: what new speech is understood against. */
export function previewRooms(rooms: Room[], pending: Proposal[]) {
  return pending.filter((p) => p.kind !== 'question').reduce((rs, p) => applyProposal(rs, p).rooms, rooms);
}

export function VoiceBar({ id, rooms, transcript, pending, update }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [failed, setFailed] = useState('');
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState('');
  const buffer = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);
  const lastRoom = useRef('');
  const [focus, setFocus] = useState('');
  const [started, setStarted] = useState(false);
  const latest = useRef({ rooms, pending, transcript });
  latest.current = { rooms, pending, transcript };

  const send = useCallback(async (text: string) => {
    const t = text.trim();
    if (!t) return;
    if (inFlight.current) { buffer.current = `${buffer.current} ${t}`.trim(); return; } // sent after the current one
    inFlight.current = true; setBusy(true); setError(''); setFailed('');
    const before = latest.current.transcript;
    update((s) => ({ ...s, transcript: `${s.transcript}${s.transcript ? '\n' : ''}${t}`.slice(-60000) }));
    try {
      const view = previewRooms(latest.current.rooms, latest.current.pending);
      const call = httpsCallable<unknown, { ops: VoiceOp[] }>(firebase().functions, 'walkthroughParse');
      const res = await call({ id, text: t, recent: before.slice(-1500), lastRoom: lastRoom.current, rooms: view.map(({ id: rid, name, aliases, floor, size, prep, surfaces }) => ({ id: rid, name, aliases, floor, size, prep, surfaces })) });
      const props = toProposals(previewRooms(latest.current.rooms, latest.current.pending), res.data.ops);
      const last = [...props].reverse().find((p) => p.rooms.length);
      if (last) { lastRoom.current = last.rooms[last.rooms.length - 1].roomId; setFocus(lastRoom.current); }
      setNote(props.length ? '' : `Nothing to change from “${t.length > 60 ? `${t.slice(0, 60)}…` : t}”.`);
      update((s) => ({ ...s, pending: groupProposals([...s.pending, ...props]).slice(-100) }));
    } catch (e) {
      setFailed(t);
      setError(friendlyAuthError(e));
    } finally {
      inFlight.current = false; setBusy(false);
      if (buffer.current && !timer.current) { const next = buffer.current; buffer.current = ''; void send(next); }
    }
  }, [id, update]);

  const flush = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const text = buffer.current; buffer.current = '';
    void send(text);
  }, [send]);

  const speech = useSpeech(useCallback((phrase: string) => {
    buffer.current = `${buffer.current} ${phrase}`.trim();
    if (timer.current) clearTimeout(timer.current);
    if (buffer.current.length > MAX_CHUNK) flush();
    else timer.current = setTimeout(() => { timer.current = null; flush(); }, PAUSE_MS);
  }, [flush]));

  // Pausing sends whatever was said so far.
  useEffect(() => { if (speech.state === 'paused' && buffer.current) flush(); }, [speech.state, flush]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const accept = (p: Proposal) => {
    const missed = applyProposal(latest.current.rooms, p).missed;
    setNote(missed.length ? `Not applied for ${missed.join(', ')} (removed or renamed since).` : '');
    update((s) => ({ ...s, rooms: applyProposal(s.rooms, p).rooms, pending: s.pending.filter((x) => x.id !== p.id) }));
  };
  const reject = (p: Proposal) => update((s) => ({ ...s, pending: s.pending.filter((x) => x.id !== p.id) }));
  const applyAll = (rooms: Room[], pending: Proposal[]) => {
    let rs = rooms; const missed: string[] = [];
    for (const p of pending) if (p.kind !== 'question') { const r = applyProposal(rs, p); rs = r.rooms; missed.push(...r.missed); }
    return { rs, missed };
  };
  const acceptAll = () => {
    const { missed } = applyAll(latest.current.rooms, latest.current.pending);
    setNote(missed.length ? `Not applied for ${[...new Set(missed)].join(', ')}.` : '');
    update((s) => ({ ...s, rooms: applyAll(s.rooms, s.pending).rs, pending: s.pending.filter((p) => p.kind === 'question') }));
  };
  const answer = (p: Proposal, o: NonNullable<Proposal['question']>['options'][number]) => {
    if (!o.roomId && !o.addNew) { // the AI's own question: the answer goes back to it as words
      update((s) => ({ ...s, pending: s.pending.filter((x) => x.id !== p.id) }));
      void send(`${p.question!.text} ${o.label}.`);
      return;
    }
    update((s) => {
      const next = answerQuestion(previewRooms(s.rooms, s.pending.filter((x) => x.id !== p.id)), p.question!, o);
      const i = s.pending.findIndex((x) => x.id === p.id);
      const list = [...s.pending]; list.splice(i, 1, ...next);
      return { ...s, pending: groupProposals(list) };
    });
  };
  const later = (p: Proposal) => update((s) => ({ ...s, pending: [...s.pending.filter((x) => x.id !== p.id), { ...p, question: { ...p.question!, later: true } }] }));

  const ready = pending.filter((p) => p.kind !== 'question');
  const questions = pending.filter((p) => p.kind === 'question' && !p.question?.later);
  const saved = pending.filter((p) => p.kind === 'question' && p.question?.later);
  const listening = speech.state === 'listening';

  return (
    <section className={`${styles.glass} ${styles.voice}`} aria-label="Voice walk-through">
      <div className={styles.voiceTop}>
        {speech.state !== 'unsupported' && (
          <button type="button" className={styles.mic} data-on={listening} onClick={listening ? speech.pause : () => { setStarted(true); speech.start(); }} aria-pressed={listening}>
            <MicIcon />
            <span>{listening ? 'Listening… tap to pause' : speech.state === 'paused' ? 'Paused · tap to talk' : 'Tap to talk'}</span>
          </button>
        )}
        <div className={styles.live} aria-live="polite">
          {listening && <span className={styles.rec}><span aria-hidden="true" /> Recording</span>}
          {busy && <span className={styles.thinking}>Understanding…</span>}
          <p className={styles.liveText}>{speech.interim || (listening ? 'Talk like you would to the crew: “Living room walls light gray, eggshell. Ceiling white.”' : speech.state === 'unsupported' ? 'Voice isn’t available in this browser. Type below, or use the microphone on your keyboard.' : 'Walk through the house and describe the work. Changes wait below for your OK.')}</p>
        </div>
      </div>
      {(started || rooms.length === 0) && <Guide rooms={previewRooms(rooms, pending)} focus={focus} />}
      <form className={styles.typeRow} onSubmit={(e) => { e.preventDefault(); void send(typed); setTyped(''); }}>
        <input aria-label="Type instead" placeholder="Or type it here…" value={typed} maxLength={2000} onChange={(e) => setTyped(e.target.value)} />
        <button className={styles.chip} disabled={!typed.trim() || busy}>Send</button>
      </form>
      {(speech.error || error) && (
        <p className={styles.error} role="alert">
          {speech.error || error} {failed && <button type="button" className={styles.chip} onClick={() => void send(failed)}>Try again</button>}
        </p>
      )}
      {note && <p className="muted" role="status" style={{ margin: '8px 0 0' }}>{note}</p>}

      {(ready.length > 0 || questions.length > 0 || saved.length > 0) && (
        <div className={styles.tray}>
          <div className={styles.trayHead}>
            <h2>To confirm {ready.length ? `(${ready.length})` : ''}</h2>
            {ready.length > 1 && <button type="button" className="btn btn-primary" onClick={acceptAll}>Apply all {ready.length}</button>}
          </div>
          {questions.map((p) => (
            <div key={p.id} className={`${styles.prop} ${styles.question}`}>
              <strong>{p.question!.text}</strong>
              {p.heard && <q className={styles.heard}>{p.heard}</q>}
              <div className={styles.row} style={{ marginTop: 8 }}>
                {p.question!.options.map((o) => <button key={o.label} type="button" className={styles.chip} onClick={() => answer(p, o)}>{o.label}</button>)}
                <button type="button" className={styles.chip} onClick={() => later(p)}>Ask me later</button>
                <button type="button" className={styles.chip} onClick={() => reject(p)}>Ignore</button>
              </div>
            </div>
          ))}
          {ready.map((p) => (
            <div key={p.id} className={styles.prop} data-kind={p.kind} data-replaces={p.replaces}>
              <div className={styles.propHead}>
                <strong>{p.title}</strong>
                <div className={styles.row}>
                  <button type="button" className={styles.ok} onClick={() => accept(p)} aria-label={`Apply: ${p.title}`}>✓</button>
                  <button type="button" className={styles.no} onClick={() => reject(p)} aria-label={`Don’t apply: ${p.title}`}>✕</button>
                </div>
              </div>
              <ul>
                {p.rooms.flatMap((r) => r.remove ? [<li key={r.roomId}>Remove {r.roomName} and everything in it</li>]
                  : r.edits.filter((e) => !(e.kind === 'set' && e.path.endsWith('.include') && e.to === true && r.edits.some((x) => x !== e && x.kind === 'set' && x.path.startsWith(e.path.replace('.include', '.'))))).map((e, i) => <li key={`${r.roomId}${i}`}>{p.rooms.length > 1 ? <b>{r.roomName}: </b> : null}<EditLine e={e} /></li>))}
                {p.rooms.length === 1 && p.rooms[0].newRoom && p.rooms[0].edits.length === 0 && <li>New room (details to come)</li>}
                {p.skipped.map((s) => <li key={s} className="muted">{s}</li>)}
              </ul>
              {p.heard && <q className={styles.heard}>{p.heard}</q>}
            </div>
          ))}
          {saved.length > 0 && (
            <details className={styles.later}>
              <summary>Saved for later ({saved.length})</summary>
              {saved.map((p) => (
                <div key={p.id} className={`${styles.prop} ${styles.question}`}>
                  <strong>{p.question!.text}</strong>
                  <div className={styles.row} style={{ marginTop: 8 }}>
                    {p.question!.options.map((o) => <button key={o.label} type="button" className={styles.chip} onClick={() => answer(p, o)}>{o.label}</button>)}
                    <button type="button" className={styles.chip} onClick={() => reject(p)}>Ignore</button>
                  </div>
                </div>
              ))}
            </details>
          )}
        </div>
      )}

      {transcript && (
        <details className={styles.transcript}>
          <summary>What you said</summary>
          <p>{transcript.split('\n').slice(-40).map((l, i) => <span key={i}>{l}<br /></span>)}</p>
        </details>
      )}
    </section>
  );
}

function EditLine({ e }: { e: Edit }) {
  if (e.kind !== 'set') return <>{e.label}</>;
  const to = e.to === true ? 'yes' : e.to === false ? 'no' : String(e.to);
  if (e.path.endsWith('.include')) return <>{e.label}: <b>{to}</b></>;
  return e.from ? <>{e.label}: <s>{e.from}</s> → <b>{to}</b> <span className={styles.changed}>changes it</span></> : <>{e.label}: <b>{to}</b></>;
}

function MicIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v4" />
    </svg>
  );
}

/** Turns what's still unknown into short questions to answer out loud. */
function ask(item: string): string {
  if (item === 'Which surfaces are painted') return 'What’s being painted: walls, ceiling, trim, doors?';
  if (item === 'Room size') return 'How big is it: small, medium, large, or the measurements?';
  const m = item.match(/^(.*) (color|finish)$/);
  if (m) return m[2] === 'color' ? `What color for the ${m[1].toLowerCase()}?` : `What finish for the ${m[1].toLowerCase()}: flat, eggshell, satin or semi-gloss?`;
  return `${item}?`;
}

/** "What to cover": where to start, what's still missing in the room being talked about, and what's left. */
function Guide({ rooms, focus }: { rooms: Room[]; focus: string }) {
  const current = rooms.find((r) => r.id === focus) ?? rooms.find((r) => missingInfo(r).length > 0);
  const missing = current ? missingInfo(current) : [];
  const ready = rooms.filter((r) => ['ready', 'completed'].includes(roomStatus(r))).length;
  const untouched = rooms.filter((r) => roomStatus(r) === 'not_started');
  return (
    <div className={styles.guide} aria-label="What to cover">
      {rooms.length === 0 ? (
        <>
          <strong>Start with the first room.</strong>
          <p>Say its name and floor, then go surface by surface. For example: “Living room, first floor, it’s a big room. Walls light gray, eggshell. Ceiling white, flat. Trim semi-gloss white. Some sanding around the windows.”</p>
        </>
      ) : current && missing.length ? (
        <>
          <strong>{current.name}: still to cover</strong>
          <ul>{missing.slice(0, 4).map((m) => <li key={m}>{ask(m)}</li>)}</ul>
          <p className={styles.guideMore}>When it’s done, name the next room. {ready} of {rooms.length} room{rooms.length === 1 ? '' : 's'} ready{untouched.length ? ` · not started: ${untouched.slice(0, 4).map((r) => r.name).join(', ')}` : ''}.</p>
        </>
      ) : (
        <>
          <strong>All {rooms.length} room{rooms.length === 1 ? '' : 's'} have what they need.</strong>
          <p>Name another room, or add anything else: prep, customer requests, notes for the crew.</p>
        </>
      )}
      <details className={styles.guideList}>
        <summary>What to cover in every room</summary>
        <ul>
          <li>Name and floor (and any nickname you use for it)</li>
          <li>Size, or measurements, and ceiling height if it’s not 8 ft</li>
          <li>Each surface: walls, ceiling, trim, doors, closets, with color and finish</li>
          <li>Prep: sanding, patching, repairs, priming, wallpaper</li>
          <li>Anything the customer asked for, and notes for the crew</li>
        </ul>
      </details>
    </div>
  );
}
