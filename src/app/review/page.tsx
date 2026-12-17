import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ReviewForm } from './ReviewForm';

export const metadata: Metadata = { title: 'Write a review', robots: { index: false, follow: false } };

export default function ReviewPage() {
  return (
    <section className="section">
      <div className="wrap" style={{ maxWidth: 640 }}>
        <Suspense fallback={null}><ReviewForm /></Suspense>
      </div>
    </section>
  );
}
