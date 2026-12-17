import type { Metadata } from 'next';
import Link from 'next/link';
import { getPublicReviews } from '@/lib/publicReviews';
import { ReviewsSection } from '@/components/Reviews';

export const revalidate = 60;
export const metadata: Metadata = { title: 'Reviews', description: 'What Paragon Painting customers say about their projects.' };

export default async function ReviewsPage() {
  const reviews = await getPublicReviews();
  if (!reviews.length) {
    return (
      <section className="section"><div className="wrap stack">
        <h1>Reviews</h1>
        <p>Reviews from our customers will appear here.</p>
        <p><Link className="btn btn-primary" href="/estimate">Get an estimate</Link></p>
      </div></section>
    );
  }
  return <ReviewsSection reviews={reviews} max={200} more={false} page />;
}
