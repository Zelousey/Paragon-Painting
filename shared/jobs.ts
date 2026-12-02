// Jobs: the company's internal projects (jobs/{id}), separate from the public portfolio
// (publicProjects) and from estimate requests (estimateRequests). A job can be created from a lead.

export const JOB_STATUSES = [
  { id: 'estimating', label: 'Estimating' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'on_hold', label: 'On hold / delayed' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number]['id'];
export const statusText = (s: string) => JOB_STATUSES.find((x) => x.id === s)?.label ?? s;

export type Job = {
  id: string;
  number: number; // shown as #104
  title: string;
  status: JobStatus;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  address: string;
  townSlug: string;
  description: string;
  quote: number | null; // dollars: stored in jobs/{id}/private/office (office staff only)
  startDate: string; // 'YYYY-MM-DD' or ''
  dueDate: string;
  completedAt: string | null;
  assigned: string[]; // staff uids
  internalNotes: string; // also in private/office
  leadId: string | null; // estimateRequests id it came from
};

export type JobBucket = 'current' | 'future' | 'past';

/** Current = in progress, on hold, or started; Future = estimating/scheduled ahead; Past = done. */
export function bucketOf(j: Pick<Job, 'status' | 'startDate'>, today = new Date().toISOString().slice(0, 10)): JobBucket {
  if (j.status === 'completed' || j.status === 'cancelled') return 'past';
  if (j.status === 'in_progress' || j.status === 'on_hold') return 'current';
  if (j.status === 'scheduled' && j.startDate && j.startDate <= today) return 'current';
  return 'future';
}

export const jobLabel = (n: number) => `#${n}`;
