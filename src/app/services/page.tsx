import { PageHead } from '@/components/PageHead';
import Link from 'next/link';
import type { Metadata } from 'next';
import { services } from '@/content/services';
import { Photo } from '@/components/Photo';
import { ProjectImage } from '@/components/ProjectCard';
import { getPublicProjects } from '@/lib/publicProjects';
import { coverPhoto } from '../../../shared/projects';

export const revalidate = 60;

export const metadata: Metadata = { title: 'Services' };

export default async function ServicesPage() {
  const projects = await getPublicProjects();
  const photoFor = (slug: string) => { const p = projects.find((x) => x.services?.includes(slug)); return p ? coverPhoto(p) : undefined; };
  return (
    <>
    <PageHead title="Painting services" lede={<>Residential and light commercial painting around Holland, Sturbridge, Brimfield and nearby towns.</>} />
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '20px' } as React.CSSProperties}>
        <div className="grid grid-3" style={{ marginTop: 32 }}>
          {services.map((s, i) => (
            <Link key={s.slug} href={`/services/${s.slug}`} style={{ textDecoration: 'none' }} className="stack">
              {photoFor(s.slug) ? <ProjectImage src={photoFor(s.slug)!.srcSm ?? photoFor(s.slug)!.src} alt={s.name} ratio="3 / 2" /> : <Photo tone={['#9fb2c9', '#3d5778', '#d9e2ee', '#6f849f', '#c3cfdf'][i % 5]} label={`${s.name}: photo coming soon`} ratio="3 / 2" />}
              <h3 style={{ marginTop: 12 }}>{s.name}</h3>
              <p className="muted">{s.short}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
    </>
  );
}
