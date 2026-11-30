'use client';

// Firebase in the browser. Configured from NEXT_PUBLIC_FIREBASE_* environment variables
// (these values are public by design; security comes from the rules and functions).
// With no configuration, the site runs in draft mode and nothing is sent.
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { getStorage, connectStorageEmulator, type FirebaseStorage } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator, type Functions } from 'firebase/functions';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';

const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === '1';

const config = useEmulators
  ? { apiKey: 'demo-key', authDomain: 'demo-paragon.firebaseapp.com', projectId: 'demo-paragon', storageBucket: 'demo-paragon.appspot.com', appId: 'demo' }
  : {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    };

export const firebaseConfigured = Boolean(config.apiKey && config.projectId);
export const FUNCTIONS_REGION = 'us-east1';

type Services = { app: FirebaseApp; auth: Auth; storage: FirebaseStorage; functions: Functions; db: Firestore };
let services: Services | null = null;

export function firebase(): Services {
  if (!firebaseConfigured) throw new Error('Firebase is not configured');
  if (services) return services;
  const app = getApps()[0] ?? initializeApp(config);
  const s: Services = { app, auth: getAuth(app), storage: getStorage(app), functions: getFunctions(app, FUNCTIONS_REGION), db: getFirestore(app) };
  if (useEmulators) {
    connectAuthEmulator(s.auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectStorageEmulator(s.storage, '127.0.0.1', 9199);
    connectFunctionsEmulator(s.functions, '127.0.0.1', 5001);
    connectFirestoreEmulator(s.db, '127.0.0.1', 8080);
  }
  services = s;
  return s;
}
