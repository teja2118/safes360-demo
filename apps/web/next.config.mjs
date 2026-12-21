import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const env = fileURLToPath(new URL('../../.env', import.meta.url));
const keep = process.env.NODE_ENV;
if (existsSync(env)) process.loadEnvFile(env);
process.env.NODE_ENV = keep;

const api = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? 'https://safes360-api.onrender.com' : 'http://localhost:4000')).replace(/\/+$/, '');
/** @type {import('next').NextConfig} */
export default {
  transpilePackages: ['@safes360/shared'],
  turbopack: { root: fileURLToPath(new URL('../..', import.meta.url)) },
  // Only these two public values reach the browser bundle.
  env: { NEXT_PUBLIC_API_URL: api, NEXT_PUBLIC_GOOGLE_MAPS_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || '' },
  poweredByHeader: false,
  devIndicators: false,
  // Keep browser API requests on the web origin. This avoids cross-site refresh-cookie
  // blocking between the separate *.onrender.com web and API hostnames.
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${api}/api/v1/:path*` }];
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ] }];
  },
};
