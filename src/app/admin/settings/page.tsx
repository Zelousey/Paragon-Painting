'use client';

import { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { StaffGate, AdminShell, type StaffUser } from '../StaffGate';
import { MakeoverSettings } from '../MakeoverSettings';
import { InviteStaff, StaffRoles } from '../AdminApp';
import { ThemeSettings } from '../ThemeSettings';
import { DEFAULT_PRICING, estimatePrice, mergePricing, startingPrice, type PricingConfig } from '../../../../shared/pricing';
import { cleanPriority, DEFAULT_PRIORITY, type PrioritySettings } from '../../../../shared/priority';
import styles from '../admin.module.css';

export default function SettingsPage() {
  return (
    <StaffGate>
      {(staff) => (
        <AdminShell active="/admin/settings" staff={staff}>
          {['owner', 'admin'].includes(staff.role) ? (
            <div className="stack" style={{ '--gap': '22px' } as React.CSSProperties}>
              <h1 className={styles.h1}>Settings</h1>
              {staff.role === 'owner' && <InviteStaff />}
              {staff.role === 'owner' && <StaffRoles />}
              <EmailSettings />
              <PricingSettings staff={staff} />
              <PrioritySettingsPanel uid={staff.uid} />
              <PhotoReminderSettings uid={staff.uid} />
              <ThemeSettings uid={staff.uid} />
              <MakeoverSettings uid={staff.uid} />
            </div>
          ) : <p>Settings are for the owner and admins.</p>}
        </AdminShell>
      )}
    </StaffGate>
  );
}

// ---------- Priority service ----------
function PrioritySettingsPanel({ uid }: { uid: string }) {
  const [v, setV] = useState<PrioritySettings>(DEFAULT_PRIORITY);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { getDoc(doc(firebase().db, 'settings', 'priority')).then((s) => setV(cleanPriority(s.data()))).catch(() => undefined); }, []);
  async function save() {
    setBusy(true); setMsg('');
    try {
      await setDoc(doc(firebase().db, 'settings', 'priority'), { ...v, note: v.note.trim().slice(0, 160), updatedAt: serverTimestamp(), updatedBy: uid });
      setMsg(v.enabled ? 'Saved. Customers can choose priority.' : 'Saved. Priority is hidden from customers.');
    } catch (e) { setMsg(friendlyAuthError(e)); } finally { setBusy(false); }
  }
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}><h2>Priority service</h2><span className="muted">{v.enabled ? `On: +${v.pct}%` : 'Off'}</span></div>
      <p className="muted" style={{ marginBottom: 12 }}>Lets customers pay a little more to be scheduled sooner. When it’s off, the question disappears from the estimate and the server ignores it.</p>
      <div className={styles.formGrid}>
        <label className="field" style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={v.enabled} onChange={(e) => setV({ ...v, enabled: e.target.checked })} /> Offer priority service</label>
        <div className="field"><label htmlFor="pri-pct">Extra charge (%)</label><input id="pri-pct" type="number" min={1} max={50} value={v.pct} onChange={(e) => setV({ ...v, pct: Math.min(50, Math.max(1, Math.round(Number(e.target.value) || 1))) })} /></div>
        <label className="field" style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={v.hideWhenFull} onChange={(e) => setV({ ...v, hideWhenFull: e.target.checked })} /> Hide it when “How busy are we?” says fully booked</label>
      </div>
      <div className="field" style={{ marginTop: 10 }}><label htmlFor="pri-note">What customers are told</label><input id="pri-note" maxLength={160} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></div>
      <div className={styles.row} style={{ marginTop: 12 }}>
        <button className="btn btn-primary" disabled={busy} onClick={save}>Save</button>
        {msg && <span role="status">{msg}</span>}
      </div>
    </section>
  );
}

