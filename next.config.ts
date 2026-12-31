import { networkInterfaces } from 'node:os';
import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV !== 'production';

// Lets a phone on the same Wi-Fi open the development version through this computer's own address.
const ownAddresses = Object.values(networkInterfaces()).flat().flatMap((n) => (n?.family === 'IPv4' && !n.internal ? [n.address] : []));

// React needs inline bootstrapping scripts; everything else is locked to this site.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${dev ? ' ws: wss:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  // The embedded database ships its own WebAssembly files, so it must not be bundled.
  serverExternalPackages: ['@electric-sql/pglite', 'pg'],
  devIndicators: false,
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  allowedDevOrigins: ownAddresses,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default config;
