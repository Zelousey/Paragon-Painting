import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { towns, townBySlug } from '@/content/towns';
import { sampleProjects } from '@/content/projects';
import { services } from '@/content/services';
import { ProjectCard } from '@/components/ProjectCard';

export function generateStaticParams() {
  return towns.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = townBySlug((await params).slug);
  return t ? { title: `House painters in ${t.name}, MA` } : {};
}

export default async function TownPage({ params }: { params: Promise<{ slug: string }> }) {
  const t = townBySlug((await params).slug);
  if (!t) notFound();
  const local = sampleProjects.filter((p) => p.town === t.slug);
  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '20px' } as React.CSSProperties}>
        <p className="eyebrow"><Link href="/areas">Areas</Link> / {t.name}</p>
        <h1>Painting in {t.name}, MA</h1>
        <p className="lede">
          {t.tier === 'base' ? 'Holland is home: our crew is based here.' : `${t.name} is within our regular service area from Holland.`} Draft text: each town page gets real local projects and reviews before launch.
        </p>
        <div className="btn-row"><Link href="/estimate" className="btn btn-primary">Get an estimate in {t.name}</Link></div>
        <h2 style={{ marginTop: 40 }}>{local.length ? `Projects in ${t.name}` : 'Services available here'}</h2>
        {local.length ? (
          <div className="grid grid-3">{local.map((p) => <ProjectCard key={p.slug} p={p} />)}</div>
        ) : (
          <ul>{services.map((s) => <li key={s.slug}><Link href={`/services/${s.slug}`}>{s.name}</Link></li>)}</ul>
        )}
      </div>
    </section>
  );
}
