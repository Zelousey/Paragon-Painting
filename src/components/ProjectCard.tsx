import Link from 'next/link';
import { Photo } from './Photo';
import { townBySlug } from '@/content/towns';
import type { SampleProject } from '@/content/projects';

const typeLabel: Record<string, string> = { interior: 'Interior', exterior: 'Exterior', cabinets: 'Cabinets', trim: 'Trim & doors', commercial: 'Commercial', other: 'Specialty' };

export function ProjectCard({ p }: { p: SampleProject }) {
  return (
    <Link href={`/work/${p.slug}`} style={{ textDecoration: 'none' }} className="stack">
      <Photo tone={p.tone[1]} label={`After: ${p.title}`} />
      <div style={{ marginTop: 12 }}>
        <p className="eyebrow">{typeLabel[p.type]} · {townBySlug(p.town)?.name}</p>
        <h3 style={{ marginTop: 6 }}>{p.title}</h3>
        <p className="muted" style={{ marginTop: 4 }}>{p.size}</p>
      </div>
    </Link>
  );
}

export { typeLabel };
