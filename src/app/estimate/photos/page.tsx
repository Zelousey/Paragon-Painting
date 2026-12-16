import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RollerLoader } from '@/components/RollerLoader';
import { AddPhotos } from './AddPhotos';

export const metadata: Metadata = { title: 'Add photos to your estimate', robots: { index: false } };

export default function AddPhotosPage() {
  return (
    <section className="section" style={{ paddingTop: 40 }}>
      <div className="wrap" style={{ maxWidth: 720 }}>
        <Suspense fallback={<RollerLoader />}><AddPhotos /></Suspense>
      </div>
    </section>
  );
}
