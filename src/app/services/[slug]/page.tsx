import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { services, serviceBySlug } from '@/content/services';
import { Photo } from '@/components/Photo';
import { ProjectCard, ProjectImage } from '@/components/ProjectCard';
import { getShowcaseProjects } from '@/lib/publicProjects';
import { coverPhoto } from '../../../../shared/projects';
import { EXAMPLE_NOTE, serviceExamples, serviceHeroExamples } from '@/content/examples';
import { ExamplePair } from '@/components/ExamplePair';

export const revalidate = 60;

const HERO_PROJECT: Record<string, string> = { 'interior-painting': 'office-accent-walls' };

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
  const all = await getShowcaseProjects();
  const related = all.filter((p) => p.services?.includes(s.slug)).slice(0, 3);
  // The owner picks some services' main picture (2026-12-16): interior painting shows the office accent walls.
  const heroProject = all.find((p) => p.slug === HERO_PROJECT[s.slug] && p.services?.includes(s.slug)) ?? related[0];
  const heroExample = serviceHeroExamples[s.slug];
  const heroPhoto = !heroExample && heroProject ? coverPhoto(heroProject) : undefined;
  const example = serviceExamples[s.slug];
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
          {heroExample ? (
            <figure style={{ margin: 0, display: 'grid', gap: 6 }}>
              <ProjectImage src={heroExample.src} srcSm={heroExample.srcSm} alt={`Example photo: ${heroExample.caption}`} ratio="4 / 3" priority />
              <figcaption className="muted" style={{ fontSize: '0.85rem' }}>Example photo. {EXAMPLE_NOTE.replace(/^Example photos showing the kind of result to expect\. /, '')}</figcaption>
            </figure>
          ) : heroPhoto ? <ProjectImage src={heroPhoto.src} srcSm={heroPhoto.srcSm} alt={`${s.name}: ${heroPhoto.caption}`} ratio="4 / 3" />
            : example ? <ExamplePair pair={example} name={s.name} />
            : <Photo tone="#6f849f" label={`${s.name}: photo coming soon`} />}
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
      {(heroPhoto || heroExample) && example && (
        <section className="section">
          <div className="wrap stack" style={{ '--gap': '20px', maxWidth: 860 } as React.CSSProperties}>
            <h2>What a typical {s.name.toLowerCase()} job looks like</h2>
            <ExamplePair pair={example} name={s.name} />
          </div>
        </section>
      )}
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
