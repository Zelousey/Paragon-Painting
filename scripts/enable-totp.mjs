// Turns on authenticator-app (TOTP) two-step sign-in for the Firebase project. The Firebase
// console only offers SMS codes, so this is done through the Admin SDK. Safe to run repeatedly.
// Requires the project to be upgraded to Identity Platform (Authentication → Settings).
// Usage (in CI): GOOGLE_APPLICATION_CREDENTIALS=... node scripts/enable-totp.mjs paragon-611c8
import { createRequire } from 'node:module';
const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const projectId = process.argv[2];
if (!projectId) { console.error('Usage: node scripts/enable-totp.mjs <projectId>'); process.exit(2); }
initializeApp({ projectId });
const cfg = await getAuth().projectConfigManager().updateProjectConfig({
  multiFactorConfig: {
    state: 'ENABLED',
    factorIds: [],
    providerConfigs: [{ state: 'ENABLED', totpProviderConfig: { adjacentIntervals: 1 } }],
  },
});
console.log('Two-step (TOTP) sign-in:', JSON.stringify(cfg.multiFactorConfig));
