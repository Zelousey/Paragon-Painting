import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RollerLoader } from '@/components/RollerLoader';
import { Join } from './Join';

export const metadata: Metadata = { title: 'Join the Paragon Painting dashboard', robots: { index: false } };

export default function JoinPage() {
  return (
    <section className="section">
      <div className="wrap" style={{ maxWidth: 560 }}>
        <Suspense fallback={<RollerLoader />}><Join /></Suspense>
      </div>
    </section>
  );
}
