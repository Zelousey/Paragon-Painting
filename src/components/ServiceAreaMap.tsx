'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { towns } from '@/content/towns';
import type { ProjectType } from '@/content/services';
import { coverPhoto, type PublicProject } from '../../shared/projects';
import styles from './ServiceAreaMap.module.css';

// DRAFT map: a schematic of town centres around Holland. The real map (Milestone 7) uses
// MapLibre with real tiles. Markers are always at the town centre, never a home.
const W = 640, H = 420;
const lonMin = -72.48, lonMax = -71.82, latMin = 42.02, latMax = 42.29;
const x = (lon: number) => ((lon - lonMin) / (lonMax - lonMin)) * W;
const y = (lat: number) => H - ((lat - latMin) / (latMax - latMin)) * H;

const filters: { id: 'all' | ProjectType; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'interior', label: 'Interior' },
  { id: 'exterior', label: 'Exterior' },
  { id: 'cabinets', label: 'Cabinets' },
  { id: 'trim', label: 'Trim & doors' },
  { id: 'commercial', label: 'Commercial' },
];

export function ServiceAreaMap({ projects }: { projects: PublicProject[] }) {
  const [filter, setFilter] = useState<'all' | ProjectType>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of projects) if (p.townSlug && (filter === 'all' || p.type === filter)) m.set(p.townSlug, (m.get(p.townSlug) ?? 0) + 1);
    return m;
  }, [filter, projects]);
  const located = projects.filter((p) => p.townSlug).length;
  const sel = towns.find((t) => t.slug === selected);
  const selProjects = projects.filter((p) => p.townSlug === selected && (filter === 'all' || p.type === filter));
  const holland = towns[0];

  return (
    <div className={styles.wrap}>
      <div className={styles.filters} role="group" aria-label="Filter projects by type">
        {filters.map((f) => (
          <button key={f.id} className={styles.chip} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>
        ))}
      </div>
      <div className={styles.layout}>
        <svg viewBox={`0 0 ${W} ${H}`} className={styles.svg} role="img" aria-label="Schematic map of towns served around Holland, Massachusetts">
          <rect width={W} height={H} fill="var(--paper-2)" />
          <line x1="0" x2={W} y1={y(42.035)} y2={y(42.035)} stroke="var(--line)" strokeDasharray="6 6" />
          <text x="10" y={y(42.035) + 16} className={styles.stateLabel}>CONNECTICUT</text>
          <text x="10" y={y(42.035) - 8} className={styles.stateLabel}>MASSACHUSETTS</text>
          <circle cx={x(holland.lon)} cy={y(holland.lat)} r={150} fill="none" stroke="var(--line)" />
          <circle cx={x(holland.lon)} cy={y(holland.lat)} r={260} fill="none" stroke="var(--line-soft)" />
          {towns.map((t) => {
            const n = counts.get(t.slug) ?? 0;
            const active = selected === t.slug;
            return (
              <g key={t.slug} transform={`translate(${x(t.lon)} ${y(t.lat)})`}>
                <circle r={n ? 7 + n * 3 : 3.5} className={n ? styles.dot : styles.dotEmpty} data-active={active || undefined} />
                {n > 0 && (
                  <text className={styles.count} textAnchor="middle" dy="4">{n}</text>
                )}
                <text className={t.tier === 'base' ? styles.baseLabel : styles.label} x={n ? 12 + n * 3 : 7} dy="4">{t.name}</text>
                {n > 0 && (
                  <circle r={18} fill="transparent" tabIndex={0} role="button" aria-label={`${t.name}: ${n} project${n > 1 ? 's' : ''}`}
                    onClick={() => setSelected(t.slug)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(t.slug); } }} style={{ cursor: 'pointer' }} />
                )}
              </g>
            );
          })}
        </svg>
        <aside className={styles.panel} aria-live="polite">
          {sel ? (
            <div className="stack">
              <p className="eyebrow">{sel.name}</p>
              {selProjects.map((p) => (
                <Link key={p.slug} href={`/work/${p.slug}`} className={styles.proj}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className={styles.swatch} src={coverPhoto(p)?.srcSm ?? coverPhoto(p)?.src} alt="" />
                  <span><strong>{p.title}</strong><br /><span className="muted">{p.size}</span></span>
                </Link>
              ))}
              <Link href={`/areas/${sel.slug}`}>Painting in {sel.name} →</Link>
            </div>
          ) : (
            <p className="muted">{located ? 'Select a numbered town to see projects there.' : 'Project markers appear here as towns are added to our projects.'} Markers show the town, never a home address.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
