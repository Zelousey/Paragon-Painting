import type { Metadata } from 'next';
import { VanLogo, AppIcon } from '@/components/Brand';
import { mainPhone } from '@/content/site';

export const metadata: Metadata = { title: 'Brand marks', robots: { index: false, follow: false } };

// Internal page for checking the logos at different sizes. Not linked from the site.
export default function BrandPage() {
  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '32px' } as React.CSSProperties}>
        <h1>Brand marks (draft)</h1>
        <div className="stack"><p className="eyebrow">Van logo</p><VanLogo size="lg" /></div>
        <div className="stack"><p className="eyebrow">With power washing and phone (signs, stickers)</p><VanLogo size="lg" phone={mainPhone.display.replace(/[()]/g, '').replace(' ', '-')} /></div>
        <div className="stack" style={{ background: 'var(--navy)', padding: 24 }}><VanLogo size="md" powerWashing /></div>
        <div className="stack"><p className="eyebrow">App icon</p><div style={{ display: 'flex', gap: 24, alignItems: 'end' }}><AppIcon size={180} /><AppIcon size={64} /><AppIcon size={32} /><AppIcon size={16} /></div></div>
      </div>
    </section>
  );
}
