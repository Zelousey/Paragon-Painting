import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Staff',
  robots: { index: false, follow: false },
  manifest: '/staff.webmanifest',
  appleWebApp: { capable: true, title: 'Paragon Staff', statusBarStyle: 'default' },
  icons: { apple: '/app/icon-180.png' },
};

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return children;
}
