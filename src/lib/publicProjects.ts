// Server-side: the published portfolio projects for the public pages.
// Reads Firestore `publicProjects` (published only, as the security rules require); if the
// owner hasn't saved any yet, or Firestore can't be reached, shows the starter projects.
import 'server-only';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore/lite';
import { OUR_WORK_ONLY_SLUGS, starterProjects, type PublicProject } from '../../shared/projects';

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

function withTimeout<T>(p: Promise<T>, ms: number) {
  return Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

export async function getPublicProjects(): Promise<PublicProject[]> {
  if (!config.apiKey || !config.projectId || process.env.NEXT_PUBLIC_USE_EMULATORS === '1') return starterProjects;
  try {
    const app = getApps().find((a) => a.name === 'server') ?? initializeApp(config, 'server');
    const snap = await withTimeout(getDocs(query(collection(getFirestore(app), 'publicProjects'), where('published', '==', true))), 5000);
    if (snap.empty) return starterProjects;
    return snap.docs.map((d) => toPlain(d.id, d.data())).sort((a, b) => a.order - b.order);
  } catch {
    return starterProjects;
  }
}

export async function getProjectBySlug(slug: string) {
  return (await getPublicProjects()).find((p) => p.slug === slug);
}

// Only plain, known fields go to the pages (no Firestore timestamps or unexpected keys).
function toPlain(id: string, x: Record<string, unknown>): PublicProject {
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const photos = Array.isArray(x.photos) ? x.photos : [];
  return {
    id,
    slug: str(x.slug) || id,
    title: str(x.title),
    type: (str(x.type) || 'other') as PublicProject['type'],
    services: Array.isArray(x.services) ? x.services.filter((s): s is string => typeof s === 'string') : [],
    townSlug: typeof x.townSlug === 'string' && x.townSlug ? x.townSlug : null,
    completed: str(x.completed),
    size: str(x.size),
    summary: str(x.summary),
    photos: photos
      .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object' && safeSrc((p as { src?: unknown }).src))
      .map((p) => ({ src: str(p.src), srcSm: safeSrc(p.srcSm) ? str(p.srcSm) : undefined, kind: (str(p.kind) || 'after') as PublicProject['photos'][number]['kind'], caption: str(p.caption) })),
    published: x.published === true,
    featured: x.featured === true,
    order: typeof x.order === 'number' ? x.order : 999,
  };
}

// Photos must be our own files or HTTPS links (e.g. Firebase Storage), nothing else.
const safeSrc = (v: unknown) => typeof v === 'string' && (/^\/projects\/[A-Za-z0-9/_.-]+$/.test(v) || /^https:\/\/[^\s"'<>]+$/.test(v));

/** Projects for pages outside Our Work: leaves out the ones kept for Our Work only. */
export async function getShowcaseProjects(): Promise<PublicProject[]> {
  return (await getPublicProjects()).filter((p) => !OUR_WORK_ONLY_SLUGS.includes(p.slug));
}
