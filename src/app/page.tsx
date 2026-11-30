import Link from 'next/link';
import { services } from '@/content/services';
import { towns } from '@/content/towns';
import { site, mainPhone, credentials } from '@/content/site';
import { BeforeAfter } from '@/components/BeforeAfter';
import { ProjectCard, ProjectImage } from '@/components/ProjectCard';
import { getPublicProjects } from '@/lib/publicProjects';
import { beforeAfterPair, coverPhoto } from '../../shared/projects';

export const revalidate = 60; // portfolio edits in the dashboard show up within a minute
import { ServiceAreaMap } from '@/components/ServiceAreaMap';
import styles from './home.module.css';

const steps = [
  { n: '01', t: 'Send photos', d: 'Choose the project, take a few pictures with your phone and answer a handful of questions. About five minutes.' },
  { n: '02', t: 'A person reviews them', d: 'We look at every photo ourselves. If we need a closer look, we will ask for more pictures or arrange a visit.' },
  { n: '03', t: 'Get a written quote', d: 'Clear scope, options and price in writing. Nothing is final until you have reviewed and accepted it.' },
  { n: '04', t: 'We paint, you check', d: 'Scheduled for a date we can actually keep, finished with a walkthrough together.' },
];

// SAMPLE reviews, placeholders only. Real reviews are tied to completed projects.
const reviews = [
  { q: 'Placeholder review: real customer reviews, each linked to its project, appear here.', who: 'Sample customer', town: 'Sturbridge' },
  { q: 'Placeholder review: we only publish feedback from customers whose project we completed.', who: 'Sample customer', town: 'Brimfield' },
  { q: 'Placeholder review: one review per finished job, never edited by us.', who: 'Sample customer', town: 'Monson' },
];

export default async function Home() {
  const projects = await getPublicProjects();
  const withPair = projects.filter((p) => beforeAfterPair(p));
  const featured = withPair.find((p) => p.featured) ?? withPair[0] ?? projects[0];
  const pair = featured ? beforeAfterPair(featured) : null;
  const hero = projects.find((p) => p.featured && p !== featured) ?? featured;
  const heroPhoto = hero ? coverPhoto(hero) : undefined;
  const more = projects.filter((p) => p !== featured).slice(0, 2);
  return (
    <>
      <section className={styles.hero}>
        <div className={`wrap ${styles.heroGrid}`}>
          <div className={styles.heroText}>
            <p className="eyebrow">Painting &amp; power washing · Holland, MA and nearby towns</p>
            <h1>Painting done carefully, the way you would do it yourself.</h1>
            <p className="lede">Interior, exterior and cabinet painting from a local crew. Start with a few photos from your phone. A person reviews every request.</p>
            <div className="btn-row">
              <Link href="/estimate" className="btn btn-primary">Get an estimate</Link>
              <Link href="/work" className="btn">View our work</Link>
            </div>
            <ul className={styles.trust}>
              <li>Based in Holland, MA</li>
              <li>Painting &amp; power washing</li>
              <li>Call <a href={`tel:${mainPhone.tel}`}>{mainPhone.display}</a></li>
              {credentials.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </div>
          {heroPhoto && <div className={styles.heroPhoto}><ProjectImage src={heroPhoto.src} alt={`${hero!.title}: ${heroPhoto.caption}`} ratio="4 / 5" priority /></div>}
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className={styles.headRow}>
            <div className="stack">
              <p className="eyebrow">Services</p>
              <h2>What we paint</h2>
            </div>
            <Link href="/services">All services →</Link>
          </div>
          <ul className={styles.services}>
            {services.map((s) => (
              <li key={s.slug}>
                <Link href={`/services/${s.slug}`}>
                  <h3>{s.name}</h3>
                  <p className="muted">{s.short}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section">
        <div className={`wrap grid grid-2 ${styles.alignCenter}`}>
          {pair && <BeforeAfter before={pair.before.src} after={pair.after.src} label={`${featured.title}. Drag to compare.`} />}
          <div className="stack" style={{ '--gap': '20px' } as React.CSSProperties}>
            <p className="eyebrow">Before & after</p>
            <h2>Real projects, photographed before and after.</h2>
            <p className="lede">Our own photos from real jobs: decks, docks, porches, interiors and commercial spaces.</p>
            <div className="grid grid-3" style={{ marginTop: 24 }}>
              {more.map((p) => <ProjectCard key={p.slug} p={p} />)}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap stack" style={{ '--gap': '24px' } as React.CSSProperties}>
          <div className={styles.headRow}>
            <div className="stack">
              <p className="eyebrow">Project map</p>
              <h2>Where we have painted</h2>
            </div>
            <p className="muted">{towns.length} towns within about 40 minutes of Holland</p>
          </div>
          <ServiceAreaMap projects={projects} />
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <p className="eyebrow">How it works</p>
          <h2 style={{ marginTop: 12 }}>From photos to a finished room</h2>
          <ol className={styles.steps}>
            {steps.map((s) => (
              <li key={s.n}>
                <span className={styles.stepN}>{s.n}</span>
                <h3>{s.t}</h3>
                <p className="muted">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <p className="eyebrow">Reviews</p>
          <h2 style={{ marginTop: 12 }}>From customers whose homes we painted</h2>
          <div className={`grid grid-3 ${styles.reviews}`}>
            {reviews.map((r, i) => (
              <blockquote key={i}>
                <p>“{r.q}”</p>
                <footer className="muted">{r.who}, {r.town}</footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      <section className={`section ${styles.final}`}>
        <div className="wrap stack" style={{ '--gap': '20px' } as React.CSSProperties}>
          <h2>Planning a project?</h2>
          <p className="lede">Send a few photos. We will reply with next steps, usually within two business days.</p>
          <div className="btn-row">
            <Link href="/estimate" className="btn btn-primary">Get an estimate</Link>
            <a href={`tel:${mainPhone.tel}`} className="btn">Call {mainPhone.display}</a>
          </div>
        </div>
      </section>
    </>
  );
}