// ---------- "Remind me later" photo reminders ----------
function PhotoReminderSettings({ uid }: { uid: string }) {
  const [v, setV] = useState({ enabled: true, everyDays: 2, maxReminders: 3 });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getDoc(doc(firebase().db, 'settings', 'photoReminders')).then((s) => s.exists() && setV((c) => ({ ...c, ...s.data() }))).catch(() => undefined);
  }, []);
  async function save() {
    setBusy(true); setMsg('');
    try {
      await setDoc(doc(firebase().db, 'settings', 'photoReminders'), { enabled: v.enabled, everyDays: v.everyDays, maxReminders: v.maxReminders, updatedAt: serverTimestamp(), updatedBy: uid });
      setMsg('Saved.');
    } catch (e) { setMsg(friendlyAuthError(e)); } finally { setBusy(false); }
  }
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}><h2>Photo reminders</h2><span className="muted">For customers who chose “Remind me later”</span></div>
      <p className="muted" style={{ marginBottom: 12 }}>
        Their confirmation email asks for photos with a private upload link. Then they get a reminder every few days until they send photos or tap “stop”.
        Reminders go by email (texting needs an SMS service, which isn’t set up). Each lead shows “Photos requested — awaiting customer” until photos arrive.
      </p>
      <div className={styles.formGrid}>
        <label className="field" style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={v.enabled} onChange={(e) => setV({ ...v, enabled: e.target.checked })} /> Send reminders</label>
        <div className="field"><label htmlFor="pr-every">Every (days)</label><input id="pr-every" type="number" min={1} max={14} value={v.everyDays} onChange={(e) => setV({ ...v, everyDays: Math.min(14, Math.max(1, Math.round(Number(e.target.value) || 1))) })} /></div>
        <div className="field"><label htmlFor="pr-max">At most (reminders)</label><input id="pr-max" type="number" min={0} max={5} value={v.maxReminders} onChange={(e) => setV({ ...v, maxReminders: Math.min(5, Math.max(0, Math.round(Number(e.target.value) || 0))) })} /></div>
      </div>
      <div className={styles.row} style={{ marginTop: 12 }}>
        <button className="btn btn-primary" disabled={busy} onClick={save}>Save</button>
        {msg && <span role="status">{msg}</span>}
      </div>
    </section>
  );
}

// ---------- Email notifications ----------
type Status = { configured: boolean; service: string | null; user: string | null; recipients: string[]; test: string | null };

function EmailSettings() {
  const [st, setSt] = useState<Status | null>(null);
  const [emails, setEmails] = useState('');
  const [service, setService] = useState('gmail');
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const fns = () => firebase().functions;

  async function load(sendTest = false) {
    const r = await httpsCallable<{ sendTest: boolean }, Status>(fns(), 'mailStatus')({ sendTest });
    setSt(r.data); setEmails(r.data.recipients.join(', '));
    if (r.data.service) setService(r.data.service);
    if (r.data.user) setUser(r.data.user);
    return r.data;
  }
  useEffect(() => { load().catch((e) => setMsg(friendlyAuthError(e))); }, []);

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true); setMsg('');
    try { await fn(); setMsg(done); } catch (e) { setMsg(friendlyAuthError(e)); } finally { setBusy(false); }
  }
  const list = () => emails.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean);

  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}><h2>Email notifications</h2><span className="muted">{st ? (st.configured ? `Sending from ${st.user}` : 'Not sending yet') : 'Loading…'}</span></div>
      <p className="muted" style={{ marginBottom: 14 }}>Every new estimate request (and every “more accurate estimate” or “inspection” request) is emailed to these addresses. Requests are always saved in Leads too, even if email isn’t working.</p>
      <div className="field">
        <label htmlFor="rcp">Send notifications to</label>
        <input id="rcp" value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="paragonpainting@yahoo.com, you@gmail.com" />
        <span className="hint">Separate addresses with commas. Up to 10.</span>
      </div>
      <button className="btn" style={{ marginTop: 10 }} disabled={busy} onClick={() => run(() => httpsCallable(fns(), 'saveMailSettings')({ emails: list() }).then(() => load()), 'Saved the list.')}>Save list</button>

      <h3 style={{ marginTop: 24, fontSize: '1.05rem' }}>The mailbox that sends them</h3>
      <p className="muted" style={{ margin: '6px 0 12px' }}>
        The website sends from your own Gmail or Yahoo account using an <strong>app password</strong> (a special 16-character password just for this website, not your normal password).
        Gmail: Google Account → Security → 2-Step Verification (must be on) → App passwords. Yahoo: Account Security → Generate app password.
      </p>
      <div className={styles.formGrid}>
        <div className="field"><label htmlFor="svc">Email provider</label><select id="svc" value={service} onChange={(e) => setService(e.target.value)}><option value="gmail">Gmail</option><option value="yahoo">Yahoo</option></select></div>
        <div className="field"><label htmlFor="mu">Mailbox address</label><input id="mu" type="email" value={user} onChange={(e) => setUser(e.target.value)} placeholder="you@gmail.com" /></div>
        <div className="field"><label htmlFor="mp">App password</label><input id="mp" type="password" autoComplete="off" value={pass} onChange={(e) => setPass(e.target.value)} placeholder={st?.configured ? 'saved (paste a new one to replace it)' : 'xxxx xxxx xxxx xxxx'} /></div>
      </div>
      <p className="muted" style={{ fontSize: '0.88rem', marginTop: 8 }}>Stored where no browser can read it, only the website’s server. It’s never shown again after saving.</p>
      <div className={styles.row} style={{ marginTop: 12 }}>
        <button className="btn btn-primary" disabled={busy || !pass} onClick={() => run(() => httpsCallable(fns(), 'saveMailSettings')({ service, user, pass }).then(() => { setPass(''); return load(); }), 'Saved. Now send a test email.')}>Save mailbox</button>
        <button className="btn" disabled={busy || !st?.configured} onClick={() => run(async () => { const r = await load(true); if (r.test !== 'sent') throw new Error(r.test === 'failed' ? 'The test email failed. Check the mailbox address and app password.' : 'Email is not set up yet.'); }, 'Test email sent. Check the inboxes (and spam).')}>Send a test email</button>
      </div>
      {msg && <p role="status" style={{ marginTop: 10 }}>{msg}</p>}
    </section>
  );
}

