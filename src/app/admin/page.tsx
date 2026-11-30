import type { Metadata } from 'next';
import { AppIcon } from '@/components/Brand';
import styles from './admin.module.css';

export const metadata: Metadata = { title: 'Dashboard preview', robots: { index: false, follow: false } };

// PREVIEW ONLY: sample data, no sign-in. The real dashboard (Milestones 4–5) requires a
// staff account with two-factor sign-in, and reads data through Firestore rules.
const sections = ['Overview', 'Leads', 'Estimates & quotes', 'Projects', 'Schedule & capacity', 'Customers', 'Photos & portfolio', 'Project map', 'Reviews', 'Crew', 'Applications', 'Sources', 'Settings'];

const leads = [
  { ref: 'EST-2026-0014', name: 'Sample customer A', town: 'Sturbridge', type: 'Exterior', photos: 12, pre1978: true, status: 'New', age: '2 h', src: 'Yard sign YS-04' },
  { ref: 'EST-2026-0013', name: 'Sample customer B', town: 'Brimfield', type: 'Interior · 3 rooms', photos: 8, pre1978: false, status: 'Reviewing', age: '1 d', src: 'Google' },
  { ref: 'EST-2026-0012', name: 'Sample customer C', town: 'Monson', type: 'Cabinets', photos: 6, pre1978: false, status: 'Info requested', age: '2 d', src: 'Paint can PC7Q2' },
  { ref: 'EST-2026-0011', name: 'Sample customer D', town: 'Charlton', type: 'Interior · 1 room', photos: 4, pre1978: true, status: 'Quote sent', age: '4 d', src: 'Referral (crew)' },
  { ref: 'EST-2026-0010', name: 'Sample property manager', town: 'Southbridge', type: 'Commercial · turnover', photos: 0, pre1978: true, status: 'Site visit', age: '5 d', src: 'Partner' },
];

const weeks = [
  { w: 'Dec 1', booked: 5, avail: 5 }, { w: 'Dec 8', booked: 5, avail: 5 }, { w: 'Dec 15', booked: 4, avail: 5 }, { w: 'Dec 22', booked: 2, avail: 3 },
  { w: 'Dec 29', booked: 1, avail: 3 }, { w: 'Jan 5', booked: 2, avail: 5 }, { w: 'Jan 12', booked: 0, avail: 5 }, { w: 'Jan 19', booked: 0, avail: 5 },
];

export default function AdminPreview() {
  const bookedTotal = weeks.reduce((a, w) => a + w.booked, 0);
  const availPerWeek = 5;
  return (
    <div className={styles.shell}>
      <aside className={styles.side} aria-label="Dashboard sections">
        <p className={styles.sideHead}><AppIcon size={28} /> Paragon · Staff</p>
        <ul>{sections.map((s, i) => <li key={s} aria-current={i === 0 ? 'page' : undefined}>{s}</li>)}</ul>
      </aside>
      <div className={styles.main}>
        <p className={styles.preview}>Dashboard preview with sample data. No sign-in, nothing is saved.</p>
        <h1 className={styles.h1}>Overview</h1>
        <div className={styles.stats}>
          <Stat n="3" l="New leads" sub="need a first look" />
          <Stat n="2" l="Quotes awaiting customer" sub="1 older than 3 days" />
          <Stat n="2" l="Jobs this week" sub="Sturbridge, Holland" />
          <Stat n={`${(bookedTotal / availPerWeek).toFixed(1)} wks`} l="Booked backlog" sub="crew-days ÷ 5 per week" />
        </div>

        <section className={styles.panel}>
          <div className={styles.panelHead}><h2>Leads</h2><span className="muted">Newest first</span></div>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Ref</th><th>Customer</th><th>Town</th><th>Project</th><th>Photos</th><th>Pre-1978</th><th>Source</th><th>Status</th><th>Age</th></tr></thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l.ref}>
                    <td className={styles.mono}>{l.ref}</td><td>{l.name}</td><td>{l.town}</td><td>{l.type}</td><td>{l.photos}</td>
                    <td>{l.pre1978 ? <span className={styles.flag}>Pre-1978</span> : '–'}</td><td className="muted">{l.src}</td>
                    <td><span className={styles.status} data-s={l.status}>{l.status}</span></td><td className="muted">{l.age}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHead}><h2>Capacity: next 8 weeks</h2><span className="muted">Crew-days booked vs available</span></div>
          <div className={styles.bars} role="img" aria-label="Bar chart of crew-days booked against available per week">
            {weeks.map((w) => (
              <div key={w.w} className={styles.barCol}>
                <div className={styles.barTrack} style={{ height: `${(w.avail / 5) * 100}%` }}>
                  <div className={styles.barFill} style={{ height: `${(w.booked / w.avail) * 100}%` }} />
                </div>
                <span className={styles.barLabel}>{w.w}</span>
                <span className={styles.barNum}>{w.booked}/{w.avail}</span>
              </div>
            ))}
          </div>
          <p className={styles.advice}>Under 2 weeks booked after mid-December: a good time to follow up open quotes and push winter interior work.</p>
        </section>
      </div>
    </div>
  );
}

function Stat({ n, l, sub }: { n: string; l: string; sub: string }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statN}>{n}</span>
      <span className={styles.statL}>{l}</span>
      <span className="muted" style={{ fontSize: '0.85rem' }}>{sub}</span>
    </div>
  );
}
