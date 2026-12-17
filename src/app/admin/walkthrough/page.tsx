'use client';

// One walk-through: the room map. Open with ?id=…, or start one from a lead (?lead=…) or a job
// (?job=…); an existing walk-through for that lead or job is reused, never duplicated.
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { addDoc, collection, doc, getDoc, getDocs, limit, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { StaffGate, AdminShell, type StaffUser } from '../StaffGate';
import { mergePricing, type PricingConfig } from '../../../../shared/pricing';
import { estimateWalkthrough, findRooms, MAX_ROOMS, newRoom, nameTaken, roomStatus, SURFACES, STATUS_LABEL, unpriced, type Room, type Walkthrough } from '../../../../shared/walkthrough';
import { RoomPanel } from './RoomPanel';
import { VoiceBar } from './VoiceBar';
import type { Proposal } from '../../../../shared/walkthroughVoice';
import { findWalkthroughForJob, newWalkthroughDoc as newDoc } from '@/lib/walkthroughs';
import styles from './walkthrough.module.css';

export default function WalkthroughPage() {
  return <StaffGate>{(staff) => <AdminShell active="/admin/walkthroughs" staff={staff}><Suspense fallback={<RollerLoader />}><Open staff={staff} /></Suspense></AdminShell>}</StaffGate>;
}

const COMMON = ['Living Room', 'Kitchen', 'Dining Room', 'Family Room', 'Main Bedroom', 'Bedroom 2', 'Bedroom 3', 'Bathroom', 'Hallway', 'Stairway', 'Office', 'Laundry'];

/** Finds or creates the walk-through, then shows the map. */
function Open({ staff }: { staff: StaffUser }) {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get('id');
  const lead = params.get('lead');
  const job = params.get('job');
  const office = isOfficeRole(staff.role);
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (id || started.current) return;
    started.current = true;
    (async () => {
      try {
        const { db } = firebase();
        const field = lead ? 'leadId' : job ? 'jobId' : null;
        if (!field) return setError('Open a walk-through from the list, a lead or a job.');
        const found = await getDocs(query(collection(db, 'walkthroughs'), where(field, '==', lead ?? job), limit(1)));
        if (!found.empty) return router.replace(`/admin/walkthrough?id=${found.docs[0].id}`);
        if (job) { // started from the request before the job existed: link it to the job
          const j = (await getDoc(doc(db, 'jobs', job))).data();
          const f = j ? await findWalkthroughForJob({ id: job, leadId: j.leadId ?? null }) : null;
          if (f) {
            if (!f.linked && office) await updateDoc(doc(db, 'walkthroughs', f.id), { jobId: job, updatedAt: serverTimestamp(), updatedBy: staff.uid });
            return router.replace(`/admin/walkthrough?id=${f.id}`);
          }
        }
        if (!office) return setError('There’s no walk-through for this job yet.');
        let base: Partial<Walkthrough> = {};
        if (lead) {
          const r = (await getDoc(doc(db, 'estimateRequests', lead))).data();
          if (!r) return setError('Request not found.');
          const p = r.propertyId ? (await getDoc(doc(db, 'properties', r.propertyId))).data() : undefined;
          base = { customerName: r.customerName ?? '', address: p?.address ?? '', townSlug: r.townSlug ?? '', leadId: lead, customerId: r.customerId ?? null, propertyId: r.propertyId ?? null };
        } else {
          const j = (await getDoc(doc(db, 'jobs', job!))).data();
          if (!j) return setError('Job not found.');
          base = { customerName: j.customerName ?? '', address: j.address ?? '', townSlug: j.townSlug ?? '', jobId: job, leadId: j.leadId ?? null };
          if (j.leadId) { // the same customer and property as the lead the job came from
            const r = (await getDoc(doc(db, 'estimateRequests', j.leadId))).data();
            if (r) base = { ...base, customerId: r.customerId ?? null, propertyId: r.propertyId ?? null };
          }
        }
        const ref = await addDoc(collection(db, 'walkthroughs'), newDoc(base, staff.uid));
        router.replace(`/admin/walkthrough?id=${ref.id}`);
      } catch (e) { setError(friendlyAuthError(e)); }
    })();
  }, [id, lead, job, office, router, staff.uid]);

  if (error) return <div className={styles.page}><p role="alert">{error}</p><Link href="/admin/walkthroughs">← Walk-throughs</Link></div>;
  if (!id) return <RollerLoader label="Opening the walk-through" />;
  return <RoomMap id={id} staff={staff} />;
}

type Save = 'idle' | 'saving' | 'saved' | 'error';

