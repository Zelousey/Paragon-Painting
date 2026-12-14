import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { townBySlug } from '@/content/towns';
import { BeforeAfter } from '@/components/BeforeAfter';
import { ProjectImage, typeLabel } from '@/components/ProjectCard';
import { getProjectBySlug } from '@/lib/publicProjects';
import { beforeAfterPair, starterProjects } from '../../../../shared/projects';

export const revalidate = 60;
export const dynamicParams = true; // projects added in the dashboard get pages too

export function generateStaticParams() {
  return starterProjects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getProjectBySlug((await params).slug);
  return p ? { title: p.title, description: p.summary.slice(0, 160) } : {};
}

function monthLabel(ym: string) {
  const [y, m] = ym.split('-').map(Number);
  return y && m ? new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : '';
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getProjectBySlug((await params).slug);
  if (!p) notFound();
  const town = p.townSlug ? townBySlug(p.townSlug) : null;
  const pair = beforeAfterPair(p);
  const rest = p.photos.filter((x) => x !== pair?.before && x !== pair?.after);
  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '24px' } as React.CSSProperties}>
        <p className="eyebrow"><Link href="/work">Our work</Link> / {typeLabel[p.type]}</p>
        <h1>{p.title}</h1>
        {pair && <div style={{ maxWidth: 720 }}><BeforeAfter before={pair.before.src} after={pair.after.src} beforeSm={pair.before.srcSm} afterSm={pair.after.srcSm} label="Drag to compare before and after." /></div>}
        <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 20, margin: 0, borderTop: '1px solid var(--line)', paddingTop: 20 }}>
          {town && <div><dt className="eyebrow">Town</dt><dd style={{ margin: 0 }}><Link href={`/areas/${town.slug}`}>{town.name}, MA</Link></dd></div>}
          <div><dt className="eyebrow">Work</dt><dd style={{ margin: 0 }}>{typeLabel[p.type]}</dd></div>
          {p.size && <div><dt className="eyebrow">Size</dt><dd style={{ margin: 0 }}>{p.size}</dd></div>}
          {p.completed && <div><dt className="eyebrow">Completed</dt><dd style={{ margin: 0 }}>{monthLabel(p.completed)}</dd></div>}
        </dl>
        <p className="lede">{p.summary}</p>
        {rest.length > 0 && (
          <div className="grid grid-2">
            {rest.map((ph) => (
              <figure key={ph.src} style={{ margin: 0 }}>
                <ProjectImage src={ph.src} srcSm={ph.srcSm} alt={ph.caption || p.title} ratio="3 / 4" />
                {ph.caption && <figcaption className="muted" style={{ marginTop: 8, fontSize: '0.92rem' }}>{ph.caption}</figcaption>}
              </figure>
            ))}
          </div>
        )}
        <div className="btn-row"><Link href={`/estimate?type=${p.type}`} className="btn btn-primary">Get an estimate for a similar project</Link></div>
      </div>
    </section>
  );
}
