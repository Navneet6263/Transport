import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { Providers } from './providers';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'SRL Logistics', template: '%s · SRL Logistics' },
  description: 'Transport management – consignments, invoices, transporter payments and collections.',
  applicationName: 'SRL Logistics',
  appleWebApp: { capable: true, title: 'SRL Logistics', statusBarStyle: 'default' },
  robots: { index: false, follow: false },
  icons: { icon: [{ url: '/icon-192.png', type: 'image/png' }], apple: '/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: '#f5f5f7',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={inter.variable}>
      <body className="min-h-dvh font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
