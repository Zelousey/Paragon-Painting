import type { Metadata } from 'next';
import { PageHead } from '@/components/PageHead';
import { ColorTool } from './ColorTool';

export const metadata: Metadata = {
  title: 'See it in a new color',
  description: 'Take a photo of your house, room or deck and try Sherwin-Williams colors on it before you paint.',
};

export default function ColorsPage() {
  return (
    <>
      <PageHead title="See it in a new color" lede={<>Take a photo of your house, a room or your deck, tap the surface, and try Sherwin-Williams colors on it. When you find one you like, carry it straight into your estimate.</>} />
      <section className="section">
        <div className="wrap">
          <ColorTool />
        </div>
      </section>
    </>
  );
}
