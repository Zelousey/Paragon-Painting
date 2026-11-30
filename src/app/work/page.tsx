import type { Metadata } from 'next';
import { getPublicProjects } from '@/lib/publicProjects';
import { WorkGallery } from './WorkGallery';

export const metadata: Metadata = { title: 'Our work' };
export const revalidate = 60;

export default async function WorkPage() {
  const projects = await getPublicProjects();
  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '20px' } as React.CSSProperties}>
        <p className="eyebrow">Portfolio</p>
        <h1>Our work</h1>
        <p className="lede">Projects our crew has completed: decks, docks, porches, interiors and commercial spaces.</p>
        <WorkGallery projects={projects} />
      </div>
    </section>
  );
}
