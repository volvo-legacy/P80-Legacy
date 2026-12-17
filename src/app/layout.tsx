import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { CloudSyncProvider } from '@/components/CloudSyncProvider';
import { LanguageProvider } from '@/i18n/LanguageContext';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'P80 Legacy — Het digitale levensverhaal van iedere Nederlandse P80 Volvo',
  description: 'Digitaal archief waarin de geschiedenis van klassieke P80 Volvo’s (850, S70, V70, C70) wordt vastgelegd. De auto is de hoofdpersoon. De auto blijft, de eigenaar verandert.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="nl"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-neutral-950 text-neutral-100 selection:bg-white selection:text-neutral-950">
        <LanguageProvider>
          <CloudSyncProvider />
          <Suspense fallback={<div className="h-16 bg-neutral-950 border-b border-neutral-800" />}>
            <Navbar />
          </Suspense>
          <main className="flex-1 flex flex-col">{children}</main>
          <Footer />
        </LanguageProvider>
      </body>
    </html>
  );
}
