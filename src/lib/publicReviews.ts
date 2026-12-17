// Server-side: approved reviews for the public pages (publicReviews, written only by moderateReview).
// No reviews, or Firestore can't be reached: an empty list, and the pages show no reviews section.
import 'server-only';
import { initializeApp, getApps } from 'firebase/app';
import { connectFirestoreEmulator, getFirestore, collection, getDocs } from 'firebase/firestore/lite';
import type { PublicReview } from '../../shared/reviews';

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? 'demo-key',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'demo-paragon',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
const emulators = process.env.NEXT_PUBLIC_USE_EMULATORS === '1';

function db() {
  const name = emulators ? 'server-reviews-emu' : 'server-reviews';
  const existing = getApps().find((a) => a.name === name);
  const app = existing ?? initializeApp(emulators ? { ...config, projectId: 'demo-paragon' } : config, name);
  const fs = getFirestore(app);
  if (emulators && !existing) connectFirestoreEmulator(fs, '127.0.0.1', 8080);
  return fs;
}

export async function getPublicReviews(): Promise<PublicReview[]> {
  if (!emulators && (!process.env.NEXT_PUBLIC_FIREBASE_API_KEY || !process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)) return [];
  try {
    const snap = await Promise.race([getDocs(collection(db(), 'publicReviews')), new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 5000))]);
    const s = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
    return snap.docs.map((d) => {
      const x = d.data();
      const at = x.approvedAt && typeof x.approvedAt.toDate === 'function' ? x.approvedAt.toDate().toISOString() : '';
      return { id: d.id, name: s(x.name, 40), town: s(x.town, 60), rating: Math.min(5, Math.max(1, Number(x.rating) || 5)), text: s(x.text, 1500), approvedAt: at };
    }).filter((r) => r.text).sort((a, b) => b.approvedAt.localeCompare(a.approvedAt));
  } catch {
    return [];
  }
}
