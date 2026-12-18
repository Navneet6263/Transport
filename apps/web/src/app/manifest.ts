import type { MetadataRoute } from 'next';

/** Lets users "Add to Home Screen" / "Install app" from Chrome or Safari – opens full-screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SRL Logistics',
    short_name: 'SRL',
    description: 'Consignments, invoices, transporter payments and collections',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#f5f5f7',
    theme_color: '#f5f5f7',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
