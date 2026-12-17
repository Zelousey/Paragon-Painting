import Link from 'next/link';
import { averageRating, type PublicReview } from '../../shared/reviews';
import styles from './Reviews.module.css';

const Stars = ({ n }: { n: number }) => <span className={styles.stars} role="img" aria-label={`${n} out of 5 stars`}>{'★'.repeat(n)}<span className={styles.off}>{'★'.repeat(5 - n)}</span></span>;

/** Real, approved customer reviews only. Renders nothing when there are none. */
export function ReviewsSection({ reviews, max = 3, more = true, page = false }: { reviews: PublicReview[]; max?: number; more?: boolean; page?: boolean }) {
  const H = page ? 'h1' : 'h2';
  if (!reviews.length) return null;
  const avg = averageRating(reviews);
  return (
    <section data-reveal className={styles.sec} aria-labelledby="reviews-h">
      <div className="wrap">
        <p className="eyebrow">Reviews</p>
        <H id="reviews-h">What customers say</H>
        <p className={styles.avg}><Stars n={Math.round(avg)} /> <strong>{avg.toFixed(1)}</strong> from {reviews.length} review{reviews.length === 1 ? '' : 's'}</p>
        <div className={styles.grid}>
          {reviews.slice(0, max).map((r) => (
            <figure key={r.id} className={styles.card}>
              <Stars n={r.rating} />
              <blockquote>“{r.text}”</blockquote>
              <figcaption>{r.name}{r.town ? `, ${r.town}` : ''}</figcaption>
            </figure>
          ))}
        </div>
        {more && reviews.length > max && <p style={{ marginTop: 18 }}><Link href="/reviews">Read all {reviews.length} reviews</Link></p>}
      </div>
    </section>
  );
}
