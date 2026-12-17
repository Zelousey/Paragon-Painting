import { PageHead } from '@/components/PageHead';
import Link from 'next/link';
import type { Metadata } from 'next';
import { tierLabel, towns, type Tier } from '@/content/towns';
import { ServiceAreaMap } from '@/components/ServiceAreaMap';
import { getShowcaseProjects } from '@/lib/publicProjects';

export const revalidate = 60;

export const metadata: Metadata = { title: 'Areas we serve' };

export default async function AreasPage() {
  const projects = await getShowcaseProjects();
  return (
    <>
    <PageHead title="Towns we serve" lede={<>We’re based in Holland and paint homes and businesses in the Massachusetts towns around it, up to about 40 minutes away.</>} />
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '20px' } as React.CSSProperties}>
        <ServiceAreaMap projects={projects} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 24, marginTop: 32 }}>
          {(['base', 'core', 'standard'] as Tier[]).map((tier) => (
            <div key={tier}>
              <h2 style={{ fontSize: '1.15rem', marginBottom: 10 }}>{tierLabel[tier]}</h2>
              <ul style={{ padding: 0, listStyle: 'none', margin: 0, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {towns.filter((t) => t.tier === tier).map((t) => (
                  <li key={t.slug}><Link href={`/areas/${t.slug}`} className="chip-link">{t.name}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="muted">All in Massachusetts. Just outside these towns? Send your request anyway and we’ll tell you honestly whether we can help.</p>
      </div>
    </section>
    </>
  );
}