// ---------- Pricing ----------
const LABELS: Record<string, string> = {
  spreadPct: 'Range width (± %)', minimum: 'Minimum job ($)', priorityPct: 'Priority scheduling (+ %)',
  interior: 'Interior', exterior: 'Exterior', cabinets: 'Cabinets', trim: 'Trim & doors',
  room: 'Per room, walls only ($)', small: 'Small', medium: 'Medium', large: 'Large', vanity: 'Vanity only',
  ceilingPerRoom: 'Ceilings, per room ($)', trimPerRoom: 'Trim, per room ($)', doorPerRoom: 'Doors, per room ($)', closetPerRoom: 'Closets, per room ($)',
  moveFurniturePerRoom: 'We move furniture, per room ($)', heightPct: 'Ceiling height (+ %)', nine: '9 ft', ten: '10 ft+', vaulted: 'Vaulted', veryTall: 'Very tall (12 ft+)',
  conditionPct: 'Wall condition (+ %)', sanding: 'Needs sanding', minor: 'Minor repairs', patching: 'Patching', significant: 'Significant repairs',
  darkToLightPct: 'Dark to light (+ %)', lightToDarkPct: 'Light to dark (+ %)',
  base: 'Base price ($)', one: '1 story', cape: 'Cape (1.5)', two: '2 stories', three: '3+ stories',
  sizePct: 'House size vs average (%)', veryLarge: 'Very large',
  shinglePct: 'Wood shingle (+ %)', vinylPct: 'Vinyl/aluminum (%)', stuccoPct: 'Stucco/masonry (+ %)', peelingPct: 'Peeling paint (+ %)', bareWoodPct: 'Bare wood (+ %)',
  mildewWash: 'Mildew wash ($)', trimOnlyPct: 'Trim only (% of base)', sidingOnlyPct: 'Siding only (% of base)', doors: 'Doors ($)', shutters: 'Shutters ($)',
  garageDoor: 'Garage door ($)', deckOrPorch: 'Deck or porch ($)', accessPct: 'Hard access (+ %)',
  stainedPct: 'Stained wood (+ %)', laminatePct: 'Laminate (+ %)', island: 'Island ($)', glassDoors: 'Glass-front doors ($)', hardware: 'New hardware ($)', insideBoxesPct: 'Inside of boxes (+ %)',
  door: 'Per door ($)', roomOfTrim: 'Per room of trim ($)', wornPct: 'Worn or chipped (+ %)',
  windows: 'Windows ($, 0 = price after a visit)', railings: 'Railings ($, 0 = price after a visit)',
  crownPerRoom: 'Crown molding, per room ($, 0 = after a visit)', wainscotingPerRoom: 'Wainscoting, per room ($, 0 = after a visit)',
  commercial: 'Commercial (0 = priced after a visit)', interiorPerSqFt: 'Interior, per sq ft ($)', exteriorPerSqFt: 'Exterior, per sq ft ($)', repairsPct: 'Needs repairs (+ %)',
  wallpaper: 'Wallpaper removal, per room ($)',
  fence: 'Fences (0 = priced after a visit)', paintPerFoot: 'Paint, per foot ($)', solidStainPerFoot: 'Solid stain, per foot ($)', semiStainPerFoot: 'Semi-transparent stain, per foot ($)',
  sealerPerFoot: 'Clear sealer, per foot ($)', bothSidesPct: 'Both sides (+ %)', tallPct: 'Over 6 ft tall (+ %)', weatheredPct: 'Weathered wood (+ %)',
};
type Tree = { [k: string]: number | Tree };

