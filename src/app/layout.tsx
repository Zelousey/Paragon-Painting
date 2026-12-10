import type { Metadata, Viewport } from 'next';
import '@fontsource/archivo/600.css';
import '@fontsource/archivo/700.css';
import '@fontsource/archivo/800.css';
import '@fontsource/permanent-marker/400.css';
import '@fontsource/source-sans-3/400.css';
import '@fontsource/source-sans-3/600.css';
import '@fontsource/source-sans-3/700.css';
import './globals.css';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { site, isDraft } from '@/content/site';

export const metadata: Metadata = {
  title: { default: `${site.name} | House painting in Central Massachusetts`, template: `%s | ${site.name}` },
  description: 'Interior, exterior and cabinet painting from a local crew based in Holland, MA. Send photos from your phone for an estimate.',
  robots: isDraft ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = { themeColor: '#0a2148', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        {isDraft && <div className="draft-bar">Rough draft: reviews and some wording are still placeholders.</div>}
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
