import Link from 'next/link';
import { mainPhone } from '@/content/site';
import { BeforeAfter } from '@/components/BeforeAfter';
import { IconArrow, IconCalc, IconHouse, IconPhone, serviceIcon } from '@/components/Icons';
import { getShowcaseProjects } from '@/lib/publicProjects';
import { getPublicReviews } from '@/lib/publicReviews';
import { ReviewsSection } from '@/components/Reviews';
import { ServiceAreaMap } from '@/components/ServiceAreaMap';
import { towns } from '@/content/towns';
import { PORTFOLIO_NOTE } from '@/content/site';
import { beforeAfterPair, HOME_WORK_SLUGS } from '../../shared/projects';
import styles from './home.module.css';

export const revalidate = 60; // portfolio edits in the dashboard show up within a minute

// The eight services shown in the strip under the hero (owner's layout, 2026-12-10).
const strip = [
  { slug: 'interior-painting', label: 'Interior Painting' },
  { slug: 'exterior-painting', label: 'Exterior Painting' },
  { slug: 'cabinet-painting', label: 'Cabinet Refinishing' },
  { slug: 'decks-and-fences', label: 'Deck & Fence Staining' },
  { slug: 'drywall-repair', label: 'Drywall Repair & Painting' },
  { slug: 'commercial-painting', label: 'Commercial Painting' },
  { slug: 'power-washing', label: 'Power Washing' },
  { slug: 'specialty', label: 'Other Specialty Work' },
];

export default async function Home() {
  const [projects, reviews] = await Promise.all([getShowcaseProjects(), getPublicReviews()]);
  // The owner's real before/after photos: the chosen three first, then featured ones.
  const pick = (slug: string) => HOME_WORK_SLUGS.indexOf(slug) === -1 ? 99 : HOME_WORK_SLUGS.indexOf(slug);
  const pairs = projects
    .map((p) => ({ p, pair: beforeAfterPair(p) }))
    .filter((x): x is { p: typeof x.p; pair: NonNullable<typeof x.pair> } => !!x.pair)
    .sort((a, b) => pick(a.p.slug) - pick(b.p.slug) || Number(!!b.p.featured) - Number(!!a.p.featured))
    .slice(0, 3);

  return (
    <>
      <section className={styles.hero} aria-labelledby="hero-h">
        <picture>
          <source media="(max-width: 700px)" srcSet="/home/hero-painter-sm.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.heroImg} src="/home/hero-painter.webp" alt="A Paragon painter brushing trim on a grey-sided house" fetchPriority="high" />
        </picture>
        <div className={`wrap ${styles.heroInner}`}>
          <h1 id="hero-h" className={styles.heroH}>Quality You Can See.<br /> Craftsmanship You Can Trust.</h1>
          <p className={styles.heroLede}>Interior, exterior, cabinets, decks and power washing across Central Mass. Start with a few photos from your phone.</p>
          <div className={styles.heroBtns}>
            <Link href="/estimate" className={`${styles.pill} ${styles.pillBlue}`}><IconCalc /> Get an Estimate</Link>
            <a href={`tel:${mainPhone.tel}`} className={`${styles.pill} ${styles.pillOutline}`}><IconPhone /> Call {mainPhone.display}</a>
          </div>
        </div>
      </section>

      <section data-reveal className={styles.services} aria-labelledby="svc-h">
        <div className="wrap">
          <p className={styles.label}><span>Our Services</span></p>
          <h2 id="svc-h" className={styles.svcH}>Quality painting services for your home or business.</h2>
          <ul className={styles.svcList}>
            {strip.map((s) => {
              const Icon = serviceIcon[s.slug];
              return (
                <li key={s.slug}>
                  <Link href={`/services/${s.slug}`}>
                    <Icon size={34} />
                    <span>{s.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section data-reveal className={styles.work} aria-labelledby="work-h">
        <div className="wrap">
          <div className={styles.workHead}>
            <div className={styles.workText}>
              <p className={styles.kicker}>Our Work</p>
              <h2 id="work-h">Our own before and after photos</h2>
              <p>Decks, docks, porches, interiors and commercial spaces, all photographed on real jobs. Drag each photo to compare.</p>
            </div>
            <Link href="/work" className={`${styles.pill} ${styles.pillBlue} ${styles.pillSm}`}>View More Projects <IconArrow /></Link>
          </div>
          <ul className={styles.workPhotos}>
            {pairs.map(({ p, pair }) => (
              <li key={p.slug}>
                <BeforeAfter before={pair.before.src} after={pair.after.src} beforeSm={pair.before.srcSm} afterSm={pair.after.srcSm}
                  sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 440px" label={`${p.title}. Drag to compare.`} ratio="4 / 3" />
                <p className={styles.workTitle}>{p.title}</p>
              </li>
            ))}
          </ul>
          <p className={styles.growing}>{PORTFOLIO_NOTE}</p>
        </div>
      </section>

      <ReviewsSection reviews={reviews} />

      <section data-reveal className={styles.colorSec} aria-labelledby="color-h">
        <div className={`wrap ${styles.colorGrid}`}>
          <div className={styles.workText}>
            <p className={styles.kicker}>Color Tool</p>
            <h2 id="color-h">See your house in a new color</h2>
            <p>Send a photo of your house, deck or room, pick Sherwin-Williams colors, and see it freshly painted in seconds.</p>
            <Link href="/colors" className={`${styles.pill} ${styles.pillBlue} ${styles.pillSm}`}>Try the Color Tool <IconArrow /></Link>
          </div>
          <Link href="/colors" className={styles.colorDemo} aria-label="Open the color tool">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/examples/exterior-painting/after-sm.webp" alt="" loading="lazy" />
            <span className={styles.colorChips} aria-hidden="true">
              {['#2F3D4C', '#90A0A6', '#ACAD97', '#D1CBC1', '#9F4442'].map((c) => <span key={c} style={{ background: c }} />)}
            </span>
          </Link>
        </div>
      </section>

      <section data-reveal className={styles.mapSec} aria-labelledby="map-h">
        <div className={`wrap ${styles.mapGrid}`}>
          <div className={styles.workText}>
            <p className={styles.kicker}>Service Area</p>
            <h2 id="map-h">Central Massachusetts, from our base in Holland</h2>
            <p>We work in {towns.length} towns within about 40 minutes, from Wilbraham and Palmer to Spencer, Oxford and Webster. Select a town on the map to learn more.</p>
            <Link href="/areas" className={`${styles.pill} ${styles.pillOutlineDark} ${styles.pillSm}`}>All Towns We Serve <IconArrow /></Link>
          </div>
          <ServiceAreaMap projects={projects} compact />
        </div>
      </section>

      <section data-reveal className={styles.band} aria-label="Get an estimate">
        <div className={`wrap ${styles.bandInner}`}>
          <IconHouse size={64} className={styles.bandIcon} />
          <p>Residential and light commercial painting around Holland, Sturbridge, Brimfield and nearby towns.</p>
          <Link href="/estimate" className={`${styles.pill} ${styles.pillBlue}`}>Get an Estimate <IconArrow /></Link>
        </div>
      </section>
    </>
  );
}
