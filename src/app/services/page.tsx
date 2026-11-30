import Link from 'next/link';
import type { Metadata } from 'next';
import { services } from '@/content/services';
import { Photo } from '@/components/Photo';

export const metadata: Metadata = { title: 'Services' };

export default function ServicesPage() {
  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '20px' } as React.CSSProperties}>
        <p className="eyebrow">Services</p>
        <h1>Painting services</h1>
        <p className="lede">Residential and light commercial painting around Holland, Sturbridge, Brimfield and nearby towns.</p>
        <div className="grid grid-3" style={{ marginTop: 32 }}>
          {services.map((s, i) => (
            <Link key={s.slug} href={`/services/${s.slug}`} style={{ textDecoration: 'none' }} className="stack">
              <Photo tone={['#9fb2c9', '#3d5778', '#d9e2ee', '#6f849f', '#c3cfdf'][i % 5]} label={s.name} ratio="3 / 2" />
              <h3 style={{ marginTop: 12 }}>{s.name}</h3>
              <p className="muted">{s.short}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