function PricingSettings({ staff }: { staff: StaffUser }) {
  const [cfg, setCfg] = useState<PricingConfig | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getDoc(doc(firebase().db, 'settings', 'pricing')).then((s) => setCfg(mergePricing(s.get('config')))).catch((e) => setMsg(friendlyAuthError(e)));
  }, []);
  if (!cfg) return <section className={styles.panel}><p className="muted">Loading pricing…</p></section>;

  const setAt = (path: string[], v: number) => {
    const next = structuredClone(cfg) as unknown as Tree;
    let o = next;
    for (const k of path.slice(0, -1)) o = o[k] as Tree;
    o[path[path.length - 1]] = v;
    setCfg(next as unknown as PricingConfig);
  };
  const fields = (t: Tree, path: string[] = []): React.ReactNode => (
    <div className={styles.formGrid}>
      {Object.entries(t).filter(([k]) => k !== 'version' && k !== 'priorityPct').map(([k, v]) => typeof v === 'number' ? (
        <div className="field" key={[...path, k].join('.')}>
          <label htmlFor={[...path, k].join('.')}>{LABELS[k] ?? k}</label>
          <input id={[...path, k].join('.')} type="number" inputMode="decimal" value={Number.isFinite(v) ? v : ''} onChange={(e) => setAt([...path, k], Number(e.target.value))} />
          {startingPrice([...path, k].join('.')) !== v && <small className="muted" style={{ display: 'block', marginTop: 4 }}>Your price · starting price {startingPrice([...path, k].join('.'))}</small>}
        </div>
      ) : (
        <fieldset key={[...path, k].join('.')} style={{ gridColumn: '1 / -1', border: '1px solid var(--line-soft)', padding: 12, borderRadius: 8 }}>
          <legend style={{ fontWeight: 700, padding: '0 6px' }}>{LABELS[k] ?? k}</legend>
          {fields(v, [...path, k])}
        </fieldset>
      ))}
    </div>
  );

  async function save() {
    setBusy(true); setMsg('');
    try {
      const config = { ...cfg!, version: (cfg!.version || 1) + 1 };
      await setDoc(doc(firebase().db, 'settings', 'pricing'), { config, updatedAt: serverTimestamp(), updatedBy: staff.uid });
      setCfg(config); setMsg(`Saved as pricing version ${config.version}. New estimates use it right away.`);
    } catch (e) { setMsg(friendlyAuthError(e)); } finally { setBusy(false); }
  }
  const changed: string[] = [];
  const walk = (t: Tree, path: string[] = []) => { for (const [k, v] of Object.entries(t)) { if (k === 'version' || k === 'priorityPct') continue; if (typeof v === 'number') { if (startingPrice([...path, k].join('.')) !== v) changed.push(LABELS[k] ?? k); } else walk(v, [...path, k]); } };
  walk(cfg as unknown as Tree);
  const sample = estimatePrice(['interior'], { int_rooms: '3', int_size: 'Medium (bedroom)', int_surfaces: ['Walls', 'Ceilings'] }, false, cfg);

  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}><h2>Pricing for automatic estimates</h2><span className="muted">Version {cfg.version}</span></div>
      <p className="muted" style={{ marginBottom: 14 }}>
        Customers see a range based on these numbers. Check the Estimates → Accuracy tab: if estimates keep coming in low or high, adjust here.
        Example with these numbers: 3 medium bedrooms, walls and ceilings = {`$${sample.low.toLocaleString()}–$${sample.high.toLocaleString()}`}.
      </p>
      <p style={{ marginBottom: 14 }}>
        {changed.length === 0
          ? 'You’re using the starting prices (lowered on 17 Dec 2026).'
          : `${changed.length} price${changed.length === 1 ? ' is' : 's are'} your own (marked “Your price” below); the rest are the starting prices.`}
      </p>
      {fields(cfg as unknown as Tree)}
      <div className={styles.row} style={{ marginTop: 14 }}>
        <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save pricing'}</button>
        <button className="btn" disabled={busy} onClick={() => setCfg({ ...DEFAULT_PRICING, version: cfg.version })}>Reset to the starting prices</button>
        {msg && <span role="status">{msg}</span>}
      </div>
    </section>
  );
}
