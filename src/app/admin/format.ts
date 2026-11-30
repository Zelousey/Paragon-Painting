import { towns } from '@/content/towns';
import { branchTitles, type ProjectType } from '../../../shared/estimateQuestions';

export const townName = (slug: string) => towns.find((t) => t.slug === slug)?.name ?? (slug === 'other' ? 'Other town' : slug);
export const typesLabel = (t: ProjectType[]) => t.map((x) => branchTitles[x]).join(', ');
export const statusLabel: Record<string, string> = { new: 'New', reviewing: 'Reviewing', info_requested: 'Info requested', site_visit: 'Site visit', quote_sent: 'Quote sent', accepted: 'Accepted', declined: 'Declined', lost: 'Lost' };

export function ago(d: Date | null) {
  if (!d) return '–';
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 60) return `${Math.max(m, 1)} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} d`;
}

export const phoneDisplay = (d: string) => (d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : d);
