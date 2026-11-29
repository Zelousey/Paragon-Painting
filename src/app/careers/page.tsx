import type { Metadata } from 'next';
import { CareersForm } from './CareersForm';

export const metadata: Metadata = { title: 'Careers', description: 'Painting jobs with a local crew in Holland, MA. Experienced painters and people new to the trade.' };

const roles = [
  { t: 'Experienced painter', d: 'You can prep, cut and roll to a high standard and work on ladders safely.' },
  { t: 'Entry-level painter', d: 'No experience needed. Paid training on real jobs, with a clear path to painter.' },
  { t: 'Crew leader', d: 'Run a job day to day, look after the customer, and train others.' },
];

export default function CareersPage() {
  return (
    <section className="section">
      <div className="wrap grid grid-2" style={{ alignItems: 'start' }}>
        <div className="stack" style={{ '--gap': '20px' } as React.CSSProperties}>
          <p className="eyebrow">Careers</p>
          <h1>Looking for painting work?</h1>
          <p className="lede">We are a small crew based in Holland, MA, growing carefully. Steady work, honest pay, and training if you are new.</p>
          {roles.map((r) => (
            <div key={r.t} style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
              <h3>{r.t}</h3>
              <p className="muted">{r.d}</p>
            </div>
          ))}
          <p className="muted" style={{ fontSize: '0.9rem' }}>Paragon Painting is an equal opportunity employer. Independent painting businesses: a separate contractor application is coming later.</p>
        </div>
        <CareersForm />
      </div>
    </section>
  );
}
