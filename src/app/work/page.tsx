import { PageHead } from '@/components/PageHead';
import { PORTFOLIO_NOTE } from '@/content/site';
import type { Metadata } from 'next';
import { getPublicProjects } from '@/lib/publicProjects';
import { WorkGallery } from './WorkGallery';

export const metadata: Metadata = { title: 'Our work' };
export const revalidate = 60;

export default async function WorkPage() {
  const projects = await getPublicProjects();
  return (
    <>
    <PageHead title="Our work" lede={<>Projects our crew has completed: decks, docks, porches, interiors and commercial spaces.</>} />
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '20px' } as React.CSSProperties}>
        <p style={{ padding: '14px 18px', borderLeft: '3px solid var(--brand-blue)', background: '#eef3fa', maxWidth: 820 }}>{PORTFOLIO_NOTE}</p>
        <WorkGallery projects={projects} />
      </div>
    </section>
    </>
  );
}
