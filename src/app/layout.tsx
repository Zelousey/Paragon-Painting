import type { Metadata, Viewport } from 'next';
import { ViewTransition } from 'react';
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
import { HideOnStaff } from '@/components/HideOnStaff';
import { ScrollReveal } from '@/components/ScrollReveal';
import { THEME_BOOT, ThemeApplier } from '@/components/ThemeApplier';
import { site, isDraft } from '@/content/site';

export const metadata: Metadata = {
  title: { default: `${site.name} | House painting in Central Massachusetts`, template: `%s | ${site.name}` },
  description: 'Interior, exterior and cabinet painting from a local crew based in Holland, MA. Send photos from your phone for an estimate.',
  robots: isDraft ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = { themeColor: '#0a2148', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {/* The website theme from the last visit, before anything paints (Settings → Website theme). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <ThemeApplier />
        <a className="skip" href="#main">Skip to content</a>
        <HideOnStaff><SiteHeader /></HideOnStaff>
        {/* Page changes cross-fade with a slight rise (globals.css, "Page transitions"). */}
        <main id="main"><ViewTransition default="page">{children}</ViewTransition></main>
        <ScrollReveal />
        <HideOnStaff><SiteFooter /></HideOnStaff>
      </body>
    </html>
  );
}
