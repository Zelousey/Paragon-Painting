import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '18px' } as React.CSSProperties}>
        <p className="eyebrow">Page not found</p>
        <h1>This page has been painted over.</h1>
        <div className="btn-row"><Link href="/" className="btn">Home</Link><Link href="/estimate" className="btn btn-primary">Get an estimate</Link></div>
      </div>
    </section>
  );
}
