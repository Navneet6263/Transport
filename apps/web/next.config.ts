import type { NextConfig } from 'next';

// The browser only ever talks to this Next.js server; /api/* is proxied to the NestJS API.
// Same origin means the httpOnly session cookie just works – no CORS setup in production.
const API_URL = process.env.API_URL ?? 'http://localhost:5050';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
