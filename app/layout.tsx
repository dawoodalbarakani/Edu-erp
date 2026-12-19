import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, IBM_Plex_Sans_Arabic, IBM_Plex_Mono } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
});

const ibmArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-arabic',
});

const ibmMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-mono',
});

export const metadata: Metadata = {
  title: 'Manara Education ERP | منارة لإدارة المدارس',
  description:
    'Multilingual, multi-branch Education & School ERP platform for admissions, academics, attendance, grading, finance, accounting, HR, payroll, campus operations, and role portals.',
  openGraph: {
    title: 'Manara Education ERP',
    description:
      'Enterprise multi-branch Education & School ERP with Arabic RTL and English LTR interfaces, real-time analytics, finance, and academic workflows.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Manara Education ERP',
    description:
      'Enterprise multi-branch Education & School ERP with Arabic RTL and English LTR interfaces.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      data-theme-preset="deep-sapphire"
      data-radius="balanced"
      suppressHydrationWarning
    >
      <body
        className={`${plusJakarta.variable} ${ibmArabic.variable} ${ibmMono.variable} antialiased min-h-screen`}
        suppressHydrationWarning
      >
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
