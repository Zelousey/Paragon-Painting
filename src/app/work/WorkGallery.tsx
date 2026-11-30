'use client';

import { useState } from 'react';
import { townBySlug } from '@/content/towns';
import { ProjectCard, typeLabel } from '@/components/ProjectCard';
import type { PublicProject } from '../../../shared/projects';

export function WorkGallery({ projects }: { projects: PublicProject[] }) {
  const [type, setType] = useState('all');
  const [town, setTown] = useState('all');
  const townsWithWork = [...new Set(projects.map((p) => p.townSlug).filter((t): t is string => !!t))];
  const shown = projects.filter((p) => (type === 'all' || p.type === type) && (town === 'all' || p.townSlug === town));
  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 24 }}>
        <div className="field" style={{ minWidth: 200 }}>
          <label htmlFor="f-type">Type of work</label>
          <select id="f-type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All types</option>
            {Object.entries(typeLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field" style={{ minWidth: 200 }}>
          <label htmlFor="f-town">Town</label>
          <select id="f-town" value={town} onChange={(e) => setTown(e.target.value)}>
            <option value="all">All towns</option>
            {townsWithWork.map((t) => <option key={t} value={t}>{townBySlug(t)?.name ?? t}</option>)}
          </select>
        </div>
      </div>
      <p className="muted" aria-live="polite">{shown.length} project{shown.length === 1 ? '' : 's'}</p>
      <div className="grid grid-3">{shown.map((p) => <ProjectCard key={p.slug} p={p} />)}</div>
    </>
  );
}
