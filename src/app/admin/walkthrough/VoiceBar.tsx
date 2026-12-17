'use client';

// Talk through the whole job, then it's organized. Speech becomes text on the tablet (an editable box,
// also usable with the keyboard's microphone); "Done talking" sends it all to Gemini (walkthroughParse,
// in parts if long), and shared/walkthroughVoice turns the answers into proposals grouped by room that
// wait in "To confirm". Rooms change only when the owner applies them.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { httpsCallable } from 'firebase/functions';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { useSpeech } from '@/lib/useSpeech';
import { findRooms, missingInfo, newSurface, roomStatus, SHEENS, SIZES, SURFACES, type Room, type SurfaceId } from '../../../../shared/walkthrough';
import { prompts, splitByRoom, type LivePart } from '../../../../shared/liveRooms';
import { answerQuestion, applyProposal, groupProposals, sanitizeOps, splitSpeech, toProposals, type Edit, type Proposal, type VoiceOp } from '../../../../shared/walkthroughVoice';
import styles from './walkthrough.module.css';

type Props = {
  id: string;
  rooms: Room[];
  transcript: string;
  pending: Proposal[];
  /** Change rooms, transcript and pending together (saved automatically). */
  update: (fn: (s: { rooms: Room[]; transcript: string; pending: Proposal[] }) => { rooms: Room[]; transcript: string; pending: Proposal[] }) => void;
};

const DRAFT_KEY = (id: string) => `paragon.walkthroughDraft.${id}`;

/** The rooms as they'd be if everything waiting were accepted: what new speech is understood against. */
export function previewRooms(rooms: Room[], pending: Proposal[]) {
  return pending.filter((p) => p.kind !== 'question').reduce((rs, p) => applyProposal(rs, p).rooms, rooms);
}

