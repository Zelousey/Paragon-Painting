'use client';

import { usePathname } from 'next/navigation';

/** The public site's header/footer are hidden on the staff app pages, so they feel like an app. */
export function HideOnStaff({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? '';
  return path.startsWith('/admin') ? null : <>{children}</>;
}
