import Link from 'next/link';
import type { Metadata } from 'next';
import { credentials, mainPhone } from '@/content/site';
import { PageHead } from '@/components/PageHead';

export const metadata: Metadata = { title: 'About' };

// Owner, 2026-12-15: no photos on this page; just who we are and the facts.
const FACTS = [
  { big: '20+', label: 'years painting homes and businesses' },
  { big: '3', label: 'person crew: the people who quote your job paint it' },
  { big: '40 min', label: 'from our base in Holland, MA: Central Mass and nearby towns' },
];

export default function AboutPage() {
  return (
    <>
      <PageHead title="About Paragon Painting" lede="A local painting and power washing crew from Holland, Massachusetts, in business for more than 20 years." />
      <section className="section" data-reveal>
        <div className="wrap">
          <ul className="about-facts">
            {FACTS.map((f) => (
              <li key={f.big}><strong>{f.big}</strong><span>{f.label}</span></li>
            ))}
          </ul>
        </div>
      </section>
      <section className="section" data-reveal>
        <div className="wrap grid grid-2" style={{ alignItems: 'start' }}>
          <div className="stack">
            <h2>Who we are</h2>
            <p>Paragon is a three-person crew that has been painting houses across Central Massachusetts for more than 20 years. We’re small on purpose: the same people who look at your project are the ones on the ladders, so nothing gets lost between the estimate and the work.</p>
            <p>We’d rather give you an honest start date than rush a job. Every project gets proper prep, two finish coats as standard and a clean site at the end of every day.</p>
          </div>
          <div className="stack">
            <h2>What we do</h2>
            <ul className="about-list">
              <li>Interior and exterior painting</li>
              <li>Cabinet painting and refinishing</li>
              <li>Trim, doors and ceilings</li>
              <li>Deck, porch and fence staining</li>
              <li>Drywall repair</li>
              <li>Power washing</li>
              <li>Smaller commercial jobs</li>
            </ul>
            {credentials.length > 0 && <ul className="muted" style={{ paddingLeft: 18, margin: 0 }}>{credentials.map((c) => <li key={c}>{c}</li>)}</ul>}
          </div>
        </div>
      </section>
      <section className="section" data-reveal>
        <div className="wrap grid grid-3">
          <div className="stack"><h3>Careful prep</h3><p className="muted">We protect floors, furniture and landscaping, and we scrape, sand and prime properly before any paint goes on.</p></div>
          <div className="stack"><h3>Older homes</h3><p className="muted">Homes built before 1978 may have lead paint. Tell us when your home was built and we’ll plan the work around it.</p></div>
          <div className="stack"><h3>Easy to reach</h3><p className="muted">Call or text {mainPhone.display}, or send a few photos for an estimate. You’ll hear back from us, not a call center.</p></div>
        </div>
      </section>
      <section className="section">
        <div className="wrap btn-row"><Link className="btn btn-primary" href="/estimate">Get an estimate</Link><Link className="btn" href="/careers">Work with us</Link></div>
      </section>
    </>
  );
}
