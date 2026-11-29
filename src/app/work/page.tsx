import type { Metadata } from 'next';
import { WorkGallery } from './WorkGallery';

export const metadata: Metadata = { title: 'Our work' };

export default function WorkPage() {
  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '20px' } as React.CSSProperties}>
        <p className="eyebrow">Portfolio</p>
        <h1>Our work</h1>
        <p className="lede">Completed projects, filed by type and town. Draft: these are sample entries until our own photos are added.</p>
        <WorkGallery />
      </div>
    </section>
  );
}
