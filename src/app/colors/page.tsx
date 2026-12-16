import type { Metadata } from 'next';
import { PageHead } from '@/components/PageHead';
import { ColorTool } from './ColorTool';

export const metadata: Metadata = {
  title: 'See it in a new color',
  description: 'Send a photo of your house, deck or room, pick Sherwin-Williams colors and see it freshly painted before you decide.',
};

export default function ColorsPage() {
  return (
    <>
      <PageHead title="See it in a new color" lede={<>Send a photo of your house, deck or room, pick Sherwin-Williams colors for each part, and see it freshly painted. Then see your price.</>} />
      <section className="section">
        <div className="wrap">
          <ColorTool />
        </div>
      </section>
    </>
  );
}
