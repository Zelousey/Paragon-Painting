'use client';

import { signInAnonymously } from 'firebase/auth';
import { ref, uploadBytesResumable } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import { firebase } from './firebase';
import type { EstimateSubmission } from '../../shared/estimateValidation';
import type { PreliminaryEstimate } from '../../shared/pricing';

export type MailPreview = { to: string; subject: string; text: string };
export type SendResult = { ref: string; id: string; estimate: PreliminaryEstimate | null; test?: boolean; photoUrl?: string; preview?: MailPreview[] };

const EXT_TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' };

export function photoContentType(f: File) {
  if (f.type && f.type !== 'application/octet-stream') return f.type;
  return EXT_TYPES[f.name.split('.').pop()?.toLowerCase() ?? ''] ?? '';
}

function safeName(name: string) {
  const ext = name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const base = name.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'photo';
  return `${base}.${ext}`;
}

/** Signs the visitor in anonymously, uploads the photos to their draft folder, then submits. */
export async function sendEstimate(
  data: Omit<EstimateSubmission, 'draftId'>,
  files: File[],
  onProgress: (msg: string) => void,
): Promise<SendResult> {
  const { auth, storage, functions } = firebase();
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
  const draftId = crypto.randomUUID();
  const total = files.reduce((a, f) => a + f.size, 0) || 1;
  let done = 0;
  for (const [i, f] of files.entries()) {
    onProgress(`Uploading photo ${i + 1} of ${files.length}`);
    const task = uploadBytesResumable(ref(storage, `estimate-uploads/${user.uid}/${draftId}/${i + 1}-${safeName(f.name)}`), f, { contentType: photoContentType(f) });
    await new Promise<void>((resolve, reject) =>
      task.on('state_changed', (s) => onProgress(`Uploading photos: ${Math.round(((done + s.bytesTransferred) / total) * 100)}%`), reject, () => resolve()),
    );
    done += f.size;
  }
  onProgress('Sending your details');
  const call = httpsCallable<unknown, SendResult>(functions, 'submitEstimate');
  const res = await call({ ...data, draftId });
  return { ...res.data, estimate: res.data.estimate ?? null };
}
