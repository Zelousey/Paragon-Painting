// Business facts shown across the site.
export type Phone = { label: string; display: string; tel: string };

export const site = {
  name: 'Paragon Painting',
  tagline: 'Painting & power washing in Central Massachusetts.',
  base: 'Holland, Massachusetts',
  phones: [
    { label: 'Main', display: '(774) 452-5245', tel: '+17744525245' }, // number on the van
    { label: 'Cell', display: '(413) 883-8512', tel: '+14138838512' },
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
