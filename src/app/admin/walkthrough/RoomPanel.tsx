'use client';

// The room editor: big tap targets, few fields to type. Every change saves automatically.
import { useEffect, useState } from 'react';
import { FLOORS, HEIGHTS, missingInfo, nameTaken, newSurface, PREP, SHEENS, SIZES, sizeFromMeasurements, SURFACES, type Room, type Surface, type SurfaceId } from '../../../../shared/walkthrough';
import styles from './walkthrough.module.css';

type Props = { room: Room; rooms: Room[]; readOnly: boolean; onChange: (r: Room) => void; onMove: (dir: -1 | 1) => void; onDelete: () => void; onClose: () => void };

export function RoomPanel({ room, rooms, readOnly, onChange, onMove, onDelete, onClose }: Props) {
  const [name, setName] = useState(room.name);
  const [nameMsg, setNameMsg] = useState('');
  const [alias, setAlias] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => { setName(room.name); setNameMsg(''); setConfirmDelete(false); }, [room.id, room.name]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (patch: Partial<Room>) => onChange({ ...room, ...patch });
  const setSurface = (id: SurfaceId, patch: Partial<Surface>) => set({ surfaces: { ...room.surfaces, [id]: { ...(room.surfaces[id] ?? newSurface()), ...patch } } });
  const rename = () => {
    const n = name.trim();
    if (!n || n === room.name) return setName(room.name);
    if (nameTaken(rooms, n, room.id)) { setNameMsg(`Another room is already called “${n}”.`); return setName(room.name); }
    // The old name stays as a nickname, so people who still say it are understood.
    set({ name: n, aliases: [...new Set([...room.aliases, room.name])].filter((a) => a.toLowerCase() !== n.toLowerCase()).slice(0, 12) });
    setNameMsg(`Renamed. “${room.name}” is kept as a nickname.`);
  };
  const addAlias = () => {
    const a = alias.trim();
    if (!a) return;
    if (nameTaken(rooms, a, room.id)) { setNameMsg(`“${a}” already means another room.`); return; }
    if (room.aliases.length >= 12) return;
    set({ aliases: [...new Set([...room.aliases, a])] });
    setAlias(''); setNameMsg('');
  };
  const missing = missingInfo(room);
  const Chip = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
    <button type="button" className={styles.chip} aria-pressed={on} disabled={readOnly} onClick={onClick}>{label}</button>
  );

  return (
    <>
      <div className={styles.scrim} onClick={onClose} aria-hidden="true" />
      <aside className={styles.panel} role="dialog" aria-modal="true" aria-label={`Room: ${room.name}`}>
        <div className={styles.panelHead}>
          <h2>{room.name}</h2>
          <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
        </div>

        {missing.length > 0 && <p className={styles.missing}><strong>Still unknown:</strong> {missing.join(' · ')}</p>}

        <div className={styles.section}>
          <label htmlFor="rp-name">Room name</label>
          <div className={styles.row}>
            <input id="rp-name" value={name} disabled={readOnly} maxLength={60} onChange={(e) => setName(e.target.value)} onBlur={rename} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} style={{ flex: 1, minHeight: 48 }} />
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.label}>Also called</span>
          <div className={styles.row}>
            {room.aliases.map((a) => (
              <span key={a} className={styles.tag}>{a}{!readOnly && <button type="button" aria-label={`Remove nickname ${a}`} onClick={() => set({ aliases: room.aliases.filter((x) => x !== a) })}>×</button>}</span>
            ))}
            {!readOnly && (
              <form onSubmit={(e) => { e.preventDefault(); addAlias(); }} className={styles.row} style={{ flexWrap: 'nowrap', flex: '1 1 240px' }}>
                <input aria-label="Add a nickname" placeholder="e.g. TV room" value={alias} maxLength={40} onChange={(e) => setAlias(e.target.value)} style={{ minHeight: 44, flex: 1, minWidth: 0 }} />
                <button className={styles.chip} disabled={!alias.trim()}>Add</button>
              </form>
            )}
          </div>
          {nameMsg && <p className={styles.error} role="status">{nameMsg}</p>}
        </div>

        <div className={styles.section}>
          <span className={styles.label}>Type</span>
          <div className={styles.row}>
            <Chip on={!room.extra} label="A room" onClick={() => set({ extra: false })} />
            <Chip on={!!room.extra} label="An extra (not a room)" onClick={() => set({ extra: true })} />
          </div>
        </div>

        <div className={styles.section}>
          <span className={styles.label}>Floor</span>
          <div className={styles.row}>{FLOORS.map((f) => <Chip key={f} on={room.floor === f} label={f} onClick={() => set({ floor: room.floor === f ? '' : f })} />)}</div>
          <input aria-label="Where in the house" placeholder="Where, e.g. back of the house" value={room.location} disabled={readOnly} maxLength={80} onChange={(e) => set({ location: e.target.value })} style={{ marginTop: 8, width: '100%', minHeight: 44 }} />
        </div>

        {!room.extra && <div className={styles.section}>
          <span className={styles.label}>Size</span>
          <div className={styles.row}>{SIZES.map((s) => <Chip key={s} on={room.size === s} label={s} onClick={() => set({ size: room.size === s ? '' : s })} />)}</div>
          <input aria-label="Measurements" placeholder="Measurements, e.g. 12 x 14" value={room.measurements} disabled={readOnly} maxLength={80}
            onChange={(e) => { const m = e.target.value; const guess = sizeFromMeasurements(m); set({ measurements: m, ...(guess && !room.size ? { size: guess } : {}) }); }}
            style={{ marginTop: 8, width: '100%', minHeight: 44 }} />
          <span className={styles.label} style={{ marginTop: 12 }}>Ceiling height</span>
          <div className={styles.row}>{HEIGHTS.map((h) => <Chip key={h} on={room.height === h} label={h} onClick={() => set({ height: room.height === h ? '' : h })} />)}</div>
        </div>}

        <div className={styles.section}>
          <span className={styles.label}>What’s painted</span>
          {SURFACES.map((s) => {
            const v = room.surfaces[s.id] ?? newSurface();
            return (
              <div key={s.id} className={styles.surface} data-on={String(v.include === true)}>
                <div className={styles.row} style={{ justifyContent: 'space-between' }}>
                  <strong>{s.label}</strong>
                  <div className={styles.row}>
                    <Chip on={v.include === true} label="Yes" onClick={() => setSurface(s.id, { include: v.include === true ? null : true })} />
                    <Chip on={v.include === false} label="No" onClick={() => setSurface(s.id, { include: v.include === false ? null : false })} />
                  </div>
                </div>
                {v.include === true && (
                  <>
                    <div className={styles.surfaceGrid}>
                      <input aria-label={`${s.label} color`} placeholder="Color (e.g. SW Agreeable Gray)" value={v.color} disabled={readOnly} maxLength={80} onChange={(e) => setSurface(s.id, { color: e.target.value })} />
                      <input aria-label={`${s.label} product`} placeholder="Product (optional)" value={v.product} disabled={readOnly} maxLength={80} onChange={(e) => setSurface(s.id, { product: e.target.value })} />
                    </div>
                    <div className={styles.row} style={{ marginTop: 8 }}>
                      {SHEENS.map((sh) => <Chip key={sh} on={v.sheen === sh} label={sh} onClick={() => setSurface(s.id, { sheen: v.sheen === sh ? '' : sh })} />)}
                    </div>
                    <div className={styles.row} style={{ marginTop: 8 }}>
                      <span className="muted">Coats</span>
                      {[1, 2, 3].map((n) => <Chip key={n} on={v.coats === n} label={String(n)} onClick={() => setSurface(s.id, { coats: v.coats === n ? null : n })} />)}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className={styles.section}>
          <span className={styles.label}>Prep</span>
          <div className={styles.row}>{PREP.map((p) => <Chip key={p.id} on={room.prep.includes(p.id)} label={p.label} onClick={() => set({ prep: room.prep.includes(p.id) ? room.prep.filter((x) => x !== p.id) : [...room.prep, p.id] })} />)}</div>
          <textarea aria-label="Prep notes" placeholder="Prep notes, e.g. sanding around the windows" value={room.prepNotes} disabled={readOnly} maxLength={1000} onChange={(e) => set({ prepNotes: e.target.value })} rows={2} style={{ marginTop: 8, width: '100%' }} />
        </div>

        {([['instructions', 'Special instructions'], ['customerRequests', 'Customer requests'], ['crewNotes', 'Crew notes']] as const).map(([k, l]) => (
          <div key={k} className={styles.section}>
            <label htmlFor={`rp-${k}`}>{l}</label>
            <textarea id={`rp-${k}`} value={room[k]} disabled={readOnly} maxLength={2000} rows={2} onChange={(e) => set({ [k]: e.target.value } as Partial<Room>)} style={{ width: '100%' }} />
          </div>
        ))}

        <div className={styles.section}>
          <div className={styles.row}>
            <Chip on={room.completed} label={room.completed ? 'Completed ✓' : 'Mark completed'} onClick={() => set({ completed: !room.completed })} />
            {!readOnly && <button type="button" className={styles.chip} onClick={() => onMove(-1)}>Move up</button>}
            {!readOnly && <button type="button" className={styles.chip} onClick={() => onMove(1)}>Move down</button>}
          </div>
          {!readOnly && (
            <div className={styles.row} style={{ marginTop: 18 }}>
              {confirmDelete
                ? <><span>Remove {room.name} from the job?</span><button type="button" className="btn" onClick={onDelete}>Yes, remove it</button><button type="button" className={styles.chip} onClick={() => setConfirmDelete(false)}>Keep it</button></>
                : <button type="button" className={styles.chip} onClick={() => setConfirmDelete(true)}>Remove room</button>}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
