import styles from './admin.module.css';

// SAMPLE capacity chart until crews and jobs are entered (Milestone 5).
const weeks = [
  { w: 'Dec 1', booked: 5, avail: 5 }, { w: 'Dec 8', booked: 5, avail: 5 }, { w: 'Dec 15', booked: 4, avail: 5 }, { w: 'Dec 22', booked: 2, avail: 3 },
  { w: 'Dec 29', booked: 1, avail: 3 }, { w: 'Jan 5', booked: 2, avail: 5 }, { w: 'Jan 12', booked: 0, avail: 5 }, { w: 'Jan 19', booked: 0, avail: 5 },
];

export function CapacitySample() {
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}><h2>Capacity: next 8 weeks</h2><span className="muted">Sample data until jobs are scheduled here</span></div>
      <div className={styles.bars} role="img" aria-label="Sample bar chart of crew-days booked against available per week">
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
    </section>
  );
}
