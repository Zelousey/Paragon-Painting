import type { Metadata } from 'next';
import { Logo, AppIcon } from '@/components/Brand';

export const metadata: Metadata = { title: 'Brand marks', robots: { index: false, follow: false } };

// Internal page for checking the logos at different sizes. Not linked from the site.
export default function BrandPage() {
  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '32px' } as React.CSSProperties}>
        <h1>Brand marks (draft)</h1>
        <div className="stack"><p className="eyebrow">Logo</p><Logo height={120} /></div>
        <div className="stack" style={{ background: 'var(--navy)', padding: 24 }}><Logo height={90} tone="dark" /></div>
        <div className="stack"><p className="eyebrow">Header size</p><Logo height={90} /></div>
        <div className="stack"><p className="eyebrow">App icon</p><div style={{ display: 'flex', gap: 24, alignItems: 'end' }}><AppIcon size={180} /><AppIcon size={64} /><AppIcon size={32} /><AppIcon size={16} /><AppIcon size={64} tone="dark" /></div></div>
      </div>
    </section>
  );
}
