import type { Metadata, Viewport } from 'next';
import { InstallHint } from './InstallHint';

// The staff dashboard installs as an app ("Add to Home Screen"): it opens straight to Today,
// full screen, and stays signed in on that phone until someone signs out.
export const metadata: Metadata = {
  title: 'Paragon Staff',
  robots: { index: false, follow: false },
  manifest: '/staff.webmanifest',
  appleWebApp: { capable: true, title: 'Paragon Staff', statusBarStyle: 'default' },
  icons: { apple: '/app/icon-180.png' },
};
export const viewport: Viewport = { themeColor: '#0a2148', viewportFit: 'cover' };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}<InstallHint /></>;
}
