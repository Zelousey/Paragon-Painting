import Link from 'next/link';
import { services } from '@/content/services';
import { towns } from '@/content/towns';
import { mainPhone, credentials } from '@/content/site';
import { BeforeAfter } from '@/components/BeforeAfter';
import { BrushStroke } from '@/components/BrushStroke';
import { ProjectCard } from '@/components/ProjectCard';
import { Reveal } from '@/components/Reveal';
import { ServiceAreaMap } from '@/components/ServiceAreaMap';
import { getPublicProjects } from '@/lib/publicProjects';
import { beforeAfterPair, coverPhoto } from '../../shared/projects';
import styles from './home.module.css';

export const revalidate = 60; // portfolio edits in the dashboard show up within a minute

const steps = [
  { t: 'Send photos', d: 'Pick the project, snap a few pictures with your phone and answer a handful of questions. About five minutes.' },
  { t: 'We look at every one', d: 'A real person reviews your photos. If we need a closer look, we ask for more pictures or stop by.' },
  { t: 'Get your estimate in writing', d: 'Clear scope, options and price. Nothing is final until you’ve read it and said yes.' },
  { t: 'We paint, you check', d: 'On a date we can actually keep, finished with a walkthrough together.' },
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
    <div className={`snapPage ${styles.page}`}>
      <Reveal className={`${styles.panel} ${styles.hero}`} aria-labelledby="hero-h">
        {heroPhoto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={styles.heroImg} src={heroPhoto.src} alt={`${hero!.title}: ${heroPhoto.caption}`} fetchPriority="high" />
        )}
        <div className={`wrap ${styles.heroInner}`}>
          <p className={styles.tape}>Local crew from Holland, MA</p>
          <h1 id="hero-h" className={styles.heroH}>Painting done carefully, the way you’d do it yourself.</h1>
          <BrushStroke className={styles.stroke} seed={11} />
          <p className={styles.heroLede}>Interior, exterior, cabinets, decks and power washing across Central Mass. Start with a few photos from your phone.</p>
          <div className="btn-row">
            <Link href="/estimate" className={`btn btn-primary ${styles.big}`}>Get an estimate</Link>
            <a href={`tel:${mainPhone.tel}`} className={`btn ${styles.ghost} ${styles.big}`}>Call {mainPhone.display}</a>
          </div>
          {credentials.length > 0 && <ul className={styles.creds}>{credentials.map((c) => <li key={c}>{c}</li>)}</ul>}
        </div>
      </Reveal>

      <Reveal className={`${styles.panel} ${styles.dark}`} aria-labelledby="svc-h">
        <div className="wrap">
          <div className={styles.head}>
            <h2 id="svc-h">What we paint</h2>
            <BrushStroke className={styles.stroke} seed={3} />
          </div>
          <ul className={styles.services}>
            {services.map((s) => (
              <li key={s.slug}>
                <Link href={`/services/${s.slug}`}>
                  <span className={styles.svcName}>{s.name}</span>
                  <span className={styles.svcShort}>{s.short}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Reveal>

      <Reveal className={`${styles.panel} ${styles.light}`} aria-labelledby="ba-h">
        <div className={`wrap ${styles.split}`}>
          <div className={styles.baWrap}>
            {pair && <BeforeAfter before={pair.before.src} after={pair.after.src} label={`${featured.title}. Drag to compare.`} />}
            <p className={styles.tapeSmall}>Drag the handle</p>
          </div>
          <div className="stack" style={{ '--gap': '18px' } as React.CSSProperties}>
            <div className={styles.head}>
              <h2 id="ba-h">Our own before and after photos</h2>
              <BrushStroke className={styles.stroke} seed={5} />
            </div>
            <p className={styles.lede}>Decks, docks, porches, interiors and commercial spaces, all photographed on real jobs.</p>
            <div className={styles.cards}>{more.map((p) => <ProjectCard key={p.slug} p={p} />)}</div>
            <Link href="/work" className="btn">See all our work</Link>
          </div>
        </div>
      </Reveal>

      <Reveal className={`${styles.panel} ${styles.dark}`} aria-labelledby="how-h">
        <div className="wrap">
          <div className={styles.head}>
            <h2 id="how-h">From a few photos to a finished room</h2>
            <BrushStroke className={styles.stroke} seed={9} />
          </div>
          <ol className={styles.steps}>
            {steps.map((s, i) => (
              <li key={s.t}>
                <span className={styles.stepN} aria-hidden="true">{i + 1}</span>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </Reveal>

      <Reveal className={`${styles.panel} ${styles.light}`} aria-labelledby="map-h">
        <div className="wrap stack" style={{ '--gap': '24px' } as React.CSSProperties}>
          <div className={styles.headRow}>
            <div className={styles.head}>
              <h2 id="map-h">Where we’ve painted</h2>
              <BrushStroke className={styles.stroke} seed={13} />
            </div>
            <p className="muted">{towns.length} towns within about 40 minutes of Holland</p>
          </div>
          <ServiceAreaMap projects={projects} />
        </div>
      </Reveal>

      <Reveal className={`${styles.panel} ${styles.light} ${styles.reviewsPanel}`} aria-labelledby="rev-h">
        <div className="wrap">
          <div className={styles.head}>
            <h2 id="rev-h">From customers whose homes we painted</h2>
            <BrushStroke className={styles.stroke} seed={17} />
          </div>
          <div className={styles.reviews}>
            {reviews.map((r, i) => (
              <blockquote key={i}>
                <p>“{r.q}”</p>
                <footer>{r.who}, {r.town}</footer>
              </blockquote>
            ))}
          </div>
        </div>
      </Reveal>

      <Reveal className={`${styles.panel} ${styles.final}`} aria-labelledby="cta-h">
        <div className={`wrap ${styles.finalInner}`}>
          <h2 id="cta-h">Planning a project?</h2>
          <BrushStroke className={styles.stroke} seed={21} />
          <p className={styles.heroLede}>Send a few photos. We’ll reply with next steps, usually within two business days.</p>
          <div className="btn-row">
            <Link href="/estimate" className={`btn btn-primary ${styles.big}`}>Get an estimate</Link>
            <a href={`tel:${mainPhone.tel}`} className={`btn ${styles.ghost} ${styles.big}`}>Call {mainPhone.display}</a>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
