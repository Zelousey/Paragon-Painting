import { beforeUserSignedIn } from 'firebase-functions/v2/identity';

/**
 * Marks customer-portal sessions. Only a sign-in through an emailed link (which proves the person
 * controls that inbox) gets `portal: true` on its session, and the security rules require it for
 * customer access.
 *
 * Why not just trust the email: an email-link sign-in looks the same to the rules as a password
 * sign-in, and a stranger could put a password on an account with a customer's email before the
 * customer ever signs in (for example by adding a password to an anonymous session). Their password
 * sessions never get this mark, so they can't see the customer's jobs, quote or messages.
 *
 * Session claims belong to this one sign-in only; they are not stored on the account.
 */
export const markPortalSession = beforeUserSignedIn({ region: 'us-east1' }, (event) => {
  const emailLink = String(event.eventType ?? '').endsWith(':emailLink') || event.credential?.signInMethod === 'emailLink';
  if (emailLink && event.data?.emailVerified && event.data.email) return { sessionClaims: { portal: true } };
  return;
});