type WT = Walkthrough & { pending?: Proposal[] };
// Firestore refuses undefined values: drop them before saving.
const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function RoomMap({ id, staff }: { id: string; staff: StaffUser }) {
  const office = isOfficeRole(staff.role);
  const [w, setW] = useState<WT | null>(null);
  const [error, setError] = useState('');
  const [save, setSave] = useState<Save>('idle');
  const [open, setOpen] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [addMsg, setAddMsg] = useState('');
  const [pricing, setPricing] = useState<PricingConfig | null>(null);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => onSnapshot(doc(firebase().db, 'walkthroughs', id), (s) => {
    if (!s.exists()) return setError('Walk-through not found.');
    if (dirty.current) return; // our own unsaved edits win until they're saved
    setW({ ...(s.data() as Omit<WT, 'id'>), id: s.id });
  }, (e) => setError(friendlyAuthError(e))), [id]);

  useEffect(() => {
    if (!office) return;
    getDoc(doc(firebase().db, 'settings', 'pricing')).then((s) => setPricing(mergePricing(s.get('config')))).catch(() => setPricing(mergePricing(null)));
  }, [office]);

  // Autosave: every change is written about a second after the last edit.
  const persist = useCallback((next: WT) => {
    dirty.current = true;
    setSave('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        await updateDoc(doc(firebase().db, 'walkthroughs', id), { rooms: plain(next.rooms), transcript: next.transcript ?? '', pending: plain(next.pending ?? []), title: next.title, status: next.status, updatedAt: serverTimestamp(), updatedBy: staff.uid });
        dirty.current = false;
        setSave('saved');
      } catch (e) { setSave('error'); setError(friendlyAuthError(e)); }
    }, 900);
  }, [id, staff.uid]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const change = (fn: (rooms: Room[]) => Room[]) => update((s) => ({ ...s, rooms: fn(s.rooms) }));
  // Rooms, what was said and the "To confirm" list change together and save together.
  const update = useCallback((fn: (s: { rooms: Room[]; transcript: string; pending: Proposal[] }) => { rooms: Room[]; transcript: string; pending: Proposal[] }) => setW((cur) => {
    if (!cur) return cur;
    const r = fn({ rooms: cur.rooms, transcript: cur.transcript ?? '', pending: cur.pending ?? [] });
    const next = { ...cur, ...r, rooms: r.rooms.map((x, i) => ({ ...x, order: i })) };
    persist(next);
    return next;
  }), [persist]);

  if (error && !w) return <div className={styles.page}><p role="alert">{error}</p><Link href="/admin/walkthroughs">← Walk-throughs</Link></div>;
  if (!w) return <RollerLoader label="Loading the room map" />;

  const addRoom = (name: string, extra = false) => {
    const n = name.trim();
    if (!n) return;
    if (nameTaken(w.rooms, n)) { const m = findRooms(w.rooms, n)[0]; return setAddMsg(m && m.name.toLowerCase() !== n.toLowerCase() ? `“${n}” is already on the map: it’s the ${m.name}.` : `“${n}” is already on the map.`); }
    if (w.rooms.length >= MAX_ROOMS) return setAddMsg(`A walk-through holds up to ${MAX_ROOMS} rooms.`);
    const r = { ...newRoom(n, w.rooms.length), ...(extra ? { extra: true } : {}) };
    // An extra with a door in its name is a door to paint.
    if (extra && /door/i.test(n)) r.surfaces = { doors: { include: true, color: '', product: '', sheen: '', coats: null } };
    change((rooms) => [...rooms, r]);
    setNewName(''); setAddMsg('');
    setOpen(r.id);
  };

  const floors = [...new Set(w.rooms.filter((r) => !r.extra).map((r) => r.floor || ''))].sort(floorSort);
  const extras = w.rooms.filter((r) => r.extra);
  const est = office && pricing ? estimateWalkthrough(w.rooms, pricing) : null;
  const notes = office ? unpriced(w.rooms) : [];
  const current = w.rooms.find((r) => r.id === open) ?? null;

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <div>
          <p className="eyebrow" style={{ margin: 0 }}><Link href="/admin/walkthroughs">Walk-throughs</Link>{w.jobId && <> · <Link href={`/admin/job?id=${w.jobId}`}>Job</Link></>}{w.leadId && office && <> · <Link href={`/admin/lead?id=${w.leadId}`}>Request</Link></>}</p>
          <h1>{w.customerName || w.title}</h1>
          <p className={styles.sub}>{w.address || 'No address yet'} · {w.rooms.length} room{w.rooms.length === 1 ? '' : 's'}</p>
        </div>
        <span className={styles.row}><Link className={styles.chip} href={`/admin/walkthrough/sheet?id=${w.id}`} style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Room sheet</Link><span className={styles.saved} data-s={save} role="status">{save === 'saving' ? 'Saving…' : save === 'saved' ? 'All changes saved' : save === 'error' ? 'Not saved — check your connection' : office ? 'Changes save automatically' : 'View only'}</span></span>
      </div>

      {office && <VoiceBar id={w.id} rooms={w.rooms} transcript={w.transcript ?? ''} pending={w.pending ?? []} update={update} />}

      {office && (
        <div className={`${styles.glass} ${styles.addBar}`}>
          <span className={styles.label} style={{ margin: 0 }}>Add a room</span>
          {COMMON.filter((n) => !nameTaken(w.rooms, n)).slice(0, 8).map((n) => <button key={n} type="button" className={styles.chip} onClick={() => addRoom(n)}>+ {n}</button>)}
          <form onSubmit={(e) => { e.preventDefault(); addRoom(newName); }} style={{ display: 'flex', gap: 8, flex: '1 1 260px' }}>
            <input aria-label="Room name" placeholder="Another room, or an extra like Basement door" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={60} />
            <button className="btn btn-primary" disabled={!newName.trim()}>Add room</button>
            <button type="button" className={styles.chip} disabled={!newName.trim()} onClick={() => addRoom(newName, true)}>Add as extra</button>
          </form>
          {addMsg && <p className={styles.error} role="alert" style={{ width: '100%', margin: 0 }}>{addMsg}</p>}
        </div>
      )}

      {w.rooms.length === 0 && <div className={styles.glass} style={{ padding: 20 }}><p style={{ margin: 0 }}>No rooms yet. {office ? 'Tap a room above to start, or type one.' : 'The office hasn’t added rooms yet.'}</p></div>}

      {floors.map((f) => (
        <section key={f || 'none'} aria-label={f || 'Floor not set'}>
          <div className={styles.floor}><h2>{f || 'Floor not set'}</h2></div>
          <div className={styles.grid}>
            {w.rooms.filter((r) => !r.extra && (r.floor || '') === f).map((r) => <RoomCard key={r.id} r={r} onOpen={() => setOpen(r.id)} />)}
          </div>
        </section>
      ))}

      {extras.length > 0 && (
        <section aria-label="Extras and add-ons">
          <div className={styles.floor}><h2>Extras &amp; add-ons</h2><span className={styles.aka}>Not in a room: doors, railings and the like</span></div>
          <div className={styles.grid}>{extras.map((r) => <RoomCard key={r.id} r={r} onOpen={() => setOpen(r.id)} />)}</div>
        </section>
      )}

      {est && w.rooms.length > 0 && (
        <section className={`${styles.glass} ${styles.estimate}`} aria-label="Estimate">
          <p className="eyebrow" style={{ margin: 0 }}>Estimate from these rooms (your pricing rules)</p>
          {est.priced ? <p className={styles.range}>${est.low.toLocaleString()} – ${est.high.toLocaleString()}</p> : <p className={styles.range}>Not enough yet</p>}
          {notes.length > 0 && <ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          {est.priced && (
            <details style={{ marginTop: 10 }}><summary>How it was worked out</summary>
              <ul>{est.lines.map((l, i) => <li key={i}>{l.label}: ${l.amount.toLocaleString()}</li>)}</ul>
            </details>
          )}
        </section>
      )}

      {current && (
        <RoomPanel
          room={current} rooms={w.rooms} readOnly={!office}
          onChange={(r) => change((rooms) => rooms.map((x) => (x.id === r.id ? r : x)))}
          onMove={(dir) => change((rooms) => { const i = rooms.findIndex((x) => x.id === current.id); const j = i + dir; if (j < 0 || j >= rooms.length) return rooms; const c = [...rooms]; [c[i], c[j]] = [c[j], c[i]]; return c; })}
          onDelete={() => { change((rooms) => rooms.filter((x) => x.id !== current.id)); setOpen(null); }}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

const FLOOR_ORDER = ['Basement', '1st floor', '2nd floor', '3rd floor', 'Attic', 'Outside'];
function floorSort(a: string, b: string) {
  const ia = a ? (FLOOR_ORDER.indexOf(a) + 1 || 50) : 99;
  const ib = b ? (FLOOR_ORDER.indexOf(b) + 1 || 50) : 99;
  return ia - ib || a.localeCompare(b);
}

function RoomCard({ r, onOpen }: { r: Room; onOpen: () => void }) {
  const st = roomStatus(r);
  const painted = SURFACES.filter((s) => r.surfaces[s.id]?.include === true);
  const summary = (id: 'walls' | 'ceiling') => { const s = r.surfaces[id]; return s?.include ? [s.color, s.sheen].filter(Boolean).join(', ') || 'color not set' : null; };
  return (
    <button type="button" className={`${styles.glass} ${styles.card}`} style={{ '--st': `var(--st-${st})` } as React.CSSProperties} onClick={onOpen}>
      <h3>{r.name}</h3>
      {r.aliases.length > 0 && <span className={styles.aka}>Also called {r.aliases.join(', ')}</span>}
      {summary('walls') && <span className={styles.line}>Walls: {summary('walls')}</span>}
      {summary('ceiling') && <span className={styles.line}>Ceiling: {summary('ceiling')}</span>}
      {painted.length > 2 && <span className={styles.line}>+ {painted.filter((s) => s.id !== 'walls' && s.id !== 'ceiling').map((s) => s.label.toLowerCase()).join(', ')}</span>}
      <span className={styles.status}><span className={styles.dot} aria-hidden="true" />{STATUS_LABEL[st]}</span>
    </button>
  );
}
