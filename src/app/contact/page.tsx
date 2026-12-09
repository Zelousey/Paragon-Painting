import { PageHead } from '@/components/PageHead';
import Link from 'next/link';
import type { Metadata } from 'next';
import { site } from '@/content/site';

export const metadata: Metadata = { title: 'Contact' };

export default function ContactPage() {
  return (
    <>
    <PageHead title="Talk to us" lede={<>The fastest way to a price is the photo estimate. For anything else, call or email.</>} />
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '20px', maxWidth: 720 } as React.CSSProperties}>
        <p>{site.phones.map((ph) => <span key={ph.tel}><strong>{ph.label}:</strong> <a href={`tel:${ph.tel}`}>{ph.display}</a><br /></span>)}<strong>Email:</strong> <a href={`mailto:${site.email}`}>{site.email}</a><br /><strong>Hours:</strong> {site.hours}<br /><strong>Based in:</strong> {site.base}</p>
        <div className="btn-row"><Link href="/estimate" className="btn btn-primary">Get an estimate</Link></div>
      </div>
    </section>
    </>
  );
}
