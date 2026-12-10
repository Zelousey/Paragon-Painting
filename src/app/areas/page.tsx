import { PageHead } from '@/components/PageHead';
import Link from 'next/link';
import type { Metadata } from 'next';
import { towns } from '@/content/towns';
import { ServiceAreaMap } from '@/components/ServiceAreaMap';
import { getPublicProjects } from '@/lib/publicProjects';

export const revalidate = 60;

export const metadata: Metadata = { title: 'Areas we serve' };

export default async function AreasPage() {
  const projects = await getPublicProjects();
  return (
    <>
    <PageHead title="Towns we serve" lede={<>We are based in Holland and work in towns within about 40 minutes. Not sure if you are in range? Send your request anyway and we will tell you.</>} />
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '20px' } as React.CSSProperties}>
        <ServiceAreaMap projects={projects} />
        <ul style={{ columns: '3 180px', padding: 0, listStyle: 'none', marginTop: 32 }}>
          {towns.map((t) => (
            <li key={t.slug} style={{ padding: '6px 0' }}><Link href={`/areas/${t.slug}`}>Painting in {t.name}</Link></li>
          ))}
        </ul>
      </div>
    </section>
    </>
  );
}
