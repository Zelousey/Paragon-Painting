import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { sampleProjects } from '@/content/projects';
import { townBySlug } from '@/content/towns';
import { BeforeAfter } from '@/components/BeforeAfter';
import { typeLabel } from '@/components/ProjectCard';

export function generateStaticParams() {
  return sampleProjects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = sampleProjects.find((x) => x.slug === slug);
  return p ? { title: p.title } : {};
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = sampleProjects.find((x) => x.slug === slug);
  if (!p) notFound();
  const town = townBySlug(p.town);
  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '24px' } as React.CSSProperties}>
        <p className="eyebrow"><Link href="/work">Our work</Link> / {typeLabel[p.type]}</p>
        <h1>{p.title}</h1>
        <BeforeAfter before={p.tone[0]} after={p.tone[1]} label="Sample image. Drag to compare before and after." />
        <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 20, margin: 0, borderTop: '1px solid var(--line)', paddingTop: 20 }}>
          <div><dt className="eyebrow">Town</dt><dd style={{ margin: 0 }}><Link href={`/areas/${p.town}`}>{town?.name}, MA</Link></dd></div>
          <div><dt className="eyebrow">Work</dt><dd style={{ margin: 0 }}>{typeLabel[p.type]}</dd></div>
          <div><dt className="eyebrow">Size</dt><dd style={{ margin: 0 }}>{p.size}</dd></div>
          <div><dt className="eyebrow">Completed</dt><dd style={{ margin: 0 }}>{p.completed}</dd></div>
        </dl>
        <p className="lede">{p.summary}</p>
        <p className="muted">Customer review: shown here when the customer has left one and agreed to publish it.</p>
        <div className="btn-row"><Link href={`/estimate?type=${p.type}`} className="btn btn-primary">Get an estimate for a similar project</Link></div>
      </div>
    </section>
  );
}
