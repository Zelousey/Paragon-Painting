import type { Metadata } from 'next';
import { Suspense } from 'react';
import { EstimateForm } from './EstimateForm';
import { RollerLoader } from '@/components/RollerLoader';

export const metadata: Metadata = { title: 'Get an estimate', description: 'Send photos of your project from your phone and get a written painting estimate.' };

export default function EstimatePage() {
  return (
    <section className="section" style={{ paddingTop: 40 }}>
      <div className="wrap" style={{ maxWidth: 1080 }}>
        <Suspense fallback={<RollerLoader />}>
          <EstimateForm />
        </Suspense>
      </div>
    </section>
  );
}
