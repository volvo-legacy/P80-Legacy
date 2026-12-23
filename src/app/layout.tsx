import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { CloudSyncProvider } from '@/components/CloudSyncProvider';
import { ThemeProvider } from '@/components/ThemeContext';
import { LanguageProvider } from '@/i18n/LanguageContext';
import { AuthModalProvider } from '@/components/AuthModalContext';
import { AnalyticsTracker } from '@/components/AnalyticsTracker';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://p80legacy.nl'),
  title: 'P80 Legacy — Waar de geschiedenis van jouw Volvo voortleeft',
  description:
    'Digitaal archief en overlevingsregister waarin de geschiedenis van klassieke P80 Volvo’s (850, S70, V70, C70) in Nederland wordt vastgelegd. De auto blijft, de eigenaar verandert.',
  openGraph: {
    title: 'P80 Legacy — Waar de geschiedenis van jouw Volvo voortleeft',
    description:
      'Het Nederlandse overlevingsregister & erfgoedarchief voor de Volvo 850, S70, V70 en C70.',
    url: 'https://p80legacy.nl',
    siteName: 'P80 Legacy',
    locale: 'nl_NL',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'P80 Legacy — Waar de geschiedenis van jouw Volvo voortleeft',
    description:
      'Het Nederlandse overlevingsregister & erfgoedarchief voor de Volvo 850, S70, V70 en C70.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="nl"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=localStorage.getItem('p80legacy_session_v2');var t=localStorage.getItem('volvo_p80_theme');if(s&&t==='dark'){document.documentElement.dataset.theme='dark';document.documentElement.classList.add('dark');}else{document.documentElement.dataset.theme='light';document.documentElement.classList.remove('dark');}}catch(e){document.documentElement.dataset.theme='light';}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-neutral-950 text-neutral-100 selection:bg-white selection:text-neutral-950">
        <ThemeProvider>
          <LanguageProvider>
            <AuthModalProvider>
              <CloudSyncProvider />
              <Suspense fallback={null}>
                <AnalyticsTracker />
              </Suspense>
              <Suspense fallback={<div className="h-16 bg-neutral-950 border-b border-neutral-800" />}>
                <Navbar />
              </Suspense>
              <main className="flex-1 flex flex-col">{children}</main>
              <Footer />
            </AuthModalProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
