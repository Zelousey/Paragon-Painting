import Link from 'next/link';
import type { Metadata } from 'next';
import { credentials } from '@/content/site';
import { ProjectImage } from '@/components/ProjectCard';
import { crewPhotos } from '../../../shared/projects';

export const metadata: Metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <>
      <section className="section">
        <div className="wrap grid grid-2" style={{ alignItems: 'center' }}>
          <div className="stack" style={{ '--gap': '20px' } as React.CSSProperties}>
            <p className="eyebrow">About</p>
            <h1>A small crew from Holland, MA</h1>
            <p className="lede">A local painting and power washing crew based in Holland, Massachusetts.</p>
            <p>We are a three-person crew. The people who quote your job are the people who paint it, and we would rather tell you a later start date than rush the work.</p>
          </div>
          <ProjectImage src={crewPhotos[0].src} srcSm={crewPhotos[0].srcSm} alt="Paragon crew" ratio="3 / 4" />
        </div>
      </section>
      <section className="section">
        <div className="wrap grid grid-3">
          {crewPhotos.slice(1).map((c, i) => <ProjectImage key={c.src} src={c.srcSm ?? c.src} alt={`Paragon crew ${i + 2}`} ratio="3 / 4" />)}
        </div>
      </section>
      <section className="section">
        <div className="wrap grid grid-3">
          <div className="stack"><h3>How we work</h3><p className="muted">Protect everything, prepare properly, two finish coats as standard, clean up every day.</p></div>
          <div className="stack"><h3>Older homes</h3><p className="muted">Homes built before 1978 may have lead paint. Tell us when your home was built and we will plan the work around it.</p></div>
          <div className="stack"><h3>Painting &amp; power washing</h3><p className="muted">Interior and exterior painting, cabinets, decks, drywall repair and power washing.</p>{credentials.length > 0 && <ul className="muted" style={{ paddingLeft: 18, margin: 0 }}>{credentials.map((c) => <li key={c}>{c}</li>)}</ul>}</div>
        </div>
      </section>
      <section className="section">
        <div className="wrap btn-row"><Link className="btn btn-primary" href="/estimate">Get an estimate</Link><Link className="btn" href="/careers">Work with us</Link></div>
      </section>
    </>
  );
}
