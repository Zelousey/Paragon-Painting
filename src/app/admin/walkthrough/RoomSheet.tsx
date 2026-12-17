'use client';

// The crew's room sheet: for each room, what's painted, in which color and finish, the prep and the
// notes. Read only, no prices. Shown on the job page and printable (/admin/walkthrough/sheet).
import { PREP, SURFACES, type Room } from '../../../../shared/walkthrough';
import styles from './sheet.module.css';

const FLOOR_ORDER = ['Basement', '1st floor', '2nd floor', '3rd floor', 'Attic', 'Outside'];
const floorRank = (f: string) => (f ? (FLOOR_ORDER.indexOf(f) + 1 || 50) : 99);
const PREP_LABEL = Object.fromEntries(PREP.map((p) => [p.id, p.label]));

export function RoomSheet({ rooms }: { rooms: Room[] }) {
  if (!rooms.length) return <p className="muted">No rooms on the walk-through yet.</p>;
  const floors = [...new Set(rooms.filter((r) => !r.extra).map((r) => r.floor || ''))].sort((a, b) => floorRank(a) - floorRank(b));
  const extras = rooms.filter((r) => r.extra);
  return (
    <div className={styles.sheet}>
      {floors.map((f) => (
        <section key={f || 'none'} className={styles.floor}>
          <h3 className={styles.floorName}>{f || 'Floor not set'}</h3>
          {rooms.filter((r) => !r.extra && (r.floor || '') === f).map((r) => <RoomBlock key={r.id} r={r} />)}
        </section>
      ))}
      {extras.length > 0 && (
        <section className={styles.floor}>
          <h3 className={styles.floorName}>Extras &amp; add-ons</h3>
          {extras.map((r) => <RoomBlock key={r.id} r={r} />)}
        </section>
      )}
    </div>
  );
}

function RoomBlock({ r }: { r: Room }) {
  const painted = SURFACES.filter((s) => r.surfaces[s.id]?.include === true);
  const notPainted = SURFACES.filter((s) => r.surfaces[s.id]?.include === false);
  const notes: [string, string][] = ([['Instructions', r.instructions], ['Customer requests', r.customerRequests], ['Crew notes', r.crewNotes]] as [string, string][]).filter(([, v]) => v);
  return (
    <article className={styles.room} data-done={r.completed}>
      <header className={styles.roomHead}>
        <h4>{r.name}{r.completed && <span className={styles.done}>Completed</span>}</h4>
        <span className="muted">{[r.aliases.length ? `also “${r.aliases.join('”, “')}”` : '', r.location, r.size, r.measurements, r.height].filter(Boolean).join(' · ')}</span>
      </header>
      {painted.length > 0 ? (
        <table className={styles.table}>
          <thead><tr><th>Paint</th><th>Color</th><th>Finish</th><th>Product</th><th>Coats</th></tr></thead>
          <tbody>
            {painted.map((s) => {
              const v = r.surfaces[s.id]!;
              return <tr key={s.id}><td>{s.label}</td><td>{v.color || <em className={styles.ask}>ask</em>}</td><td>{v.sheen || <em className={styles.ask}>ask</em>}</td><td>{v.product || '–'}</td><td>{v.coats ?? '–'}</td></tr>;
            })}
          </tbody>
        </table>
      ) : <p className={styles.ask}>Surfaces not decided yet: ask the office.</p>}
      {notPainted.length > 0 && <p className={styles.small}><strong>Don’t paint:</strong> {notPainted.map((s) => s.label.toLowerCase()).join(', ')}</p>}
      {(r.prep.length > 0 || r.prepNotes) && <p className={styles.small}><strong>Prep:</strong> {[r.prep.map((p) => PREP_LABEL[p]).join(', '), r.prepNotes].filter(Boolean).join(' · ')}</p>}
      {notes.map(([k, v]) => <p key={k} className={styles.small}><strong>{k}:</strong> {v}</p>)}
    </article>
  );
}
