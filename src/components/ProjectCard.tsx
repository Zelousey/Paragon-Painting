import Link from 'next/link';
import { townBySlug } from '@/content/towns';
import { coverPhoto, type PublicProject } from '../../shared/projects';

const typeLabel: Record<string, string> = { interior: 'Interior', exterior: 'Exterior', cabinets: 'Cabinets', trim: 'Trim & doors', commercial: 'Commercial', other: 'Specialty' };

export function ProjectImage({ src, srcSm, sizes = '(max-width: 700px) 100vw, 600px', alt, ratio = '4 / 3', priority }: { src: string; srcSm?: string; sizes?: string; alt: string; ratio?: string; priority?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      srcSet={srcSm && srcSm !== src ? `${srcSm} 640w, ${src} 1600w` : undefined}
      sizes={srcSm && srcSm !== src ? sizes : undefined}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      style={{ width: '100%', aspectRatio: ratio, objectFit: 'cover', display: 'block', borderRadius: 'var(--radius)', background: 'var(--paper-2)' }}
    />
  );
}

export function ProjectCard({ p }: { p: PublicProject }) {
  const cover = coverPhoto(p);
  const town = p.townSlug ? townBySlug(p.townSlug)?.name : null;
  return (
    <Link href={`/work/${p.slug}`} style={{ textDecoration: 'none' }} className="stack">
      {cover && <ProjectImage src={cover.srcSm ?? cover.src} alt={cover.caption || p.title} />}
      <div style={{ marginTop: 12 }}>
        <p className="eyebrow">{typeLabel[p.type]}{town ? ` · ${town}` : ''}</p>
        <h3 style={{ marginTop: 6 }}>{p.title}</h3>
        {p.size && <p className="muted" style={{ marginTop: 4 }}>{p.size}</p>}
      </div>
    </Link>
  );
}

export { typeLabel };
