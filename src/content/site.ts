// Business facts shown across the site.
export type Phone = { label: string; display: string; tel: string };

export const site = {
  name: 'Paragon Painting',
  tagline: 'Painting & power washing in Central Massachusetts.',
  base: 'Holland, Massachusetts',
  phones: [
    { label: 'Phone', display: '(774) 452-5245', tel: '+17744525245' }, // number on the van (the only public number)
  ] as Phone[],
  email: 'paragonpainting@yahoo.com', // public business email; the owner's personal email is not shown on the site
  // Credentials: shown only once they exist. Leave null until the owner has the number in hand.
  hic: null as string | null, // e.g. 'MA HIC #123456'
  leadSafe: null as string | null, // e.g. 'MA lead-safe firm licence #...'
  insured: null as string | null, // e.g. 'Fully insured: general liability and workers’ comp'
  hours: 'Mon–Fri 7:30–5:00 · Sat by appointment', // placeholder: owner to confirm
};

export const mainPhone = site.phones[0];
export const credentials = [site.hic, site.leadSafe, site.insured].filter((c): c is string => !!c);
export const isDraft = true;

// Shown wherever the portfolio appears (owner, 2026-12-14): the website is new, the business isn't.
export const PORTFOLIO_NOTE =
  'Our website and project portfolio are currently being updated. We’ve completed many more projects than we feature here, and we’re adding new examples of our work regularly.';
