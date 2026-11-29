import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { services, serviceBySlug } from '@/content/services';
import { sampleProjects } from '@/content/projects';
import { Photo } from '@/components/Photo';
import { ProjectCard } from '@/components/ProjectCard';

export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = serviceBySlug((await params).slug);
  return s ? { title: s.name, description: s.short } : {};
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const s = serviceBySlug((await params).slug);
  if (!s) notFound();
  const related = sampleProjects.filter((p) => p.type === s.type).slice(0, 3);
  return (
    <>
      <section className="section">
        <div className="wrap grid grid-2" style={{ alignItems: 'center' }}>
          <div className="stack" style={{ '--gap': '20px' } as React.CSSProperties}>
            <p className="eyebrow"><Link href="/services">Services</Link> / {s.name}</p>
            <h1>{s.name}</h1>
            <p className="lede">{s.intro}</p>
            <div className="btn-row">
              <Link href={`/estimate?type=${s.type}`} className="btn btn-primary">Get an estimate</Link>
              <Link href="/work" className="btn">See projects</Link>
            </div>
          </div>
          <Photo tone="#6f7c72" label={`${s.name}: project photo`} />
        </div>
      </section>
      <section className="section">
        <div className="wrap grid grid-2">
          <div className="stack">
            <h2>What is included</h2>
            <ul>{s.includes.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
          <div className="stack">
            <h2>Good to know</h2>
            <ul>{s.goodToKnow.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
        </div>
      </section>
      {related.length > 0 && (
        <section className="section">
          <div className="wrap stack" style={{ '--gap': '28px' } as React.CSSProperties}>
            <h2>Recent {s.name.toLowerCase()} projects</h2>
            <div className="grid grid-3">{related.map((p) => <ProjectCard key={p.slug} p={p} />)}</div>
          </div>
        </section>
      )}
    </>
  );
}
