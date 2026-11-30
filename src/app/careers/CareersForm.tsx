'use client';

import { useState } from 'react';

// Draft employment application. Deliberately does NOT ask about criminal history
// (MA "ban the box") or past pay (MA salary-history ban). See docs/planning/02 §2.
export function CareersForm() {
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <div className="stack" style={{ background: 'var(--card)', border: '1px solid var(--line)', padding: 24 }}>
        <h2>Thanks, we have your application.</h2>
        <p className="muted">Rough draft: nothing was actually sent.</p>
      </div>
    );
  }
  return (
    <form className="stack" style={{ '--gap': '16px', background: 'var(--card)', border: '1px solid var(--line)', padding: 24 } as React.CSSProperties} onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
      <h2 style={{ fontSize: '1.6rem' }}>Apply in about three minutes</h2>
      <div className="field"><label htmlFor="c-name">Name</label><input id="c-name" required autoComplete="name" /></div>
      <div className="field"><label htmlFor="c-phone">Mobile phone</label><input id="c-phone" type="tel" required autoComplete="tel" /></div>
      <div className="field"><label htmlFor="c-email">Email</label><input id="c-email" type="email" autoComplete="email" /></div>
      <div className="field"><label htmlFor="c-town">Town you live in</label><input id="c-town" required /></div>
      <div className="field">
        <label htmlFor="c-role">Position</label>
        <select id="c-role" required defaultValue="">
          <option value="" disabled>Choose…</option>
          <option>Experienced painter</option><option>Entry-level painter</option><option>Crew leader</option><option>Estimator / sales</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="c-exp">Painting experience</label>
        <select id="c-exp" defaultValue="None yet"><option>None yet</option><option>Under 1 year</option><option>1–3 years</option><option>3–10 years</option><option>10+ years</option></select>
      </div>
      <fieldset className="field">
        <legend>Skills you are comfortable with</legend>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px' }}>
          {['Prep and sanding', 'Patching', 'Cutting in', 'Rolling', 'Spraying', 'Cabinets', 'Exterior / ladders', 'Lead-safe (RRP) certified'].map((s) => (
            <label key={s} style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" />{s}</label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="c-avail">Availability</label>
        <select id="c-avail" defaultValue="Full time"><option>Full time</option><option>Part time</option><option>Seasonal</option></select>
      </div>
      <div className="field"><label htmlFor="c-pay">Desired hourly pay (optional)</label><input id="c-pay" inputMode="decimal" /></div>
      <div className="field"><label htmlFor="c-drive">Valid driver’s licence and reliable transport?</label><select id="c-drive" defaultValue="Yes"><option>Yes</option><option>No</option></select></div>
      <div className="field"><label htmlFor="c-about">Anything you would like us to know</label><textarea id="c-about" /></div>
      <button className="btn btn-primary" type="submit">Send application</button>
    </form>
  );
}
