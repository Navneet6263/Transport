import type { MetadataRoute } from 'next';

/** Lets users "Add to Home Screen" / "Install app" from Chrome or Safari – opens full-screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SRL Logistics',
    short_name: 'SRL',
    description: 'Trips, invoices, transporter payments and collections',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#f5f5f7',
    theme_color: '#f5f5f7',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
    ],
  };
}