export function VoiceBar({ id, rooms, transcript, pending, update }: Props) {
  const [draft, setDraft] = useState('');
  const [phase, setPhase] = useState<'idle' | 'recording' | 'organizing'>('idle');
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const lastRoom = useRef('');
  const [focus, setFocus] = useState('');
  const draftRef = useRef('');
  draftRef.current = draft;
  const latest = useRef({ rooms, pending, transcript });
  latest.current = { rooms, pending, transcript };

  // What was said but not organized yet survives a reload on this device.
  useEffect(() => { try { const d = localStorage.getItem(DRAFT_KEY(id)); if (d) setDraft(d); } catch { /* private mode */ } }, [id]);
  useEffect(() => { try { if (draft) localStorage.setItem(DRAFT_KEY(id), draft); else localStorage.removeItem(DRAFT_KEY(id)); } catch { /* private mode */ } }, [id, draft]);

  const speech = useSpeech(useCallback((part: string) => {
    setDraft((d) => (d ? `${d}${/[.!?]$/.test(d) ? ' ' : '. '}${part}` : part.charAt(0).toUpperCase() + part.slice(1)));
  }, []));

  /** Sends what was said to the AI one room at a time (the app finds the rooms in the words itself), and
   *  adds what it found to "To confirm". A room that was named always appears, even if the AI missed it. */
  const organize = useCallback(async (text: string) => {
    const start = previewRooms(latest.current.rooms, latest.current.pending);
    const parts = splitByRoom(text, start).flatMap((r) => splitSpeech(r.text).map((t) => ({ t, name: r.name, extra: r.extra })));
    if (!parts.length) return;
    setPhase('organizing'); setError(''); setNote('');
    const call = httpsCallable<unknown, { ops: VoiceOp[] }>(firebase().functions, 'walkthroughParse');
    let found: Proposal[] = [];
    let recent = latest.current.transcript.slice(-1500);
    try {
      for (const [i, { t, name, extra }] of parts.entries()) {
        setProgress(`Organizing ${name || 'what you said'}${parts.length > 1 ? ` (${i + 1} of ${parts.length})` : ''}…`);
        const view = previewRooms(latest.current.rooms, [...latest.current.pending, ...found]);
        const res = await call({ id, text: t, recent, lastRoom: lastRoom.current, hint: name ? `${name}${extra ? ' (an extra, not a room)' : ''}` : '', rooms: view.map(({ id: rid, name, aliases, floor, size, prep, surfaces, extra }) => ({ id: rid, name, aliases, floor, size, prep, surfaces, extra: !!extra })) });
        const props = toProposals(view, res.data.ops);
        found = [...found, ...props];
        if (name && !findRooms(previewRooms(latest.current.rooms, [...latest.current.pending, ...found]), name).length) {
          found = [...found, ...toProposals(previewRooms(latest.current.rooms, [...latest.current.pending, ...found]), sanitizeOps([{ action: 'add_room', newName: name, extra, heard: t.slice(0, 120) }]))];
        }
        recent = `${recent} ${t}`.slice(-1500);
        const last = [...props].reverse().find((p) => p.rooms.length);
        if (last) { lastRoom.current = last.rooms[last.rooms.length - 1].roomId; setFocus(lastRoom.current); }
      }
      update((s) => ({ ...s, transcript: `${s.transcript}${s.transcript ? '\n\n' : ''}${text}`.slice(-60000), pending: groupProposals([...s.pending, ...found]).slice(-100) }));
      setDraft('');
      setNote(found.length ? '' : 'Nothing to add from that. Try naming the room and what to paint, e.g. “Kitchen walls white, satin.”');
    } catch (e) {
      // Nothing is lost: the words stay in the box. Anything already understood is kept too.
      if (found.length) update((s) => ({ ...s, pending: groupProposals([...s.pending, ...found]).slice(-100) }));
      setError(friendlyAuthError(e));
    } finally { setPhase('idle'); setProgress(''); }
  }, [id, update]);

  const startTalking = () => { setError(''); setPhase('recording'); speech.start(); };
  const doneTalking = async () => {
    await speech.stop();
    setPhase('idle');
    const text = draftRef.current.trim();
    if (text) await organize(text);
  };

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
    if (!o.roomId && !o.addNew && !o.addExtra) { // the AI's own question: the answer goes back to it as words
      update((s) => ({ ...s, pending: s.pending.filter((x) => x.id !== p.id) }));
      void organize(`${p.question!.text} ${o.label}.`);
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
      {phase !== 'recording' ? (
        <div className={styles.voiceTop}>
          {speech.state !== 'unsupported' && (
            <button type="button" className={styles.mic} onClick={startTalking} disabled={phase === 'organizing'}>
              <MicIcon />
              <span>{draft ? 'Keep talking' : 'Tap and talk through the job'}</span>
            </button>
          )}
          <p className={styles.liveText} style={{ flex: '1 1 260px' }}>
            {phase === 'organizing' ? progress : speech.state === 'unsupported'
              ? 'Voice isn’t available in this browser: tap the box below and use the microphone on your keyboard.'
              : 'Walk through the whole house and say everything. When you’re done, it’s sorted into rooms for you to check.'}
          </p>
        </div>
      ) : (
        <div className={styles.voiceTop}>
          <button type="button" className={styles.mic} data-on="true" onClick={() => void doneTalking()}>
            <MicIcon />
            <span>Done talking · organize it</span>
          </button>
          <div className={styles.live} aria-live="polite">
            {speech.state === 'interrupted'
              ? <button type="button" className="btn btn-primary" onClick={speech.start}>The phone stopped listening. Tap to keep talking</button>
              : <span className={styles.rec}><span aria-hidden="true" /> Listening</span>}
            <p className={styles.liveText}>{speech.interim || 'Say each room and what to do: colors, finishes, prep, anything the customer asked for.'}</p>
          </div>
        </div>
      )}

      <div className={styles.draftBox}>
        <label htmlFor="wt-draft" className={styles.label}>What you said {draft && phase !== 'recording' ? '(fix anything it heard wrong)' : ''}</label>
        <textarea id="wt-draft" value={draft} onChange={(e) => setDraft(e.target.value)} readOnly={phase !== 'idle'} rows={draft ? 6 : 3} maxLength={30000}
          placeholder="Your words appear here as you talk. You can also tap here and use the microphone on your keyboard, or type." />
        {phase === 'idle' && draft.trim() && (
          <div className={styles.row}>
            <button type="button" className="btn btn-primary" onClick={() => void organize(draft.trim())}>Organize it into rooms</button>
            <button type="button" className={styles.chip} onClick={() => setDraft('')}>Clear</button>
          </div>
        )}
      </div>

      {phase === 'recording' && (
        <TalkPanel words={`${draft} ${speech.interim}`.trim()} rooms={previewRooms(rooms, pending)} interrupted={speech.state === 'interrupted'}
          onKeepTalking={speech.start} onDone={() => void doneTalking()} />
      )}
      {phase !== 'recording' && rooms.length === 0 && pending.length === 0 && <Guide rooms={[]} focus={focus} />}

      {(speech.error || error) && <p className={styles.error} role="alert">{speech.error || error} {error && draft && 'Your words are still in the box: tap “Organize it into rooms” to try again.'}</p>}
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

      {phase === 'idle' && <StillToAnswer rooms={rooms} hasCards={ready.length > 0}
        onSet={(roomId, fn) => update((st) => ({ ...st, rooms: st.rooms.map((r) => (r.id === roomId ? fn(r) : r)) }))} />}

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
          <p className={styles.guideMore}>Tap the mic and say these to fill them in, or tap the room below. {ready} of {rooms.length} room{rooms.length === 1 ? '' : 's'} ready{untouched.length ? ` · not started: ${untouched.slice(0, 4).map((r) => r.name).join(', ')}` : ''}.</p>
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

/** The pop-up while talking: your words, the rooms as they're named, and what to say next for the room
 *  you're on (ticked off as you mention it). */
function TalkPanel({ words, rooms, interrupted, onKeepTalking, onDone }: { words: string; rooms: Room[]; interrupted: boolean; onKeepTalking: () => void; onDone: () => void }) {
  const parts = splitByRoom(words, rooms).filter((p) => p.name);
  const now: LivePart | undefined = parts[parts.length - 1];
  const tail = words.length > 420 ? `…${words.slice(-420)}` : words;
  const todo = now ? prompts(now) : [];
  // Drawn on the page body: inside the frosted card it would be clipped to the card (and under the tab bar).
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className={`${styles.talkScrim} ${styles.page}`} style={{ borderRadius: 0, minHeight: 0, background: 'rgba(40, 32, 18, 0.35)' }}>
      <div className={styles.talkPanel} role="dialog" aria-modal="true" aria-label="Talking">
        <div className={styles.talkHead}>
          {interrupted
            ? <button type="button" className={styles.keep} onClick={onKeepTalking}>The phone stopped listening. Tap to keep talking</button>
            : <span className={styles.rec}><span aria-hidden="true" /> Listening</span>}
          <button type="button" className={styles.done} onClick={onDone}>Done talking</button>
        </div>
        <div className={styles.talkRooms} aria-label="Rooms so far">
          {parts.length === 0 ? <span className="muted">Rooms appear here as you name them.</span> : parts.map((p) => {
            const keys = (Object.keys(p.covered) as (keyof LivePart['covered'])[]).filter((k) => !(p.extra && k === 'size'));
            const n = keys.filter((k) => p.covered[k]).length;
            return <span key={p.name} className={styles.talkRoom} data-now={p === now}>{p.name}{p.extra ? ' (extra)' : ''} <small>{n}/{keys.length}</small></span>;
          })}
        </div>
        <div className={styles.talkNow}>
          {!now ? (
            <><strong>Start with a room.</strong><p>“Living room. Walls light gray, eggshell. Ceiling white, flat. Some sanding by the windows.” Then “Now the kitchen…”</p></>
          ) : todo.length ? (
            <><strong>{now.name}: you haven’t said</strong><ul>{todo.map((t) => <li key={t}>{t}</li>)}</ul><p className={styles.guideMore}>Or skip it: you can answer later. Name the next room when you’re ready.</p></>
          ) : (
            <><strong>{now.name}: covered.</strong><p>Name the next room, or add notes for the crew or what the customer asked for.</p></>
          )}
        </div>
        <p className={styles.talkWords} aria-live="polite">{tail || 'Start talking…'}</p>
      </div>
    </div>,
    document.body,
  );
}

const TRIM: SurfaceId[] = ['baseboards', 'doorTrim', 'windows'];
const surfaceOf = (label: string) => SURFACES.find((s) => s.label === label)?.id;

/** After organizing: every room's missing details as quick questions, answered with a tap or a few words. */
function StillToAnswer({ rooms, hasCards, onSet }: { rooms: Room[]; hasCards: boolean; onSet: (roomId: string, fn: (r: Room) => Room) => void }) {
  const open = rooms.map((r) => ({ r, items: missingInfo(r) })).filter((x) => x.items.length && !x.r.completed);
  const total = open.reduce((n, x) => n + x.items.length, 0);
  if (!open.length) return null;
  const setSurface = (r: Room, id: SurfaceId, patch: Partial<NonNullable<Room['surfaces'][SurfaceId]>>) =>
    onSet(r.id, (x) => ({ ...x, surfaces: { ...x.surfaces, [id]: { ...(x.surfaces[id] ?? newSurface()), ...patch } } }));
  return (
    <div className={styles.still} aria-label="Still to answer">
      <h2>Still to answer ({total})</h2>
      {hasCards && <p className="muted" style={{ margin: '0 0 6px' }}>Apply the cards above first: some of these may already be in them.</p>}
      {open.map(({ r, items }, i) => (
        <details key={r.id} className={styles.stillRoom} open={i < 3}>
          <summary><strong>{r.name}</strong> <span className="muted">{items.length} to answer</span></summary>
          {items.map((item) => {
            if (item === 'Which surfaces are painted') return (
              <div key={item} className={styles.stillItem}><span>What’s being painted?</span>
                <div className={styles.row}>
                  {(['walls', 'ceiling', 'doors'] as SurfaceId[]).map((id) => <button key={id} type="button" className={styles.chip} onClick={() => setSurface(r, id, { include: true })}>{SURFACES.find((s) => s.id === id)!.label}</button>)}
                  <button type="button" className={styles.chip} onClick={() => onSet(r.id, (x) => ({ ...x, surfaces: { ...x.surfaces, ...Object.fromEntries(TRIM.map((id) => [id, { ...(x.surfaces[id] ?? newSurface()), include: true }])) } }))}>Trim</button>
                </div>
              </div>
            );
            if (item === 'Room size') return (
              <div key={item} className={styles.stillItem}><span>How big is it?</span>
                <div className={styles.row}>{SIZES.map((sz) => <button key={sz} type="button" className={styles.chip} onClick={() => onSet(r.id, (x) => ({ ...x, size: sz }))}>{sz}</button>)}</div>
              </div>
            );
            const m = item.match(/^(.*) (color|finish)$/);
            const id = m ? surfaceOf(m[1]) : undefined;
            if (m && id && m[2] === 'finish') return (
              <div key={item} className={styles.stillItem}><span>{m[1]} finish?</span>
                <div className={styles.row}>{SHEENS.map((sh) => <button key={sh} type="button" className={styles.chip} onClick={() => setSurface(r, id, { sheen: sh })}>{sh}</button>)}</div>
              </div>
            );
            if (m && id) return (
              <form key={item} className={styles.stillItem} onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('c') ?? '').trim(); if (v) setSurface(r, id, { color: v.slice(0, 80) }); }}>
                <span>{m[1]} color?</span>
                <div className={styles.row} style={{ flexWrap: 'nowrap' }}><input name="c" aria-label={`${r.name} ${m[1]} color`} placeholder="e.g. SW Agreeable Gray" maxLength={80} style={{ flex: 1, minWidth: 0, minHeight: 44 }} /><button className={styles.chip}>Save</button></div>
              </form>
            );
            return <div key={item} className={styles.stillItem}><span>{item}</span></div>;
          })}
        </details>
      ))}
    </div>
  );
}
