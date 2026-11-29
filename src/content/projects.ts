import type { ProjectType } from './services';

// SAMPLE PROJECTS for the rough draft only. None of these are real jobs or real reviews;
// every one is replaced by real Paragon projects (with the customer's permission) before launch.
export type SampleProject = {
  slug: string;
  title: string;
  type: ProjectType;
  town: string; // town slug, never an address
  completed: string;
  size: string;
  summary: string;
  tone: [string, string]; // placeholder "photo" colours: before, after
};

export const sampleProjects: SampleProject[] = [
  { slug: 'sample-colonial-exterior', title: 'Colonial exterior repaint', type: 'exterior', town: 'sturbridge', completed: '2026-09', size: '2 storeys, about 2,100 sq ft of siding', summary: 'Scraped, spot-primed and repainted clapboard siding with new trim colour.', tone: ['#a89f8c', '#3f5560'] },
  { slug: 'sample-kitchen-cabinets', title: 'Kitchen cabinet refinish', type: 'cabinets', town: 'brimfield', completed: '2026-08', size: '24 doors, 9 drawers', summary: 'Oak cabinets primed and finished in a soft off-white enamel.', tone: ['#9a7448', '#e9e4d8'] },
  { slug: 'sample-living-room', title: 'Living room and hallway', type: 'interior', town: 'holland', completed: '2026-07', size: '2 rooms + hallway', summary: 'Walls, ceilings and trim; several drywall repairs blended in.', tone: ['#b9ad91', '#dcd6c8'] },
  { slug: 'sample-office-suite', title: 'Office suite after hours', type: 'commercial', town: 'southbridge', completed: '2026-06', size: '6 offices, 1 conference room', summary: 'Painted over three evenings so the office stayed open.', tone: ['#8f8f86', '#c9d1cf'] },
  { slug: 'sample-trim-doors', title: 'Trim and six-panel doors', type: 'trim', town: 'monson', completed: '2026-05', size: '11 doors, all baseboards', summary: 'Yellowed oil trim primed and refinished in a crisp white.', tone: ['#d8c98f', '#f4f1ea'] },
  { slug: 'sample-cape-exterior', title: 'Cape exterior and deck', type: 'exterior', town: 'charlton', completed: '2026-05', size: '1.5 storeys + 300 sq ft deck', summary: 'Siding, trim and deck stain, with rotted trim pieces replaced.', tone: ['#9b9585', '#5a6b4e'] },
];
